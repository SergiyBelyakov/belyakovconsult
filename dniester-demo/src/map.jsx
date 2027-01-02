// Карти демо: басейн Дністра до Заліщиків (тло з рельєфу, контур, річки, створи, кадр снігу MODIS) і долина на знімках
// Sentinel (зображення з накладеною маскою моделі води), повзунок «до і після».
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../dashboard/src/icons.jsx';
import { useWidth } from '../../forecast-demo/src/charts.jsx';
import { D, BRAND, animState, rgb, SNOW_C, CLOUD_C, WATER_C } from './common.jsx';

const M = D.map;

export function BasinMap({ T, base, anim, frame = null, sel, onGauge, showAoi = true, onAoi, label, children, compact = false }) {
  const ref = useRef(null); const W = useWidth(ref, 640);
  const cv = useRef(null);
  const Hpx = Math.round((W * M.h) / M.w);
  useEffect(() => {
    const c = cv.current; if (!c || !anim || frame == null) return;
    c.width = anim.w; c.height = anim.h;
    const x = c.getContext('2d'); const img = x.createImageData(anim.w, anim.h); const p = img.data;
    const sn = rgb(SNOW_C), cl = rgb(CLOUD_C);
    for (let i = 0; i < anim.w * anim.h; i++) {
      const s = animState(anim, frame, i);
      if (s === 0) { p[i * 4] = sn[0]; p[i * 4 + 1] = sn[1]; p[i * 4 + 2] = sn[2]; p[i * 4 + 3] = 215; }
      else if (s === 2) { p[i * 4] = cl[0]; p[i * 4 + 1] = cl[1]; p[i * 4 + 2] = cl[2]; p[i * 4 + 3] = 150; }
    }
    x.putImageData(img, 0, 0);
  }, [anim, frame]);
  const main = M.gauges.filter(g => g.main || g.area >= 900);
  return (
    <div className={'sf-map' + (compact ? ' compact' : '')} ref={ref} style={{ height: Hpx }} role="img" aria-label={label}>
      <img className="sf-map-bg" src={base + 'data/dniester/basin_bg.webp'} alt="" width={M.w} height={M.h} draggable="false" />
      {anim && frame != null && <canvas ref={cv} className="sf-map-cv" aria-hidden="true" />}
      <svg viewBox={`0 0 ${M.w} ${M.h}`} preserveAspectRatio="none" className="sf-map-svg">
        <path d={M.basin} className="sf-basin" />
        {M.rivers.map((r, i) => <path key={i} d={r.d} className={'sf-river w' + r.w} />)}
        {showAoi && (
          <g className={'sf-aoi' + (onAoi ? ' on' : '')} onClick={onAoi}>
            <rect x={M.aoi[0]} y={M.aoi[1]} width={M.aoi[2] - M.aoi[0]} height={M.aoi[3] - M.aoi[1]} />
            <text x={M.aoi[0] + 6} y={M.aoi[1] - 8}>{T.aoiLabel}</text>
          </g>
        )}
        {M.gauges.map(g => (
          <g key={g.code} className={'sf-gauge' + (g.main ? ' main' : '') + (sel === g.code ? ' sel' : '')}
            onClick={onGauge ? () => onGauge(g.code) : undefined} style={{ cursor: onGauge ? 'pointer' : 'default' }}>
            <circle cx={g.x} cy={g.y} r={g.main ? 9 : 6} />
          </g>
        ))}
        {!compact && main.map(g => <text key={g.code + 't'} x={g.x + (g.x > M.w * 0.88 ? -14 : 12)} y={g.y + 5} textAnchor={g.x > M.w * 0.88 ? 'end' : 'start'} className={'sf-gauge-t' + (g.main ? ' main' : '')}>{T.gaugeName(g)}</text>)}
        {children}
      </svg>
    </div>
  );
}

// Зображення долини з маскою: bits — Uint16Array (біти моделей), bit — номер біта для показу (або 'agree' для згоди)
export function MaskCanvas({ bits, bit, color = WATER_C, models = [], alpha = 200, showSnow = false, showInvalid = true }) {
  const cv = useRef(null);
  useEffect(() => {
    const c = cv.current; if (!c || !bits) return;
    c.width = bits.w; c.height = bits.h;
    const x = c.getContext('2d'); const img = x.createImageData(bits.w, bits.h); const p = img.data;
    const wc = rgb(color), sn = rgb(SNOW_C), cl = rgb(CLOUD_C);
    const agree = bit === 'agree';
    const ramp = ['#123A5C', '#1F6E8C', '#22D3EE', '#B9F6FF'].map(rgb);
    const n = models.length;
    for (let i = 0; i < bits.bits.length; i++) {
      const b = bits.bits[i];
      if (!(b & 1024)) continue;                     // поза басейном
      if (!(b & 512)) { if (showInvalid) { p[i * 4] = cl[0]; p[i * 4 + 1] = cl[1]; p[i * 4 + 2] = cl[2]; p[i * 4 + 3] = 120; } continue; }
      if (agree) {
        let k = 0; for (const m of models) if (b & (1 << m)) k++;
        if (k) { const t = ramp[Math.min(3, Math.floor(((k - 1) / Math.max(1, n - 1)) * 3.999))]; p[i * 4] = t[0]; p[i * 4 + 1] = t[1]; p[i * 4 + 2] = t[2]; p[i * 4 + 3] = 90 + Math.round((150 * k) / n); }
        continue;
      }
      if (b & (1 << bit)) { p[i * 4] = wc[0]; p[i * 4 + 1] = wc[1]; p[i * 4 + 2] = wc[2]; p[i * 4 + 3] = alpha; }
      else if (showSnow && (b & 256)) { p[i * 4] = sn[0]; p[i * 4 + 1] = sn[1]; p[i * 4 + 2] = sn[2]; p[i * 4 + 3] = 110; }
    }
    x.putImageData(img, 0, 0);
  }, [bits, bit, color, models.join(','), alpha, showSnow, showInvalid]);
  return <canvas ref={cv} className="sf-img-layer" aria-hidden="true" />;
}

// Повзунок «до і після»: два зображення однакового розміру, над правим можна показати маску
export function Swipe({ left, right, leftTag, rightTag, w, h, T, overlayRight = null, overlayLeft = null, onMove }) {
  const ref = useRef(null); const Wd = useWidth(ref, 900);
  const [pos, setPos] = useState(0.5);
  const Hd = Math.round((Wd * h) / w);
  const dragTo = e => { const b = ref.current.getBoundingClientRect(); const v = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); setPos(v); onMove && onMove(v); };
  return (
    <div className="sf-swipe">
      <div className="sf-swipe-view" ref={ref} style={{ height: Hd }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); dragTo(e); }}
        onPointerMove={e => { if (e.buttons) dragTo(e); }}>
        <img className="sf-img-layer" src={right} alt={rightTag} width={w} height={h} draggable="false" />
        {overlayRight}
        <div className="sf-swipe-left" style={{ clipPath: `inset(0 ${(1 - pos) * 100}% 0 0)` }}>
          <img className="sf-img-layer" src={left} alt={leftTag} width={w} height={h} draggable="false" />
          {overlayLeft}
        </div>
        <div className="sf-swipe-handle" style={{ left: `${pos * 100}%` }}><span><Icon name="arrowLeft" size={12} /><Icon name="arrowRight" size={12} /></span></div>
        <span className="sf-swipe-tag l">{leftTag}</span>
        <span className="sf-swipe-tag r">{rightTag}</span>
      </div>
      <input type="range" className="sf-range" min="0" max="100" value={Math.round(pos * 100)} onChange={e => setPos(+e.target.value / 100)} aria-label={T.swipeLabel} />
    </div>
  );
}

export function Legend({ items }) {
  return <div className="sf-legend">{items.map(it => <span key={it.label} style={{ '--c': it.color }}><i className={it.kind || ''} />{it.label}</span>)}</div>;
}
