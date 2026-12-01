// Якщо мостів немає: регіональна схема об'їздів через греблі Київської і Канівської ГЕС,
// пропускна здатність об'їздів і баланс ранкової години пік: куди можуть подітися люди, що хочуть на правий берег
import { useMemo, useRef, useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { NET } from '../model/net.js';
import { REGION_WATER } from '../model/regionWater.js';
import { BR } from '../model/graph.js';
import { useWidth } from '../../../sales-demo/src/charts.jsx';
import { buzz } from '../common.jsx';
import { BRAND, TO_R, TO_L, POP } from '../colors.js';

const KX = Math.cos(50.45 * Math.PI / 180) * 111.32, KY = 110.574;
const P = ([lon, lat]) => [(lon - 30.52) * KX * 10, -(lat - 50.45) * KY * 10];
const TOWNS = [
  ['Київ', 'Kyiv', 30.523, 50.450, 'city'], ['Вишгород', 'Vyshhorod', 30.485, 50.585, 'r'], ['Бровари', 'Brovary', 30.790, 50.511, 'l'], ['Остер', 'Oster', 30.883, 50.948, 'l'],
  ['Бориспіль', 'Boryspil', 30.955, 50.352, 'l'], ['Переяслав', 'Pereiaslav', 31.445, 50.065, 'l'], ['Канів', 'Kaniv', 31.462, 49.753, 'r'], ['Ржищів', 'Rzhyshchiv', 31.045, 49.968, 'r'],
  ['Українка', 'Ukrainka', 30.740, 50.150, 'r'],
];
const DAMS = [['Київська ГЕС', 'Kyiv HPP', 30.503, 50.590], ['Канівська ГЕС', 'Kaniv HPP', 31.474, 49.768]];
const ROUTES = {
  north: [[30.606, 50.514], [30.70, 50.52], [30.790, 50.511], [30.82, 50.62], [30.85, 50.78], [30.875, 50.90], [30.883, 50.948], [30.82, 50.93], [30.70, 50.84], [30.60, 50.74], [30.54, 50.65], [30.503, 50.590], [30.485, 50.585], [30.49, 50.54], [30.50, 50.51], [30.52, 50.46]],
  south: [[30.636, 50.39], [30.80, 50.37], [30.955, 50.352], [31.15, 50.25], [31.33, 50.14], [31.445, 50.065], [31.50, 49.95], [31.50, 49.83], [31.474, 49.768], [31.462, 49.753], [31.30, 49.83], [31.15, 49.92], [31.045, 49.968], [30.90, 50.06], [30.740, 50.150], [30.64, 50.25], [30.58, 50.35], [30.53, 50.42]],
};
const VIEW = { x0: -330, y0: -580, x1: 990, y1: 830 };
const smooth = pts => {
  // крива Кетмелла-Рома через точки маршруту
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
};
let CITY_WATER = null;
const cityWater = () => CITY_WATER || (CITY_WATER = NET.water.replace(/-?\d+/g, m => String(+m / 20)));
const flat = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };

function RegionMap({ T, lang, fmt, sel, setSel, open }) {
  const ref = useRef(null), W = useWidth(ref, 560), H = Math.min(620, Math.max(420, W * 1.12));
  const k = Math.min(W / (VIEW.x1 - VIEW.x0), H / (VIEW.y1 - VIEW.y0)), ox = (W - (VIEW.x1 - VIEW.x0) * k) / 2 - VIEW.x0 * k, oy = (H - (VIEW.y1 - VIEW.y0) * k) / 2 - VIEW.y0 * k;
  const city = useMemo(() => {
    const D = NET.dens; let s = '';
    for (let i = 0; i < D.length; i += 4) { if (D[i + 2] < 8) continue; const x = (D[i] + 0.5) * 5, y = (D[i + 1] + 0.5) * 5; s += `M${x - 2} ${y}h4`; }
    return s;
  }, []);
  const lakes = REGION_WATER.lakes.map(l => 'M' + flat(l.p).map(p => p.join(' ')).join('L') + 'Z').join('');
  const rivers = REGION_WATER.rivers.map(l => 'M' + flat(l.p).map(p => p.join(' ')).join('L')).join('');
  const sx = x => x * k + ox, sy = y => y * k + oy;
  const routes = { north: smooth(ROUTES.north.map(P)), south: smooth(ROUTES.south.map(P)) };
  return (
    <div className="kb-region" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={T.dt.mapTitle}>
        <rect width={W} height={H} className="kb-map-bg" />
        <g transform={`translate(${ox} ${oy}) scale(${k})`}>
          <path d={lakes} className="kb-rg-lake" />
          <path d={rivers} className="kb-rg-river" vectorEffect="non-scaling-stroke" />
          <path d={cityWater()} className="kb-rg-city-water" />
          <path d={city} className="kb-rg-city" stroke={POP} vectorEffect="non-scaling-stroke" />
          {['north', 'south'].map(r => (
            <g key={r} className={'kb-rg-route ' + r + (sel === r ? ' on' : '')} style={{ '--rc': r === 'north' ? TO_R : TO_L }} onPointerEnter={() => setSel(r)}>
              <path d={routes[r]} className="glow" vectorEffect="non-scaling-stroke" />
              <path d={routes[r]} className="core" vectorEffect="non-scaling-stroke" />
              <path d={routes[r]} className="flow" vectorEffect="non-scaling-stroke" />
              <path d={routes[r]} className="hit" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </g>
        {BR.map((B, i) => (!open[i] ? <g key={B.id} transform={`translate(${sx(B.mid[0] / 20)} ${sy(B.mid[1] / 20)})`} className="kb-rg-x"><path d="M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5" /></g> : null))}
        {DAMS.map(([uk, en, lo, la], i) => { const [x, y] = P([lo, la]); return (
          <g key={uk} transform={`translate(${sx(x)} ${sy(y)})`} className="kb-rg-dam">
            <rect x="-6" y="-6" width="12" height="12" rx="2" transform="rotate(45)" />
            <text x="12" y={i ? 10 : 4} textAnchor="start">{lang === 'en' ? en : uk}</text>
          </g>
        ); })}
        {TOWNS.map(([uk, en, lo, la, kind]) => { const [x, y] = P([lo, la]); const left = kind === 'r'; return (
          <g key={uk} transform={`translate(${sx(x)} ${sy(y)})`} className={'kb-rg-town ' + kind}>
            <circle r={kind === 'city' ? 5 : 3} />
            <text x={kind === 'city' ? -10 : left ? -7 : 7} y={kind === 'city' ? -10 : 4} textAnchor={kind === 'city' || left ? 'end' : 'start'}>{lang === 'en' ? en : uk}</text>
          </g>
        ); })}
      </svg>
      <div className="kb-attr">Natural Earth · © OpenStreetMap contributors</div>
    </div>
  );
}

export default function NoBridges({ ctx }) {
  const { T, fmt, lang, base, sim, open, par, setAll, go, track } = ctx;
  const [sel, setSel] = useState('north');
  const [rail, setRail] = useState(true);
  const [boats, setBoats] = useState(0);
  const [temp, setTemp] = useState(0);
  const [remote, setRemote] = useState(0.1);
  const allClosed = open.every(o => !o);
  const peakVeh = base[0][8].total * par.demand, demand = peakVeh * 1.3, avgNow = Number.isFinite(sim[0][8].avg) ? sim[0][8].avg : base[0][8].avg;
  const caps = { detour: 2 * 1200 * 1.3, metro: rail ? 15000 : 0, boats: boats * 300, temp: temp * 900 * 1.3 };
  // розподіл: спершу віддалена робота і зсув часу, далі метро й електричка, тимчасові переправи, судна, об'їзди
  let left = demand;
  const take = c => { const v = Math.max(0, Math.min(left, c)); left -= v; return v; };
  const parts = [['remote', take(demand * remote), BRAND.silver], ['metro', take(caps.metro), BRAND.cobalt], ['temp', take(caps.temp), BRAND.violet], ['boats', take(caps.boats), BRAND.teal], ['detour', take(caps.detour), BRAND.amber]];
  const unserved = left;
  const D = T.dt, R = D[sel];
  const slider = (lab, sub, v, set, min, max, st, f, key) => (
    <label className={'sm-lever' + (v > min ? ' on' : '')}>
      <span className="sm-lever-top"><b>{lab}</b><em>{f(v)}</em></span>
      <input type="range" min={min} max={max} step={st} value={v} onChange={e => { set(+e.target.value); buzz(3); }} onPointerUp={() => track('detour_lever', { key })} style={{ '--p': (v - min) / (max - min) * 100 + '%' }} />
      <small>{sub}</small>
    </label>
  );

  return (
    <>
      <div className={'kb-alert glass' + (allClosed ? ' on' : '')}>
        <Icon name={allClosed ? 'warning' : 'info'} size={18} />
        <p>{allClosed ? T.mp.noRoute : D.status(open.filter(Boolean).length, fmt.min(avgNow))}</p>
        <Button kind={allClosed ? 'ghost' : 'primary'} icon={allClosed ? 'reset' : 'cut'} onClick={() => { setAll(allClosed); if (!allClosed) go('map'); }}>{allClosed ? D.openAllBtn : D.closeAllBtn}</Button>
      </div>
      <div className="grid kb-detour">
        <Panel title={D.mapTitle} sub={D.mapSub}>
          <RegionMap T={T} lang={lang} fmt={fmt} sel={sel} setSel={setSel} open={open} />
          <div className="kb-dcards">
            {['north', 'south'].map(r => (
              <button key={r} type="button" className={'kb-dcard' + (sel === r ? ' on' : '')} style={{ '--rc': r === 'north' ? TO_R : TO_L }} onClick={() => { setSel(r); buzz(6); track('detour', { r }); }}>
                <b>{D[r].name}</b>
                <span className="big">≈ {fmt.kmi(D[r].km)} · ≈ {fmt.h(D[r].h)} {lang === 'en' ? 'h' : 'год'}</span>
                <small>{D[r].via}</small>
                <small className="cap">{D.damCap}</small>
              </button>
            ))}
          </div>
        </Panel>
        <div className="side-stack">
          <Panel title={D.facts}>
            <ul className="kb-facts">
              <li><Icon name="route" size={16} /><span>{D.f1(D.north.km, fmt.h(D.north.h), fmt.min(base[0][8].avg))}.</span></li>
              <li><Icon name="warning" size={16} /><span>{D.f2(fmt.pct(caps.detour / demand, 0))}.</span></li>
              <li><Icon name="train" size={16} /><span>{D.f3}.</span></li>
            </ul>
            <p className="note"><Icon name="info" size={14} />{R.name}. {R.via}.</p>
          </Panel>
          <Panel title={D.balance} sub={D.balanceSub}>
            <div className="kb-bal-head"><span>{D.demand}</span><b>{fmt.k(demand)} {D.perH}</b></div>
            <div className="kb-bal" role="img" aria-label={D.balance}>
              {parts.map(([k, v, c]) => v > 0 && <i key={k} style={{ width: v / demand * 100 + '%', background: c }} title={D.items[k]} />)}
              {unserved > 0 && <i className="left" style={{ width: unserved / demand * 100 + '%' }} title={D.items.left} />}
            </div>
            <div className="kb-bal-rows">
              {parts.map(([k, v, c]) => (
                <div key={k} className={v > 0 ? '' : 'zero'}><i style={{ background: c }} /><span>{D.items[k]}</span><b>{fmt.k(v)}</b><small>{fmt.pct(v / demand)}</small></div>
              ))}
              <div className="left"><i /><span>{D.items.left}</span><b>{fmt.k(unserved)}</b><small>{fmt.pct(unserved / demand)}</small></div>
            </div>
            <p className="note"><Icon name="info" size={14} />{D.occ}.</p>
          </Panel>
        </div>
      </div>
      <Panel title={lang === 'en' ? 'What can replace the bridges' : 'Чим можна замінити мости'}>
        <div className="sm-levers kb-dlevers">
          <label className={'kb-switch big' + (rail ? ' on' : '')}><input type="checkbox" checked={rail} onChange={() => { setRail(!rail); buzz(8); track('detour_lever', { key: 'rail' }); }} /><span /><b>{D.rail}</b><small>{D.railSub}</small></label>
          {slider(D.boats, D.boatsSub, boats, setBoats, 0, 40, 1, v => fmt.int(v), 'boats')}
          {slider(D.temp, D.tempSub, temp, setTemp, 0, 8, 1, v => fmt.int(v), 'temp')}
          {slider(D.remote, '', remote, setRemote, 0, 0.4, 0.01, v => fmt.pct(v), 'remote')}
        </div>
      </Panel>
    </>
  );
}
