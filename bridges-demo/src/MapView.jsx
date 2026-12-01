// Карта Києва: вода, дороги за класами, метро й залізниця, щільність населення чи робочих місць, мости з завантаженням,
// маршрут і альтернативи. Перетягування і щипок для зсуву та масштабу, колесо з Ctrl (або після клацання по карті),
// точки маршруту перетягуються, клацання по мосту перекриває або відкриває його.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { NET } from './model/net.js';
import { NX, NY, NS, ROAD_PATHS, nearest, BR } from './model/graph.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { loadColor, PIN, POP, JOBS, METRO, ROUTE, ALT, BRAND } from './colors.js';

const HOME = { x0: -1500, y0: -1950, x1: 2750, y1: 1750 };   // усі мости й типові точки маршрутів
const K_MIN = 0.03, K_MAX = 1.6;
const ptsD = pts => pts.length ? 'M' + pts.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join('L') : '';
const NAMES = NET.labels;

function polyMid(pts) {
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= L / 2) { const t = (L / 2 - acc) / (d || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; }
    acc += d;
  }
  return pts[0];
}

// Статичні шари (не залежать від стану моделі)
const Static = memo(function Static({ layers }) {
  const dens = useMemo(() => {
    const D = NET.dens; let mp = 1, mj = 1;
    for (let i = 0; i < D.length; i += 4) { mp = Math.max(mp, D[i + 2]); mj = Math.max(mj, D[i + 3]); }
    const mk = (off, m) => {
      let s = '';
      for (let i = 0; i < D.length; i += 4) {
        const v = D[i + off]; if (v < 1) continue;
        const r = Math.max(5, 40 * Math.sqrt(v / m)), x = (D[i] + 0.5) * 100, y = (D[i + 1] + 0.5) * 100;
        s += `M${(x - r).toFixed(0)} ${y}a${r.toFixed(0)} ${r.toFixed(0)} 0 1 0 ${(2 * r).toFixed(0)} 0a${r.toFixed(0)} ${r.toFixed(0)} 0 1 0 ${(-2 * r).toFixed(0)} 0`;
      }
      return s;
    };
    return { pop: mk(2, mp), jobs: mk(3, mj) };
  }, []);
  const rails = useMemo(() => NET.rails.map(ptsD).join(''), []);
  const metro = useMemo(() => [1, 2, 3].map(k => NET.metro[k].map(ptsD).join('')), []);
  return (
    <g className="kb-static">
      {layers.pop && <path d={dens.pop} fill={POP} className="kb-dens" />}
      {layers.jobs && <path d={dens.jobs} fill={JOBS} className="kb-dens" />}
      <path d={NET.water} className="kb-water" fillRule="evenodd" />
      <path d={NET.water} className="kb-water-edge" fillRule="evenodd" vectorEffect="non-scaling-stroke" />
      {layers.rail && <path d={rails} className="kb-rail" vectorEffect="non-scaling-stroke" />}
      {[3, 2, 1, 0].map(c => <path key={c} d={ROAD_PATHS[c]} className={'kb-road c' + c} vectorEffect="non-scaling-stroke" />)}
      {layers.metro && metro.map((d, i) => <path key={i} d={d} stroke={METRO[i + 1]} className="kb-metro" vectorEffect="non-scaling-stroke" />)}
    </g>
  );
});

export default function MapView({ T, fmt, lang, dir, pins, onPin, bstate, onToggle, routes, focus, setFocus, layers, cutting }) {
  const box = useRef(null), svgRef = useRef(null);
  const [size, setSize] = useState({ W: 800, H: 560 });
  const [view, setView] = useState(null);
  const [tip, setTip] = useState(null);
  const [hint, setHint] = useState(false);
  const vref = useRef(null); vref.current = view;
  const armed = useRef(false), ptrs = useRef(new Map()), gest = useRef(null), raf = useRef(0);

  const fit = (r, W, H) => { const k = Math.min(W / (r.x1 - r.x0), H / (r.y1 - r.y0)) * 0.96; return { cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2, k }; };
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      const W = el.clientWidth, H = el.clientHeight;
      setSize(s => (s.W === W && s.H === H ? s : { W, H }));
      setView(v => v || fit(HOME, W, H));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { W, H } = size;
  const v = view || fit(HOME, W, H);
  const sx = x => (x - v.cx) * v.k + W / 2, sy = y => (y - v.cy) * v.k + H / 2;
  const toWorld = (px, py) => [(px - W / 2) / v.k + v.cx, (py - H / 2) / v.k + v.cy];

  const zoomAt = (px, py, f) => {
    const cur = vref.current || v, k = Math.max(K_MIN, Math.min(K_MAX, cur.k * f));
    const wx = (px - W / 2) / cur.k + cur.cx, wy = (py - H / 2) / cur.k + cur.cy;
    setView({ k, cx: wx - (px - W / 2) / k, cy: wy - (py - H / 2) / k });
  };
  useEffect(() => {
    const el = svgRef.current; if (!el) return undefined;
    let ht = 0;
    const onWheel = e => {
      if (!(e.ctrlKey || e.metaKey || armed.current)) { setHint(true); clearTimeout(ht); ht = setTimeout(() => setHint(false), 1400); return; }
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); clearTimeout(ht); };
  }, [W, H]);

  const local = e => { const r = svgRef.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onDown = e => {
    armed.current = true;
    const [x, y] = local(e);
    ptrs.current.set(e.pointerId, [x, y]);
    try { svgRef.current.setPointerCapture(e.pointerId); } catch { /* */ }
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      gest.current = { type: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v0: vref.current || v, m0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      return;
    }
    const t = e.target.closest ? e.target.closest('[data-pin],[data-b]') : null;
    const pin = t && t.dataset.pin, b = t && t.dataset.b;
    gest.current = { type: pin ? 'pin' : 'pan', pin, b: b != null ? +b : null, x0: x, y0: y, v0: vref.current || v, moved: false };
    if (pin) e.preventDefault();
  };
  const onMove = e => {
    if (!ptrs.current.has(e.pointerId)) {
      const t = e.target.closest ? e.target.closest('[data-b]') : null;
      if (t) { const [x, y] = local(e); setTip({ b: +t.dataset.b, x, y }); } else if (tip) setTip(null);
      return;
    }
    const [x, y] = local(e); ptrs.current.set(e.pointerId, [x, y]);
    const g = gest.current; if (!g) return;
    if (g.type === 'pinch' && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const k = Math.max(K_MIN, Math.min(K_MAX, g.v0.k * d / g.d0));
      const wx = (g.m0[0] - W / 2) / g.v0.k + g.v0.cx, wy = (g.m0[1] - H / 2) / g.v0.k + g.v0.cy;
      setView({ k, cx: wx - (m[0] - W / 2) / k, cy: wy - (m[1] - H / 2) / k });
      return;
    }
    if (Math.hypot(x - g.x0, y - g.y0) > 4) g.moved = true;
    if (g.type === 'pan' && g.moved) { setTip(null); setView({ k: g.v0.k, cx: g.v0.cx - (x - g.x0) / g.v0.k, cy: g.v0.cy - (y - g.y0) / g.v0.k }); }
    if (g.type === 'pin') {
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => { const [wx, wy] = toWorld(x, y), s = g.pin === 'L' ? 0 : 1; onPin(s, nearest(wx, wy, s), true); });
    }
  };
  const onUp = e => {
    const g = gest.current; ptrs.current.delete(e.pointerId);
    if (ptrs.current.size === 1 && g && g.type === 'pinch') { const [p] = [...ptrs.current.values()]; gest.current = { type: 'pan', x0: p[0], y0: p[1], v0: vref.current, moved: true }; return; }
    if (ptrs.current.size) return;
    gest.current = null;
    if (g && g.type === 'pin') {
      cancelAnimationFrame(raf.current);
      const s = g.pin === 'L' ? 0 : 1;
      if (g.moved && e.type !== 'pointercancel') { const [x, y] = local(e), [wx, wy] = toWorld(x, y); onPin(s, nearest(wx, wy, s), false); } else onPin(s, null, false);
      return;
    }
    if (!g || g.moved || e.type === 'pointercancel') return;
    if (g.b != null) { onToggle(g.b); return; }
    if (g.type === 'pan') {
      const [x, y] = local(e), [wx, wy] = toWorld(x, y);
      // клацання по березі переносить точку цього берега
      const n = nearest(wx, wy, 0), m = nearest(wx, wy, 1);
      const dl = (NX[n] - wx) ** 2 + (NY[n] - wy) ** 2, dr = (NX[m] - wx) ** 2 + (NY[m] - wy) ** 2;
      onPin(dl <= dr ? 0 : 1, dl <= dr ? n : m, false);
    }
  };

  const bridges = BR.map((B, b) => {
    const st = bstate[b], col = st.open ? loadColor(st.x) : BRAND.slate, d = B.geo.map(ptsD).join('');
    return (
      <g key={B.id} className={'kb-br' + (st.open ? '' : ' closed') + (cutting === b ? ' cut' : '') + (focus === b ? ' focus' : '')} style={{ '--bc': col }}>
        <path d={d} className="kb-br-glow" vectorEffect="non-scaling-stroke" />
        <path d={d} className="kb-br-deck" vectorEffect="non-scaling-stroke" />
        <path d={d} className="kb-br-hit" data-b={b} vectorEffect="non-scaling-stroke" />
      </g>
    );
  });
  const best = routes.find(r => r.best);
  const alts = routes.filter(r => !r.best && Number.isFinite(r.time)).slice(0, 2);
  const shown = focus != null ? routes.find(r => r.b === focus && !r.best) : null;
  const t = v.k;
  const pinPos = pins.map(n => (n != null ? [sx(NX[n]), sy(NY[n])] : null));
  const origin = dir === 0 ? 0 : 1;

  return (
    <div className="kb-map" ref={box}>
      <svg ref={svgRef} width={W} height={H} role="img" aria-label={T.mp.mapLabel}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onPointerLeave={() => { if (!ptrs.current.size) { armed.current = false; setTip(null); } }}>
        <defs>
          <filter id="kbGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
          <radialGradient id="kbVig" cx="50%" cy="45%" r="75%"><stop offset="60%" stopColor="#05080E" stopOpacity="0" /><stop offset="100%" stopColor="#05080E" stopOpacity=".75" /></radialGradient>
        </defs>
        <rect width={W} height={H} className="kb-map-bg" />
        <g transform={`translate(${W / 2 - v.cx * t} ${H / 2 - v.cy * t}) scale(${t})`}>
          <Static layers={layers} />
          {alts.map(r => <path key={'a' + r.b} d={ptsD(r.pts)} className="kb-alt" vectorEffect="non-scaling-stroke" />)}
          {shown && <path d={ptsD(shown.pts)} className="kb-alt focus" vectorEffect="non-scaling-stroke" />}
          {bridges}
          {best && <g className="kb-route" key={'r' + best.b + '-' + dir}>
            <path d={ptsD(best.pts)} className="kb-route-glow" vectorEffect="non-scaling-stroke" />
            <path d={ptsD(best.pts)} className="kb-route-core" vectorEffect="non-scaling-stroke" />
            <path d={ptsD(best.pts)} className="kb-route-flow" vectorEffect="non-scaling-stroke" />
          </g>}
        </g>
        <rect width={W} height={H} fill="url(#kbVig)" pointerEvents="none" />
        {layers.names && <g className="kb-names" pointerEvents="none">
          {NAMES.map(([uk, en, x, y, s]) => { const px = sx(x), py = sy(y); if (px < -40 || px > W + 40 || py < -10 || py > H + 10) return null;
            return <text key={uk} x={px} y={py} className={'kb-name ' + s}>{lang === 'en' ? en : uk}</text>; })}
        </g>}
        <g className="kb-blabels" pointerEvents="none">
          {BR.map((B, b) => {
            const st = bstate[b], [mx, my] = B.mid, px = sx(mx), py = sy(my);
            if (px < -60 || px > W + 60 || py < -20 || py > H + 20) return null;
            const txt = st.open ? fmt.pct(st.x) + (st.full && st.lanes < st.full ? ` · ${st.lanes}/${st.full}` : '') : T.br.closed;
            const name = lang === 'en' ? B.en : B.uk, wl = Math.max(name.length, txt.length) * 6.6 + 18;
            return (
              <g key={B.id} transform={`translate(${px + 16} ${py - 12})`} className={'kb-bl' + (st.open ? '' : ' closed')} style={{ '--bc': st.open ? loadColor(st.x) : BRAND.slate }}>
                <rect x="0" y="-11" width={wl} height="34" rx="8" />
                <text x="9" y="3" className="n">{name}</text>
                <text x="9" y="17" className="v">{txt}</text>
                {!st.open && <g transform={`translate(${-16} ${12})`} className="kb-cutmark"><circle r="9" /><path d="M-4 -4L4 4M4 -4L-4 4" /></g>}
              </g>
            );
          })}
        </g>
        {best && (() => {
          const B = BR[best.b], px = sx(B.mid[0]), py = sy(B.mid[1]);
          return <g transform={`translate(${px - 14} ${py + 26})`} className="kb-rtag" pointerEvents="none"><rect x={-74} y="-12" width="88" height="24" rx="12" /><text x={-30} y="4" textAnchor="middle">{fmt.min(best.time)}</text></g>;
        })()}
        {pinPos.map((p, s) => p && (
          <g key={s} transform={`translate(${p[0]} ${p[1]})`} className={'kb-pin' + (s === origin ? ' org' : '')} style={{ '--pc': PIN[s] }} data-pin={s === 0 ? 'L' : 'R'}>
            <circle r="22" className="hit" />
            <circle r="13" className="ring" />
            <circle r="9" className="dot" />
            <text y="4" textAnchor="middle">{s === origin ? 'A' : 'B'}</text>
          </g>
        ))}
      </svg>
      {tip && bstate[tip.b] && (() => {
        const st = bstate[tip.b], B = BR[tip.b], right = tip.x > W * 0.6;
        return (
          <div className="kb-tip" style={right ? { right: W - tip.x + 14, top: tip.y + 8 } : { left: tip.x + 14, top: tip.y + 8 }} role="status">
            <b>{lang === 'en' ? B.enL : B.ukL}</b>
            {st.open ? <>
              <span>{T.mp.flow}: <em>{fmt.vph(st.v)}</em></span>
              <span>{T.mp.cap}: <em>{fmt.vph(st.cap)}</em> · {st.lanes} {T.pl.lanes(st.lanes)}</span>
              <span>{T.mp.delay}: <em>{fmt.min(st.delay)}</em>{st.Q > 1 ? <> · {T.mp.qlen} <em>{fmt.int(st.Q)}</em></> : null}</span>
            </> : <span>{T.br.closed}</span>}
            <small>{st.open ? T.mp.hint.split('.')[0] : ''}</small>
          </div>
        );
      })()}
      <div className="kb-zoom">
        <button type="button" className="icon-btn" aria-label={T.mp.zoomIn} title={T.mp.zoomIn} onClick={() => zoomAt(W / 2, H / 2, 1.5)}><Icon name="plus" size={16} /></button>
        <button type="button" className="icon-btn" aria-label={T.mp.zoomOut} title={T.mp.zoomOut} onClick={() => zoomAt(W / 2, H / 2, 1 / 1.5)}><Icon name="minus" size={16} /></button>
        <button type="button" className="icon-btn" aria-label={T.mp.reset} title={T.mp.reset} onClick={() => setView(fit(HOME, W, H))}><Icon name="locate" size={16} /></button>
      </div>
      <div className={'kb-wheel-hint' + (hint ? ' on' : '')} aria-hidden="true">{lang === 'en' ? 'Ctrl + wheel or click the map to zoom' : 'Ctrl + колесо або клацніть по карті для масштабу'}</div>
      <div className="kb-attr">© OpenStreetMap contributors · OpenMapTiles</div>
    </div>
  );
}
