import type { IndustryRow, Outlook } from '../domains/revenue';
import type { MV } from '../domains/metricState';
import type { ScopedMetrics } from '../domains/scopedMetrics';
import { SectionFrame } from './SectionFrame';
import { Status, Value, money, signedMoney, type Tone } from './Status';

const OUTLOOK: Record<Outlook, { tone: Tone; icon: string }> = {
  'Exceed Target': { tone: 'green', icon: '▲' },
  'Meet Target': { tone: 'amber', icon: '◆' },
  'Miss Target': { tone: 'red', icon: '▼' },
};

export function OutlookStatus({ outlook, value }: { outlook: MV<Outlook>; value?: MV<number> }) {
  if (outlook.state !== 'ok') return <Value mv={outlook} />;
  const o = OUTLOOK[outlook.value];
  return <Status tone={o.tone} icon={o.icon} label={outlook.value} value={value && value.state === 'ok' ? `(${signedMoney(value.value)})` : undefined} />;
}

interface TargetBarProps {
  actual: MV<number>;
  forecast: MV<number>;
  target: MV<number>;
  caption: string;
}

// Solid actual fill, patterned forecast extension and a vertical target marker.
export function TargetBar({ actual, forecast, target, caption }: TargetBarProps) {
  const a = actual.state === 'ok' ? actual.value : 0;
  const f = forecast.state === 'ok' ? Math.max(forecast.value, a) : a;
  const t = target.state === 'ok' ? target.value : 0;
  const max = Math.max(a, f, t, 1) * 1.05;
  const text = `${caption}: QTD actual ${actual.state === 'ok' ? money(a) : 'N/A'}, forecast ${forecast.state === 'ok' ? money(f) : 'N/A'}, target ${target.state === 'ok' ? money(t) : 'N/A'}`;
  return (
    <div className="tbar" role="img" aria-label={text} title={text}>
      <span className="actual" style={{ width: `${(a / max) * 100}%` }} />
      <span className="forecast" style={{ left: `${(a / max) * 100}%`, width: `${((f - a) / max) * 100}%` }} />
      {target.state === 'ok' && <span className="marker" style={{ left: `${(t / max) * 100}%` }} />}
    </div>
  );
}

function Kpi({ label, mv, fmt }: { label: string; mv: MV<number>; fmt: (n: number) => string }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value"><Value mv={mv} fmt={fmt} showReason /></div>
    </div>
  );
}

export function RevenueSection({ metrics, onOpen }: { metrics: ScopedMetrics; onOpen: () => void }) {
  const r = metrics.revenue;
  const rows: IndustryRow[] = r.industries.state === 'ok' ? r.industries.value : [];
  return (
    <SectionFrame title="02 · Revenue" detailLabel="Revenue detail" onOpen={onOpen} testId="section-revenue">
      <div className="kpis">
        <Kpi label="Quarter-to-Date Revenue" mv={r.qtdActual} fmt={money} />
        <Kpi label="Quarter-End Forecast" mv={r.forecast} fmt={money} />
        <Kpi label="Quarter Revenue Target" mv={r.target} fmt={money} />
        <Kpi label="Forecast Gap to Target" mv={r.gap} fmt={signedMoney} />
      </div>
      <div className="outlook-row">
        <span className="legend-mini"><i className="sw actual" />QTD Actual <i className="sw forecast" />Forecast <i className="sw marker" />Target</span>
        <TargetBar actual={r.qtdActual} forecast={r.forecast} target={r.target} caption="Overall quarter revenue" />
        <span data-testid="overall-outlook"><OutlookStatus outlook={r.outlook} value={r.gap} /></span>
      </div>
      <div className="industry-wrap">
      <table className="loc-table" aria-label="Revenue by industry">
        <thead>
          <tr>
            <th scope="col">Industry</th>
            <th scope="col">QTD Actual</th>
            <th scope="col">Forecast</th>
            <th scope="col">Target</th>
            <th scope="col">Progress</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {r.industries.state !== 'ok' && (
            <tr><td colSpan={6}><Value mv={r.industries} showReason /></td></tr>
          )}
          {rows.map((i) => (
            <tr key={i.industry}>
              <th scope="row">{i.industry}</th>
              <td><Value mv={i.actual} fmt={money} /></td>
              <td><Value mv={i.forecast} fmt={money} /></td>
              <td><Value mv={i.target} fmt={money} /></td>
              <td><TargetBar actual={i.actual} forecast={i.forecast} target={i.target} caption={`${i.industry} revenue`} /></td>
              <td><OutlookStatus outlook={i.outlook} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </SectionFrame>
  );
}
