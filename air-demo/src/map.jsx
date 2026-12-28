// Карта регіону на canvas: країни Natural Earth (точка зору України: Крим і Севастополь у складі України), клітинки 0,125°
// (колір задає сторінка), межі, мітки великих міст. Режим «до і після»: ліворуч від повзунка стиль styleB, праворуч style.
// Наведення показує підказку клітинки, клік обирає клітинку.
import { useEffect, useRef, useState } from 'react';
import { useWidth, Tip } from '../../oecd-demo/src/charts.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';
import { D, CW, CH, MAPH, BRAND, cName } from './common.jsx';

const H_OF = W => Math.round((W * MAPH) / 1000);
const PATHS = typeof Path2D === 'undefined' ? [] : D.paths.map(p => ({ ...p, p: new Path2D(p.d) }));

export function RegionMap({ cells, style, styleB, sel, onPick, tip, label, T, lang, labels = true, height, swipe, setSwipe, tags }) {
  const ref = useRef(null), cv = useRef(null);
  const W = useWidth(ref, 900);
  const H = height || H_OF(W);
  const s = W / 1000;
  const [hv, setHv] = useState(null);
  const drag = useRef(false);
  const cmp = !!styleB && swipe != null;
  useEffect(() => {
    const c = cv.current; if (!c || !W) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    x.clearRect(0, 0, 1000, MAPH);
    x.fillStyle = '#070B12'; x.fillRect(0, 0, 1000, MAPH);
    for (const p of PATHS) { x.fillStyle = p.data ? '#121A27' : '#0C1119'; x.fill(p.p); }
    const k = dpr * s;
    const px = (v, step) => Math.round(v * step * k);
    const drawCells = (st, clipX0, clipX1) => {
      if (!cells || !st) return;
      x.save();
      x.setTransform(1, 0, 0, 1, 0, 0);
      if (clipX0 != null) { x.beginPath(); x.rect(clipX0 * k, 0, (clipX1 - clipX0) * k, MAPH * k); x.clip(); }
      for (let i = 0; i < cells.n; i++) {
        const v = st(i); if (!v) continue;
        x.globalAlpha = v[1]; x.fillStyle = v[0];
        const x0 = px(cells.c[i], CW), y0 = px(cells.r[i], CH);
        x.fillRect(x0, y0, px(cells.c[i] + 1, CW) - x0, px(cells.r[i] + 1, CH) - y0);
      }
      x.restore();
    };
    if (cmp) { const sx = swipe * 1000; drawCells(styleB, 0, sx); drawCells(style, sx, 1000); }
    else drawCells(style);
    x.globalAlpha = 1;
    for (const p of PATHS) { x.lineWidth = p.data ? 0.9 : 0.6; x.strokeStyle = p.data ? 'rgba(244,246,248,0.55)' : 'rgba(244,246,248,0.18)'; x.stroke(p.p); }
    if (labels) {
      x.font = '500 9.5px Inter, sans-serif'; x.textBaseline = 'middle';
      for (const l of D.labels) {
        x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(l.x, l.y, 1.6, 0, 2 * Math.PI); x.fill();
        const t = lang === 'en' ? l.en : l.uk;
        x.lineWidth = 2.4; x.strokeStyle = 'rgba(7,11,18,0.85)'; x.strokeText(t, l.x + 4, l.y);
        x.fillStyle = 'rgba(244,246,248,0.92)'; x.fillText(t, l.x + 4, l.y);
      }
    }
    if (cells && sel != null && sel >= 0 && sel < cells.n) {
      x.lineWidth = 1.8; x.strokeStyle = '#FFFFFF';
      x.strokeRect(cells.c[sel] * CW - 1, cells.r[sel] * CH - 1, CW + 2, CH + 2);
    }
  }, [W, H, cells, style, styleB, sel, swipe, labels, lang]);

  const at = e => {
    const b = ref.current.getBoundingClientRect();
    const mx = (e.clientX - b.left) / s, my = (e.clientY - b.top) / s;
    const c = Math.floor(mx / CW), r = Math.floor(my / CH);
    const i = cells ? cells.at.get(c * 1000 + r) : undefined;
    return { i, mx, my, px: e.clientX - b.left, py: e.clientY - b.top };
  };
  const move = e => {
    if (drag.current && setSwipe) { const b = ref.current.getBoundingClientRect(); setSwipe(Math.max(0.02, Math.min(0.98, (e.clientX - b.left) / b.width))); return; }
    const p = at(e);
    if (p.i == null || !tip) { setHv(null); return; }
    setHv({ x: p.px, y: p.py, title: cName(D.meta.countries[cells.ctry[p.i]], lang), rows: tip(p.i, cmp ? (p.mx < swipe * 1000 ? 'b' : 'a') : null) });
  };
  const click = e => { const p = at(e); if (onPick) onPick(p.i ?? null, p); };
  const key = e => { if (!setSwipe) return; if (e.key === 'ArrowLeft') setSwipe(Math.max(0.02, swipe - 0.05)); if (e.key === 'ArrowRight') setSwipe(Math.min(0.98, swipe + 0.05)); };
  return (
    <div className="aq-map" ref={ref} style={{ height: H }} role="img" aria-label={label}
      onPointerUp={() => { drag.current = false; }} onPointerLeave={() => { drag.current = false; setHv(null); }}>
      <canvas ref={cv} style={{ width: W, height: H }} onPointerMove={move} onClick={click} />
      {cmp && (
        <>
          <div className="aq-swipe" style={{ left: swipe * 100 + '%' }} role="slider" tabIndex={0} aria-label={T.swipeLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(swipe * 100)}
            onPointerDown={e => { drag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); }} onPointerMove={move} onPointerUp={() => { drag.current = false; }} onKeyDown={key}>
            <span><Icon name="swap" size={16} /></span>
          </div>
          {tags && <><b className="aq-tag l">{tags[0]}</b><b className="aq-tag r">{tags[1]}</b></>}
        </>
      )}
      {!cells && <div className="aq-map-wait">{T.loading}</div>}
      <Tip tip={hv} W={W} />
    </div>
  );
}

// шкала-легенда: градієнт і підписи
export function Scale({ stops, lo, hi, mid, title }) {
  return (
    <div className="aq-scale">
      {title && <small className="aq-scale-t">{title}</small>}
      <i style={{ background: `linear-gradient(90deg, ${stops.join(', ')})` }} />
      <span><small>{lo}</small>{mid != null && <small>{mid}</small>}<small>{hi}</small></span>
    </div>
  );
}

export const BRAND_RUBY = BRAND.ruby;
