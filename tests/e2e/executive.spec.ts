import { expect, test, type Page } from '@playwright/test';
import { loadVerifiedArchive, noProblems, openApp } from './helpers';

const FOOTER_SOURCES = 'Data sources: Weekly HR Report · FY27 Digital Core Staffing & Demand Tracker · FDE Training Tracker · Revenue / Target Report';

async function boxes(page: Page) {
  return page.$$eval('.section', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), clipped: e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 }; }));
}

test.describe('executive view (built file, 1920 x 1080, offline)', () => {
  test('shows the exact title, FY27, selectors, filter context, four equal sections and footer without scrolling', async ({ page, context }) => {
    const guard = await openApp(page, context);
    await loadVerifiedArchive(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ATC Americas - FDE Activation Executive Dashboard');
    await expect(page.getByText('FY27', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Quarter', { exact: true })).toHaveValue('FY27 Q2');
    await expect(page.getByLabel('Region', { exact: true })).toHaveValue('All Regions');
    await expect(page.getByText('Viewing: FY27 Q2 · All Regions')).toBeVisible();
    await expect(page.getByLabel('Quarter', { exact: true }).locator('option')).toHaveText(['FY27 Q1', 'FY27 Q2', 'FY27 Q3', 'FY27 Q4']);
    await expect(page.getByLabel('Region', { exact: true }).locator('option')).toHaveText(['All Regions', 'US', 'Canada', 'Mexico', 'LATAM']);
    await expect(page.getByLabel('Level', { exact: true })).toHaveCount(0);

    const b = await boxes(page);
    expect(b).toHaveLength(4);
    expect(new Set(b.map((x) => `${x.w}x${x.h}`)).size).toBe(1);
    expect(b.every((x) => !x.clipped)).toBe(true);
    const doc = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(doc.sh).toBeLessThanOrEqual(doc.ch);
    expect(doc.sw).toBeLessThanOrEqual(doc.cw);

    await expect(page.locator('.exec-foot span').first()).toHaveText(FOOTER_SOURCES);
    await expect(page.locator('.exec-foot')).toContainText('Data Refresh As Of: 01/08/2027');
    expect(await page.getByText(/Data Refresh As Of/).count()).toBe(1);
    for (const banned of ['Weekly Leadership Pulse', 'Illustrative Dashboard View', 'Sample Scenario', 'Demo Only', 'Available Now', 'FDE Open', 'AI Native Open']) {
      await expect(page.locator('body')).not.toContainText(banned);
    }
    noProblems(guard);
  });

  test('uses the exact section labels, measures and legend', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    for (const h of ['01 · FDE Growth', '02 · Revenue', '03 · Supply & Demand', '04 · Training & Enablement']) await expect(page.getByRole('heading', { name: h })).toBeVisible();
    const growth = page.getByTestId('section-growth');
    await expect(growth).toContainText('Total Population');
    await expect(growth.locator('.growth-block').first()).toContainText('12');
    await expect(growth.locator('.growth-block').first()).toContainText('FDE: 58%');
    await expect(growth.locator('.growth-block').first()).toContainText('AI Native: 42%');
    await expect(page.getByRole('img', { name: /Total population composition: FDE 7, AI Native 5/ })).toBeVisible();
    const revenue = page.getByTestId('section-revenue');
    for (const l of ['Quarter-to-Date Revenue', 'Quarter-End Forecast', 'Quarter Revenue Target', 'Forecast Gap to Target']) await expect(revenue).toContainText(l);
    await expect(revenue).toContainText('$225,000');
    await expect(revenue).toContainText('-$125,000');
    await expect(page.getByTestId('overall-outlook')).toContainText('Miss Target');
    const supply = page.getByTestId('section-supply');
    for (const l of ['Staffed on Projects', 'Available', 'Total Open Demand', 'Becoming Available Within 90 Days', 'FDE Gap', 'AI Native Gap']) await expect(supply).toContainText(l);
    await expect(supply).toContainText('Shortage');
    await expect(supply).toContainText('Covered');
    const training = page.getByTestId('section-training');
    await expect(training).toContainText('Total Q2 Training Target');
    await expect(training).toContainText('Bars show the number of people at each stage in the training and certification process, not the percentage of the quarterly target.');
    for (const l of ['Not Started', 'In Progress', 'Near Completion / On Track']) await expect(training).toContainText(l);
    await expect(page.getByLabel('Legend')).toContainText('FDE');
    await expect(page.getByLabel('Legend')).toContainText('AI Native');
  });

  test('every status has an icon and a label as well as colour, and charts expose text alternatives', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    const statuses = page.locator('.status');
    const n = await statuses.count();
    expect(n).toBeGreaterThan(5);
    for (let i = 0; i < n; i++) {
      const s = statuses.nth(i);
      await expect(s.locator('.icon')).toHaveCount(1);
      expect((await s.innerText()).replace(/\s+/g, '').length).toBeGreaterThan(2);
    }
    const charts = page.locator('[role="img"]');
    const c = await charts.count();
    expect(c).toBeGreaterThan(8);
    for (let i = 0; i < c; i++) expect((await charts.nth(i).getAttribute('aria-label'))!.length).toBeGreaterThan(10);
  });

  test('quarter and region filter every section and reconcile to the fixture', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByLabel('Region', { exact: true }).selectOption('US');
    await expect(page.getByText('Viewing: FY27 Q2 · US')).toBeVisible();
    await expect(page.getByTestId('section-growth').locator('.growth-block').first()).toContainText('4');
    await expect(page.getByTestId('section-revenue')).toContainText('$160,000');
    await expect(page.getByTestId('section-revenue')).toContainText('$250,000');
    await expect(page.getByTestId('section-supply')).toContainText('Staffed on Projects');
    await expect(page.getByTestId('section-training')).toContainText('Total Q2 Training Target');
    await expect(page.getByTestId('section-training').locator('.train-top .big')).toHaveText('3');
    await page.getByLabel('Region', { exact: true }).selectOption('Mexico');
    await expect(page.getByTestId('section-revenue')).toContainText('No data for selected scope');
    await expect(page.getByTestId('section-growth').locator('.growth-block').first()).toContainText('3');
  });

  test('past, future and unavailable quarters follow the snapshot rules', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByLabel('Quarter', { exact: true }).selectOption('FY27 Q3');
    await expect(page.getByText('Viewing: FY27 Q3 · All Regions')).toBeVisible();
    await expect(page.getByTestId('section-growth')).toContainText('N/A');
    await expect(page.getByTestId('section-revenue')).toContainText('N/A');
    await expect(page.getByTestId('section-supply')).toContainText('N/A');
    await expect(page.getByTestId('section-supply')).toContainText('Total Open Demand');
    await expect(page.getByTestId('section-training')).toContainText('Total Q3 Training Target');
    await expect(page.getByTestId('section-training')).toContainText('N/A');
    await page.getByLabel('Quarter', { exact: true }).selectOption('FY27 Q1');
    await expect(page.getByTestId('section-growth')).toContainText('N/A');
    await expect(page.getByTestId('section-growth')).not.toContainText('12');
    await expect(page.locator('.exec-foot')).toContainText('Data Refresh As Of: Definition pending');
  });

  test('selectors and detail controls have accessible names, hover and visible focus', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await expect(page.getByRole('combobox', { name: 'Quarter' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Region' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open Revenue detail' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Quarter' }).focus();
    const outline = await page.getByRole('combobox', { name: 'Quarter' }).evaluate((e) => getComputedStyle(e).outlineStyle);
    expect(outline).not.toBe('none');
  });
});
