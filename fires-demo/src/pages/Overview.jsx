// Огляд: пульс планети на карті, профіль країни, головні числа і знахідки з переходом на сторінки аналізу.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { D, C, YEARS, VYEARS, NY, cName, rName, sum, loadGridV } from '../common.jsx';
import { FireMap, MapLegend, areaKm, densScale } from '../map.jsx';
import { Profile } from '../profile.jsx';
import { Compare } from '../compare.jsx';
import { facts } from '../facts.js';

// «до і після» на карті: періоди одного датчика (MODIS 2003-2025 або VIIRS з першого повного року 2013)
const CMP_YEARS = { modis: YEARS, viirs: VYEARS.filter(y => y >= 2013) };
const CMP_THR = { modis: 5, viirs: 20 };          // мінімум виявлень за рік у клітинці для шару різниці
const plabel = (a, L) => (L === 1 ? String(a) : a + '-' + (a + L - 1));
function vScale(gv, g, ny) {                      // 99,5-й процентиль річної щільності VIIRS, як densScale для MODIS
  if (gv._dmax) return gv._dmax;
  const v = [];
  for (let i = 0; i < g.n; i++) { const a = areaKm(g, i); for (let k = 0; k < ny; k++) { const x = gv[i * ny + k]; if (x) v.push((x / a) * 1000); } }
  v.sort((a, b) => a - b);
  gv._dmax = v.length ? v[Math.floor(v.length * 0.995)] : 1;
  return gv._dmax;
}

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
  const { T, fmt, lang, go, track, g, sel, setSel, assetBase, caseId, setCaseId } = ctx;
  const t = T.ov, F = facts();
  const [mode, setMode] = useState('clim');
  const [yi, setYi] = useState(NY - 1);
  // «до і після» на карті
  const [cs, setCs] = useState('modis');
  const [cL, setCL] = useState(3);
  const [cA, setCA] = useState(2003);
  const [cB, setCB] = useState(2023);
  const [cV, setCV] = useState('swipe');
  const [cPos, setCPos] = useState(0.5);
  const [gv, setGv] = useState(null);
  const ys = CMP_YEARS[cs];
  const starts = ys.filter(y => y + cL - 1 <= ys[ys.length - 1]);
  const fit = y => Math.max(starts[0], Math.min(starts[starts.length - 1], y));
  const A = fit(cA), B = fit(cB);
  useEffect(() => { if (mode === 'compare' && cs === 'viirs' && !gv) loadGridV(assetBase).then(setGv).catch(() => setCs('modis')); }, [mode, cs]);
  const cmp = useMemo(() => {
    if (mode !== 'compare' || !g) return null;
    const arr = cs === 'viirs' ? gv : g.y;
    if (!arr) return { loading: true, view: cV };
    const all = cs === 'viirs' ? D.meta.gridV.years : YEARS, ny = all.length;
    const mean = a0 => { const out = new Float32Array(g.n), k0 = all.indexOf(a0); for (let i = 0; i < g.n; i++) { let s = 0; for (let k = k0; k < k0 + cL; k++) s += arr[i * ny + k]; out[i] = s / cL; } return out; };
    const ma = mean(A), mb = mean(B), thr = CMP_THR[cs];
    let ta = 0, tb = 0, up = 0, down = 0, tested = 0;
    for (let i = 0; i < g.n; i++) {
      ta += ma[i]; tb += mb[i];
      if (Math.max(ma[i], mb[i]) >= thr) { tested++; if (mb[i] + 1 >= 2 * (ma[i] + 1)) up++; else if (2 * (mb[i] + 1) <= ma[i] + 1) down++; }
    }
    // країни: найбільші зміни середнього за рік серед країн із помітним вогнем
    const key = cs === 'viirs' ? 'v' : 'n', cy = cs === 'viirs' ? VYEARS : YEARS, minC = cs === 'viirs' ? 2000 : 500;
    const pm = (c, a0) => { const k0 = cy.indexOf(a0); let s = 0; for (let k = k0; k < k0 + cL; k++) s += c[key][k] || 0; return s / cL; };
    const cc = C.map((c, i) => ({ i, a: pm(c, A), b: pm(c, B) })).filter(x => Math.max(x.a, x.b) >= minC).map(x => ({ ...x, d: (x.b - x.a) / (x.a || 1) * 100 }));
    const ups = cc.filter(x => x.b > x.a).sort((p, q) => (q.b - q.a) - (p.b - p.a)).slice(0, 3);
    const downs = cc.filter(x => x.b < x.a).sort((p, q) => (p.b - p.a) - (q.b - q.a)).slice(0, 3);
    return { ma, mb, thr, view: cV, pos: cPos, setPos: setCPos, dmax: cs === 'viirs' ? vScale(gv, g, ny) : densScale(g),
      labelA: plabel(A, cL), labelB: plabel(B, cL), ta, tb, up, down, tested, ups, downs };
  }, [mode, g, gv, cs, cL, A, B, cV, cPos]);
  const drift = cs === 'modis' && Math.max(A, B) + cL - 1 >= 2022;
  const cmpTip = p => {
    if (!cmp || !cmp.ma || p.i == null) return [{ label: T.mapTip.none, value: '' }];
    const a = cmp.ma[p.i], b = cmp.mb[p.i];
    const rows = [{ label: `${T.s2Before} · ${cmp.labelA}`, value: fmt.int(a) + ' ' + T.perYr }, { label: `${T.s2After} · ${cmp.labelB}`, value: fmt.int(b) + ' ' + T.perYr }];
    if (Math.max(a, b) >= cmp.thr) rows.push({ label: t.cmpChange, value: a > 0 ? fmt.signed(((b - a) / a) * 100, 0) + '%' : '·' });
    return rows;
  };
  // Sentinel-2 «до і після» на першій сторінці
  const s2 = D.cases.find(c => c.id === caseId) || D.cases[0];
  const s2i = s2 ? (T.s2.cases[s2.id] || { name: s2.id, place: '' }) : null;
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
        <Panel title={t.mapTitle} sub={mode === 'compare' ? t.cmpSub(cs, cV) : t.mapSub(mode)} className="fw-mappanel">
          <div className="fw-mapbar">
            <Segmented value={mode} onChange={m => { setMode(m); track('map_mode', { m }); }} label={t.layer}
              options={[{ value: 'clim', label: t.lClim }, { value: 'year', label: t.lYear }, { value: 'compare', label: t.lCompare }, { value: 'viirs', label: t.lViirs }, { value: 'static', label: t.lStatic }]} />
            {mode === 'year' && <YearPlayer yi={yi} setYi={setYi} years={YEARS} T={T} onPlay={() => track('play', { where: 'overview' })} />}
          </div>
          {mode === 'compare' && (
            <div className="fw-mapbar fw-cmpbar">
              <Segmented value={cs} onChange={v => { setCs(v); if (v === 'viirs') { setCA(2013); setCB(2023); } else { setCA(2003); setCB(2023); } track('cmp_sensor', { v }); }} label={t.cmpSensor}
                options={[{ value: 'modis', label: 'MODIS 2003-2025' }, { value: 'viirs', label: 'VIIRS 2013-2025' }]} />
              <Segmented value={String(cL)} onChange={v => { setCL(+v); track('cmp_window', { v }); }} label={t.cmpWindow}
                options={[1, 3, 5].map(n => ({ value: String(n), label: t.cmpYears(n) }))} />
              <Select value={String(A)} onChange={v => { setCA(+v); track('cmp_period', { a: v }); }} label={T.s2Before} options={starts.map(y => ({ value: String(y), label: `${T.s2Before}: ${plabel(y, cL)}` }))} />
              <Select value={String(B)} onChange={v => { setCB(+v); track('cmp_period', { b: v }); }} label={T.s2After} options={starts.map(y => ({ value: String(y), label: `${T.s2After}: ${plabel(y, cL)}` }))} />
              <Segmented value={cV} onChange={v => { setCV(v); track('cmp_view', { v }); }} label={t.cmpView}
                options={[{ value: 'swipe', label: t.cmpSwipe }, { value: 'diff', label: t.cmpDiff }]} />
            </div>
          )}
          <FireMap g={g} mode={mode} yi={yi} sel={sel} onPick={setSel} base={assetBase} T={T} lang={lang} fmt={fmt} label={t.mapTitle} cmp={cmp}
            tipExtra={p => (mode === 'compare' ? cmpTip(p) : g ? cellTip(g, p, T, fmt, lang, mode, yi) : [])} />
          <div className="fw-mapfoot">
            <MapLegend mode={mode} T={T} fmt={fmt} cmpView={cV} />
            <span className="oe-note" style={{ margin: 0 }}>{mode === 'compare' && cV === 'swipe' ? t.cmpHint : t.mapHint}</span>
          </div>
          {mode === 'compare' && cmp && cmp.ma && (
            <>
              <div className="oe-kv">
                <span><em>{t.cmpWorld}</em><b style={{ whiteSpace: 'normal' }}>{fmt.big(cmp.ta)} → {fmt.big(cmp.tb)}</b><small>{t.cmpWorldSub(fmt.signed(((cmp.tb - cmp.ta) / (cmp.ta || 1)) * 100, 0) + '%', cs)}</small></span>
                <span><em>{t.cmpUp}</em><b className="neg">{fmt.int(cmp.up)}</b><small>{t.cmpCells(fmt.int(cmp.tested), fmt.int(cmp.thr))}</small></span>
                <span><em>{t.cmpDown}</em><b className="pos">{fmt.int(cmp.down)}</b><small>{t.cmpCells(fmt.int(cmp.tested), fmt.int(cmp.thr))}</small></span>
              </div>
              <div className="fw-cmp-countries">
                {[['ups', t.cmpCUp], ['downs', t.cmpCDown]].map(([k, title]) => cmp[k].length > 0 && (
                  <p key={k}><b>{title}</b> {cmp[k].map(x => <button key={x.i} type="button" className="fw-link" onClick={() => setSel(x.i)}>{cName(x.i, lang)} {fmt.signed(x.d, 0)}% ({x.b > x.a ? '+' : '−'}{fmt.big(Math.abs(x.b - x.a))})</button>).reduce((acc, el, j) => (j ? [...acc, ', ', el] : [el]), [])}</p>
                ))}
              </div>
              {drift && <p className="fw-note-ua">{t.cmpDrift}</p>}
            </>
          )}
        </Panel>
        <Panel title={t.profTitle} sub={t.profSub}>
          <Profile sel={sel} setSel={setSel} T={T} fmt={fmt} lang={lang} go={go} />
        </Panel>
      </div>
      {s2 && (
        <Panel title={t.s2Title} sub={t.s2Sub} className="fw-s2front">
          <div className="fw-cases fw-cases-sm" role="tablist" aria-label={T.s2.casesLabel}>
            {D.cases.map(c => {
              const x = T.s2.cases[c.id] || { name: c.id, place: '' };
              return (
                <button key={c.id} type="button" role="tab" aria-selected={c.id === s2.id} className={'fw-case' + (c.id === s2.id ? ' on' : '')} onClick={() => { setCaseId(c.id); track('s2_case', { id: c.id, where: 'overview' }); }}>
                  <b>{x.name}</b><small>{x.place}</small>
                </button>
              );
            })}
          </div>
          <Compare key={s2.id} cs={s2} base={assetBase} T={T} fmt={fmt} lang={lang} track={track} initialOv="none" maxH={620} />
          <div className="fw-s2front-foot">
            <p>{t.s2Note(s2i.name, s2i.place, fmt.ha(s2.linked_total_ha), fmt.pct(s2.viirs_on_burned * 100, 0))}</p>
            <button type="button" className="fw-link" onClick={() => { go('satellite'); track('finding', { to: 'satellite', where: 's2front' }); }}>{t.s2Go} →</button>
          </div>
        </Panel>
      )}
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
