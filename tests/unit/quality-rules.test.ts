import { describe, expect, it } from 'vitest';
import { QUALITY_RULE_IDS, runQualityRules, severityFor, summarizeExceptions } from '../../src/domains/qualityRules';
import { approvedPolicy, syntheticDocs } from '../fixtures/builders';
import { workingSetOf } from '../fixtures/helpers';
import { emptyPolicy } from '../../src/data/governanceSchemas';

type Docs = ReturnType<typeof syntheticDocs>;
type Mutator = (d: Docs) => void;
const people = (d: Docs, i = 0) => d.hr.records.people[i] as Record<string, unknown>;
const staff = (d: Docs, i = 0) => d.tracker.records.staffing[i] as Record<string, unknown>;
const dem = (d: Docs, i = 0) => d.tracker.records.demand[i] as Record<string, unknown>;
const trn = (d: Docs, i = 0) => d.training.records.training[i] as Record<string, unknown>;
const rev = (d: Docs, i = 0) => d.revenue.records.revenue[i] as Record<string, unknown>;

const VIOLATIONS: Record<string, Mutator> = {
  'people.missing_eid': (d) => { people(d).eid = null; },
  'people.duplicate_eid': (d) => { people(d, 1).eid = 'SYN-001'; },
  'people.missing_location': (d) => { people(d).location = null; },
  'people.invalid_region_mapping': (d) => { people(d).region = 'Mexico'; },
  'people.invalid_classification': (d) => { people(d).classification = 'Contractor'; },
  'people.missing_hired_upskilled': (d) => { people(d).hiringPath = null; },
  'people.missing_name': (d) => { people(d).name = ' '; },
  'people.missing_level': (d) => { people(d).level = null; },
  'people.missing_hr_status': (d) => { people(d).hrStatus = null; },
  'people.missing_region': (d) => { people(d).region = null; },
  'staffing.missing_eid': (d) => { staff(d).personEid = null; },
  'staffing.duplicate_active_assignment': (d) => { d.tracker.records.staffing.push({ ...staff(d) } as never); },
  'staffing.end_before_start': (d) => { staff(d).end = '2026-09-01'; },
  'staffing.missing_client': (d) => { staff(d).client = null; },
  'staffing.missing_project': (d) => { staff(d).project = null; },
  'staffing.conflicting_status': (d) => { d.tracker.records.staffing.push({ personEid: 'SYN-001', staffingStatus: 'Bench' } as never); },
  'staffing.invalid_availability_date': (d) => { staff(d).availabilityDate = 'next week'; },
  'staffing.invalid_allocation': (d) => { staff(d).allocation = 150; },
  'staffing.missing_allocation': (d) => { staff(d).allocation = null; },
  'staffing.missing_start': (d) => { staff(d).start = null; },
  'staffing.missing_status': (d) => { staff(d).staffingStatus = null; },
  'demand.missing_opportunity_id': (d) => { dem(d).opportunityId = null; },
  'demand.region_missing': (d) => { dem(d).region = null; },
  'demand.region_invalid': (d) => { dem(d).region = 'Atlantis'; },
  'demand.region_ambiguous': (d) => { dem(d).region = 'US; Canada'; },
  'demand.missing_population': (d) => { dem(d).requiredPopulation = null; },
  'demand.missing_required_people': (d) => { dem(d).requiredPeople = null; },
  'demand.missing_expected_start': (d) => { dem(d).expectedStart = null; },
  'demand.missing_stage': (d) => { dem(d).stage = null; },
  'demand.missing_probability': (d) => { dem(d).probability = null; },
  'demand.duplicate_opportunity': (d) => { dem(d, 1).opportunityId = 'SYN-OPP-1'; },
  'demand.missing_required_level': (d) => { dem(d).requiredLevel = null; },
  'training.person_not_in_hr': (d) => { d.training.records.training.push({ ...trn(d), personEid: 'SYN-999' } as never); },
  'training.hr_person_missing': (d) => { d.training.records.training.pop(); },
  'training.duplicate_person_training': (d) => { d.training.records.training.push({ ...trn(d) } as never); },
  'training.unexpected_status': (d) => { trn(d).stage = 'Finished-ish'; },
  'training.missing_commitment_date': (d) => { trn(d).commitmentDate = null; },
  'training.invalid_target_quarter': (d) => { trn(d).quarter = 'FY25 Q9'; },
  'training.missing_stage': (d) => { trn(d).stage = null; },
  'training.missing_required_training': (d) => { trn(d).requiredTraining = null; },
  'training.missing_completed_training': (d) => { trn(d).completedTraining = null; },
  'training.missing_owner': (d) => { trn(d).owner = null; },
  'training.missing_follow_up': (d) => { trn(d).followUp = null; },
  'training.missing_location': (d) => { trn(d).location = null; },
  'revenue.missing_eid': (d) => { rev(d).eid = null; },
  'revenue.missing_project': (d) => { rev(d).project = null; },
  'revenue.missing_industry': (d) => { rev(d).industry = null; },
  'revenue.missing_delivery_lead': (d) => { rev(d).deliveryLead = null; },
  'revenue.missing_revenue_poc': (d) => { rev(d).revenuePoc = null; },
  'revenue.region_missing': (d) => { rev(d).region = null; },
  'revenue.region_invalid': (d) => { rev(d).region = 'Brazil'; },
  'revenue.region_ambiguous': (d) => { rev(d).region = 'US and Canada'; },
  'revenue.duplicate_monthly_actual': (d) => { d.revenue.records.revenue.push({ ...rev(d) } as never); },
  'revenue.missing_quarter_target': (d) => { d.revenue.records.revenue.forEach((r) => ((r as { target: unknown }).target = null)); },
  'revenue.missing_period': (d) => { rev(d).period = null; },
  'revenue.forecast_unidentified': (d) => { rev(d).forecastAmount = 5000; rev(d).forecastType = null; },
  'revenue.invalid_amount': (d) => { rev(d).actual = 'a lot'; },
  'revenue.missing_submission_status': (d) => { rev(d).submissionStatus = null; },
  'source.missing_reporting_date': (d) => { d.hr.sourceLoad.reportingDate = null; },
  'source.stale': (d) => { d.tracker.sourceLoad.reportingDate = '2026-10-01'; },
};

const run = (m?: Mutator, policy = approvedPolicy()) => {
  const ws = workingSetOf({}, policy, m);
  return runQualityRules(ws.records, ws.loads, ws.policy, { detectedAt: '2026-12-04T23:00:00Z', snapshotDate: '2026-12-04' });
};

describe('quality rules', () => {
  it('produces no exception for the clean synthetic dataset', () => {
    expect(run()).toEqual([]);
  });

  it('has an invalid fixture for every listed rule (SC-006)', () => {
    expect(Object.keys(VIOLATIONS).sort()).toEqual([...QUALITY_RULE_IDS].sort());
  });

  for (const rule of QUALITY_RULE_IDS) {
    it(`raises an auditable exception for ${rule}`, () => {
      const ex = run(VIOLATIONS[rule]).filter((e) => e.rule === rule);
      expect(ex.length, rule).toBeGreaterThan(0);
      const e = ex[0]!;
      expect(e.reason.length).toBeGreaterThan(5);
      expect(e.correctionGuidance.length).toBeGreaterThan(5);
      expect(e.detectedAt).toBe('2026-12-04T23:00:00Z');
      expect(e.status).toBe('open');
      expect(e.sourceLoadId).toBeTruthy();
      expect(e.id).toContain(rule);
    });
  }

  it('assigns warning severity only to the missing revenue target and leaves others unassigned without policy', () => {
    const none = emptyPolicy();
    expect(severityFor('revenue.missing_quarter_target', 'revenue', none)).toBe('warning');
    expect(severityFor('people.missing_eid', 'people', none)).toBe('unassigned');
    const ex = run(VIOLATIONS['people.missing_eid'], approvedPolicy({ severities: {} }));
    expect(ex.find((e) => e.rule === 'people.missing_eid')!.severity).toBe('unassigned');
    expect(summarizeExceptions(ex).blocksPublication).toBe(true);
  });

  it('does not block on the missing revenue target alone', () => {
    const ex = run(VIOLATIONS['revenue.missing_quarter_target'], approvedPolicy({ severities: {} }));
    expect(ex.map((e) => e.rule)).toEqual(['revenue.missing_quarter_target']);
    expect(summarizeExceptions(ex)).toMatchObject({ warning: 1, blocking: 0, unassigned: 0, blocksPublication: false });
  });

  it('does not apply assignment fields to availability records or revenue components to targets-only rows', () => {
    const ex = run((d) => {
      d.tracker.records.staffing.push({ personEid: 'SYN-003', staffingStatus: 'Bench' } as never);
      d.revenue.records.revenue.push({ period: '2026-12', region: 'Mexico', target: 90000 } as never);
    });
    expect(ex).toEqual([]);
  });

  it('keeps exceptions after the record is preserved and never silently deduplicates', () => {
    const ws = workingSetOf({}, approvedPolicy(), VIOLATIONS['people.duplicate_eid']);
    expect(ws.records.people).toHaveLength(12);
    const ex = runQualityRules(ws.records, ws.loads, ws.policy, { detectedAt: 'now', snapshotDate: '2026-12-04' });
    expect(ex.filter((e) => e.rule === 'people.duplicate_eid')).toHaveLength(2);
  });

  it('distinguishes missing from explicit zero and empty for allocations', () => {
    const zero = run((d) => { staff(d, 2).allocation = 0; staff(d, 2).client = 'C'; staff(d, 2).project = 'P'; staff(d, 2).start = '2026-10-01'; });
    expect(zero.filter((e) => e.rule === 'staffing.missing_allocation')).toEqual([]);
    const blank = run((d) => { staff(d).allocation = ''; });
    expect(blank.some((e) => e.rule === 'staffing.missing_allocation')).toBe(true);
  });
});
