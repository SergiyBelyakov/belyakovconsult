// Огляд: пульс планети на карті, профіль країни, головні числа і знахідки з переходом на сторінки аналізу.
import { useEffect, useRef, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { D, C, YEARS, NY, cName, rName, sum } from '../common.jsx';
import { FireMap, MapLegend, areaKm } from '../map.jsx';
import { Profile } from '../profile.jsx';
import { facts } from '../facts.js';

export function YearPlayer({ yi, setYi, years, T, onPlay }) {
  const [play, setPlay] = useState(false);
  const ref = useRef(yi); ref.current = yi;
  useEffect(() => {
    if (!play) return undefined;
    let y = ref.current >= years.length - 1 ? 0 : ref.current;
    setYi(y);
    const t = setInterval(() => { y += 1; if (y >= years.length) { setPlay(false); return; } setYi(y); }, 650);
    return () => clearInterval(t);
  }, [play]);
  return (
    <div className="fw-player">
      <button type="button" className="fw-play" onClick={() => { setPlay(!play); if (!play && onPlay) onPlay(); }} aria-label={play ? T.pause : T.play}><Icon name={play ? 'pause' : 'play'} size={16} /></button>
      <input type="range" className="fw-range" min="0" max={years.length - 1} value={yi} onChange={e => { setPlay(false); setYi(+e.target.value); }} aria-label={T.year} />
      <b>{years[yi]}</b>
    </div>
  );
}

export function cellTip(g, p, T, fmt, lang, mode, yi, month) {
  if (p.i == null) return [{ label: T.mapTip.none, value: '' }];
  const i = p.i, rows = [];
  const a = areaKm(g, i);
  if (mode === 'year') rows.push({ label: T.mapTip.year(YEARS[yi]), value: fmt.int(g.y[i * NY + yi]) });
  if (mode === 'month') rows.push({ label: T.mapTip.month(T.months[month]), value: fmt.pct(g.m[i * 12 + month] / 2.55, 0) });
  rows.push({ label: T.mapTip.perYear, value: fmt.int(g.tot[i] / NY) });
  rows.push({ label: T.mapTip.dens, value: fmt.num((g.tot[i] / NY / a) * 1000, 1) });
  if (mode === 'trend' && g.sig[i]) rows.push({ label: T.mapTip.trend, value: g.sig[i] === 3 ? T.trNs : fmt.signed(g.tr[i] / 100, 1) + '%' });
  if (mode === 'regime' && g.cl[i] !== 255) rows.push({ label: T.mapTip.regime, value: T.clNames[g.cl[i]] });
  if (mode === 'peak') rows.push({ label: T.mapTip.peak, value: T.months[g.peak[i]] });
  if (mode === 'static' || g.st2[i] > 0) rows.push({ label: T.mapTip.static, value: fmt.int(g.st2[i]) });
  if (mode === 'viirs') rows.push({ label: T.mapTip.viirs, value: fmt.int(g.v25[i]) });
  rows.push({ label: T.mapTip.frp, value: fmt.num(g.frp[i] / 10, 0) + ' ' + T.mw });
  return rows;
}

export default function Overview({ ctx }) {
  const { T, fmt, lang, go, track, g, sel, setSel, assetBase } = ctx;
  const t = T.ov, F = facts();
  const [mode, setMode] = useState('clim');
  const [yi, setYi] = useState(NY - 1);
  const kp = t.kpis(F, fmt, lang);
  const finds = t.finds(F, fmt, lang);
  return (
    <>
      <div className="fw-kpis">
        {kp.map((k, j) => (
          <div key={j} className={'fw-kpi glass' + (j === 0 ? ' hot' : '')}><em>{k[0]}</em><b>{k[1]}{k[2] && <small>{k[2]}</small>}</b><p>{k[3]}</p></div>
        ))}
      </div>
      <div className="fw-two">
        <Panel title={t.mapTitle} sub={t.mapSub(mode)} className="fw-mappanel">
          <div className="fw-mapbar">
            <Segmented value={mode} onChange={m => { setMode(m); track('map_mode', { m }); }} label={t.layer}
              options={[{ value: 'clim', label: t.lClim }, { value: 'year', label: t.lYear }, { value: 'viirs', label: t.lViirs }, { value: 'static', label: t.lStatic }]} />
            {mode === 'year' && <YearPlayer yi={yi} setYi={setYi} years={YEARS} T={T} onPlay={() => track('play', { where: 'overview' })} />}
          </div>
          <FireMap g={g} mode={mode} yi={yi} sel={sel} onPick={setSel} base={assetBase} T={T} lang={lang} fmt={fmt} label={t.mapTitle}
            tipExtra={p => (g ? cellTip(g, p, T, fmt, lang, mode, yi) : [])} />
          <div className="fw-mapfoot">
            <MapLegend mode={mode} T={T} fmt={fmt} />
            <span className="oe-note" style={{ margin: 0 }}>{t.mapHint}</span>
          </div>
        </Panel>
        <Panel title={t.profTitle} sub={t.profSub}>
          <Profile sel={sel} setSel={setSel} T={T} fmt={fmt} lang={lang} go={go} />
        </Panel>
      </div>
      <h2 className="oe-h2"><span>{t.findsTitle}</span><small>{t.findsSub}</small></h2>
      <div className="fw-finds">
        {finds.map(f => (
          <button key={f.go + f.k} type="button" className="fw-find glass" onClick={() => { go(f.go); track('finding', { to: f.go }); }}>
            <small>{f.k}</small><b>{f.big}</b><p>{f.text}</p><span>{T.nav[f.go]} →</span>
          </button>
        ))}
      </div>
      <div className="oe-callout big"><strong>{t.honestTitle}</strong><p>{t.honestText(F, fmt)}</p></div>
    </>
  );
}
