# Sample data and step-by-step testing guide

These are **fictional test data**, not employee, customer, financial, or production data. The accompanying configuration contains synthetic approvals and thresholds for testing only; it is **not** a real business approval. Do not use it to publish or distribute real data.

## What is included

Each folder is a complete, independent scenario with four Excel workbooks:

| File | App source | Contents |
| --- | --- | --- |
| `hr.xlsx` | Weekly HR Report | 12 fictional people |
| `tracker.xlsx` | FY27 Digital Core Staffing & Demand Tracker | Staffing and demand |
| `training.xlsx` | FDE Training Tracker | Training records |
| `revenue.xlsx` | Revenue / Target Report | Revenue, forecasts, and targets |

Use the common [sample-policy.json](./sample-policy.json) with **each** set. This provides the synthetic configuration required for publication. The app reads selected files locally; it does not upload them to a server.

| Scenario | What it illustrates | Open demand | Quarter-end forecast | Revenue outlook |
| --- | --- | ---: | ---: | --- |
| [baseline](./baseline/) | Starting point | 7 people | $225,000 | Miss Target |
| [high-demand](./high-demand/) | US FDE demand increases by 5 | 12 people | $225,000 | Miss Target |
| [strong-revenue](./strong-revenue/) | Confirmed forecasts increase | 7 people | $390,000 | Exceed Target |

These expected values are for **FY27 Q2 / All Regions**, with the snapshot date **2026-12-04**. Each scenario has a total population of 12 and a revenue target of $350,000. The demand total includes open opportunities only; the closed opportunity is excluded. The scenarios deliberately use the same reporting date for an apples-to-apples comparison, not as sequential historical updates.

## 1. Start the application

1. Install Node.js 22.12 or newer if needed. Open a terminal in the project folder.
2. If dependencies are not already installed, run:

   ```sh
   npm ci
   ```

3. Build the application:

   ```sh
   npm run build
   ```

4. Open the generated `dist/index.html` in a browser. On macOS, from the project folder:

   ```sh
   open dist/index.html
   ```

The initial dashboard has no published data. The built HTML is self-contained and can be opened from disk without starting a server.

## 2. Load a scenario

1. Select **Data owner tools** in the top-right corner.
2. Under **Upload**, find **Excel source files (.xlsx) or normalized source JSON**.
3. Select all four `.xlsx` files from the **same** scenario folder. You can select them together, or select each in a separate file-picker operation.
4. Use the same input again to select [sample-policy.json](./sample-policy.json). It is outside the scenario folders. Do **not** put it in the history archive input.
5. Check **Sources loaded in this session**: it should list the four sources, with reporting date `2026-12-04`. Check **Source status and data quality** for any errors.
6. Under **Publication and archive**, confirm the snapshot date is `2026-12-04` and the status says **Eligible to publish**. If it is blocked, read the listed blockers and confirm all four workbooks and the policy were loaded.

For this first import, leave **Existing JSON history archive** and the verification record empty.

## 3. Publish and verify the test dashboard

1. Select **Create publication candidate**.
2. Select **Export history JSON** and save the downloaded file somewhere you can find it.
3. In **Select the saved file to verify**, choose the exact file you just saved, then select **Verify saved file**.
4. Confirm **Archive verified** appears. Copy the displayed verification record into a separate text file, for example `baseline-verification.json`. Keep it separately from the archive and do not edit the archive bytes.
5. Select **Back to Executive Dashboard**.

Creating a candidate allows read-only inspection, but exporting alone does not verify it. Reimporting the exact saved file verifies the archive and makes it the verified publication for this session. Keep both the archive and its verification record if you want to reopen it later.

## 4. Explore and compare

1. Verify the selectors show **FY27 Q2** and **All Regions**. Look for:
   - **FDE Growth**: total population **12**.
   - **Supply & Demand**: **Total Open Demand** and its FDE/AI Native breakdown.
   - **Revenue**: quarter-end forecast, target and outlook in the table above.
   - **Training & Enablement**: training stages by location. For Excel imports, training rows initially count as target members.
2. Change **Region** to **US**, **Canada**, **Mexico**, or **LATAM** to see regional results. Return to **All Regions** to compare with the table.
3. Select **Detail** in any section to explore underlying records and breakdowns. In Training, select a location or stage count to narrow the people list. Use the back control to return to the dashboard.
4. Try other quarters. FY27 Q2 is the scenario's snapshot quarter; other quarters can show unavailable values or future-quarter data rather than the Q2 results.
5. To compare the next set independently, reload or reopen `dist/index.html`, repeat sections 2 and 3 with a different scenario, and save its archive and verification record under distinct names. Do not mix the scenario folders in one import.

## 5. Reopen a saved result

1. Reload or reopen `dist/index.html` and select **Data owner tools**.
2. In **Existing JSON history archive**, select your saved archive.
3. Open its separately saved verification record in a text editor, copy the complete JSON text, and paste it into **Verification record**.
4. Select **Open archive**. Confirm the message says **restored as verified**, then return to the dashboard.

Without a matching record, an archive can be opened for **read-only unverified inspection**, not as a verified publication. If publishing a later update from an existing verified archive, independently confirm its current head and enter its bundle ID when prompted. A matching verification record by itself does not establish that the archive is the latest copy.

## Troubleshooting and further details

- **Still see an empty dashboard?** Loading files alone does not publish a dashboard. Create a candidate, export it, and verify the saved file.
- **Wrong numbers?** Check the selected quarter and region, the snapshot date, and that all four source files came from one folder.
- **A file cannot be loaded?** Select `.xlsx` workbooks and the policy in the source-file input. The history-archive input is only for an exported archive.
- **Verification fails?** Choose the exact downloaded candidate without editing it. A modified or different JSON file will not verify.
- **Need to build your own files?** The Upload page has blank templates and the expected column list. See [Excel input details](../docs/excel-inputs.md) and [archive operations](../docs/archive-operations.md). Real data requires actual approvals and the applicable sharing and retention controls.

The workbooks can be regenerated from the project folder with `npx tsx sample-data/generate.ts`; this overwrites the sample workbooks and policy.
