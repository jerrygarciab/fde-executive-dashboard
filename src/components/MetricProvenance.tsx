import type { MetricDefinition } from '../data/governanceSchemas';
import { registerStatus } from '../domains/metricRegister';
import { BackButton } from './Controls';
import { DataTable, dash } from './DetailParts';
import { Status } from './Status';

interface Props {
  definitions: MetricDefinition[];
  onBack?: () => void;
  backTo?: string;
  refreshDate: string | null;
}

export function MetricProvenance({ definitions, onBack, backTo, refreshDate }: Props) {
  const status = new Map(registerStatus(definitions).map((s) => [s.metricId, s]));
  return (
    <div className="detail" data-testid="metric-register">
      {onBack && <BackButton onClick={onBack} to={backTo ?? 'previous view'} />}
      <h2>Metric register</h2>
      <p className="note">Every visible KPI requires a definition, calculation or source value, source, named accountable owner and approval. Missing items keep the value pending. Refresh date: {refreshDate ?? 'Definition pending'}.</p>
      <DataTable
        caption="Metric definitions and provenance"
        rows={definitions}
        rowKey={(d) => d.metricId}
        columns={[
          { header: 'Metric', cell: (d) => d.label },
          { header: 'Definition', cell: (d) => d.definition },
          { header: 'Source', cell: (d) => d.source },
          { header: 'Calculation', cell: (d) => d.calculation },
          { header: 'Scope', cell: (d) => d.scope },
          { header: 'Owner', cell: (d) => d.owner ?? 'Owner pending' },
          { header: 'Approval', cell: (d) => d.approvalRef ?? 'Approval pending' },
          { header: 'Threshold approval', cell: (d) => dash(d.thresholdRef) },
          { header: 'Reporting date', cell: (d) => dash(d.reportingDate) },
          { header: 'Refresh date', cell: (d) => dash(d.refreshDate) },
          { header: 'Status', cell: (d) => (status.get(d.metricId)?.complete ? <Status tone="green" label="Complete" /> : <Status tone="amber" label="Pending" value={`(${status.get(d.metricId)?.missing.join(', ')})`} />) },
        ]}
      />
    </div>
  );
}
