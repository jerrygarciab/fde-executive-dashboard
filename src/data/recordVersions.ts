import type { AnyRecord, Records } from './domainSchemas';
import type { Policy, QualityException } from './governanceSchemas';
import type { DomainName, SourceLoad } from './sourceSchemas';
import { DOMAINS } from './sourceSchemas';
import type { SourceDocument } from './historySchemas';
import { runQualityRules, type QualityContext } from '../domains/qualityRules';

/** Attach common provenance to normalized source records (parsed values are untouched). */
export function stampDocument(doc: SourceDocument, snapshotId: string | null = null): { load: SourceLoad; records: Records } {
  const load = doc.sourceLoad;
  const records: Records = { people: [], staffing: [], demand: [], training: [], revenue: [] };
  for (const d of DOMAINS) {
    (records[d] as AnyRecord[]) = doc.records[d].map((r, i) => {
      const uid = `${d}:${load.id}:${i}`;
      return {
        ...r,
        sourceId: load.id,
        snapshotId: r.snapshotId ?? snapshotId,
        reportingDate: load.reportingDate ?? null,
        loadTimestamp: load.loadTime,
        effectiveDate: r.effectiveDate ?? load.reportingDate ?? null,
        expirationDate: r.expirationDate ?? null,
        isCurrent: r.isCurrent ?? true,
        recordUid: r.recordUid ?? uid,
        lineageId: r.lineageId ?? uid,
        version: r.version ?? 1,
        supersedesUid: r.supersedesUid ?? null,
      } as AnyRecord;
    }) as never;
  }
  return { load, records };
}

export function mergeRecords(a: Records, b: Records): Records {
  return {
    people: [...a.people, ...b.people],
    staffing: [...a.staffing, ...b.staffing],
    demand: [...a.demand, ...b.demand],
    training: [...a.training, ...b.training],
    revenue: [...a.revenue, ...b.revenue],
  };
}

export interface CorrectionContext {
  effectiveDate: string;
  loadTimestamp: string;
}

export type CorrectionResult = { ok: true; records: Records; newUid: string } | { ok: false; error: string };

/** A correction adds a linked version; the earlier record is expired but never altered or removed. */
export function correctRecord(
  records: Records,
  domain: DomainName,
  recordUid: string,
  patch: Record<string, unknown>,
  ctx: CorrectionContext,
): CorrectionResult {
  const list = records[domain] as AnyRecord[];
  const idx = list.findIndex((r) => r.recordUid === recordUid);
  if (idx < 0) return { ok: false, error: `Record ${recordUid} was not found.` };
  const old = list[idx]!;
  if (old.isCurrent === false) return { ok: false, error: 'Only the current version of a record can be corrected.' };
  const version = (old.version ?? 1) + 1;
  const lineage = old.lineageId ?? recordUid;
  const newUid = `${lineage}:v${version}`;
  const next = {
    ...old,
    ...patch,
    recordUid: newUid,
    lineageId: lineage,
    version,
    supersedesUid: recordUid,
    isCurrent: true,
    effectiveDate: ctx.effectiveDate,
    expirationDate: null,
    loadTimestamp: ctx.loadTimestamp,
  } as AnyRecord;
  const expired = { ...old, isCurrent: false, expirationDate: ctx.effectiveDate } as AnyRecord;
  const copy = list.slice();
  copy[idx] = expired;
  copy.push(next);
  return { ok: true, records: { ...records, [domain]: copy } as Records, newUid };
}

/** Re-run validation after a correction, retaining owner dispositions of exceptions that persist. */
export function retryValidation(
  records: Records,
  loads: SourceLoad[],
  policy: Policy,
  ctx: QualityContext,
  previous: QualityException[],
): QualityException[] {
  const fresh = runQualityRules(records, loads, policy, ctx);
  const prev = new Map(previous.map((e) => [e.id, e]));
  const merged = fresh.map((e) => {
    const p = prev.get(e.id);
    return p ? { ...e, status: p.status === 'corrected' ? 'open' : p.status, owner: p.owner ?? e.owner, disposition: p.disposition ?? null, detectedAt: p.detectedAt } : e;
  });
  const freshIds = new Set(fresh.map((e) => e.id));
  const resolved = previous
    .filter((p) => !freshIds.has(p.id))
    .map((p) => (p.status === 'open' ? { ...p, status: 'corrected' as const, disposition: p.disposition ?? 'Resolved by a corrected record version.' } : p));
  return [...merged, ...resolved];
}

export function disposeException(ex: QualityException[], id: string, owner: string, disposition: string): QualityException[] {
  return ex.map((e) => (e.id === id ? { ...e, status: 'dispositioned' as const, owner, disposition } : e));
}

export type MembershipResult = { ok: true; records: Records; newUid: string } | { ok: false; error: string };

/** Editing target membership creates a new membership version; approval is required before it can be published. */
export function setTrainingMembership(
  records: Records,
  recordUid: string,
  member: boolean,
  approvedBy: string | null,
  ctx: CorrectionContext,
): MembershipResult {
  if (!approvedBy || !approvedBy.trim()) return { ok: false, error: 'An approver must be recorded before target membership changes can be published.' };
  const old = records.training.find((t) => t.recordUid === recordUid);
  if (!old) return { ok: false, error: `Training record ${recordUid} was not found.` };
  const res = correctRecord(records, 'training', recordUid, { targetMember: member, membershipVersion: (old.membershipVersion ?? 1) + 1, validationStatus: `Membership change approved by ${approvedBy.trim()}` }, ctx);
  return res.ok ? { ok: true, records: res.records, newUid: res.newUid } : res;
}
