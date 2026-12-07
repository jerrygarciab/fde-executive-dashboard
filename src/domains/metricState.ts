import type { Policy } from '../data/governanceSchemas';

export type PendingLabel = 'Definition pending' | 'Classification mapping pending' | 'Source to be confirmed';
export const EMPTY_LABEL = 'No data for selected scope' as const;
export const WARNING_LABEL = 'Data quality warning' as const;
export const BLOCKED_LABEL = 'Publication blocked' as const;
export const REFRESH_FAILED_LABEL = 'Refresh failed - prior successful snapshot shown' as const;

// Unknown, pending, not-applicable, empty and true zero never share a state.
export type MV<T> =
  | { state: 'ok'; value: T; note?: string }
  | { state: 'pending'; label: PendingLabel; reason: string }
  | { state: 'na'; reason: string }
  | { state: 'empty'; label: typeof EMPTY_LABEL };

export const ok = <T>(value: T, note?: string): MV<T> => (note ? { state: 'ok', value, note } : { state: 'ok', value });
export const pending = (label: PendingLabel, reason: string): MV<never> => ({ state: 'pending', label, reason });
export const na = (reason: string): MV<never> => ({ state: 'na', reason });
export const empty = (): MV<never> => ({ state: 'empty', label: EMPTY_LABEL });

export const isOk = <T>(v: MV<T>): v is Extract<MV<T>, { state: 'ok' }> => v.state === 'ok';

export function mapMV<T, U>(v: MV<T>, f: (x: T) => U): MV<U> {
  return v.state === 'ok' ? ok(f(v.value), v.note) : (v as MV<U>);
}

export function formatMV<T>(v: MV<T>, fmt: (x: T) => string = (x) => String(x)): string {
  switch (v.state) {
    case 'ok':
      return fmt(v.value);
    case 'pending':
      return v.label;
    case 'na':
      return 'N/A';
    case 'empty':
      return v.label;
  }
}

export function reasonMV<T>(v: MV<T>): string | undefined {
  if (v.state === 'pending' || v.state === 'na') return v.reason;
  if (v.state === 'ok') return v.note;
  return undefined;
}

export interface MetricEligibility {
  eligible: boolean;
  label?: PendingLabel;
  reason?: string;
}

// A KPI value may be published only with a named owner and its approval.
export function metricEligibility(policy: Policy, metricId: string, sourceAvailable = true): MetricEligibility {
  if (!sourceAvailable) return { eligible: false, label: 'Source to be confirmed', reason: 'Authoritative source is not connected or loaded.' };
  const entry = policy.metricOwners[metricId];
  if (!entry) return { eligible: false, label: 'Definition pending', reason: `Owner or approval is missing for metric ${metricId}.` };
  return { eligible: true };
}

export function gate<T>(policy: Policy, metricId: string, v: MV<T>, sourceAvailable = true): MV<T> {
  const e = metricEligibility(policy, metricId, sourceAvailable);
  return e.eligible ? v : pending(e.label!, e.reason!);
}

export type DisplayState = 'ok' | 'pending' | 'na' | 'empty' | 'warning' | 'blocked' | 'refresh-failed';

export function displayStateLabel(s: DisplayState): string {
  switch (s) {
    case 'warning':
      return WARNING_LABEL;
    case 'blocked':
      return BLOCKED_LABEL;
    case 'refresh-failed':
      return REFRESH_FAILED_LABEL;
    case 'empty':
      return EMPTY_LABEL;
    case 'pending':
      return 'Definition pending';
    case 'na':
      return 'N/A';
    default:
      return 'OK';
  }
}
