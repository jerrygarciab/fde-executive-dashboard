import { useState } from 'react';
import type { Records, TrainingRecord } from '../data/domainSchemas';
import type { Policy } from '../data/governanceSchemas';
import { REGIONS, type Scope } from '../app/scope';
import { breakdown, classificationOf, levelsOf, trainingRows, type TrainingDetailRow } from '../domains/detailQueries';
import { parseHiringPath, s } from '../domains/common';
import type { StageKey } from '../domains/training';
import { Button } from './Controls';
import { DataTable, DetailShell, dash } from './DetailParts';
import { STAGE_LABEL, type TrainingSelection } from './TrainingSection';

export interface MembershipEditing {
  records: TrainingRecord[];
  /** Returns an error message, or null when a new membership version was created. */
  onChange: (recordUid: string, member: boolean, approver: string) => string | null;
}

interface Props {
  records: Records;
  scope: Scope;
  policy: Policy;
  selection: TrainingSelection;
  onSelect: (s: TrainingSelection) => void;
  level: string;
  onLevel: (l: string) => void;
  onBack: () => void;
  onOpenRecord: (uid: string) => void;
  onMetrics: () => void;
  membership?: MembershipEditing;
}

const STAGES = Object.keys(STAGE_LABEL) as StageKey[];

export function TrainingDetail({ records, scope, policy, selection, onSelect, level, onLevel, onBack, onOpenRecord, onMetrics, membership }: Props) {
  const all = trainingRows(records, scope, policy, {}, level);
  const rows = trainingRows(records, scope, policy, selection, level);
  const [approver, setApprover] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const missingCommitment = all.filter((r) => !s(r.record.commitmentDate)).length;
  const cell = (loc: string, stage: StageKey) => all.filter((r) => (s(r.record.location) ?? '').toLowerCase() === loc.toLowerCase() && r.stage === stage).length;

  return (
    <DetailShell
      title="Training & Enablement detail"
      scope={scope}
      backTo="Executive Dashboard"
      onBack={onBack}
      levels={levelsOf(records.people)}
      level={level}
      onLevel={onLevel}
      actions={<Button onClick={onMetrics}>Metric definitions</Button>}
    >
      <table className="data" aria-label="Stage by location">
        <caption>Stage by location (select a count to list the people)</caption>
        <thead>
          <tr><th scope="col">Location</th>{STAGES.map((k) => <th key={k} scope="col">{STAGE_LABEL[k]}</th>)}</tr>
        </thead>
        <tbody>
          {REGIONS.map((loc) => (
            <tr key={loc}>
              <th scope="row"><button type="button" className="link-btn" onClick={() => onSelect({ location: loc, stage: null })} aria-label={`Show ${loc} training people`}>{loc}</button></th>
              {STAGES.map((k) => (
                <td key={k}>
                  <button type="button" className="link-btn" aria-pressed={selection.location === loc && selection.stage === k} onClick={() => onSelect({ location: loc, stage: k })} aria-label={`${loc} ${STAGE_LABEL[k]}: ${cell(loc, k)} people`}>
                    {cell(loc, k)}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note" data-testid="training-selection">
        Showing: {selection.location ?? 'All locations'} · {selection.stage ? STAGE_LABEL[selection.stage] : 'All stages'} ({rows.length} people).{' '}
        {(selection.location || selection.stage) && <Button small onClick={() => onSelect({ location: null, stage: null })}>Clear selection</Button>}
        {' '}Missing commitment dates: {missingCommitment}.
      </p>
      <div className="detail-grid">
        <DataTable caption="FDE / AI Native" columns={[{ header: 'Population', cell: (r: [string, number]) => r[0] }, { header: 'People', cell: (r) => r[1] }]} rows={breakdown(all, (r) => classificationOf(r.person))} rowKey={(r) => r[0]} />
        <DataTable caption="Level" columns={[{ header: 'Level', cell: (r: [string, number]) => r[0] }, { header: 'People', cell: (r) => r[1] }]} rows={breakdown(all, (r) => s(r.person.level) ?? '')} rowKey={(r) => r[0]} />
        <DataTable caption="Location Lead validation status" columns={[{ header: 'Status', cell: (r: [string, number]) => r[0] }, { header: 'People', cell: (r) => r[1] }]} rows={breakdown(all, (r) => s(r.record.validationStatus) ?? '')} rowKey={(r) => r[0]} />
      </div>
      <DataTable<TrainingDetailRow>
        caption={`People (${rows.length})`}
        rows={rows}
        rowKey={(r) => r.record.recordUid ?? s(r.record.personEid)!}
        onOpen={(r) => onOpenRecord(r.record.recordUid!)}
        openLabel={(r) => `Open training record for ${s(r.person.name) ?? s(r.person.eid)}`}
        columns={[
          { header: 'Name', cell: (r) => dash(s(r.person.name)) },
          { header: 'EID', cell: (r) => dash(s(r.person.eid)) },
          { header: 'Location', cell: (r) => dash(s(r.record.location)) },
          { header: 'Region', cell: (r) => dash(s(r.person.region)) },
          { header: 'Level', cell: (r) => dash(s(r.person.level)) },
          { header: 'FDE/AI Native', cell: (r) => classificationOf(r.person) },
          { header: 'Hired/Upskilled', cell: (r) => dash(parseHiringPath(r.person.hiringPath)) },
          { header: 'Completed training', cell: (r) => dash(s(r.record.completedTraining)) },
          { header: 'Required training', cell: (r) => dash(s(r.record.requiredTraining)) },
          { header: 'Process stage', cell: (r) => (r.stage ? STAGE_LABEL[r.stage] : `${dash(s(r.record.stage))} (Definition pending)`) },
          { header: 'Commitment date', cell: (r) => dash(s(r.record.commitmentDate)) },
          { header: 'Action owner', cell: (r) => dash(s(r.record.owner)) },
          { header: 'Follow-up', cell: (r) => dash(s(r.record.followUp)) },
        ]}
      />
      {membership && (
        <section className="panel" aria-label="Draft target membership">
          <h2>Draft target membership (next snapshot)</h2>
          <p className="note">Changes create a new membership version; the prior version and reported values are preserved. Validation reruns and an approver is required before publication.</p>
          <div className="row">
            <label htmlFor="approver">Approver</label>
            <input id="approver" value={approver} onChange={(e) => setApprover(e.target.value)} />
          </div>
          {message && <div className="banner warning" role="alert">{message}</div>}
          <DataTable
            caption="Current training target records"
            rows={membership.records}
            rowKey={(r) => r.recordUid ?? s(r.personEid)!}
            columns={[
              { header: 'EID', cell: (r) => dash(s(r.personEid)) },
              { header: 'Quarter', cell: (r) => dash(s(r.quarter)) },
              { header: 'Member (v)', cell: (r) => `${r.targetMember === false ? 'No' : 'Yes'} (v${r.membershipVersion ?? 1})` },
              {
                header: 'Edit',
                cell: (r) => (
                  <Button small label={`${r.targetMember === false ? 'Add' : 'Remove'} ${s(r.personEid)} ${r.targetMember === false ? 'to' : 'from'} target`} onClick={() => setMessage(membership.onChange(r.recordUid!, r.targetMember === false, approver))}>
                    {r.targetMember === false ? 'Add to target' : 'Remove from target'}
                  </Button>
                ),
              },
            ]}
          />
        </section>
      )}
    </DetailShell>
  );
}
