import type { PopSplit } from '../domains/common';
import type { MV } from '../domains/metricState';
import type { ScopedMetrics } from '../domains/scopedMetrics';
import type { GapMetric, GapStatus } from '../domains/supplyDemand';
import { SectionFrame } from './SectionFrame';
import { Status, Value, signed, type Tone } from './Status';

const GAP: Record<GapStatus, { tone: Tone; icon: string }> = {
  Covered: { tone: 'green', icon: '✔' },
  Tight: { tone: 'amber', icon: '◆' },
  Shortage: { tone: 'red', icon: '⚠' },
};

function Triple({ label, mv }: { label: string; mv: MV<PopSplit> }) {
  const v = (f: (x: PopSplit) => number): MV<number> => (mv.state === 'ok' ? { state: 'ok', value: f(mv.value) } : (mv as MV<number>));
  return (
    <div className="sd-item">
      <div className="kpi-label">{label}</div>
      <div className="big"><Value mv={v((x) => x.total)} fmt={(n) => n} /></div>
      <div className="sub"><span>FDE: <b><Value mv={v((x) => x.fde)} /></b></span><span>AI Native: <b><Value mv={v((x) => x.ai)} /></b></span></div>
      {mv.state === 'ok' && mv.note && <span className="reason">{mv.note}</span>}
      {mv.state === 'pending' || mv.state === 'na' ? <span className="reason">{mv.reason}</span> : null}
    </div>
  );
}

function GapCard({ label, mv }: { label: string; mv: MV<GapMetric> }) {
  return (
    <div className="sd-item" data-testid={`gap-${label}`}>
      <div className="kpi-label">{label}</div>
      {mv.state === 'ok' ? (
        <>
          <div className="big">{signed(mv.value.gap)}</div>
          <div>
            {mv.value.status.state === 'ok' ? (
              <Status tone={GAP[mv.value.status.value].tone} icon={GAP[mv.value.status.value].icon} label={mv.value.status.value} value={`(${signed(mv.value.gap)})`} />
            ) : (
              <Value mv={mv.value.status} />
            )}
          </div>
        </>
      ) : (
        <div className="big"><Value mv={mv} showReason /></div>
      )}
    </div>
  );
}

export function SupplyDemandSection({ metrics, onOpen }: { metrics: ScopedMetrics; onOpen: () => void }) {
  const s = metrics.supplyDemand;
  return (
    <SectionFrame title="03 · Supply & Demand" detailLabel="Supply and Demand detail" onOpen={onOpen} testId="section-supply">
      <div className="sd-grid">
        <div className="sd-col" aria-label="Supply">
          <h3>Supply</h3>
          <Triple label="Staffed on Projects" mv={s.staffed} />
          <Triple label="Available" mv={s.available} />
        </div>
        <div className="sd-col" aria-label="Demand">
          <h3>Demand</h3>
          <Triple label="Total Open Demand" mv={s.openDemand} />
          <Triple label="Becoming Available Within 90 Days" mv={s.becomingAvailable90} />
        </div>
        <div className="sd-col" aria-label="Gap">
          <h3>Gap</h3>
          <GapCard label="FDE Gap" mv={s.fdeGap} />
          <GapCard label="AI Native Gap" mv={s.aiGap} />
        </div>
      </div>
    </SectionFrame>
  );
}
