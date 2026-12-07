# Archive operations (custodian guide)

The dashboard is a single HTML file with no server. It cannot guarantee durable storage, access control, backups or the identity of publishers. The **archive custodian** (the user who uploads sources and publishes) owns those controls. This page states what the app does and what the custodian must do outside it.

## What is retained

| Item | Where | Notes |
| --- | --- | --- |
| Source `.xlsx` files and any file that could not be parsed | Custodian storage | A wholly unparseable file is **not** represented as history; keep the original. |
| History archive (`fde-history-<bundle id>.json`) | Custodian storage beside the HTML | Append-only logical history: every source load, every record version (including invalid and superseded ones), every snapshot, exceptions, metric definitions and approved configuration. Each export is a new uniquely named file; earlier files are never overwritten. |
| Verification record | Custodian storage, **separate from the archive** | Small JSON object: `version` 1, `bundleId`, `algorithm` `SHA-256`, `fingerprint` of the exact archive bytes. Displaying it in the app does not prove it was saved. |
| Approved configuration JSON | Custodian storage | Needed to reproduce approvals when sources are re-imported. |

There is no fixed project retention period; applicable legal, privacy and organizational requirements (OQ-02) still apply.

## Weekly publication procedure

1. Open `index.html` from disk. Select the verified archive and its verification record (**Open archive**). Matching evidence restores *verified* status; it does **not** show that this copy is the current head.
2. Select the week's `.xlsx` source files and the approved configuration file. Resolve the listed data-quality exceptions (correct, retry, or record an owner disposition). Warnings other than a missing revenue target publish only if the configuration approves them (OQ-09).
3. Confirm the **current archive head** independently (for example from the custodian's change log) and type its bundle ID into the head-confirmation field. A mismatch is rejected as a stale or concurrent copy; reconcile outside the app before trying again. The weekly cutoff is Friday 5 PM Central Time.
4. **Create publication candidate**, **Export history JSON**, and save the file under its unique name.
5. Select the saved file in **Verify saved file**. The app compares the bundle ID, the content identity and the SHA-256 of the exact saved bytes with the exported candidate. Only when all match is the archive *verified* and the verification record shown.
6. Copy the verification record into separate retained storage. Back up the archive and the record.

Cancelled selections, read errors, mismatches and changed bytes leave the archive *unverified*, keep the previous verified publication, and create no record.

## Evidence loss and backup recovery

- If the verification record is lost but a previously verified archive **and** its matching record both exist (for example in backups), select that archive, supply that record, and the normal reopening checks restore *verified* status for those bytes.
- A recovered pair is **not** proof that it is the latest archive. Before publishing a later bundle the custodian must independently confirm the current head. Unresolved stale or concurrent copies block publication.
- If no matching archive and record can be recovered the archive stays *unverified*: it may be inspected read-only (status visible), cannot replace a verified publication, cannot be selected as verified for sharing, and **publication from that history is blocked**. Escalate to the data owner. V1 defines no alternative baseline; hashing an unverified file does not recreate the lost comparison, and lost evidence for existing history is not a first-ever import.
- A first source import with no archive or record is supported.

## Concurrent publishers

The app cannot detect other copies. Only one publisher may produce the next bundle from a given head. A matching hash proves consistency with the recorded bytes, not authenticity, approval, completeness, durability or the current head.

## Sharing

V1 shares only the **complete verified archive** together with the HTML, and only after every item has been reviewed as necessary and approved for the full audience. There is no filtered recipient package and the app sends nothing. Everyone with a copy can read all content, including prior snapshots, original and invalid records, exceptions, free text and metadata. If anything is not necessary and approved for every recipient, do not distribute.

Selecting an archive for sharing in the app (**Select a complete verified archive to share**) shows its identity and fingerprint. It does not approve the contents.

## Release gate for every shared snapshot

Before each shared snapshot, complete and record all four constitution Release Gate checks (see `docs/release-gate.md`) against the delivery HTML and the supplied JSON. Do not share when a check is missing, failed or unresolved. For the first production snapshot use an isolated synthetic history for the historical-retrieval check and obtain the constitution approver's confirmation that the evidence satisfies it.
