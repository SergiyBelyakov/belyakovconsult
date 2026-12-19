// Клікабельна карта світу: справжні контури країн (Natural Earth, Equal Earth), колір за обраним показником.
// Україна в межах 1991 року разом з АР Крим і Севастополем (див. wb-demo/analysis/worldmap.py).
import { useMemo, useRef, useState } from 'react';
import { Panel, Select } from '../../dashboard/src/ui.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Tip, useWidth } from './charts.jsx';
import { WORLD } from './model/world.js';
import { D, CI, VI, REG_COL, CL_COL, BRAND, MID, diverge, seq, mix, cName, fmtV, pctRank, clusterNames, buzz } from './common.jsx';

const NODATA = '#1B2230', OTHER = '#121822';

// колір і легенда для кожного режиму карти
export function mapScale(mode, T, fmt, lang) {
  if (mode === 'cluster') {
    const L = D.clus.k[5].labels, names = clusterNames(5, lang);
    return { color: i => CL_COL[L[i]], value: i => names[L[i]], cats: names.map((n, c) => [n, CL_COL[c]]) };
  }
  if (mode === 'region') return { color: i => REG_COL[D.countries[i].r], value: i => T.regFull[D.countries[i].r], cats: T.regShort.map((n, r) => [n, REG_COL[r]]) };
  if (mode === 'resid') {
    const r = D.reg.resid;
    return { color: i => (r[i] == null ? NODATA : diverge(r[i] / 6)), value: i => (r[i] == null ? T.noModel : fmt.signed(r[i], 1) + ' ' + T.yearsShort), grad: [mix(MID, BRAND.coral, 1), MID, mix(MID, BRAND.cyan, 1)], lo: '−6', mid: '0', hi: '+6' };
  }
  const v = VI[mode], dir = v.dir || 0, d = D.desc[mode];
  const col = t => (dir === 1 ? diverge(2 * t - 1) : dir === -1 ? diverge(1 - 2 * t) : seq(t, BRAND.violet));
  return {
    color: i => { const p = pctRank(mode, i); return p == null ? NODATA : col(p / 100); },
    value: i => (D.X[mode][i] == null ? T.noData : fmtV(fmt, mode, D.X[mode][i]) + (mode === 'GDP' ? '' : ' ' + (lang === 'uk' ? (v.uU === 'років' && v.d > 0 ? 'року' : v.uU) : v.uE))),
    grad: [col(0), col(0.5), col(1)], lo: fmtV(fmt, mode, d.min), mid: fmtV(fmt, mode, d.median), hi: fmtV(fmt, mode, d.max), pct: true,
  };
}

export function WorldMap({ color, sel, onPick, tipRows, lang, T, label }) {
  const ref = useRef(null); const W = useWidth(ref, 900);
  const H = Math.round((W * WORLD.h) / WORLD.w);
  const [tip, setTip] = useState(null);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const drag = useRef(null);
  const s = W / WORLD.w;
  const clamp = (k, x, y) => { const mx = WORLD.w * (k - 1), my = WORLD.h * (k - 1); return { k, x: Math.min(0, Math.max(-mx, x)), y: Math.min(0, Math.max(-my, y)) }; };
  const zoomAt = (f, cx = WORLD.w / 2, cy = WORLD.h / 2) => setView(v => { const k = Math.min(8, Math.max(1, v.k * f)); const r = k / v.k; return clamp(k, cx - (cx - v.x) * r, cy - (cy - v.y) * r); });
  const local = e => { const b = ref.current.getBoundingClientRect(); return [(e.clientX - b.left) / s, (e.clientY - b.top) / s]; };
  const shapes = useMemo(() => WORLD.shapes.map(sh => ({ ...sh, i: CI[sh.id] })), []);
  const show = (e, i) => { if (drag.current?.moved) return; const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: cName(i, lang), rows: tipRows(i) }); };
  const pick = i => { if (drag.current?.moved) return; buzz(); onPick(i); };
  const selShape = sel != null ? shapes.find(sh => sh.i === sel) : null;
  const sw = 0.6 / view.k;
  return (
    <div className="wb-chart wb-worldmap" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} onMouseLeave={() => setTip(null)}
        onPointerDown={e => { if (view.k > 1) { drag.current = { p: local(e), v: view, moved: false }; } }}
        onPointerMove={e => { const d = drag.current; if (!d) return; const [x, y] = local(e); const dx = x - d.p[0], dy = y - d.p[1]; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; if (d.moved) { setTip(null); setView(clamp(d.v.k, d.v.x + dx, d.v.y + dy)); } }}
        onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
        onWheel={e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); }}
        onDoubleClick={e => { const [x, y] = local(e); zoomAt(1.8, x, y); }}
        style={{ cursor: view.k > 1 ? 'grab' : 'default' }}>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {shapes.map(sh => (sh.i == null
            ? (sh.d ? <path key={sh.id} d={sh.d} className="wb-geo-x" fill={OTHER} strokeWidth={sw} /> : null)
            : (
              <g key={sh.id} className={'wb-geo' + (sel === sh.i ? ' on' : '')} onMouseMove={e => show(e, sh.i)} onClick={() => pick(sh.i)}>
                {sh.d && <path d={sh.d} fill={color(sh.i)} strokeWidth={sw} />}
                {sh.dot && <circle cx={sh.dot[0]} cy={sh.dot[1]} r={2.6 / Math.sqrt(view.k)} fill={color(sh.i)} strokeWidth={sw} />}
              </g>
            )))}
          {selShape && (
            <g className="wb-geo-sel" pointerEvents="none">
              {selShape.d && <path d={selShape.d} fill="none" strokeWidth={1.6 / view.k} />}
              {selShape.dot && <circle cx={selShape.dot[0]} cy={selShape.dot[1]} r={4 / Math.sqrt(view.k)} fill="none" strokeWidth={1.4 / view.k} />}
            </g>
          )}
        </g>
      </svg>
      <div className="wb-zoom">
        <button type="button" onClick={() => zoomAt(1.6)} aria-label={T.zoomIn}><Icon name="plus" size={16} /></button>
        <button type="button" onClick={() => zoomAt(1 / 1.6)} aria-label={T.zoomOut} disabled={view.k <= 1}><span aria-hidden="true">−</span></button>
        <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label={T.zoomReset} disabled={view.k <= 1}><Icon name="reset" size={14} /></button>
      </div>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// Панель «Карта світу» на сторінці огляду
export function WorldPanel({ ctx }) {
  const { T, fmt, lang, sel, setSel, go, track } = ctx;
  const [mode, setMode] = useState('LE');
  const sc = useMemo(() => mapScale(mode, T, fmt, lang), [mode, lang]);
  const opts = [
    ...D.vars.map(v => ({ value: v.id, label: T.v[v.id] })),
    { value: 'cluster', label: T.mapCluster }, { value: 'resid', label: T.mapResid }, { value: 'region', label: T.mapRegion },
  ];
  const tipRows = i => {
    const rows = [{ label: opts.find(o => o.value === mode).label, value: sc.value(i), color: sc.color(i) }];
    if (mode !== 'LE') rows.push({ label: T.v.LE, value: fmtV(fmt, 'LE', D.X.LE[i]) });
    if (sc.pct && D.X[mode][i] != null) rows.push({ label: T.mapPct, value: T.pctShort(Math.round(pctRank(mode, i))) });
    return rows;
  };
  return (
    <Panel title={T.mapWorldTitle} sub={T.mapWorldSub} className="wb-worldpanel" aside={
      <Select value={mode} onChange={m => { setMode(m); track('map_mode', { m }); }} label={T.mapMode} options={opts} />
    }>
      <WorldMap color={sc.color} sel={sel} onPick={i => { setSel(i); track('map_pick', { c: D.countries[i].id }); }} tipRows={tipRows} lang={lang} T={T} label={T.mapWorldTitle} />
      <div className="wb-mapfoot">
        {sc.cats
          ? <div className="wb-legend wb-maplegend">{sc.cats.map(([n, c]) => <span key={n} style={{ '--c': c }}><i />{n}</span>)}</div>
          : (
            <div className="wb-mapscale">
              <i style={{ background: `linear-gradient(90deg, ${sc.grad.join(', ')})` }} />
              <small>{sc.lo}</small><small>{sc.pct ? T.medianShort + ' ' + sc.mid : sc.mid}</small><small>{sc.hi}</small>
              <span className="wb-nodata"><b />{T.noData}</span>
            </div>
          )}
        {sel != null && (
          <div className="wb-mapsel">
            <span><b>{cName(sel, lang)}</b> · {sc.value(sel)}</span>
            <button type="button" className="wb-link" onClick={() => { go('country'); track('map_profile', { c: D.countries[sel].id }); }}>{T.mapOpenProfile}</button>
          </div>
        )}
      </div>
      <p className="wb-note">{T.mapNote}</p>
    </Panel>
  );
}
