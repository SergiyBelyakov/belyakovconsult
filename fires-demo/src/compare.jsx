// Знімки Copernicus Sentinel-2 «до і після» з повзунком, шарами dNBR і поширенням вогню за днями виявлень FIRMS.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Segmented } from '../../dashboard/src/ui.jsx';
import { useWidth } from '../../oecd-demo/src/charts.jsx';
import { BRAND } from './common.jsx';

function useJson(url) {
  const [v, setV] = useState(null);
  useEffect(() => { let on = true; setV(null); fetch(url).then(r => r.json()).then(x => { if (on) setV(x); }).catch(() => {}); return () => { on = false; }; }, [url]);
  return v;
}
// пікселі «днів» з days.png: 0 = не пов'язано з виявленнями, 1..N = день найближчого виявлення + 1
function useDays(url, w, h) {
  const [d, setD] = useState(null);
  useEffect(() => {
    let on = true; setD(null);
    const im = new Image(); im.decoding = 'async';
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
      const px = x.getImageData(0, 0, w, h).data; const out = new Uint8Array(w * h);
      for (let i = 0; i < out.length; i++) out[i] = px[i * 4];
      if (on) setD(out);
    };
    im.src = url;
    return () => { on = false; };
  }, [url]);
  return d;
}
export const addDays = (iso, n) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

export function Compare({ cs, base, T, fmt, lang, track, initialOv = 'spread', maxH = 0 }) {
  const dir = base + 'data/s2/' + cs.id + '/';
  const { w, h } = cs.img;
  const ref = useRef(null); const Wd = useWidth(ref, 900);
  const Hd = Math.round((Wd * h) / w);
  const [pos, setPos] = useState(0.5);
  const [bands, setBands] = useState('true');
  const [ov, setOv] = useState(initialOv);
  const maxDay = Math.max(0, cs.growth_ha.length - 1, cs.viirs_last || 0);
  const [day, setDay] = useState(maxDay);
  const [play, setPlay] = useState(false);
  const pts = useJson(dir + 'points.json');
  const days = useDays(dir + 'days.png', w, h);
  const cv = useRef(null);
  useEffect(() => { setDay(maxDay); setPlay(false); setPos(0.5); }, [cs.id]);
  // відтворення поширення
  useEffect(() => {
    if (!play) return;
    let t = null; let d = day >= maxDay ? 0 : day;
    const step = () => { d += 1; setDay(Math.min(d, maxDay)); if (d >= maxDay) { setPlay(false); return; } t = setTimeout(step, 420); };
    setDay(d); t = setTimeout(step, 420);
    return () => clearTimeout(t);
  }, [play]);
  // шар поширення: опіки, пов'язані з виявленнями, до обраного дня, і точки виявлень
  useEffect(() => {
    const c = cv.current; if (!c) return;
    c.width = w; c.height = h;
    const x = c.getContext('2d'); x.clearRect(0, 0, w, h);
    if (ov !== 'spread') return;
    if (days) {
      const img = x.createImageData(w, h); const p = img.data;
      for (let i = 0; i < days.length; i++) {
        const v = days[i]; if (!v || v - 1 > day) continue;
        const age = day - (v - 1); const fresh = age <= 1;
        p[i * 4] = fresh ? 255 : 217; p[i * 4 + 1] = fresh ? 176 : 4; p[i * 4 + 2] = fresh ? 32 : 41; p[i * 4 + 3] = fresh ? 235 : 175;
      }
      x.putImageData(img, 0, 0);
    }
    if (pts) {
      for (const [px, py, d, , , sn] of pts) {
        if (d > day || sn !== 0) continue;
        const fresh = day - d <= 1;
        x.beginPath(); x.arc(px + 0.5, py + 0.5, fresh ? 2.2 : 1.3, 0, 2 * Math.PI);
        x.fillStyle = fresh ? 'rgba(255,244,200,0.95)' : 'rgba(255,176,32,0.55)'; x.fill();
      }
    }
  }, [days, pts, day, ov, w, h]);
  const grown = useMemo(() => cs.growth_ha.slice(0, day + 1).reduce((a, b) => a + b, 0), [day, cs.id]);
  const nDet = useMemo(() => (pts ? pts.filter(p => p[5] === 0 && p[2] <= day).reduce((a, p) => a + p[4], 0) : 0), [pts, day]);
  const dragTo = e => { const b = ref.current.getBoundingClientRect(); setPos(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width))); };
  const afterSrc = dir + (bands === 'swir' ? 'swir.webp' : 'after.webp');
  return (
    <div className="fw-cmp" style={maxH ? { maxWidth: Math.round((maxH * w) / h), marginInline: 'auto', width: '100%' } : undefined}>
      <div className="fw-cmp-bar">
        <Segmented value={bands} onChange={v => { setBands(v); track('s2_bands', { v }); }} label={T.s2Bands} options={[{ value: 'true', label: T.s2True }, { value: 'swir', label: T.s2Swir }]} />
        <Segmented value={ov} onChange={v => { setOv(v); track('s2_overlay', { v }); }} label={T.s2Overlay} options={[{ value: 'spread', label: T.s2Spread }, { value: 'dnbr', label: T.s2Dnbr }, { value: 'unlinked', label: T.s2Unlinked }, { value: 'none', label: T.s2None }]} />
      </div>
      <div className="fw-cmp-view" ref={ref} style={{ height: Hd }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); dragTo(e); }}
        onPointerMove={e => { if (e.buttons) dragTo(e); }}>
        <img className="fw-cmp-img" src={afterSrc} alt={T.s2AfterAlt(cs.post.date)} width={w} height={h} draggable="false" />
        {ov === 'dnbr' && <img className="fw-cmp-img" src={dir + 'dnbr.webp'} alt="" width={w} height={h} draggable="false" />}
        {ov === 'unlinked' && <img className="fw-cmp-img" src={dir + 'unlinked.webp'} alt="" width={w} height={h} draggable="false" />}
        <canvas ref={cv} className="fw-cmp-img fw-cmp-spread" aria-hidden="true" />
        <div className="fw-cmp-before" style={{ clipPath: `inset(0 ${(1 - pos) * 100}% 0 0)` }}>
          <img className="fw-cmp-img" src={dir + 'before.webp'} alt={T.s2BeforeAlt(cs.pre.date)} width={w} height={h} draggable="false" />
        </div>
        <div className="fw-cmp-handle" style={{ left: `${pos * 100}%` }}><span><Icon name="arrowLeft" size={12} /><Icon name="arrowRight" size={12} /></span></div>
        <span className="fw-cmp-tag l">{T.s2Before}<i> · {fmt.date(cs.pre.date)}{(cs.preDates || []).length > 1 ? ' ' + T.s2More(cs.preDates.length - 1) : ''}</i></span>
        <span className="fw-cmp-tag r">{T.s2After}<i> · {fmt.date(cs.post.date)}{(cs.postDates || []).length > 1 ? ' ' + T.s2More(cs.postDates.length - 1) : ''}</i></span>
      </div>
      <input type="range" className="fw-range" min="0" max="100" value={Math.round(pos * 100)} onChange={e => setPos(+e.target.value / 100)} aria-label={T.s2Slider} />
      {ov === 'spread' && (
        <div className="fw-days">
          <button type="button" className="fw-play" onClick={() => { setPlay(!play); track('s2_play', { id: cs.id }); }} aria-label={play ? T.pause : T.play}><Icon name={play ? 'pause' : 'play'} size={16} /></button>
          <input type="range" className="fw-range" min="0" max={maxDay} value={day} onChange={e => { setPlay(false); setDay(+e.target.value); }} aria-label={T.s2Day} />
          <div className="fw-days-read">
            <b>{T.s2DayN(day + 1)} · {fmt.date(addDays(cs.start, day))}</b>
            <small>{T.s2Grown(fmt.int(grown), fmt.int(nDet))}</small>
          </div>
        </div>
      )}
      <div className="fw-cmp-legend">
        {ov === 'dnbr' && T.sev.map((s, k) => <span key={k} style={{ '--c': ['#FFD666', '#F8961E', '#E85D04', BRAND.ruby][k] }}><i />{s}</span>)}
        {ov === 'unlinked' && <span style={{ '--c': '#06D6E8' }}><i />{T.s2UnlinkedLeg}</span>}
        {ov === 'spread' && <><span style={{ '--c': BRAND.ruby }}><i />{T.s2SpreadLeg}</span><span style={{ '--c': '#FFB020' }}><i className="dot" />{T.s2PointsLeg}</span></>}
        {cs.cloudy && Math.max(cs.cloudy.pre || 0, cs.cloudy.post || 0) >= 0.03 && <span style={{ '--c': '#3E4656' }}><i />{T.s2CloudLeg(fmt.pct(Math.max(cs.cloudy.pre || 0, cs.cloudy.post || 0) * 100, 0))}</span>}
      </div>
    </div>
  );
}
