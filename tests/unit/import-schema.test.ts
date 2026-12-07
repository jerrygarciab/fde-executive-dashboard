import { describe, expect, it } from 'vitest';
import { parseHistoryBundle, parseSourceDocument, parsePolicyDocument } from '../../src/data/localJsonAdapter';
import { parseVerificationRecord, restoreArchive } from '../../src/data/restoreHistory';
import { sha256Hex, toBytes } from '../../src/data/fingerprint';
import { SourceDocumentSchema, HistoryBundleSchema } from '../../src/data/historySchemas';
import { stampDocument } from '../../src/data/recordVersions';
import { addDocument, newWorkingSet, validate } from '../../src/data/session';
import { approvedPolicy, syntheticDocs } from '../fixtures/builders';
import { readFixture } from '../fixtures/helpers';

const text = (o: unknown) => toBytes(JSON.stringify(o));
const bundleBytes = readFixture('published-history.json');
const recordText = new TextDecoder().decode(readFixture('verification-record.json'));

describe('history import', () => {
  it('rejects malformed JSON with an actionable error', async () => {
    const r = await parseHistoryBundle(toBytes('{ not json'));
    expect(r).toMatchObject({ ok: false, error: { code: 'malformed_json' } });
    if (!r.ok) expect(r.error.guidance.length).toBeGreaterThan(10);
  });
  it('rejects non-object and invalid UTF-8 input', async () => {
    expect(await parseHistoryBundle(toBytes('[1]'))).toMatchObject({ ok: false, error: { code: 'missing_envelope' } });
    expect(await parseHistoryBundle(new Uint8Array([0xff, 0xfe, 0xfd]))).toMatchObject({ ok: false, error: { code: 'malformed_json' } });
  });
  it('rejects an unsupported schema version', async () => {
    const b = JSON.parse(new TextDecoder().decode(bundleBytes));
    b.schemaVersion = 99;
    expect(await parseHistoryBundle(text(b))).toMatchObject({ ok: false, error: { code: 'unsupported_version' } });
  });
  it('rejects a missing envelope identity', async () => {
    const b = JSON.parse(new TextDecoder().decode(bundleBytes));
    delete b.bundleId;
    expect(await parseHistoryBundle(text(b))).toMatchObject({ ok: false, error: { code: 'missing_envelope' } });
    delete b.schemaVersion;
    expect(await parseHistoryBundle(text(b))).toMatchObject({ ok: false, error: { code: 'missing_envelope' } });
  });
  it('rejects a structurally invalid bundle', async () => {
    const b = JSON.parse(new TextDecoder().decode(bundleBytes));
    b.snapshots = 'nope';
    expect(await parseHistoryBundle(text(b))).toMatchObject({ ok: false, error: { code: 'invalid_structure' } });
  });
  it('accepts the synthetic published bundle and confirms its own identity', async () => {
    const r = await parseHistoryBundle(bundleBytes);
    expect(r.ok && r.value.identityConsistent).toBe(true);
    expect(r.ok && r.value.bundle.snapshots).toHaveLength(2);
  });
  it('flags altered content whose embedded identity no longer matches', async () => {
    const b = JSON.parse(new TextDecoder().decode(bundleBytes));
    b.recordVersions.people[0].name = 'Tampered';
    const r = await parseHistoryBundle(text(b));
    expect(r.ok && r.value.identityConsistent).toBe(false);
  });
});

describe('source documents', () => {
  it('accepts normalized records that are parseable but invalid and keeps them', () => {
    const doc = syntheticDocs().hr;
    doc.records.people.push({ eid: null, name: 'Bad', classification: 'Wizard', location: 'Atlantis', hiringPath: 42 as never } as never);
    const r = parseSourceDocument(text(doc));
    expect(r.ok && r.value.records.people).toHaveLength(13);
  });
  it('rejects unsupported versions and missing identity', () => {
    const doc = { ...syntheticDocs().hr, schemaVersion: 2 };
    expect(parseSourceDocument(text(doc))).toMatchObject({ ok: false, error: { code: 'unsupported_version' } });
    const { sourceLoad: _omit, ...rest } = syntheticDocs().hr;
    void _omit;
    expect(parseSourceDocument(text(rest))).toMatchObject({ ok: false, error: { code: 'missing_envelope' } });
  });
  it('preserves a missing source reporting date as unknown and keeps optional provenance optional', () => {
    const doc = syntheticDocs({ dates: { hr: null } }).hr;
    expect(SourceDocumentSchema.parse(JSON.parse(JSON.stringify(doc))).sourceLoad.reportingDate).toBeNull();
    const stamped = stampDocument(doc);
    expect(stamped.records.people[0]!.reportingDate).toBeNull();
    expect(stamped.records.people[0]!.expirationDate).toBeNull();
    expect(stamped.records.people[0]!.sourceRecordId).toBeUndefined();
    expect(stamped.records.people[0]).toMatchObject({ isCurrent: true, version: 1, snapshotId: null });
  });
  it('rejects an invalid approved-configuration document', () => {
    expect(parsePolicyDocument(text({ schemaVersion: 1, kind: 'policy', policy: { revenueOutlook: { meetTolerancePct: -1, approvalRef: 'x' } } }))).toMatchObject({ ok: false });
    expect(parsePolicyDocument(text({ schemaVersion: 1, kind: 'policy', policy: approvedPolicy() }))).toMatchObject({ ok: true });
  });
  it('raises an exception for a missing source date on import without discarding records', () => {
    let ws = newWorkingSet(approvedPolicy());
    ws = addDocument(ws, syntheticDocs({ dates: { hr: null } }).hr);
    ws = validate(ws, '2026-12-04', '2026-12-04T00:00:00Z');
    expect(ws.exceptions.some((e) => e.rule === 'source.missing_reporting_date')).toBe(true);
    expect(ws.records.people).toHaveLength(12);
  });
});

describe('verification record and restore', () => {
  it('parses a valid record and rejects others', () => {
    expect(parseVerificationRecord(recordText).ok).toBe(true);
    expect(parseVerificationRecord('').ok).toBe(false);
    expect(parseVerificationRecord('{').ok).toBe(false);
    expect(parseVerificationRecord(JSON.stringify({ version: 2, bundleId: 'x', algorithm: 'SHA-256', fingerprint: 'a'.repeat(64) })).ok).toBe(false);
    expect(parseVerificationRecord(JSON.stringify({ version: 1, bundleId: 'x', algorithm: 'MD5', fingerprint: 'a'.repeat(64) })).ok).toBe(false);
    expect(parseVerificationRecord(JSON.stringify({ version: 1, bundleId: 'x', algorithm: 'SHA-256', fingerprint: 'A'.repeat(64) })).ok).toBe(false);
  });
  it('restores verified status only with a matching separately retained record', async () => {
    const r = await restoreArchive(bundleBytes, recordText);
    expect(r.ok && r.archive.verification.status).toBe('verified');
    expect(r.ok && r.archive.fingerprint).toBe(await sha256Hex(bundleBytes));
  });
  it('leaves the archive unverified for missing, malformed, unsupported or mismatched evidence', async () => {
    const rec = JSON.parse(recordText);
    const cases: [string, string | null][] = [
      ['missing', null],
      ['malformed', '{oops'],
      ['unsupported', JSON.stringify({ ...rec, version: 2 })],
      ['wrong bundle', JSON.stringify({ ...rec, bundleId: 'other' })],
      ['wrong fingerprint', JSON.stringify({ ...rec, fingerprint: '0'.repeat(64) })],
    ];
    for (const [name, rt] of cases) {
      const r = await restoreArchive(bundleBytes, rt);
      expect(r.ok && r.archive.verification.status, name).toBe('unverified');
    }
  });
  it('detects changed file bytes even when embedded identities are unchanged', async () => {
    const changed = toBytes(new TextDecoder().decode(bundleBytes) + '\n');
    const r = await restoreArchive(changed, recordText);
    expect(r.ok && r.archive.verification.status).toBe('unverified');
    expect(r.ok && r.archive.identityConsistent).toBe(true);
  });
  it('treats an unparseable archive as an import failure and a self-reported hash as no evidence', async () => {
    expect(await restoreArchive(toBytes('garbage'), recordText)).toMatchObject({ ok: false });
    const b = JSON.parse(new TextDecoder().decode(bundleBytes));
    b.verified = true;
    b.fingerprint = 'x';
    const r = await restoreArchive(text(b), null);
    expect(r.ok && r.archive.verification.status).toBe('unverified');
  });
  it('keeps the full bundle schema round-trippable', () => {
    const b = JSON.parse(new TextDecoder().decode(bundleBytes));
    expect(HistoryBundleSchema.safeParse(b).success).toBe(true);
  });
});
