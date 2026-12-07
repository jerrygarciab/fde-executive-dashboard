import type { KeyboardEvent, ReactNode } from 'react';

export interface SectionFrameProps {
  title: string;
  detailLabel: string;
  onOpen: () => void;
  children: ReactNode;
  testId: string;
}

// Enter or double-click opens detail; the visible Detail control is the explicit entry point.
export function SectionFrame({ title, detailLabel, onOpen, children, testId }: SectionFrameProps) {
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' && e.target === e.currentTarget) onOpen();
  };
  return (
    <section
      className="section"
      data-testid={testId}
      tabIndex={0}
      role="group"
      aria-label={`${title}. Press Enter or double-click to open ${detailLabel}`}
      onDoubleClick={onOpen}
      onKeyDown={onKey}
    >
      <header className="section-head">
        <h2>{title}</h2>
        <button type="button" className="detail-link" onClick={onOpen} aria-label={`Open ${detailLabel}`}>
          Detail <span aria-hidden="true">›</span>
        </button>
      </header>
      <div className="section-body">{children}</div>
    </section>
  );
}

export interface Segment {
  label: string;
  value: number;
  className: string;
}

export function StackedBar({ segments, caption }: { segments: Segment[]; caption: string }) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  const text = `${caption}: ${segments.map((s) => `${s.label} ${s.value}`).join(', ')}`;
  return (
    <div className="bar" role="img" aria-label={text} title={text}>
      {total > 0 ? segments.filter((s) => s.value > 0).map((s) => <span key={s.label} className={`seg ${s.className}`} style={{ flex: s.value }} />) : <span className="seg none" style={{ flex: 1 }} />}
    </div>
  );
}
