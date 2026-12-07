import type { Quarter } from '../app/scope';
import { quarterShort } from '../app/scope';
import type { PopSplit } from '../domains/common';
import { mapMV } from '../domains/metricState';
import type { ScopedMetrics } from '../domains/scopedMetrics';
import type { StageKey } from '../domains/training';
import { SectionFrame, StackedBar } from './SectionFrame';
import { Status, Value } from './Status';

export interface TrainingSelection {
  location: string | null;
  stage: StageKey | null;
}

export const STAGE_LABEL: Record<StageKey, string> = {
  notStarted: 'Not Started',
  inProgress: 'In Progress',
  nearCompletion: 'Near Completion / On Track',
};

const STAGE_TONE = { notStarted: 'red', inProgress: 'amber', nearCompletion: 'green' } as const;
const STAGE_ICON = { notStarted: '⚠', inProgress: '◆', nearCompletion: '✔' } as const;
const STAGE_CLASS = { notStarted: 'red', inProgress: 'amber', nearCompletion: 'green' } as const;

export const TRAINING_CAPTION =
  'Bars show the number of people at each stage in the training and certification process, not the percentage of the quarterly target.';

interface Props {
  metrics: ScopedMetrics;
  quarter: Quarter;
  onOpen: () => void;
  onSelect: (sel: TrainingSelection) => void;
}

export function TrainingSection({ metrics, quarter, onOpen, onSelect }: Props) {
  const t = metrics.training;
  const v = (f: (x: PopSplit) => number) => mapMV(t.target, f);
  return (
    <SectionFrame title="04 · Training & Enablement" detailLabel="Training and Enablement detail" onOpen={onOpen} testId="section-training">
      <div className="train-top">
        <div className="kpi-label">{`Total ${quarterShort(quarter)} Training Target`}</div>
        <div className="big"><Value mv={v((x) => x.total)} fmt={(n) => n} /></div>
        <div className="sub"><span>FDE-targeted: <b><Value mv={v((x) => x.fde)} /></b></span><span>AI Native-targeted: <b><Value mv={v((x) => x.ai)} /></b></span></div>
      </div>
      <table className="loc-table" aria-label="Training by location and stage">
        <thead>
          <tr>
            <th scope="col">Location</th>
            <th scope="col">Total</th>
            <th scope="col">FDE</th>
            <th scope="col">AI Native</th>
            <th scope="col" colSpan={3}>Stage counts (people)</th>
            <th scope="col">Stage mix</th>
          </tr>
        </thead>
        <tbody>
          {t.locations.map((l) => {
            const c = (f: (x: PopSplit) => number) => mapMV(l.counts, f);
            return (
              <tr key={l.location}>
                <th scope="row">
                  <button type="button" className="link-btn" onClick={() => onSelect({ location: l.location, stage: null })} aria-label={`Show ${l.location} training people`}>{l.location}</button>
                </th>
                <td><Value mv={c((x) => x.total)} /></td>
                <td><Value mv={c((x) => x.fde)} /></td>
                <td><Value mv={c((x) => x.ai)} /></td>
                {(Object.keys(STAGE_LABEL) as StageKey[]).map((k) => (
                  <td key={k}>
                    {l.stages.state === 'ok' ? (
                      <button type="button" className="link-btn" onClick={() => onSelect({ location: l.location, stage: k })} aria-label={`${l.location} ${STAGE_LABEL[k]}: ${l.stages.value[k]} people`}>
                        <Status tone={STAGE_TONE[k]} icon={STAGE_ICON[k]} label={STAGE_LABEL[k]} value={l.stages.value[k]} />
                      </button>
                    ) : (
                      <Value mv={l.stages} />
                    )}
                  </td>
                ))}
                <td>
                  {l.stages.state === 'ok' ? (
                    <StackedBar
                      caption={`${l.location} training stages`}
                      segments={(Object.keys(STAGE_LABEL) as StageKey[]).map((k) => ({ label: STAGE_LABEL[k], value: l.stages.state === 'ok' ? l.stages.value[k] : 0, className: STAGE_CLASS[k] }))}
                    />
                  ) : (
                    <Value mv={l.stages} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="caption">{TRAINING_CAPTION}</p>
    </SectionFrame>
  );
}
