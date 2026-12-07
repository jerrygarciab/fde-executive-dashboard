import type { PersonRecord, TrainingRecord } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import { REGIONS, normalizeQuarter, type Location, type Quarter, type RegionChoice } from '../app/scope';
import { currentOnly, parseLocation, parsePopulation, parseRegion, s, type PopSplit } from './common';
import { empty, na, ok, pending, type MV } from './metricState';

export interface StageCounts {
  notStarted: number;
  inProgress: number;
  nearCompletion: number;
}

export interface TrainingLocationRow {
  location: Location;
  counts: MV<PopSplit>;
  stages: MV<StageCounts>;
}

export interface TrainingMetrics {
  target: MV<PopSplit>;
  locations: TrainingLocationRow[];
}

export type StageKey = keyof StageCounts;

export function stageKey(stage: unknown, policy: Policy): StageKey | null {
  const m = policy.trainingStages;
  const v = (s(stage) ?? '').toLowerCase();
  if (!m || !v) return null;
  const has = (xs: string[]) => xs.some((x) => x.toLowerCase() === v);
  if (has(m.notStarted)) return 'notStarted';
  if (has(m.inProgress)) return 'inProgress';
  if (has(m.nearCompletion)) return 'nearCompletion';
  return null;
}

export interface TrainingPerson {
  person: PersonRecord;
  record: TrainingRecord;
}

/** Distinct target people for the quarter, matched to HR, within the region scope. */
export function trainingTargetPeople(people: PersonRecord[], training: TrainingRecord[], quarter: Quarter, region: RegionChoice): TrainingPerson[] {
  const hr = new Map<string, PersonRecord>();
  for (const p of currentOnly(people)) {
    const e = s(p.eid);
    if (e && !hr.has(e) && parsePopulation(p.classification)) hr.set(e, p);
  }
  const seen = new Set<string>();
  const out: TrainingPerson[] = [];
  for (const t of currentOnly(training)) {
    if (normalizeQuarter(t.quarter) !== quarter || t.targetMember === false) continue;
    const e = s(t.personEid);
    const person = e ? hr.get(e) : undefined;
    if (!e || !person || seen.has(e)) continue;
    const r = parseRegion(person.region);
    if (region !== 'All Regions' && !(r.kind === 'valid' && r.region === region)) continue;
    seen.add(e);
    out.push({ person, record: t });
  }
  return out;
}

const splitOf = (ps: TrainingPerson[]): PopSplit => {
  const fde = ps.filter((p) => parsePopulation(p.person.classification) === 'FDE').length;
  const ai = ps.filter((p) => parsePopulation(p.person.classification) === 'AI Native').length;
  return { total: fde + ai, fde, ai };
};

export function computeTraining(
  input: { people: PersonRecord[]; training: TrainingRecord[] },
  quarter: Quarter,
  region: RegionChoice,
  policy: Policy,
  mode: 'snapshot' | 'future' = 'snapshot',
  sourcesAvailable = { hr: true, training: true },
): TrainingMetrics {
  if (!sourcesAvailable.hr || !sourcesAvailable.training) {
    const p = pending('Source to be confirmed', 'FDE Training Tracker or Weekly HR Report is not loaded.');
    return { target: p, locations: REGIONS.map((location) => ({ location, counts: p, stages: p })) };
  }
  const targets = trainingTargetPeople(input.people, input.training, quarter, region);
  if (!targets.length && mode === 'future') {
    const n_ = na('No training target is available for this future quarter');
    return { target: n_, locations: REGIONS.map((location) => ({ location, counts: n_, stages: n_ })) };
  }
  if (!targets.length) {
    return { target: empty(), locations: REGIONS.map((location) => ({ location, counts: empty(), stages: empty() })) };
  }
  const target = ok(splitOf(targets));
  const locations = REGIONS.map((location): TrainingLocationRow => {
    if (region !== 'All Regions' && location !== region) return { location, counts: empty(), stages: empty() };
    const rows = targets.filter((t) => parseLocation(t.record.location) === location);
    const counts = ok(splitOf(rows));
    if (mode === 'future') return { location, counts, stages: na('Stage progress is unavailable for a future quarter') };
    if (!policy.trainingStages) return { location, counts, stages: pending('Definition pending', 'Training stage definitions are not approved (OQ-07).') };
    const st: StageCounts = { notStarted: 0, inProgress: 0, nearCompletion: 0 };
    for (const r of rows) {
      const k = stageKey(r.record.stage, policy);
      if (k) st[k]++;
    }
    return { location, counts, stages: ok(st) };
  });
  return { target, locations };
}
