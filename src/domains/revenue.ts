import type { RevenueRecord } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import { quarterOfPeriod, type Quarter, type RegionChoice } from '../app/scope';
import { currentOnly, n, parseRegion, s, sum } from './common';
import { empty, na, ok, pending, type MV } from './metricState';

export type Outlook = 'Exceed Target' | 'Meet Target' | 'Miss Target';

export interface IndustryRow {
  industry: string;
  actual: MV<number>;
  forecast: MV<number>;
  target: MV<number>;
  outlook: MV<Outlook>;
}

export interface RevenueMetrics {
  qtdActual: MV<number>;
  remainingConfirmed: MV<number>;
  remainingWeighted: MV<number>;
  forecast: MV<number>;
  target: MV<number>;
  gap: MV<number>;
  outlook: MV<Outlook>;
  industries: MV<IndustryRow[]>;
}

export type QuarterMode = 'snapshot' | 'future';

const nums = (xs: (number | null)[]): number[] => xs.filter((x): x is number => x !== null);

export function revenueOutlook(forecast: number, target: number, policy: Policy): MV<Outlook> {
  const t = policy.revenueOutlook;
  if (!t) return pending('Definition pending', 'Outlook tolerance is not approved by leadership or Finance.');
  if (target <= 0) return na('Target is not a positive amount');
  const tol = t.meetTolerancePct / 100;
  const ratio = forecast / target;
  if (ratio > 1 + tol) return ok('Exceed Target');
  if (ratio >= 1 - tol) return ok('Meet Target');
  return ok('Miss Target');
}

function forecastParts(rs: RevenueRecord[]) {
  const confirmed = [
    ...rs.map((r) => n(r.confirmedForecast)),
    ...rs.map((r) => (s(r.forecastType)?.toLowerCase() === 'confirmed' ? n(r.forecastAmount) : null)),
  ];
  const weighted = [
    ...rs.map((r) => n(r.weightedForecast)),
    ...rs.map((r) => (s(r.forecastType)?.toLowerCase() === 'weighted' ? n(r.forecastAmount) : null)),
  ];
  return { confirmed: nums(confirmed), weighted: nums(weighted) };
}

function aggregate(rs: RevenueRecord[], policy: Policy, mode: QuarterMode) {
  const actuals = nums(rs.map((r) => n(r.actual)));
  const { confirmed, weighted } = forecastParts(rs);
  const targets = nums(rs.map((r) => n(r.target)));
  const hasForecast = confirmed.length + weighted.length > 0;

  const actual: MV<number> =
    mode === 'future' ? na('Actuals are unavailable for a future quarter') : actuals.length ? ok(sum(actuals)) : na('No actual revenue submitted');
  const remainingConfirmed: MV<number> = confirmed.length ? ok(sum(confirmed)) : na('No confirmed forecast submitted');
  const remainingWeighted: MV<number> = weighted.length ? ok(sum(weighted)) : na('No weighted pipeline submitted');
  const forecast: MV<number> =
    mode === 'future'
      ? na('Quarter-end forecast is unavailable for a future quarter')
      : actual.state === 'ok' && hasForecast
        ? ok(sum(actuals) + sum(confirmed) + sum(weighted))
        : na('Actual or remaining forecast not submitted');
  const target: MV<number> = targets.length ? ok(sum(targets)) : na('Revenue target is not available');
  const gap: MV<number> =
    forecast.state === 'ok' && target.state === 'ok' ? ok(forecast.value - target.value) : na(target.state === 'ok' ? 'Forecast unavailable' : 'Revenue target is not available');
  const outlook: MV<Outlook> =
    forecast.state === 'ok' && target.state === 'ok' ? revenueOutlook(forecast.value, target.value, policy) : na(target.state === 'ok' ? 'Forecast unavailable' : 'Revenue target is not available');
  return { qtdActual: actual, remainingConfirmed, remainingWeighted, forecast, target, gap, outlook };
}

export function computeRevenue(
  records: RevenueRecord[],
  quarter: Quarter,
  region: RegionChoice,
  policy: Policy,
  mode: QuarterMode = 'snapshot',
  sourceAvailable = true,
): RevenueMetrics {
  if (!sourceAvailable) {
    const p = pending('Source to be confirmed', 'Revenue / Target Report is not loaded.');
    return { qtdActual: p, remainingConfirmed: p, remainingWeighted: p, forecast: p, target: p, gap: p, outlook: p, industries: p };
  }
  const inQuarter = currentOnly(records).filter((r) => quarterOfPeriod(r.period) === quarter);
  if (!inQuarter.length && mode === 'future') {
    const n_ = na('No approved target or forecast is available for this future quarter');
    return { qtdActual: n_, remainingConfirmed: n_, remainingWeighted: n_, forecast: n_, target: n_, gap: n_, outlook: n_, industries: n_ };
  }
  if (!inQuarter.length) {
    const e = empty();
    return { qtdActual: e, remainingConfirmed: e, remainingWeighted: e, forecast: e, target: e, gap: e, outlook: e, industries: e };
  }
  // Missing, invalid, unmapped or multi-region attribution cannot be completed by inference.
  const unattributed = inQuarter.some((r) => parseRegion(r.region).kind !== 'valid');
  if (unattributed) {
    const p = pending('Definition pending', 'Region attribution is missing, invalid, unmapped or ambiguous on applicable revenue records.');
    return { qtdActual: p, remainingConfirmed: p, remainingWeighted: p, forecast: p, target: p, gap: p, outlook: p, industries: p };
  }
  const scoped = region === 'All Regions' ? inQuarter : inQuarter.filter((r) => {
    const pr = parseRegion(r.region);
    return pr.kind === 'valid' && pr.region === region;
  });
  if (!scoped.length) {
    const e = empty();
    return { qtdActual: e, remainingConfirmed: e, remainingWeighted: e, forecast: e, target: e, gap: e, outlook: e, industries: e };
  }

  const agg = aggregate(scoped, policy, mode);
  const names = [...new Set(scoped.map((r) => s(r.industry)).filter((x): x is string => x !== null))].sort();
  const industries: MV<IndustryRow[]> = names.length
    ? ok(
        names.map((industry) => {
          const a = aggregate(scoped.filter((r) => s(r.industry) === industry), policy, mode);
          return { industry, actual: a.qtdActual, forecast: a.forecast, target: a.target, outlook: a.outlook };
        }),
      )
    : pending('Source to be confirmed', 'No source-provided industry is available.');
  return { ...agg, industries };
}
