import type { Records } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import type { SourceLoad } from '../data/sourceSchemas';
import { QUARTERS, REGION_CHOICES, quarterIndex, quarterOfDate, type Quarter, type RegionChoice } from '../app/scope';
import { computeGrowth, type GrowthMetrics } from './growth';
import { gate, na, type MV } from './metricState';
import { computeRevenue, type RevenueMetrics } from './revenue';
import { computeSupplyDemand, type SupplyDemandMetrics } from './supplyDemand';
import { computeTraining, type TrainingMetrics } from './training';

export interface ScopedMetrics {
  quarter: Quarter;
  region: RegionChoice;
  mode: 'snapshot' | 'future';
  growth: GrowthMetrics;
  revenue: RevenueMetrics;
  supplyDemand: SupplyDemandMetrics;
  training: TrainingMetrics;
}

// Keyed by `${quarter}|${region}`. Quarters before the snapshot's own quarter are omitted.
export type ScopedMetricsMap = Record<string, ScopedMetrics>;

export const scopeKey = (q: Quarter, r: RegionChoice): string => `${q}|${r}`;

const g = <T>(policy: Policy, ids: string[], v: MV<T>, available = true): MV<T> =>
  ids.reduce((acc, id) => (acc.state === 'pending' ? acc : gate(policy, id, acc, available)), v);

export interface SourceAvailability {
  hr: boolean;
  tracker: boolean;
  training: boolean;
  revenue: boolean;
}

export function sourceAvailability(loads: SourceLoad[]): SourceAvailability {
  const has = (d: string) => loads.some((l) => l.domains.includes(d as never) && l.sourceStatus !== 'failed');
  return { hr: has('people'), tracker: has('staffing') || has('demand'), training: has('training'), revenue: has('revenue') };
}

export function computeScopedMetrics(
  records: Records,
  loads: SourceLoad[],
  snapshotDate: string,
  quarter: Quarter,
  region: RegionChoice,
  policy: Policy,
  mode: 'snapshot' | 'future',
): ScopedMetrics {
  const av = sourceAvailability(loads);
  const futureNa = na('Actuals are unavailable for a future quarter');
  const growth: GrowthMetrics =
    mode === 'future'
      ? { population: futureNa, composition: futureNa, locations: (['US', 'Canada', 'Mexico', 'LATAM'] as const).map((location) => ({ location, counts: futureNa })) }
      : computeGrowth(records.people, region, policy, av.hr);
  const rev = computeRevenue(records.revenue, quarter, region, policy, mode, av.revenue);
  const sd = computeSupplyDemand(records, snapshotDate, quarter, region, policy, mode, { hr: av.hr, tracker: av.tracker });
  const tr = computeTraining(records, quarter, region, policy, mode, { hr: av.hr, training: av.training });

  return {
    quarter,
    region,
    mode,
    growth: {
      population: g(policy, ['total_population', 'population_classification', 'population_share'], growth.population, av.hr),
      composition: g(policy, ['hired_upskilled'], growth.composition, av.hr),
      locations: growth.locations.map((l) => ({ ...l, counts: g(policy, ['population_classification'], l.counts, av.hr) })),
    },
    revenue: {
      qtdActual: g(policy, ['qtd_revenue'], rev.qtdActual, av.revenue),
      remainingConfirmed: g(policy, ['remaining_confirmed'], rev.remainingConfirmed, av.revenue),
      remainingWeighted: g(policy, ['remaining_weighted'], rev.remainingWeighted, av.revenue),
      forecast: g(policy, ['qe_forecast'], rev.forecast, av.revenue),
      target: g(policy, ['revenue_target'], rev.target, av.revenue),
      gap: g(policy, ['forecast_gap'], rev.gap, av.revenue),
      outlook: g(policy, ['revenue_outlook'], rev.outlook, av.revenue),
      industries: g(policy, ['qtd_revenue', 'revenue_outlook'], rev.industries, av.revenue),
    },
    supplyDemand: {
      staffed: g(policy, ['staffed'], sd.staffed, av.hr && av.tracker),
      available: g(policy, ['available'], sd.available, av.hr && av.tracker),
      openDemand: g(policy, ['open_demand'], sd.openDemand, av.tracker),
      becomingAvailable90: g(policy, ['becoming_available_90'], sd.becomingAvailable90, av.hr && av.tracker),
      fdeGap: g(policy, ['supply_gap'], sd.fdeGap, av.hr && av.tracker),
      aiGap: g(policy, ['supply_gap'], sd.aiGap, av.hr && av.tracker),
    },
    training: {
      target: g(policy, ['training_target'], tr.target, av.hr && av.training),
      locations: tr.locations.map((l) => ({
        ...l,
        counts: g(policy, ['training_target'], l.counts, av.hr && av.training),
        stages: g(policy, ['training_stage_counts'], l.stages, av.hr && av.training),
      })),
    },
  };
}

/** All quarter/region combinations reachable from this snapshot. */
export function computeAllScopes(records: Records, loads: SourceLoad[], snapshotDate: string, policy: Policy): ScopedMetricsMap {
  const own = quarterOfDate(snapshotDate);
  const out: ScopedMetricsMap = {};
  if (!own) return out;
  for (const q of QUARTERS) {
    if (quarterIndex(q) < quarterIndex(own)) continue;
    for (const r of REGION_CHOICES) {
      out[scopeKey(q, r)] = computeScopedMetrics(records, loads, snapshotDate, q, r, policy, q === own ? 'snapshot' : 'future');
    }
  }
  return out;
}

/** Uniform placeholder when no snapshot can supply the selected scope. */
export function blankScoped(quarter: Quarter, region: RegionChoice, v: MV<never>): ScopedMetrics {
  const loc = (['US', 'Canada', 'Mexico', 'LATAM'] as const).map((location) => ({ location, counts: v, stages: v }));
  return {
    quarter,
    region,
    mode: 'snapshot',
    growth: { population: v, composition: v, locations: loc.map(({ location, counts }) => ({ location, counts })) },
    revenue: { qtdActual: v, remainingConfirmed: v, remainingWeighted: v, forecast: v, target: v, gap: v, outlook: v, industries: v },
    supplyDemand: { staffed: v, available: v, openDemand: v, becomingAvailable90: v, fdeGap: v, aiGap: v },
    training: { target: v, locations: loc },
  };
}
