# Data Model: FDE Activation Executive Dashboard

## Core Records

All domain records carry a stable source record identifier where available,
source and snapshot identifiers, reporting date, load timestamp, effective date,
optional expiration date, and current-record flag. A correction creates a new
version linked to the earlier record; it never replaces the earlier version.
Store original parsed records and normalized records separately so failed
validation does not discard the source evidence.

The common field names are `source record identifier`, `source identifier`,
`snapshot identifier`, `reporting date`, `load timestamp`, `effective date`,
`expiration date`, and `current-record flag`. These names apply separately to
each of the five domain entities in the table below. The source record
identifier is retained where available; expiration date is optional. Missing
source reporting dates remain unknown and must not be invented; the footer
uses the pending state described under Validation and Derivation. These are
logical field names, not a prescribed JSON spelling.

| Entity | Key fields and relationships |
| --- | --- |
| Person | EID, name, region, location, level, HR status, FDE/AI Native classification, hiring path; referenced by assignments, training, and revenue. |
| Assignment and availability | Person EID, client, project, assignment ID, start/end, allocation, staffing status, available FTE, availability date, bench days. |
| Demand opportunity | Opportunity ID, source-provided region, required population and level, required people/FTE, expected start, stage, probability, matching status. |
| Training target and progress | Person EID, quarter, location, required/completed training, source-provided stage, editable target membership, membership version, commitment date, validation status, owner, follow-up. |
| Revenue submission and target | Reporting period, source-provided region (for applicable records), EID, project, assignment, industry, leads, plan, actual, confirmed and weighted forecast, target, submission date/status. |
| Source load | Source identity, source file identifier, reporting date, load time, source status, original records or retained source-file reference, and validation result. |
| Metric definition | Metric ID, definition, named owner or pending owner, source, calculation or source value, scope, reporting/refresh dates, approval and threshold references. |
| Quality exception | Exception ID, source/snapshot and record identifiers, failed rule, reason, correction guidance, severity or unassigned, detected time, status, owner, disposition. |
| Snapshot | Unique ID, reporting snapshot date, source-load IDs, scoped metrics, definition and approval references, quality summary, publication state, and prior-snapshot ID (optional). |
| History bundle | Schema version, bundle ID, prior bundle ID (where applicable), included source loads, record versions, snapshots, definitions and exceptions, plus content identity for reimport verification. |

## Validation and Derivation

- Zod validates the versioned envelope and supported record shapes. Unsupported
  schema versions, malformed JSON, absent essential envelope identifiers, or
  read failures prevent import and do not replace the current published view.
  Preserve the selected original file outside the app if it cannot be parsed.
- Domain validation records every applicable issue listed in the spec. Parsed
  invalid records remain in history and have actionable exceptions. No silent
  deduplication, deletion, guessed classifications, or unapproved thresholds.
- Validate all agreed logical inputs for their applicable records and uses;
  distinguish missing, invalid, explicitly empty, zero, and not applicable.
  Unknown applicability remains pending. Preserve the existing missing-date,
  missing-target, commitment-date, and exception-severity rules in the spec.
- Demand and applicable revenue records use their source-provided region and
  approved values and allocation rules. Missing, invalid, unmapped, or
  ambiguous regions leave affected regional measures and dependent gaps
  pending; an unassigned-severity exception still blocks publication. All
  Regions requires independent completeness under an approved definition.
- People counts use distinct EIDs except demand positions; an active partial
  allocation counts once as staffed and not available. Other availability
  eligibility remains OQ-08.
- Derive the footer from the oldest reporting date among used sources; if any
  used source lacks a date, or no source is used, show `Definition pending`.
  Retain all source dates and use the prior snapshot's date on refresh failure.
- Flag a source as stale when its reporting date is earlier than the snapshot
  date minus one calendar month, clamping to the prior month's last day when
  necessary; equality is not stale. Show its date and warning for owner review.
- Use the staffing workbook's explicit Availability Date for the inclusive
  90-day window. Missing dates do not establish exclusion or a complete count.
- Missing definitions, sources, owners, or required approvals suppress affected
  published values; a validated empty scope and an actual zero remain distinct.
- Excel field templates and source mappings, revenue rules, training stages,
  gap thresholds, and exception severities follow approved configuration only;
  unresolved decisions remain pending under OQ-03 through OQ-09.

## State and Retention

1. **Imported**: parse and preserve source records and provenance; generate
   exceptions before any publication decision.
2. **Blocked or reviewable**: unassigned or blocking issues prevent publication;
  a missing revenue target is a visible warning that may publish when other
  requirements are satisfied. Other warnings remain subject to OQ-09.
  Correction creates a new version and retry reruns validation.
3. **Publication candidate**: only when required checks and approvals pass;
   create an immutable snapshot in the session and generate a new history
   bundle. No failed refresh replaces the previous published snapshot.
4. **Export requested**: initiate a uniquely named JSON download; cancellation
   or a browser download event is not proof of durable storage.
5. **Archive verified**: the custodian reimports the saved bundle and compares
  its bundle ID and content identity with the in-session candidate; only then
  may it be treated as the new archived publication. Provide a separate
  verification record for later reopening, as defined in the offline data
  contract. After reopening, compare the selected archive with that record;
  missing, invalid, or mismatched evidence leaves it unverified. A parseable
  unverified archive may be inspected read-only without replacing the verified
  publication. Mismatch or missing file leaves the prior verified snapshot
  authoritative when one exists. Verify current archive head before publishing
  a later bundle; reject or explicitly reconcile stale and concurrent copies.
  Hashes detect differences, not authenticity or the current archive head.

The operator retains original and newly exported files, maintains access
control and backups outside the app, and tests restoration. Browser memory,
downloads, and reimport cannot prevent external replacement, deletion, or loss.
For sharing, the custodian selects only a complete verified archive; V1 does
not create filtered recipient packages. Every item in the archive and HTML
must be necessary and approved for the full audience before distribution.