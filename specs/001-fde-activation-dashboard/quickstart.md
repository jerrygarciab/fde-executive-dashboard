# Quickstart: Offline Validation

Runnable build, test, file-import, archive-verification and release instructions for the implemented application. All fixtures are explicitly synthetic. Production data may be used only after its owners and the shared audience are approved.

## Prerequisites

- Node 22.12 or newer (`.nvmrc`; dependencies are pinned in `package.json` and `package-lock.json`). Under nvm: `nvm use`.
- Install dependencies and the Playwright browser once:

```sh
npm ci
npx playwright install chromium
```

- Confirm the supported browser/OS matrix (OQ-10) and the uploading user's archive responsibilities. Verified archives and backups are kept outside browser storage; see [archive-operations.md](../../docs/archive-operations.md).

## Build and automated checks

```sh
npm run build        # type check + one self-contained dist/index.html
npm test             # unit and integration tests (Vitest)
npm run test:e2e     # builds, then runs Playwright against the real built file
npm run fixtures     # regenerate the synthetic fixtures in tests/fixtures
```

- `npm run build` type-checks and emits `dist/index.html` with scripts, styles and assets inlined. The page's content security policy denies all network connections.
- Unit and integration tests cover the schemas and import failures, scoped KPI calculations and states, every quality rule (one invalid fixture per rule id), approvals, record versioning, publication and verification, history round trips and Excel import.
- The end-to-end tests open `dist/index.html` with a `file:` URL at 1920 x 1080, set the browser context offline, block service workers, and fail on any request that is not `file:`, `data:` or `blob:` and on any console or page error.

Synthetic fixtures (`tests/fixtures`): `excel/synthetic-*.xlsx` (one workbook per source), `approved-policy.json` (synthetic approved configuration, not an approval), `published-history.json` with its `verification-record.json` (two snapshots), and `sources.json`.

## Try it by hand

1. Open `dist/index.html` from disk.
2. **Data owner tools** (top right) → *Existing JSON history archive*: select `tests/fixtures/published-history.json`, paste the contents of `tests/fixtures/verification-record.json`, **Open archive**. It restores as verified. Go back to the Executive Dashboard.
3. For a first import instead: select the four `tests/fixtures/excel/*.xlsx` files and `tests/fixtures/approved-policy.json` in the first file input, then follow the weekly procedure in [archive-operations.md](../../docs/archive-operations.md): **Create publication candidate → Export history JSON → Verify saved file**, and keep the displayed verification record separately.
4. To start from your own data, use the **Blank template** buttons on the upload screen (one per source); the on-screen *Expected Excel format* guide lists every column. Layouts and the approved-configuration format are described in [excel-inputs.md](../../docs/excel-inputs.md).

## Release scenarios (manual, per shared snapshot)

Before every shared snapshot the responsible reviewer completes and records the constitution's four Release Gate checks in [release-gate.md](../../docs/release-gate.md) against the delivery HTML and supplied JSON: offline operation, approved-source KPI accuracy and missing-data labels, full-audience distribution review, and prior-snapshot retrieval after a subsequent load or correction. Do not share if any check is missing, failed or unresolved. Development test results or archive verification do not replace the per-snapshot gate. With no prior production snapshot, test historical integrity with an isolated synthetic history using the actual delivery HTML and obtain the constitution approver's confirmation; do not silently waive it. These sharing steps do not block development.

1. Open the delivered HTML from disk with networking disabled (OS level, each approved recipient browser). Select synthetic or approved Excel sources and a JSON history archive; inspect all four sections, filters, charts, detail and back paths; confirm no attempted network connections and no missing assets.
2. At 1920 x 1080 verify the executive layout without scrolling or clipping. Use keyboard-only navigation, visible focus and the chart text alternatives; check enlarged text and smaller screens for usable reflow (outside the specified viewport this remains OQ-10).
3. Import a valid fixture and one with warning, blocking and unassigned-severity exceptions. Confirm actionable details, preserved invalid records, blocked publication, correction and retry, and the prior snapshot being kept on failure.
4. Import two loads and a correction per source domain. Export the new bundle, reimport it to verify, keep the separate verification record, reopen the built HTML and compare the archive with the record. Check absent, unreadable, unsupported and mismatched evidence, and read-only unverified inspection that never replaces a verified publication. Retrieve each prior snapshot and its original records with provenance. Cancelled, failed, mismatched and stale exports must never be marked saved.
5. Reconcile displayed values with approved sources and the metric register. Pending definitions must not become fabricated values; the footer date is the oldest used source date.
6. Select the complete verified archive for sharing and inspect all of it and the HTML (historical, invalid, hidden and metadata content) for necessity, recipient approval and absence of secrets. Do not share if any content is unapproved or unnecessary. V1 creates no filtered package. Record governance decisions before sharing real data.
7. Check missing targets, editable training membership, partial allocations, the inclusive 90-day window, quarter defaults, and the latest eligible past-quarter snapshot. Check source-provided demand and revenue regions, ambiguous or missing attribution, multi-region cases and independently complete All Regions results.

See [offline-data.md](contracts/offline-data.md), [dashboard-ui.md](contracts/dashboard-ui.md) and [data-model.md](data-model.md) for the detailed contracts. Results of the automated checks run so far are recorded in [release-gate.md](../../docs/release-gate.md); the manual steps above are still pending.
