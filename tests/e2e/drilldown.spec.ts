import { expect, test } from '@playwright/test';
import { loadVerifiedArchive, noProblems, openApp } from './helpers';

const SECTIONS = [
  { id: 'section-growth', title: 'FDE Growth detail', button: 'Open FDE Growth detail' },
  { id: 'section-revenue', title: 'Revenue detail', button: 'Open Revenue detail' },
  { id: 'section-supply', title: 'Supply & Demand detail', button: 'Open Supply and Demand detail' },
  { id: 'section-training', title: 'Training & Enablement detail', button: 'Open Training and Enablement detail' },
] as const;

test.describe('drill-down and navigation (built file, offline)', () => {
  test('each section opens by Enter and by double-click, and back keeps quarter and region', async ({ page, context }) => {
    const guard = await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByLabel('Region', { exact: true }).selectOption('Canada');

    for (const s of SECTIONS) {
      for (const how of ['enter', 'dblclick'] as const) {
        const sec = page.getByTestId(s.id);
        if (how === 'enter') {
          await sec.focus();
          await page.keyboard.press('Enter');
        } else {
          await sec.dblclick({ position: { x: 300, y: 12 } });
        }
        await expect(page.getByRole('heading', { level: 1, name: s.title })).toBeVisible();
        await expect(page.getByTestId('detail-viewing')).toHaveText('Viewing: FY27 Q2 · Canada');
        await page.getByRole('button', { name: 'Back to Executive Dashboard' }).click();
        await expect(page.getByText('Viewing: FY27 Q2 · Canada')).toBeVisible();
        await expect(page.getByLabel('Region', { exact: true })).toHaveValue('Canada');
        await expect(page.getByLabel('Quarter', { exact: true })).toHaveValue('FY27 Q2');
      }
    }
    // The visible Detail control is a third, explicit entry point.
    await page.getByRole('button', { name: 'Open Revenue detail' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Revenue detail' })).toBeVisible();
    noProblems(guard);
  });

  test('Level is offered in detail only and filters people', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await expect(page.getByLabel('Level', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Open FDE Growth detail' }).click();
    const level = page.getByLabel('Level', { exact: true });
    await expect(level).toBeVisible();
    await expect(page.locator('table.data').last().locator('tbody tr')).toHaveCount(12);
    await level.selectOption('L6');
    await expect(page.locator('table.data').last().locator('tbody tr')).toHaveCount(4);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('FDE Growth detail');
    await expect(page.getByTestId('detail-viewing')).toHaveText('Viewing: FY27 Q2 · All Regions');
  });

  test('a person record opens from growth detail with provenance and returns to the list', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByLabel('Region', { exact: true }).selectOption('US');
    await page.getByRole('button', { name: 'Open FDE Growth detail' }).click();
    await page.getByRole('button', { name: 'Open person Synthetic Person 1' }).click();
    const rec = page.getByTestId('record-detail');
    await expect(rec).toContainText('SYN-001');
    await expect(rec).toContainText('reportingDate');
    await expect(rec).toContainText('2027-01-08');
    await expect(page.getByTestId('detail-viewing').or(rec.locator('.viewing'))).toContainText('Viewing: FY27 Q2 · US');
    await page.getByRole('button', { name: 'Back to 01 · FDE Growth detail' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'FDE Growth detail' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to Executive Dashboard' }).click();
    await expect(page.getByLabel('Region', { exact: true })).toHaveValue('US');
  });

  test('revenue and supply detail expose the required operational fields', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByRole('button', { name: 'Open Revenue detail' }).click();
    for (const h of ['Reporting month', 'Delivery Lead', 'Revenue POC', 'Confirmed forecast', 'Weighted pipeline', 'Submission status']) await expect(page.getByRole('columnheader', { name: h, exact: true }).first()).toBeVisible();
    await expect(page.getByText('Missing monthly submissions: 0 record(s)')).toBeVisible();
    await page.getByRole('button', { name: 'Back to Executive Dashboard' }).click();
    await page.getByRole('button', { name: 'Open Supply and Demand detail' }).click();
    for (const h of ['Allocation', 'Available FTE', 'Availability Date', 'Matching status', 'Expected start', 'Required people']) await expect(page.getByRole('columnheader', { name: h, exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Demand opportunities \(5; without suitable candidates 5\)/)).toBeVisible();
    await page.getByRole('button', { name: 'Open person Synthetic Person 2' }).click();
    await expect(page.getByTestId('record-detail')).toContainText('SYN-002');
  });

  test('training location and stage selections reach the matching people, keyboard operable', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByRole('button', { name: 'US In Progress: 1 people' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Training & Enablement detail' })).toBeVisible();
    await expect(page.getByTestId('training-selection')).toContainText('US · In Progress (1 people)');
    await expect(page.getByRole('button', { name: /Open training record for Synthetic Person 2/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Open training record for Synthetic Person 1/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Canada Near Completion / On Track: 1 people' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('training-selection')).toContainText('Canada · Near Completion / On Track (1 people)');
    await page.getByRole('button', { name: 'Show Mexico training people' }).click();
    await expect(page.getByTestId('training-selection')).toContainText('Mexico · All stages (2 people)');
    await expect(page.getByTestId('detail-viewing')).toHaveText('Viewing: FY27 Q2 · All Regions');
    await page.getByRole('button', { name: 'Back to Executive Dashboard' }).click();
    await expect(page.getByText('Viewing: FY27 Q2 · All Regions')).toBeVisible();
  });

  test('detail metric definitions are reachable and show owners and approvals', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByRole('button', { name: 'Open Revenue detail' }).click();
    await page.getByRole('button', { name: 'Metric definitions' }).click();
    const reg = page.getByTestId('metric-register');
    await expect(reg).toContainText('Quarter-End Forecast');
    await expect(reg).toContainText('Synthetic Owner');
    await expect(reg).toContainText('SYN-APPROVAL');
    await page.getByRole('button', { name: /Back to detail/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Revenue detail' })).toBeVisible();
  });
});
