import { useState } from 'react';
import type { SourceLoad } from '../data/sourceSchemas';
import { Button } from './Controls';
import { METADATA_SHEET, SHEET_TEMPLATES } from '../data/excelTemplates';
import { SOURCE_NAMES } from '../data/sourceSchemas';
import { downloadTemplate } from '../data/templateWorkbook';

export interface Message {
  id: number;
  kind: 'error' | 'success' | 'info';
  text: string;
  guidance?: string;
}

interface Props {
  onSources: (files: File[]) => void;
  onArchive: (file: File, verificationText: string) => void;
  messages: Message[];
  loads: SourceLoad[];
}

export function MessageList({ messages }: { messages: Message[] }) {
  return (
    <div aria-live="polite" data-testid="messages">
      {messages.map((m) => (
        <div key={m.id} role={m.kind === 'error' ? 'alert' : 'status'} className={`banner ${m.kind === 'error' ? 'blocked' : m.kind === 'success' ? 'ok' : 'info'}`}>
          {m.kind === 'error' ? '⚠ ' : m.kind === 'success' ? '✔ ' : 'ⓘ '}
          {m.text}
          {m.guidance && <span className="reason"> {m.guidance}</span>}
        </div>
      ))}
    </div>
  );
}

export function ExcelGuide() {
  return (
    <details className="guide" open data-testid="excel-guide">
      <summary>Expected Excel format (one .xlsx per source)</summary>
      <p className="note">
        Each workbook needs a <b>{METADATA_SHEET}</b> sheet with two columns (Key, Value) containing <b>Source Name</b> (one of: {SOURCE_NAMES.join('; ')}),{' '}
        <b>Template Version</b> (1) and <b>Reporting Date</b> (YYYY-MM-DD). Then one data sheet per record group; row 1 holds the headers below. <b>*</b> = required.
        Blank cells are treated as missing, never zero.
      </p>
      <div className="row" role="group" aria-label="Download blank templates">
        {SOURCE_NAMES.map((s) => (
          <Button key={s} small onClick={() => void downloadTemplate(s)} label={`Download blank template for ${s}`}>
            ⬇ Blank template: {s}
          </Button>
        ))}
      </div>
      {SHEET_TEMPLATES.map((t) => (
        <div key={t.sheet} className="guide-sheet">
          <h4>
            Sheet “{t.sheet}” <span className="note">({t.source})</span>
          </h4>
          <ul>
            {t.columns.map((c) => (
              <li key={c.header}>
                <b>{c.header}</b>
                {c.required ? ' *' : ''}
                {c.note ? <span className="note"> — {c.note}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  );
}

export function UploadPanel({ onSources, onArchive, messages, loads }: Props) {
  const [archive, setArchive] = useState<File | null>(null);
  const [record, setRecord] = useState('');
  return (
    <section className="panel" aria-label="Upload" data-testid="upload-panel">
      <h2>Upload</h2>
      <p className="note">Files are read locally from the files you select. Nothing is uploaded, fetched or sent. A first import needs no archive or verification record.</p>
      <ExcelGuide />
      <div className="row">
        <label htmlFor="source-files">Excel source files (.xlsx) or normalized source JSON</label>
        <input
          id="source-files"
          type="file"
          multiple
          accept=".xlsx,.json"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) onSources(files);
            e.target.value = '';
          }}
        />
      </div>
      <fieldset>
        <legend>Existing JSON history archive</legend>
        <div className="row">
          <label htmlFor="archive-file">History archive (.json)</label>
          <input id="archive-file" type="file" accept=".json,application/json" onChange={(e) => setArchive(e.target.files?.[0] ?? null)} />
        </div>
        <div className="row">
          <label htmlFor="verification-text">Verification record (JSON text retained separately; optional)</label>
          <textarea id="verification-text" rows={4} value={record} onChange={(e) => setRecord(e.target.value)} />
        </div>
        <Button primary disabled={!archive} onClick={() => archive && onArchive(archive, record)}>Open archive</Button>
      </fieldset>
      <MessageList messages={messages} />
      {loads.length > 0 && (
        <table className="data" aria-label="Loaded sources">
          <caption>Sources loaded in this session</caption>
          <thead><tr><th scope="col">Source</th><th scope="col">File</th><th scope="col">Reporting date</th><th scope="col">Status</th><th scope="col">Records</th><th scope="col">Issues</th></tr></thead>
          <tbody>
            {loads.map((l) => (
              <tr key={l.id}>
                <td>{l.sourceName}</td><td>{l.sourceFileId}</td><td>{l.reportingDate ?? 'Unknown'}</td><td>{l.sourceStatus}</td><td>{l.validationResult.recordCount}</td>
                <td>{l.validationResult.issues.join(' ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
