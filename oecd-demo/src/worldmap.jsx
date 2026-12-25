// Клікабельна карта: контури країн Natural Earth у проєкції Equal Earth зі спільного файлу демо Світового банку.
// Україна в межах 1991 року разом з АР Крим і Севастополем (див. wb-demo/analysis/worldmap.py).
import { useMemo, useRef, useState } from 'react';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Tip, useWidth } from './charts.jsx';
import { WORLD } from '../../wb-demo/src/model/world.js';
import { cName, buzz } from './common.jsx';

const OTHER = '#121822';
// Та сама проєкція, що й у worldmap.py: потрібна, щоб наблизити карту до Європи
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
const ee = (lon, lat) => {
  const lam = (lon * Math.PI) / 180, th = Math.asin((Math.sqrt(3) / 2) * Math.sin((lat * Math.PI) / 180));
  return [(2 * Math.sqrt(3) * lam * Math.cos(th)) / (3 * (9 * A4 * th ** 8 + 7 * A3 * th ** 6 + 3 * A2 * th ** 2 + A1)), th * (A4 * th ** 8 + A3 * th ** 6 + A2 * th ** 2 + A1)];
};
const XMAX = ee(180, 0)[0], SCALE = WORLD.w / (2 * XMAX), TOP = ee(0, 84)[1];
const proj = (lon, lat) => { const [x, y] = ee(lon, lat); return [(x + XMAX) * SCALE, (TOP - y) * SCALE]; };
const FOCUS = { europe: [[-25, 34], [45, 71]], world: null };
function focusView(name, aspect) {
  const f = FOCUS[name]; if (!f) return { k: 1, x: 0, y: 0 };
  const pts = [proj(f[0][0], f[0][1]), proj(f[1][0], f[1][1]), proj(f[0][0], f[1][1]), proj(f[1][0], f[0][1])];
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  const k = Math.min(8, WORLD.w / (x1 - x0), WORLD.h / (y1 - y0));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const mx = WORLD.w * (k - 1), my = WORLD.h * (k - 1);
  return { k, x: Math.min(0, Math.max(-mx, WORLD.w / 2 - cx * k)), y: Math.min(0, Math.max(-my, WORLD.h / 2 - cy * k)) };
}

export function WorldMap({ colorOf, sel, onPick, tipRows, lang, T, label, focus = 'world', mapId = id => id }) {
  const ref = useRef(null); const W = useWidth(ref, 900);
  const H = Math.round((W * WORLD.h) / WORLD.w);
  const [tip, setTip] = useState(null);
  const [view, setView] = useState(() => focusView(focus));
  const drag = useRef(null);
  const s = W / WORLD.w;
  const clamp = (k, x, y) => { const mx = WORLD.w * (k - 1), my = WORLD.h * (k - 1); return { k, x: Math.min(0, Math.max(-mx, x)), y: Math.min(0, Math.max(-my, y)) }; };
  const zoomAt = (f, cx = WORLD.w / 2, cy = WORLD.h / 2) => setView(v => { const k = Math.min(10, Math.max(1, v.k * f)); const r = k / v.k; return clamp(k, cx - (cx - v.x) * r, cy - (cy - v.y) * r); });
  const local = e => { const b = ref.current.getBoundingClientRect(); return [(e.clientX - b.left) / s, (e.clientY - b.top) / s]; };
  const shapes = useMemo(() => WORLD.shapes.map(sh => ({ ...sh, did: mapId(sh.id) })), [mapId]);
  const show = (e, id) => { if (drag.current?.moved) return; const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: cName(id, lang), rows: tipRows(id) }); };
  const pick = id => { if (drag.current?.moved) return; buzz(); onPick && onPick(id); };
  const selShapes = sel != null ? shapes.filter(sh => sh.did === sel) : [];
  const sw = 0.6 / view.k;
  return (
    <div className="oe-chart oe-worldmap" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} onMouseLeave={() => setTip(null)}
        onPointerDown={e => { if (view.k > 1) drag.current = { p: local(e), v: view, moved: false }; }}
        onPointerMove={e => { const d = drag.current; if (!d) return; const [x, y] = local(e); const dx = x - d.p[0], dy = y - d.p[1]; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; if (d.moved) { setTip(null); setView(clamp(d.v.k, d.v.x + dx, d.v.y + dy)); } }}
        onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
        onWheel={e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); }}
        onDoubleClick={e => { const [x, y] = local(e); zoomAt(1.8, x, y); }}
        style={{ cursor: view.k > 1 ? 'grab' : 'default' }}>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {shapes.map(sh => {
            const c = colorOf(sh.did);
            if (!c) return sh.d ? <path key={sh.id} d={sh.d} className="oe-geo-x" fill={OTHER} strokeWidth={sw} /> : null;
            return (
              <g key={sh.id} className={'oe-geo' + (sel === sh.did ? ' on' : '')} onMouseMove={e => show(e, sh.did)} onClick={() => pick(sh.did)}>
                {sh.d && <path d={sh.d} fill={c} strokeWidth={sw} />}
                {sh.dot && <circle cx={sh.dot[0]} cy={sh.dot[1]} r={2.6 / Math.sqrt(view.k)} fill={c} strokeWidth={sw} />}
              </g>
            );
          })}
          {selShapes.map(sh => (
            <g key={'s' + sh.id} className="oe-geo-sel" pointerEvents="none">
              {sh.d && <path d={sh.d} fill="none" strokeWidth={1.6 / view.k} />}
              {sh.dot && <circle cx={sh.dot[0]} cy={sh.dot[1]} r={4 / Math.sqrt(view.k)} fill="none" strokeWidth={1.4 / view.k} />}
            </g>
          ))}
        </g>
      </svg>
      <div className="oe-zoom">
        <button type="button" onClick={() => zoomAt(1.6)} aria-label={T.zoomIn}><Icon name="plus" size={16} /></button>
        <button type="button" onClick={() => zoomAt(1 / 1.6)} aria-label={T.zoomOut} disabled={view.k <= 1}><span aria-hidden="true">−</span></button>
        <button type="button" onClick={() => setView(focusView(focus))} aria-label={T.zoomReset}><Icon name="reset" size={14} /></button>
      </div>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// Легенда-градієнт під картою
export function MapScale({ grad, lo, mid, hi, T, extra }) {
  return (
    <div className="oe-mapscale">
      <i style={{ background: `linear-gradient(90deg, ${grad.join(', ')})` }} />
      <small>{lo}</small><small>{mid}</small><small>{hi}</small>
      {extra}
      <span className="oe-nodata"><b />{T.outside}</span>
    </div>
  );
}
