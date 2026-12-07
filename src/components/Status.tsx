import type { ReactNode } from 'react';
import type { MV } from '../domains/metricState';

export type Tone = 'green' | 'amber' | 'red' | 'neutral';

const ICONS: Record<Tone, string> = { green: '✔', amber: '◆', red: '⚠', neutral: '•' };

// Every status carries an icon and a text label as well as its colour.
export function Status({ tone, label, value, icon }: { tone: Tone; label: string; value?: ReactNode; icon?: string }) {
  return (
    <span className={`status ${tone}`}>
      <span className="icon" aria-hidden="true">{icon ?? ICONS[tone]}</span>
      <span>{label}</span>
      {value !== undefined && <span>{value}</span>}
    </span>
  );
}

export function Value<T>({ mv, fmt = (x) => String(x), showReason = false }: { mv: MV<T>; fmt?: (x: T) => ReactNode; showReason?: boolean }) {
  switch (mv.state) {
    case 'ok':
      return <>{fmt(mv.value)}</>;
    case 'pending':
      return (
        <span className="pending" title={mv.reason}>
          <span className="icon" aria-hidden="true">ⓘ</span>
          {mv.label}
          {showReason && <span className="reason">{mv.reason}</span>}
        </span>
      );
    case 'na':
      return (
        <span className="na" title={mv.reason}>
          N/A
          {showReason && <span className="reason">{mv.reason}</span>}
        </span>
      );
    case 'empty':
      return <span className="pending">{mv.label}</span>;
  }
}

export const money = (n: number): string => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
export const signedMoney = (n: number): string => (n > 0 ? '+' : '') + money(n);
export const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));
export const pct = (n: number): string => `${Math.round(n)}%`;

export function textOf<T>(mv: MV<T>, fmt: (x: T) => string = String): string {
  return mv.state === 'ok' ? fmt(mv.value) : mv.state === 'pending' ? mv.label : mv.state === 'na' ? 'N/A' : mv.label;
}
