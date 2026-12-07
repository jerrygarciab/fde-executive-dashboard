import { z } from 'zod';
import { ProvenanceShape, Raw } from './sourceSchemas';

export const PersonSchema = z.object({
  ...ProvenanceShape,
  eid: Raw,
  name: Raw,
  region: Raw,
  location: Raw,
  level: Raw,
  hrStatus: Raw,
  classification: Raw, // FDE / AI Native
  hiringPath: Raw, // Hired / Upskilled
});
export type PersonRecord = z.infer<typeof PersonSchema>;

export const StaffingSchema = z.object({
  ...ProvenanceShape,
  personEid: Raw,
  client: Raw,
  project: Raw,
  assignmentId: Raw,
  start: Raw,
  end: Raw,
  allocation: Raw, // percentage, 0-100
  staffingStatus: Raw,
  availableFte: Raw,
  availabilityDate: Raw,
  benchDays: Raw,
});
export type StaffingRecord = z.infer<typeof StaffingSchema>;

export const DemandSchema = z.object({
  ...ProvenanceShape,
  opportunityId: Raw,
  region: Raw,
  requiredPopulation: Raw,
  requiredLevel: Raw,
  requiredPeople: Raw,
  requiredFte: Raw,
  expectedStart: Raw,
  stage: Raw,
  probability: Raw,
  matchingStatus: Raw,
});
export type DemandRecord = z.infer<typeof DemandSchema>;

export const TrainingSchema = z.object({
  ...ProvenanceShape,
  personEid: Raw,
  quarter: Raw,
  location: Raw,
  requiredTraining: Raw,
  completedTraining: Raw,
  stage: Raw,
  targetMember: z.boolean().nullish(),
  membershipVersion: z.number().int().positive().nullish(),
  commitmentDate: Raw,
  validationStatus: Raw,
  owner: Raw,
  followUp: Raw,
});
export type TrainingRecord = z.infer<typeof TrainingSchema>;

export const RevenueSchema = z.object({
  ...ProvenanceShape,
  period: Raw, // YYYY-MM
  region: Raw,
  eid: Raw,
  project: Raw,
  assignment: Raw,
  industry: Raw,
  deliveryLead: Raw,
  revenuePoc: Raw,
  leads: Raw,
  plan: Raw,
  actual: Raw,
  forecastType: Raw, // Confirmed / Weighted for a generic forecast amount
  forecastAmount: Raw,
  confirmedForecast: Raw,
  weightedForecast: Raw,
  target: Raw,
  submissionDate: Raw,
  submissionStatus: Raw,
});
export type RevenueRecord = z.infer<typeof RevenueSchema>;

export const RecordsSchema = z.object({
  people: z.array(PersonSchema).default([]),
  staffing: z.array(StaffingSchema).default([]),
  demand: z.array(DemandSchema).default([]),
  training: z.array(TrainingSchema).default([]),
  revenue: z.array(RevenueSchema).default([]),
});
export type Records = z.infer<typeof RecordsSchema>;
export type AnyRecord = PersonRecord | StaffingRecord | DemandRecord | TrainingRecord | RevenueRecord;

export const emptyRecords = (): Records => ({ people: [], staffing: [], demand: [], training: [], revenue: [] });
