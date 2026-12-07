import { CartesianGrid, Line, LineChart, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import type { HistoryBundle } from '../data/historySchemas';
import { listSnapshots, recordsOfSnapshot } from '../data/historyLookup';
import { populationSeries } from '../domains/populationHistory';
import { classificationOf, peopleDetail } from '../domains/detailQueries';
import { s } from '../domains/common';
import { viewingText, type Scope } from '../app/scope';
import { BackButton, Select } from './Controls';
import { DataTable, dash } from './DetailParts';

interface Props {
  bundle: HistoryBundle;
  scope: Scope;
  snapshotId: string | null;
  onSnapshot: (id: string | null) => void;
  onBack: () => void;
  onOpenRecord: (uid: string) => void;
}

export function GrowthHistory({ bundle, scope, snapshotId, onSnapshot, onBack, onOpenRecord }: Props) {
  const series = populationSeries(bundle, scope.region);
  const snaps = listSnapshots(bundle);
  const chosen = snaps.find((x) => x.id === snapshotId) ?? null;
  const recs = chosen ? recordsOfSnapshot(bundle, chosen.id) : null;
  const people = recs ? peopleDetail(recs, { quarter: scope.quarter, region: scope.region }) : [];
  const chart = series.map((p) => ({ period: p.period, FDE: p.status === 'point' ? p.fde : null, 'AI Native': p.status === 'point' ? p.ai : null }));
  const labels = ['None', ...snaps.map((x) => x.id)] as string[];

  return (
    <div className="detail" data-testid="growth-history">
      <header className="detail-head">
        <BackButton onClick={onBack} to="FDE Growth detail" />
        <h1>Population history</h1>
        <div className="viewing" aria-live="polite">{viewingText(scope)}</div>
      </header>
      <div className="chart-box" role="img" aria-label={`Population trend by month for ${scope.region}. The data table below lists every point and missing period.`}>
        <LineChart width={900} height={220} data={chart} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="period" />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="FDE" stroke="#0b3d91" connectNulls={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="AI Native" stroke="#0e8a8a" connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </div>
      <DataTable
        caption="Scoped population by reporting month (missing periods are not zero)"
        rows={series}
        rowKey={(p) => p.period}
        empty="No published snapshots"
        columns={[
          { header: 'Month', cell: (p) => p.period },
          { header: 'Snapshot', cell: (p) => (p.status === 'missing' ? '—' : p.snapshotId) },
          { header: 'Snapshot date', cell: (p) => (p.status === 'missing' ? '—' : p.snapshotDate) },
          { header: 'Total', cell: (p) => (p.status === 'point' ? p.total : p.status === 'missing' ? 'No snapshot for this month' : p.label) },
          { header: 'FDE', cell: (p) => (p.status === 'point' ? p.fde : 'N/A') },
          { header: 'AI Native', cell: (p) => (p.status === 'point' ? p.ai : 'N/A') },
        ]}
      />
      <Select id="history-snapshot" label="Inspect snapshot" value={chosen?.id ?? 'None'} options={labels} onChange={(v) => onSnapshot(v === 'None' ? null : v)} />
      {chosen && (
        <>
          <p className="note">
            Snapshot {chosen.id} · reporting date {chosen.reportingSnapshotDate} · refresh {dash(chosen.refreshDate)} · sources:{' '}
            {chosen.usedSources.map((u) => `${u.sourceName} (${dash(u.reportingDate)})`).join('; ')}
          </p>
          <DataTable
            caption={`People as originally reported in ${chosen.id}`}
            rows={people}
            rowKey={(p) => p.recordUid!}
            onOpen={(p) => onOpenRecord(p.recordUid!)}
            openLabel={(p) => `Open historical record for ${s(p.name) ?? s(p.eid)}`}
            columns={[
              { header: 'Name', cell: (p) => dash(s(p.name)) },
              { header: 'EID', cell: (p) => dash(s(p.eid)) },
              { header: 'FDE/AI Native', cell: (p) => classificationOf(p) },
              { header: 'Reporting date', cell: (p) => dash(p.reportingDate) },
              { header: 'Source', cell: (p) => dash(p.sourceId) },
            ]}
          />
        </>
      )}
    </div>
  );
}
