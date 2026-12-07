import type { ReactNode } from 'react';
import { QUARTERS, REGION_CHOICES, viewingText, type Scope } from './scope';
import { refreshFooter, type UsedSource } from '../domains/provenance';
import type { ScopedMetrics } from '../domains/scopedMetrics';
import { SOURCE_NAMES } from '../data/sourceSchemas';
import { Select } from '../components/Controls';
import { GrowthSection } from '../components/GrowthSection';
import { RevenueSection } from '../components/RevenueSection';
import { SupplyDemandSection } from '../components/SupplyDemandSection';
import { TrainingSection, type TrainingSelection } from '../components/TrainingSection';
import type { SectionId } from './navigation';

export const TITLE = 'ATC Americas - FDE Activation Executive Dashboard';
export const SOURCES_LINE = `Data sources: ${SOURCE_NAMES.join(' · ')}`;

interface Props {
  scope: Scope;
  onScope: (s: Scope) => void;
  metrics: ScopedMetrics;
  usedSources: UsedSource[];
  status?: ReactNode;
  toolbar?: ReactNode;
  onOpenSection: (s: SectionId) => void;
  onSelectTraining: (s: TrainingSelection) => void;
}

export function ExecutiveDashboard({ scope, onScope, metrics, usedSources, status, toolbar, onOpenSection, onSelectTraining }: Props) {
  return (
    <div className="exec" data-testid="executive-dashboard">
      <header className="exec-head">
        <div className="title-block">
          <h1>{TITLE}</h1>
          <span className="fy">FY27</span>
        </div>
        <div className="legend" aria-label="Legend">
          <span className="chip fde" />FDE <span className="chip ai" />AI Native
        </div>
        <div className="selectors">
          <Select id="quarter" label="Quarter" value={scope.quarter} options={QUARTERS} onChange={(quarter) => onScope({ ...scope, quarter })} />
          <Select id="region" label="Region" value={scope.region} options={REGION_CHOICES} onChange={(region) => onScope({ ...scope, region })} />
          <div className="viewing" aria-live="polite">{viewingText(scope)}</div>
        </div>
        <div className="head-right">
          {status}
          {toolbar}
        </div>
      </header>
      <main className="grid">
        <GrowthSection metrics={metrics} onOpen={() => onOpenSection('growth')} />
        <RevenueSection metrics={metrics} onOpen={() => onOpenSection('revenue')} />
        <SupplyDemandSection metrics={metrics} onOpen={() => onOpenSection('supply')} />
        <TrainingSection metrics={metrics} quarter={scope.quarter} onOpen={() => onOpenSection('training')} onSelect={onSelectTraining} />
      </main>
      <footer className="exec-foot">
        <span>{SOURCES_LINE}</span>
        <span>{refreshFooter(usedSources)}</span>
      </footer>
    </div>
  );
}
