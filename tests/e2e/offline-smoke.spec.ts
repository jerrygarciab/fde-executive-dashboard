import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { BUILT_HTML, noProblems, openApp } from './helpers';

test.describe('built file offline smoke', () => {
  test('the delivery HTML exists, is self-contained and references no external assets', () => {
    expect(existsSync(BUILT_HTML)).toBe(true);
    const html = readFileSync(BUILT_HTML, 'utf8');
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+href=["'](?!data:)/i);
    expect(html).not.toMatch(/(?:src|href)=["']https?:\/\//i);
    expect(html).toContain('connect-src \'none\'');
  });

  test('opens from disk with the network disabled, renders the shell and makes no external request', async ({ page, context }) => {
    const guard = await openApp(page, context);
    await expect(page.getByRole('heading', { level: 1, name: 'ATC Americas - FDE Activation Executive Dashboard' })).toBeVisible();
    await expect(page.getByText('FY27', { exact: true })).toBeVisible();
    await expect(page.getByTestId('section-growth')).toBeVisible();
    // With no archive selected nothing is invented: affected values are pending.
    await expect(page.getByTestId('section-growth')).toContainText('Source to be confirmed');
    await expect(page.getByText('Data Refresh As Of: Definition pending')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Illustrative Dashboard View');
    // Styles and scripts were inlined: the layout rule must have been applied.
    const display = await page.locator('.grid').evaluate((el) => getComputedStyle(el).display);
    expect(display).toBe('grid');
    noProblems(guard);
  });

  test('does not fetch adjacent files when the upload screen is used', async ({ page, context }) => {
    const guard = await openApp(page, context);
    await page.getByRole('button', { name: 'Open data owner tools' }).click();
    await expect(page.getByTestId('upload-panel')).toContainText('Nothing is uploaded, fetched or sent');
    noProblems(guard);
  });

  test('downloads a blank template per source that the importer accepts', async ({ page, context }) => {
    const guard = await openApp(page, context);
    await page.getByRole('button', { name: 'Open data owner tools' }).click();
    await expect(page.getByTestId('excel-guide')).toContainText('Expected Excel format');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download blank template for Weekly HR Report' }).click()]);
    expect(download.suggestedFilename()).toBe('template-weekly-hr-report.xlsx');
    const path = await download.path();
    await page.setInputFiles('#source-files', path!);
    await expect(page.getByTestId('messages')).toContainText('loaded 0 records from Weekly HR Report');
    noProblems(guard);
  });
});
