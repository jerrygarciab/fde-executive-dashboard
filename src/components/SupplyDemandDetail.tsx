import type { Records } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import type { Scope } from '../app/scope';
import { classificationOf, demandRows, levelsOf, supplyRows, type SupplyRow } from '../domains/detailQueries';
import { n, parsePopulation, s } from '../domains/common';
import { Button } from './Controls';
import { DataTable, DetailShell, dash } from './DetailParts';

interface Props {
  records: Records;
  scope: Scope;
  snapshotDate: string;
  policy: Policy;
  level: string;
  onLevel: (l: string) => void;
  onBack: () => void;
  onOpenRecord: (domain: string, uid: string) => void;
  onMetrics: () => void;
}

export function SupplyDemandDetail({ records, scope, snapshotDate, policy, level, onLevel, onBack, onOpenRecord, onMetrics }: Props) {
  const rows = supplyRows(records, snapshotDate, scope, level);
  const demand = demandRows(records, scope, policy);
  return (
    <DetailShell
      title="Supply & Demand detail"
      scope={scope}
      backTo="Executive Dashboard"
      onBack={onBack}
      levels={levelsOf(records.people)}
      level={level}
      onLevel={onLevel}
      actions={<Button onClick={onMetrics}>Metric definitions</Button>}
    >
      <DataTable<SupplyRow>
        caption={`People and assignments (${rows.length} distinct EIDs; staffed ${rows.filter((r) => r.staffed).length})`}
        rows={rows}
        rowKey={(r) => r.person.recordUid ?? s(r.person.eid)!}
        onOpen={(r) => onOpenRecord('people', r.person.recordUid!)}
        openLabel={(r) => `Open person ${s(r.person.name) ?? s(r.person.eid)}`}
        columns={[
          { header: 'Employee', cell: (r) => dash(s(r.person.name)) },
          { header: 'EID', cell: (r) => dash(s(r.person.eid)) },
          { header: 'Level', cell: (r) => dash(s(r.person.level)) },
          { header: 'Region', cell: (r) => dash(s(r.person.region)) },
          { header: 'FDE/AI Native', cell: (r) => classificationOf(r.person) },
          { header: 'Staffing', cell: (r) => (r.staffed ? 'Staffed on Projects' : r.statuses.join(', ') || '—') },
          { header: 'Client', cell: (r) => dash(r.assignments.map((a) => s(a.client)).filter(Boolean).join('; ')) },
          { header: 'Project', cell: (r) => dash(r.assignments.map((a) => s(a.project)).filter(Boolean).join('; ')) },
          { header: 'Assignment', cell: (r) => dash(r.assignments.map((a) => s(a.assignmentId)).filter(Boolean).join('; ')) },
          { header: 'Allocation', cell: (r) => dash(r.assignments.map((a) => (n(a.allocation) === null ? s(a.allocation) : `${n(a.allocation)}%`)).filter(Boolean).join('; ')) },
          { header: 'Available FTE', cell: (r) => dash(r.assignments.map((a) => s(a.availableFte)).filter(Boolean).join('; ')) },
          { header: 'Assignment end', cell: (r) => dash(r.assignments.map((a) => s(a.end)).filter(Boolean).join('; ')) },
          { header: 'Availability Date', cell: (r) => dash(r.assignments.map((a) => s(a.availabilityDate)).filter(Boolean).join('; ')) },
          { header: 'Bench days', cell: (r) => dash(r.assignments.map((a) => s(a.benchDays)).filter(Boolean).join('; ')) },
        ]}
      />
      <DataTable
        caption={`Demand opportunities (${demand.length}; without suitable candidates ${demand.filter((d) => d.unmatched).length})`}
        rows={demand}
        rowKey={(d) => d.record.recordUid ?? s(d.record.opportunityId)!}
        onOpen={(d) => onOpenRecord('demand', d.record.recordUid!)}
        openLabel={(d) => `Open opportunity ${s(d.record.opportunityId)}`}
        columns={[
          { header: 'Opportunity', cell: (d) => dash(s(d.record.opportunityId)) },
          { header: 'Region', cell: (d) => dash(s(d.record.region)) },
          { header: 'Required population', cell: (d) => dash(parsePopulation(d.record.requiredPopulation) ?? s(d.record.requiredPopulation)) },
          { header: 'Required level', cell: (d) => dash(s(d.record.requiredLevel)) },
          { header: 'Required people', cell: (d) => dash(s(d.record.requiredPeople)) },
          { header: 'Required FTE', cell: (d) => dash(s(d.record.requiredFte)) },
          { header: 'Expected start', cell: (d) => dash(s(d.record.expectedStart)) },
          { header: 'Stage', cell: (d) => `${dash(s(d.record.stage))}${d.eligible ? '' : ' (not counted as open)'}` },
          { header: 'Matching status', cell: (d) => dash(s(d.record.matchingStatus)) },
        ]}
      />
    </DetailShell>
  );
}
