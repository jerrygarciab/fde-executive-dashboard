import writeExcelFile from 'write-excel-file/browser';
import { METADATA_SHEET, TEMPLATE_VERSION, sheetsForSource } from './excelTemplates';
import { SOURCE_NAMES, type SourceName } from './sourceSchemas';

type Row = (string | number | null)[];

export const templateFileName = (source: SourceName): string =>
  `template-${source.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.xlsx`;

/** Blank workbook for one source: Metadata pre-filled except the reporting date, headers only on data sheets. */
export async function buildTemplateBlob(source: SourceName): Promise<Blob> {
  const meta: Row[] = [
    ['Key', 'Value'],
    ['Source Name', source],
    ['Template Version', TEMPLATE_VERSION],
    ['Reporting Date', null],
  ];
  const sheets = [
    { sheet: METADATA_SHEET, data: meta },
    ...sheetsForSource(source).map((t) => ({ sheet: t.sheet, data: [t.columns.map((c) => c.header)] as Row[] })),
  ];
  return writeExcelFile(sheets as never).toBlob();
}

export async function downloadTemplate(source: SourceName): Promise<void> {
  const url = URL.createObjectURL(await buildTemplateBlob(source));
  const a = document.createElement('a');
  a.href = url;
  a.download = templateFileName(source);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const TEMPLATE_SOURCES = SOURCE_NAMES;
