# Feature Specification: ATC Americas - FDE Activation Executive Dashboard

**Feature Branch**: Not created; this workspace is not a Git repository.

**Created**: 2026-12-03

**Status**: Draft; constitution approval recorded, ready to proceed to planning

**Input**: Product brief for the ATC Americas - FDE Activation Executive Dashboard, supplied 2026-12-03.

The product gives Americas leadership a trusted weekly view of FDE and AI Native activation, revenue, talent supply and demand, and training. Practice and location leads, PMO, staffing and Resource Management, Delivery Leads, project revenue POCs, and training owners use progressively more detailed views to investigate and act.

**Governance status**: Constitution v3.0.0, including the earlier forecasting, operational detail, and historical snapshot changes and the expanded shared audience, was approved by the project owner on 2026-12-03. Applicable privacy, legal, organizational, and disposal obligations remain to be confirmed before distributing identifiable detail.

## Clarifications

### Session 2026-12-03

- Q: How should the constitution address forecasting and operational and historical scope? → A: Amend it to allow these capabilities, subject to project-owner approval.
- Q: Has the project owner approved the constitution amendments? → A: Yes; v3.0.0, including the earlier v2.0.0 changes and the expanded audience, was approved on 2026-12-03.
- Q: What audience, account model, and retention approach should apply? → A: Keep the same shared audience without individual accounts; retain history in JSON files with no fixed project retention duration.
- Q: Who should receive the dashboard and its JSON files, including employee details? → A: Leadership, directors, and the operational leads listed in the brief; everyone with access can see all information.
- Q: Which calendar does FY27 follow? → A: September 2026 through August 2027.
- Q: When source reports have different dates, what should the dashboard's single refresh date show? → A: The oldest reporting date among the sources used.
- Q: What should happen when a data-quality issue has no assigned severity? → A: Block publication; explain the issue in enough detail for the data owner to correct it and retry.
- Q: Can a partially allocated person count as Available as well as Staffed? → A: Initially undecided; the later supply and demand clarification resolves this as staffed, not available.
- Q: Are the four proposed SC-001 usability questions approved, and what production values are currently available? → A: The questions are approved. Population, staffing, demand, and training information is expected from initial uploads and will change over time; there is no revenue target as of 2026-12-03. Do not invent production values or assume an upload alone establishes approval or completeness.
- Q: How are data files and missing targets handled? → A: Users upload Excel files using prescribed fields on an upload screen. Missing targets and dependent values show N/A with an explanation, not zero; the later clarification specifies publication for a missing revenue target.
- Q: How are weekly snapshots and archives managed? → A: The uploading user manages the offline archive beside the HTML and selects it for sharing; the weekly cutoff is Friday at 5 PM Central Time. Corrections create a new snapshot. Stale sources show their reporting date and a warning, with publication decided by an owner; the later clarification specifies the stale-age threshold.
- Q: How do quarter and region selection work? → A: Confirm the FY27 quarter boundaries; default to the quarter of the latest published snapshot and All Regions. US, Canada, Mexico, and LATAM are the locations. Past quarters show their latest snapshot; future quarters show approved targets and demand where available and N/A for unavailable actuals.
- Q: How are training and hiring classifications supplied? → A: Excel provides Hired/Upskilled and the three training-stage values; training targets initially include people assigned training in the selected quarter and can be edited. The classification and stage values still require approval.
- Q: How are supply and demand calculated? → A: Partially allocated people count as staffed, not available; Excel defines open demand. The gap is available people minus open required people for each population. The 90-day window includes the snapshot date and day 90; the later clarification specifies its availability date.
- Q: What Excel files should be accepted? → A: Use a prescribed `.xlsx` template for each source; detailed fields, requiredness, values, and owner-approved mappings remain to be defined.
- Q: When is a source stale? → A: Use one month for every source, with the reporting date and a warning displayed; the owner decides whether it may be published. Interpret one month as a calendar month.
- Q: Which date determines becoming available within 90 days? → A: Use the explicit Availability Date provided in the staffing Excel, not an inferred assignment end date.
- Q: May a snapshot be published when its revenue target is missing? → A: Yes, with a warning and N/A for the target and dependent gap and outlook, provided all other publication requirements are satisfied.
- Q: How is regional demand and revenue supplied? → A: Require a region field in the applicable Excel records; permitted values and multi-region allocation still require owner approval.
- Q: What data may the user select to share in V1? → A: Only a complete verified archive, and only when every item is necessary and approved for the full audience; do not generate filtered recipient packages.
- Q: How are the agreed Excel inputs validated? → A: Check each applicable logical field and preserve conditional requirements, pending states, invalid records, and the existing publication rules.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Review activation at a glance (Priority: P1)

As a senior leader, I want one concise, filtered executive view so I can assess population, revenue, talent coverage, and training within 60 seconds.

**Why this priority**: This is the product's primary leadership decision journey.

**Independent Test**: Review the dashboard using an approved test snapshot, then change quarter and region and verify each section and visible context against its source.

**Acceptance Scenarios**:

1. **Given** a published snapshot, **When** a leader opens the executive view at 1920 x 1080, **Then** the exact title, FY27, two selectors, filter context, four equally sized sections, source footer, and a single refresh date appear without page-level scrolling or clipped content.
2. **Given** FY27 Q2 and All Regions are selected, **When** the view renders, **Then** it says `Viewing: FY27 Q2 · All Regions` and every section reflects that scope.
3. **Given** an unavailable source or unresolved definition, **When** the relevant section renders, **Then** the specified pending state replaces affected values, rather than a fabricated value or unknown zero.
4. **Given** approved and complete inputs, **When** a leader reviews each section, **Then** the required population, dollar, people, and training measures and their status indicators are visible as specified below.
5. **Given** missing or ambiguous demand or applicable revenue region attribution, **When** a regional measure is evaluated, **Then** the affected result is pending rather than an inferred or partial total; All Regions is shown only when independently complete and approved.

### User Story 2 - Investigate the people and operations behind a result (Priority: P1)

As a practice, location, staffing, delivery, revenue, or training lead, I want to drill from a section to its operational or people detail while retaining context so I can investigate the result.

**Why this priority**: A summary without traceable follow-up cannot support weekly management.

**Independent Test**: From each section, open detail with both supported interaction methods, filter by level, inspect a record, and return while checking quarter and region throughout.

**Acceptance Scenarios**:

1. **Given** a focused executive section, **When** the user presses Enter or double-clicks it, **Then** its section detail opens and retains quarter and region.
2. **Given** section detail, **When** a user filters by level or selects a training location or stage, **Then** matching operational or people records are accessible without resetting the global scope.
3. **Given** a people or operational detail view, **When** the user navigates back, **Then** quarter and region are preserved at every level.
4. **Given** a person with a partial active project allocation, **When** staffed people are counted, **Then** that person counts once as Staffed on Projects, even with multiple active assignments.

### User Story 3 - Publish a trustworthy weekly snapshot (Priority: P1)

As a data owner or PMO reviewer, I want sources, calculations, refreshes, and quality exceptions to be recorded so that leadership can distinguish trusted results from incomplete or blocked data.

**Why this priority**: Incorrect or untraceable measures would undermine management decisions.

**Independent Test**: Load a test snapshot containing one warning and one blocking defect, inspect the exception record and publication result, then correct the defects and verify source-to-KPI traceability.

**Acceptance Scenarios**:

1. **Given** a defect in a loaded dataset, **When** quality checks run, **Then** the original record remains available and an auditable exception identifies the record, rule, severity, and resolution state.
2. **Given** a blocking issue, **When** publication is attempted, **Then** the affected snapshot is not published and `Publication blocked` is visible; a warning alone is labeled `Data quality warning`.
3. **Given** a failed refresh and an existing published snapshot, **When** the dashboard is viewed, **Then** it shows `Refresh failed - prior successful snapshot shown` and the oldest reporting date among sources used in the prior snapshot.
4. **Given** a visible KPI, **When** its provenance is inspected in detail, **Then** the definition, accountable owner, source, calculation, source date, and refresh date are available.
5. **Given** an issue without an assigned severity, **When** publication is attempted, **Then** publication is blocked and the data owner can inspect the affected source and record, failed rule, reason, and correction guidance; after correcting the source the owner can retry validation and publication.
6. **Given** a missing revenue target and no other unmet publication requirements, **When** publication is attempted, **Then** the snapshot may be published with a data quality warning, the target and dependent gap and outlook show N/A with a reason, and independently eligible values may be shown.
7. **Given** a missing or invalid applicable Excel input, **When** validation runs, **Then** the issue is actionable or the affected result is pending as specified, the parsed record is retained, and any unassigned-severity exception blocks publication.
8. **Given** a complete verified archive, **When** the custodian selects it for sharing, **Then** its identity and the full-audience review requirement are shown; no filtered package is generated or automatically sent. An unverified selection is not presented as verified.

### User Story 4 - Compare retained historical snapshots (Priority: P2)

As a program lead, I want prior snapshots retained so I can inspect changes over time without losing what was previously reported.

**Why this priority**: Historical traceability supports credible weekly management and later trend comparisons.

**Independent Test**: Load two reporting snapshots with a corrected record, retrieve both as originally reported, and verify their provenance and dates remain distinct.

**Acceptance Scenarios**:

1. **Given** a subsequent source load, **When** historical data is reviewed, **Then** prior HR, staffing, demand, training, and revenue records are retained and identifiable by snapshot.
2. **Given** two eligible population snapshots, **When** the growth detail's historical trend is opened, **Then** each point is associated with its reporting snapshot and scope; unavailable periods are not represented as zero.

### Edge Cases

- An empty, valid scope displays `No data for selected scope`; a disconnected source and unresolved definition use their respective pending states instead. A verified numerical zero is shown only when completeness and the definition establish a true zero.
- If a refresh fails before any successful snapshot exists, show the failure and unavailable data; do not claim a prior snapshot is shown. If a prior snapshot exists, retain its date and flag it as prior, not current.
- If source reporting dates differ, the single footer date is the oldest reporting date among sources used in the displayed snapshot; retain and expose each source's date in detail. A disconnected source remains visibly pending and is not represented as current by the footer date.
- If a used source has no reporting date, or no source is used, the oldest date is unknown: show `Data Refresh As Of: Definition pending` instead of inventing a date. A failed refresh with a prior snapshot retains the date calculated for that prior snapshot.
- Do not calculate a gap, percentage, forecast, outlook, or stage breakdown from missing inputs or unapproved business definitions. Distinguish unknown from zero and label affected measures appropriately.
- A zero population denominator has no percentage; show `No data for selected scope` where there are no records, otherwise `Definition pending` until a denominator treatment is approved.
- A partially allocated person with an active allocation counts once as staffed and not as available; multiple active assignments must not duplicate a person. Conflicting statuses are flagged and require a decision under OQ-08.
- Duplicate people, assignments, opportunities, training records, or monthly actuals are recorded as exceptions; no silent deduplication or invented reconciliation is allowed.
- Negative revenue gaps and negative talent gaps remain signed; a target marker outside a bar's displayed range remains visible or is explicitly indicated. Threshold equality and zero-demand treatment await approval.
- Training location or stage filters that return no matching people show the scope-empty state. Unmapped stages and classifications remain exceptions, not invented categories.
- A selected quarter may precede, include, or follow the refresh cutoff; apply the past and future quarter rules in FR-002. Snapshot-to-quarter eligibility and revenue period treatment remain open; do not implicitly carry values forward.
- When refresh failure, warnings, and blocking conditions coexist, show each applicable state, do not publish blocked data, and show a prior successful snapshot only if one exists.
- A missing target displays `N/A - Target not provided`; its dependent gap, outlook, or other target-dependent measure displays N/A with a reason, never zero. A missing revenue target is a warning that may publish when all other publication requirements are satisfied; other target and warning policies remain subject to OQ-09.
- A source is stale when its reporting date is earlier than the snapshot date minus one calendar month. For a day absent from the previous month, use its last day; a date exactly on the boundary is not stale. Show the source date and warning; an accountable owner decides whether it may be published. An unknown reporting date stays unknown. A late correction creates a new snapshot while preserving the original; its publication timing remains open.
- For becoming available within 90 days, use the staffing Excel's explicit Availability Date; do not infer it from assignment end. Missing dates do not establish that a person falls outside the window; suppress affected counts until completeness is established.
- Demand and applicable revenue records require a source-provided region. Missing, invalid, unmapped, or ambiguous regions leave affected regional measures and dependent gaps pending; do not infer a region or treat incomplete totals as zero. All Regions may be shown only when its own approved definition and completeness are established without omissions or duplication. Regional allocation for multi-region records remains subject to OQ-05 and OQ-08. Any resulting unassigned-severity exception still blocks publication under FR-025.

## Requirements *(mandatory)*

### Functional Requirements

**Executive presentation and interaction**

- **FR-001**: Show exactly `ATC Americas - FDE Activation Executive Dashboard` and `FY27`. At 1920 x 1080, show a balanced single-page 2 x 2 grid with no page-level scrolling, clipping, or unnecessary whitespace. The four white section containers have equal dimensions, consistent spacing and typography, and consistent KPI-card sizes on a light neutral background with dark navy headings.
- **FR-002**: Offer only the global Quarter choices FY27 Q1, FY27 Q2, FY27 Q3, FY27 Q4 and Region choices All Regions, US, Canada, Mexico, LATAM at Level 1. FY27 runs from September 1, 2026 through August 31, 2027, with the confirmed quarter boundaries in Assumptions. Default to the quarter of the latest published snapshot and All Regions; when none exists, the quarter default remains to be decided. A past quarter shows its latest published snapshot for that quarter. For future quarters, show approved targets and demand where available, and N/A for unavailable actuals. Apply both selectors to all sections and show `Viewing: [quarter] · [region]`. Do not show Level at Level 1; offer Level in section and people/operational detail.
- **FR-003**: Selectors have visible labels, defined borders, dropdown chevrons, consistent sizes and alignment, accessible names, and visible hover and keyboard-focus states.
- **FR-004**: Show a header legend identifying FDE as dark blue and AI Native as teal. Use these hues solely for the respective populations, including lighter variants for upskilled composition; use green, amber, and red solely for favorable/on-track, watch/tight/in-progress/meet, and unfavorable/shortage/not-started/miss statuses respectively. Every status includes an icon, a label, and its associated value or count; color is never the only cue.
- **FR-005**: Show exactly `Data sources: Weekly HR Report · FY27 Digital Core Staffing & Demand Tracker · FDE Training Tracker · Revenue / Target Report` at bottom-left and `Data Refresh As Of: [MM/DD/YYYY]` once only at bottom-right. The displayed date is the oldest source reporting date among sources used in the displayed snapshot; if that date is unknown, show `Data Refresh As Of: Definition pending`. Preserve each source's reporting date in detail. Do not display `Weekly Leadership Pulse`, `Illustrative Dashboard View`, `Sample Scenario`, or `Demo Only`.
- **FR-006**: Each section displays a visible Detail indicator and hover and focus states; double-click or Enter while focused opens its section detail. Support Executive Dashboard → Section Detail → People / Operational Detail and back navigation while preserving Quarter and Region. Individual employee records, project and opportunity details, and allocation percentages appear only in detail views.

**FDE Growth**

- **FR-007**: Label the section `01 · FDE Growth`. Show three aligned components: Total Population with total, FDE and AI Native percentages and a stacked population composition bar; FDE with total, Hired and Upskilled counts and a composition bar; and AI Native with the equivalent counts and bar. Use solid dark blue for FDE Hired, lighter blue for FDE Upskilled, solid teal for AI Native Hired, and lighter teal for AI Native Upskilled. Do not add separate standalone population headline cards or show the technical EID definition on Level 1.
- **FR-008**: Show US, Canada, Mexico, and LATAM location rows, each with total, FDE, and AI Native people and an FDE/AI Native stacked bar, scoped by the selected filters. Growth detail supports population by level, location, region, classification and hiring path, historical population trends, and employee details. People detail includes name, EID, region, location, level, FDE/AI Native, Hired/Upskilled, HR status, and snapshot date.
- **FR-009**: Require the HR Excel input to provide Hired/Upskilled classification; use only approved values or mapping. When approval or mapping is unavailable, show `Classification mapping pending` for affected breakdowns and do not infer classifications.

**Revenue**

- **FR-010**: Label the section `02 · Revenue`. Show dollar-valued Quarter-to-Date Revenue, Quarter-End Forecast, Quarter Revenue Target, and signed Forecast Gap to Target. Show a target bar with solid QTD Actual, patterned or extended forecast, and a vertical target marker.
- **FR-011**: Show one overall outlook, `Exceed Target`, `Meet Target`, or `Miss Target`, with respectively green/upward, amber/neutral, or red/downward icon and the relevant value. Thresholds must be configurable and approved by leadership or Finance before an outlook is shown; show `Definition pending` until then, with no threshold explanation on Level 1.
- **FR-012**: For each source-provided industry, show its name, dollar QTD Actual, Quarter-End Forecast and Quarter Target, solid actual fill, patterned forecast extension, vertical target marker, and Exceed/Meet/Miss status using the approved thresholds. Do not use actual-only industry bars or invent industry names or production values. Show `Source to be confirmed` if the revenue or industry source is unavailable.
- **FR-013**: Revenue detail supports actual, plan, forecast, target, confirmed forecast, weighted pipeline, industry, region, project, assignment, Delivery Lead, Revenue POC, and missing monthly submissions. Operational detail includes reporting month, EID, employee, project, assignment, industry, Delivery Lead, Revenue POC, planned revenue, actual revenue, confirmed forecast, weighted pipeline, submission date, and submission status. Do not show `Currently staffed in an FDE Role?` in Level 1.

**Supply & Demand**

- **FR-014**: Label the section `03 · Supply & Demand` and divide it into aligned Supply, Demand, and Gap areas. All primary Level 1 counts are people, not fractional FTE or allocation percentages; do not show backend assumptions.
- **FR-015**: Supply shows `Staffed on Projects` and `Available`, each with total, FDE, and AI Native people. Do not use `Available Now` or `Available Now / Bench`. Count each person with an active project allocation as staffed, including a partial allocation.
- **FR-016**: Demand shows Total Open Demand, FDE, AI Native, and Becoming Available Within 90 Days; the latter shows total, FDE, and AI Native people. Use exactly `FDE` and `AI Native` as demand labels, not `FDE Open` or `AI Native Open`.
- **FR-017**: Gap shows separate FDE Gap and AI Native Gap. After business approval, show Covered with green/check, Tight with amber/watch, or Shortage with red/warning, alongside the signed gap. Until definitions and thresholds are approved, display `Definition pending` for affected indicators.
- **FR-018**: Supply and demand detail supports employee, EID, level, region, client, project, assignment, allocation, available FTE, assignment end date, bench days, opportunity, required population type, required level, required people, required FTE, expected start date, opportunity stage, matching status, and opportunities without suitable candidates.

**Training & Enablement**

- **FR-019**: Label the section `04 · Training & Enablement`. Show `Total [Selected Quarter] Training Target`, e.g., `Total Q2 Training Target`, with total, FDE-targeted, and AI Native-targeted people.
- **FR-020**: For US, Canada, Mexico, and LATAM show total, FDE, and AI Native people and counts of `Not Started`, `In Progress`, and `Near Completion / On Track`, with a stacked bar colored red, amber, and green respectively, plus non-color status cues. Display exactly: `Bars show the number of people at each stage in the training and certification process, not the percentage of the quarterly target.` Show no unexplained progress percentage.
- **FR-021**: Allow selection of a training location or stage to access the people behind it. Training detail supports stage by location, FDE/AI Native, and level, missing commitment dates, and Location Lead validation status. People detail includes name, EID, location, region, level, FDE/AI Native, Hired/Upskilled, mandatory trainings completed, remaining trainings, process stage, commitment date, action owner, and follow-up status.
- **FR-022**: Require the training Excel input to provide the training stage for each target person. Initially include people assigned training in the selected quarter in its training target, and allow the user to edit target membership; preserve the prior values and provenance and revalidate the change before publication. Use only approved definitions for training stages, Hired/Upskilled treatment, and commitment-date requirements. Until approval, show `Definition pending` for affected measures, or `Classification mapping pending` for the unavailable hiring-path mapping; do not infer stages.

**Data governance and history**

- **FR-023**: Maintain a metric register accessible from detail for every visible KPI, including its business definition, accountable named owner or explicitly pending ownership, authoritative source, calculation or source value, reporting date, refresh date, scope, and applicable definition or threshold approval. Do not publish a value whose owner, source, calculation, or required approval is missing.
- **FR-024**: Retain every loaded HR, staffing, demand, training, and revenue record and each prior snapshot in JSON files without overwriting history. Do not automatically expire records under a fixed project retention duration; applicable legal, privacy, and organizational requirements still apply. Record source system, source file or list, source reporting date, load timestamp, snapshot date, effective date, expiration date where applicable, and current-record flag. Corrections must preserve the previously reported record and its provenance.
- **FR-025**: Validate the quality rules in the Data Quality Rules section before publication. Log every issue in a Data Quality Exception with source and snapshot, affected record identifier where available, failed rule, reason, correction guidance, assigned severity or unassigned status, detection time, status, accountable owner, and resolution or disposition. Make the details accessible to the data owner so the issue can be corrected; allow the owner to retry validation and publication after correction. Preserve invalid records. Support warning and publication-blocking severities; block publication of any snapshot with an unresolved blocking exception or an issue whose severity is unassigned. On retry, publish only if no blocking or unassigned-severity issues remain and other publication requirements are satisfied.
- **FR-026**: Show `Source to be confirmed` for disconnected sources, `Definition pending` for unresolved definitions, `No data for selected scope` for an established empty scope, `Refresh failed - prior successful snapshot shown` on failure only when such a snapshot is displayed, `Data quality warning` for warnings, and `Publication blocked` for blocking issues. Do not silently substitute zero for unknown values.
- **FR-027**: Provide historical population trends in growth detail and retain comparable historical data for eventual week-over-week, month-over-month, and quarter-over-quarter comparisons of population, supply and demand, training, and revenue. Except for growth detail, trend comparisons are future capability, not a Phase 1 view commitment.
- **FR-028**: Use one shared audience of leadership, directors, and the practice leads, location leads, PMO, staffing and Resource Management leads, Delivery Leads, project revenue POCs, and training owners identified in the brief. There are no individual accounts or role-based access controls; everyone with access can see all information. Restrict distribution of the dashboard and JSON files to the approved audience; include only data necessary and approved for every recipient. Recipients can read all distributed content, including hidden details. Do not place credentials or secrets in distributed files.
- **FR-029**: Provide an offline upload screen where the user explicitly selects `.xlsx` source files using a prescribed template for each source and can select an existing JSON history archive; permit a first import when no archive exists. Validate uploads, retain source provenance and parsed records, and show actionable import failures. The same user manages the archive stored beside the HTML, initiates export, reimports the saved JSON to verify it, and selects the complete verified archive to share; file placement does not imply automatic loading or durable saving. V1 does not create filtered recipient packages: share the complete archive only when every item is necessary and approved for the full audience under FR-028; otherwise do not share it. The custodian is responsible for that approval and distribution decision, including all historical, invalid, hidden, and metadata content and the HTML. The agreed logical input fields and conditional requirements are listed under Data Dependencies; exact workbook layout, permitted values, and owner-approved mappings remain to be specified.

	After a successful candidate-to-saved-file comparison, provide the custodian a separate verification record to retain. On reopening, restore verified status only when the selected archive matches that record as specified in the offline data contract. Without matching evidence, a parseable archive may be inspected read-only as unverified, but cannot replace a verified publication or be selected as verified for sharing. No archive or verification record is required for a first import.

	Before every shared snapshot, complete and record all four constitution Release Gate checks against the delivery HTML and supplied JSON; do not share when a check is missing, failed, or unresolved. This manual sharing obligation does not prevent development or synthetic testing.

### Business Rules and KPI Register

All measures apply the selected quarter and region and the applicable published reporting snapshot; quarter/date interpretation is subject to OQ-03 and OQ-04. Counts of people use distinct EIDs unless specifically counting demand positions. A source may yield an actual zero only after scope completeness is established. The owner roles below are proposed, not confirmed; FR-023 governs publication.

| Measure or component | Business definition and calculation | Expected authoritative source | Proposed accountable owner |
| --- | --- | --- | --- |
| Total Population | Count distinct EIDs in the approved FDE or AI Native program population at the selected snapshot; count each person once. | Weekly HR Report | HR program owner |
| FDE and AI Native population, including location/region/level | Count distinct approved people in each classification and breakdown; location totals are their sum when classifications are complete and exclusive. | Weekly HR Report | HR program owner |
| FDE and AI Native share | Each classification count divided by Total Population, expressed as a percentage; undefined when the denominator is zero. | Weekly HR Report | HR program owner |
| FDE/AI Native Hired and Upskilled | Distinct approved people in each population and approved hiring-path classification; composition counts must reconcile to their population when mapping is complete. | Weekly HR Report | HR program owner |
| Quarter-to-Date Revenue / QTD Actual | Recognized revenue from the start of the selected quarter through the refresh cutoff, within selected scope. | Revenue / Target Report | Finance revenue owner |
| Remaining Confirmed Revenue | Approved confirmed revenue attributable to the remainder of the selected quarter, excluding amounts already in QTD Actual. | Revenue / Target Report | Finance revenue owner |
| Remaining Probability-Weighted Pipeline Revenue | Sum of remaining eligible pipeline revenue multiplied by its approved probability, excluding QTD Actual and confirmed amounts. | Revenue / Target Report | Finance revenue owner |
| Quarter-End Forecast | QTD Actual + Remaining Confirmed Revenue + Remaining Probability-Weighted Pipeline Revenue, with no overlapping revenue. | Revenue / Target Report | Finance revenue owner |
| Quarter Revenue Target | Approved dollar target for the selected quarter and scope. | Revenue / Target Report | Finance target owner |
| Forecast Gap to Target | Quarter-End Forecast minus Quarter Revenue Target, in dollars. | Revenue / Target Report | Finance revenue owner |
| Revenue outlook, including industry | Exceed, Meet, or Miss according to configurable, approved forecast-versus-target tolerances; industry values follow the same definitions within each industry. | Revenue / Target Report | Finance / leadership |
| Revenue plan and monthly submissions | Approved planned revenue and monthly reported values/status for the relevant scope and period; expected submissions and cutoff require OQ-05. | Revenue / Target Report | Project revenue POC / Finance |
| Staffed on Projects | Distinct people with an active project allocation on the snapshot date, including partial allocations, by population. | FY27 Digital Core Staffing & Demand Tracker joined to Weekly HR Report | Staffing / Resource Management |
| Available | Distinct people approved as available at the snapshot date, by population; partially allocated people are not available. Treatment of conflicting states requires OQ-08. | FY27 Digital Core Staffing & Demand Tracker joined to Weekly HR Report | Staffing / Resource Management |
| Total Open Demand, FDE, AI Native | Sum of required people for eligible open opportunities by required population, not a distinct-person count; eligible stages and deduplication require OQ-08. | FY27 Digital Core Staffing & Demand Tracker | Staffing / Resource Management |
| Becoming Available Within 90 Days | Distinct currently staffed people whose explicit staffing Excel Availability Date falls from the snapshot date through day 90, inclusive, broken down by population; missing dates do not establish exclusion. | FY27 Digital Core Staffing & Demand Tracker joined to Weekly HR Report | Staffing / Resource Management |
| FDE Gap / AI Native Gap | Available people of that population minus its open required people; negative means shortage. Covered/Tight/Shortage boundaries require business approval. | FY27 Digital Core Staffing & Demand Tracker joined to Weekly HR Report | Staffing / Resource Management |
| Total selected-quarter training target and population split | Distinct people assigned training in the selected quarter, initially, with editable target membership and FDE/AI Native splits; changes require validation and approval before publication. | FDE Training Tracker joined to Weekly HR Report | Training owner |
| Training people and stage counts by location/population/level | Distinct target people in each approved stage and breakdown for the snapshot; stages must be mutually exclusive and reconcile when complete. Definitions and treatment of unmatched records require OQ-07. | FDE Training Tracker joined to Weekly HR Report | Training owner / Location Leads |

### Data Dependencies

- **Weekly HR Report**: EID, employee, FDE/AI Native, Hired/Upskilled, level, location, region and HR-confirmed status; authoritative for growth and people classification.
- **FY27 Digital Core Staffing & Demand Tracker**: active assignments, staffing and availability statuses, assignment dates, client, project, becoming-available people, and demand pipeline; authoritative for supply, demand, and gaps.
- **FDE Training Tracker**: target population and quarter, FDE/AI Native target, location, completion, process stage, commitment dates, action owner and follow-up; authoritative for training and certification.
- **Revenue / Target Report**: QTD actual, confirmed and weighted remaining forecast, target, industry, project, Delivery Lead, Revenue POC, plan and submission details; source and coverage require Finance confirmation. No industry names or revenue amounts are supplied in this brief.
- Each source requires an approved named owner, reporting date, definition mapping, completeness and publication decision. The footer lists expected sources even when a source is pending. Source-level freshness, exceptions and provenance are available in detail.

**Agreed Excel inputs**: The following logical fields are required for their applicable records and uses. They describe the data needed, not final column names or workbook layout. Staffing and demand are separate record groups in the same tracker workbook.

| Source or record group | Required logical inputs |
| --- | --- |
| Weekly HR Report | EID, employee name, FDE/AI Native classification, Hired/Upskilled classification, level, location, region, HR status. |
| Staffing records | EID and staffing/availability status; assignment start date, assignment end date, allocation, client, and project for staffed assignments; explicit Availability Date for the 90-day availability count. |
| Demand records | Opportunity ID, region, required FDE/AI Native population, required people, required level, expected start date, stage, probability. |
| FDE Training Tracker | EID, target quarter, training stage, required training, completed training, commitment date, action owner, follow-up status. Commitment-date applicability and validation remain subject to OQ-07. |
| Revenue / Target Report | Reporting period, region, EID, project, industry, Delivery Lead, Revenue POC, actual, confirmed forecast, weighted pipeline, plan, submission status, as applicable to the submission or measure. Region is required for applicable submission and target records used in regional reporting. Revenue target is optional when unavailable; its absence follows the missing-target warning and N/A rules. |

Each workbook is required to provide a source reporting date. When it is missing, preserve the unknown date and show the pending footer state rather than inventing a date. Missing required or conditionally required data must be identified with actionable exceptions or pending results; preserve parseable invalid records rather than automatically discarding the entire workbook. Missing Availability Dates do not establish exclusion from the 90-day count. Do not treat blank revenue values as zero or require an inapplicable revenue component on every record. Exception severity and publication scope remain subject to OQ-09 unless already specified.

Validate the presence and applicable permitted values of every logical field in the table for each relevant record and use. Distinguish missing, invalid, explicitly empty, zero, and not applicable; do not treat an unknown applicability decision as proof that a field is valid or inapplicable. Apply assignment fields only to staffed assignments and revenue components only to their applicable submissions or measures. Commitment-date applicability remains subject to OQ-07, without removing the existing missing-date quality rule. When a required field is missing or invalid, provide an actionable exception or pending result as specified; any exception with unassigned severity blocks publication under FR-025. A missing source reporting date remains unknown with the pending footer, and a missing revenue target retains its specified warning treatment.

### Data Quality Rules

Each check produces an exception when violated; missing revenue targets are assigned warning severity and may publish under the conditions above. Other assigned severities and publication scope require OQ-09. An issue without an assigned severity blocks publication until it is assigned and resolved or otherwise dispositioned under the approved policy. No unapproved data is asserted to be trustworthy.

| Domain | Required validations |
| --- | --- |
| People | Missing EID; duplicate EID within the same snapshot; missing location; invalid location-to-region mapping; invalid FDE/AI Native classification; missing Hired/Upskilled classification. |
| Staffing | Duplicate active assignment; assignment ending before it starts; missing client or project; conflicting staffed and available statuses; invalid availability date; invalid allocation. |
| Demand | Missing opportunity ID; missing, invalid, unmapped, or ambiguous region; missing FDE/AI Native designation; missing required people; missing expected start date; missing stage or probability; duplicate opportunity. |
| Training | Person not matched to HR; HR person missing from expected training population; duplicate person-training record; unexpected training status; missing commitment date; invalid target quarter. |
| Revenue | Missing EID, project, industry, Delivery Lead or Revenue POC where applicable; missing, invalid, unmapped, or ambiguous region on applicable records; duplicate monthly actual; missing quarter target; missing revenue period; forecast not identified as Confirmed or Weighted. |

### Accessibility Requirements

- All selectors, detail entry points, back controls, and training location/stage selections are operable by keyboard, with visible focus and meaningful accessible names.
- Section entry works by Enter when focused; double-click is an additional pointer interaction, not the sole means of access. Statuses and chart data have equivalent text or accessible representations and never depend on color alone.
- Text, controls, chart labels, and focus indicators remain readable and unobscured at the required 1920 x 1080 viewport; users can identify active scope and pending/error states without relying on hover.

### Key Entities *(include if feature involves data)*

- **Person and population classification**: EID, identity, region, location, level, HR status, approved FDE/AI Native and hiring-path classifications, effective and snapshot dates.
- **Assignment and availability**: Person, client, project, assignment dates, allocation, staffing status, available FTE, availability date, and bench days.
- **Demand opportunity**: Opportunity ID, region, required population and level, people and FTE, expected start, stage, probability, matching status, and candidate availability.
- **Training target and progress**: Person, target quarter, required and completed training, stage, commitment, location validation, action owner and follow-up.
- **Revenue submission and target**: Period, region where applicable, person, project, assignment, industry, responsible leads, plan, actual, confirmed forecast, weighted pipeline, target, submission date and status.
- **Snapshot and source provenance**: Source identity and reporting date, load time, snapshot and effective dates, expiration where applicable, current-record flag and publication state.
- **Metric definition and quality exception**: Accountable owner, source, formula and approval; exception identifies the violated rule, record, severity, status, times and disposition.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a representative leadership usability test, at least 90% of participants correctly answer all four product questions from an approved complete snapshot within 60 seconds, without opening detail.
- **SC-002**: At 1920 x 1080, all four equal-sized sections, exact title, FY27, two global selectors, filter context, full footer and one refresh date are visible with no page-level scroll, clipping, or overlap.
- **SC-003**: For every quarter/region test combination, 100% of displayed KPI values and breakdowns reconcile to approved source records and the register, including signed gaps and approved statuses; no missing or unapproved value appears as a fabricated number.
- **SC-004**: All four sections open by double-click and keyboard Enter; 100% of tested forward and back paths retain Quarter and Region, and Level is available only in detailed views.
- **SC-005**: Every visible KPI has a documented definition, calculation or source value, source, accountable approved owner, source date and refresh date; every displayed status has a label, icon and associated value or count.
- **SC-006**: All listed quality rules are exercised by at least one invalid fixture; each produces an auditable exception, and 100% of unresolved blocking fixtures prevent publication while preserving source records.
- **SC-007**: After a second load and a correction in each source domain, 100% of the original records and required provenance remain retrievable as originally reported.
- **SC-008**: Each specified pending, empty, warning and error state is verified in its applicable scenario; no unavailable dataset, unknown denominator, or unresolved classification is displayed as zero.
- **SC-009**: At least 90% of representative secondary users can navigate from an executive result to the corresponding operational or people detail and back with their selected scope intact on their first attempt.

**SC-001 test method**: Use one complete synthetic snapshot approved for this
test, a preset quarter, All Regions, and a recorded answer key. Present the
four questions together. Start timing when the questions are presented and stop
after the final answer; participants must not open detail. Record participant
selection and results, including the proportion answering all four correctly
within 60 seconds. The test snapshot may contain a synthetic revenue target
solely for the test; it is not a production target or business approval.

1. What are the total population and its FDE/AI Native split?
2. What are the quarter-end revenue forecast and signed gap to target?
3. How many people are staffed and available, and what is total open demand?
4. How many US training participants are in each of the three stages?

## Assumptions

- Approved constitution v3.0.0 permits the specified forecasting, operational detail, historical snapshots, and shared audience, subject to its offline and safe-distribution requirements.
- Source names in the footer are expected sources, not evidence that they exist, are connected, or are approved. Owner roles are proposed and must be assigned to named people before publication.
- Production population, staffing, demand, and training values are expected from initial uploads and may change with later uploads; availability, completeness, quality, and approval must be established before affected values are published. No production revenue target is currently available.
- FY27 runs September 1, 2026 through August 31, 2027. The confirmed quarters are Q1 September 1 through November 30, 2026; Q2 December 1, 2026 through February 28, 2027; Q3 March 1 through May 31, 2027; and Q4 June 1 through August 31, 2027.
- Historical selection, currency and aggregation rules are not assumed. Test fixtures can be synthetic and clearly designated as test data; no production values are invented.
- Scope filtering applies to all measures, including location rows and zero/empty treatments. A scope with verified empty data differs from an unavailable or incomplete source.
- Existing approved scorecard style is the visual reference where compatible with the explicit requirements; the reference and responsive behavior outside the specified desktop viewport need confirmation.
- Historical records are retained in JSON without overwriting or a fixed project expiration; applicable legal, privacy, and organizational requirements still apply. File distribution is limited to the approved shared audience, not controlled by individual application accounts.

## Out of Scope

- Selection of a frontend framework, database, hosting platform, integration architecture, or technical implementation plan.
- A standalone Forecast View in Phase 1, automated recommendations, or fabricated production records.
- `Currently staffed in an FDE Role?` and actual-work validation in Phase 1; it is not shown on Level 1.
- Supply, demand, training, or revenue comparison views beyond the specified Phase 1 growth historical trend; their underlying data must still be retained.

## Phase 2 Backlog

1. A separate Forecast View covering FDE/AI Native growth, Hired/Upskilled pipeline, training and certification pipeline, future available supply, future demand, and revenue forecast. This does not defer the Phase 1 revenue forecast KPI.
2. Actual FDE Work Validation using `Currently staffed in an FDE Role?` in Section Detail or People / Operational Detail, allowing users to determine whether assigned people perform actual FDE work; never on Level 1.
3. Week-over-week, month-over-month and quarter-over-quarter trend comparisons for FDE/AI Native population, supply and demand, training progress, and revenue performance.

## Open Questions and Decision Register

Target dates for open decisions are **TBD**. An open question blocks publication of affected outputs unless a pending state is explicitly specified. A planning-blocking decision prevents a compliant implementation plan, not the existence of this draft. OQ-01 is retained below as a resolved decision.

| ID | Decision required | Proposed owner | Business impact | Blocks planning? | Target decision date |
| --- | --- | --- | --- | --- | --- |
| OQ-01 | Resolved: constitution v3.0.0 includes the selected operational leads, and the project owner approved it, including the v2.0.0 amendments, on 2026-12-03. | Project owner / constitution approver | Governance blocker resolved; safe-distribution obligations remain. | No | 2026-12-03 (resolved) |
| OQ-02 | The shared audience includes leadership, directors and the operational leads listed in the brief; everyone with access sees all information. No individual accounts, JSON history and no fixed project retention duration are decided. Confirm applicable privacy, legal, organizational and disposal obligations before distributing identifiable detail. | Data privacy owner / project owner | All recipients can read distributed EIDs, revenue and staffing details; unapproved distribution risks exposure. | No; blocks affected distribution until approved | TBD |
| OQ-03 | The quarter boundaries, published-snapshot default, All Regions default, latest past-quarter snapshot, future-quarter pending behavior, and four locations US, Canada, Mexico, LATAM are decided. Define the initial quarter when no snapshot exists, snapshot-to-quarter eligibility and tie-breaking, and any finer location-to-region mapping required by source records. | PMO / Finance / HR | Remaining scope cases cannot be fully reconciled or acceptance-tested without these decisions. | No; blocks affected reporting | TBD |
| OQ-04 | The weekly cutoff is Friday at 5 PM Central Time; the footer shows the oldest reporting date among sources used. A source more than one calendar month old is stale and shows its date and a warning; an owner decides publication. Corrections create new snapshots. Define owner authority, late-correction publication timing and failed first refresh details. | PMO / data governance | Incorrect freshness or mismatched snapshots can mislead leaders. | No; blocks trustworthy publication | TBD |
| OQ-05 | No revenue target is available as of 2026-12-03. Confirm revenue and industry source, ownership, currency and conversion, permitted source-provided region values and multi-region allocation, period/industry allocation, approved targets and plan, actual and forecast overlap rules, pipeline probabilities and expected monthly submissions. | Finance / revenue data owner | Revenue values and industry comparisons cannot be validated or published without authoritative inputs; target-dependent values remain pending. | No; affected metrics remain pending | TBD |
| OQ-06 | Approve configurable Exceed/Meet/Miss tolerances, equality boundaries, negative or zero target treatment and whether industry thresholds differ. | Finance / leadership | Revenue outlook has no approved classification until tolerance is known. | No; outlook remains pending | TBD |
| OQ-07 | Excel supplies Hired/Upskilled and training stage; target membership initially follows quarterly training assignments and can be edited. Approve supplied values and mappings, stage definitions, edit authority and validation, commitment-date requirements, and Location Lead validation rules. | HR / training owner / Location Leads | Population splits, stages and missing-date checks cannot be fully tested or published as approved. | No; affected breakdowns remain pending | TBD |
| OQ-08 | Partially allocated people count as staffed, not available. The gap is available people minus open required people; the 90-day window includes both endpoints and uses the staffing Excel Availability Date. Excel defines open demand. Confirm permitted source-provided demand region values and multi-region allocation, remaining availability eligibility, how Excel indicates eligible open demand, Covered/Tight/Shortage boundaries, and candidate matching rules. | Staffing / Resource Management | Talent coverage and matching can otherwise misstate shortage or duplicate demand. | No; affected indicators remain pending | TBD |
| OQ-09 | A missing revenue target is a warning that may publish if all other publication requirements are satisfied; its dependent values remain N/A. Unassigned-severity issues block publication, with actionable details and a retry after correction. Assign named owners for each source and KPI, severity and publication scope for remaining quality rules, exception resolution authority and publication policy for other warnings. | Data governance / PMO | Without clear accountability and severity, publication and exceptions cannot be consistently governed. | No; remaining publication policy is pending | TBD |
| OQ-10 | Confirm the approved executive scorecard reference and acceptance criteria for typography, spacing, status icons, accessibility standard and viewports beyond 1920 x 1080. | Executive sponsor / design and accessibility owners | Visual fidelity and broader accessibility cannot be objectively signed off without a reference and standard. | No; affected acceptance remains pending | TBD |