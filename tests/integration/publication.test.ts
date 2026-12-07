import { describe, expect, it } from 'vitest';
import { checkArchiveHead, verifyReimport } from '../../src/data/verifyArchive';
import { parseHistoryBundle } from '../../src/data/localJsonAdapter';
import { restoreArchive } from '../../src/data/restoreHistory';
import { toBytes } from '../../src/data/fingerprint';
import { correctRecord, disposeException, retryValidation, setTrainingMembership } from '../../src/data/recordVersions';
import { decide, publishCandidate, validate } from '../../src/data/session';
import { refreshOrFallback, createCandidate, snapshotRecords } from '../../src/domains/publication';
import { buildMetricRegister } from '../../src/domains/metricRegister';
import { approvedPolicy, syntheticDocs } from '../fixtures/builders';
import type { Candidate } from '../../src/data/exportHistory';
import { workingSetOf } from '../fixtures/helpers';
import { scopeKey, type ScopedMetrics } from '../../src/domains/scopedMetrics';

const NOW = '2026-12-04T23:00:00.000Z';
const ctx = { effectiveDate: '2026-12-05', loadTimestamp: '2026-12-05T10:00:00Z' };

const publish = async (ws = workingSetOf(), prior: Candidate | null = null, id = 'snap-1', date = '2026-12-04') =>
  publishCandidate({ ws, snapshotDate: date, snapshotId: id, now: NOW, prior: prior?.bundle ?? null });

describe('publication eligibility', () => {
  it('publishes a clean synthetic snapshot', async () => {
    const r = await publish();
    expect(r.ok).toBe(true);
  });

  it('keeps values pending, but publishable, when owners or approvals are missing', async () => {
    const ws = workingSetOf({}, approvedPolicy({ metricOwners: {} }));
    const r = await publish(ws);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.decision.warnings.join(' ')).toContain('lack an owner or approval');
      const m = r.candidate.bundle.snapshots[0]!.scopedMetrics[scopeKey('FY27 Q2', 'All Regions')] as ScopedMetrics;
      expect(m.growth.population).toMatchObject({ state: 'pending', label: 'Definition pending' });
      expect(r.candidate.bundle.metricDefinitions.every((d) => d.owner === null && d.approvalRef === null)).toBe(true);
    }
  });

  it('allows the missing revenue target warning when everything else is satisfied, with N/A dependents', async () => {
    const ws = workingSetOf({ withTarget: false });
    const r = await publish(ws);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.decision.summary.warning).toBe(1);
      const m = r.candidate.bundle.snapshots[0]!.scopedMetrics[scopeKey('FY27 Q2', 'All Regions')] as ScopedMetrics;
      expect(m.revenue.target.state).toBe('na');
      expect(m.revenue.gap.state).toBe('na');
      expect(m.revenue.outlook.state).toBe('na');
    }
  });

  it('blocks on unassigned severity, blocking issues and missing or invalid source dates', async () => {
    const unassigned = workingSetOf({}, approvedPolicy({ severities: {} }), (d) => { (d.hr.records.people[0] as { level: unknown }).level = null; });
    const r1 = await publish(unassigned);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.decision.blockers.join(' ')).toContain('no assigned severity');

    const noDate = await publish(workingSetOf({ dates: { hr: null } }));
    expect(noDate.ok).toBe(false);

    const blocking = await publish(workingSetOf({}, approvedPolicy(), (d) => { (d.tracker.records.staffing[0] as { client: unknown }).client = null; }));
    expect(blocking.ok).toBe(false);
  });

  it('blocks other warnings until publication policy approves them (OQ-09)', async () => {
    const mut = (d: ReturnType<typeof syntheticDocs>) => { (d.training.records.training[0] as { followUp: unknown }).followUp = null; };
    const blocked = await publish(workingSetOf({}, approvedPolicy({ severities: { 'training.missing_follow_up': 'warning' } }), mut));
    expect(blocked.ok).toBe(false);
    const allowed = await publish(workingSetOf({}, approvedPolicy({ severities: { 'training.missing_follow_up': 'warning' }, publishableWarningRules: ['training.missing_follow_up'] }), mut));
    expect(allowed.ok).toBe(true);
  });

  it('records conditional applicability: availability rows need no assignment fields and unknown dates do not exclude', async () => {
    const ws = workingSetOf({}, approvedPolicy(), (d) => { d.tracker.records.staffing.push({ personEid: 'SYN-003', staffingStatus: 'Bench' } as never); });
    const r = await publish(ws);
    expect(r.ok).toBe(true);
  });
});

describe('refresh failure and prior snapshot', () => {
  it('shows nothing on a failed first refresh and the prior snapshot on a failed later refresh', async () => {
    const first = await publish();
    if (!first.ok) throw new Error('setup');
    const bad = workingSetOf({ date: '2026-12-11', tag: 'b' }, approvedPolicy({ severities: {} }), (d) => { (d.hr.records.people[0] as { eid: unknown }).eid = null; });
    const bws = validate(bad, '2026-12-11', NOW);
    const cand = createCandidate({ snapshotId: 's2', snapshotDate: '2026-12-11', createdAt: NOW, records: bws.records, loads: bws.loads, exceptions: bws.exceptions, definitions: buildMetricRegister(bws.policy, { reportingDate: null, refreshDate: null }), policy: bws.policy });
    expect(cand.ok).toBe(false);
    expect(refreshOrFallback(cand, null)).toMatchObject({ kind: 'blocked', fallback: null, refreshFailed: false });
    const prior = first.candidate.bundle.snapshots[0]!;
    expect(refreshOrFallback(cand, prior)).toMatchObject({ kind: 'blocked', refreshFailed: true, fallback: { id: prior.id } });
  });
});

describe('correction and retry', () => {
  it('blocks, corrects with a new version, retries and publishes while preserving original evidence', async () => {
    let ws = workingSetOf({}, approvedPolicy(), (d) => { (d.tracker.records.staffing[0] as { client: unknown }).client = null; });
    ws = validate(ws, '2026-12-04', NOW);
    expect(decide(ws).eligible).toBe(false);
    const bad = ws.exceptions.find((e) => e.rule === 'staffing.missing_client')!;
    const fix = correctRecord(ws.records, 'staffing', bad.recordId!, { client: 'Client X' }, ctx);
    expect(fix.ok).toBe(true);
    if (!fix.ok) return;
    const original = fix.records.staffing.find((r) => r.recordUid === bad.recordId)!;
    expect(original).toMatchObject({ client: null, isCurrent: false, expirationDate: ctx.effectiveDate });
    const next = fix.records.staffing.find((r) => r.recordUid === fix.newUid)!;
    expect(next).toMatchObject({ client: 'Client X', version: 2, supersedesUid: bad.recordId, isCurrent: true, lineageId: original.lineageId });
    ws = validate({ ...ws, records: fix.records }, '2026-12-04', NOW);
    expect(ws.exceptions.find((e) => e.id === bad.id)).toMatchObject({ status: 'corrected' });
    expect(decide(ws).eligible).toBe(true);
    const r = await publishCandidate({ ws, snapshotDate: '2026-12-04', snapshotId: 'snap-x', now: NOW, prior: null });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const rv = r.candidate.bundle.recordVersions.staffing;
      expect(rv.some((x) => x.recordUid === bad.recordId && x.client === null)).toBe(true);
    }
  });

  it('retains owner dispositions across retries and rejects correcting a non-current version', () => {
    const ws = validate(workingSetOf({}, approvedPolicy(), (d) => { (d.hr.records.people[0] as { level: unknown }).level = null; }), '2026-12-04', NOW);
    const ex = ws.exceptions[0]!;
    const disposed = disposeException(ws.exceptions, ex.id, 'Data Owner', 'Accepted by owner');
    const again = retryValidation(snapshotRecords(ws.records, ws.loads), ws.loads, ws.policy, { detectedAt: NOW, snapshotDate: '2026-12-04' }, disposed);
    expect(again.find((e) => e.id === ex.id)).toMatchObject({ status: 'dispositioned', owner: 'Data Owner', disposition: 'Accepted by owner' });
    const fixed = correctRecord(ws.records, 'people', ex.recordId!, { level: 'L5' }, ctx);
    if (!fixed.ok) throw new Error('setup');
    expect(correctRecord(fixed.records, 'people', ex.recordId!, { level: 'L6' }, ctx)).toMatchObject({ ok: false });
  });
});

describe('editable training target membership', () => {
  it('creates a new membership version, requires an approver and preserves the prior value', () => {
    const ws = workingSetOf();
    const uid = ws.records.training.find((t) => t.personEid === 'SYN-001')!.recordUid!;
    expect(setTrainingMembership(ws.records, uid, false, '', ctx)).toMatchObject({ ok: false });
    const r = setTrainingMembership(ws.records, uid, false, 'Training Owner', ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const prior = r.records.training.find((t) => t.recordUid === uid)!;
    const next = r.records.training.find((t) => t.recordUid === r.newUid)!;
    expect(prior).toMatchObject({ targetMember: true, membershipVersion: 1, isCurrent: false });
    expect(next).toMatchObject({ targetMember: false, membershipVersion: 2, isCurrent: true });
    expect(setTrainingMembership(ws.records, 'missing', true, 'x', ctx)).toMatchObject({ ok: false });
  });

  it('revalidates and changes the published target without overwriting earlier reported values', async () => {
    const ws = workingSetOf();
    const first = await publishCandidate({ ws, snapshotDate: '2026-12-04', snapshotId: 's1', now: NOW, prior: null });
    if (!first.ok) throw new Error('setup');
    const uid = ws.records.training.find((t) => t.personEid === 'SYN-001')!.recordUid!;
    const edited = setTrainingMembership(ws.records, uid, false, 'Training Owner', ctx);
    if (!edited.ok) throw new Error('setup');
    const second = await publishCandidate({ ws: { ...ws, records: edited.records }, snapshotDate: '2026-12-11', snapshotId: 's2', now: NOW, prior: first.candidate.bundle });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const [a, b] = second.candidate.bundle.snapshots;
    const t = (s: typeof a) => (s!.scopedMetrics[scopeKey('FY27 Q2', 'All Regions')] as ScopedMetrics).training.target;
    expect(t(a)).toMatchObject({ value: { total: 8 } });
    expect(t(b)).toMatchObject({ value: { total: 7 } });
  });
});

describe('export, verification and archive head', () => {
  it('verifies a saved file that matches the candidate and creates the record only then', async () => {
    const r = await publish();
    if (!r.ok) throw new Error('setup');
    const out = await verifyReimport(r.candidate, r.candidate.bytes);
    expect(out.status).toBe('verified');
    if (out.status !== 'verified') return;
    expect(out.record).toMatchObject({ version: 1, bundleId: r.candidate.bundle.bundleId, algorithm: 'SHA-256' });
    expect(out.record.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.parse(out.recordText)).toEqual(out.record);
    const restored = await restoreArchive(r.candidate.bytes, out.recordText);
    expect(restored.ok && restored.archive.verification.status).toBe('verified');
  });

  it('exports a uniquely identified bundle with prior bundle reference and complete history', async () => {
    const a = await publish();
    const b = await publish();
    if (!a.ok || !b.ok) throw new Error('setup');
    expect(a.candidate.bundle.bundleId).not.toBe(b.candidate.bundle.bundleId);
    const c = await publish(workingSetOf({ date: '2026-12-11', tag: 'b' }), a.candidate, 'snap-2', '2026-12-11');
    if (!c.ok) throw new Error('setup');
    expect(c.candidate.bundle.priorBundleId).toBe(a.candidate.bundle.bundleId);
    expect(c.candidate.bundle.snapshots.map((s) => s.id)).toEqual(['snap-1', 'snap-2']);
    expect(c.candidate.bundle.snapshots[0]!.priorSnapshotId).toBeNull();
    expect(c.candidate.bundle.snapshots[1]!.priorSnapshotId).toBe('snap-1');
    expect(c.candidate.bundle.sourceLoads.length).toBe(8);
    expect(JSON.stringify(c.candidate.bundle)).not.toMatch(/password|secret|token|api[_-]?key/i);
  });

  it('refuses to add a snapshot with a duplicate identity', async () => {
    const a = await publish();
    if (!a.ok) throw new Error('setup');
    await expect(publish(workingSetOf({ tag: 'z' }), a.candidate, 'snap-1')).rejects.toThrow(/already exists/);
  });

  it('stays unverified for cancellation, mismatch and changed bytes with unchanged embedded identities', async () => {
    const r = await publish();
    if (!r.ok) throw new Error('setup');
    expect(await verifyReimport(r.candidate, null)).toMatchObject({ status: 'unverified' });
    const other = await publish();
    if (!other.ok) throw new Error('setup');
    expect(await verifyReimport(r.candidate, other.candidate.bytes)).toMatchObject({ status: 'unverified' });
    const changed = toBytes(new TextDecoder().decode(r.candidate.bytes) + ' ');
    const out = await verifyReimport(r.candidate, changed);
    expect(out).toMatchObject({ status: 'unverified' });
    if (out.status === 'unverified') expect(out.reasons.join(' ')).toContain('bytes differ');
    expect(await verifyReimport(r.candidate, toBytes('garbage'))).toMatchObject({ status: 'unverified' });
    expect((await parseHistoryBundle(changed)).ok).toBe(true);
  });

  it('requires independent head confirmation and rejects stale or concurrent heads', () => {
    expect(checkArchiveHead(null, null)).toEqual({ ok: true });
    expect(checkArchiveHead('b1', null)).toMatchObject({ ok: false, code: 'unconfirmed' });
    expect(checkArchiveHead('b1', ' ')).toMatchObject({ ok: false, code: 'unconfirmed' });
    expect(checkArchiveHead('b1', 'b2')).toMatchObject({ ok: false, code: 'stale_or_concurrent' });
    expect(checkArchiveHead('b1', 'b1')).toEqual({ ok: true });
  });
});
