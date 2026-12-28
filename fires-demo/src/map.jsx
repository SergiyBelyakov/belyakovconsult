// Карта світу на canvas: контури країн Natural Earth (Україна з АР Крим і Севастополем, як у wb-demo/analysis/worldmap.py),
// шари теплових аномалій із сітки 1° і підкладки 0,25° (MODIS) та 0,1° (VIIRS). Наближення кнопками, подвійним кліком
// і Ctrl+коліщатком, перетягування, підказка для клітинки, клік обирає країну.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../dashboard/src/icons.jsx';
import { WORLD } from '../../wb-demo/src/model/world.js';
import { useWidth, Tip } from '../../oecd-demo/src/charts.jsx';
import { D, MAP, NY, CI, C, SPHERE, invert, heat, rgba, CL_C, MONTH_C, UP, DOWN, NS, BRAND, mix, cName, buzz } from './common.jsx';

const SHAPES = typeof Path2D === 'undefined' ? [] : WORLD.shapes.map(s => ({ id: s.id, ci: CI[s.id], p: s.d ? new Path2D(s.d) : null, dot: s.dot }));
const SPH = typeof Path2D === 'undefined' ? null : new Path2D(SPHERE);
const IMG = {};
function useImage(src) {
  const [img, setImg] = useState(IMG[src] && IMG[src].complete ? IMG[src] : null);
  useEffect(() => {
    if (!src) return;
    let im = IMG[src];
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; IMG[src] = im; }
    if (im.complete && im.naturalWidth) { setImg(im); return; }
    const on = () => setImg(im); im.addEventListener('load', on); return () => im.removeEventListener('load', on);
  }, [src]);
  return img;
}

// шкала для річної щільності: логарифм до 99,5-го процентиля всіх клітинок і років
export function densScale(g) {
  if (g._dmax) return g._dmax;
  const v = [];
  for (let i = 0; i < g.n; i++) {
    const a = areaKm(g, i);
    for (let y = 0; y < NY; y++) { const x = g.y[i * NY + y]; if (x) v.push((x / a) * 1000); }
  }
  v.sort((a, b) => a - b);
  g._dmax = v.length ? v[Math.floor(v.length * 0.995)] : 1;
  const m = [];
  for (let i = 0; i < g.n; i++) for (let k = 0; k < 12; k++) { const x = ((g.tot[i] / NY) * (g.m[i * 12 + k] / 255)) / areaKm(g, i) * 1000; if (x > 0) m.push(x); }
  m.sort((a, b) => a - b);
  g._mmax = m.length ? m[Math.floor(m.length * 0.995)] : 1;
  return g._dmax;
}
const RAD = Math.PI / 180;
export function areaKm(g, i) {
  if (!g._area) {
    g._area = new Float32Array(g.n);
    for (let j = 0; j < g.n; j++) { const la = Math.floor(g.id[j] / 360) - 90; g._area[j] = 6371.0088 ** 2 * RAD * (Math.sin((la + 1) * RAD) - Math.sin(la * RAD)) * Math.max(0.02, g.land[j] / 255); }
  }
  return g._area[i];
}

// колір клітинки для режиму карти: [колір, прозорість] або null
export function cellStyle(g, i, mode, yi, month) {
  if (mode === 'year') {
    const x = g.y[i * NY + yi]; if (!x) return null;
    const t = Math.log10(1 + (x / areaKm(g, i)) * 1000) / Math.log10(1 + densScale(g));
    return [heat(t), 0.35 + 0.65 * Math.min(1, t)];
  }
  if (mode === 'month') {
    densScale(g);
    const x = ((g.tot[i] / NY) * (g.m[i * 12 + month] / 255)) / areaKm(g, i) * 1000; if (x <= 0) return null;
    const t = Math.log10(1 + x) / Math.log10(1 + g._mmax);
    return [heat(t), 0.3 + 0.7 * Math.min(1, t)];
  }
  if (mode === 'trend') {
    const s = g.sig[i];
    if (s === 1 || s === 2) { const t = Math.min(1, Math.abs(g.tr[i]) / 100 / 8); return [s === 1 ? UP : DOWN, 0.4 + 0.6 * t]; }
    if (s === 3) return [NS, 0.55];
    return null;
  }
  if (mode === 'regime') { const c = g.cl[i]; return c === 255 ? null : [CL_C[c], 0.9]; }
  if (mode === 'peak') {
    if (g.tot[i] < 50) return null;
    const m = g.cm[i] / 20, a = Math.floor(m) % 12, b = (a + 1) % 12;
    return [mix(MONTH_C[a], MONTH_C[b], m - Math.floor(m)), 0.25 + 0.75 * (g.R[i] / 255)];
  }
  return null;
}

// «до і після» на карті: середні виявлення за рік у двох періодах (cmp.ma, cmp.mb), повзунок або різниця
function drawCompare(ctx, g, cmp, k, base, clipLeft) {
  const q = g.quad;
  const cell = (i, color, alpha) => { const o = i * 8; ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(q[o], q[o + 1]); ctx.lineTo(q[o + 2], q[o + 3]); ctx.lineTo(q[o + 4], q[o + 5]); ctx.lineTo(q[o + 6], q[o + 7]); ctx.closePath(); ctx.fill(); };
  const heatCells = vals => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const L = Math.log10(1 + cmp.dmax);
    for (let i = 0; i < g.n; i++) { const v = vals[i]; if (!(v > 0)) continue; const t = Math.min(1, Math.log10(1 + (v / areaKm(g, i)) * 1000) / L); cell(i, heat(t), 0.35 + 0.65 * t); }
    ctx.restore();
  };
  if (cmp.view === 'diff') {
    ctx.save();
    for (let i = 0; i < g.n; i++) {
      const a = cmp.ma[i], b = cmp.mb[i]; if (Math.max(a, b) < cmp.thr) continue;
      const r = Math.log2((b + 1) / (a + 1));
      if (Math.abs(r) < 0.25) cell(i, NS, 0.55);
      else cell(i, r > 0 ? UP : DOWN, 0.3 + 0.7 * Math.min(1, Math.abs(r) / 2));
    }
    ctx.restore();
    return;
  }
  heatCells(cmp.mb);
  ctx.save(); clipLeft(); base(); heatCells(cmp.ma); ctx.restore();
}

export function FireMap({ g, mode, yi = 0, month = 0, sel, onPick, base, T, lang, fmt, label, tipExtra, onCell, cmp }) {
  const ref = useRef(null), cv = useRef(null), hit = useRef(null), swipe = useRef(false);
  const W = useWidth(ref, 900);
  const H = Math.round((W * MAP.h) / MAP.w);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [tip, setTip] = useState(null);
  const drag = useRef(null);
  const clim = useImage(mode === 'clim' ? base + 'data/map_clim.webp' : null);
  const viirs = useImage(mode === 'viirs' ? base + 'data/map_viirs.webp' : null);
  const s = W / MAP.w;
  const clamp = (k, x, y) => { const mx = MAP.w * (k - 1), my = MAP.h * (k - 1); return { k, x: Math.min(0, Math.max(-mx, x)), y: Math.min(0, Math.max(-my, y)) }; };
  const zoomAt = (f, cx = MAP.w / 2, cy = MAP.h / 2) => setView(v => { const k = Math.min(10, Math.max(1, v.k * f)); const rr = k / v.k; return clamp(k, cx - (cx - v.x) * rr, cy - (cy - v.y) * rr); });
  const local = e => { const b = ref.current.getBoundingClientRect(); return [(e.clientX - b.left) / s, (e.clientY - b.top) / s]; };
  const toMap = (px, py) => [(px - view.x) / view.k, (py - view.y) / view.k];

  // малювання
  useEffect(() => {
    const c = cv.current; if (!c || !W) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const k = view.k;
    ctx.setTransform(dpr * s * k, 0, 0, dpr * s * k, dpr * s * view.x, dpr * s * view.y);
    const land = () => { if (SPH) { ctx.fillStyle = '#0A0F17'; ctx.fill(SPH); } ctx.fillStyle = '#151C28'; for (const sh of SHAPES) if (sh.p) ctx.fill(sh.p); };
    land();
    if (g && mode === 'compare' && cmp && cmp.ma && cmp.mb) {
      // ліва частина до повзунка показує період «до»: обрізаємо в екранних координатах і малюємо поверх
      const clipLeft = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.beginPath(); ctx.rect(0, 0, cmp.pos * W, H); ctx.clip(); ctx.setTransform(dpr * s * k, 0, 0, dpr * s * k, dpr * s * view.x, dpr * s * view.y); };
      drawCompare(ctx, g, cmp, k, land, clipLeft);
    }
    // шар даних
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (mode === 'clim' && clim) ctx.drawImage(clim, 0, 0, MAP.w, MAP.h);
    if (mode === 'viirs' && viirs) ctx.drawImage(viirs, 0, 0, MAP.w, MAP.h);
    ctx.restore();
    if (g && mode === 'static') {
      for (let i = 0; i < g.n; i++) {
        const v = g.st2[i]; if (v < 20) continue;
        const q = g.quad, o = i * 8, cx = (q[o] + q[o + 2] + q[o + 4] + q[o + 6]) / 4, cy = (q[o + 1] + q[o + 3] + q[o + 5] + q[o + 7]) / 4;
        const r = (0.5 + Math.log10(v) * 0.55) / Math.sqrt(k);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI);
        ctx.fillStyle = rgba(BRAND.cyan, 0.55); ctx.fill();
      }
    } else if (g && mode !== 'clim' && mode !== 'viirs' && mode !== 'compare') {
      const q = g.quad;
      ctx.save();
      if (mode === 'year' || mode === 'month') ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < g.n; i++) {
        const st = cellStyle(g, i, mode, yi, month); if (!st) continue;
        const o = i * 8;
        ctx.globalAlpha = st[1]; ctx.fillStyle = st[0];
        ctx.beginPath(); ctx.moveTo(q[o], q[o + 1]); ctx.lineTo(q[o + 2], q[o + 3]); ctx.lineTo(q[o + 4], q[o + 5]); ctx.lineTo(q[o + 6], q[o + 7]); ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // межі країн поверх даних
    ctx.lineWidth = 0.45 / k; ctx.strokeStyle = 'rgba(244,246,248,0.16)';
    for (const sh of SHAPES) if (sh.p) ctx.stroke(sh.p);
    if (sel != null) {
      const sid = C[sel]?.id;
      for (const sh of SHAPES) if (sh.id === sid) {
        if (sh.p) { ctx.lineWidth = 1.6 / k; ctx.strokeStyle = BRAND.ruby; ctx.stroke(sh.p); }
        if (sh.dot) { ctx.beginPath(); ctx.arc(sh.dot[0], sh.dot[1], 3 / Math.sqrt(k), 0, 2 * Math.PI); ctx.lineWidth = 1.4 / k; ctx.strokeStyle = BRAND.ruby; ctx.stroke(); }
      }
    }
  }, [W, H, view, mode, yi, month, sel, g, clim, viirs, cmp]);

  // пошук під курсором: клітинка сітки і країна
  const probe = (px, py) => {
    const [mx, my] = toMap(px, py);
    const ll = invert(mx, my); if (!ll) return null;
    const id = Math.floor(ll[1] + 90) * 360 + Math.floor(ll[0] + 180);
    const i = g ? g.at.get(id) : undefined;
    let ci = i != null && g.c[i] !== 65535 ? g.c[i] : null;
    if (ci == null) {
      if (!hit.current) hit.current = document.createElement('canvas').getContext('2d');
      for (const sh of SHAPES) if (sh.p && sh.ci != null && hit.current.isPointInPath(sh.p, mx, my)) { ci = sh.ci; break; }
    }
    return { i, ci, lon: ll[0], lat: ll[1] };
  };
  const show = e => {
    if (drag.current?.moved) return;
    const b = ref.current.getBoundingClientRect(); const [px, py] = local(e);
    const p = probe(px, py);
    if (!p || (p.i == null && p.ci == null)) { setTip(null); return; }
    const rows = tipExtra ? tipExtra(p) : [];
    setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: p.ci != null ? cName(p.ci, lang) : T.cellAt(fmt, p.lat, p.lon), rows });
    if (onCell) onCell(p);
  };
  const click = e => {
    if (drag.current?.moved) return;
    const [px, py] = local(e); const p = probe(px, py);
    if (p && p.ci != null && onPick) { buzz(); onPick(p.ci); }
  };
  return (
    <div className="fw-map" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <canvas ref={cv} style={{ width: W, height: H, cursor: view.k > 1 ? 'grab' : 'crosshair' }}
        onMouseMove={show} onMouseLeave={() => setTip(null)} onClick={click}
        onPointerDown={e => { if (view.k > 1) drag.current = { p: local(e), v: view, moved: false }; }}
        onPointerMove={e => { const d = drag.current; if (!d) return; const [x, y] = local(e); const dx = x - d.p[0], dy = y - d.p[1]; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; if (d.moved) { setTip(null); setView(clamp(d.v.k, d.v.x + dx, d.v.y + dy)); } }}
        onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
        onWheel={e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); }}
        onDoubleClick={e => { const [x, y] = local(e); zoomAt(1.8, x, y); }} />
      <div className="fw-zoom">
        <button type="button" onClick={() => zoomAt(1.6)} aria-label={T.zoomIn}><Icon name="plus" size={16} /></button>
        <button type="button" onClick={() => zoomAt(1 / 1.6)} aria-label={T.zoomOut} disabled={view.k <= 1}><span aria-hidden="true">−</span></button>
        <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label={T.zoomReset} disabled={view.k <= 1}><Icon name="reset" size={14} /></button>
      </div>
      {mode === 'compare' && cmp && cmp.view === 'swipe' && <>
        <div className="fw-swipe" style={{ left: `${cmp.pos * 100}%` }} role="slider" tabIndex={0} aria-label={T.s2Slider} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cmp.pos * 100)}
          onPointerDown={e => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); swipe.current = true; }}
          onPointerMove={e => { if (!swipe.current) return; const b = ref.current.getBoundingClientRect(); cmp.setPos(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width))); }}
          onPointerUp={() => { swipe.current = false; }} onPointerCancel={() => { swipe.current = false; }}
          onKeyDown={e => { if (e.key === 'ArrowLeft') { e.preventDefault(); cmp.setPos(Math.max(0, cmp.pos - 0.05)); } if (e.key === 'ArrowRight') { e.preventDefault(); cmp.setPos(Math.min(1, cmp.pos + 0.05)); } }}>
          <span><Icon name="arrowLeft" size={12} /><Icon name="arrowRight" size={12} /></span>
        </div>
        <span className="fw-cmp-tag l fw-swipe-tag">{T.s2Before}<i> · {cmp.labelA}</i></span>
        <span className="fw-cmp-tag r fw-swipe-tag">{T.s2After}<i> · {cmp.labelB}</i></span>
      </>}
      {mode === 'compare' && cmp && cmp.loading && <div className="fw-map-wait">{T.loading}</div>}
      {!g && mode !== 'clim' && mode !== 'viirs' && <div className="fw-map-wait">{T.loading}</div>}
      <Tip tip={tip} W={W} />
    </div>
  );
}

// легенда під картою
export function MapLegend({ mode, T, fmt, g, cmpView }) {
  if (mode === 'compare' && cmpView === 'diff') return <div className="fw-legend"><span style={{ '--c': DOWN }}><i />{T.ov.cmpLess}</span><span style={{ '--c': NS }}><i />{T.ov.cmpSame}</span><span style={{ '--c': UP }}><i />{T.ov.cmpMore}</span></div>;
  if (mode === 'regime') return <div className="fw-legend">{D.clusters.cent.map((_, k) => <span key={k} style={{ '--c': CL_C[k] }}><i />{T.clNames[k]}</span>)}</div>;
  if (mode === 'trend') return <div className="fw-legend"><span style={{ '--c': UP }}><i />{T.trUp}</span><span style={{ '--c': DOWN }}><i />{T.trDown}</span><span style={{ '--c': NS }}><i />{T.trNs}</span></div>;
  if (mode === 'peak') return <div className="fw-legend fw-legend-months">{T.months.map((m, k) => <span key={k} style={{ '--c': MONTH_C[k] }}><i />{m}</span>)}</div>;
  if (mode === 'static') return <div className="fw-legend"><span style={{ '--c': BRAND.cyan }}><i className="dot" />{T.staticLegend}</span></div>;
  const stops = [0, 0.25, 0.5, 0.75, 1].map(t => heat(t));
  return (
    <div className="fw-scale">
      <i style={{ background: `linear-gradient(90deg, ${stops.join(', ')})` }} />
      <small>{T.scaleLo}</small><small>{mode === 'viirs' ? T.scaleHiViirs : T.scaleHi}</small>
    </div>
  );
}
