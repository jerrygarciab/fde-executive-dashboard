import type { ReactNode } from 'react';
import type { PopSplit } from '../domains/common';
import type { Composition, Population } from '../domains/growth';
import type { MV } from '../domains/metricState';
import { mapMV } from '../domains/metricState';
import type { ScopedMetrics } from '../domains/scopedMetrics';
import { SectionFrame, StackedBar, type Segment } from './SectionFrame';
import { Value, pct } from './Status';

interface BlockProps {
  title: string;
  total: MV<number>;
  a: MV<number>;
  b: MV<number>;
  aLabel: string;
  bLabel: string;
  fmt?: (n: number) => string;
  bar: ReactNode;
}

function PopulationBlock({ title, total, a, b, aLabel, bLabel, fmt = String, bar }: BlockProps) {
  return (
    <div className="growth-block">
      <h3>{title}</h3>
      <div className="big"><Value mv={total} fmt={(n) => n} /></div>
      <div className="sub">
        <span>{aLabel}: <b><Value mv={a} fmt={fmt} /></b></span>
        <span>{bLabel}: <b><Value mv={b} fmt={fmt} /></b></span>
      </div>
      {bar}
    </div>
  );
}

const compBar = <T,>(mv: MV<T>, caption: string, segs: (x: T) => Segment[]) =>
  mv.state === 'ok' ? <StackedBar caption={caption} segments={segs(mv.value)} /> : <span className="reason"><Value mv={mv} /></span>;

export function GrowthSection({ metrics, onOpen }: { metrics: ScopedMetrics; onOpen: () => void }) {
  const pop = metrics.growth.population;
  const comp = metrics.growth.composition;
  const p = (f: (x: Population) => number | null): MV<number> => {
    if (pop.state !== 'ok') return pop as MV<number>;
    const v = f(pop.value);
    return v === null ? { state: 'na', reason: 'Total population is zero' } : { state: 'ok', value: v };
  };
  const c = (f: (x: Composition) => number): MV<number> => mapMV(comp, f);

  return (
    <SectionFrame title="01 · FDE Growth" detailLabel="FDE Growth detail" onOpen={onOpen} testId="section-growth">
      <div className="growth-top">
        <PopulationBlock
          title="Total Population"
          total={p((x) => x.total)}
          a={p((x) => x.fdePct)}
          b={p((x) => x.aiPct)}
          aLabel="FDE"
          bLabel="AI Native"
          fmt={pct}
          bar={compBar(pop, 'Total population composition', (x) => [
            { label: 'FDE', value: x.fde, className: 'fde' },
            { label: 'AI Native', value: x.ai, className: 'ai' },
          ])}
        />
        <PopulationBlock
          title="FDE"
          total={p((x) => x.fde)}
          a={c((x) => x.fdeHired)}
          b={c((x) => x.fdeUpskilled)}
          aLabel="Hired"
          bLabel="Upskilled"
          bar={compBar(comp, 'FDE composition', (x) => [
            { label: 'Hired', value: x.fdeHired, className: 'fde' },
            { label: 'Upskilled', value: x.fdeUpskilled, className: 'fde-light' },
          ])}
        />
        <PopulationBlock
          title="AI Native"
          total={p((x) => x.ai)}
          a={c((x) => x.aiHired)}
          b={c((x) => x.aiUpskilled)}
          aLabel="Hired"
          bLabel="Upskilled"
          bar={compBar(comp, 'AI Native composition', (x) => [
            { label: 'Hired', value: x.aiHired, className: 'ai' },
            { label: 'Upskilled', value: x.aiUpskilled, className: 'ai-light' },
          ])}
        />
      </div>
      <table className="loc-table" aria-label="People by location">
        <thead>
          <tr>
            <th scope="col">Location</th>
            <th scope="col">Total</th>
            <th scope="col">FDE</th>
            <th scope="col">AI Native</th>
            <th scope="col">FDE / AI Native</th>
          </tr>
        </thead>
        <tbody>
          {metrics.growth.locations.map((l) => {
            const v = (f: (x: PopSplit) => number) => mapMV(l.counts, f);
            return (
              <tr key={l.location}>
                <th scope="row">{l.location}</th>
                <td><Value mv={v((x) => x.total)} /></td>
                <td><Value mv={v((x) => x.fde)} /></td>
                <td><Value mv={v((x) => x.ai)} /></td>
                <td>
                  {compBar(l.counts, `${l.location} FDE and AI Native`, (x) => [
                    { label: 'FDE', value: x.fde, className: 'fde' },
                    { label: 'AI Native', value: x.ai, className: 'ai' },
                  ])}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </SectionFrame>
  );
}
