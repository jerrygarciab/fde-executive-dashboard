import { describe, expect, it } from 'vitest';
import { parseHistoryBundle } from '../../src/data/localJsonAdapter';
import { correctRecord } from '../../src/data/recordVersions';
import { findSnapshot, listSnapshots, recordsOfSnapshot, recordsOfSource, versionsOf } from '../../src/data/historyLookup';
import { publishCandidate } from '../../src/data/session';
import type { HistoryBundle } from '../../src/data/historySchemas';
import { DOMAINS } from '../../src/data/sourceSchemas';
import { populationSeries } from '../../src/domains/populationHistory';
import { approvedPolicy } from '../fixtures/builders';
import { readFixture, workingSetOf } from '../fixtures/helpers';

const NOW = '2027-01-08T23:00:00.000Z';
const ctx = { effectiveDate: '2027-01-09', loadTimestamp: '2027-01-09T10:00:00Z' };

async function twoSnapshotsWithCorrections() {
  const ws1 = workingSetOf({ date: '2026-12-04', tag: 'a' });
  const first = await publishCandidate({ ws: ws1, snapshotDate: '2026-12-04', snapshotId: 'snap-1', now: '2026-12-04T23:00:00.000Z', prior: null });
  if (!first.ok) throw new Error('setup');
  // A second load, then a correction in each source domain, published as a new snapshot.
  let ws2 = workingSetOf({ date: '2027-01-08', tag: 'b' });
  const patches: [(typeof DOMAINS)[number], Record<string, unknown>][] = [
    ['people', { level: 'L9' }],
    ['staffing', { client: 'Corrected Client' }],
    ['demand', { requiredLevel: 'L9' }],
    ['training', { owner: 'Corrected Owner' }],
    ['revenue', { project: 'Corrected Project' }],
  ];
  const originals: Record<string, unknown> = {};
  for (const [domain, patch] of patches) {
    const rec = ws2.records[domain].find((r) => r.isCurrent !== false)!;
    originals[domain] = { uid: rec.recordUid, ...Object.fromEntries(Object.keys(patch).map((k) => [k, (rec as Record<string, unknown>)[k]])) };
    const r = correctRecord(ws2.records, domain, rec.recordUid!, patch, ctx);
    if (!r.ok) throw new Error('setup');
    ws2 = { ...ws2, records: r.records };
  }
  const second = await publishCandidate({ ws: ws2, snapshotDate: '2027-01-08', snapshotId: 'snap-2', now: NOW, prior: first.candidate.bundle });
  if (!second.ok) throw new Error('setup');
  return { first, second, originals };
}

describe('history round trip', () => {
  it('retains original records and provenance for all five domains after a second load and correction', async () => {
    const { second, originals } = await twoSnapshotsWithCorrections();
    const reparsed = await parseHistoryBundle(second.candidate.bytes);
    expect(reparsed.ok && reparsed.value.identityConsistent).toBe(true);
    if (!reparsed.ok) return;
    const bundle: HistoryBundle = reparsed.value.bundle;
    expect(bundle.snapshots.map((s) => s.id)).toEqual(['snap-1', 'snap-2']);
    expect(bundle.snapshots[1]!.priorSnapshotId).toBe('snap-1');

    // The first snapshot still returns exactly what was reported originally.
    const s1 = recordsOfSnapshot(bundle, 'snap-1')!;
    expect(s1.people).toHaveLength(12);
    expect(s1.people[0]).toMatchObject({ level: 'L5', reportingDate: '2026-12-04', isCurrent: true, version: 1, sourceId: expect.stringContaining('-a') });
    expect(s1.staffing[0]!.client).toBe('Client X');
    expect(s1.demand[0]!.requiredLevel).toBe('L5');
    expect(s1.training[0]!.owner).toBe('Synthetic Training Owner');
    expect(s1.revenue[0]!.project).toBe('Project A');

    for (const d of DOMAINS) {
      const o = originals[d] as { uid: string } & Record<string, unknown>;
      const lineage = (bundle.recordVersions[d].find((r) => r.recordUid === o.uid)!.lineageId ?? o.uid)!;
      const versions = versionsOf(bundle, d, lineage);
      expect(versions.map((v) => v.version), d).toEqual([1, 2]);
      expect(versions[0]).toMatchObject({ isCurrent: false, expirationDate: '2027-01-09', supersedesUid: null });
      expect(versions[1]).toMatchObject({ isCurrent: true, supersedesUid: o.uid });
      for (const k of Object.keys(o).filter((k) => k !== 'uid')) expect((versions[0] as unknown as Record<string, unknown>)[k], `${d}.${k}`).toBe(o[k]);
      for (const f of ['sourceId', 'reportingDate', 'loadTimestamp', 'effectiveDate', 'isCurrent', 'recordUid', 'lineageId', 'version'] as const) expect(versions[0]![f], `${d}.${f}`).toBeDefined();
    }
    expect(recordsOfSource(bundle, bundle.sourceLoads[0]!.id).people.length + recordsOfSource(bundle, bundle.sourceLoads[0]!.id).staffing.length).toBeGreaterThan(0);
    expect(findSnapshot(bundle, 'snap-2')!.recordUids.length).toBeGreaterThan(0);
    expect(listSnapshots(bundle).map((s) => s.id)).toEqual(['snap-1', 'snap-2']);
  });

  it('keeps invalid records and original optional fields through the round trip', async () => {
    const ws = workingSetOf({}, approvedPolicy({ severities: { '*': 'blocking' } }), (d) => { (d.hr.records.people[0] as { classification: unknown }).classification = 'Wizard'; });
    const blocked = await publishCandidate({ ws, snapshotDate: '2026-12-04', snapshotId: 'x', now: NOW, prior: null });
    expect(blocked.ok).toBe(false);
    const dispositioned = { ...blocked.ws, exceptions: blocked.ws.exceptions.map((e) => ({ ...e, status: 'dispositioned' as const, owner: 'Owner', disposition: 'Accepted' })) };
    const ok = await publishCandidate({ ws: dispositioned, snapshotDate: '2026-12-04', snapshotId: 'x', now: NOW, prior: null });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    const parsed = await parseHistoryBundle(ok.candidate.bytes);
    expect(parsed.ok && parsed.value.bundle.recordVersions.people[0]!.classification).toBe('Wizard');
    expect(parsed.ok && parsed.value.bundle.exceptions.some((e) => e.rule === 'people.invalid_classification')).toBe(true);
    expect(parsed.ok && parsed.value.bundle.recordVersions.people[0]!.expirationDate).toBeNull();
  });
});

describe('population series', () => {
  const bundle = async () => {
    const r = await parseHistoryBundle(readFixture('published-history.json'));
    if (!r.ok) throw new Error('fixture');
    return r.value.bundle;
  };

  it('returns scoped points per month and explicit gaps, never zero', async () => {
    const b = await bundle();
    // Add a third snapshot three months later in a copy to create missing periods.
    const third = { ...b.snapshots[1]!, id: 'syn-3', reportingSnapshotDate: '2027-03-05' };
    const series = populationSeries({ ...b, snapshots: [...b.snapshots, third] }, 'All Regions');
    expect(series.map((p) => p.period)).toEqual(['2026-12', '2027-01', '2027-02', '2027-03']);
    expect(series[0]).toMatchObject({ status: 'point', total: 12, fde: 7, ai: 5 });
    expect(series[2]).toEqual({ period: '2027-02', status: 'missing' });
  });

  it('scopes by region and is empty without snapshots', async () => {
    const b = await bundle();
    expect(populationSeries(b, 'US')[0]).toMatchObject({ status: 'point', total: 4 });
    expect(populationSeries({ ...b, snapshots: [] }, 'US')).toEqual([]);
    expect(populationSeries(b, 'Mexico')[0]).toMatchObject({ total: 3 });
  });

  it('reports pending population states without presenting them as zero', async () => {
    const b = await bundle();
    const pendingMetrics = JSON.parse(JSON.stringify(b.snapshots[0]!.scopedMetrics));
    pendingMetrics['FY27 Q2|US'].growth.population = { state: 'pending', label: 'Definition pending', reason: 'x' };
    const series = populationSeries({ ...b, snapshots: [{ ...b.snapshots[0]!, scopedMetrics: pendingMetrics }] }, 'US');
    expect(series[0]).toMatchObject({ status: 'pending', label: 'Definition pending' });
  });
});
