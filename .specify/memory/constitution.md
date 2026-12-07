<!--
Sync Impact Report (temporary; remove before commit)
- Version change: 2.0.0 → 3.0.0
- Modified: I. Executive Readability; PoC Scope & Constraints (shared audience).
- Added sections: none.
- Removed sections: none.
- Follow-up: update affected artifacts; confirm applicable privacy and
  retention obligations before distributing identifiable detail.
-->
# Executive KPI Dashboard Constitution

**Amendment status**: Constitution v3.0.0, including the v2.0.0 changes,
was approved by the project owner on 2026-12-03.

## Core Principles

### I. Executive Readability
KPIs MUST be easy for the shared audience to scan and interpret.
- Every KPI MUST have a clear label and a consistent unit and number format.
- The reporting period and the data as-of date MUST be visible on the page.
- Status MUST NOT be conveyed by color alone; a text label, symbol, or pattern
  MUST accompany any color cue.
- The executive page MUST prioritize KPIs; forecast measures and operational or
  historical details MAY be presented as specified for the feature.
- AI insights and automated recommendations remain out of scope.

Verification: a reviewer can find the period, as-of date, label, unit, and
status of every KPI without hovering or reading source; a grayscale view
still shows each KPI's status.

### II. Metric Integrity
Every displayed value MUST be traceable and correct.
- Each KPI MUST have a documented definition, data source, and calculation
  or source-of-record value.
- Displayed values MUST be checked against the approved source before sharing.
- Missing data MUST be labeled explicitly (e.g., "No data") and MUST NOT be
  silently shown or computed as zero.
- Historical records and snapshots MUST be retained without overwriting prior
  reported values, with source and reporting dates available for traceability.
- Forecasts MUST use documented inputs and calculations; unapproved thresholds
  or unavailable inputs MUST be identified rather than invented.

Verification: a KPI register exists with these fields for every KPI; a
recorded comparison shows displayed values match the source; a missing-data
case renders an explicit label.

### III. Offline Portability
The PoC MUST ship as one HTML dashboard file with embedded assets and MAY use
separate JSON files for data and historical snapshots.
- The dashboard MUST work from disk with networking disabled, without a server,
  installation, external dependencies, or network requests. Data needed to view
  a snapshot MUST be included in the HTML or supplied in the JSON files.
- Historical information MUST be saved in JSON files for now; no automatic
  expiration or fixed retention duration is imposed by this project decision.
  Applicable legal, privacy, and organizational requirements still apply.
- Testing MUST use the actual delivery file and its supplied data, not a
  development copy or server.

Verification: open the delivered dashboard from disk with networking disabled,
use its supplied JSON data, confirm available KPIs and historical detail render,
and verify that no network requests are attempted.

### IV. Safe Distribution
Recipients MUST be assumed able to read all content in the HTML and supplied
JSON files, including content that is not visible on screen.
- Only data needed for the dashboard and approved for the shared intended
  audience MAY be distributed, including identifiable operational detail.
- The application has no individual user accounts or role-based access control;
  distribution of files MUST be limited to the approved audience.
- Credentials, tokens, and secrets MUST NEVER be included in distributed files.

Verification: a reviewer inspects the dashboard and all supplied JSON files,
confirms each item is necessary and approved for every recipient, verifies the
distribution audience, and confirms the files contain no credentials.

### V. Simple Architecture with Room to Grow
Data, KPI definitions and calculations, and presentation MUST remain
logically separate, even though the dashboard ships as one HTML file.
- A backend, authentication, or hosting MUST NOT be introduced solely to
  prepare for future needs.
- Added complexity MUST be justified by a current PoC requirement.

Verification: the source shows distinct data, definition/calculation, and
presentation parts; the delivered dashboard requires no backend or accounts.

## PoC Scope & Constraints

- Audience: leadership, directors, and the operational leads identified in the
  FDE Activation Executive Dashboard specification: practice and location leads,
  PMO, staffing and Resource Management leads, Delivery Leads, project revenue
  POCs, and training owners. This is one shared audience with no individual user
  accounts or role-specific permissions. Detail is available only through
  distribution to that approved audience, not through application access controls.
- Output: an executive KPI dashboard with specified forecasting, operational
  drill-downs, and historical snapshots stored as JSON files.
- Specific KPIs, data sources, layouts, browser targets, and technology
  choices are NOT fixed here and MUST be decided in later Spec Kit steps
  (specification and plan), consistent with the principles above.
- A future hosted web app MAY relax Principle III's single-file constraint
  through an amendment; Principles I, II, and IV continue to apply.

## Release Gate

A snapshot MUST NOT be shared until all checks pass and are recorded:
1. **Offline operation**: the delivery file and supplied JSON data show available
  KPIs and historical detail from disk with networking disabled and make no
  network requests.
2. **KPI accuracy**: every displayed value is verified against its approved
   source; missing data is labeled explicitly.
3. **Distribution review**: the HTML and all supplied JSON data were reviewed
  for necessity, approval for the shared audience, and absence of credentials.
4. **Historical integrity**: a prior snapshot remains retrievable with its
  source and reporting dates after a subsequent load or correction.

## Governance

This constitution supersedes other project practices. Specs, plans, and tasks
MUST comply with it; reviews MUST verify compliance, and any deviation MUST be
justified in writing.

**Amendments**: proposed in writing with rationale and impact on existing
artifacts; MUST be approved by the project owner (the person accountable for
the dashboard) before taking effect, with affected specs/plans updated or
flagged.

**Versioning** (semantic): MAJOR for removing or redefining a principle or
governance rule incompatibly; MINOR for adding a principle/section or
materially expanding guidance; PATCH for clarifications and wording fixes.

**Compliance review**: the Release Gate is run before every shared snapshot.

**Version**: 3.0.0 | **Ratified**: 2026-12-03 | **Last Amended**: 2026-12-03
