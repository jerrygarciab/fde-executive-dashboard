# Research: FDE Activation Executive Dashboard

## Runtime and Build

- **Decision**: Use React and TypeScript with Vite and `vite-plugin-singlefile`;
  bundle scripts, styles, icons, and fonts into one HTML file. Use Recharts for
  charts and Zod for schema validation. Pin mutually compatible versions during
  implementation.
- **Rationale**: The approved stack supports a reusable UI while satisfying
  the constitution's single-file, serverless, offline runtime requirement.
- **Alternatives**: A conventional Vite deployment needs separate assets or a
  server; a backend or hosted app violates the current PoC constraints.
- **Validation**: Inspect the built artifact and exercise the actual `file:`
  HTML offline, including navigation and charts. Avoid external assets, lazy
  chunks, network requests, and assumptions that a successful build proves
  self-containment. See [Vite build](https://vite.dev/guide/build),
  [Vite assets](https://vite.dev/guide/assets), and
  [vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile).

## Offline Files and Retention

- **Decision**: Accept explicitly selected Excel source files and JSON history,
  with prescribed workbook fields, versioned schemas, and local data adapters.
  Use a prescribed `.xlsx` template for each source; the Excel parser remains
  to be selected. Export newly identified history bundles and
  snapshots; never intentionally overwrite imported history. Preserve original
  loaded records, provenance, exceptions, and prior reported versions. Require
  a custodian-controlled archive, backups, and reconciliation of stale copies.
- **Rationale**: Browsers cannot reliably fetch adjacent `file:` resources or
  silently write files. An explicit file input works without a server; JSON
  satisfies the approved retention requirement.
- **Alternatives**: Browser storage is not an authoritative archive: `file:`
  behavior can vary and stored data can be cleared. A filesystem API can be an
  optional enhancement only after target-browser verification; it is not the
  portable baseline and does not inherently prevent overwrites.
- **Durability boundary**: A download request does not prove a file was saved.
  Label exports unverified until the custodian reimports the saved file and
  confirms its identity and content. Keep prior published data and unsaved work
  available during the session; cancellation, failed verification, and closure
  before successful reimport leave the export unverified. After a successful
  comparison, retain the separate verification record for cross-session
  checking. A browser cannot guarantee preservation against
  external deletion or replacement; archive procedures and backups are a
  release dependency, not an automatic technical guarantee.
- **References**: [File input](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file),
  [download attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a#download),
  and [localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage).

## Validation and Publication

- **Decision**: Separate input/schema errors from record-level quality
  exceptions. Preserve invalid records when parseable, block publication on
  unassigned or blocking exceptions, and retain the prior published snapshot.
  Require approved owners, definitions, sources, and thresholds before affected
  values are published. Never infer unresolved business rules.
- **Rationale**: This supports FR-023 through FR-026 and keeps pending or
  missing information distinct from a true zero.
- **Alternatives**: Silent cleanup or automatic approval would destroy
  traceability and contradict the specification.
- **Boundary**: Malformed files that cannot be parsed must be retained as
  selected source files by the custodian and reported as failed imports; do not
  claim their records were parsed or retained in the JSON history.

## Testing and Accessibility

- **Decision**: Use Vitest for calculations, schemas, quality rules, and history;
  use Playwright for the built `file:` artifact, keyboard journeys, and network
  attempts. Include actual browser/OS testing, an OS-level network-denied run,
  1920 x 1080 layout, and accessible text equivalents for chart data.
- **Rationale**: Development-server checks do not prove offline delivery, and
  Playwright's browser engines do not substitute for every recipient browser.
- **Alternatives**: Dev-server-only testing and relying solely on color or
  Recharts' built-in chart accessibility are insufficient.
- **References**: [Playwright network testing](https://playwright.dev/docs/network),
  [Playwright accessibility](https://playwright.dev/docs/accessibility-testing),
  and [Recharts accessibility](https://github.com/recharts/recharts/wiki/Recharts-and-accessibility).

## Decision Dependencies

The core technical approach and `.xlsx` input format are decided; the Excel
parser needs selection, and package versions are locked at implementation. The
supported browser/OS matrix must be confirmed before release. OQ-02 through OQ-10 remain business, privacy, data,
and acceptance dependencies: plan and test explicit pending states rather than
inventing approvals, thresholds, sources, or data. No production distribution
until applicable privacy and distribution approvals are obtained.