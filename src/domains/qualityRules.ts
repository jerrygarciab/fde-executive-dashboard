import type { Records } from '../data/domainSchemas';
import type { Policy, QualityException, Severity } from '../data/governanceSchemas';
import type { DomainName, SourceLoad } from '../data/sourceSchemas';
import { normalizeQuarter, quarterOfPeriod } from '../app/scope';
import { currentOnly, dateOrNull, isPresent, n, parseHiringPath, parseLocation, parsePopulation, parseRegion, s } from './common';
import { isIsoDate, sourceFreshness } from './provenance';

export interface QualityContext {
  detectedAt: string;
  snapshotDate: string | null;
  snapshotId?: string | null;
}

// A missing revenue target is the only severity fixed by the specification.
export const FIXED_SEVERITY: Record<string, Severity> = { 'revenue.missing_quarter_target': 'warning' };

export function severityFor(rule: string, domain: string, policy: Policy): Severity {
  return FIXED_SEVERITY[rule] ?? policy.severities[rule] ?? policy.severities[`${domain}.*`] ?? policy.severities['*'] ?? 'unassigned';
}

export const QUALITY_RULE_IDS = [
  'people.missing_eid', 'people.duplicate_eid', 'people.missing_location', 'people.invalid_region_mapping', 'people.invalid_classification',
  'people.missing_hired_upskilled', 'people.missing_name', 'people.missing_level', 'people.missing_hr_status', 'people.missing_region',
  'staffing.missing_eid', 'staffing.duplicate_active_assignment', 'staffing.end_before_start', 'staffing.missing_client', 'staffing.missing_project',
  'staffing.conflicting_status', 'staffing.invalid_availability_date', 'staffing.invalid_allocation', 'staffing.missing_allocation', 'staffing.missing_start',
  'staffing.missing_status',
  'demand.missing_opportunity_id', 'demand.region_missing', 'demand.region_invalid', 'demand.region_ambiguous', 'demand.missing_population',
  'demand.missing_required_people', 'demand.missing_expected_start', 'demand.missing_stage', 'demand.missing_probability', 'demand.duplicate_opportunity',
  'demand.missing_required_level',
  'training.person_not_in_hr', 'training.hr_person_missing', 'training.duplicate_person_training', 'training.unexpected_status', 'training.missing_commitment_date',
  'training.invalid_target_quarter', 'training.missing_stage', 'training.missing_required_training', 'training.missing_completed_training',
  'training.missing_owner', 'training.missing_follow_up', 'training.missing_location',
  'revenue.missing_eid', 'revenue.missing_project', 'revenue.missing_industry', 'revenue.missing_delivery_lead', 'revenue.missing_revenue_poc',
  'revenue.region_missing', 'revenue.region_invalid', 'revenue.region_ambiguous', 'revenue.duplicate_monthly_actual', 'revenue.missing_quarter_target',
  'revenue.missing_period', 'revenue.forecast_unidentified', 'revenue.invalid_amount', 'revenue.missing_submission_status',
  'source.missing_reporting_date', 'source.stale',
] as const;

export function runQualityRules(records: Records, loads: SourceLoad[], policy: Policy, ctx: QualityContext): QualityException[] {
  const out: QualityException[] = [];
  const seenIds = new Set<string>();

  const emit = (domain: DomainName, rec: { sourceId?: string; recordUid?: string } | null, idx: number, rule: string, reason: string, guidance: string, sourceId?: string) => {
    const sid = rec?.sourceId ?? sourceId ?? 'unknown-source';
    const recordId = rec ? (rec.recordUid ?? `${domain}[${idx}]`) : null;
    const id = `EX|${rule}|${recordId ?? sid}|${sid}`;
    if (seenIds.has(id)) return;
    seenIds.add(id);
    out.push({
      id,
      sourceLoadId: sid,
      snapshotId: ctx.snapshotId ?? null,
      recordId,
      domain,
      rule,
      reason,
      correctionGuidance: guidance,
      detectedAt: ctx.detectedAt,
      severity: severityFor(rule, domain, policy),
      status: 'open',
      owner: null,
      disposition: null,
    });
  };
  const missing = (domain: DomainName, rec: { sourceId?: string; recordUid?: string }, idx: number, rule: string, field: string, source: string) =>
    emit(domain, rec, idx, rule, `Required field "${field}" is missing.`, `Supply ${field} for this record in the ${source} and re-import.`);

  // --- Source-level checks -------------------------------------------------
  for (const l of loads) {
    const domain = l.domains[0]!;
    if (!isIsoDate(l.reportingDate)) {
      emit(domain, null, 0, 'source.missing_reporting_date', `Source ${l.sourceName} has no valid reporting date; the date remains unknown.`, 'Provide the source reporting date in the workbook and re-import. Do not estimate it.', l.id);
    } else if (ctx.snapshotDate && sourceFreshness(l.reportingDate, ctx.snapshotDate) === 'stale') {
      emit(domain, null, 0, 'source.stale', `Source ${l.sourceName} reporting date ${l.reportingDate} is earlier than one calendar month before the snapshot date.`, 'Refresh the source or record the owner decision whether this stale source may be published.', l.id);
    }
  }

  // --- People --------------------------------------------------------------
  const people = records.people;
  const eidCount = new Map<string, number>();
  currentOnly(people).forEach((p) => {
    const e = s(p.eid);
    if (e) eidCount.set(e, (eidCount.get(e) ?? 0) + 1);
  });
  const map = policy.locationRegionMap;
  people.forEach((p, i) => {
    if (p.isCurrent === false) return;
    const eid = s(p.eid);
    const src = 'Weekly HR Report';
    if (!eid) missing('people', p, i, 'people.missing_eid', 'EID', src);
    else if ((eidCount.get(eid) ?? 0) > 1) emit('people', p, i, 'people.duplicate_eid', `EID ${eid} appears more than once in the snapshot.`, 'Remove or merge the duplicate rows in the HR report; the dashboard does not deduplicate silently.');
    if (!isPresent(p.name)) missing('people', p, i, 'people.missing_name', 'employee name', src);
    if (!isPresent(p.level)) missing('people', p, i, 'people.missing_level', 'level', src);
    if (!isPresent(p.hrStatus)) missing('people', p, i, 'people.missing_hr_status', 'HR status', src);
    const loc = s(p.location);
    if (!loc || !parseLocation(loc)) {
      if (!loc) missing('people', p, i, 'people.missing_location', 'location', src);
      else emit('people', p, i, 'people.invalid_region_mapping', `Location "${loc}" is not a recognised location.`, 'Use US, Canada, Mexico or LATAM for location.');
    }
    const reg = parseRegion(p.region);
    if (reg.kind === 'missing') missing('people', p, i, 'people.missing_region', 'region', src);
    if (map && loc) {
      const expected = map[loc] ?? map[parseLocation(loc) ?? ''];
      const actual = s(p.region);
      if (!expected || (actual && expected.toLowerCase() !== actual.toLowerCase()))
        emit('people', p, i, 'people.invalid_region_mapping', `Location "${loc}" does not map to region "${actual ?? ''}" under the approved mapping.`, 'Correct the location or region so they agree with the approved location-to-region mapping.');
    }
    if (!parsePopulation(p.classification)) emit('people', p, i, 'people.invalid_classification', `FDE/AI Native classification "${s(p.classification) ?? ''}" is missing or not an approved value.`, 'Use FDE or AI Native; the dashboard does not guess classifications.');
    if (!parseHiringPath(p.hiringPath)) emit('people', p, i, 'people.missing_hired_upskilled', `Hired/Upskilled classification "${s(p.hiringPath) ?? ''}" is missing or not an approved value.`, 'Provide Hired or Upskilled in the HR report.');
  });

  // --- Staffing ------------------------------------------------------------
  const availSet = new Set((policy.availableStatuses ?? []).map((x) => x.toLowerCase()));
  const staffing = records.staffing;
  const isAssignment = (a: (typeof staffing)[number]) => [a.assignmentId, a.client, a.project, a.start, a.end, a.allocation].some(isPresent);
  const activeKeyCount = new Map<string, number>();
  const staffedEids = new Set<string>();
  const keyOf = (a: (typeof staffing)[number]) => `${s(a.personEid)}|${s(a.assignmentId) ?? `${s(a.client)}|${s(a.project)}|${s(a.start)}`}`;
  staffing.forEach((a) => {
    if (a.isCurrent === false || !isAssignment(a) || !s(a.personEid)) return;
    const alloc = n(a.allocation);
    if (alloc !== null && alloc > 0) {
      activeKeyCount.set(keyOf(a), (activeKeyCount.get(keyOf(a)) ?? 0) + 1);
      staffedEids.add(s(a.personEid)!);
    }
  });
  staffing.forEach((a, i) => {
    if (a.isCurrent === false) return;
    const src = 'FY27 Digital Core Staffing & Demand Tracker';
    if (!s(a.personEid)) missing('staffing', a, i, 'staffing.missing_eid', 'EID', src);
    if (!isPresent(a.staffingStatus)) missing('staffing', a, i, 'staffing.missing_status', 'staffing/availability status', src);
    if (isAssignment(a)) {
      if (!isPresent(a.client)) missing('staffing', a, i, 'staffing.missing_client', 'client', src);
      if (!isPresent(a.project)) missing('staffing', a, i, 'staffing.missing_project', 'project', src);
      if (!isPresent(a.start)) missing('staffing', a, i, 'staffing.missing_start', 'assignment start date', src);
      if (!isPresent(a.allocation)) missing('staffing', a, i, 'staffing.missing_allocation', 'allocation', src);
      else {
        const alloc = n(a.allocation);
        if (alloc === null || alloc < 0 || alloc > 100) emit('staffing', a, i, 'staffing.invalid_allocation', `Allocation "${s(a.allocation)}" is not a number from 0 to 100.`, 'Enter allocation as a percentage from 0 to 100.');
      }
      const st = dateOrNull(a.start);
      const en = dateOrNull(a.end);
      if (st && en && en < st) emit('staffing', a, i, 'staffing.end_before_start', `Assignment ends (${en}) before it starts (${st}).`, 'Correct the assignment start or end date.');
      if ((activeKeyCount.get(keyOf(a)) ?? 0) > 1 && (n(a.allocation) ?? 0) > 0) emit('staffing', a, i, 'staffing.duplicate_active_assignment', 'The same active assignment appears more than once for this person.', 'Remove the duplicate assignment row from the tracker.');
    }
    if (isPresent(a.availabilityDate) && !dateOrNull(a.availabilityDate)) emit('staffing', a, i, 'staffing.invalid_availability_date', `Availability Date "${s(a.availabilityDate)}" is not a valid date.`, 'Enter the Availability Date as a valid calendar date.');
    const e = s(a.personEid);
    if (e && availSet.has((s(a.staffingStatus) ?? '').toLowerCase()) && staffedEids.has(e))
      emit('staffing', a, i, 'staffing.conflicting_status', `Person ${e} has an active allocation and an available status.`, 'Resolve whether the person is staffed or available; partially allocated people count as staffed.');
  });

  // --- Demand --------------------------------------------------------------
  const oppCount = new Map<string, number>();
  currentOnly(records.demand).forEach((d) => {
    const o = s(d.opportunityId);
    if (o) oppCount.set(o, (oppCount.get(o) ?? 0) + 1);
  });
  records.demand.forEach((d, i) => {
    if (d.isCurrent === false) return;
    const src = 'FY27 Digital Core Staffing & Demand Tracker';
    const o = s(d.opportunityId);
    if (!o) missing('demand', d, i, 'demand.missing_opportunity_id', 'Opportunity ID', src);
    else if ((oppCount.get(o) ?? 0) > 1) emit('demand', d, i, 'demand.duplicate_opportunity', `Opportunity ${o} appears more than once.`, 'Remove the duplicate opportunity row from the tracker.');
    const r = parseRegion(d.region);
    if (r.kind === 'missing') missing('demand', d, i, 'demand.region_missing', 'region', src);
    if (r.kind === 'invalid') emit('demand', d, i, 'demand.region_invalid', `Region "${s(d.region)}" is invalid or unmapped.`, 'Use US, Canada, Mexico or LATAM.');
    if (r.kind === 'ambiguous') emit('demand', d, i, 'demand.region_ambiguous', `Region "${s(d.region)}" lists more than one region; allocation across regions is not approved.`, 'Provide a single source region or an owner-approved allocation.');
    if (!parsePopulation(d.requiredPopulation)) missing('demand', d, i, 'demand.missing_population', 'FDE/AI Native designation', src);
    if (n(d.requiredPeople) === null) missing('demand', d, i, 'demand.missing_required_people', 'required people', src);
    if (!isPresent(d.requiredLevel)) missing('demand', d, i, 'demand.missing_required_level', 'required level', src);
    if (!dateOrNull(d.expectedStart)) missing('demand', d, i, 'demand.missing_expected_start', 'expected start date', src);
    if (!isPresent(d.stage)) missing('demand', d, i, 'demand.missing_stage', 'stage', src);
    if (n(d.probability) === null) missing('demand', d, i, 'demand.missing_probability', 'probability', src);
  });

  // --- Training ------------------------------------------------------------
  const hrEids = new Set(currentOnly(people).map((p) => s(p.eid)).filter((x): x is string => x !== null));
  const trainingKey = new Map<string, number>();
  currentOnly(records.training).forEach((t) => {
    const k = `${s(t.personEid)}|${s(t.quarter)}|${s(t.requiredTraining)}`;
    trainingKey.set(k, (trainingKey.get(k) ?? 0) + 1);
  });
  const stageValues = policy.trainingStages
    ? new Set([...policy.trainingStages.notStarted, ...policy.trainingStages.inProgress, ...policy.trainingStages.nearCompletion].map((x) => x.toLowerCase()))
    : null;
  const trained = new Set<string>();
  records.training.forEach((t, i) => {
    if (t.isCurrent === false) return;
    const src = 'FDE Training Tracker';
    const e = s(t.personEid);
    if (!e) emit('training', t, i, 'training.person_not_in_hr', 'Training record has no EID, so it cannot be matched to HR.', 'Provide the EID in the training tracker.');
    else {
      trained.add(e);
      if (!hrEids.has(e)) emit('training', t, i, 'training.person_not_in_hr', `Training person ${e} is not in the HR report.`, 'Add the person to the HR report or remove them from the training tracker.');
    }
    if (!normalizeQuarter(t.quarter)) emit('training', t, i, 'training.invalid_target_quarter', `Target quarter "${s(t.quarter) ?? ''}" is missing or not an FY27 quarter.`, 'Use FY27 Q1 to Q4.');
    const k = `${e}|${s(t.quarter)}|${s(t.requiredTraining)}`;
    if (e && (trainingKey.get(k) ?? 0) > 1) emit('training', t, i, 'training.duplicate_person_training', `Person ${e} has a duplicate record for the same training and quarter.`, 'Remove the duplicate training record.');
    if (!isPresent(t.stage)) missing('training', t, i, 'training.missing_stage', 'training stage', src);
    else if (stageValues && !stageValues.has((s(t.stage) ?? '').toLowerCase())) emit('training', t, i, 'training.unexpected_status', `Training stage "${s(t.stage)}" is not an approved value.`, 'Use only approved training stages.');
    if (!isPresent(t.commitmentDate)) missing('training', t, i, 'training.missing_commitment_date', 'commitment date', src);
    if (!isPresent(t.requiredTraining)) missing('training', t, i, 'training.missing_required_training', 'required training', src);
    if (!isPresent(t.completedTraining)) missing('training', t, i, 'training.missing_completed_training', 'completed training', src);
    if (!isPresent(t.owner)) missing('training', t, i, 'training.missing_owner', 'action owner', src);
    if (!isPresent(t.followUp)) missing('training', t, i, 'training.missing_follow_up', 'follow-up status', src);
    if (!parseLocation(t.location)) missing('training', t, i, 'training.missing_location', 'location', src);
  });
  if (records.training.length) {
    for (const e of hrEids) {
      if (!trained.has(e)) {
        const p = people.find((x) => s(x.eid) === e && x.isCurrent !== false)!;
        emit('people', p, people.indexOf(p), 'training.hr_person_missing', `HR person ${e} is missing from the expected training population.`, 'Add the person to the training tracker or document why they are not expected.');
      }
    }
  }

  // --- Revenue -------------------------------------------------------------
  const monthly = new Map<string, number>();
  const isSubmission = (r: (typeof records.revenue)[number]) => [r.actual, r.plan, r.confirmedForecast, r.weightedForecast, r.forecastAmount].some(isPresent);
  currentOnly(records.revenue).forEach((r) => {
    if (isPresent(r.actual)) {
      const k = `${s(r.period)}|${s(r.eid)}|${s(r.project)}|${s(r.assignment)}`;
      monthly.set(k, (monthly.get(k) ?? 0) + 1);
    }
  });
  const quartersWithTarget = new Set<string>();
  const quartersSeen = new Map<string, { rec: (typeof records.revenue)[number]; idx: number }>();
  records.revenue.forEach((r, i) => {
    if (r.isCurrent === false) return;
    const src = 'Revenue / Target Report';
    const q = quarterOfPeriod(r.period);
    if (!isPresent(r.period) || !q) {
      emit('revenue', r, i, 'revenue.missing_period', `Reporting period "${s(r.period) ?? ''}" is missing or outside FY27.`, 'Provide the reporting period as YYYY-MM within FY27.');
    } else {
      if (!quartersSeen.has(q)) quartersSeen.set(q, { rec: r, idx: i });
      if (n(r.target) !== null) quartersWithTarget.add(q);
    }
    const reg = parseRegion(r.region);
    if (reg.kind === 'missing') missing('revenue', r, i, 'revenue.region_missing', 'region', src);
    if (reg.kind === 'invalid') emit('revenue', r, i, 'revenue.region_invalid', `Region "${s(r.region)}" is invalid or unmapped.`, 'Use US, Canada, Mexico or LATAM.');
    if (reg.kind === 'ambiguous') emit('revenue', r, i, 'revenue.region_ambiguous', `Region "${s(r.region)}" lists more than one region; allocation is not approved.`, 'Provide a single source region or an owner-approved allocation.');
    for (const [f, v] of [['plan', r.plan], ['actual', r.actual], ['confirmedForecast', r.confirmedForecast], ['weightedForecast', r.weightedForecast], ['forecastAmount', r.forecastAmount], ['target', r.target], ['leads', r.leads]] as const) {
      if (isPresent(v) && n(v) === null) emit('revenue', r, i, 'revenue.invalid_amount', `Field ${f} value "${s(v)}" is not a number.`, 'Enter a numeric amount; blank values are never treated as zero.');
    }
    if (isSubmission(r)) {
      if (!s(r.eid)) missing('revenue', r, i, 'revenue.missing_eid', 'EID', src);
      if (!isPresent(r.project)) missing('revenue', r, i, 'revenue.missing_project', 'project', src);
      if (!isPresent(r.industry)) missing('revenue', r, i, 'revenue.missing_industry', 'industry', src);
      if (!isPresent(r.deliveryLead)) missing('revenue', r, i, 'revenue.missing_delivery_lead', 'Delivery Lead', src);
      if (!isPresent(r.revenuePoc)) missing('revenue', r, i, 'revenue.missing_revenue_poc', 'Revenue POC', src);
      if (!isPresent(r.submissionStatus)) missing('revenue', r, i, 'revenue.missing_submission_status', 'submission status', src);
      if (isPresent(r.actual) && (monthly.get(`${s(r.period)}|${s(r.eid)}|${s(r.project)}|${s(r.assignment)}`) ?? 0) > 1)
        emit('revenue', r, i, 'revenue.duplicate_monthly_actual', 'More than one actual exists for the same period, person, project and assignment.', 'Remove the duplicate monthly actual.');
    }
    if (isPresent(r.forecastAmount) && !['confirmed', 'weighted'].includes((s(r.forecastType) ?? '').toLowerCase()))
      emit('revenue', r, i, 'revenue.forecast_unidentified', 'Forecast amount is not identified as Confirmed or Weighted.', 'Set the forecast type to Confirmed or Weighted.');
  });
  for (const [q, { rec, idx }] of quartersSeen) {
    if (!quartersWithTarget.has(q)) emit('revenue', rec, idx, 'revenue.missing_quarter_target', `No revenue target is available for ${q}; target-dependent values show N/A.`, 'Provide the approved quarter target when available. Publication may proceed with this warning.');
  }
  return out;
}

export interface QualitySummary {
  total: number;
  warning: number;
  blocking: number;
  unassigned: number;
  blocksPublication: boolean;
}

export function summarizeExceptions(ex: QualityException[]): QualitySummary {
  const open = ex.filter((e) => e.status === 'open');
  const c = (sev: Severity) => open.filter((e) => e.severity === sev).length;
  return { total: open.length, warning: c('warning'), blocking: c('blocking'), unassigned: c('unassigned'), blocksPublication: c('blocking') + c('unassigned') > 0 };
}
