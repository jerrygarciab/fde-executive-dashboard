import type { AnyRecord, Records } from './domainSchemas';
import type { HistoryBundle, Snapshot } from './historySchemas';
import { DOMAINS, type DomainName } from './sourceSchemas';

export const findSnapshot = (bundle: HistoryBundle, id: string): Snapshot | undefined => bundle.snapshots.find((s) => s.id === id);

/** The exact record versions a snapshot reported, regardless of later corrections. */
export function recordsOfSnapshot(bundle: HistoryBundle, snapshotId: string): Records | null {
  const snap = findSnapshot(bundle, snapshotId);
  if (!snap) return null;
  const uids = new Set(snap.recordUids);
  const out = { people: [], staffing: [], demand: [], training: [], revenue: [] } as Records;
  for (const d of DOMAINS) {
    (out[d] as AnyRecord[]) = (bundle.recordVersions[d] as AnyRecord[]).filter((r) => r.recordUid && uids.has(r.recordUid));
  }
  return out;
}

export function recordsOfSource(bundle: HistoryBundle, sourceLoadId: string): Records {
  const out = { people: [], staffing: [], demand: [], training: [], revenue: [] } as Records;
  for (const d of DOMAINS) {
    (out[d] as AnyRecord[]) = (bundle.recordVersions[d] as AnyRecord[]).filter((r) => r.sourceId === sourceLoadId);
  }
  return out;
}

/** All versions of one logical record, oldest first. */
export function versionsOf(bundle: HistoryBundle, domain: DomainName, lineageId: string): AnyRecord[] {
  return (bundle.recordVersions[domain] as AnyRecord[])
    .filter((r) => (r.lineageId ?? r.recordUid) === lineageId)
    .sort((a, b) => (a.version ?? 1) - (b.version ?? 1));
}

export function listSnapshots(bundle: HistoryBundle): Snapshot[] {
  return [...bundle.snapshots].sort((a, b) => a.reportingSnapshotDate.localeCompare(b.reportingSnapshotDate));
}
