import type { DemandRecord, PersonRecord, StaffingRecord } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import { quarterOfDate, type Quarter, type RegionChoice } from '../app/scope';
import { addDays, currentOnly, dateOrNull, n, parsePopulation, parseRegion, s, type PopSplit } from './common';
import { empty, na, ok, pending, type MV } from './metricState';
import { scopedPeople } from './growth';

export type GapStatus = 'Covered' | 'Tight' | 'Shortage';

export interface GapMetric {
  gap: number;
  status: MV<GapStatus>;
}

export interface SupplyDemandMetrics {
  staffed: MV<PopSplit>;
  available: MV<PopSplit>;
  openDemand: MV<PopSplit>;
  becomingAvailable90: MV<PopSplit>;
  fdeGap: MV<GapMetric>;
  aiGap: MV<GapMetric>;
}

export interface SupplyDemandInput {
  people: PersonRecord[];
  staffing: StaffingRecord[];
  demand: DemandRecord[];
}

export const isActiveAssignment = (a: StaffingRecord, snapshotDate: string): boolean => {
  const alloc = n(a.allocation);
  const start = dateOrNull(a.start);
  const end = dateOrNull(a.end);
  if (alloc === null || alloc <= 0 || alloc > 100 || !start || start > snapshotDate) return false;
  if (s(a.end) !== null && !end) return false;
  return end === null || end >= snapshotDate;
};

function splitEids(eids: Set<string>, byEid: Map<string, PersonRecord>): PopSplit {
  let fde = 0;
  let ai = 0;
  for (const e of eids) {
    const p = parsePopulation(byEid.get(e)?.classification);
    if (p === 'FDE') fde++;
    else if (p === 'AI Native') ai++;
  }
  return { total: fde + ai, fde, ai };
}

export function gapStatus(gap: number, policy: Policy): MV<GapStatus> {
  const t = policy.gapThresholds;
  if (!t) return pending('Definition pending', 'Covered/Tight/Shortage boundaries are not approved.');
  return ok(gap >= t.coveredMin ? 'Covered' : gap >= t.tightMin ? 'Tight' : 'Shortage');
}

const gapOf = (avail: MV<PopSplit>, demand: MV<PopSplit>, key: 'fde' | 'ai', policy: Policy): MV<GapMetric> => {
  if (avail.state !== 'ok') return avail as MV<GapMetric>;
  if (demand.state !== 'ok') return demand as MV<GapMetric>;
  const gap = avail.value[key] - demand.value[key];
  return ok({ gap, status: gapStatus(gap, policy) });
};

export function computeSupplyDemand(
  input: SupplyDemandInput,
  snapshotDate: string,
  quarter: Quarter,
  region: RegionChoice,
  policy: Policy,
  mode: 'snapshot' | 'future' = 'snapshot',
  sourcesAvailable = { hr: true, tracker: true },
): SupplyDemandMetrics {
  const src = pending('Source to be confirmed', 'The staffing and demand tracker or HR report is not loaded.');
  const people = scopedPeople(input.people, region);
  const byEid = new Map(people.map((p) => [s(p.eid)!, p]));

  // Demand does not depend on the staffing join, only on its own regions.
  const openDemand = ((): MV<PopSplit> => {
    if (!sourcesAvailable.tracker) return src;
    if (!policy.eligibleDemandStages) return pending('Definition pending', 'Eligible open demand stages are not approved (OQ-08).');
    const stages = new Set(policy.eligibleDemandStages.map((x) => x.toLowerCase()));
    const eligible = currentOnly(input.demand).filter((d) => stages.has((s(d.stage) ?? '').toLowerCase()));
    const inPeriod = mode === 'future' ? eligible.filter((d) => quarterOfDate(dateOrNull(d.expectedStart)) === quarter) : eligible;
    if (!currentOnly(input.demand).length || !inPeriod.length) return mode === 'future' ? na('No demand is expected to start in this future quarter') : empty();
    if (inPeriod.some((d) => parseRegion(d.region).kind !== 'valid'))
      return pending('Definition pending', 'Demand region is missing, invalid, unmapped or ambiguous; regional measure not established.');
    const scoped = region === 'All Regions' ? inPeriod : inPeriod.filter((d) => {
      const r = parseRegion(d.region);
      return r.kind === 'valid' && r.region === region;
    });
    if (!scoped.length) return empty();
    let fde = 0;
    let ai = 0;
    for (const d of scoped) {
      const req = n(d.requiredPeople);
      if (req === null || req < 0) continue;
      const pop = parsePopulation(d.requiredPopulation);
      if (pop === 'FDE') fde += req;
      else if (pop === 'AI Native') ai += req;
    }
    return ok({ total: fde + ai, fde, ai });
  })();

  if (mode === 'future') {
    const unavailable = na('Unavailable for a future quarter');
    return { staffed: unavailable, available: unavailable, openDemand, becomingAvailable90: unavailable, fdeGap: unavailable, aiGap: unavailable };
  }
  if (!sourcesAvailable.hr || !sourcesAvailable.tracker) {
    return { staffed: src, available: src, openDemand, becomingAvailable90: src, fdeGap: src, aiGap: src };
  }

  const staffing = currentOnly(input.staffing);
  const active = staffing.filter((a) => {
    const e = s(a.personEid);
    return e !== null && byEid.has(e) && isActiveAssignment(a, snapshotDate);
  });
  const staffedEids = new Set(active.map((a) => s(a.personEid)!));
  const staffed: MV<PopSplit> = !people.length || !staffing.length ? empty() : ok(splitEids(staffedEids, byEid));

  const available: MV<PopSplit> = ((): MV<PopSplit> => {
    if (!policy.availableStatuses) return pending('Definition pending', 'Available eligibility is not approved (OQ-08).');
    if (!people.length || !staffing.length) return empty();
    const ok_ = new Set(policy.availableStatuses.map((x) => x.toLowerCase()));
    const eids = new Set<string>();
    for (const a of staffing) {
      const e = s(a.personEid);
      if (e && byEid.has(e) && !staffedEids.has(e) && ok_.has((s(a.staffingStatus) ?? '').toLowerCase())) eids.add(e);
    }
    return ok(splitEids(eids, byEid));
  })();

  const becomingAvailable90: MV<PopSplit> = ((): MV<PopSplit> => {
    if (!people.length || !staffing.length) return empty();
    const end = addDays(snapshotDate, 90);
    const eids = new Set<string>();
    const missing = new Set<string>();
    for (const a of active) {
      const e = s(a.personEid)!;
      const d = dateOrNull(a.availabilityDate);
      if (!d) missing.add(e);
      else if (d >= snapshotDate && d <= end) eids.add(e);
    }
    const noDate = [...missing].filter((e) => !eids.has(e)).length;
    return ok(splitEids(eids, byEid), noDate ? `${noDate} staffed ${noDate === 1 ? 'person has' : 'people have'} no valid Availability Date; this count is not complete.` : undefined);
  })();

  return {
    staffed,
    available,
    openDemand,
    becomingAvailable90,
    fdeGap: gapOf(available, openDemand, 'fde', policy),
    aiGap: gapOf(available, openDemand, 'ai', policy),
  };
}
