import { expect, test } from '@playwright/test';
import { sha256Hex } from '../../src/data/fingerprint';
import { parseHistoryBundle } from '../../src/data/localJsonAdapter';
import { publishCandidate } from '../../src/data/session';
import { workingSetOf, readFixture } from '../fixtures/helpers';
import { loadVerifiedArchive, noProblems, openApp, toolsButton, backToDashboard } from './helpers';

async function archiveWithGap() {
  const prior = await parseHistoryBundle(readFixture('published-history.json'));
  if (!prior.ok) throw new Error('fixture');
  const res = await publishCandidate({
    ws: workingSetOf({ date: '2027-03-05', tag: 'g', revenuePeriod: '2027-03' }),
    snapshotDate: '2027-03-05',
    snapshotId: 'syn-snapshot-2027-03-05',
    now: '2027-03-05T23:00:00.000Z',
    prior: prior.value.bundle,
  });
  if (!res.ok) throw new Error('publish');
  const fingerprint = await sha256Hex(res.candidate.bytes);
  return { bytes: Buffer.from(res.candidate.bytes), record: JSON.stringify({ version: 1, bundleId: res.candidate.bundle.bundleId, algorithm: 'SHA-256', fingerprint }) };
}

test.describe('historical snapshots (built file, offline)', () => {
  test('growth detail opens population history with scoped points and accessible table data', async ({ page, context }) => {
    const guard = await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByLabel('Region', { exact: true }).selectOption('US');
    await page.getByRole('button', { name: 'Open FDE Growth detail' }).click();
    await page.getByRole('button', { name: 'Population history' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Population history' })).toBeVisible();
    await expect(page.getByTestId('growth-history').locator('.viewing')).toHaveText('Viewing: FY27 Q2 · US');
    await expect(page.getByRole('img', { name: /Population trend by month for US/ })).toBeVisible();
    const rows = page.getByRole('table', { name: /Scoped population by reporting month/ }).locator('tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('2026-12');
    await expect(rows.nth(0)).toContainText('syn-snapshot-2026-12-04');
    await expect(rows.nth(0)).toContainText('4');
    await expect(rows.nth(1)).toContainText('2027-01');
    noProblems(guard);
  });

  test('an unavailable month is shown as a gap, not zero', async ({ page, context }) => {
    await openApp(page, context);
    const a = await archiveWithGap();
    await toolsButton(page).click();
    await page.setInputFiles('#archive-file', { name: 'gap.json', mimeType: 'application/json', buffer: a.bytes });
    await page.fill('#verification-text', a.record);
    await page.getByRole('button', { name: 'Open archive' }).click();
    await expect(page.getByTestId('messages')).toContainText('restored as verified');
    await backToDashboard(page).click();
    await page.getByRole('button', { name: 'Open FDE Growth detail' }).click();
    await page.getByRole('button', { name: 'Population history' }).click();
    const rows = page.getByRole('table', { name: /Scoped population by reporting month/ }).locator('tbody tr');
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(2)).toContainText('2027-02');
    await expect(rows.nth(2)).toContainText('No snapshot for this month');
    await expect(rows.nth(2)).not.toContainText(/\b0\b/);
    await expect(rows.nth(3)).toContainText('2027-03');
  });

  test('a historical snapshot returns the records and provenance as originally reported', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await page.getByRole('button', { name: 'Open FDE Growth detail' }).click();
    await page.getByRole('button', { name: 'Population history' }).click();
    await page.getByLabel('Inspect snapshot').selectOption('syn-snapshot-2026-12-04');
    await expect(page.getByText(/Snapshot syn-snapshot-2026-12-04 · reporting date 2026-12-04/)).toBeVisible();
    await expect(page.getByText(/Weekly HR Report \(2026-12-04\)/)).toBeVisible();
    const table = page.getByRole('table', { name: /People as originally reported in syn-snapshot-2026-12-04/ });
    await expect(table.locator('tbody tr')).toHaveCount(12);
    await expect(table.locator('tbody tr').first()).toContainText('2026-12-04');
    await page.getByRole('button', { name: 'Open historical record for Synthetic Person 1', exact: true }).click();
    await expect(page.getByTestId('record-detail')).toContainText('2026-12-04');
    await expect(page.getByTestId('record-detail')).toContainText('Retained versions');
    await page.getByRole('button', { name: 'Back to Population history' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Population history' })).toBeVisible();
  });
});
