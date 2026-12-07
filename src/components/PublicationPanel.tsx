import { useState } from 'react';
import type { Candidate } from '../data/exportHistory';
import type { VerifyOutcome } from '../data/verifyArchive';
import type { HistoryBundle } from '../data/historySchemas';
import type { VerificationStatus } from '../data/restoreHistory';
import type { PublicationDecision } from '../domains/publication';
import { BLOCKED_LABEL, REFRESH_FAILED_LABEL, WARNING_LABEL } from '../domains/metricState';
import { Button } from './Controls';
import { Status } from './Status';

export interface ArchiveView {
  bundle: HistoryBundle;
  fingerprint: string;
  verification: VerificationStatus;
}

export interface CandidateState {
  candidate: Candidate;
  exported: boolean;
  outcome: VerifyOutcome | null;
}

interface Props {
  decision: PublicationDecision;
  snapshotDate: string;
  onSnapshotDate: (d: string) => void;
  priorBundleId: string | null;
  headInput: string;
  onHeadInput: (v: string) => void;
  headNote: string | null;
  onCreateCandidate: () => void;
  candidate: CandidateState | null;
  onExport: () => void;
  onVerifyFile: (file: File) => void;
  verified: ArchiveView | null;
  share: ArchiveView | null;
  shareMessage: string | null;
  onShare: (file: File, record: string) => void;
  refreshFailed: boolean;
}

export const SHARE_REVIEW_TEXT =
  'Selecting an archive does not approve it, create a filtered package or send it. Every item in the archive and the HTML (including prior snapshots, original and invalid records, exceptions, free text and metadata) must be necessary and approved for the full audience before distribution.';

export function PublicationPanel(p: Props) {
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [shareFile, setShareFile] = useState<File | null>(null);
  const [shareRecord, setShareRecord] = useState('');
  const d = p.decision;
  const c = p.candidate;
  const outcome = c?.outcome;
  return (
    <section className="panel" aria-label="Publication" data-testid="publication-panel">
      <h2>Publication and archive</h2>
      {p.refreshFailed && <div className="banner warning" role="status">{REFRESH_FAILED_LABEL}</div>}
      <div className="row">
        {d.eligible ? <Status tone="green" label="Eligible to publish" /> : <Status tone="red" label={BLOCKED_LABEL} />}
        {d.warnings.length > 0 && <Status tone="amber" label={WARNING_LABEL} />}
      </div>
      {d.blockers.length > 0 && <ul aria-label="Publication blockers">{d.blockers.map((b) => <li key={b}>{b}</li>)}</ul>}
      {d.warnings.length > 0 && <ul aria-label="Publication warnings">{d.warnings.map((b) => <li key={b}>{b}</li>)}</ul>}
      <div className="row">
        <label htmlFor="snapshot-date">Snapshot date</label>
        <input id="snapshot-date" type="date" value={p.snapshotDate} onChange={(e) => p.onSnapshotDate(e.target.value)} />
      </div>
      {p.priorBundleId && (
        <div className="row">
          <label htmlFor="head-confirm">Independently confirmed current archive head bundle ID</label>
          <input id="head-confirm" value={p.headInput} onChange={(e) => p.onHeadInput(e.target.value)} placeholder={p.priorBundleId} />
        </div>
      )}
      {p.headNote && <div className="banner blocked" role="alert">{p.headNote}</div>}
      <div className="row"><Button primary onClick={p.onCreateCandidate} disabled={!d.eligible}>Create publication candidate</Button></div>

      {c && (
        <div className="panel" data-testid="candidate">
          <h3>Candidate {c.candidate.bundle.bundleId}</h3>
          <p className="note">
            Prior bundle: {c.candidate.bundle.priorBundleId ?? 'none'} · content identity {c.candidate.bundle.contentIdentity} · file SHA-256 {c.candidate.fingerprint}
          </p>
          <p data-testid="archive-state">
            {outcome?.status === 'verified' ? <Status tone="green" label="Archive verified" /> : <Status tone="amber" label={c.exported ? 'Export unverified - reimport the saved file to verify' : 'Not exported'} />}
          </p>
          <div className="row"><Button primary onClick={p.onExport}>Export history JSON</Button></div>
          <div className="row">
            <label htmlFor="reimport-file">Select the saved file to verify</label>
            <input id="reimport-file" type="file" accept=".json,application/json" onChange={(e) => setVerifyFile(e.target.files?.[0] ?? null)} />
            <Button disabled={!verifyFile} onClick={() => verifyFile && p.onVerifyFile(verifyFile)}>Verify saved file</Button>
          </div>
          {outcome?.status === 'unverified' && (
            <div className="banner blocked" role="alert" data-testid="verify-failure">
              Archive not verified. {outcome.reasons.join(' ')}
            </div>
          )}
          {outcome?.status === 'verified' && (
            <div>
              <label htmlFor="verification-record">Verification record - retain this separately from the archive (displaying it does not prove it was saved)</label>
              <textarea id="verification-record" readOnly rows={7} value={outcome.recordText} />
              <Button small onClick={() => void navigator.clipboard?.writeText(outcome.recordText)}>Copy verification record</Button>
            </div>
          )}
        </div>
      )}

      <div className="panel" data-testid="verified-publication">
        <h3>Verified publication</h3>
        {p.verified ? (
          <p>
            Bundle <b>{p.verified.bundle.bundleId}</b> · {p.verified.bundle.snapshots.length} snapshot(s) · <Status tone="green" label="Verified" />
          </p>
        ) : (
          <p className="pending">Verified publication unavailable.</p>
        )}
      </div>

      <div className="panel" data-testid="share-panel">
        <h3>Select a complete verified archive to share</h3>
        <div className="row">
          <label htmlFor="share-file">Archive to share</label>
          <input id="share-file" type="file" accept=".json,application/json" onChange={(e) => setShareFile(e.target.files?.[0] ?? null)} />
        </div>
        <div className="row">
          <label htmlFor="share-record">Its verification record</label>
          <textarea id="share-record" rows={3} value={shareRecord} onChange={(e) => setShareRecord(e.target.value)} />
        </div>
        <Button disabled={!shareFile} onClick={() => shareFile && p.onShare(shareFile, shareRecord)}>Select for sharing</Button>
        {p.shareMessage && <div className="banner blocked" role="alert">{p.shareMessage}</div>}
        {p.share && p.share.verification.status === 'verified' && (
          <p data-testid="share-selection">
            <Status tone="green" label="Verified share selection" /> Bundle {p.share.bundle.bundleId}, SHA-256 {p.share.fingerprint}.
          </p>
        )}
        <p className="note">{SHARE_REVIEW_TEXT}</p>
      </div>
    </section>
  );
}
