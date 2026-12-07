export const PENDING_DATE_TEXT = 'Definition pending' as const;

export interface UsedSource {
  sourceName: string;
  reportingDate: string | null | undefined;
}

export const isIsoDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Oldest reporting date among used sources; unknown if none used or any lacks a valid date. */
export function refreshDate(sources: UsedSource[]): string | null {
  if (!sources.length) return null;
  let oldest: string | null = null;
  for (const s of sources) {
    if (!isIsoDate(s.reportingDate)) return null;
    if (oldest === null || s.reportingDate < oldest) oldest = s.reportingDate;
  }
  return oldest;
}

export function formatUsDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${m}/${d}/${y}`;
}

export function refreshFooter(sources: UsedSource[]): string {
  const d = refreshDate(sources);
  return `Data Refresh As Of: ${d ? formatUsDate(d) : PENDING_DATE_TEXT}`;
}

const daysInMonth = (y: number, m1: number): number => new Date(Date.UTC(y, m1, 0)).getUTCDate();

/** Snapshot date minus one calendar month, clamped to the prior month's last day. */
export function oneCalendarMonthBefore(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  let py = y;
  let pm = m - 1;
  if (pm === 0) {
    pm = 12;
    py -= 1;
  }
  const day = Math.min(d, daysInMonth(py, pm));
  return `${py}-${String(pm).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export type SourceFreshness = 'fresh' | 'stale' | 'unknown';

/** Stale only when earlier than the one-month threshold; equality is not stale. */
export function sourceFreshness(reportingDate: string | null | undefined, snapshotDate: string): SourceFreshness {
  if (!isIsoDate(reportingDate) || !isIsoDate(snapshotDate)) return 'unknown';
  return reportingDate < oneCalendarMonthBefore(snapshotDate) ? 'stale' : 'fresh';
}

export interface SourceStatusRow {
  sourceName: string;
  reportingDate: string | null;
  freshness: SourceFreshness;
  warning: string | null;
}

export function sourceStatusRows(sources: UsedSource[], snapshotDate: string): SourceStatusRow[] {
  return sources.map((s) => {
    const freshness = sourceFreshness(s.reportingDate, snapshotDate);
    const date = isIsoDate(s.reportingDate) ? s.reportingDate : null;
    const warning =
      freshness === 'stale'
        ? `Stale source: reporting date ${formatUsDate(date!)} is more than one calendar month before the snapshot; owner review required.`
        : freshness === 'unknown'
          ? 'Reporting date unknown; owner review required.'
          : null;
    return { sourceName: s.sourceName, reportingDate: date, freshness, warning };
  });
}
