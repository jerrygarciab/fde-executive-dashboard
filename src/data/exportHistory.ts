import { contentIdentityOf, sha256Hex, toBytes } from './fingerprint';
import type { Records } from './domainSchemas';
import type { MetricDefinition, Policy, QualityException } from './governanceSchemas';
import type { HistoryBundle, Snapshot } from './historySchemas';
import { DOMAINS, SCHEMA_VERSION, type SourceLoad } from './sourceSchemas';

export interface Candidate {
  bundle: HistoryBundle;
  fileName: string;
  /** The exact bytes offered for download; later compared with the saved file. */
  bytes: Uint8Array;
  fingerprint: string;
}

export interface CandidateBundleInput {
  prior: HistoryBundle | null;
  loads: SourceLoad[];
  records: Records;
  snapshot: Snapshot;
  exceptions: QualityException[];
  definitions: MetricDefinition[];
  policy: Policy;
  now: string;
  bundleId?: string;
}

const uniqueBundleId = (now: string): string => {
  const rand = [...globalThis.crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `bundle-${now.replace(/[^0-9]/g, '').slice(0, 14)}-${rand}`;
};

function mergeBy<T>(prior: T[], next: T[], key: (x: T) => string): T[] {
  const map = new Map(prior.map((x) => [key(x), x]));
  for (const x of next) map.set(key(x), x);
  return [...map.values()];
}

/** Append-only logical history: prior content is carried forward, never dropped. */
export async function buildCandidate(input: CandidateBundleInput): Promise<Candidate> {
  const { prior } = input;
  if (prior?.snapshots.some((s) => s.id === input.snapshot.id)) throw new Error(`Snapshot ${input.snapshot.id} already exists in the archive.`);
  const records = {} as Records;
  for (const d of DOMAINS) {
    (records[d] as { recordUid?: string }[]) = mergeBy((prior?.recordVersions[d] ?? []) as { recordUid?: string }[], input.records[d] as { recordUid?: string }[], (r) => r.recordUid!);
  }
  const body = {
    schemaVersion: SCHEMA_VERSION,
    bundleId: input.bundleId ?? uniqueBundleId(input.now),
    priorBundleId: prior?.bundleId ?? null,
    createdAt: input.now,
    sourceLoads: mergeBy(prior?.sourceLoads ?? [], input.loads, (l) => l.id),
    recordVersions: records,
    snapshots: [...(prior?.snapshots ?? []), input.snapshot],
    metricDefinitions: input.definitions,
    exceptions: mergeBy(prior?.exceptions ?? [], input.exceptions, (e) => e.id),
    policy: input.policy,
  };
  const contentIdentity = await contentIdentityOf(JSON.parse(JSON.stringify(body)));
  const bundle = { ...body, contentIdentity } as HistoryBundle;
  const bytes = toBytes(JSON.stringify(bundle, null, 2));
  return { bundle, bytes, fingerprint: await sha256Hex(bytes), fileName: `fde-history-${bundle.bundleId}.json` };
}

export function triggerDownload(candidate: Candidate): void {
  const url = URL.createObjectURL(new Blob([new Uint8Array(candidate.bytes)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = candidate.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
