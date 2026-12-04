// Карта умовної області: райони (діаграма Вороного, обрізана обрисом), річка, дороги, лікарні-кулі.
// Розмір кулі за ліжками, колір за балом, пульсація для сигналів, зона доїзду для обраного закладу.
import { useMemo, useState } from 'react';
import { Delaunay } from 'd3-delaunay';
import { useSpring, useUid, Glow } from '../../sales-demo/src/charts.jsx';
import { HOSPITALS, DISTRICTS, MAP, OUTLINE, RIVER, ROADS } from './model/data.js';
import { ALL_SIGNALS } from './model/index.js';
import { scoreColor, hShort } from './common.jsx';

export default function MapView({ values, lang, fmt, T, selected, onPick, district, setDistrict }) {
  const uid = useUid('hm');
  const [hov, setHov] = useState(null);
  const outline = 'M' + OUTLINE.map(p => p.map(v => v.toFixed(1)).join(',')).join('L') + 'Z';
  const cells = useMemo(() => {
    const v = Delaunay.from(DISTRICTS.map(d => d.seed)).voronoi([-40, -40, MAP.W + 40, MAP.H + 40]);
    return DISTRICTS.map((d, i) => v.renderCell(i));
  }, []);
  const rs = useSpring(HOSPITALS.map((H, h) => 9 + Math.sqrt(H.beds) * 0.85 * (0.75 + 0.5 * ((values[h] ?? 50) / 100))), { stiff: 120, damp: 14 });
  const sel = selected != null ? HOSPITALS[selected] : null;
  const focus = hov ?? selected;
  return (
    <div className="hx-map">
      <svg viewBox={`0 0 ${MAP.W} ${MAP.H}`} width="100%" role="img" aria-label={T.mp.network} onPointerLeave={() => setHov(null)}>
        <defs>
          <clipPath id={uid + 'c'}><path d={outline} /></clipPath>
          <Glow id={uid + 'g'} W={MAP.W} H={MAP.H} s1={2.5} s2={9} k={1} />
          <radialGradient id={uid + 'r'}><stop offset="0" stopColor="#22D3EE" stopOpacity=".22" /><stop offset="1" stopColor="#22D3EE" stopOpacity="0" /></radialGradient>
          <pattern id={uid + 'p'} width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="rgba(255,255,255,.035)" /></pattern>
        </defs>
        <path d={outline} className="hx-m-land" />
        <rect width={MAP.W} height={MAP.H} fill={`url(#${uid}p)`} clipPath={`url(#${uid}c)`} pointerEvents="none" />
        <g clipPath={`url(#${uid}c)`}>
          {cells.map((d, i) => (
            <path key={DISTRICTS[i].id} d={d} className={'hx-m-dist' + (district === DISTRICTS[i].id ? ' on' : '')} onClick={() => setDistrict && setDistrict(district === DISTRICTS[i].id ? null : DISTRICTS[i].id)} />
          ))}
          <path d={RIVER} className="hx-m-river" />
          {ROADS.map((r, i) => <line key={i} x1={r[0]} y1={r[1]} x2={r[2]} y2={r[3]} className="hx-m-road" />)}
        </g>
        <path d={outline} className="hx-m-edge" />
        {DISTRICTS.map(d => <text key={d.id} x={d.lab[0]} y={d.lab[1]} className="hx-m-dlab" textAnchor="middle">{d[lang].toUpperCase()}</text>)}
        {sel && sel.pop > 0 && <circle cx={sel.x} cy={sel.y} r={40 + Math.sqrt(sel.pop) * 7} fill={`url(#${uid}r)`} className="hx-m-catch" pointerEvents="none" />}
        {HOSPITALS.map((H, h) => {
          const sig = ALL_SIGNALS[h].some(s => s.level === 'bad');
          const on = focus === h;
          return (
            <g key={H.id} className={'hx-m-h' + (on ? ' on' : '') + (selected === h ? ' sel' : '')} transform={`translate(${H.x},${H.y})`}
              onPointerEnter={() => setHov(h)} onClick={() => onPick(h)} tabIndex={0} role="button" aria-label={H[lang]}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(h); } }}>
              {sig && <circle r={rs[h]} className="hx-m-ping" />}
              <circle r={rs[h]} fill={scoreColor(values[h])} className="orb" filter={on ? `url(#${uid}g)` : undefined} />
              <circle r={rs[h] * 0.42} cx={-rs[h] * 0.28} cy={-rs[h] * 0.3} className="hl" />
              {H.type !== 'general' && <circle r={rs[h] + 4} className="ring" />}
              {selected === h && <circle r={rs[h] + 8} className="selring" />}
            </g>
          );
        })}
        {HOSPITALS.map((H, h) => (focus === h || H.type === 'super' ? null : (
          <text key={H.id} x={H.x} y={H.y + rs[h] + 14} className="hx-m-lab" textAnchor="middle" pointerEvents="none">{hShort(h, lang)}</text>
        )))}
        <text x={480} y={306} className="hx-m-city" textAnchor="middle" pointerEvents="none">{T.mp.center}</text>
        {focus != null && (() => {
          const H = HOSPITALS[focus], up = H.y > 120, x = Math.max(130, Math.min(MAP.W - 130, H.x));
          const y = up ? H.y - rs[focus] - 46 : H.y + rs[focus] + 18;
          return (
            <g className="hx-m-tip" transform={`translate(${x},${y})`} pointerEvents="none">
              <rect x={-124} y={0} width={248} height={40} rx={4} />
              <text x={0} y={17} textAnchor="middle" className="t1">{H[lang]}</text>
              <text x={0} y={32} textAnchor="middle" className="t2">{fmt.sc1(values[focus])} {T.of100}</text>
            </g>
          );
        })()}
      </svg>
    </div>
  );
}
