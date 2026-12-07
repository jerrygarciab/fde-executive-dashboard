import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { backToDashboard, noProblems, openApp, toolsButton } from './helpers';

const cases = [
  { name: 'baseline', demand: '7', forecast: '$225,000', outlook: 'Miss Target' },
  { name: 'high-demand', demand: '12', forecast: '$225,000', outlook: 'Miss Target' },
  { name: 'strong-revenue', demand: '7', forecast: '$390,000', outlook: 'Exceed Target' },
] as const;

for (const scenario of cases) {
  test(`sample dataset: ${scenario.name}`, async ({ page, context }, testInfo) => {
    const guard = await openApp(page, context);
    await toolsButton(page).click();
    const root = resolve('sample-data');
    await page.setInputFiles('#source-files', [
      ...['hr', 'tracker', 'training', 'revenue'].map((name) => resolve(root, scenario.name, `${name}.xlsx`)),
      resolve(root, 'sample-policy.json'),
    ]);
    await expect(page.getByTestId('messages')).toContainText('approved configuration loaded');
    await expect(page.getByRole('table', { name: 'Loaded sources' }).locator('tbody tr')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'Create publication candidate' })).toBeEnabled();
    await page.getByRole('button', { name: 'Create publication candidate' }).click();
    await expect(page.getByTestId('candidate')).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export history JSON' }).click();
    const file = await download;
    const saved = testInfo.outputPath(file.suggestedFilename());
    await file.saveAs(saved);
    await page.setInputFiles('#reimport-file', saved);
    await page.getByRole('button', { name: 'Verify saved file' }).click();
    await expect(page.getByTestId('archive-state')).toContainText('Archive verified');
    await backToDashboard(page).click();
    await expect(page.getByText('Viewing: FY27 Q2 · All Regions')).toBeVisible();
    await expect(page.getByTestId('section-growth').locator('.growth-block').first()).toContainText('12');
    await expect(page.getByTestId('section-supply').locator('.sd-item').filter({ hasText: 'Total Open Demand' }).locator('.big')).toHaveText(scenario.demand);
    await expect(page.getByTestId('section-revenue').locator('.kpi').filter({ hasText: 'Quarter-End Forecast' })).toContainText(scenario.forecast);
    await expect(page.getByTestId('overall-outlook')).toContainText(scenario.outlook);
    noProblems(guard);
  });
}
