// Дощ чи сніг: найбільша витрата весни (лютий ... квітень) і теплого півріччя (травень ... жовтень) за кожен рік.
// Наведення або дотик показує дати й частку талої води за 10 днів до піку.
import { useRef, useState } from 'react';
import { useWidth, niceTicks, BRAND } from '../../forecast-demo/src/charts.jsx';
import { Legend } from './map.jsx';

export const SPRING_C = BRAND.cyan, SUMMER_C = BRAND.amber;

export function PeakBars({ years, fmt, t, unit, height = 250 }) {
  const ref = useRef(null); const W = useWidth(ref, 900);
  const top = years.reduce((b, r) => (Math.max(r.spring, r.summer) > Math.max(b.spring, b.summer) ? r : b), years[0]);
  const [sel, setSel] = useState(top.y);
  const cur = years.find(r => r.y === sel);
  const big = [...years].sort((a, b) => Math.max(b.spring, b.summer) - Math.max(a.spring, a.summer)).slice(0, 5).map(r => r.y).sort();      // найбільші повені: кнопки для дотику й клавіатури
  const M = { l: 44, r: 6, t: 18, b: 22 }, ih = height - M.t - M.b;
  const ticks = niceTicks(0, Math.max(top.spring, top.summer), 4), y1 = ticks[ticks.length - 1];
  const Y = v => M.t + ih * (1 - v / y1);
  const bw = (W - M.l - M.r) / years.length, w = Math.max(3, Math.min(13, bw * 0.36));
  const every = bw < 26 ? (bw < 15 ? 4 : 2) : 1;
  return (
    <div className="dn-peaks">
      <div ref={ref}>
        <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label={t.drTitle}>
          <text x={0} y={10}>{unit}</text>
          {ticks.map(v => <g key={v}><line className="ax" x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} /><text x={M.l - 6} y={Y(v) + 4} textAnchor="end">{fmt.int(v)}</text></g>)}
          {years.map((r, i) => {
            const x = M.l + bw * (i + 0.5), op = r.y === sel ? 1 : 0.72;
            return (
              <g key={r.y}>
                <rect x={x - w - 0.5} y={Y(r.spring)} width={w} height={Y(0) - Y(r.spring)} rx="2" fill={SPRING_C} opacity={op} />
                <rect x={x + 0.5} y={Y(r.summer)} width={w} height={Y(0) - Y(r.summer)} rx="2" fill={SUMMER_C} opacity={op} />
                {(r.y === sel || ((r.y - years[0].y) % every === 0 && (every === 1 || Math.abs(r.y - sel) > 2))) && <text x={x} y={height - 6} textAnchor="middle" className={r.y === sel ? 'sel' : ''}>{W < 560 || bw < 34 ? '’' + String(r.y).slice(2) : r.y}</text>}
                <rect className="hit" x={x - bw / 2} y={M.t} width={bw} height={ih + M.b} onPointerEnter={() => setSel(r.y)} onClick={() => setSel(r.y)} />
              </g>
            );
          })}
        </svg>
      </div>
      <Legend items={[{ color: SPRING_C, label: t.drSpring }, { color: SUMMER_C, label: t.drSummer }]} />
      <div className="sf-years" role="group" aria-label={t.drTitle}>{big.map(y => <button key={y} type="button" className={y === sel ? "on" : ""} aria-pressed={y === sel} onClick={() => setSel(y)}>{y}</button>)}</div>
      <p className="dn-read" aria-live="polite">{t.drRead(cur, fmt)}</p>
    </div>
  );
}
