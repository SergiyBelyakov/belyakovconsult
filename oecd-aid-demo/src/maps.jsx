// Карти демо: контури Natural Earth у проєкції Equal Earth з wb-demo/src/model/world.js (Україна в міжнародно
// визнаних кордонах, разом з АР Крим і Севастополем; перевірка у wb-demo/analysis/worldmap.py).
// Карта потоків: дуги від донорів до Києва; хороплет: колір за показником. Наближення кнопками, подвійним кліком, Ctrl+коліщатком.
import { useMemo, useRef, useState } from 'react';
import { WORLD } from '../../wb-demo/src/model/world.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Tip, useWidth, reduced } from './charts.jsx';
import { D, UKR_COL, buzz } from './common.jsx';

const NODATA = '#1B2230', OTHER = '#121822';
const clampV = (k, x, y) => { const mx = WORLD.w * (k - 1), my = WORLD.h * (k - 1); return { k, x: Math.min(0, Math.max(-mx, x)), y: Math.min(0, Math.max(-my, y)) }; };
// вид, що вміщує прямокутник [x0, y0, x1, y1] координат карти
export function fitView(b) {
  const k = Math.max(1, Math.min(8, Math.min(WORLD.w / (b[2] - b[0]), WORLD.h / (b[3] - b[1]))));
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  return clampV(k, WORLD.w / 2 - cx * k, WORLD.h / 2 - cy * k);
}

function useZoom(init) {
  const [view, setView] = useState(init || { k: 1, x: 0, y: 0 });
  const zoomAt = (f, cx = WORLD.w / 2, cy = WORLD.h / 2) => setView(v => { const k = Math.min(8, Math.max(1, v.k * f)); const r = k / v.k; return clampV(k, cx - (cx - v.x) * r, cy - (cy - v.y) * r); });
  return { view, setView, zoomAt };
}

function MapFrame({ children, label, view, setView, zoomAt, T, tip, W, H, refEl, extra }) {
  const drag = useRef(null);
  const s = W / WORLD.w;
  const local = e => { const b = refEl.current.getBoundingClientRect(); return [(e.clientX - b.left) / s, (e.clientY - b.top) / s]; };
  return (
    <div className="oa-chart oa-map" ref={refEl} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`}
        onPointerDown={e => { if (view.k > 1) drag.current = { p: local(e), v: view, moved: false }; }}
        onPointerMove={e => { const d = drag.current; if (!d) return; const [x, y] = local(e); const dx = x - d.p[0], dy = y - d.p[1]; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; if (d.moved) setView(clampV(d.v.k, d.v.x + dx, d.v.y + dy)); }}
        onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
        onWheel={e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); }}
        onDoubleClick={e => { const [x, y] = local(e); zoomAt(1.8, x, y); }}
        style={{ cursor: view.k > 1 ? 'grab' : 'default' }}>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>{children(drag)}</g>
      </svg>
      <div className="oa-zoom">
        {extra}
        <button type="button" onClick={() => zoomAt(1.6)} aria-label={T.zoomIn}><Icon name="plus" size={16} /></button>
        <button type="button" onClick={() => zoomAt(1 / 1.6)} aria-label={T.zoomOut} disabled={view.k <= 1}><span aria-hidden="true">−</span></button>
        <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label={T.zoomReset} disabled={view.k <= 1}><Icon name="reset" size={14} /></button>
      </div>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// Хороплет: colorOf(id) повертає колір або null (немає даних), tipOf(id) підказку
export function GeoMap({ colorOf, tipOf, sel, onPick, T, label, init, extra }) {
  const ref = useRef(null); const W = useWidth(ref, 900);
  const H = Math.round((W * WORLD.h) / WORLD.w);
  const [tip, setTip] = useState(null);
  const z = useZoom(init);
  const sw = 0.6 / z.view.k;
  const selShape = sel ? WORLD.shapes.find(sh => sh.id === sel) : null;
  const show = (e, id) => { const b = ref.current.getBoundingClientRect(); const t = tipOf(id); if (t) setTip({ x: e.clientX - b.left, y: e.clientY - b.top, ...t }); };
  return (
    <MapFrame label={label} {...z} T={T} tip={tip} W={W} H={H} refEl={ref} extra={extra}>
      {drag => (
        <g onMouseLeave={() => setTip(null)}>
          {WORLD.shapes.map(sh => {
            const c = colorOf(sh.id);
            const known = c != null;
            return (
              <g key={sh.id} className={'oa-geo' + (known ? '' : ' x') + (sel === sh.id ? ' on' : '')}
                onMouseMove={known ? e => { if (!drag.current?.moved) show(e, sh.id); } : undefined}
                onClick={known && onPick ? () => { if (!drag.current?.moved) { buzz(); onPick(sh.id); } } : undefined}>
                {sh.d && <path d={sh.d} fill={known ? c : OTHER} strokeWidth={sw} />}
                {sh.dot && known && <circle cx={sh.dot[0]} cy={sh.dot[1]} r={2.6 / Math.sqrt(z.view.k)} fill={c} strokeWidth={sw} />}
              </g>
            );
          })}
          {selShape && <g className="oa-geo-sel" pointerEvents="none">{selShape.d && <path d={selShape.d} fill="none" strokeWidth={1.6 / z.view.k} />}</g>}
        </g>
      )}
    </MapFrame>
  );
}

// Карта потоків: дуги від донорів до Києва, товщина за сумою, колір за групою донора
export function FlowMap({ flows, fill, tipOf, sel, onPick, T, label, init, extra, maxV }) {
  const ref = useRef(null); const W = useWidth(ref, 900);
  const H = Math.round((W * WORLD.h) / WORLD.w);
  const [tip, setTip] = useState(null);
  const z = useZoom(init);
  const k = z.view.k;
  const [kx, ky] = D.kyiv;
  const still = reduced();
  const arcs = useMemo(() => flows.filter(f => f.v > 0 && f.xy).sort((a, b) => a.v - b.v).map(f => {
    const [x1, y1] = f.xy, dx = kx - x1, dy = ky - y1, L = Math.hypot(dx, dy) || 1;
    const bend = Math.min(0.35, 18 / Math.sqrt(L)) * L;   // дуга вигинається вгору, коротші дуги крутіші
    const cx = (x1 + kx) / 2 - (dy / L) * bend * (dx < 0 ? -1 : 1), cy = (y1 + ky) / 2 - Math.abs(dx / L) * bend;
    return { ...f, d: `M${x1} ${y1}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${kx} ${ky}`, w: 0.5 + 7 * Math.sqrt(f.v / maxV) };
  }), [flows, maxV]);
  const show = (e, id) => { const b = ref.current.getBoundingClientRect(); const t = tipOf(id); if (t) setTip({ x: e.clientX - b.left, y: e.clientY - b.top, ...t }); };
  return (
    <MapFrame label={label} {...z} T={T} tip={tip} W={W} H={H} refEl={ref} extra={extra}>
      {drag => (
        <g onMouseLeave={() => setTip(null)}>
          {WORLD.shapes.map(sh => {
            const f = sh.id === 'UKR' ? UKR_COL : fill(sh.id);
            return (
              <g key={sh.id} className={'oa-geo' + (f ? '' : ' x') + (sel === sh.id ? ' on' : '') + (sh.id === 'UKR' ? ' ukr' : '')}
                onMouseMove={f && sh.id !== 'UKR' ? e => { if (!drag.current?.moved) show(e, sh.id); } : undefined}
                onClick={f && onPick && sh.id !== 'UKR' ? () => { if (!drag.current?.moved) { buzz(); onPick(sh.id); } } : undefined}>
                {sh.d && <path d={sh.d} fill={f || NODATA} strokeWidth={0.5 / k} />}
                {sh.dot && f && <circle cx={sh.dot[0]} cy={sh.dot[1]} r={2.4 / Math.sqrt(k)} fill={f} strokeWidth={0.5 / k} />}
              </g>
            );
          })}
          <g className="oa-arcs">
            {arcs.map(a => (
              <g key={a.id} className={'oa-arc' + (sel === a.id ? ' on' : '') + (sel && sel !== a.id ? ' dim' : '')} onMouseMove={e => { if (!drag.current?.moved) show(e, a.id); }} onClick={() => { if (!drag.current?.moved && onPick) { buzz(); onPick(a.id); } }}>
                <path d={a.d} className="oa-arc-hit" strokeWidth={Math.max(6, a.w + 4) / k} />
                <path d={a.d} className="oa-arc-l" stroke={a.color} strokeWidth={a.w / k} />
                {!still && a.w > 1.2 && <path d={a.d} className="oa-arc-p" strokeWidth={Math.max(0.6, a.w * 0.45) / k} style={{ strokeDasharray: `${3 / k} ${22 / k}`, animationDuration: `${Math.max(1.6, 4.2 - a.w * 0.3)}s` }} />}
              </g>
            ))}
          </g>
          <g className="oa-kyiv" pointerEvents="none">
            {!still && <circle cx={kx} cy={ky} r={5 / k} className="oa-kyiv-ping" />}
            <circle cx={kx} cy={ky} r={2.6 / k} />
          </g>
        </g>
      )}
    </MapFrame>
  );
}
