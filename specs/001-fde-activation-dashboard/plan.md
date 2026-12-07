# Implementation Plan: ATC Americas - FDE Activation Executive Dashboard

**Feature**: `001-fde-activation-dashboard` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Branch**: None; this workspace is not a Git repository. The setup script's
`001-fde-activation-dashboard` value is the feature identifier, not a branch.

## Summary

Build an offline executive dashboard for FDE growth, revenue, supply and demand,
and training, with scoped drill-down, provenance, quality exceptions, and
retained history. React and TypeScript run from one Vite-built HTML file with
embedded assets. A local Excel adapter imports source data and a JSON adapter
restores and exports versioned history; a separately controlled archive is responsible for
durability. The design supports a future hosted adapter without introducing a
server, authentication, or network dependency in V1.

## Technical Context

**Language/Version**: TypeScript and React; compatible Node LTS and dependency
versions to be pinned and locked during implementation.

**Primary Dependencies**: Vite, `vite-plugin-singlefile`, Zod, Recharts, and
a browser-compatible offline Excel parser to be selected and pinned; React
Testing Library may be used for component tests.

**Storage**: Explicitly selected Excel source input and JSON history, with
append-only logical history exported as new JSON bundles and retained by the
uploading user beside the HTML.
Browser memory is session-only and is not the authoritative archive.

**Testing**: Vitest for domain and schema tests; Playwright for real built
`file:` HTML, navigation, accessibility checks, and offline behavior; manual
target-browser, screen-reader, and network-denied checks at release.

**Target Platform**: Desktop browsers opening the delivery HTML from disk;
recipient browser and OS versions remain a release decision. No installation,
server, network access, or individual accounts for recipients.

**Project Type**: Standalone browser application, with a separate build-time
toolchain and no runtime backend.

**Performance Goals**: Meet SC-001's 90% of representative leaders answering
all four questions within 60 seconds; satisfy SC-002 at 1920 x 1080. No
unsupported data-volume, startup-time, or latency target is assumed.

**Constraints**: Offline single HTML with embedded assets; data and history may
be supplied as JSON; Excel uploads are processed locally; no external runtime requests; publish only approved,
traceable data; preserve prior records; all recipients can read distributed
content. File selection and save verification are user-mediated.
V1 sharing uses only a complete verified archive after all of its contents
and the HTML are reviewed for necessity and approval for the shared audience;
no filtered recipient package is generated. A separately retained verification
record supports cross-session comparison; after reopening without matching
evidence, a parseable archive is available only for visibly unverified read-only
inspection.

**Scale/Scope**: Four executive sections, four quarterly and five regional
selections, detailed drill-down, five source domains, quality and historical
views. Source sizes, user counts, and browser matrix are not yet established;
validate realistic approved volumes before release.

## Constitution Check

**Pre-research: PASS in design**, contingent on the release evidence below.

| Principle | Design and verification gate |
| --- | --- |
| I. Executive Readability | Labels, periods, units, non-color status, accessible charts, and 1920 x 1080 executive layout; test keyboard and usability scenarios. |
| II. Metric Integrity | Versioned metric register, provenance, explicit pending states, reconciliation, immutable prior records, and approved forecast inputs; test each KPI and quality rule. |
| III. Offline Portability | One HTML with embedded assets and user-selected JSON; open actual build from disk, disable networking, exercise all paths and check attempted requests. |
| IV. Safe Distribution | No accounts or secrets; review all HTML and JSON content for necessity and approval for every recipient. Privacy and distribution approval remain release gates. |
| V. Simple Architecture | Separate UI, pure domain rules, and a file adapter within one frontend project; no backend, hosted service, or speculative authentication. |

**Post-design: PASS in design**, subject to implementation and recorded release
evidence. The browser cannot independently guarantee archival durability;
custodian-controlled retention, verification, backup, and restoration are
required operational controls. There are no justified constitution deviations.

## Project Structure

### Documentation (this feature)

```text
specs/001-fde-activation-dashboard/
  spec.md
  plan.md
  research.md
  data-model.md
  contracts/
    offline-data.md
    dashboard-ui.md
  quickstart.md
  tasks.md                 # generated later by /speckit-tasks
```

### Source Code (planned)

```text
src/
  app/                     # navigation and shared scope
  components/              # accessible UI and charts
  domains/                 # definitions, calculations, and quality rules
  data/                    # Zod schemas, Excel/JSON file adapters, snapshot workflow
  styles/                  # locally bundled presentation assets
tests/
  unit/                    # domain, schemas, and retention logic
  integration/             # source ingestion, validation, publication
  e2e/                     # built-file offline and accessibility journeys
  fixtures/                # explicitly synthetic inputs and histories
```

**Structure Decision**: One frontend project separates presentation, domain,
and data functions. A future adapter can use a hosted service after a separate
constitution amendment; no future infrastructure is built for this PoC.

## Delivery Sequence

1. Establish build and built-file offline smoke test; agree the browser matrix
  and confirm the uploading user's archive responsibilities before release.
2. Define Excel field templates, versioned JSON schemas and import, history, save-verification, and
   publication contracts; use synthetic data and exercise failed imports.
3. Implement source quality checks, exception tracking, approved metric
   definitions, scope filtering, and historical reconciliation.
4. Build the executive and detail journeys with accessible charts, explicit
   pending states, context preservation, and keyboard navigation.
5. Prepare release evidence and user acceptance against the delivered artifact.
  Before every shared snapshot, complete and record all four constitution
  Release Gate checks and require the approvals listed in the specification.

## Dependencies and Risks

- OQ-02 through OQ-10 remain open; use pending states and block affected
  distribution, publication, or acceptance as specified. These are not
  approvals or fabricated data and do not by themselves block planning.
- JSON export cannot prove durable storage; the archive custodian verifies the
  reimported file, maintains backups, and controls concurrent publishers.
- Confirm supported browsers and the approved visual reference; validate
  single-file bundling, large realistic inputs, chart accessibility, and actual
  offline behavior before release.

## Complexity Tracking

No constitution violations are proposed.
