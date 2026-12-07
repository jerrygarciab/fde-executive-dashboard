import type { ReactNode } from 'react';
import { viewingText, type Scope } from '../app/scope';
import { ALL_LEVELS } from '../domains/detailQueries';
import { BackButton, Select } from './Controls';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
}

interface TableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** When given, the first cell holds a button so keyboard users can open the record. */
  onOpen?: (row: T) => void;
  openLabel?: (row: T) => string;
  empty?: string;
}

export function DataTable<T>({ caption, columns, rows, rowKey, onOpen, openLabel, empty = 'No data for selected scope' }: TableProps<T>) {
  return (
    <div className="table-wrap">
      <table className="data">
        <caption>{caption}</caption>
        <thead>
          <tr>{columns.map((c) => <th key={c.header} scope="col">{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={columns.length}>{empty}</td></tr>}
          {rows.map((r) => (
            <tr key={rowKey(r)} className={onOpen ? 'clickable' : undefined} onDoubleClick={onOpen ? () => onOpen(r) : undefined}>
              {columns.map((c, i) => (
                <td key={c.header}>
                  {i === 0 && onOpen ? (
                    <button type="button" className="link-btn" onClick={() => onOpen(r)} aria-label={openLabel ? openLabel(r) : 'Open record'}>{c.cell(r)}</button>
                  ) : (
                    c.cell(r)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ShellProps {
  title: string;
  scope: Scope;
  backTo: string;
  onBack: () => void;
  levels?: string[];
  level?: string;
  onLevel?: (l: string) => void;
  children: ReactNode;
  actions?: ReactNode;
}

export function DetailShell({ title, scope, backTo, onBack, levels, level, onLevel, children, actions }: ShellProps) {
  return (
    <div className="detail" data-testid="detail-view">
      <header className="detail-head">
        <BackButton onClick={onBack} to={backTo} />
        <h1>{title}</h1>
        <div className="viewing" aria-live="polite" data-testid="detail-viewing">{viewingText(scope)}</div>
        {levels && level !== undefined && onLevel && <Select id="level" label="Level" value={level} options={[ALL_LEVELS, ...levels]} onChange={onLevel} />}
        {actions}
      </header>
      {children}
    </div>
  );
}

export const dash = (v: unknown): string => (v === null || v === undefined || v === '' ? '—' : String(v));
