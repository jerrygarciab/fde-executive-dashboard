import { useState } from 'react';
import type { AnyRecord } from '../data/domainSchemas';
import type { QualityException } from '../data/governanceSchemas';
import type { WorkingSet } from '../data/session';
import { DOMAINS, type DomainName } from '../data/sourceSchemas';
import { formatUsDate, sourceStatusRows } from '../domains/provenance';
import { usedSourcesOf } from '../domains/publication';
import { summarizeExceptions } from '../domains/qualityRules';
import { BLOCKED_LABEL, WARNING_LABEL } from '../domains/metricState';
import { Button } from './Controls';
import { DataTable } from './DetailParts';
import { Status } from './Status';

const BUSINESS_SKIP = new Set(['sourceRecordId', 'sourceId', 'snapshotId', 'reportingDate', 'loadTimestamp', 'effectiveDate', 'expirationDate', 'isCurrent', 'recordUid', 'lineageId', 'version', 'supersedesUid', 'membershipVersion']);

interface Props {
  ws: WorkingSet;
  snapshotDate: string | null;
  onRetry: () => void;
  onCorrect: (domain: DomainName, uid: string, patch: Record<string, unknown>) => void;
  onDispose: (id: string, owner: string, disposition: string) => void;
}

const sevTone = { blocking: 'red', unassigned: 'red', warning: 'amber' } as const;
const sevLabel = { blocking: BLOCKED_LABEL, unassigned: `${BLOCKED_LABEL} (severity unassigned)`, warning: WARNING_LABEL } as const;

function findAny(ws: WorkingSet, uid: string): { domain: DomainName; rec: AnyRecord } | null {
  for (const d of DOMAINS) {
    const rec = (ws.records[d] as AnyRecord[]).find((r) => r.recordUid === uid);
    if (rec) return { domain: d, rec };
  }
  return null;
}

export function DataQualityPanel({ ws, snapshotDate, onRetry, onCorrect, onDispose }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [owner, setOwner] = useState('');
  const [disp, setDisp] = useState('');
  const summary = summarizeExceptions(ws.exceptions);
  const statusRows = snapshotDate ? sourceStatusRows(usedSourcesOf(ws.loads), snapshotDate) : [];
  const target = editing ? findAny(ws, editing) : null;

  const startEdit = (ex: QualityException) => {
    if (!ex.recordId) return;
    const t = findAny(ws, ex.recordId);
    if (!t) return;
    const d: Record<string, string> = {};
    for (const [k, v] of Object.entries(t.rec as unknown as Record<string, unknown>)) if (!BUSINESS_SKIP.has(k)) d[k] = v === null || v === undefined ? '' : String(v);
    setDraft(d);
    setEditing(ex.recordId);
  };
  const save = () => {
    if (!target) return;
    const orig = target.rec as unknown as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(draft)) {
      const before = orig[k] === null || orig[k] === undefined ? '' : String(orig[k]);
      if (before === v) continue;
      patch[k] = v.trim() === '' ? null : typeof orig[k] === 'number' && Number.isFinite(Number(v)) ? Number(v) : typeof orig[k] === 'boolean' ? v === 'true' : v;
    }
    if (Object.keys(patch).length) onCorrect(target.domain, editing!, patch);
    setEditing(null);
  };

  return (
    <section className="panel" aria-label="Data quality" data-testid="data-quality">
      <h2>Source status and data quality</h2>
      {statusRows.length > 0 && (
        <table className="data" aria-label="Source status">
          <caption>Source reporting dates and freshness</caption>
          <thead><tr><th scope="col">Source</th><th scope="col">Reporting date</th><th scope="col">Freshness</th></tr></thead>
          <tbody>
            {statusRows.map((r) => (
              <tr key={r.sourceName}>
                <td>{r.sourceName}</td>
                <td>{r.reportingDate ? formatUsDate(r.reportingDate) : 'Unknown'}</td>
                <td>{r.warning ? <Status tone="amber" label={WARNING_LABEL} value={r.warning} /> : <Status tone="green" label="Within one calendar month" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="note" data-testid="exception-summary">
        Open exceptions: {summary.total} (blocking {summary.blocking}, unassigned severity {summary.unassigned}, warning {summary.warning}).
      </p>
      <div className="row"><Button primary onClick={onRetry}>Retry validation</Button></div>
      <DataTable<QualityException>
        caption="Data Quality Exceptions"
        rows={ws.exceptions}
        rowKey={(e) => e.id}
        empty="No exceptions"
        columns={[
          { header: 'Severity', cell: (e) => <Status tone={sevTone[e.severity]} label={sevLabel[e.severity]} /> },
          { header: 'Status', cell: (e) => e.status },
          { header: 'Rule', cell: (e) => e.rule },
          { header: 'Record', cell: (e) => e.recordId ?? e.sourceLoadId },
          { header: 'Reason', cell: (e) => e.reason },
          { header: 'Correction guidance', cell: (e) => e.correctionGuidance },
          { header: 'Detected', cell: (e) => e.detectedAt },
          { header: 'Owner', cell: (e) => e.owner ?? 'Owner pending' },
          { header: 'Disposition', cell: (e) => e.disposition ?? '—' },
          {
            header: 'Actions',
            cell: (e) =>
              e.status === 'open' ? (
                <>
                  {e.recordId && <Button small label={`Correct record for ${e.rule}`} onClick={() => startEdit(e)}>Correct</Button>}{' '}
                  <Button small label={`Disposition ${e.rule}`} onClick={() => onDispose(e.id, owner, disp)} disabled={!owner.trim() || !disp.trim()}>Disposition</Button>
                </>
              ) : null,
          },
        ]}
      />
      <div className="row">
        <label htmlFor="disp-owner">Disposition owner</label>
        <input id="disp-owner" value={owner} onChange={(e) => setOwner(e.target.value)} />
        <label htmlFor="disp-text">Disposition</label>
        <input id="disp-text" value={disp} onChange={(e) => setDisp(e.target.value)} />
      </div>
      {target && (
        <div className="panel" role="group" aria-label="Correct record">
          <h3>Correct {target.domain} record (creates a new linked version; the original is preserved)</h3>
          {Object.keys(draft).map((k) => (
            <div className="row" key={k}>
              <label htmlFor={`fld-${k}`}>{k}</label>
              <input id={`fld-${k}`} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            </div>
          ))}
          <Button primary onClick={save}>Save correction as new version</Button> <Button onClick={() => setEditing(null)}>Cancel</Button>
        </div>
      )}
    </section>
  );
}
