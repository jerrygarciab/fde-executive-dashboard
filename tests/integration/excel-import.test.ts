import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseWorkbook } from '../../src/data/excelAdapter';
import { SHEET_TEMPLATES } from '../../src/data/excelTemplates';
import { addDocument, newWorkingSet, validate } from '../../src/data/session';
import { approvedPolicy, syntheticDocs } from '../fixtures/builders';
import { fixturePath } from '../fixtures/helpers';
import { writeWorkbook } from '../fixtures/excelWriter';
import { readFileSync } from 'node:fs';
import writeExcelFile from 'write-excel-file/node';

const LOAD = '2026-12-04T20:00:00Z';
const blob = (b: Uint8Array) => new Blob([new Uint8Array(b)]);
const parse = async (b: Uint8Array, name = 'f.xlsx') => parseWorkbook(blob(b), name, LOAD);

afterEach(() => vi.unstubAllGlobals());

describe('Excel import', () => {
  it('imports every agreed logical field for every source without network access', async () => {
    const fetchSpy = vi.fn(() => { throw new Error('network access attempted'); });
    vi.stubGlobal('fetch', fetchSpy);
    vi.stubGlobal('XMLHttpRequest', class { constructor() { throw new Error('network access attempted'); } });
    const docs = syntheticDocs();
    for (const doc of Object.values(docs)) {
      const res = await parse(await writeWorkbook(doc), 'x.xlsx');
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      expect(res.value.sourceLoad).toMatchObject({ sourceName: doc.sourceLoad.sourceName, reportingDate: doc.sourceLoad.reportingDate, sourceStatus: 'loaded' });
      for (const tpl of SHEET_TEMPLATES.filter((t) => doc.sourceLoad.domains.includes(t.domain))) {
        const got = res.value.records[tpl.domain] as unknown as Record<string, unknown>[];
        const want = doc.records[tpl.domain] as unknown as Record<string, unknown>[];
        expect(got.length).toBe(want.length);
        want.forEach((w, i) => {
          for (const col of tpl.columns) expect(got[i]![col.field] ?? null, `${tpl.sheet}.${col.field}[${i}]`).toEqual(w[col.field] ?? null);
        });
      }
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('imports the synthetic fixture workbooks from disk', async () => {
    const res = await parse(new Uint8Array(readFileSync(fixturePath('excel/synthetic-tracker.xlsx'))), 'synthetic-tracker.xlsx');
    expect(res.ok && res.value.records.staffing).toHaveLength(12);
    expect(res.ok && res.value.records.demand).toHaveLength(5);
    expect(res.ok && res.value.sourceLoad.domains).toEqual(['staffing', 'demand']);
  });

  it('keeps demand and revenue source regions and training defaults', async () => {
    const d = syntheticDocs();
    const dem = await parse(await writeWorkbook(d.tracker));
    const rev = await parse(await writeWorkbook(d.revenue));
    const trn = await parse(await writeWorkbook(d.training));
    expect(dem.ok && dem.value.records.demand.map((r) => r.region)).toEqual(['US', 'Canada', 'Mexico', 'LATAM', 'US']);
    expect(rev.ok && rev.value.records.revenue.map((r) => r.region)).toEqual(['US', 'Canada']);
    expect(trn.ok && trn.value.records.training.every((r) => r.membershipVersion === 1 && typeof r.targetMember === 'boolean')).toBe(true);
  });

  it('converts Excel date cells and keeps an unknown reporting date as unknown', async () => {
    const dateDoc = syntheticDocs().hr;
    const bytes = await writeExcelFile(
      [
        { sheet: 'Metadata', data: [['Key', 'Value'], ['Source Name', dateDoc.sourceLoad.sourceName], ['Template Version', 1], ['Reporting Date', { value: new Date(Date.UTC(2026, 11, 4)), format: 'yyyy-mm-dd' }]] },
        { sheet: 'People', data: [['EID', 'Employee Name', 'FDE/AI Native'], ['E1', 'Name', 'FDE']] },
      ] as never,
    ).toBuffer();
    const ok = await parse(new Uint8Array(bytes));
    expect(ok.ok && ok.value.sourceLoad.reportingDate).toBe('2026-12-04');
    const noDate = await parse(await writeWorkbook(dateDoc, { metadata: { 'Reporting Date': null } }));
    expect(noDate.ok && noDate.value.sourceLoad.reportingDate).toBeNull();
    expect(noDate.ok && noDate.value.sourceLoad.validationResult.issues.join(' ')).toContain('Reporting Date');
    expect(noDate.ok && noDate.value.sourceLoad.id).toContain('undated');
  });

  it('preserves parseable invalid records and reports missing required columns as issues', async () => {
    const doc = syntheticDocs().tracker;
    const res = await parse(
      await writeWorkbook(doc, {
        dropColumns: ['Region'],
        extraRows: { Staffing: [['SYN-050', 'Staffed', 'A1', 'C', 'P', 'not a date', '2027-01-01', 'lots', null, null, null, null]] },
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.sourceLoad.sourceStatus).toBe('partial');
    expect(res.value.sourceLoad.validationResult.issues.join(' ')).toContain('"Region" is missing');
    const bad = res.value.records.staffing.find((r) => r.personEid === 'SYN-050')!;
    expect(bad).toMatchObject({ start: 'not a date', allocation: 'lots' });
    expect(res.value.records.demand.every((r) => r.region === null)).toBe(true);
    let ws = addDocument(newWorkingSet(approvedPolicy()), res.value);
    ws = validate(ws, '2026-12-04', LOAD);
    expect(ws.exceptions.some((e) => e.rule === 'staffing.invalid_allocation')).toBe(true);
    expect(ws.exceptions.some((e) => e.rule === 'demand.region_missing')).toBe(true);
    expect(ws.records.staffing.some((r) => r.personEid === 'SYN-050')).toBe(true);
  });

  it('rejects unreadable, unsupported and non-template workbooks with actionable errors', async () => {
    expect(await parse(new Uint8Array([1, 2, 3, 4]), 'bad.xlsx')).toMatchObject({ ok: false, error: { code: 'unreadable_workbook' } });
    const hr = syntheticDocs().hr;
    expect(await parse(await writeWorkbook(hr, { metadata: { 'Source Name': 'Unknown Report' } }))).toMatchObject({ ok: false, error: { code: 'unsupported_workbook' } });
    expect(await parse(await writeWorkbook(hr, { metadata: { 'Template Version': 7 } }))).toMatchObject({ ok: false, error: { code: 'unsupported_workbook' } });
    const wrongSheets = await writeExcelFile([{ sheet: 'Metadata', data: [['Key', 'Value'], ['Source Name', hr.sourceLoad.sourceName], ['Template Version', 1]] }, { sheet: 'Other', data: [['a']] }] as never).toBuffer();
    const res = await parse(new Uint8Array(wrongSheets));
    expect(res).toMatchObject({ ok: false, error: { code: 'unsupported_workbook' } });
    if (!res.ok) expect(res.error.guidance).toContain('template');
  });

  it('treats blank cells as missing, not zero, and skips fully empty rows', async () => {
    const doc = syntheticDocs().revenue;
    const res = await parse(await writeWorkbook(doc, { extraRows: { Revenue: [[null, null, null], ['2026-12', 'US', 'SYN-009', 'P', null, 'Ind', 'L', 'P', null, null, null]] } }));
    expect(res.ok && res.value.records.revenue).toHaveLength(3);
    expect(res.ok && res.value.records.revenue[2]!.actual).toBeNull();
  });
});
