// Повінь: ключові числа, карта басейну з анімацією снігу MODIS 2021 року, весна 2021 року на графіку (сніг, стік,
// вода на радарних знімках), знімки долини до і після, висновки.
import { useEffect, useMemo, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { TimeChart } from '../charts.jsx';
import { BasinMap, Swipe, MaskCanvas, Legend } from '../map.jsx';
import { D, BRAND, FOCAL, SNOW_C, CLOUD_C, WATER_C, isoAdd, slice, useBits, WBIT } from '../common.jsx';

export default function Overview({ ctx }) {
  const { T, fmt, series, anim, assetBase, go, track } = ctx;
  const t = T.ov;
  const A = D.snow.anim;
  const [fr, setFr] = useState(() => (A ? Math.min(A.n - 1, Math.max(0, t.startFrame)) : 0));
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (!play || !A) return;
    const id = setInterval(() => setFr(f => { if (f >= A.n - 1) { setPlay(false); return f; } return f + 1; }), 160);
    return () => clearInterval(id);
  }, [play]);
  const day = A ? isoAdd(A.start, fr) : null;
  const sh = A ? A.shares[fr] : null;
  const ch = useMemo(() => {
    if (!series) return null;
    const a = `${FOCAL}-01-01`, b = `${FOCAL}-05-31`;
    const s = { dates: slice(series, 'q', a, b).dates, q: slice(series, 'q', a, b).v, scf: slice(series, 'scf', a, b).v, t: slice(series, 't', a, b).v };
    const W = D.water?.s1;
    if (W) {
      const m = new Map();
      W.dates.forEach((d, i) => { const iso = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`; const v = W.models.vv_otsu.basin[i] - W.models.vv_otsu.perm[i]; if (W.cover[i] >= 0.9) m.set(iso, Math.max(m.get(iso) || 0, v)); });
      s.w = s.dates.map(d => (m.has(d) ? m.get(d) : null));
    }
    return s;
  }, [series]);
  const SW = D.maps?.swipe;
  const swBits = useBits(SW ? assetBase + 'data/flood/' + SW.bitsAfter : null);
  const [ov, setOv] = useState(false);
  const kp = t.kpis(fmt);
  return (
    <>
      <div className="sf-kpis">
        {kp.map((k, j) => <div key={j} className={'sf-kpi glass' + (j === 0 ? ' hot' : '')}><em>{k[0]}</em><b>{k[1]}</b><p>{k[2]}</p></div>)}
      </div>

      <div className="sf-side">
        <Panel title={t.mapTitle} sub={t.mapSub}>
          <BasinMap T={T} base={assetBase} anim={anim} frame={anim ? fr : null} label={t.mapTitle} onAoi={() => go('water')} />
          {A && (
            <div className="sf-play">
              <button type="button" className="sf-btn-round" onClick={() => { if (!play && fr >= A.n - 1) setFr(0); setPlay(!play); track('play'); }} aria-label={play ? T.pause : T.play}><Icon name={play ? 'pause' : 'play'} size={16} /></button>
              <input type="range" className="sf-range" min="0" max={A.n - 1} value={fr} onChange={e => { setPlay(false); setFr(+e.target.value); }} aria-label={t.dayLabel} />
              <div className="sf-play-read"><b>{fmt.date(day)}</b><small>{t.frameRead(sh, fmt)}</small></div>
            </div>
          )}
          <Legend items={[{ color: SNOW_C, label: t.legSnow }, { color: CLOUD_C, label: t.legCloud }, { color: '#D90429', label: t.legGauge, kind: 'dot' }, { color: '#5CC8F0', label: t.legRiver, kind: 'line' }]} />
        </Panel>
        <Panel title={t.chTitle} sub={t.chSub}>
          {ch ? (
            <TimeChart dates={ch.dates} height={330} fmt={fmt} label={t.chTitle} yFmt={v => fmt.int(v)} rFmt={v => fmt.pct(v * 100, 0)}
              yTitle={T.m3s} rTitle={t.axSnow}
              series={[
                { id: 'scf', label: t.sScf, v: ch.scf, color: SNOW_C, kind: 'area', axis: 'right', op: 0.25 },
                { id: 'q', label: t.sQ, v: ch.q, color: BRAND.white, w: 2.4 },
                ...(ch.w ? [{ id: 'w', label: t.sW, v: ch.w, color: WATER_C, kind: 'dots', fmt: v => fmt.num(v, 0) + ' ' + T.km2, r: 3.6 }] : []),
              ]}
              marks={D.meta.focalPeak ? [{ date: D.meta.focalPeak.qmaxDate, label: t.peakMark }, ...(D.meta.focalPeak.melt ? [{ date: D.meta.focalPeak.melt, label: t.meltMark, dy: 14 }] : [])] : []} />
          ) : <p className="oe-note">{T.loading}</p>}
          <Legend items={[{ color: SNOW_C, label: t.sScf }, { color: BRAND.white, label: t.sQ, kind: 'line' }, ...(ch?.w ? [{ color: WATER_C, label: t.sW, kind: 'dot' }] : [])]} />
          <p className="sf-note">{t.chNote(fmt)}</p>
        </Panel>
      </div>

      {SW && (
        <Panel title={t.swTitle} sub={t.swSub(fmt)}
          aside={<button type="button" className={'sf-tg' + (ov ? '' : ' off')} style={{ '--c': WATER_C }} onClick={() => { setOv(!ov); track('swipe_mask'); }} aria-pressed={ov}><i className="line" />{t.swMask}</button>}>
          <Swipe T={T} w={SW.w} h={SW.h} left={assetBase + 'data/flood/' + SW.before} right={assetBase + 'data/flood/' + SW.after}
            leftTag={t.swBefore(fmt)} rightTag={t.swAfter(fmt)}
            overlayRight={ov && swBits ? <MaskCanvas bits={swBits} bit={WBIT.rf} showInvalid={false} /> : null} />
          <p className="sf-note">{t.swNote(fmt)}</p>
        </Panel>
      )}

      <Panel title={t.findsTitle} sub={t.findsSub}>
        <div className="sf-finds">
          {t.finds(fmt).map(f => (
            <button key={f.go} type="button" className="sf-find glass" onClick={() => { go(f.go); track('find', { to: f.go }); }}>
              <small>{f.kicker}</small><b>{f.big}</b><p>{f.text}</p><span>{f.link}</span>
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}
