import type { Records, RevenueRecord } from '../data/domainSchemas';
import type { Scope } from '../app/scope';
import { breakdown, revenueRows, submissionGaps, type RevenueDetailRow } from '../domains/detailQueries';
import { n, s } from '../domains/common';
import { Button } from './Controls';
import { DataTable, DetailShell, dash } from './DetailParts';
import { money } from './Status';

const amt = (v: unknown): string => (n(v) === null ? dash(s(v)) : money(n(v)!));

interface Props {
  records: Records;
  scope: Scope;
  onBack: () => void;
  onOpenRecord: (uid: string) => void;
  onMetrics: () => void;
}

export function RevenueDetail({ records, scope, onBack, onOpenRecord, onMetrics }: Props) {
  const rows = revenueRows(records, scope);
  const gaps = submissionGaps(rows);
  const sumBy = (key: (r: RevenueRecord) => string, field: 'actual' | 'plan' | 'target'): [string, number][] =>
    breakdown(rows, (r) => key(r.record)).map(([k]) => [k, rows.filter((r) => (key(r.record) || '(missing)') === k).reduce((t, r) => t + (n(r.record[field]) ?? 0), 0)]);
  const money2 = (title: string, data: [string, number][]) => (
    <DataTable caption={`${title} (actual)`} columns={[{ header: title, cell: (r: [string, number]) => r[0] }, { header: 'Actual', cell: (r) => money(r[1]) }]} rows={data} rowKey={(r) => r[0]} />
  );
  return (
    <DetailShell title="Revenue detail" scope={scope} backTo="Executive Dashboard" onBack={onBack} actions={<Button onClick={onMetrics}>Metric definitions</Button>}>
      <div className="detail-grid">
        {money2('Industry', sumBy((r) => s(r.industry) ?? '', 'actual'))}
        {money2('Region', sumBy((r) => s(r.region) ?? '', 'actual'))}
        {money2('Project', sumBy((r) => s(r.project) ?? '', 'actual'))}
        {money2('Delivery Lead', sumBy((r) => s(r.deliveryLead) ?? '', 'actual'))}
      </div>
      <p className="note">
        Missing monthly submissions: {gaps.length} record(s) lack a submission date or status. The expected-submission calendar and cutoff are pending definition (OQ-05).
      </p>
      <DataTable<RevenueDetailRow>
        caption={`Monthly submissions (${rows.length})`}
        rows={rows}
        rowKey={(r) => r.record.recordUid ?? `${s(r.record.period)}-${s(r.record.eid)}-${s(r.record.project)}`}
        onOpen={(r) => onOpenRecord(r.record.recordUid!)}
        openLabel={(r) => `Open revenue record ${s(r.record.project) ?? ''} ${s(r.record.period) ?? ''}`}
        columns={[
          { header: 'Reporting month', cell: (r) => dash(s(r.record.period)) },
          { header: 'EID', cell: (r) => dash(s(r.record.eid)) },
          { header: 'Employee', cell: (r) => dash(records.people.find((p) => s(p.eid) === s(r.record.eid))?.name) },
          { header: 'Region', cell: (r) => (r.attributed ? r.region : `${dash(r.region)} (unattributed)`) },
          { header: 'Project', cell: (r) => dash(s(r.record.project)) },
          { header: 'Assignment', cell: (r) => dash(s(r.record.assignment)) },
          { header: 'Industry', cell: (r) => dash(s(r.record.industry)) },
          { header: 'Delivery Lead', cell: (r) => dash(s(r.record.deliveryLead)) },
          { header: 'Revenue POC', cell: (r) => dash(s(r.record.revenuePoc)) },
          { header: 'Planned', cell: (r) => amt(r.record.plan) },
          { header: 'Actual', cell: (r) => amt(r.record.actual) },
          { header: 'Confirmed forecast', cell: (r) => amt(r.record.confirmedForecast) },
          { header: 'Weighted pipeline', cell: (r) => amt(r.record.weightedForecast) },
          { header: 'Target', cell: (r) => (n(r.record.target) === null ? 'N/A' : money(n(r.record.target)!)) },
          { header: 'Submission date', cell: (r) => dash(s(r.record.submissionDate)) },
          { header: 'Submission status', cell: (r) => dash(s(r.record.submissionStatus)) },
        ]}
      />
    </DetailShell>
  );
}
