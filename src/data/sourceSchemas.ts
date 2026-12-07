import { z } from 'zod';

export const SCHEMA_VERSION = 1;

export const DOMAINS = ['people', 'staffing', 'demand', 'training', 'revenue'] as const;
export type DomainName = (typeof DOMAINS)[number];

export const SOURCE_NAMES = [
  'Weekly HR Report',
  'FY27 Digital Core Staffing & Demand Tracker',
  'FDE Training Tracker',
  'Revenue / Target Report',
] as const;
export type SourceName = (typeof SOURCE_NAMES)[number];

export const DOMAIN_SOURCE: Record<DomainName, SourceName> = {
  people: 'Weekly HR Report',
  staffing: 'FY27 Digital Core Staffing & Demand Tracker',
  demand: 'FY27 Digital Core Staffing & Demand Tracker',
  training: 'FDE Training Tracker',
  revenue: 'Revenue / Target Report',
};

// Parseable but possibly invalid cell values are kept as supplied so that
// domain validation can raise exceptions instead of discarding the record.
export const Raw = z.union([z.string(), z.number(), z.boolean()]).nullish();
export type RawValue = z.infer<typeof Raw>;

export const IsoDateOrNull = z.string().nullish();

export const ProvenanceShape = {
  sourceRecordId: Raw,
  sourceId: z.string().optional(),
  snapshotId: z.string().nullish(),
  reportingDate: IsoDateOrNull,
  loadTimestamp: z.string().optional(),
  effectiveDate: IsoDateOrNull,
  expirationDate: IsoDateOrNull,
  isCurrent: z.boolean().optional(),
  recordUid: z.string().optional(),
  lineageId: z.string().optional(),
  version: z.number().int().positive().optional(),
  supersedesUid: z.string().nullish(),
};

export const SourceLoadSchema = z.object({
  id: z.string().min(1),
  sourceName: z.string().min(1),
  domains: z.array(z.enum(DOMAINS)).min(1),
  sourceFileId: z.string().min(1),
  reportingDate: IsoDateOrNull,
  loadTime: z.string().min(1),
  sourceStatus: z.enum(['loaded', 'partial', 'failed']),
  validationResult: z.object({
    recordCount: z.number().int().nonnegative(),
    issues: z.array(z.string()),
  }),
  retainedSourceReference: z.string().nullish(),
});
export type SourceLoad = z.infer<typeof SourceLoadSchema>;
