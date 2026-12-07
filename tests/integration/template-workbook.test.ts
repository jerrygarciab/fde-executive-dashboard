import { describe, expect, it } from 'vitest';
import { parseWorkbook } from '../../src/data/excelAdapter';
import { SHEET_TEMPLATES } from '../../src/data/excelTemplates';
import { buildTemplateBlob, templateFileName } from '../../src/data/templateWorkbook';
import { SOURCE_NAMES } from '../../src/data/sourceSchemas';

describe('blank template download', () => {
  for (const source of SOURCE_NAMES) {
    it(`produces an importable, empty workbook for ${source}`, async () => {
      const res = await parseWorkbook(await buildTemplateBlob(source), 'blank.xlsx', '2026-12-04T00:00:00Z');
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.value.sourceLoad.sourceName).toBe(source);
      expect(res.value.sourceLoad.reportingDate).toBeNull();
      expect(res.value.sourceLoad.validationResult.recordCount).toBe(0);
      // Every template column is present, so no "column missing" issue appears.
      expect(res.value.sourceLoad.validationResult.issues.join(' ')).not.toContain('column');
      const expected = SHEET_TEMPLATES.filter((t) => t.source === source).map((t) => t.domain);
      expect(res.value.sourceLoad.domains).toEqual(expected);
    });
  }
  it('uses stable file names', () => {
    expect(templateFileName('Revenue / Target Report')).toBe('template-revenue-target-report.xlsx');
  });
});
