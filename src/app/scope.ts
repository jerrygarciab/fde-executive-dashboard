export const REGIONS = ['US', 'Canada', 'Mexico', 'LATAM'] as const;
export type Location = (typeof REGIONS)[number];
export const REGION_CHOICES = ['All Regions', ...REGIONS] as const;
export type RegionChoice = (typeof REGION_CHOICES)[number];

export const QUARTERS = ['FY27 Q1', 'FY27 Q2', 'FY27 Q3', 'FY27 Q4'] as const;
export type Quarter = (typeof QUARTERS)[number];

// Confirmed FY27 boundaries (September 1, 2026 to August 31, 2027).
export const QUARTER_RANGES: Record<Quarter, { start: string; end: string }> = {
  'FY27 Q1': { start: '2026-09-01', end: '2026-11-30' },
  'FY27 Q2': { start: '2026-12-01', end: '2027-02-28' },
  'FY27 Q3': { start: '2027-03-01', end: '2027-05-31' },
  'FY27 Q4': { start: '2027-06-01', end: '2027-08-31' },
};

export interface Scope {
  quarter: Quarter;
  region: RegionChoice;
}

export const quarterShort = (q: Quarter): string => q.replace('FY27 ', '');

export function quarterOfDate(isoDate: string | null | undefined): Quarter | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return null;
  const d = isoDate.slice(0, 10);
  for (const q of QUARTERS) {
    const r = QUARTER_RANGES[q];
    if (d >= r.start && d <= r.end) return q;
  }
  return null;
}

export function quarterOfPeriod(period: string | number | boolean | null | undefined): Quarter | null {
  if (typeof period !== 'string') return null;
  const m = /^(\d{4})-(\d{2})/.exec(period.trim());
  return m ? quarterOfDate(`${m[1]}-${m[2]}-01`) : null;
}

// Accepts "FY27 Q2", "Q2" or "2"; anything else is an invalid target quarter.
export function normalizeQuarter(v: unknown): Quarter | null {
  if (typeof v === 'number') v = String(v);
  if (typeof v !== 'string') return null;
  const m = /^\s*(?:FY\s*27\s*)?Q?([1-4])\s*$/i.exec(v);
  return m ? (`FY27 Q${m[1]}` as Quarter) : null;
}

export function quarterIndex(q: Quarter): number {
  return QUARTERS.indexOf(q);
}

export function viewingText(scope: Scope): string {
  return `Viewing: ${scope.quarter} · ${scope.region}`;
}

export type QuarterMode = 'snapshot' | 'future' | 'no-snapshot';

export interface SnapshotRef {
  id: string;
  reportingSnapshotDate: string;
}

export interface QuarterResolution {
  mode: QuarterMode;
  snapshot: SnapshotRef | null;
}

// Past/current quarter: its latest snapshot. Later quarter: targets and demand
// from the latest snapshot. Earlier quarter without a snapshot: unavailable.
export function resolveQuarter(quarter: Quarter, snapshots: SnapshotRef[]): QuarterResolution {
  const sorted = [...snapshots].sort((a, b) => a.reportingSnapshotDate.localeCompare(b.reportingSnapshotDate));
  const inQuarter = sorted.filter((s) => quarterOfDate(s.reportingSnapshotDate) === quarter);
  if (inQuarter.length) return { mode: 'snapshot', snapshot: inQuarter[inQuarter.length - 1]! };
  const latest = sorted[sorted.length - 1] ?? null;
  const latestQ = latest ? quarterOfDate(latest.reportingSnapshotDate) : null;
  if (latest && latestQ && quarterIndex(quarter) > quarterIndex(latestQ)) return { mode: 'future', snapshot: latest };
  return { mode: 'no-snapshot', snapshot: null };
}

export function defaultScope(snapshots: SnapshotRef[]): { scope: Scope; quarterDefaultPending: boolean } {
  const latest = [...snapshots].sort((a, b) => a.reportingSnapshotDate.localeCompare(b.reportingSnapshotDate)).pop();
  const q = latest ? quarterOfDate(latest.reportingSnapshotDate) : null;
  // With no published snapshot the quarter default remains an open decision.
  return { scope: { quarter: q ?? 'FY27 Q1', region: 'All Regions' }, quarterDefaultPending: !q };
}

// Level is offered only in detail views, never at Level 1.
export const LEVEL_FILTER_SCOPE = 'detail-only' as const;
