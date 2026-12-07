# FDE Activation Executive Dashboard

An offline dashboard for reviewing FDE growth, revenue, supply and demand, and training. The production build is a self-contained HTML file; selected data is processed locally.

## Get started

Requires Node.js 22.12 or newer and npm.

```sh
npm ci
npm run build
```

Open `dist/index.html` in a browser. For local development, run `npm run dev` and open the URL printed in the terminal.

The [sample-data guide](./sample-data/README.md) explains how to load three fictional scenarios. The synthetic policy and sample records are for testing, not business approval.

## Checks

```sh
npm test             # unit and integration tests
npm run test:e2e     # build and browser tests
```

The browser tests require Playwright Chromium: `npx playwright install chromium`.

## Data handling

The app does not provide access control or durable archive storage. The data owner is responsible for approvals, storage, backups, verification, and distribution. See [Excel inputs](./docs/excel-inputs.md) and [archive operations](./docs/archive-operations.md).

The local `sample-data/Actual Data/` directory, dashboard archive exports, and common temporary files are ignored by Git. Ignore rules are not a complete security control: keep sensitive data outside the repository when possible and review all staged files and their contents before committing or sharing. Files with other names or stored elsewhere may not be ignored.
