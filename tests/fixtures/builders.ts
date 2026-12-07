// Explicitly synthetic data. None of these values are production data or business approvals.
import { METRIC_IDS } from '../../src/domains/metricRegister';
import { PolicySchema, type Policy } from '../../src/data/governanceSchemas';
import type { SourceDocument } from '../../src/data/historySchemas';
import { SCHEMA_VERSION, SOURCE_NAMES, type SourceLoad } from '../../src/data/sourceSchemas';

export const SYNTHETIC_NOTICE = 'SYNTHETIC TEST DATA - NOT PRODUCTION DATA';

export function approvedPolicy(overrides: Partial<Policy> = {}): Policy {
  return PolicySchema.parse({
    classificationApproved: true,
    locationRegionMap: { US: 'US', Canada: 'Canada', Mexico: 'Mexico', LATAM: 'LATAM' },
    trainingStages: { notStarted: ['Not Started'], inProgress: ['In Progress'], nearCompletion: ['Near Completion'] },
    revenueOutlook: { meetTolerancePct: 5, approvalRef: 'SYN-APPROVAL-OUTLOOK' },
    gapThresholds: { coveredMin: 0, tightMin: -1, approvalRef: 'SYN-APPROVAL-GAP' },
    availableStatuses: ['Bench'],
    eligibleDemandStages: ['Open'],
    severities: { '*': 'blocking' },
    metricOwners: Object.fromEntries(METRIC_IDS.map((id) => [id, { owner: 'Synthetic Owner', approvalRef: 'SYN-APPROVAL' }])),
    ...overrides,
  });
}

const load = (idx: number, date: string | null, domains: SourceLoad['domains'], tag: string): SourceLoad => ({
  id: `syn-src-${idx}-${tag}`,
  sourceName: SOURCE_NAMES[idx]!,
  domains,
  sourceFileId: `synthetic-source-${idx}-${tag}.xlsx`,
  reportingDate: date,
  loadTime: `${date ?? '2026-12-04'}T20:00:00Z`,
  sourceStatus: 'loaded',
  validationResult: { recordCount: 0, issues: [] },
  retainedSourceReference: null,
});

const doc = (l: SourceLoad, records: Partial<SourceDocument['records']>): SourceDocument => {
  const full = { people: [], staffing: [], demand: [], training: [], revenue: [], ...records } as SourceDocument['records'];
  l.validationResult.recordCount = Object.values(full).reduce((n, a) => n + a.length, 0);
  return { schemaVersion: SCHEMA_VERSION, kind: 'source-load', sourceLoad: l, records: full };
};

const P = (eid: string, name: string, cls: string, hp: string, level: string, loc: string) => ({
  eid, name, classification: cls, hiringPath: hp, level, location: loc, region: loc, hrStatus: 'Active',
});

export function syntheticPeople() {
  return [
    P('SYN-001', 'Synthetic Person 1', 'FDE', 'Hired', 'L5', 'US'),
    P('SYN-002', 'Synthetic Person 2', 'FDE', 'Hired', 'L6', 'US'),
    P('SYN-003', 'Synthetic Person 3', 'FDE', 'Upskilled', 'L5', 'US'),
    P('SYN-004', 'Synthetic Person 4', 'AI Native', 'Hired', 'L5', 'US'),
    P('SYN-005', 'Synthetic Person 5', 'FDE', 'Hired', 'L6', 'Canada'),
    P('SYN-006', 'Synthetic Person 6', 'AI Native', 'Upskilled', 'L5', 'Canada'),
    P('SYN-007', 'Synthetic Person 7', 'AI Native', 'Hired', 'L6', 'Canada'),
    P('SYN-008', 'Synthetic Person 8', 'FDE', 'Upskilled', 'L5', 'Mexico'),
    P('SYN-009', 'Synthetic Person 9', 'AI Native', 'Hired', 'L5', 'Mexico'),
    P('SYN-010', 'Synthetic Person 10', 'FDE', 'Hired', 'L6', 'Mexico'),
    P('SYN-011', 'Synthetic Person 11', 'AI Native', 'Upskilled', 'L5', 'LATAM'),
    P('SYN-012', 'Synthetic Person 12', 'FDE', 'Hired', 'L5', 'LATAM'),
  ];
}

const S = (eid: string, status: string, a?: { alloc: number; end: string; avail?: string; project: string; client: string }) => ({
  personEid: eid,
  staffingStatus: status,
  ...(a
    ? { assignmentId: `ASG-${eid}`, client: a.client, project: a.project, start: '2026-10-01', end: a.end, allocation: a.alloc, availabilityDate: a.avail ?? null, availableFte: 0, benchDays: 0 }
    : { availableFte: 1, benchDays: 14 }),
});

export function syntheticStaffing() {
  return [
    S('SYN-001', 'Staffed', { alloc: 100, end: '2027-03-31', avail: '2027-03-31', project: 'Project A', client: 'Client X' }),
    S('SYN-002', 'Staffed', { alloc: 50, end: '2027-02-15', avail: '2027-02-15', project: 'Project B', client: 'Client Y' }),
    S('SYN-003', 'Bench'),
    S('SYN-004', 'Staffed', { alloc: 100, end: '2027-01-15', avail: '2027-01-15', project: 'Project C', client: 'Client Z' }),
    S('SYN-005', 'Staffed', { alloc: 100, end: '2027-06-30', avail: '2027-06-30', project: 'Project D', client: 'Client X' }),
    S('SYN-006', 'Bench'),
    S('SYN-007', 'Bench'),
    S('SYN-008', 'Bench'),
    S('SYN-009', 'Staffed', { alloc: 100, end: '2027-05-31', project: 'Project E', client: 'Client Y' }),
    S('SYN-010', 'Staffed', { alloc: 100, end: '2027-04-30', avail: '2027-04-30', project: 'Project F', client: 'Client Z' }),
    S('SYN-011', 'Bench'),
    S('SYN-012', 'Staffed', { alloc: 100, end: '2027-05-15', avail: '2027-05-15', project: 'Project G', client: 'Client X' }),
  ];
}

const D = (id: string, region: string, pop: string, people: number, start: string, stage = 'Open') => ({
  opportunityId: id, region, requiredPopulation: pop, requiredLevel: 'L5', requiredPeople: people, requiredFte: people, expectedStart: start, stage, probability: 70, matchingStatus: 'No match',
});

export function syntheticDemand() {
  return [
    D('SYN-OPP-1', 'US', 'FDE', 3, '2027-01-15'),
    D('SYN-OPP-2', 'Canada', 'AI Native', 2, '2027-02-01'),
    D('SYN-OPP-3', 'Mexico', 'FDE', 1, '2027-03-10'),
    D('SYN-OPP-4', 'LATAM', 'AI Native', 1, '2027-03-20'),
    D('SYN-OPP-5', 'US', 'FDE', 2, '2027-04-01', 'Closed'),
  ];
}

const T = (eid: string, loc: string, stage: string, member: boolean) => ({
  personEid: eid, quarter: 'FY27 Q2', location: loc, requiredTraining: 'Synthetic Certification', completedTraining: stage === 'Near Completion' ? 'Module 3' : 'None',
  stage, targetMember: member, membershipVersion: 1, commitmentDate: '2027-01-31', owner: 'Synthetic Training Owner', followUp: 'Scheduled', validationStatus: 'Validated',
});

export function syntheticTraining() {
  return [
    T('SYN-001', 'US', 'Near Completion', true),
    T('SYN-002', 'US', 'In Progress', true),
    T('SYN-003', 'US', 'Not Started', true),
    T('SYN-004', 'US', 'Not Started', false),
    T('SYN-005', 'Canada', 'Near Completion', true),
    T('SYN-006', 'Canada', 'In Progress', true),
    T('SYN-007', 'Canada', 'Not Started', false),
    T('SYN-008', 'Mexico', 'Not Started', true),
    T('SYN-009', 'Mexico', 'Near Completion', true),
    T('SYN-010', 'Mexico', 'Not Started', false),
    T('SYN-011', 'LATAM', 'Not Started', true),
    T('SYN-012', 'LATAM', 'Not Started', false),
  ];
}

const R = (o: Record<string, unknown>) => ({
  period: '2026-12', assignment: 'ASG', deliveryLead: 'Synthetic Lead', revenuePoc: 'Synthetic POC', leads: 3, submissionDate: '2026-12-03', submissionStatus: 'Submitted', ...o,
});

export function syntheticRevenue(period = '2026-12', withTarget = true) {
  return [
    R({ period, region: 'US', eid: 'SYN-001', project: 'Project A', industry: 'Synthetic Industry A', plan: 120000, actual: 100000, confirmedForecast: 40000, weightedForecast: 20000, target: withTarget ? 250000 : null }),
    R({ period, region: 'Canada', eid: 'SYN-005', project: 'Project D', industry: 'Synthetic Industry B', plan: 60000, actual: 50000, confirmedForecast: 10000, weightedForecast: 5000, target: withTarget ? 100000 : null }),
  ];
}

export interface SyntheticOptions {
  date?: string;
  tag?: string;
  revenuePeriod?: string;
  withTarget?: boolean;
  /** Per-domain reporting date override (null = unknown). */
  dates?: Partial<Record<'hr' | 'tracker' | 'training' | 'revenue', string | null>>;
}

export function syntheticDocs(opt: SyntheticOptions = {}): { hr: SourceDocument; tracker: SourceDocument; training: SourceDocument; revenue: SourceDocument } {
  const date = opt.date ?? '2026-12-04';
  const tag = opt.tag ?? 'a';
  const d = (k: 'hr' | 'tracker' | 'training' | 'revenue') => (opt.dates && k in opt.dates ? opt.dates[k]! : date);
  return {
    hr: doc(load(0, d('hr'), ['people'], tag), { people: syntheticPeople() }),
    tracker: doc(load(1, d('tracker'), ['staffing', 'demand'], tag), { staffing: syntheticStaffing(), demand: syntheticDemand() }),
    training: doc(load(2, d('training'), ['training'], tag), { training: syntheticTraining() }),
    revenue: doc(load(3, d('revenue'), ['revenue'], tag), { revenue: syntheticRevenue(opt.revenuePeriod, opt.withTarget ?? true) }),
  };
}
