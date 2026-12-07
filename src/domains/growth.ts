import type { PersonRecord } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import { REGIONS, type Location, type RegionChoice } from '../app/scope';
import { currentOnly, distinct, parseHiringPath, parseLocation, parsePopulation, parseRegion, s, type PopSplit } from './common';
import { empty, na, ok, pending, type MV } from './metricState';

export interface Population {
  total: number;
  fde: number;
  ai: number;
  fdePct: number | null;
  aiPct: number | null;
}

export interface Composition {
  fdeHired: number;
  fdeUpskilled: number;
  aiHired: number;
  aiUpskilled: number;
}

export interface GrowthMetrics {
  population: MV<Population>;
  composition: MV<Composition>;
  locations: { location: Location; counts: MV<PopSplit> }[];
}

/** Distinct approved-population people (one record per EID) inside the region scope. */
export function scopedPeople(people: PersonRecord[], region: RegionChoice): PersonRecord[] {
  const seen = new Set<string>();
  const out: PersonRecord[] = [];
  for (const p of currentOnly(people)) {
    const eid = s(p.eid);
    if (!eid || !parsePopulation(p.classification) || seen.has(eid)) continue;
    const r = parseRegion(p.region);
    if (region !== 'All Regions' && !(r.kind === 'valid' && r.region === region)) continue;
    seen.add(eid);
    out.push(p);
  }
  return out;
}

function split(ps: PersonRecord[]): PopSplit {
  const fde = distinct(ps.filter((p) => parsePopulation(p.classification) === 'FDE').map((p) => s(p.eid))).length;
  const ai = distinct(ps.filter((p) => parsePopulation(p.classification) === 'AI Native').map((p) => s(p.eid))).length;
  return { total: fde + ai, fde, ai };
}

export function computeGrowth(people: PersonRecord[], region: RegionChoice, policy: Policy, sourceAvailable = true): GrowthMetrics {
  if (!sourceAvailable) {
    const p = pending('Source to be confirmed', 'Weekly HR Report is not loaded.');
    return { population: p, composition: p, locations: REGIONS.map((location) => ({ location, counts: p })) };
  }
  const scoped = scopedPeople(people, region);
  const anyInScope = currentOnly(people).length > 0 && scoped.length > 0;

  const population: MV<Population> = !anyInScope
    ? empty()
    : (() => {
        const sp = split(scoped);
        return ok({
          ...sp,
          fdePct: sp.total ? (sp.fde / sp.total) * 100 : null,
          aiPct: sp.total ? (sp.ai / sp.total) * 100 : null,
        });
      })();

  const composition: MV<Composition> = !policy.classificationApproved
    ? pending('Classification mapping pending', 'Hired/Upskilled classification mapping is not approved.')
    : !anyInScope
      ? empty()
      : (() => {
          const count = (pop: 'FDE' | 'AI Native', hp: 'Hired' | 'Upskilled') =>
            scoped.filter((p) => parsePopulation(p.classification) === pop && parseHiringPath(p.hiringPath) === hp).length;
          return ok({
            fdeHired: count('FDE', 'Hired'),
            fdeUpskilled: count('FDE', 'Upskilled'),
            aiHired: count('AI Native', 'Hired'),
            aiUpskilled: count('AI Native', 'Upskilled'),
          });
        })();

  const locations = REGIONS.map((location) => {
    if (region !== 'All Regions' && location !== region) return { location, counts: empty() as MV<PopSplit> };
    if (!anyInScope) return { location, counts: empty() as MV<PopSplit> };
    return { location, counts: ok(split(scoped.filter((p) => parseLocation(p.location) === location))) as MV<PopSplit> };
  });

  return { population, composition, locations };
}

export const pctOrNa = (v: number | null): MV<number> => (v === null ? na('Total population is zero') : ok(v));
