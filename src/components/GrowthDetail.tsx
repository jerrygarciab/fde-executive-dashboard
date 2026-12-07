import type { PersonRecord, Records } from '../data/domainSchemas';
import type { Scope } from '../app/scope';
import { breakdown, classificationOf, levelsOf, peopleDetail } from '../domains/detailQueries';
import { parseHiringPath, s } from '../domains/common';
import { Button } from './Controls';
import { DataTable, DetailShell, dash } from './DetailParts';

interface Props {
  records: Records;
  scope: Scope;
  snapshotDate: string;
  level: string;
  onLevel: (l: string) => void;
  onBack: () => void;
  onOpenRecord: (uid: string) => void;
  onHistory: () => void;
  onMetrics: () => void;
}

export function GrowthDetail({ records, scope, snapshotDate, level, onLevel, onBack, onOpenRecord, onHistory, onMetrics }: Props) {
  const people = peopleDetail(records, scope, level);
  const small = (title: string, rows: [string, number][]) => (
    <DataTable caption={title} columns={[{ header: title, cell: (r: [string, number]) => r[0] }, { header: 'People', cell: (r) => r[1] }]} rows={rows} rowKey={(r) => r[0]} />
  );
  return (
    <DetailShell
      title="FDE Growth detail"
      scope={scope}
      backTo="Executive Dashboard"
      onBack={onBack}
      levels={levelsOf(records.people)}
      level={level}
      onLevel={onLevel}
      actions={<><Button onClick={onHistory}>Population history</Button><Button onClick={onMetrics}>Metric definitions</Button></>}
    >
      <div className="detail-grid">
        {small('Level', breakdown(people, (p) => s(p.level) ?? ''))}
        {small('Location', breakdown(people, (p) => s(p.location) ?? ''))}
        {small('Region', breakdown(people, (p) => s(p.region) ?? ''))}
        {small('Classification and hiring path', breakdown(people, (p) => `${classificationOf(p)} · ${parseHiringPath(p.hiringPath) ?? 'Classification mapping pending'}`))}
      </div>
      <DataTable<PersonRecord>
        caption={`People (${people.length} distinct EIDs)`}
        rows={people}
        rowKey={(p) => p.recordUid ?? s(p.eid)!}
        onOpen={(p) => onOpenRecord(p.recordUid!)}
        openLabel={(p) => `Open person ${s(p.name) ?? s(p.eid)}`}
        columns={[
          { header: 'Name', cell: (p) => dash(s(p.name)) },
          { header: 'EID', cell: (p) => dash(s(p.eid)) },
          { header: 'Region', cell: (p) => dash(s(p.region)) },
          { header: 'Location', cell: (p) => dash(s(p.location)) },
          { header: 'Level', cell: (p) => dash(s(p.level)) },
          { header: 'FDE/AI Native', cell: (p) => classificationOf(p) },
          { header: 'Hired/Upskilled', cell: (p) => dash(parseHiringPath(p.hiringPath)) },
          { header: 'HR status', cell: (p) => dash(s(p.hrStatus)) },
          { header: 'Snapshot date', cell: () => snapshotDate },
        ]}
      />
    </DetailShell>
  );
}
