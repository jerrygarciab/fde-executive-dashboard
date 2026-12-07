import type { Records } from '../data/domainSchemas';
import type { MetricDefinition, Policy, QualityException } from '../data/governanceSchemas';
import type { Snapshot } from '../data/historySchemas';
import { DOMAIN_SOURCE, DOMAINS, type SourceLoad } from '../data/sourceSchemas';
import { registerStatus } from './metricRegister';
import { computeAllScopes } from './scopedMetrics';
import { refreshDate } from './provenance';
import { summarizeExceptions, type QualitySummary } from './qualityRules';

export interface PublicationDecision {
  eligible: boolean;
  summary: QualitySummary;
  blockers: string[];
  warnings: string[];
}

const MISSING_TARGET_RULE = 'revenue.missing_quarter_target';

/** Warnings publish only when allowed: a missing revenue target, or a rule the owner approved (OQ-09). */
const warningPublishes = (e: QualityException, policy: Policy): boolean =>
  e.rule === MISSING_TARGET_RULE || policy.publishableWarningRules.includes(e.rule) || policy.publishableWarningRules.includes('*');

export function evaluatePublication(
  exceptions: QualityException[],
  loads: SourceLoad[],
  defs: MetricDefinition[],
  policy: Policy,
): PublicationDecision {
  const summary = summarizeExceptions(exceptions);
  const open = exceptions.filter((e) => e.status === 'open');
  const blockers: string[] = [];
  const warnings: string[] = [];
  if (!loads.length) blockers.push('No source has been loaded.');
  if (loads.some((l) => l.sourceStatus === 'failed')) blockers.push('A source load failed; resolve it before publishing.');
  const unassigned = open.filter((e) => e.severity === 'unassigned').length;
  const blocking = open.filter((e) => e.severity === 'blocking').length;
  if (unassigned) blockers.push(`${unassigned} data quality issue(s) have no assigned severity and block publication.`);
  if (blocking) blockers.push(`${blocking} unresolved blocking issue(s).`);
  for (const e of open.filter((x) => x.severity === 'warning')) {
    if (warningPublishes(e, policy)) warnings.push(`${e.rule}: ${e.reason}`);
    else blockers.push(`Warning ${e.rule} has no approved publication policy (OQ-09).`);
  }
  const pendingDefs = registerStatus(defs).filter((s) => !s.complete);
  if (pendingDefs.length) warnings.push(`${pendingDefs.length} metric(s) lack an owner or approval; their values stay pending and are not published.`);
  return { eligible: blockers.length === 0, summary, blockers, warnings };
}

export interface CandidateInput {
  snapshotId: string;
  snapshotDate: string;
  createdAt: string;
  records: Records;
  loads: SourceLoad[];
  exceptions: QualityException[];
  definitions: MetricDefinition[];
  policy: Policy;
  priorSnapshotId?: string | null;
}

export function usedSourcesOf(loads: SourceLoad[]): { sourceName: string; reportingDate: string | null }[] {
  const seen = new Map<string, string | null>();
  for (const l of loads) {
    if (l.sourceStatus === 'failed') continue;
    const d = l.reportingDate ?? null;
    if (!seen.has(l.sourceName)) {
      seen.set(l.sourceName, d);
      continue;
    }
    // Keep the oldest date per source; an unknown date stays unknown.
    const prev = seen.get(l.sourceName)!;
    if (prev !== null && (d === null || d < prev)) seen.set(l.sourceName, d);
  }
  return [...seen].map(([sourceName, reportingDate]) => ({ sourceName, reportingDate }));
}

/** Record versions that belong to the given source loads; optionally only the current ones. */
export function snapshotRecords(records: Records, loads: SourceLoad[], onlyCurrent = true): Records {
  const ids = new Set(loads.map((l) => l.id));
  const pick = <T extends { sourceId?: string; isCurrent?: boolean }>(xs: T[]) => xs.filter((r) => r.sourceId && ids.has(r.sourceId) && (!onlyCurrent || r.isCurrent !== false));
  return {
    people: pick(records.people),
    staffing: pick(records.staffing),
    demand: pick(records.demand),
    training: pick(records.training),
    revenue: pick(records.revenue),
  };
}

export type CandidateResult = { ok: true; snapshot: Snapshot; decision: PublicationDecision } | { ok: false; decision: PublicationDecision };

/** Immutable publication candidate; a blocked decision never produces a snapshot. */
export function createCandidate(input: CandidateInput): CandidateResult {
  const decision = evaluatePublication(input.exceptions, input.loads, input.definitions, input.policy);
  if (!decision.eligible) return { ok: false, decision };
  const used = usedSourcesOf(input.loads);
  const records = snapshotRecords(input.records, input.loads);
  const uids = DOMAINS.flatMap((d) => (records[d] as { recordUid?: string }[]).map((r) => r.recordUid!).filter(Boolean));
  const snapshot: Snapshot = {
    id: input.snapshotId,
    reportingSnapshotDate: input.snapshotDate,
    createdAt: input.createdAt,
    sourceLoadIds: input.loads.map((l) => l.id),
    recordUids: uids,
    usedSources: used,
    refreshDate: refreshDate(used),
    scopedMetrics: computeAllScopes(records, input.loads, input.snapshotDate, input.policy),
    definitions: input.definitions,
    qualitySummary: decision.summary,
    publicationState: 'published',
    priorSnapshotId: input.priorSnapshotId ?? null,
  };
  return { ok: true, snapshot: Object.freeze(snapshot) as Snapshot, decision };
}

export const ALL_DOMAIN_SOURCES = DOMAINS.map((d) => DOMAIN_SOURCE[d]);

export type RefreshOutcome =
  | { kind: 'published'; snapshot: Snapshot }
  | { kind: 'blocked'; decision: PublicationDecision; fallback: Snapshot | null; refreshFailed: boolean };

/** A failed refresh keeps the previous published snapshot; with none, nothing is shown. */
export function refreshOrFallback(result: CandidateResult, prior: Snapshot | null): RefreshOutcome {
  if (result.ok) return { kind: 'published', snapshot: result.snapshot };
  return { kind: 'blocked', decision: result.decision, fallback: prior, refreshFailed: prior !== null };
}
