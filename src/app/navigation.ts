export type SectionId = 'growth' | 'revenue' | 'supply' | 'training';

export const SECTION_TITLES: Record<SectionId, string> = {
  growth: '01 · FDE Growth',
  revenue: '02 · Revenue',
  supply: '03 · Supply & Demand',
  training: '04 · Training & Enablement',
};

export type Nav =
  | { level: 'executive' }
  | { level: 'section'; section: SectionId; trainingLocation?: string | null; trainingStage?: string | null }
  | { level: 'record'; section: SectionId; domain: string; recordUid: string; from?: Nav }
  | { level: 'history'; snapshotId?: string | null };

// Quarter and region live in app state, so every transition here preserves them.
export const openSection = (section: SectionId, extra: { trainingLocation?: string | null; trainingStage?: string | null } = {}): Nav => ({
  level: 'section',
  section,
  ...extra,
});

export const openRecord = (section: SectionId, domain: string, recordUid: string, from?: Nav): Nav => ({ level: 'record', section, domain, recordUid, from });

export const openHistory = (snapshotId: string | null = null): Nav => ({ level: 'history', snapshotId });

export function back(nav: Nav): Nav {
  if (nav.level === 'record') return nav.from ?? { level: 'section', section: nav.section };
  if (nav.level === 'history') return { level: 'section', section: 'growth' };
  return { level: 'executive' };
}

export function backLabel(nav: Nav): string {
  if (nav.level === 'record') return nav.from?.level === 'history' ? 'Population history' : SECTION_TITLES[nav.section] + ' detail';
  return nav.level === 'history' ? 'FDE Growth detail' : 'Executive Dashboard';
}
