import { z } from 'zod';
import { DOMAINS } from './sourceSchemas';

export const SeveritySchema = z.enum(['warning', 'blocking', 'unassigned']);
export type Severity = z.infer<typeof SeveritySchema>;

export const ExceptionStatusSchema = z.enum(['open', 'corrected', 'dispositioned']);

export const QualityExceptionSchema = z.object({
  id: z.string().min(1),
  sourceLoadId: z.string().min(1),
  snapshotId: z.string().nullish(),
  recordId: z.string().nullish(),
  domain: z.enum(DOMAINS),
  rule: z.string().min(1),
  reason: z.string().min(1),
  correctionGuidance: z.string().min(1),
  detectedAt: z.string().min(1),
  severity: SeveritySchema,
  status: ExceptionStatusSchema,
  owner: z.string().nullish(),
  disposition: z.string().nullish(),
});
export type QualityException = z.infer<typeof QualityExceptionSchema>;

export const MetricDefinitionSchema = z.object({
  metricId: z.string().min(1),
  label: z.string().min(1),
  definition: z.string().min(1),
  source: z.string().min(1),
  calculation: z.string().min(1),
  scope: z.string().min(1),
  reportingDate: z.string().nullish(),
  refreshDate: z.string().nullish(),
  owner: z.string().nullish(),
  approvalRef: z.string().nullish(),
  thresholdRef: z.string().nullish(),
});
export type MetricDefinition = z.infer<typeof MetricDefinitionSchema>;

const StageMapping = z.object({
  notStarted: z.array(z.string()),
  inProgress: z.array(z.string()),
  nearCompletion: z.array(z.string()),
});

// Approved configuration only. Anything absent stays pending (OQ-03 to OQ-09).
export const PolicySchema = z.object({
  classificationApproved: z.boolean().default(false),
  locationRegionMap: z.record(z.string(), z.string()).nullish(),
  trainingStages: StageMapping.nullish(),
  revenueOutlook: z.object({ meetTolerancePct: z.number().min(0), approvalRef: z.string() }).nullish(),
  gapThresholds: z.object({ coveredMin: z.number(), tightMin: z.number(), approvalRef: z.string() }).nullish(),
  availableStatuses: z.array(z.string()).nullish(),
  eligibleDemandStages: z.array(z.string()).nullish(),
  severities: z.record(z.string(), z.enum(['warning', 'blocking'])).default({}),
  metricOwners: z.record(z.string(), z.object({ owner: z.string().min(1), approvalRef: z.string().min(1) })).default({}),
  trainingCommitmentRequired: z.boolean().nullish(),
  // OQ-09: warning rules an owner has approved for publication (a missing revenue target is always allowed).
  publishableWarningRules: z.array(z.string()).default([]),
});
export type Policy = z.infer<typeof PolicySchema>;

export const emptyPolicy = (): Policy => PolicySchema.parse({});
