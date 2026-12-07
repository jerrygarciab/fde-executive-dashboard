import type { DomainName, SourceName } from './sourceSchemas';
import { DOMAIN_SOURCE } from './sourceSchemas';

export const TEMPLATE_VERSION = 1;
export const METADATA_SHEET = 'Metadata';

export type CellKind = 'text' | 'number' | 'date' | 'period' | 'bool';

export interface ColumnSpec {
  header: string;
  field: string;
  kind: CellKind;
  required: boolean;
  note?: string;
}

export interface SheetTemplate {
  domain: DomainName;
  sheet: string;
  source: SourceName;
  columns: ColumnSpec[];
}

const c = (header: string, field: string, kind: CellKind, required: boolean, note?: string): ColumnSpec => ({ header, field, kind, required, note });

export const SHEET_TEMPLATES: SheetTemplate[] = [
  {
    domain: 'people', sheet: 'People', source: DOMAIN_SOURCE.people,
    columns: [
      c('EID', 'eid', 'text', true), c('Employee Name', 'name', 'text', true), c('FDE/AI Native', 'classification', 'text', true, 'FDE or AI Native'),
      c('Hired/Upskilled', 'hiringPath', 'text', true, 'Hired or Upskilled; mapping approval pending'), c('Level', 'level', 'text', true), c('Location', 'location', 'text', true, 'US, Canada, Mexico or LATAM'),
      c('Region', 'region', 'text', true, 'US, Canada, Mexico or LATAM'), c('HR Status', 'hrStatus', 'text', true), c('Source Record ID', 'sourceRecordId', 'text', false),
    ],
  },
  {
    domain: 'staffing', sheet: 'Staffing', source: DOMAIN_SOURCE.staffing,
    columns: [
      c('EID', 'personEid', 'text', true), c('Staffing Status', 'staffingStatus', 'text', true), c('Assignment ID', 'assignmentId', 'text', false, 'Staffed assignments'),
      c('Client', 'client', 'text', false, 'Staffed assignments'), c('Project', 'project', 'text', false, 'Staffed assignments'), c('Assignment Start', 'start', 'date', false, 'Staffed assignments'),
      c('Assignment End', 'end', 'date', false, 'Staffed assignments'), c('Allocation', 'allocation', 'number', false, 'Percent 0-100; staffed assignments'), c('Available FTE', 'availableFte', 'number', false),
      c('Availability Date', 'availabilityDate', 'date', false, 'Explicit date used for the 90-day count'), c('Bench Days', 'benchDays', 'number', false), c('Source Record ID', 'sourceRecordId', 'text', false),
    ],
  },
  {
    domain: 'demand', sheet: 'Demand', source: DOMAIN_SOURCE.demand,
    columns: [
      c('Opportunity ID', 'opportunityId', 'text', true), c('Region', 'region', 'text', true, 'Single source region'), c('Required Population', 'requiredPopulation', 'text', true, 'FDE or AI Native'),
      c('Required Level', 'requiredLevel', 'text', true), c('Required People', 'requiredPeople', 'number', true), c('Required FTE', 'requiredFte', 'number', false),
      c('Expected Start', 'expectedStart', 'date', true), c('Stage', 'stage', 'text', true), c('Probability', 'probability', 'number', true), c('Matching Status', 'matchingStatus', 'text', false),
      c('Source Record ID', 'sourceRecordId', 'text', false),
    ],
  },
  {
    domain: 'training', sheet: 'Training', source: DOMAIN_SOURCE.training,
    columns: [
      c('EID', 'personEid', 'text', true), c('Target Quarter', 'quarter', 'text', true, 'FY27 Q1 to FY27 Q4'), c('Location', 'location', 'text', true), c('Training Stage', 'stage', 'text', true, 'Approved stage values pending'),
      c('Required Training', 'requiredTraining', 'text', true), c('Completed Training', 'completedTraining', 'text', true), c('Commitment Date', 'commitmentDate', 'date', false, 'Applicability pending (OQ-07)'),
      c('Action Owner', 'owner', 'text', true), c('Follow-up Status', 'followUp', 'text', true), c('Validation Status', 'validationStatus', 'text', false), c('Source Record ID', 'sourceRecordId', 'text', false),
    ],
  },
  {
    domain: 'revenue', sheet: 'Revenue', source: DOMAIN_SOURCE.revenue,
    columns: [
      c('Reporting Period', 'period', 'period', true, 'YYYY-MM'), c('Region', 'region', 'text', true, 'Applicable submissions and targets'), c('EID', 'eid', 'text', false, 'Submissions'),
      c('Project', 'project', 'text', false, 'Submissions'), c('Assignment', 'assignment', 'text', false), c('Industry', 'industry', 'text', false, 'Submissions'), c('Delivery Lead', 'deliveryLead', 'text', false, 'Submissions'),
      c('Revenue POC', 'revenuePoc', 'text', false, 'Submissions'), c('Leads', 'leads', 'number', false), c('Plan', 'plan', 'number', false), c('Actual', 'actual', 'number', false),
      c('Forecast Type', 'forecastType', 'text', false, 'Confirmed or Weighted'), c('Forecast Amount', 'forecastAmount', 'number', false), c('Confirmed Forecast', 'confirmedForecast', 'number', false),
      c('Weighted Pipeline', 'weightedForecast', 'number', false), c('Target', 'target', 'number', false, 'Optional when unavailable'), c('Submission Date', 'submissionDate', 'date', false),
      c('Submission Status', 'submissionStatus', 'text', false), c('Source Record ID', 'sourceRecordId', 'text', false),
    ],
  },
];

export const sheetsForSource = (source: SourceName): SheetTemplate[] => SHEET_TEMPLATES.filter((t) => t.source === source);
