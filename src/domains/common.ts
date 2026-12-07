import type { RawValue } from '../data/sourceSchemas';
import { REGIONS, type Location } from '../app/scope';
import { isIsoDate } from './provenance';

export const s = (v: RawValue | unknown): string | null => {
  if (v === null || v === undefined) return null;
  const t = String(v).trim();
  return t === '' ? null : t;
};

export const n = (v: RawValue | unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};

export const dateOrNull = (v: RawValue | unknown): string | null => {
  const t = s(v);
  return t && isIsoDate(t.slice(0, 10)) && /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(t) ? t.slice(0, 10) : null;
};

export const isPresent = (v: RawValue | unknown): boolean => s(v) !== null;

export type Population = 'FDE' | 'AI Native';

export function parsePopulation(v: RawValue | unknown): Population | null {
  const t = s(v);
  if (!t) return null;
  if (/^fde$/i.test(t)) return 'FDE';
  if (/^ai[\s-]?native$/i.test(t)) return 'AI Native';
  return null;
}

export type HiringPath = 'Hired' | 'Upskilled';

export function parseHiringPath(v: RawValue | unknown): HiringPath | null {
  const t = s(v);
  if (!t) return null;
  if (/^hired$/i.test(t)) return 'Hired';
  if (/^upskilled$/i.test(t)) return 'Upskilled';
  return null;
}

export function parseLocation(v: RawValue | unknown): Location | null {
  const t = s(v);
  if (!t) return null;
  return REGIONS.find((r) => r.toLowerCase() === t.toLowerCase()) ?? null;
}

export type RegionParse =
  | { kind: 'valid'; region: Location }
  | { kind: 'missing' }
  | { kind: 'invalid' }
  | { kind: 'ambiguous' };

// Regions are source-provided; they are never inferred or split across regions.
export function parseRegion(v: RawValue | unknown): RegionParse {
  const t = s(v);
  if (!t) return { kind: 'missing' };
  const parts = t.split(/[;,/&|]|\band\b/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) return { kind: 'ambiguous' };
  const r = parseLocation(t);
  return r ? { kind: 'valid', region: r } : { kind: 'invalid' };
}

export const isCurrent = <T extends { isCurrent?: boolean }>(r: T): boolean => r.isCurrent !== false;

export const currentOnly = <T extends { isCurrent?: boolean }>(rs: T[]): T[] => rs.filter(isCurrent);

export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

export const distinct = <T>(xs: T[]): T[] => [...new Set(xs)];

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface PopSplit {
  total: number;
  fde: number;
  ai: number;
}
