import type { HistoryBundle } from '../data/historySchemas';
import { quarterOfDate, type RegionChoice } from '../app/scope';
import type { Population } from './growth';
import type { ScopedMetrics } from './scopedMetrics';
import { scopeKey } from './scopedMetrics';
import type { MV } from './metricState';

export type SeriesPoint =
  | { period: string; status: 'point'; snapshotId: string; snapshotDate: string; total: number; fde: number; ai: number }
  | { period: string; status: 'pending' | 'empty'; snapshotId: string; snapshotDate: string; label: string }
  | { period: string; status: 'missing' };

const monthOf = (d: string): string => d.slice(0, 7);

function nextMonth(p: string): string {
  const [y, m] = p.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

/** Monthly population series for a region; months without a snapshot are explicit gaps, never zero. */
export function populationSeries(bundle: HistoryBundle, region: RegionChoice): SeriesPoint[] {
  const snaps = [...bundle.snapshots].filter((s) => s.publicationState === 'published').sort((a, b) => a.reportingSnapshotDate.localeCompare(b.reportingSnapshotDate));
  if (!snaps.length) return [];
  const byMonth = new Map<string, (typeof snaps)[number]>();
  for (const s of snaps) byMonth.set(monthOf(s.reportingSnapshotDate), s);
  const first = monthOf(snaps[0]!.reportingSnapshotDate);
  const last = monthOf(snaps[snaps.length - 1]!.reportingSnapshotDate);
  const out: SeriesPoint[] = [];
  for (let p = first; p <= last; p = nextMonth(p)) {
    const s = byMonth.get(p);
    if (!s) {
      out.push({ period: p, status: 'missing' });
      continue;
    }
    const q = quarterOfDate(s.reportingSnapshotDate);
    const m = q ? ((s.scopedMetrics[scopeKey(q, region)] as ScopedMetrics | undefined)?.growth.population as MV<Population> | undefined) : undefined;
    if (!m) out.push({ period: p, status: 'missing' });
    else if (m.state === 'ok') out.push({ period: p, status: 'point', snapshotId: s.id, snapshotDate: s.reportingSnapshotDate, total: m.value.total, fde: m.value.fde, ai: m.value.ai });
    else if (m.state === 'pending') out.push({ period: p, status: 'pending', snapshotId: s.id, snapshotDate: s.reportingSnapshotDate, label: m.label });
    else if (m.state === 'empty') out.push({ period: p, status: 'empty', snapshotId: s.id, snapshotDate: s.reportingSnapshotDate, label: m.label });
    else out.push({ period: p, status: 'missing' });
  }
  return out;
}
