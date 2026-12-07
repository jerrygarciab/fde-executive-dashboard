# Prescribed Excel inputs (`.xlsx` template, version 1)

Each source is a separate `.xlsx` workbook. The data owner selects the files on the offline upload screen; they are read locally and never sent anywhere. The authoritative column list is [`src/data/excelTemplates.ts`](../src/data/excelTemplates.ts); this page describes the same layout.

Open decisions stay **pending**: nothing here approves a mapping, classification, stage value, threshold or severity. Approved values are supplied separately as an approved-configuration JSON file (see the end of this page).

## Getting a starting file

The upload screen (**Data owner tools**) shows an *Expected Excel format* guide generated from the same template definitions the importer uses, and one **Blank template** button per source. Each button downloads an empty `.xlsx` (`template-<source>.xlsx`) with the `Metadata` sheet pre-filled (`Source Name`, `Template Version` 1, empty `Reporting Date`) and every data sheet containing only its header row. Fill in the rows and the reporting date, then select the file again. Templates are built in the browser, offline.

## Workbook layout

| Sheet | Required | Content |
| --- | --- | --- |
| `Metadata` | Yes | Two columns, `Key` and `Value`, one row per key. |
| One data sheet per record group | Per source | Row 1 is the header row; one record per following row. Header names are matched case-insensitively. Fully empty rows are ignored. |

`Metadata` keys:

| Key | Requirement |
| --- | --- |
| `Source Name` | Required. Exactly one of: `Weekly HR Report`, `FY27 Digital Core Staffing & Demand Tracker`, `FDE Training Tracker`, `Revenue / Target Report`. |
| `Template Version` | Required. `1`. |
| `Reporting Date` | Required by the business rule. Excel date or `YYYY-MM-DD`. If missing or invalid it stays **unknown**: the footer shows `Data Refresh As Of: Definition pending` and a `source.missing_reporting_date` exception is raised. It is never estimated. |
| `Source File ID` | Optional. Defaults to the file name. |

An unreadable workbook, an unknown source name, an unsupported template version, or a workbook without any expected data sheet is an actionable import failure; the current publication is untouched. A workbook that is parseable but has missing columns or invalid values is imported as **partial**: every row is kept, the missing or unparseable values are retained as supplied, and the data-quality rules raise exceptions.

Blank cells are *missing*, never zero. Dates may be Excel date cells or `YYYY-MM-DD`; an unparseable value is kept as typed and reported. Every sheet also accepts an optional `Source Record ID` column.

## Sources and sheets

"Required" means required for the applicable record or use; conditional requirements are described in the Notes column. Validation of these fields is described in the data-quality rules and is never silently relaxed.

### Weekly HR Report — sheet `People`

| Column | Notes |
| --- | --- |
| `EID` | Required. Distinct people are counted by EID. |
| `Employee Name` | Required. |
| `FDE/AI Native` | Required. `FDE` or `AI Native`; other values are invalid and never guessed. |
| `Hired/Upskilled` | Required. `Hired` or `Upskilled`. The mapping is approved through configuration; until then affected breakdowns show `Classification mapping pending`. |
| `Level` | Required. |
| `Location` | Required. `US`, `Canada`, `Mexico` or `LATAM`. |
| `Region` | Required. `US`, `Canada`, `Mexico` or `LATAM`. |
| `HR Status` | Required. |

### FY27 Digital Core Staffing & Demand Tracker — sheets `Staffing` and `Demand`

Staffing and demand are separate record groups in the same workbook. Either sheet may be omitted only when the other is present.

`Staffing`

| Column | Notes |
| --- | --- |
| `EID` | Required. |
| `Staffing Status` | Required. Which statuses mean *Available* is an approved-configuration value (OQ-08). |
| `Assignment ID`, `Client`, `Project`, `Assignment Start`, `Assignment End`, `Allocation` | Required for staffed assignments only. Allocation is a percentage from 0 to 100. A row with none of these fields is an availability row and is not checked for them. |
| `Available FTE`, `Bench Days` | Optional. |
| `Availability Date` | Explicit date used for the inclusive 90-day count. A missing date does not exclude the person and marks the count as incomplete. |

`Demand`

| Column | Notes |
| --- | --- |
| `Opportunity ID` | Required. |
| `Region` | Required. A single source region. Missing, invalid, unmapped or multi-region values leave regional measures pending; the region is never inferred. |
| `Required Population` | Required. `FDE` or `AI Native`. |
| `Required Level`, `Required People`, `Expected Start`, `Stage`, `Probability` | Required. `Required People` is a number. Eligible open stages are an approved-configuration value. |
| `Required FTE`, `Matching Status` | Optional. |

### FDE Training Tracker — sheet `Training`

| Column | Notes |
| --- | --- |
| `EID` | Required; matched to the HR report. |
| `Target Quarter` | Required. `FY27 Q1` to `FY27 Q4` (`Q2` or `2` are also read as FY27 Q2). |
| `Location` | Required. |
| `Training Stage` | Required. Approved stage values are configuration (OQ-07); the dashboard never infers them. |
| `Required Training`, `Completed Training`, `Action Owner`, `Follow-up Status` | Required. |
| `Commitment Date` | A missing date is always reported; whether it is required for every person remains OQ-07. |
| `Validation Status` | Optional. Location Lead validation status. |

Every imported row starts as a target member (membership version 1). Target membership can later be edited in Training detail; a change creates a new version and needs a recorded approver.

### Revenue / Target Report — sheet `Revenue`

| Column | Notes |
| --- | --- |
| `Reporting Period` | Required. `YYYY-MM` within FY27. |
| `Region` | Required for applicable submissions and targets used in regional reporting. Single source region only. |
| `EID`, `Project`, `Industry`, `Delivery Lead`, `Revenue POC`, `Submission Status` | Required for submissions. Target-only rows are not checked for them. |
| `Assignment`, `Leads`, `Plan`, `Submission Date` | Optional. |
| `Actual` | Recognized revenue. Blank is missing, not zero. |
| `Confirmed Forecast`, `Weighted Pipeline` | Remaining confirmed and probability-weighted amounts. |
| `Forecast Type`, `Forecast Amount` | Alternative to the two columns above: an amount identified as `Confirmed` or `Weighted`. An amount without a type is an exception. |
| `Target` | Optional. When no target exists the missing-target warning applies and target-dependent values show `N/A`. |

## Approved configuration (JSON)

Owner-approved decisions are supplied as an explicit JSON file, never inferred:

```json
{
  "schemaVersion": 1,
  "kind": "policy",
  "policy": {
    "classificationApproved": true,
    "locationRegionMap": { "US": "US", "Canada": "Canada", "Mexico": "Mexico", "LATAM": "LATAM" },
    "trainingStages": { "notStarted": ["..."], "inProgress": ["..."], "nearCompletion": ["..."] },
    "revenueOutlook": { "meetTolerancePct": 0, "approvalRef": "..." },
    "gapThresholds": { "coveredMin": 0, "tightMin": 0, "approvalRef": "..." },
    "availableStatuses": ["..."],
    "eligibleDemandStages": ["..."],
    "severities": { "<rule id>": "warning | blocking" },
    "publishableWarningRules": ["<rule id>"],
    "metricOwners": { "<metric id>": { "owner": "Named person", "approvalRef": "..." } }
  }
}
```

Every field is optional. Anything absent stays pending (`Definition pending`, `Classification mapping pending`) and a data-quality rule without an assigned severity blocks publication. Metric ids are listed in [`src/domains/metricRegister.ts`](../src/domains/metricRegister.ts) and rule ids in [`src/domains/qualityRules.ts`](../src/domains/qualityRules.ts). The values in `tests/fixtures/approved-policy.json` are **synthetic test values, not approvals**.
