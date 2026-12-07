import { describe, expect, it } from 'vitest';
import { computeScopedMetrics } from '../../src/domains/scopedMetrics';
import { formatUsDate, oneCalendarMonthBefore, refreshDate, refreshFooter, sourceFreshness } from '../../src/domains/provenance';
import { defaultScope, QUARTER_RANGES, quarterOfDate, resolveQuarter, viewingText } from '../../src/app/scope';
import { computeRevenue, revenueOutlook } from '../../src/domains/revenue';
import { computeSupplyDemand } from '../../src/domains/supplyDemand';
import { computeGrowth } from '../../src/domains/growth';
import { computeTraining } from '../../src/domains/training';
import { approvedPolicy, syntheticRevenue } from '../fixtures/builders';
import { recordsAndLoads } from '../fixtures/helpers';
import { emptyPolicy } from '../../src/data/governanceSchemas';
import { stampDocument } from '../../src/data/recordVersions';
import { syntheticDocs } from '../fixtures/builders';

const policy = approvedPolicy();
const snap = '2026-12-04';
const all = (r: ReturnType<typeof recordsAndLoads>, region: 'All Regions' | 'US' | 'Canada' | 'Mexico' | 'LATAM' = 'All Regions', q: 'FY27 Q2' | 'FY27 Q3' = 'FY27 Q2', p = policy) =>
  computeScopedMetrics(r.records, r.loads, snap, q, region, p, q === 'FY27 Q2' ? 'snapshot' : 'future');

describe('growth KPIs', () => {
  const data = recordsAndLoads();
  it('counts distinct people with shares and hired/upskilled composition', () => {
    const m = all(data);
    expect(m.growth.population).toMatchObject({ state: 'ok', value: { total: 12, fde: 7, ai: 5 } });
    expect(m.growth.composition).toMatchObject({ state: 'ok', value: { fdeHired: 5, fdeUpskilled: 2, aiHired: 3, aiUpskilled: 2 } });
  });
  it('scopes by region, including location rows', () => {
    const us = all(data, 'US');
    expect(us.growth.population).toMatchObject({ value: { total: 4, fde: 3, ai: 1 } });
    expect(us.growth.locations.find((l) => l.location === 'US')!.counts).toMatchObject({ state: 'ok', value: { total: 4 } });
    expect(us.growth.locations.find((l) => l.location === 'Canada')!.counts.state).toBe('empty');
  });
  it('counts a duplicated EID once', () => {
    const d = recordsAndLoads({}, (docs) => docs.hr.records.people.push({ ...docs.hr.records.people[0]! }));
    expect(all(d).growth.population).toMatchObject({ value: { total: 12 } });
  });
  it('shows classification mapping pending without approval and never infers', () => {
    const m = all(data, 'All Regions', 'FY27 Q2', approvedPolicy({ classificationApproved: false }));
    expect(m.growth.composition).toMatchObject({ state: 'pending', label: 'Classification mapping pending' });
  });
  it('distinguishes an unavailable source, an empty scope and an actual zero', () => {
    const none = computeGrowth([], 'All Regions', policy, false);
    expect(none.population).toMatchObject({ state: 'pending', label: 'Source to be confirmed' });
    const hr = stampDocument(syntheticDocs().hr).records.people.filter((p) => p.region === 'US');
    expect(computeGrowth(hr, 'Canada', policy).population.state).toBe('empty');
    const withZero = computeGrowth(stampDocument(syntheticDocs().hr).records.people, 'US', policy);
    expect(withZero.locations.find((l) => l.location === 'US')!.counts).toMatchObject({ state: 'ok' });
  });
  it('leaves percentages undefined when the denominator is zero', () => {
    const m = computeGrowth([], 'All Regions', policy, true);
    expect(m.population.state).toBe('empty');
  });
  it('suppresses a KPI when its owner or approval is missing', () => {
    const m = all(data, 'All Regions', 'FY27 Q2', approvedPolicy({ metricOwners: {} }));
    expect(m.growth.population).toMatchObject({ state: 'pending', label: 'Definition pending' });
    expect(m.revenue.forecast).toMatchObject({ state: 'pending' });
  });
});

describe('revenue KPIs', () => {
  const data = recordsAndLoads();
  it('computes QTD, forecast, signed gap and outlook with an approved tolerance', () => {
    const m = all(data);
    expect(m.revenue.qtdActual).toMatchObject({ value: 150000 });
    expect(m.revenue.forecast).toMatchObject({ value: 225000 });
    expect(m.revenue.target).toMatchObject({ value: 350000 });
    expect(m.revenue.gap).toMatchObject({ value: -125000 });
    expect(m.revenue.outlook).toMatchObject({ value: 'Miss Target' });
  });
  it('applies exceed, meet and miss boundaries', () => {
    expect(revenueOutlook(106, 100, policy)).toMatchObject({ value: 'Exceed Target' });
    expect(revenueOutlook(105, 100, policy)).toMatchObject({ value: 'Meet Target' });
    expect(revenueOutlook(95, 100, policy)).toMatchObject({ value: 'Meet Target' });
    expect(revenueOutlook(94.9, 100, policy)).toMatchObject({ value: 'Miss Target' });
  });
  it('shows Definition pending for the outlook until thresholds are approved', () => {
    const m = all(data, 'All Regions', 'FY27 Q2', approvedPolicy({ revenueOutlook: null }));
    expect(m.revenue.outlook).toMatchObject({ state: 'pending', label: 'Definition pending' });
    expect(m.revenue.industries.state).toBe('ok');
    if (m.revenue.industries.state === 'ok') expect(m.revenue.industries.value[0]!.outlook.state).toBe('pending');
  });
  it('reports a missing target as N/A and keeps dependent gap and outlook N/A, never zero', () => {
    const d = recordsAndLoads({ withTarget: false });
    const m = all(d);
    expect(m.revenue.target.state).toBe('na');
    expect(m.revenue.gap.state).toBe('na');
    expect(m.revenue.outlook.state).toBe('na');
    expect(m.revenue.forecast).toMatchObject({ state: 'ok', value: 225000 });
  });
  it('makes affected measures pending for missing, invalid, unmapped or multi-region attribution', () => {
    for (const region of [null, 'Brazil', 'US; Canada', 'US and Mexico']) {
      const d = recordsAndLoads({}, (docs) => { (docs.revenue.records.revenue[0]! as { region: unknown }).region = region; });
      const us = all(d, 'US');
      expect(us.revenue.qtdActual.state, String(region)).toBe('pending');
      expect(all(d, 'All Regions').revenue.forecast.state, String(region)).toBe('pending');
    }
  });
  it('treats an attributed region without records as an empty scope', () => {
    expect(all(data, 'Mexico').revenue.qtdActual.state).toBe('empty');
  });
  it('is Source to be confirmed when the revenue source is unavailable', () => {
    expect(computeRevenue([], 'FY27 Q2', 'All Regions', policy, 'snapshot', false).industries).toMatchObject({ state: 'pending', label: 'Source to be confirmed' });
  });
  it('does not treat blank amounts as zero', () => {
    const rs = stampDocument(syntheticDocs().revenue).records.revenue.map((r) => ({ ...r, actual: null, confirmedForecast: null, weightedForecast: null }));
    expect(computeRevenue(rs, 'FY27 Q2', 'All Regions', policy).qtdActual.state).toBe('na');
  });
  it('shows targets but N/A actuals for a future quarter', () => {
    const rs = stampDocument(syntheticDocs({ revenuePeriod: '2027-03' }).revenue).records.revenue;
    const m = computeRevenue(rs, 'FY27 Q3', 'All Regions', policy, 'future');
    expect(m.target).toMatchObject({ state: 'ok', value: 350000 });
    expect(m.qtdActual.state).toBe('na');
    expect(m.gap.state).toBe('na');
    expect(syntheticRevenue('2027-03').length).toBe(2);
  });
});

describe('supply and demand KPIs', () => {
  const data = recordsAndLoads();
  it('counts partial allocations as staffed and not available, with signed gaps', () => {
    const m = all(data).supplyDemand;
    expect(m.staffed).toMatchObject({ value: { total: 7, fde: 5, ai: 2 } });
    expect(m.available).toMatchObject({ value: { total: 5, fde: 2, ai: 3 } });
    expect(m.openDemand).toMatchObject({ value: { total: 7, fde: 4, ai: 3 } });
    expect(m.fdeGap).toMatchObject({ state: 'ok', value: { gap: -2, status: { value: 'Shortage' } } });
    expect(m.aiGap).toMatchObject({ state: 'ok', value: { gap: 0, status: { value: 'Covered' } } });
  });
  it('treats SYN-002 (50% allocation) as staffed and excluded from available', () => {
    const d = recordsAndLoads({}, (docs) => { docs.tracker.records.staffing.push({ personEid: 'SYN-002', staffingStatus: 'Bench' } as never); });
    const m = all(d).supplyDemand;
    expect(m.available).toMatchObject({ value: { total: 5 } });
  });
  it('shows Definition pending for statuses until thresholds and eligibility are approved', () => {
    const m = all(data, 'All Regions', 'FY27 Q2', approvedPolicy({ gapThresholds: null })).supplyDemand;
    expect(m.fdeGap).toMatchObject({ state: 'ok', value: { gap: -2, status: { state: 'pending', label: 'Definition pending' } } });
    const m2 = all(data, 'All Regions', 'FY27 Q2', approvedPolicy({ availableStatuses: null, eligibleDemandStages: null })).supplyDemand;
    expect(m2.available.state).toBe('pending');
    expect(m2.openDemand.state).toBe('pending');
    expect(m2.fdeGap.state).toBe('pending');
  });
  it('applies the inclusive 90-day Availability Date window and flags missing dates as incomplete', () => {
    const base = '2026-12-04';
    const edge = (date: string) => {
      const d = recordsAndLoads({}, (docs) => { (docs.tracker.records.staffing[0]! as { availabilityDate: string }).availabilityDate = date; });
      return computeSupplyDemand(d.records, base, 'FY27 Q2', 'All Regions', policy).becomingAvailable90;
    };
    const countOf = (mv: ReturnType<typeof edge>) => (mv.state === 'ok' ? mv.value.total : -1);
    expect(countOf(edge('2026-12-04'))).toBe(3);
    expect(countOf(edge('2027-03-04'))).toBe(3);
    expect(countOf(edge('2027-03-05'))).toBe(2);
    expect(countOf(edge('2026-12-03'))).toBe(2);
    const m = edge('2027-03-05');
    expect(m).toMatchObject({ state: 'ok', note: expect.stringContaining('not complete') });
  });
  it('makes demand pending for ambiguous or missing regions and requires independent completeness for All Regions', () => {
    const d = recordsAndLoads({}, (docs) => { (docs.tracker.records.demand[1]! as { region: unknown }).region = 'Canada, Mexico'; });
    expect(all(d, 'US').supplyDemand.openDemand.state).toBe('pending');
    expect(all(d, 'All Regions').supplyDemand.openDemand.state).toBe('pending');
  });
  it('shows future-quarter demand where available and N/A for actuals', () => {
    const m = all(data, 'All Regions', 'FY27 Q3').supplyDemand;
    expect(m.staffed.state).toBe('na');
    expect(m.openDemand).toMatchObject({ state: 'ok', value: { total: 2, fde: 1, ai: 1 } });
  });
  it('shows growth and unavailable demand as N/A for a future quarter rather than current actuals or zero', () => {
    const m = all(data, 'All Regions', 'FY27 Q3');
    expect(m.growth.population.state).toBe('na');
    expect(m.growth.composition.state).toBe('na');
    expect(m.growth.locations.every((l) => l.counts.state === 'na')).toBe(true);
    const none = computeSupplyDemand({ people: [], staffing: [], demand: [] }, snap, 'FY27 Q3', 'All Regions', policy, 'future');
    expect(none.openDemand.state).toBe('na');
    expect(computeTraining({ people: [], training: [] }, 'FY27 Q3', 'All Regions', policy, 'future').target.state).toBe('na');
    expect(computeRevenue([], 'FY27 Q3', 'All Regions', policy, 'future').target.state).toBe('na');
  });
  it('is a source pending state when the tracker is unavailable', () => {
    const m = computeSupplyDemand({ people: [], staffing: [], demand: [] }, snap, 'FY27 Q2', 'All Regions', policy, 'snapshot', { hr: true, tracker: false });
    expect(m.staffed).toMatchObject({ state: 'pending', label: 'Source to be confirmed' });
  });
});

describe('training KPIs', () => {
  const data = recordsAndLoads();
  it('counts distinct target people and stage mix by location', () => {
    const t = all(data).training;
    expect(t.target).toMatchObject({ value: { total: 8, fde: 5, ai: 3 } });
    expect(t.locations[0]).toMatchObject({ location: 'US', stages: { value: { notStarted: 1, inProgress: 1, nearCompletion: 1 } } });
  });
  it('requires approved stages and never infers them', () => {
    const t = all(data, 'All Regions', 'FY27 Q2', approvedPolicy({ trainingStages: null })).training;
    expect(t.target.state).toBe('ok');
    expect(t.locations[0]!.stages).toMatchObject({ state: 'pending', label: 'Definition pending' });
  });
  it('reflects the selected region and excludes non-target members', () => {
    const t = all(data, 'Canada').training;
    expect(t.target).toMatchObject({ value: { total: 2 } });
    expect(computeTraining({ people: [], training: [] }, 'FY27 Q2', 'All Regions', policy).target.state).toBe('empty');
  });
});

describe('scope, snapshots and freshness', () => {
  it('uses the confirmed FY27 quarter boundaries', () => {
    expect(QUARTER_RANGES['FY27 Q1']).toEqual({ start: '2026-09-01', end: '2026-11-30' });
    expect(quarterOfDate('2027-02-28')).toBe('FY27 Q2');
    expect(quarterOfDate('2027-03-01')).toBe('FY27 Q3');
    expect(quarterOfDate('2027-08-31')).toBe('FY27 Q4');
    expect(quarterOfDate('2026-08-31')).toBeNull();
  });
  it('defaults to the latest published snapshot quarter and All Regions', () => {
    expect(defaultScope([{ id: 'a', reportingSnapshotDate: '2026-12-04' }, { id: 'b', reportingSnapshotDate: '2027-03-05' }]).scope).toEqual({ quarter: 'FY27 Q3', region: 'All Regions' });
    expect(defaultScope([]).quarterDefaultPending).toBe(true);
    expect(viewingText({ quarter: 'FY27 Q2', region: 'All Regions' })).toBe('Viewing: FY27 Q2 · All Regions');
  });
  it('resolves past, current and future quarters', () => {
    const snaps = [{ id: 'a', reportingSnapshotDate: '2026-12-04' }, { id: 'b', reportingSnapshotDate: '2026-12-11' }];
    expect(resolveQuarter('FY27 Q2', snaps)).toMatchObject({ mode: 'snapshot', snapshot: { id: 'b' } });
    expect(resolveQuarter('FY27 Q3', snaps)).toMatchObject({ mode: 'future', snapshot: { id: 'b' } });
    expect(resolveQuarter('FY27 Q1', snaps).mode).toBe('no-snapshot');
  });
  it('derives the footer date from the oldest used source and pends on unknown dates', () => {
    expect(refreshDate([{ sourceName: 'a', reportingDate: '2026-12-04' }, { sourceName: 'b', reportingDate: '2026-11-27' }])).toBe('2026-11-27');
    expect(refreshFooter([{ sourceName: 'a', reportingDate: '2026-11-27' }])).toBe('Data Refresh As Of: 11/27/2026');
    expect(refreshFooter([{ sourceName: 'a', reportingDate: '2026-12-04' }, { sourceName: 'b', reportingDate: null }])).toBe('Data Refresh As Of: Definition pending');
    expect(refreshFooter([])).toBe('Data Refresh As Of: Definition pending');
    expect(formatUsDate('2027-01-08')).toBe('01/08/2027');
  });
  it('applies one-calendar-month staleness with clamping and equality not stale', () => {
    expect(oneCalendarMonthBefore('2027-03-31')).toBe('2027-02-28');
    expect(oneCalendarMonthBefore('2027-01-15')).toBe('2026-12-15');
    expect(oneCalendarMonthBefore('2024-03-31')).toBe('2024-02-29');
    expect(sourceFreshness('2026-11-04', '2026-12-04')).toBe('fresh');
    expect(sourceFreshness('2026-11-03', '2026-12-04')).toBe('stale');
    expect(sourceFreshness('2027-02-28', '2027-03-31')).toBe('fresh');
    expect(sourceFreshness('2027-02-27', '2027-03-31')).toBe('stale');
    expect(sourceFreshness(null, '2026-12-04')).toBe('unknown');
  });
  it('uses the empty policy only to pend, never to approve', () => {
    const d = recordsAndLoads();
    const m = computeScopedMetrics(d.records, d.loads, snap, 'FY27 Q2', 'All Regions', emptyPolicy(), 'snapshot');
    expect(m.growth.population.state).toBe('pending');
  });
});
