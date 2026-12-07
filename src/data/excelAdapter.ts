import readExcelFile from 'read-excel-file/web-worker';
import { METADATA_SHEET, TEMPLATE_VERSION, sheetsForSource, type CellKind, type SheetTemplate } from './excelTemplates';
import type { SourceDocument } from './historySchemas';
import { fail, type ImportResult } from './localJsonAdapter';
import { sha256Hex } from './fingerprint';
import { emptyRecords } from './domainSchemas';
import { SCHEMA_VERSION, SOURCE_NAMES, type SourceLoad, type SourceName } from './sourceSchemas';

type Cell = string | number | boolean | Date | null | undefined;

const iso = (d: Date): string => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

// Values that cannot be interpreted are kept as supplied so validation can report them.
function convert(v: Cell, kind: CellKind): string | number | boolean | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' && v.trim() === '') return null;
  if (v instanceof Date) return kind === 'period' ? iso(v).slice(0, 7) : iso(v);
  if (kind === 'text') return typeof v === 'number' ? String(v) : typeof v === 'string' ? v.trim() : v;
  if (kind === 'number') return typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : typeof v === 'boolean' ? String(v) : v;
  if (kind === 'bool') return typeof v === 'boolean' ? v : String(v);
  return typeof v === 'string' ? v.trim() : v;
}

function cellToDate(v: Cell): string | null {
  if (v instanceof Date) return iso(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())) return v.trim();
  return null;
}

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function sheetRows(data: Cell[][], tpl: SheetTemplate, issues: string[]): Record<string, unknown>[] {
  const header = (data[0] ?? []).map((h) => String(h ?? '').trim().toLowerCase());
  const index = new Map<string, number>();
  tpl.columns.forEach((col) => {
    const i = header.indexOf(col.header.toLowerCase());
    if (i >= 0) index.set(col.field, i);
    else if (col.required) issues.push(`${tpl.sheet}: required column "${col.header}" is missing; its values are recorded as missing.`);
  });
  const rows: Record<string, unknown>[] = [];
  for (const row of data.slice(1)) {
    if (!row || row.every((c) => c === null || c === undefined || (typeof c === 'string' && c.trim() === ''))) continue;
    const rec: Record<string, unknown> = {};
    for (const col of tpl.columns) {
      const i = index.get(col.field);
      rec[col.field] = i === undefined ? null : convert(row[i] as Cell, col.kind);
    }
    if (tpl.domain === 'training') {
      rec.targetMember = true;
      rec.membershipVersion = 1;
    }
    rows.push(rec);
  }
  return rows;
}

/** Local, offline workbook-to-source-load conversion; a failure never touches published state. */
export async function parseWorkbook(file: Blob, fileName: string, loadTime: string): Promise<ImportResult<SourceDocument>> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let sheets: { sheet: string; data: Cell[][] }[];
  try {
    sheets = (await readExcelFile(new Blob([bytes]))) as never;
  } catch (e) {
    return fail('unreadable_workbook', `"${fileName}" could not be read as an .xlsx workbook (${(e as Error).message}).`, 'Save the file as .xlsx using the prescribed template and select it again. Retain the original separately.');
  }
  const byName = new Map(sheets.map((s) => [s.sheet.toLowerCase(), s.data]));
  const meta = new Map<string, Cell>();
  for (const r of byName.get(METADATA_SHEET.toLowerCase()) ?? []) {
    if (r?.[0] !== null && r?.[0] !== undefined) meta.set(String(r[0]).trim().toLowerCase(), r[1] as Cell);
  }
  const sourceName = String(meta.get('source name') ?? '').trim();
  if (!(SOURCE_NAMES as readonly string[]).includes(sourceName)) {
    return fail('unsupported_workbook', `"${fileName}" does not identify a supported source (Metadata sheet "Source Name" is "${sourceName}").`, `Use the prescribed template; Source Name must be one of: ${SOURCE_NAMES.join('; ')}.`);
  }
  const version = Number(meta.get('template version'));
  if (version !== TEMPLATE_VERSION) {
    return fail('unsupported_workbook', `Template version "${String(meta.get('template version') ?? '')}" is not supported (expected ${TEMPLATE_VERSION}).`, 'Download the current prescribed template.');
  }
  const issues: string[] = [];
  const present = sheetsForSource(sourceName as SourceName).filter((t) => byName.has(t.sheet.toLowerCase()));
  if (!present.length) {
    return fail('unsupported_workbook', `None of the expected data sheets (${sheetsForSource(sourceName as SourceName).map((t) => t.sheet).join(', ')}) was found.`, 'Use the prescribed template for this source.');
  }
  const records = emptyRecords();
  for (const tpl of present) {
    (records[tpl.domain] as unknown[]) = sheetRows(byName.get(tpl.sheet.toLowerCase())!, tpl, issues);
  }
  const reportingDate = cellToDate(meta.get('reporting date'));
  if (!reportingDate) issues.push('Reporting Date is missing or not a valid date; it remains unknown and the footer shows a pending state.');
  const digest = (await sha256Hex(bytes)).slice(0, 8);
  const count = present.reduce((n, t) => n + (records[t.domain] as unknown[]).length, 0);
  const load: SourceLoad = {
    id: `${slug(sourceName)}-${reportingDate ?? 'undated'}-${digest}`,
    sourceName,
    domains: present.map((t) => t.domain),
    sourceFileId: String(meta.get('source file id') ?? '').trim() || fileName,
    reportingDate,
    loadTime,
    sourceStatus: issues.length ? 'partial' : 'loaded',
    validationResult: { recordCount: count, issues },
    retainedSourceReference: fileName,
  };
  return { ok: true, value: { schemaVersion: SCHEMA_VERSION, kind: 'source-load', sourceLoad: load, records: records as never } };
}
