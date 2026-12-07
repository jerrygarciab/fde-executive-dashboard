import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Records } from '../../src/data/domainSchemas';
import type { Policy } from '../../src/data/governanceSchemas';
import type { SourceDocument } from '../../src/data/historySchemas';
import { addDocument, newWorkingSet, type WorkingSet } from '../../src/data/session';
import type { SourceLoad } from '../../src/data/sourceSchemas';
import { approvedPolicy, syntheticDocs, type SyntheticOptions } from './builders';

export const fixturePath = (p: string): string => join(fileURLToPath(new URL('.', import.meta.url)), p);
export const readFixture = (p: string): Uint8Array => new Uint8Array(readFileSync(fixturePath(p)));

export function workingSetOf(opt: SyntheticOptions = {}, policy: Policy = approvedPolicy(), mutate?: (docs: ReturnType<typeof syntheticDocs>) => void): WorkingSet {
  const docs = syntheticDocs(opt);
  mutate?.(docs);
  let ws = newWorkingSet(policy);
  for (const d of Object.values(docs) as SourceDocument[]) ws = addDocument(ws, d);
  return ws;
}

export function recordsAndLoads(opt: SyntheticOptions = {}, mutate?: (docs: ReturnType<typeof syntheticDocs>) => void): { records: Records; loads: SourceLoad[] } {
  const ws = workingSetOf(opt, approvedPolicy(), mutate);
  return { records: ws.records, loads: ws.loads };
}
