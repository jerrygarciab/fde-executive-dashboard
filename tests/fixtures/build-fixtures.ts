// Generates the synthetic fixtures under tests/fixtures. Run: npx tsx tests/fixtures/build-fixtures.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256Hex } from '../../src/data/fingerprint';
import type { HistoryBundle } from '../../src/data/historySchemas';
import { addDocument, newWorkingSet, publishCandidate } from '../../src/data/session';
import { approvedPolicy, syntheticDocs, SYNTHETIC_NOTICE } from './builders';
import { SCHEMA_VERSION } from '../../src/data/sourceSchemas';
import { writeWorkbook } from './excelWriter';

const here = dirname(fileURLToPath(import.meta.url));
const out = (p: string) => join(here, p);

async function publish(prior: HistoryBundle | null, opt: Parameters<typeof syntheticDocs>[0], snapshotId: string, snapshotDate: string, now: string) {
  const docs = syntheticDocs(opt);
  let ws = newWorkingSet(approvedPolicy());
  for (const d of Object.values(docs)) ws = addDocument(ws, d);
  const res = await publishCandidate({ ws, snapshotDate, snapshotId, now, prior });
  if (!res.ok) throw new Error(`Fixture publication blocked: ${res.decision.blockers.join('; ')}`);
  return { candidate: res.candidate, docs };
}

mkdirSync(out('excel'), { recursive: true });
const first = await publish(null, { date: '2026-12-04', tag: 'a' }, 'syn-snapshot-2026-12-04', '2026-12-04', '2026-12-04T23:00:00.000Z');
const second = await publish(first.candidate.bundle, { date: '2027-01-08', tag: 'b', revenuePeriod: '2027-01' }, 'syn-snapshot-2027-01-08', '2027-01-08', '2027-01-08T23:00:00.000Z');

writeFileSync(out('sources.json'), JSON.stringify({ notice: SYNTHETIC_NOTICE, documents: Object.values(first.docs) }, null, 2));
writeFileSync(out('published-history.json'), second.candidate.bytes);
writeFileSync(
  out('verification-record.json'),
  JSON.stringify({ version: 1, bundleId: second.candidate.bundle.bundleId, algorithm: 'SHA-256', fingerprint: await sha256Hex(second.candidate.bytes) }, null, 2),
);
writeFileSync(out('approved-policy.json'), JSON.stringify({ schemaVersion: SCHEMA_VERSION, kind: 'policy', policy: approvedPolicy() }, null, 2));
for (const [name, doc] of Object.entries(first.docs)) writeFileSync(out(`excel/synthetic-${name}.xlsx`), await writeWorkbook(doc));
console.log('Fixtures written. bundle', second.candidate.bundle.bundleId);
