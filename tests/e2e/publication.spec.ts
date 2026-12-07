import { expect, test, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { FIX, backToDashboard, fixtureText, loadVerifiedArchive, noProblems, openApp, openArchive, toolsButton } from './helpers';
import { approvedPolicy, syntheticDocs } from '../fixtures/builders';
import { writeWorkbook } from '../fixtures/excelWriter';

const policyBuf = (p = approvedPolicy()) => ({ name: 'policy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, kind: 'policy', policy: p })) });
const xlsx = (name: string, buffer: Uint8Array) => ({ name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(buffer) });

async function allWorkbooks(opt: Parameters<typeof syntheticDocs>[0] = {}, mutate?: (d: ReturnType<typeof syntheticDocs>) => void) {
  const docs = syntheticDocs(opt);
  mutate?.(docs);
  return Promise.all(Object.entries(docs).map(async ([k, d]) => xlsx(`${k}.xlsx`, await writeWorkbook(d))));
}

const upload = async (page: Page, files: { name: string; mimeType: string; buffer: Buffer }[]) => {
  await page.setInputFiles('#source-files', files);
};

async function publishFirstSnapshot(page: Page, testInfo: { outputPath: (n: string) => string }) {
  await toolsButton(page).click();
  await upload(page, [...(await allWorkbooks()), policyBuf()]);
  await expect(page.getByTestId('messages')).toContainText('approved configuration loaded');
  await page.getByRole('button', { name: 'Create publication candidate' }).click();
  await expect(page.getByTestId('candidate')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export history JSON' }).click();
  const dl = await download;
  const saved = testInfo.outputPath(dl.suggestedFilename());
  await dl.saveAs(saved);
  return { saved, name: dl.suggestedFilename() };
}

test.describe('publication, archive and verification (built file, offline)', () => {
  test('first import without an archive or record: export, mismatch, changed bytes, verification and record', async ({ page, context }, testInfo) => {
    const guard = await openApp(page, context);
    const { saved, name } = await publishFirstSnapshot(page, testInfo);
    expect(name).toMatch(/^fde-history-bundle-.*\.json$/);
    await expect(page.getByTestId('archive-state')).toContainText('Export unverified');
    await expect(page.getByTestId('verified-publication')).toContainText('Verified publication unavailable');
    await expect(page.locator('#verification-record')).toHaveCount(0);

    // Changed bytes with identical embedded identities are not accepted.
    const changed = testInfo.outputPath('changed.json');
    writeFileSync(changed, readFileSync(saved, 'utf8') + ' ');
    await page.setInputFiles('#reimport-file', changed);
    await page.getByRole('button', { name: 'Verify saved file' }).click();
    await expect(page.getByTestId('verify-failure')).toContainText('bytes differ');
    await expect(page.locator('#verification-record')).toHaveCount(0);
    await expect(page.getByTestId('verified-publication')).toContainText('Verified publication unavailable');

    // A different bundle is a mismatch.
    await page.setInputFiles('#reimport-file', FIX('published-history.json'));
    await page.getByRole('button', { name: 'Verify saved file' }).click();
    await expect(page.getByTestId('verify-failure')).toContainText('different bundle ID');

    // Cancellation: nothing selected means nothing can be verified.
    await page.setInputFiles('#reimport-file', []);
    await expect(page.getByRole('button', { name: 'Verify saved file' })).toBeDisabled();

    await page.setInputFiles('#reimport-file', saved);
    await page.getByRole('button', { name: 'Verify saved file' }).click();
    await expect(page.getByTestId('archive-state')).toContainText('Archive verified');
    const record = JSON.parse(await page.locator('#verification-record').inputValue());
    expect(record).toMatchObject({ version: 1, algorithm: 'SHA-256' });
    expect(record.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    await expect(page.getByTestId('verified-publication')).toContainText(record.bundleId);
    await backToDashboard(page).click();
    await expect(page.getByText('Viewing: FY27 Q2 · All Regions')).toBeVisible();
    await expect(page.getByTestId('section-growth').locator('.growth-block').first()).toContainText('12');
    await expect(page.locator('.exec-foot')).toContainText('Data Refresh As Of: 12/04/2026');
    // Reopening later: the saved archive plus its separately retained record restores verified status.
    await page.reload();
    await toolsButton(page).click();
    await page.setInputFiles('#archive-file', saved);
    await page.fill('#verification-text', JSON.stringify(record));
    await page.getByRole('button', { name: 'Open archive' }).click();
    await expect(page.getByTestId('messages')).toContainText('restored as verified');
    await expect(page.getByTestId('verified-publication')).toContainText(record.bundleId);
    noProblems(guard);
  });

  test('reopening and backup recovery: matching record verifies; absent, malformed, unsupported or mismatched evidence stays unverified', async ({ page, context }) => {
    await openApp(page, context);
    const rec = JSON.parse(fixtureText('verification-record.json'));
    const cases: [string, string | null, boolean][] = [
      ['matching', JSON.stringify(rec), true],
      ['absent', null, false],
      ['malformed', '{oops', false],
      ['unsupported', JSON.stringify({ ...rec, version: 2 }), false],
      ['mismatched', JSON.stringify({ ...rec, fingerprint: '0'.repeat(64) }), false],
    ];
    for (const [name, record, verified] of cases) {
      await page.reload();
      await openArchive(page, 'published-history.json', record ?? '');
      if (verified) {
        await expect(page.getByTestId('messages'), name).toContainText('restored as verified');
        await expect(page.getByTestId('verified-publication'), name).toContainText(rec.bundleId);
        await expect(page.getByTestId('messages')).toContainText('does not establish that it is the current archive head');
      } else {
        await expect(page.getByTestId('messages'), name).toContainText('read-only inspection as unverified');
        await expect(page.getByTestId('verified-publication'), name).toContainText('Verified publication unavailable');
        await expect(page.locator('#verification-record'), name).toHaveCount(0);
        await backToDashboard(page).click();
        await expect(page.getByText('Unverified archive: read-only inspection'), name).toBeVisible();
        await expect(page.getByTestId('section-growth').locator('.growth-block').first(), name).toContainText('12');
      }
    }
  });

  test('an unverified or unparseable archive never replaces the verified publication', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await toolsButton(page).click();
    await page.setInputFiles('#archive-file', { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{ nope') });
    await page.getByRole('button', { name: 'Open archive' }).click();
    await expect(page.getByTestId('messages')).toContainText('not valid JSON');
    await page.setInputFiles('#archive-file', FIX('published-history.json'));
    await page.fill('#verification-text', '');
    await page.getByRole('button', { name: 'Open archive' }).click();
    const rec = JSON.parse(fixtureText('verification-record.json'));
    await expect(page.getByTestId('verified-publication')).toContainText(rec.bundleId);
    await backToDashboard(page).click();
    await expect(page.getByText('Unverified archive: read-only inspection')).toHaveCount(0);
    await expect(page.getByTestId('section-growth').locator('.growth-block').first()).toContainText('12');
  });

  test('a later publication requires independent current-head confirmation; stale or concurrent heads are rejected', async ({ page, context }) => {
    await openApp(page, context);
    await openArchive(page);
    const rec = JSON.parse(fixtureText('verification-record.json'));
    await page.setInputFiles('#source-files', [...(await allWorkbooks({ date: '2027-01-15', tag: 'c', revenuePeriod: '2027-01' })), policyBuf()]);
    await page.getByRole('button', { name: 'Create publication candidate' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Confirm the current archive head' })).toBeVisible();
    await expect(page.getByTestId('candidate')).toHaveCount(0);
    await page.fill('#head-confirm', 'bundle-some-other-copy');
    await page.getByRole('button', { name: 'Create publication candidate' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Reconcile stale or concurrent copies' })).toBeVisible();
    await expect(page.getByTestId('candidate')).toHaveCount(0);
    await page.fill('#head-confirm', rec.bundleId);
    await page.getByRole('button', { name: 'Create publication candidate' }).click();
    await expect(page.getByTestId('candidate')).toContainText(`Prior bundle: ${rec.bundleId}`);
    await expect(page.getByTestId('verified-publication')).toContainText(rec.bundleId);
  });

  test('blocked publication: exceptions explain the fix, a correction creates a version, retry publishes; prior publication is kept on failure', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await toolsButton(page).click();
    const bad = await allWorkbooks({ date: '2027-01-15', tag: 'd' }, (d) => { (d.hr.records.people[0] as { level: unknown }).level = null; });
    await page.setInputFiles('#source-files', [...bad, policyBuf(approvedPolicy({ severities: {} }))]);
    await expect(page.getByTestId('exception-summary')).toContainText('unassigned severity 1');
    await expect(page.getByTestId('data-quality')).toContainText('Publication blocked (severity unassigned)');
    await expect(page.getByTestId('data-quality')).toContainText('Supply level for this record');
    await expect(page.getByRole('button', { name: 'Create publication candidate' })).toBeDisabled();
    await expect(page.getByTestId('publication-panel')).toContainText('no assigned severity and block publication');
    // The dashboard still shows the prior verified snapshot.
    await backToDashboard(page).click();
    await expect(page.getByTestId('section-growth').locator('.growth-block').first()).toContainText('12');
    await toolsButton(page).click();

    await page.getByRole('button', { name: 'Correct record for people.missing_level' }).click();
    await page.fill('#fld-level', 'L5');
    await page.getByRole('button', { name: 'Save correction as new version' }).click();
    await expect(page.getByTestId('exception-summary')).toContainText('Open exceptions: 0');
    await expect(page.getByTestId('data-quality')).toContainText('corrected');
    await page.getByRole('button', { name: 'Retry validation' }).click();
    await page.fill('#head-confirm', JSON.parse(fixtureText('verification-record.json')).bundleId);
    await page.getByRole('button', { name: 'Create publication candidate' }).click();
    await expect(page.getByTestId('candidate')).toBeVisible();
  });

  test('a failed later refresh shows the refresh-failed state with the prior snapshot', async ({ page, context }) => {
    await openApp(page, context);
    await loadVerifiedArchive(page);
    await toolsButton(page).click();
    await page.setInputFiles('#source-files', [...(await allWorkbooks({ date: '2027-01-15', tag: 'e' })), policyBuf()]);
    // No head confirmation: the refresh cannot proceed and the prior publication remains.
    await page.getByRole('button', { name: 'Create publication candidate' }).click();
    await expect(page.getByTestId('publication-panel')).toContainText('Refresh failed - prior successful snapshot shown');
    await backToDashboard(page).click();
    await expect(page.locator('.head-right')).toContainText('Refresh failed - prior successful snapshot shown');
    await expect(page.getByTestId('section-growth').locator('.growth-block').first()).toContainText('12');
  });

  test('the complete verified archive can be selected for sharing; unverified selections and filtered packages are not offered', async ({ page, context }) => {
    await openApp(page, context);
    await toolsButton(page).click();
    await page.setInputFiles('#share-file', FIX('published-history.json'));
    await page.fill('#share-record', fixtureText('verification-record.json'));
    await page.getByRole('button', { name: 'Select for sharing' }).click();
    const rec = JSON.parse(fixtureText('verification-record.json'));
    await expect(page.getByTestId('share-selection')).toContainText(rec.bundleId);
    await expect(page.getByTestId('share-selection')).toContainText('Verified share selection');
    await expect(page.getByTestId('share-panel')).toContainText('must be necessary and approved for the full audience');
    await expect(page.getByTestId('share-panel')).toContainText('does not approve it, create a filtered package or send it');

    await page.fill('#share-record', '');
    await page.getByRole('button', { name: 'Select for sharing' }).click();
    await expect(page.getByTestId('share-panel')).toContainText('Not a verified share selection');
    await expect(page.getByTestId('share-selection')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /filtered|recipient package|send/i })).toHaveCount(0);
  });

  test('partial training edits require an approver and the data tools work with the network denied', async ({ page, context }) => {
    const guard = await openApp(page, context);
    await loadVerifiedArchive(page);
    await toolsButton(page).click();
    await page.setInputFiles('#source-files', [...(await allWorkbooks({ date: '2027-01-15', tag: 'f' })), policyBuf()]);
    await backToDashboard(page).click();
    await page.getByRole('button', { name: 'Open Training and Enablement detail' }).click();
    await expect(page.getByRole('region', { name: 'Draft target membership' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove SYN-001 from target' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'approver must be recorded' })).toBeVisible();
    await page.fill('#approver', 'Training Owner');
    await page.getByRole('button', { name: 'Remove SYN-001 from target' }).click();
    await expect(page.getByRole('cell', { name: 'No (v2)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add SYN-001 to target' })).toBeVisible();
    noProblems(guard);
  });
});
