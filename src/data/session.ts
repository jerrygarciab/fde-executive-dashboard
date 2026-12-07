import { emptyRecords, type Records } from './domainSchemas';
import { buildCandidate, type Candidate } from './exportHistory';
import type { MetricDefinition, Policy, QualityException } from './governanceSchemas';
import type { HistoryBundle, SourceDocument } from './historySchemas';
import { mergeRecords, retryValidation, stampDocument } from './recordVersions';
import { DOMAINS, type SourceLoad } from './sourceSchemas';
import { buildMetricRegister } from '../domains/metricRegister';
import { createCandidate, evaluatePublication, snapshotRecords, usedSourcesOf, type CandidateResult, type PublicationDecision } from '../domains/publication';
import { refreshDate } from '../domains/provenance';
import { runQualityRules } from '../domains/qualityRules';

/** In-session working data for one weekly snapshot; history lives in the verified archive. */
export interface WorkingSet {
  loads: SourceLoad[];
  records: Records;
  exceptions: QualityException[];
  policy: Policy;
}

export const newWorkingSet = (policy: Policy): WorkingSet => ({ loads: [], records: emptyRecords(), exceptions: [], policy });

/** A newer upload of the same source replaces the earlier one in the working set only. */
export function addDocument(ws: WorkingSet, doc: SourceDocument): WorkingSet {
  const replaced = ws.loads.filter((l) => l.sourceName === doc.sourceLoad.sourceName).map((l) => l.id);
  const keep = (xs: { sourceId?: string }[]) => xs.filter((r) => !r.sourceId || !replaced.includes(r.sourceId));
  const base: Records = {
    people: keep(ws.records.people) as never,
    staffing: keep(ws.records.staffing) as never,
    demand: keep(ws.records.demand) as never,
    training: keep(ws.records.training) as never,
    revenue: keep(ws.records.revenue) as never,
  };
  const stamped = stampDocument(doc);
  return {
    ...ws,
    loads: [...ws.loads.filter((l) => !replaced.includes(l.id)), stamped.load],
    records: mergeRecords(base, stamped.records),
    exceptions: ws.exceptions.filter((e) => !replaced.includes(e.sourceLoadId)),
  };
}

export function defaultSnapshotDate(loads: SourceLoad[]): string | null {
  return refreshDate(usedSourcesOf(loads)) ?? loads.map((l) => l.reportingDate).filter((d): d is string => !!d).sort().pop() ?? null;
}

export function validate(ws: WorkingSet, snapshotDate: string | null, now: string): WorkingSet {
  const records = snapshotRecords(ws.records, ws.loads);
  const ex = retryValidation(records, ws.loads, ws.policy, { detectedAt: now, snapshotDate }, ws.exceptions);
  return { ...ws, exceptions: ex };
}

export function definitionsFor(ws: WorkingSet): MetricDefinition[] {
  const used = usedSourcesOf(ws.loads);
  return buildMetricRegister(ws.policy, { reportingDate: refreshDate(used), refreshDate: refreshDate(used) });
}

export function decide(ws: WorkingSet): PublicationDecision {
  return evaluatePublication(ws.exceptions, ws.loads, definitionsFor(ws), ws.policy);
}

export interface PublishArgs {
  ws: WorkingSet;
  snapshotDate: string;
  snapshotId: string;
  now: string;
  prior: HistoryBundle | null;
}

export type PublishResult = { ok: true; candidate: Candidate; decision: PublicationDecision } | { ok: false; decision: PublicationDecision };

/** Validate, evaluate publication and build the immutable candidate bundle. */
export async function publishCandidate(a: PublishArgs): Promise<PublishResult & { ws: WorkingSet }> {
  const ws = validate(a.ws, a.snapshotDate, a.now);
  const defs = definitionsFor(ws);
  const prior = a.prior?.snapshots.slice().sort((x, y) => x.reportingSnapshotDate.localeCompare(y.reportingSnapshotDate)).pop() ?? null;
  const result: CandidateResult = createCandidate({
    snapshotId: a.snapshotId,
    snapshotDate: a.snapshotDate,
    createdAt: a.now,
    records: ws.records,
    loads: ws.loads,
    exceptions: ws.exceptions,
    definitions: defs,
    policy: ws.policy,
    priorSnapshotId: prior?.id ?? null,
  });
  if (!result.ok) return { ok: false, decision: result.decision, ws };
  const candidate = await buildCandidate({
    prior: a.prior,
    loads: ws.loads,
    records: snapshotRecords(ws.records, ws.loads, false),
    snapshot: result.snapshot,
    exceptions: ws.exceptions,
    definitions: defs,
    policy: ws.policy,
    now: a.now,
  });
  return { ok: true, candidate, decision: result.decision, ws };
}

export const DOMAIN_LIST = DOMAINS;
export { runQualityRules };
