import writeExcelFile from 'write-excel-file/node';
import { METADATA_SHEET, SHEET_TEMPLATES, TEMPLATE_VERSION } from '../../src/data/excelTemplates';
import type { SourceDocument } from '../../src/data/historySchemas';

type Row = (string | number | boolean | null | { value: Date; format: string })[];

export interface WorkbookOptions {
  /** Omit these headers to model incomplete templates. */
  dropColumns?: string[];
  /** Override or blank metadata entries (null removes the row). */
  metadata?: Record<string, string | number | null>;
  /** Extra raw rows appended per sheet. */
  extraRows?: Record<string, Row[]>;
}

/** Writes a synthetic .xlsx following the prescribed template. Test and fixture use only. */
export async function writeWorkbook(doc: SourceDocument, opt: WorkbookOptions = {}): Promise<Uint8Array> {
  const l = doc.sourceLoad;
  const meta: Record<string, string | number | null> = {
    'Source Name': l.sourceName,
    'Template Version': TEMPLATE_VERSION,
    'Reporting Date': l.reportingDate ?? null,
    'Source File ID': l.sourceFileId,
    ...opt.metadata,
  };
  const metaRows: Row[] = [['Key', 'Value']];
  for (const [k, v] of Object.entries(meta)) if (v !== null) metaRows.push([k, v]);
  const sheets: { sheet: string; data: Row[] }[] = [{ sheet: METADATA_SHEET, data: metaRows }];
  for (const tpl of SHEET_TEMPLATES) {
    if (!l.domains.includes(tpl.domain)) continue;
    const cols = tpl.columns.filter((c) => !(opt.dropColumns ?? []).includes(c.header));
    const rows: Row[] = [cols.map((c) => c.header)];
    for (const rec of doc.records[tpl.domain] as unknown as Record<string, unknown>[]) {
      rows.push(cols.map((c) => (rec[c.field] ?? null) as never));
    }
    rows.push(...(opt.extraRows?.[tpl.sheet] ?? []));
    sheets.push({ sheet: tpl.sheet, data: rows });
  }
  const buf: Uint8Array = await writeExcelFile(sheets as never).toBuffer();
  return new Uint8Array(buf);
}
