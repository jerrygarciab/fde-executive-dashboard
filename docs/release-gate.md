# Release gate evidence

Template and record for the constitution (v3.0.0) **Release Gate**. A snapshot MUST NOT be shared until all four checks pass and are recorded. **Copy the per-snapshot template below for every shared snapshot**; a recorded gate never carries over to a later snapshot, correction or new HTML build.

The sections after the template record the evidence available from the synthetic development build. They show that the checks *can* be run; they do **not** approve any production snapshot.

## Per-shared-snapshot record (copy for each snapshot)

| Field | Value |
| --- | --- |
| Snapshot ID and reporting snapshot date | |
| Archive bundle ID and SHA-256 fingerprint (from the verification record) | |
| Delivery HTML file name and SHA-256 | |
| Reviewer (named) and date | |
| Supported browsers and OS used | |
| Constitution approver confirmation (first production snapshot only) | |

| # | Constitution check | Evidence (links, notes) | Pass / Fail / Blocked |
| --- | --- | --- | --- |
| 1 | **Offline operation**: delivery HTML and supplied JSON show available KPIs and historical detail from disk with networking disabled and make no network requests. | | |
| 2 | **KPI accuracy**: every displayed value is verified against its approved source; missing data is labeled explicitly. | | |
| 3 | **Distribution review**: the HTML and all supplied JSON were reviewed for necessity, approval for the full shared audience, and absence of credentials. | | |
| 4 | **Historical integrity**: a prior snapshot remains retrievable with its source and reporting dates after a subsequent load or correction. | | |

Sharing is allowed only when every row is *Pass*. A missing, failed or unresolved row blocks sharing (this does not block development or synthetic testing).

Open decisions that must be resolved or explicitly recorded as pending for the snapshot:

| ID | Topic | Status for this snapshot | Owner (named) |
| --- | --- | --- | --- |
| OQ-02 | Privacy, legal, organizational and disposal obligations for the shared audience | | |
| OQ-03 | Quarter and snapshot rules, initial quarter without a snapshot | | |
| OQ-04 | Weekly cutoff, refresh date and stale-source handling | | |
| OQ-05 | Revenue, industry and region source, ownership, periods, targets | | |
| OQ-06 | Exceed/Meet/Miss tolerances | | |
| OQ-07 | Hired/Upskilled and training stage mappings, commitment-date rules, membership authority | | |
| OQ-08 | Availability and open-demand eligibility, deduplication | | |
| OQ-09 | Severities and publication scope for warnings | | |
| OQ-10 | Visual reference, accessibility standard, browser matrix and viewports beyond 1920 x 1080 | | |

Also record: source and metric owners (named people, not roles), supported browsers, privacy and legal retention decisions, distribution approval, and acceptance results SC-001 to SC-009.

## Evidence: automated checks (synthetic development build)

Recorded 2026-12-03 on macOS with Node v26.13.1 and Playwright Chromium 159 (headless). All data is synthetic (`tests/fixtures`, marked `SYNTHETIC TEST DATA - NOT PRODUCTION DATA`).

| Check | Command | Result |
| --- | --- | --- |
| Type check and single-file build | `npm run build` | Passed. Output `dist/index.html` (about 0.9 MB, scripts, styles and assets inlined). |
| Unit and integration tests | `npm test` | 8 files, 160 tests passed: schemas and import failures, executive metrics, quality rules (one invalid fixture for each of the 60 rule ids), publication and verification, history round trip, Excel import, drill-down queries and blank-template download. |
| Built-file Playwright tests | `npm run test:e2e` | 27 tests passed at 1920 x 1080 against the real built file opened from `file:` with the browser context set offline. Each journey fails on any request that is not `file:`, `data:` or `blob:` and on any console or page error. |

What the built-file run asserts, mapped to the constitution checks and success criteria:

| Constitution check | Automated evidence | Remaining manual or blocked work |
| --- | --- | --- |
| 1 Offline operation | `offline-smoke.spec.ts`: HTML has no external `src`/`href`, a CSP with `connect-src 'none'`, renders offline and makes no external request. `executive.spec.ts`, `drilldown.spec.ts`, `publication.spec.ts` and `history.spec.ts` repeat the guard on every journey, including Excel import, export, reimport verification and history. | OS-level network-denied run on each target browser (see below). |
| 2 KPI accuracy | `executive-metrics.test.ts` and `executive.spec.ts` reconcile every KPI, signed gap, status and pending/N/A/empty state for the synthetic snapshot across quarters and regions. | **Blocked**: reconciliation against *approved production sources* needs the source owners, approved mappings and thresholds (OQ-05 to OQ-09). |
| 3 Distribution review | The app creates no filtered package, sends nothing and stores no credentials; tests search exported JSON for credential-like keys. | **Manual and blocked**: review of every item in the HTML and the archive for the full audience (OQ-02). |
| 4 Historical integrity | `history.test.ts` and `history.spec.ts`: after a second load and a correction in each of the five domains, snapshot 1 still returns its original records with provenance and reporting dates; unavailable months are gaps. | For a first production snapshot, run against an isolated synthetic history and obtain the constitution approver's confirmation. |

| Success criterion | Status |
| --- | --- |
| SC-001 (leadership usability, four-question method) | **Pending**: needs participants, one approved complete synthetic snapshot with its answer key. Questions are approved; test target is not a production target. |
| SC-002 (1920 x 1080 layout, no scroll or clipping) | Automated pass in Chromium (equal section boxes, no overflow, exact title/footer). Other browsers pending OQ-10. |
| SC-003 (reconciliation to approved sources) | Automated for synthetic data; **blocked** for production data. |
| SC-004 (Enter and double-click, scope retained, Level only in detail) | Automated pass (`drilldown.spec.ts`). |
| SC-005 (every KPI documented) | Metric register with owner, approval, source, calculation, dates is generated per snapshot; production owners and approvals **pending** (names to be assigned). |
| SC-006 (all quality rules exercised) | Automated pass: every rule id has an invalid fixture and produces an auditable exception; blocking and unassigned cases block publication and preserve records. |
| SC-007 (original records after a second load and correction) | Automated pass for all five domains. |
| SC-008 (pending, empty, warning and error states) | Automated pass for each state in its scenario; no unavailable dataset or unresolved classification is shown as zero. |
| SC-009 (secondary users navigate to detail and back) | Automated navigation pass; **user study pending**. |

## Manual evidence still required (pending)

Record result, date, reviewer and environment for each before sharing:

- [ ] Target browsers and OS versions confirmed (OQ-10); the app is only verified in Chromium 159 so far.
- [ ] OS-level network-denied run (Wi-Fi/Ethernet off, no proxy) opening the delivery HTML from disk in each target browser, loading the archive and exercising KPIs and history.
- [ ] Keyboard-only walkthrough of every journey in each target browser.
- [ ] Screen-reader walkthrough (selectors, section entry, tables as chart alternatives, status text) on the agreed screen reader and browser.
- [ ] 1920 x 1080 visual check against the approved scorecard reference (OQ-10).
- [ ] Realistic-volume check: import approved-size workbooks and archives; the unit tests only use synthetic fixtures of a few rows, and no data-volume or start-up target is assumed.
- [ ] Distribution review, privacy and legal retention decisions (OQ-02), and named owners for each source and metric.
