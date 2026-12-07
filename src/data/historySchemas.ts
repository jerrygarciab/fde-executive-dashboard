import { z } from 'zod';
import { RecordsSchema } from './domainSchemas';
import { MetricDefinitionSchema, PolicySchema, QualityExceptionSchema } from './governanceSchemas';
import { SCHEMA_VERSION, SourceLoadSchema } from './sourceSchemas';

export const PublicationStateSchema = z.enum(['published', 'blocked', 'candidate']);

export const SnapshotSchema = z.object({
  id: z.string().min(1),
  reportingSnapshotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  createdAt: z.string().min(1),
  sourceLoadIds: z.array(z.string()),
  recordUids: z.array(z.string()),
  usedSources: z.array(z.object({ sourceName: z.string(), reportingDate: z.string().nullable() })),
  refreshDate: z.string().nullable(),
  scopedMetrics: z.record(z.string(), z.unknown()),
  definitions: z.array(MetricDefinitionSchema),
  qualitySummary: z.object({
    total: z.number(),
    warning: z.number(),
    blocking: z.number(),
    unassigned: z.number(),
    blocksPublication: z.boolean(),
  }),
  publicationState: PublicationStateSchema,
  priorSnapshotId: z.string().nullish(),
});
export type Snapshot = z.infer<typeof SnapshotSchema>;

export const HistoryBundleSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  bundleId: z.string().min(1),
  priorBundleId: z.string().nullish(),
  createdAt: z.string().min(1),
  sourceLoads: z.array(SourceLoadSchema),
  recordVersions: RecordsSchema,
  snapshots: z.array(SnapshotSchema),
  metricDefinitions: z.array(MetricDefinitionSchema),
  exceptions: z.array(QualityExceptionSchema),
  policy: PolicySchema,
  contentIdentity: z.string().regex(/^sha256:[0-9a-f]{64}$/),
});
export type HistoryBundle = z.infer<typeof HistoryBundleSchema>;

export const SourceDocumentSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  kind: z.literal('source-load'),
  sourceLoad: SourceLoadSchema,
  records: RecordsSchema,
});
export type SourceDocument = z.infer<typeof SourceDocumentSchema>;

export const VerificationRecordSchema = z.object({
  version: z.literal(1),
  bundleId: z.string().min(1),
  algorithm: z.literal('SHA-256'),
  fingerprint: z.string().regex(/^[0-9a-f]{64}$/),
});
export type VerificationRecord = z.infer<typeof VerificationRecordSchema>;

// Owner-approved configuration supplied explicitly; nothing here is inferred by the app.
export const PolicyDocumentSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  kind: z.literal('policy'),
  policy: PolicySchema,
});
export type PolicyDocument = z.infer<typeof PolicyDocumentSchema>;
