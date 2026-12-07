# Contract: Offline Data and Publication

## Inputs

Users explicitly choose local Excel source files and JSON history files on an
offline upload screen. No directory scanning, adjacent-file fetching, server,
or network access is required, even when the archive is stored beside the HTML.
Use a prescribed `.xlsx` template for each source, following the agreed logical
fields and conditional requirements in the spec's Data Dependencies. Exact
workbook layouts, permitted values, and source mappings remain to be defined.
The implementation defines versioned Zod schemas for normalized source loads,
metric and policy approvals, and history bundles described in
[data-model.md](../data-model.md); source owners must approve mappings.

Each accepted normalized source load or history bundle identifies its schema
version, source or bundle ID, reporting dates and records. An unsupported
version, unreadable workbook, malformed JSON, or missing indispensable envelope
data is an actionable import failure;
the prior verified publication remains available. Parseable invalid records
are preserved with quality exceptions. A wholly unparseable source must be
retained separately by the custodian; it is not represented as parsed history.

## Quality and Snapshot Contract

- Execute the spec's domain quality rules and retain every parsed source record.
- Check every agreed logical input for applicable records and uses, preserving
  the distinctions and conditional requirements in the spec. Source-provided
  demand and applicable revenue regions must not be inferred; missing or
  ambiguous regional attribution leaves affected results pending, and All
  Regions requires an independently complete approved aggregate.
- Unassigned or blocking severities prevent publication. A missing revenue
  target is a warning that may publish when all other requirements are met;
  its target-dependent values remain N/A. Publication policy for other
  warnings remains subject to OQ-09. Missing approvals and unavailable
  sources use the spec's pending and blocked states.
- Every published KPI has its definition, named accountable owner, source,
  calculation or source value, dates, scope, and required approvals. No missing
  value or unapproved decision is represented as zero or an invented category.
- Every correction creates a new version; previously reported snapshots and
  their records remain retrievable with their original provenance.

## Export, Verification, and Recovery

The export is a new uniquely identified JSON history bundle with prior-bundle
reference and content identity. It includes the retained history, source
provenance, exceptions, metric definitions, approvals, and snapshots needed to
reconstruct the published views. The complete archive is retained by the
custodian and is not automatically distributed to dashboard recipients.
Import/export round-trips preserve records, including invalid ones, and prior
snapshot identity. No credentials or secrets are included.

Initiating a download marks export **unverified**. The custodian selects the
saved file again; compare bundle ID and content identity with the in-session
candidate, and compare the SHA-256 fingerprint of the exact saved file bytes
with the fingerprint of the immutable candidate bytes used for export. Do not
trust identifiers or a content identity copied from the file alone. Only after
all comparisons succeed, display a separate verification record containing a
record format version, the bundle ID, the algorithm name SHA-256, and the
SHA-256 fingerprint of the exact reimported file bytes. The
custodian retains this record independently of the archive; displaying or
exporting it does not prove it was saved. It contains no archive records and is
not a filtered recipient package. Compute fingerprints offline in supported
browsers, including when opening the HTML through `file:`.

The record is a JSON object with `version` set to `1`, `bundleId` set to the
verified bundle ID, `algorithm` set to `SHA-256`, and `fingerprint` set to the
64-character lowercase hexadecimal digest. Display it as copyable text; on
reopening, the user supplies that text explicitly. The record is separate from
the archive and is not required for a first source import.

On reopening, the user explicitly selects the archive and supplies its retained
verification record. Check the record format and algorithm, bundle ID, and
fingerprint recomputed from the selected file bytes. Matching evidence restores
verified status; a missing, unreadable, unsupported, or mismatched record or a
cancelled selection leaves it unverified. A self-reported flag or a hash stored
only inside the archive is not this evidence. A parseable unverified archive may
be inspected read-only with its status visible, without replacing an in-session
verified publication, enabling publication from that inspection, or being
presented as a verified share selection. An unparseable archive remains an
import failure. When no prior verified publication exists, show the verified
publication as unavailable rather than claiming a prior snapshot; separately
display any unverified inspection with its status.

Cancellation, read errors, a mismatch, or absence of reimport must not mark the
archive verified or discard the prior verified publication. For evidence-loss
recovery in V1, the custodian locates a previously verified complete archive
and its independently retained matching verification record, selects the
archive, and supplies the record for the normal reopening checks above. A
matching pair restores verified status for those recorded bytes, but does not
establish that this backup is the current head. Before later publication, the
custodian must independently confirm the current head and reconcile any stale
or concurrent copies; unresolved conflicts block publication.

If no matching archive and record can be recovered, the archive remains
unverified and may only be inspected as described above; publication from that
history is blocked. Escalate recovery to the data owner; V1 does not define an
alternative reconciliation-based baseline. Hashing an unverified file alone
does not recreate evidence of a candidate comparison, and lost evidence for an
existing history is not a first-ever import. First source import without an
archive or record remains supported.
The operator retains source files, archives, evidence and backups and reconciles
stale or concurrent publishers; browser code cannot enforce retention or
identify authorized users. A matching record establishes consistency with the
recorded bytes, not authenticity, approval, completeness, durability, or the
current archive head. If a refresh or export fails, show the appropriate
failure, preserve unsaved session work where possible, and show a prior snapshot
only when one exists. Browser closure or crash can lose unexported session data
and must not be presented as a durable save.

## Privacy and Future Boundary

HTML and all supplied JSON are fully readable by every recipient. Only
necessary data approved for the full audience may be distributed; privacy,
legal, organizational and disposal decisions under OQ-02 remain dependencies.
The custodian selects a complete verified archive to share only after reviewing
every item, including prior snapshots, original and invalid records, exceptions,
free text, and metadata, along with the HTML. If any content is not necessary
and approved for every recipient, do not distribute the archive or HTML as
applicable. V1 creates no filtered recipient package. Selection and identity
verification do not establish authorization, authenticity, or external file
retention; the custodian makes the approval and distribution decision outside
the app. Before every shared snapshot, the responsible reviewer must complete
and record all four constitution Release Gate checks: offline operation of the
delivery HTML and supplied JSON with available KPIs and historical detail;
reconciliation of displayed KPIs against approved sources and explicit missing
data labels; full-audience necessity and approval review of all HTML and JSON
content and absence of credentials; and retrieval of a prior snapshot with its
source and reporting dates after a subsequent load or correction. Do not share
if any check is missing, failed, or unresolved. Archive verification and
selection do not themselves satisfy this gate, and no in-app approval or
automatic distribution is implied.

For a first production snapshot with no prior production history, exercise
historical integrity using an isolated synthetic history with the actual
delivery HTML, without altering the production archive. Whether that evidence
satisfies the constitution's historical-integrity check requires confirmation
by the constitution approver; do not silently waive the check. Development and
synthetic testing do not require a production sharing decision. A future hosted
data adapter requires separate governance and is not part of this contract.