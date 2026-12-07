import type { MetricDefinition, Policy } from '../data/governanceSchemas';
import { SOURCE_NAMES } from '../data/sourceSchemas';

interface Template {
  metricId: string;
  label: string;
  definition: string;
  source: string;
  calculation: string;
  proposedOwnerRole: string;
}

const HR = SOURCE_NAMES[0];
const TRACKER = SOURCE_NAMES[1];
const TRAINING = SOURCE_NAMES[2];
const REVENUE = SOURCE_NAMES[3];

export const METRIC_TEMPLATES: Template[] = [
  { metricId: 'total_population', label: 'Total Population', definition: 'Distinct EIDs in the approved FDE or AI Native program population at the selected snapshot.', source: HR, calculation: 'Count distinct EIDs; each person once.', proposedOwnerRole: 'HR program owner' },
  { metricId: 'population_classification', label: 'FDE and AI Native population (incl. location)', definition: 'Distinct approved people per classification and location.', source: HR, calculation: 'Count distinct EIDs by classification and location.', proposedOwnerRole: 'HR program owner' },
  { metricId: 'population_share', label: 'FDE and AI Native share', definition: 'Classification count divided by Total Population.', source: HR, calculation: 'count / total x 100; undefined when total is zero.', proposedOwnerRole: 'HR program owner' },
  { metricId: 'hired_upskilled', label: 'Hired and Upskilled composition', definition: 'Distinct approved people per population and approved hiring-path classification.', source: HR, calculation: 'Count distinct EIDs by classification and hiring path.', proposedOwnerRole: 'HR program owner' },
  { metricId: 'qtd_revenue', label: 'Quarter-to-Date Revenue', definition: 'Recognized revenue from quarter start through the refresh cutoff within scope.', source: REVENUE, calculation: 'Sum of actual revenue in selected scope.', proposedOwnerRole: 'Finance revenue owner' },
  { metricId: 'remaining_confirmed', label: 'Remaining Confirmed Revenue', definition: 'Approved confirmed revenue for the rest of the quarter, excluding QTD Actual.', source: REVENUE, calculation: 'Sum of confirmed forecast.', proposedOwnerRole: 'Finance revenue owner' },
  { metricId: 'remaining_weighted', label: 'Remaining Probability-Weighted Pipeline Revenue', definition: 'Remaining eligible pipeline revenue multiplied by approved probability.', source: REVENUE, calculation: 'Sum of weighted pipeline.', proposedOwnerRole: 'Finance revenue owner' },
  { metricId: 'qe_forecast', label: 'Quarter-End Forecast', definition: 'QTD Actual plus remaining confirmed plus remaining probability-weighted pipeline, without overlap.', source: REVENUE, calculation: 'Actual + Confirmed + Weighted.', proposedOwnerRole: 'Finance revenue owner' },
  { metricId: 'revenue_target', label: 'Quarter Revenue Target', definition: 'Approved dollar target for the selected quarter and scope.', source: REVENUE, calculation: 'Source value; N/A when not available.', proposedOwnerRole: 'Finance target owner' },
  { metricId: 'forecast_gap', label: 'Forecast Gap to Target', definition: 'Quarter-End Forecast minus Quarter Revenue Target, signed.', source: REVENUE, calculation: 'Forecast - Target.', proposedOwnerRole: 'Finance target owner' },
  { metricId: 'revenue_outlook', label: 'Revenue outlook (overall and industry)', definition: 'Exceed, Meet or Miss using approved forecast-versus-target tolerances.', source: REVENUE, calculation: 'Forecast / Target compared with the approved tolerance.', proposedOwnerRole: 'Finance / leadership' },
  { metricId: 'staffed', label: 'Staffed on Projects', definition: 'Distinct people with an active project allocation on the snapshot date, including partial allocations.', source: `${TRACKER} joined to ${HR}`, calculation: 'Count distinct EIDs with an active allocation.', proposedOwnerRole: 'Staffing / Resource Management' },
  { metricId: 'available', label: 'Available', definition: 'Distinct people approved as available at the snapshot date; partially allocated people are not available.', source: `${TRACKER} joined to ${HR}`, calculation: 'Count distinct EIDs with an approved available status and no active allocation.', proposedOwnerRole: 'Staffing / Resource Management' },
  { metricId: 'open_demand', label: 'Total Open Demand', definition: 'Sum of required people for eligible open opportunities by required population.', source: TRACKER, calculation: 'Sum of required people (not distinct persons).', proposedOwnerRole: 'Staffing / Resource Management' },
  { metricId: 'becoming_available_90', label: 'Becoming Available Within 90 Days', definition: 'Distinct staffed people whose explicit Availability Date falls from the snapshot date through day 90 inclusive.', source: `${TRACKER} joined to ${HR}`, calculation: 'Count distinct EIDs by Availability Date window.', proposedOwnerRole: 'Staffing / Resource Management' },
  { metricId: 'supply_gap', label: 'FDE Gap / AI Native Gap', definition: 'Available people of the population minus its open required people; negative means shortage.', source: `${TRACKER} joined to ${HR}`, calculation: 'Available - Open Demand.', proposedOwnerRole: 'Staffing / Resource Management' },
  { metricId: 'training_target', label: 'Total training target and population split', definition: 'Distinct people assigned training in the selected quarter, with editable membership.', source: `${TRAINING} joined to ${HR}`, calculation: 'Count distinct target EIDs by classification.', proposedOwnerRole: 'Training owner' },
  { metricId: 'training_stage_counts', label: 'Training people and stage counts', definition: 'Distinct target people in each approved stage by location and population.', source: `${TRAINING} joined to ${HR}`, calculation: 'Count distinct target EIDs by mapped stage.', proposedOwnerRole: 'Training owner / Location Leads' },
];

export const METRIC_IDS = METRIC_TEMPLATES.map((t) => t.metricId);

export interface RegisterDates {
  reportingDate: string | null;
  refreshDate: string | null;
}

/** Build the register for a snapshot; owner and approval stay pending until configured. */
export function buildMetricRegister(policy: Policy, dates: RegisterDates, scope = 'Selected quarter and region'): MetricDefinition[] {
  return METRIC_TEMPLATES.map((t) => {
    const entry = policy.metricOwners[t.metricId];
    const thresholdRef =
      t.metricId === 'revenue_outlook' ? policy.revenueOutlook?.approvalRef : t.metricId === 'supply_gap' ? policy.gapThresholds?.approvalRef : undefined;
    return {
      metricId: t.metricId,
      label: t.label,
      definition: t.definition,
      source: t.source,
      calculation: t.calculation,
      scope,
      reportingDate: dates.reportingDate,
      refreshDate: dates.refreshDate,
      owner: entry?.owner ?? null,
      approvalRef: entry?.approvalRef ?? null,
      thresholdRef: thresholdRef ?? null,
    };
  });
}

export interface RegisterStatus {
  metricId: string;
  complete: boolean;
  missing: string[];
}

export function registerStatus(defs: MetricDefinition[]): RegisterStatus[] {
  return defs.map((d) => {
    const missing = [
      !d.owner && 'accountable owner',
      !d.approvalRef && 'approval',
      !d.source && 'source',
      !d.calculation && 'calculation',
    ].filter((x): x is string => Boolean(x));
    return { metricId: d.metricId, complete: missing.length === 0, missing };
  });
}
