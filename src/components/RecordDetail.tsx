import type { AnyRecord, Records } from '../data/domainSchemas';
import type { HistoryBundle } from '../data/historySchemas';
import { versionsOf } from '../data/historyLookup';
import type { DomainName } from '../data/sourceSchemas';
import { DOMAINS } from '../data/sourceSchemas';
import { s } from '../domains/common';
import { BackButton } from './Controls';
import { DataTable, dash } from './DetailParts';

const PROVENANCE = ['sourceRecordId', 'sourceId', 'snapshotId', 'reportingDate', 'loadTimestamp', 'effectiveDate', 'expirationDate', 'isCurrent', 'recordUid', 'lineageId', 'version', 'supersedesUid'] as const;

export function findRecord(records: Records, domain: string, uid: string): AnyRecord | undefined {
  if (!(DOMAINS as readonly string[]).includes(domain)) return undefined;
  return (records[domain as DomainName] as AnyRecord[]).find((r) => r.recordUid === uid);
}

interface Props {
  bundle: HistoryBundle;
  records: Records;
  domain: string;
  uid: string;
  backTo: string;
  onBack: () => void;
  scopeText: string;
}

/** A record with its business fields, full provenance and every retained version. */
export function RecordDetail({ bundle, records, domain, uid, backTo, onBack, scopeText }: Props) {
  const rec = findRecord(records, domain, uid) ?? findRecord(bundle.recordVersions, domain, uid);
  if (!rec) {
    return (
      <div className="detail" data-testid="record-detail">
        <BackButton onClick={onBack} to={backTo} />
        <p className="banner warning">Record {uid} was not found in this snapshot.</p>
      </div>
    );
  }
  const r = rec as unknown as Record<string, unknown>;
  const fields = Object.keys(r).filter((k) => !(PROVENANCE as readonly string[]).includes(k));
  const versions = versionsOf(bundle, domain as DomainName, (rec.lineageId ?? rec.recordUid)!);
  return (
    <div className="detail" data-testid="record-detail">
      <header className="detail-head">
        <BackButton onClick={onBack} to={backTo} />
        <h1>{domain} record</h1>
        <div className="viewing" aria-live="polite">{scopeText}</div>
      </header>
      <div className="detail-grid">
        <DataTable caption="Fields" columns={[{ header: 'Field', cell: (k: string) => k }, { header: 'Value', cell: (k) => dash(s(r[k]) ?? (typeof r[k] === 'boolean' ? String(r[k]) : null)) }]} rows={fields} rowKey={(k) => k} />
        <DataTable caption="Provenance" columns={[{ header: 'Field', cell: (k: string) => k }, { header: 'Value', cell: (k) => dash(s(r[k]) ?? (typeof r[k] === 'boolean' ? String(r[k]) : null)) }]} rows={[...PROVENANCE]} rowKey={(k) => k} />
      </div>
      <DataTable
        caption="Retained versions (originally reported records are never overwritten)"
        rows={versions}
        rowKey={(v) => v.recordUid!}
        columns={[
          { header: 'Version', cell: (v) => v.version ?? 1 },
          { header: 'Record', cell: (v) => v.recordUid },
          { header: 'Effective', cell: (v) => dash(v.effectiveDate) },
          { header: 'Expired', cell: (v) => dash(v.expirationDate) },
          { header: 'Current', cell: (v) => (v.isCurrent === false ? 'No' : 'Yes') },
          { header: 'Reporting date', cell: (v) => dash(v.reportingDate) },
        ]}
      />
    </div>
  );
}
