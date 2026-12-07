import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../styles/base.css';
import '../styles/dashboard.css';
import '../styles/panels.css';
import { parseWorkbook } from '../data/excelAdapter';
import { triggerDownload } from '../data/exportHistory';
import type { HistoryBundle, Snapshot } from '../data/historySchemas';
import { parsePolicyDocument, parseSourceDocument, readSelectedFile } from '../data/localJsonAdapter';
import { correctRecord, disposeException, setTrainingMembership } from '../data/recordVersions';
import { restoreArchive, type VerificationStatus } from '../data/restoreHistory';
import { addDocument, decide, defaultSnapshotDate, newWorkingSet, publishCandidate, validate, type WorkingSet } from '../data/session';
import { recordsOfSnapshot } from '../data/historyLookup';
import { checkArchiveHead, verifyReimport } from '../data/verifyArchive';
import { emptyPolicy } from '../data/governanceSchemas';
import { emptyRecords, type Records } from '../data/domainSchemas';
import type { DomainName } from '../data/sourceSchemas';
import { blankScoped, scopeKey, type ScopedMetrics } from '../domains/scopedMetrics';
import { na, pending, REFRESH_FAILED_LABEL, WARNING_LABEL } from '../domains/metricState';
import { snapshotRecords } from '../domains/publication';
import { ExecutiveDashboard } from './ExecutiveDashboard';
import { DetailRouter } from './DetailRouter';
import { openSection, type Nav } from './navigation';
import { defaultScope, resolveQuarter, type Scope } from './scope';
import { Button } from '../components/Controls';
import { DataQualityPanel } from '../components/DataQualityPanel';
import { MetricProvenance } from '../components/MetricProvenance';
import { PublicationPanel, type ArchiveView, type CandidateState } from '../components/PublicationPanel';
import { UploadPanel, type Message } from '../components/UploadPanel';
import type { MembershipEditing } from '../components/TrainingDetail';
import { definitionsFor } from '../data/session';

interface Inspection {
  bundle: HistoryBundle;
  reason: string;
}

const nowIso = () => new Date().toISOString();

function jsonKind(bytes: Uint8Array): string | null {
  try {
    const o = JSON.parse(new TextDecoder().decode(bytes)) as { kind?: unknown };
    return typeof o?.kind === 'string' ? o.kind : null;
  } catch {
    return null;
  }
}

export function App() {
  const [scope, setScope] = useState<Scope>({ quarter: 'FY27 Q1', region: 'All Regions' });
  const [nav, setNav] = useState<Nav>({ level: 'executive' });
  const [page, setPage] = useState<'dashboard' | 'tools'>('dashboard');
  const [ws, setWs] = useState<WorkingSet>(() => newWorkingSet(emptyPolicy()));
  const [verified, setVerified] = useState<ArchiveView | null>(null);
  const [headConfirmedId, setHeadConfirmedId] = useState<string | null>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [candidate, setCandidate] = useState<CandidateState | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [snapshotDate, setSnapshotDate] = useState('');
  const [headInput, setHeadInput] = useState('');
  const [headNote, setHeadNote] = useState<string | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [share, setShare] = useState<ArchiveView | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const msgId = useRef(0);

  const notify = useCallback((kind: Message['kind'], text: string, guidance?: string) => {
    setMessages((m) => [...m.slice(-5), { id: ++msgId.current, kind, text, guidance }]);
  }, []);

  // The verified publication is authoritative; an unverified archive is shown only when none exists.
  const view = verified ? { bundle: verified.bundle, unverified: false } : inspection ? { bundle: inspection.bundle, unverified: true } : null;
  const viewId = view?.bundle.bundleId ?? null;

  useEffect(() => {
    if (view) setScope(defaultScope(view.bundle.snapshots).scope);
    // Only reapply the default when a different archive becomes the displayed one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewId]);

  const onSources = useCallback(
    async (files: File[]) => {
      let next = ws;
      for (const f of files) {
        const read = await readSelectedFile(f);
        if (!read.ok) {
          notify('error', `${f.name}: ${read.error.message}`, read.error.guidance);
          continue;
        }
        // An .xlsx is a zip container, so the file signature also identifies it when the extension is lost.
        const isXlsx = /\.xlsx$/i.test(f.name) || (read.value[0] === 0x50 && read.value[1] === 0x4b);
        if (isXlsx) {
          const res = await parseWorkbook(f, f.name, nowIso());
          if (!res.ok) notify('error', `${f.name}: ${res.error.message}`, res.error.guidance);
          else {
            next = addDocument(next, res.value);
            notify('success', `${f.name}: loaded ${res.value.sourceLoad.validationResult.recordCount} records from ${res.value.sourceLoad.sourceName}.`, res.value.sourceLoad.validationResult.issues.join(' '));
          }
        } else if (jsonKind(read.value) === 'policy') {
          const res = parsePolicyDocument(read.value);
          if (!res.ok) notify('error', `${f.name}: ${res.error.message}`, res.error.guidance);
          else {
            next = { ...next, policy: res.value };
            notify('success', `${f.name}: approved configuration loaded.`);
          }
        } else {
          const res = parseSourceDocument(read.value);
          if (!res.ok) notify('error', `${f.name}: ${res.error.message}`, res.error.guidance);
          else {
            next = addDocument(next, res.value);
            notify('success', `${f.name}: loaded ${res.value.sourceLoad.validationResult.recordCount} records.`);
          }
        }
      }
      const date = snapshotDate || defaultSnapshotDate(next.loads) || '';
      if (!snapshotDate && date) setSnapshotDate(date);
      setWs(validate(next, date || null, nowIso()));
    },
    [ws, snapshotDate, notify],
  );

  const onArchive = useCallback(
    async (file: File, verificationText: string) => {
      const read = await readSelectedFile(file);
      if (!read.ok) return notify('error', read.error.message, read.error.guidance);
      const res = await restoreArchive(read.value, verificationText);
      if (!res.ok) return notify('error', `${file.name}: ${res.error.message}`, res.error.guidance);
      const { bundle, fingerprint, verification } = res.archive;
      if (verification.status === 'verified') {
        setVerified({ bundle, fingerprint, verification });
        setHeadConfirmedId(null);
        setInspection(null);
        // Adopt the archive's approved configuration unless the user already supplied one.
        setWs((w) => (JSON.stringify(w.policy) === JSON.stringify(emptyPolicy()) ? { ...w, policy: bundle.policy } : w));
        notify('success', `Archive ${bundle.bundleId} restored as verified. A matching record does not establish that it is the current archive head.`);
      } else {
        setInspection({ bundle, reason: verification.reason });
        notify('info', `Archive ${bundle.bundleId} opened for read-only inspection as unverified: ${verification.reason}`);
      }
    },
    [notify],
  );

  const onRetry = useCallback(() => {
    setWs((w) => validate(w, snapshotDate || null, nowIso()));
  }, [snapshotDate]);

  const onCorrect = useCallback(
    (domain: DomainName, uid: string, patch: Record<string, unknown>) => {
      const r = correctRecord(ws.records, domain, uid, patch, { effectiveDate: snapshotDate || new Date().toISOString().slice(0, 10), loadTimestamp: nowIso() });
      if (!r.ok) return notify('error', r.error);
      setWs(validate({ ...ws, records: r.records }, snapshotDate || null, nowIso()));
      notify('success', 'Correction saved as a new linked version and validation was retried.');
    },
    [ws, snapshotDate, notify],
  );

  const onDispose = useCallback((id: string, owner: string, disposition: string) => {
    setWs((w) => ({ ...w, exceptions: disposeException(w.exceptions, id, owner.trim(), disposition.trim()) }));
  }, []);

  const decision = useMemo(() => decide(ws), [ws]);

  const onCreateCandidate = useCallback(async () => {
    const priorBundle = verified?.bundle ?? null;
    const confirmed = headConfirmedId ?? (headInput.trim() || null);
    const head = checkArchiveHead(priorBundle?.bundleId ?? null, confirmed);
    if (!head.ok) {
      setHeadNote(head.reason);
      setRefreshFailed(!!priorBundle);
      return;
    }
    setHeadNote(null);
    const date = snapshotDate;
    if (!date) return notify('error', 'Choose a snapshot date before publishing.');
    const existing = new Set(priorBundle?.snapshots.map((s) => s.id) ?? []);
    let id = `snapshot-${date}`;
    for (let i = 2; existing.has(id); i++) id = `snapshot-${date}-r${i}`;
    const res = await publishCandidate({ ws, snapshotDate: date, snapshotId: id, now: nowIso(), prior: priorBundle });
    setWs(res.ws);
    if (!res.ok) {
      setRefreshFailed(!!priorBundle);
      notify('error', 'Publication blocked.', res.decision.blockers.join(' '));
      return;
    }
    setRefreshFailed(false);
    setCandidate({ candidate: res.candidate, exported: false, outcome: null });
    setInspection({ bundle: res.candidate.bundle, reason: 'Candidate awaiting archive verification' });
    notify('info', `Candidate ${res.candidate.bundle.bundleId} created. Export it, save the file, then reimport it to verify.`);
  }, [verified, headConfirmedId, headInput, snapshotDate, ws, notify]);

  const onExport = useCallback(() => {
    if (!candidate) return;
    triggerDownload(candidate.candidate);
    setCandidate({ ...candidate, exported: true });
    notify('info', 'Export requested. This is not proof of durable storage; reimport the saved file to verify.');
  }, [candidate, notify]);

  const onVerifyFile = useCallback(
    async (file: File) => {
      if (!candidate) return;
      const read = await readSelectedFile(file);
      const outcome = await verifyReimport(candidate.candidate, read.ok ? read.value : null);
      setCandidate({ ...candidate, outcome });
      if (outcome.status === 'verified') {
        setVerified({ bundle: candidate.candidate.bundle, fingerprint: candidate.candidate.fingerprint, verification: { status: 'verified', record: outcome.record } as VerificationStatus });
        setHeadConfirmedId(candidate.candidate.bundle.bundleId);
        setInspection(null);
        setRefreshFailed(false);
        setWs((w) => ({ ...w, loads: [], records: emptyRecords(), exceptions: [] }));
        notify('success', 'Archive verified. Retain the verification record separately from the archive.');
      }
    },
    [candidate, notify],
  );

  const onShare = useCallback(
    async (file: File, record: string) => {
      setShare(null);
      setShareMessage(null);
      const read = await readSelectedFile(file);
      if (!read.ok) return setShareMessage(read.error.message);
      const res = await restoreArchive(read.value, record);
      if (!res.ok) return setShareMessage(res.error.message);
      if (res.archive.verification.status !== 'verified') return setShareMessage(`Not a verified share selection: ${res.archive.verification.reason}`);
      setShare(res.archive);
    },
    [],
  );

  // ---- Display selection ---------------------------------------------------
  const snapshots: Snapshot[] = view ? view.bundle.snapshots.filter((s) => s.publicationState === 'published') : [];
  const res = resolveQuarter(scope.quarter, snapshots);
  const snapshot = res.snapshot ? snapshots.find((s) => s.id === res.snapshot!.id)! : null;
  const metrics: ScopedMetrics = snapshot
    ? ((snapshot.scopedMetrics[scopeKey(scope.quarter, scope.region)] as ScopedMetrics | undefined) ??
      blankScoped(scope.quarter, scope.region, na('No metrics were published for this scope.')))
    : blankScoped(scope.quarter, scope.region, view ? na('No published snapshot for the selected quarter.') : pending('Source to be confirmed', 'No published archive is loaded. Open data owner tools to import sources or select an archive.'));
  const records: Records | null = view && snapshot ? recordsOfSnapshot(view.bundle, snapshot.id) : null;

  const trainingForEditing = useMemo(() => snapshotRecords(ws.records, ws.loads).training, [ws]);
  const membership: MembershipEditing | undefined = ws.loads.length
    ? {
        records: trainingForEditing,
        onChange: (uid, member, approver) => {
          const r = setTrainingMembership(ws.records, uid, member, approver, { effectiveDate: snapshotDate || new Date().toISOString().slice(0, 10), loadTimestamp: nowIso() });
          if (!r.ok) return r.error;
          setWs(validate({ ...ws, records: r.records }, snapshotDate || null, nowIso()));
          return null;
        },
      }
    : undefined;

  const statusChips = (
    <>
      {view?.unverified && <span className="state-chip info" role="status">ⓘ Unverified archive: read-only inspection</span>}
      {refreshFailed && <span className="state-chip warning" role="status">⚠ {REFRESH_FAILED_LABEL}</span>}
      {snapshot && snapshot.qualitySummary.warning > 0 && <span className="state-chip warning" role="status">◆ {WARNING_LABEL}</span>}
    </>
  );

  const toolbar = <Button onClick={() => setPage('tools')} label="Open data owner tools">Data owner tools</Button>;

  if (page === 'tools') {
    return (
      <div className="tools" data-testid="tools-page">
        <header className="tools-head">
          <Button onClick={() => setPage('dashboard')} label="Back to Executive Dashboard">← Back to Executive Dashboard</Button>
          <h1>Data owner tools</h1>
          {statusChips}
        </header>
        <UploadPanel onSources={(f) => void onSources(f)} onArchive={(f, t) => void onArchive(f, t)} messages={messages} loads={ws.loads} />
        <DataQualityPanel ws={ws} snapshotDate={snapshotDate || null} onRetry={onRetry} onCorrect={onCorrect} onDispose={onDispose} />
        <PublicationPanel
          decision={decision}
          snapshotDate={snapshotDate}
          onSnapshotDate={setSnapshotDate}
          priorBundleId={verified && headConfirmedId !== verified.bundle.bundleId ? verified.bundle.bundleId : null}
          headInput={headInput}
          onHeadInput={setHeadInput}
          headNote={headNote}
          onCreateCandidate={() => void onCreateCandidate()}
          candidate={candidate}
          onExport={onExport}
          onVerifyFile={(f) => void onVerifyFile(f)}
          verified={verified}
          share={share}
          shareMessage={shareMessage}
          onShare={(f, r) => void onShare(f, r)}
          refreshFailed={refreshFailed}
        />
        {view && snapshot && <MetricProvenance definitions={snapshot.definitions} refreshDate={snapshot.refreshDate} />}
        {!snapshot && ws.loads.length > 0 && <MetricProvenance definitions={definitionsFor(ws)} refreshDate={null} />}
      </div>
    );
  }

  if (nav.level !== 'executive' && view && snapshot && records) {
    return (
      <div className="detail-page">
        <DetailRouter nav={nav} setNav={setNav} scope={scope} bundle={view.bundle} snapshot={snapshot} records={records} policy={view.bundle.policy} membership={membership} />
      </div>
    );
  }

  return (
    <ExecutiveDashboard
      scope={scope}
      onScope={setScope}
      metrics={metrics}
      usedSources={snapshot?.usedSources ?? []}
      status={statusChips}
      toolbar={toolbar}
      onOpenSection={(s) => view && snapshot && setNav(openSection(s))}
      onSelectTraining={(sel) => view && snapshot && setNav(openSection('training', { trainingLocation: sel.location, trainingStage: sel.stage }))}
    />
  );
}
