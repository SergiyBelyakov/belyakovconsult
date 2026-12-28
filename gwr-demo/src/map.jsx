// Карта Києва на canvas: клітинки 500 м (колір задає сторінка), підкладка 25 м (LST чи NDVI), вода, межі міста й районів.
// Наведення показує підказку клітинки, клік обирає клітинку (і точку для сценаріїв).
import { useEffect, useRef, useState } from 'react';
import { useWidth, Tip } from '../../oecd-demo/src/charts.jsx';
import { D, CELL, SC, BRAND, distName } from './common.jsx';

const H_OF = W => Math.round((W * D.meta.mapH) / 1000);
const CITY = typeof Path2D === 'undefined' ? null : new Path2D(D.paths.city);
const DISTS = typeof Path2D === 'undefined' ? [] : D.paths.districts.map(d => ({ name: d.name, p: new Path2D(d.d) }));
const IMG = {};
function useImage(src) {
  const [img, setImg] = useState(IMG[src] && IMG[src].complete ? IMG[src] : null);
  useEffect(() => {
    if (!src) { setImg(null); return undefined; }
    let im = IMG[src];
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; IMG[src] = im; }
    if (im.complete && im.naturalWidth) { setImg(im); return undefined; }
    const on = () => setImg(im); im.addEventListener('load', on); return () => im.removeEventListener('load', on);
  }, [src]);
  return img;
}

export function CityMap({ cells, style, image, base, sel, onPick, tip, label, T, lang, circle, dim, districts = true, height }) {
  const ref = useRef(null), cv = useRef(null);
  const W = useWidth(ref, 760);
  const H = height || H_OF(W);
  const s = W / 1000;
  const [hv, setHv] = useState(null);
  const img = useImage(image ? base + 'data/heat/' + image + '25.webp' : null);
  useEffect(() => {
    const c = cv.current; if (!c || !W) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    x.clearRect(0, 0, 1000, D.meta.mapH);
    // тло міста
    if (CITY) { x.fillStyle = '#121925'; x.fill(CITY); }
    if (img) {
      x.save(); if (CITY) x.clip(CITY);
      x.globalAlpha = dim ? 0.35 : 1;
      x.imageSmoothingEnabled = true;
      x.drawImage(img, 0, 0, 1000, D.meta.mapH);
      x.restore();
    }
    // клітинки малюються в цілих пікселях пристрою, щоб між сусідніми не просвічували шви
    const k = dpr * s, px = v => Math.round(v * CELL * k);
    const cellRect = (c, r) => { const x0 = px(c), y0 = px(r); x.fillRect(x0, y0, px(c + 1) - x0, px(r + 1) - y0); };
    if (cells && style) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = 0; i < cells.n; i++) {
        const st = style(i); if (!st) continue;
        x.globalAlpha = st[1]; x.fillStyle = st[0];
        cellRect(cells.c[i], cells.r[i]);
      }
      x.globalAlpha = 1;
      x.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    }
    // вода (Дніпро, затоки, озера): клітинки, де вода займає половину й більше
    if (cells) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = '#123A5C';
      for (let j = 0; j < cells.water.c.length; j++) cellRect(cells.water.c[j], cells.water.r[j]);
      x.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    }
    if (districts) { x.lineWidth = 0.9; x.strokeStyle = 'rgba(244,246,248,0.28)'; for (const d of DISTS) x.stroke(d.p); }
    if (CITY) { x.lineWidth = 1.6; x.strokeStyle = 'rgba(244,246,248,0.7)'; x.stroke(CITY); }
    if (circle) {
      x.beginPath(); x.arc(circle.x, circle.y, circle.r, 0, 2 * Math.PI);
      x.lineWidth = 2; x.strokeStyle = BRAND.ruby; x.setLineDash([6, 4]); x.stroke(); x.setLineDash([]);
      x.beginPath(); x.arc(circle.x, circle.y, 3, 0, 2 * Math.PI); x.fillStyle = BRAND.ruby; x.fill();
    }
    if (cells && sel != null && sel >= 0) {
      x.lineWidth = 2.2; x.strokeStyle = '#FFFFFF';
      x.strokeRect(cells.c[sel] * CELL - 1, cells.r[sel] * CELL - 1, CELL + 2, CELL + 2);
    }
  }, [W, H, cells, style, img, sel, circle, dim, districts]);

  const at = e => {
    const b = ref.current.getBoundingClientRect();
    const mx = (e.clientX - b.left) / s, my = (e.clientY - b.top) / s;
    const c = Math.floor(mx / CELL), r = Math.floor(my / CELL);
    const i = cells ? cells.at.get(c * 1000 + r) : undefined;
    return { i, mx, my, px: e.clientX - b.left, py: e.clientY - b.top };
  };
  const move = e => {
    const p = at(e);
    if (p.i == null || !tip) { setHv(null); return; }
    const t = tip(p.i);
    const d = cells.dist[p.i];
    setHv({ x: p.px, y: p.py, title: d >= 0 ? distName(d, lang) : T.cell, rows: t });
  };
  const click = e => { const p = at(e); if (onPick) onPick(p.i ?? null, p); };
  return (
    <div className="gw-map" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <canvas ref={cv} style={{ width: W, height: H }} onMouseMove={move} onMouseLeave={() => setHv(null)} onClick={click} />
      {!cells && <div className="gw-map-wait">{T.loading}</div>}
      <Tip tip={hv} W={W} />
    </div>
  );
}

// позначка води під картою
export const WaterKey = ({ T }) => <span className="gw-legend"><span style={{ '--c': '#123A5C' }}><i />{T.water}</span></span>;

// шкала-легенда: градієнт і підписи по краях
export function Scale({ stops, lo, hi, mid, title }) {
  return (
    <div className="gw-scale">
      {title && <small className="gw-scale-t">{title}</small>}
      <i style={{ background: `linear-gradient(90deg, ${stops.join(', ')})` }} />
      <span><small>{lo}</small>{mid != null && <small>{mid}</small>}<small>{hi}</small></span>
    </div>
  );
}

// відстань у метрах між клітинкою і точкою карти
export const cellDist = (cells, i, mx, my) => Math.hypot((cells.c[i] + 0.5) * CELL - mx, (cells.r[i] + 0.5) * CELL - my) / SC;
