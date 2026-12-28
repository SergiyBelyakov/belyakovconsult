// Календар вогню: місяць за місяцем на карті, місяць піку, регіони × місяці, дві півкулі, сезон країни.
import { useEffect, useRef, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Lines } from '../../../oecd-demo/src/charts.jsx';
import { D, C, REG, cName, rName, sum, argmax, heat, BRAND, UA_I } from '../common.jsx';
import { FireMap, MapLegend } from '../map.jsx';
import { MonthBars } from '../profile.jsx';
import { cellTip } from './Overview.jsx';
import { facts } from '../facts.js';

function MonthPicker({ month, setMonth, T, track }) {
  const [play, setPlay] = useState(false);
  const ref = useRef(month); ref.current = month;
  useEffect(() => {
    if (!play) return undefined;
    let m = ref.current;
    const t = setInterval(() => { m = (m + 1) % 12; setMonth(m); }, 700);
    return () => clearInterval(t);
  }, [play]);
  return (
    <div className="fw-player">
      <button type="button" className="fw-play" onClick={() => { setPlay(!play); if (!play) track('play', { where: 'calendar' }); }} aria-label={play ? T.pause : T.play}><Icon name={play ? 'pause' : 'play'} size={16} /></button>
      <div className="fw-months" role="group" aria-label={T.month}>
        {T.monthsShort.map((m, k) => <button key={k} type="button" className={k === month ? 'on' : ''} onClick={() => { setPlay(false); setMonth(k); }}>{m}</button>)}
      </div>
    </div>
  );
}

// частка кожного місяця в річних виявленнях: 1 означає максимум рядка
function HeatRow({ label, values, T, fmt, hl }) {
  const tot = sum(values) || 1, mx = Math.max(...values) || 1;
  return (
    <div className={'fw-heat-row' + (hl ? ' hl' : '')}>
      <span title={label}>{label}</span>
      {values.map((v, m) => <i key={m} style={{ '--c': v ? heat(0.12 + 0.88 * (v / mx)) : 'rgba(255,255,255,.03)' }} title={`${label} · ${T.months[m]}: ${fmt.pct((100 * v) / tot, 1)}`} />)}
    </div>
  );
}

export default function Calendar({ ctx }) {
  const { T, fmt, lang, track, g, sel, setSel, assetBase } = ctx;
  const t = T.cal, F = facts();
  const [mode, setMode] = useState('month');
  const [month, setMonth] = useState(F.peakN);
  const ci = sel ?? UA_I;
  const c = C[ci];
  const nS = D.global.north, sS = D.global.south;
  const pct = a => { const s = sum(a) || 1; return a.map(v => (100 * v) / s); };
  const regRows = REG.map((r, i) => ({ i, r })).filter(x => sum(x.r.clim) > 0);
  const len80 = v => { const s = v.slice().sort((a, b) => b - a), tot = sum(v) || 1; let acc = 0, k = 0; while (acc / tot < 0.8 && k < 12) { acc += s[k]; k++; } return k; };
  return (
    <>
      <Panel title={t.mapTitle} sub={mode === 'month' ? t.mapSubMonth(T.months[month]) : t.mapSubPeak}>
        <div className="fw-mapbar">
          <Segmented value={mode} onChange={m => { setMode(m); track('cal_mode', { m }); }} label={t.layer} options={[{ value: 'month', label: t.lMonth }, { value: 'peak', label: t.lPeak }]} />
          {mode === 'month' && <MonthPicker month={month} setMonth={setMonth} T={T} track={track} />}
        </div>
        <FireMap g={g} mode={mode} month={month} sel={sel} onPick={setSel} base={assetBase} T={T} lang={lang} fmt={fmt} label={t.mapTitle}
          tipExtra={p => (g ? cellTip(g, p, T, fmt, lang, mode, 0, month) : [])} />
        <div className="fw-mapfoot"><MapLegend mode={mode} T={T} fmt={fmt} /><span className="oe-note" style={{ margin: 0 }}>{mode === 'peak' ? t.peakHint : t.monthHint}</span></div>
      </Panel>
      <div className="sm-two">
        <Panel title={t.hemiTitle} sub={t.hemiSub(T.months[F.peakN], T.months[F.peakS], fmt.pct(F.nShare, 0))}>
          <Lines xs={T.monthsShort} height={260} yFmt={v => fmt.pct(v, 0)} tickFmt={v => fmt.num(v, 0) + '%'} label={t.hemiTitle}
            series={[{ id: 'n', label: t.north, v: pct(nS), color: BRAND.amber }, { id: 's', label: t.south, v: pct(sS), color: BRAND.cyan }]} />
          <p className="oe-note">{t.hemiNote}</p>
        </Panel>
        <Panel title={t.cTitle(cName(ci, lang))} sub={t.cSub(T.months[argmax(c.clim)], len80(c.clim))}
          aside={<Select value={String(ci)} onChange={v => setSel(+v)} label={T.country} options={C.slice(0, 80).map((x, i) => ({ value: String(i), label: cName(i, lang) })).concat(ci >= 80 ? [{ value: String(ci), label: cName(ci, lang) }] : []).sort((a, b) => a.label.localeCompare(b.label, lang))} />}>
          <MonthBars values={c.clim} T={T} height={150} label={t.cTitle(cName(ci, lang))} />
          <p className="oe-note">{t.cNote(fmt.pct((100 * Math.max(...c.clim)) / (sum(c.clim) || 1), 0), len80(c.clim))}</p>
          {ci === UA_I && <div className="fw-note-ua">{T.prof.uaNote}</div>}
        </Panel>
      </div>
      <Panel title={t.heatTitle} sub={t.heatSub}>
        <div className="scroll">
          <div className="fw-heat" style={{ minWidth: 520 }}>
            <div className="fw-heat-row head"><span /> {T.monthsShort.map(m => <span key={m}>{m}</span>)}</div>
            {regRows.map(({ i, r }) => <HeatRow key={r.id} label={rName(i, lang)} values={r.clim} T={T} fmt={fmt} hl={c && c.reg === i} />)}
          </div>
        </div>
        <p className="oe-note">{t.heatNote(len80(D.regions.find(r => r.id === 'afs')?.clim || [0]), len80(D.regions.find(r => r.id === 'eur')?.clim || [0]))}</p>
      </Panel>
    </>
  );
}
