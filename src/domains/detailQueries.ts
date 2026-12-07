import type { DemandRecord, PersonRecord, Records, RevenueRecord, StaffingRecord, TrainingRecord } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import { quarterOfPeriod, type Scope } from '../app/scope';
import { currentOnly, parsePopulation, parseRegion, s } from './common';
import { scopedPeople } from './growth';
import { isActiveAssignment } from './supplyDemand';
import { stageKey, trainingTargetPeople, type StageKey } from './training';

export const ALL_LEVELS = 'All Levels';

export const levelsOf = (people: PersonRecord[]): string[] => [...new Set(people.map((p) => s(p.level)).filter((x): x is string => x !== null))].sort();

const levelOk = (p: PersonRecord | undefined, level: string): boolean => level === ALL_LEVELS || (!!p && s(p.level) === level);

export function peopleDetail(records: Records, scope: Scope, level = ALL_LEVELS): PersonRecord[] {
  return scopedPeople(records.people, scope.region).filter((p) => levelOk(p, level));
}

export interface SupplyRow {
  person: PersonRecord;
  assignments: StaffingRecord[];
  staffed: boolean;
  statuses: string[];
}

/** One row per distinct EID even when a person holds several assignments. */
export function supplyRows(records: Records, snapshotDate: string, scope: Scope, level = ALL_LEVELS): SupplyRow[] {
  const people = peopleDetail(records, scope, level);
  const staffing = currentOnly(records.staffing);
  return people.map((person) => {
    const mine = staffing.filter((a) => s(a.personEid) === s(person.eid));
    return {
      person,
      assignments: mine,
      staffed: mine.some((a) => isActiveAssignment(a, snapshotDate)),
      statuses: [...new Set(mine.map((a) => s(a.staffingStatus)).filter((x): x is string => x !== null))],
    };
  });
}

export function demandRows(records: Records, scope: Scope, policy: Policy): { record: DemandRecord; eligible: boolean; unmatched: boolean }[] {
  const stages = new Set((policy.eligibleDemandStages ?? []).map((x) => x.toLowerCase()));
  return currentOnly(records.demand)
    .filter((d) => {
      if (scope.region === 'All Regions') return true;
      const r = parseRegion(d.region);
      return r.kind === 'valid' && r.region === scope.region;
    })
    .map((record) => ({
      record,
      eligible: stages.has((s(record.stage) ?? '').toLowerCase()),
      unmatched: /no\s*(suitable\s*)?(match|candidate)/i.test(s(record.matchingStatus) ?? ''),
    }));
}

export interface RevenueDetailRow {
  record: RevenueRecord;
  region: string;
  attributed: boolean;
}

export function revenueRows(records: Records, scope: Scope): RevenueDetailRow[] {
  return currentOnly(records.revenue)
    .filter((r) => quarterOfPeriod(r.period) === scope.quarter)
    .map((record) => {
      const pr = parseRegion(record.region);
      return { record, region: s(record.region) ?? '', attributed: pr.kind === 'valid' };
    })
    .filter((r) => {
      if (scope.region === 'All Regions') return true;
      const pr = parseRegion(r.record.region);
      return pr.kind === 'valid' && pr.region === scope.region;
    });
}

export const submissionGaps = (rows: RevenueDetailRow[]): RevenueDetailRow[] =>
  rows.filter((r) => !s(r.record.submissionStatus) || !s(r.record.submissionDate));

export interface TrainingDetailRow {
  person: PersonRecord;
  record: TrainingRecord;
  stage: StageKey | null;
}

export function trainingRows(
  records: Records,
  scope: Scope,
  policy: Policy,
  sel: { location?: string | null; stage?: string | null } = {},
  level = ALL_LEVELS,
): TrainingDetailRow[] {
  return trainingTargetPeople(records.people, records.training, scope.quarter, scope.region)
    .map((t) => ({ person: t.person, record: t.record, stage: stageKey(t.record.stage, policy) }))
    .filter((r) => (!sel.location || (s(r.record.location) ?? '').toLowerCase() === sel.location.toLowerCase()) && (!sel.stage || r.stage === sel.stage) && levelOk(r.person, level));
}

export const classificationOf = (p: PersonRecord): string => parsePopulation(p.classification) ?? '';

export function breakdown<T>(rows: T[], key: (r: T) => string): [string, number][] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r) || '(missing)', (m.get(key(r) || '(missing)') ?? 0) + 1);
  return [...m].sort(([a], [b]) => a.localeCompare(b));
}
