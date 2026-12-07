// Generate fictional examples using the same workbook templates as the application.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { approvedPolicy, syntheticDocs } from '../tests/fixtures/builders';
import { writeWorkbook } from '../tests/fixtures/excelWriter';

const root = dirname(fileURLToPath(import.meta.url));
const scenarios = ['baseline', 'high-demand', 'strong-revenue'] as const;

writeFileSync(join(root, 'sample-policy.json'), JSON.stringify({ schemaVersion: 1, kind: 'policy', policy: approvedPolicy() }, null, 2) + '\n');

for (const scenario of scenarios) {
  const docs = syntheticDocs({ date: '2026-12-04', tag: scenario });
  if (scenario === 'high-demand') {
    docs.tracker.records.demand[0]!.requiredPeople = 8;
    docs.tracker.records.demand[0]!.requiredFte = 8;
  }
  if (scenario === 'strong-revenue') {
    docs.revenue.records.revenue[0]!.confirmedForecast = 190000;
    docs.revenue.records.revenue[1]!.confirmedForecast = 25000;
  }
  const dir = join(root, scenario);
  mkdirSync(dir, { recursive: true });
  for (const [name, doc] of Object.entries(docs)) {
    writeFileSync(join(dir, `${name}.xlsx`), await writeWorkbook(doc));
  }
}
console.log('Generated three synthetic sample datasets.');
