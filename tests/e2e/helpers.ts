import { expect, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BUILT_HTML = resolve('dist/index.html');
export const BUILT_URL = pathToFileURL(BUILT_HTML).href;
export const FIX = (p: string): string => join(resolve('tests/fixtures'), p);
export const fixtureText = (p: string): string => readFileSync(FIX(p), 'utf8');

export interface Guard {
  external: string[];
  errors: string[];
}

/** Opens the real built file with networking disabled and records any attempted external request. */
export async function openApp(page: Page, context: BrowserContext): Promise<Guard> {
  const guard: Guard = { external: [], errors: [] };
  await context.setOffline(true);
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) guard.external.push(u);
  });
  page.on('pageerror', (e) => guard.errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') guard.errors.push(m.text());
  });
  page.on('requestfailed', (r) => guard.errors.push(`request failed: ${r.url()}`));
  await page.goto(BUILT_URL);
  return guard;
}

export const toolsButton = (page: Page) => page.getByRole('button', { name: 'Open data owner tools' });
export const backToDashboard = (page: Page) => page.getByRole('button', { name: 'Back to Executive Dashboard' });

export async function openArchive(page: Page, archive = 'published-history.json', record: string | null = fixtureText('verification-record.json')): Promise<void> {
  await toolsButton(page).click();
  await page.setInputFiles('#archive-file', FIX(archive));
  if (record !== null) await page.fill('#verification-text', record);
  await page.getByRole('button', { name: 'Open archive' }).click();
}

export async function loadVerifiedArchive(page: Page): Promise<void> {
  await openArchive(page);
  await expect(page.getByTestId('messages')).toContainText('restored as verified');
  await backToDashboard(page).click();
  await expect(page.getByTestId('executive-dashboard')).toBeVisible();
}

export function noProblems(g: Guard): void {
  expect(g.external, 'external requests').toEqual([]);
  expect(g.errors, 'console or page errors').toEqual([]);
}
