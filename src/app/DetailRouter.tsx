import type { Records } from '../data/domainSchemas';
import type { HistoryBundle, Snapshot } from '../data/historySchemas';
import type { Policy } from '../data/governanceSchemas';
import { viewingText, type Scope } from './scope';
import { backLabel, back, openHistory, openRecord, openSection, type Nav } from './navigation';
import { GrowthDetail } from '../components/GrowthDetail';
import { GrowthHistory } from '../components/GrowthHistory';
import { RecordDetail } from '../components/RecordDetail';
import { RevenueDetail } from '../components/RevenueDetail';
import { SupplyDemandDetail } from '../components/SupplyDemandDetail';
import { TrainingDetail, type MembershipEditing } from '../components/TrainingDetail';
import { MetricProvenance } from '../components/MetricProvenance';
import type { StageKey } from '../domains/training';
import { ALL_LEVELS } from '../domains/detailQueries';
import { useState } from 'react';

interface Props {
  nav: Nav;
  setNav: (n: Nav) => void;
  scope: Scope;
  bundle: HistoryBundle;
  snapshot: Snapshot;
  records: Records;
  policy: Policy;
  membership?: MembershipEditing;
}

/** Routes the section and record views. Scope is owned by the app, so it survives every transition. */
export function DetailRouter({ nav, setNav, scope, bundle, snapshot, records, policy, membership }: Props) {
  const [level, setLevel] = useState<string>(ALL_LEVELS);
  const [showMetrics, setShowMetrics] = useState(false);
  const onBack = () => setNav(back(nav));
  const metrics = (
    <MetricProvenance definitions={snapshot.definitions} refreshDate={snapshot.refreshDate} onBack={() => setShowMetrics(false)} backTo={nav.level === 'section' ? 'detail' : 'previous view'} />
  );
  if (showMetrics) return metrics;

  if (nav.level === 'record') {
    return <RecordDetail bundle={bundle} records={records} domain={nav.domain} uid={nav.recordUid} backTo={backLabel(nav)} onBack={onBack} scopeText={viewingText(scope)} />;
  }
  if (nav.level === 'history') {
    return (
      <GrowthHistory
        bundle={bundle}
        scope={scope}
        snapshotId={nav.snapshotId ?? null}
        onSnapshot={(id) => setNav(openHistory(id))}
        onBack={onBack}
        onOpenRecord={(uid) => setNav(openRecord('growth', 'people', uid, nav))}
      />
    );
  }
  if (nav.level !== 'section') return null;

  const common = { scope, level, onLevel: setLevel, onBack, onMetrics: () => setShowMetrics(true) };
  switch (nav.section) {
    case 'growth':
      return (
        <GrowthDetail
          {...common}
          records={records}
          snapshotDate={snapshot.reportingSnapshotDate}
          onOpenRecord={(uid) => setNav(openRecord('growth', 'people', uid, nav))}
          onHistory={() => setNav(openHistory(null))}
        />
      );
    case 'revenue':
      return <RevenueDetail records={records} scope={scope} onBack={onBack} onMetrics={common.onMetrics} onOpenRecord={(uid) => setNav(openRecord('revenue', 'revenue', uid, nav))} />;
    case 'supply':
      return (
        <SupplyDemandDetail
          {...common}
          records={records}
          snapshotDate={snapshot.reportingSnapshotDate}
          policy={policy}
          onOpenRecord={(domain, uid) => setNav(openRecord('supply', domain, uid, nav))}
        />
      );
    case 'training':
      return (
        <TrainingDetail
          {...common}
          records={records}
          policy={policy}
          membership={membership}
          selection={{ location: nav.trainingLocation ?? null, stage: (nav.trainingStage as StageKey | null) ?? null }}
          onSelect={(sel) => setNav(openSection('training', { trainingLocation: sel.location, trainingStage: sel.stage }))}
          onOpenRecord={(uid) => setNav(openRecord('training', 'training', uid, nav))}
        />
      );
  }
}
