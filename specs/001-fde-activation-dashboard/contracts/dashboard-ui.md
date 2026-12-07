# Contract: Dashboard Interaction

## Executive View

At 1920 x 1080, display the exact title, FY27, Quarter and Region selectors,
filter context, four equally sized sections, legend, and complete footer as
specified by FR-001 through FR-005 without page-level scrolling or clipping.
Quarter and Region filter every section. Only the specified Level 1 selectors
are present; Level filtering belongs in detail views.

The four sections expose the specified growth, revenue, supply and demand, and
training measures and breakdowns. Every status has text or an equivalent icon
in addition to color. Charts expose their data in accessible text or tables;
unknown, empty, missing, warning, and blocked states are never interchangeable.
Unapproved thresholds and definitions display their specified pending labels.

## Navigation and Data Ownership

Each section opens by keyboard Enter when focused or by double-click. Detail
and people/operational views preserve Quarter and Region through forward and
back navigation; training location and stage selections expose matching
people. All controls have accessible names and visible focus.

The data owner can inspect source status, metric provenance, validation
exceptions, correction guidance, publication state, archive verification, and
historical snapshots. User-selected file imports and exports remain available
offline through an upload screen for Excel sources and JSON history. Editable
training target membership is revalidated and does not overwrite prior reported
values. Missing targets and their dependent measures show N/A with a reason.
The custodian can explicitly select a complete verified archive for sharing;
show its identity and that all archive and HTML content must be necessary and
approved for the full audience before distribution. Selection does not create
a filtered package, approve the contents, or send the file. Cancellation or
an unverified selection must not be presented as a verified share selection.
After reopening, allow the user to supply the separately retained verification
record and show whether it matches the selected archive. Allow read-only
inspection of a parseable unverified archive with a visible unverified status;
do not replace the verified publication or enable publication from inspection.
The interface must distinguish `Publication blocked`, `Data quality
warning`, `Source to be confirmed`, `Definition pending`, `No data for selected
scope`, and the prior-snapshot refresh failure from each other as specified.

## Acceptance

Verify all SC-001 through SC-009 against approved data or explicitly synthetic
fixtures as appropriate. Confirm keyboard and non-color equivalents, charts,
scope preservation, invalid data and retry, historical recovery, release
distribution review, and actual offline behavior. The exact visual reference,
browser matrix, and further accessibility acceptance remain subject to OQ-10.