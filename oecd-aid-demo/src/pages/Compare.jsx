// Україна серед отримувачів: карта світу за роками, рейтинг, кластери отримувачів за профілем допомоги (k-середніх,
// головні компоненти) і аналіз подій: як змінювалася допомога на особу після попередніх сплесків.
import { useEffect, useRef, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { HBars, Scatter, Lines, Player, reduced } from '../charts.jsx';
import { GeoMap } from '../maps.jsx';
import { D, REC, RIX, UKR_R, UKR_COL, RK_NAMES, RK_COL, seq, BRAND, buzz } from '../common.jsx';

const RY = D.ry;
const EP_COL = [BRAND.cobalt, BRAND.teal, BRAND.amber, BRAND.violet, BRAND.cyan, BRAND.magenta, BRAND.emerald, BRAND.silver];

export default function Compare({ ctx }) {
  const { T, fmt, lang, track, narrow } = ctx;
  const [year, setYear] = useState(RY[RY.length - 1]);
  const [play, setPlay] = useState(false);
  const [metric, setMetric] = useState('v');
  const [selR, setSelR] = useState(null);
  const timer = useRef(0);
  useEffect(() => {
    if (!play) return undefined;
    timer.current = setInterval(() => setYear(y => { if (y >= RY[RY.length - 1]) { setPlay(false); return y; } return y + 1; }), 800);
    return () => clearInterval(timer.current);
  }, [play]);
  const k = RY.indexOf(year);
  const val = r => r[metric][k];
  const ranked = REC.map((r, i) => ({ i, v: val(r) })).filter(x => x.v != null && x.v > 0).sort((a, b) => b.v - a.v);
  const vmax = ranked.length ? ranked[0].v : 1;
  const fmtM = v => (metric === 'v' ? fmt.money(v) : metric === 'pc' ? fmt.usd(v) : fmt.pct(v, 1));
  const colorOf = id => { const i = RIX[id]; if (i == null) return null; const v = val(REC[i]); return v > 0 ? (i === UKR_R ? UKR_COL : seq(metric === 'v' ? Math.log10(1 + v) / Math.log10(1 + vmax) : Math.sqrt(v / (metric === 'gni' ? Math.min(vmax, 40) : Math.min(vmax, 1500))), BRAND.violet)) : '#1B2230'; };
  const tipOf = id => {
    const i = RIX[id]; if (i == null) return null; const r = REC[i];
    const pos = ranked.findIndex(x => x.i === i);
    return { title: `${r[lang]} · ${year}`, rows: [{ label: T.recMetric[metric], value: r[metric][k] != null ? fmtM(r[metric][k]) : T.noData, color: i === UKR_R ? UKR_COL : BRAND.violet }, ...(metric !== 'v' && r.v[k] != null ? [{ label: T.recMetric.v, value: fmt.money(r.v[k]) }] : []), ...(pos >= 0 ? [{ label: T.rankL, value: String(pos + 1) }] : [])] };
  };
  const top = ranked.slice(0, narrow ? 10 : 12);
  const uPos = ranked.findIndex(x => x.i === UKR_R);

  // профілі отримувачів
  const P = D.rprof, iu = P.ids.indexOf(UKR_R);
  const F = P.feat;
  const pts = P.ids.map((ri, j) => ({ id: REC[ri].id, x: P.pc[j][0], y: P.pc[j][1], c: ri === UKR_R ? UKR_COL : RK_COL[P.cl[j]], r: ri === UKR_R ? 8 : 4 + Math.min(5, Math.sqrt(P.tot[j] / 4000)), label: REC[ri][lang], on: ri === UKR_R || REC[ri].id === selR }));
  const profTip = p => { const j = P.ids.indexOf(RIX[p.id]); return { title: REC[P.ids[j]][lang], rows: [{ label: T.cluster, value: RK_NAMES[lang][P.cl[j]], color: RK_COL[P.cl[j]] }, { label: T.recTot4, value: fmt.money(P.tot[j]) }, ...F.map((f, q) => ({ label: T.feat[f], value: fmt.pct(P.x[j][q] * 100, 0) }))] }; };

  // сплески
  const EP = D.episodes;
  const xs = Array.from({ length: 21 }, (_, q) => q - 5);
  const epSeries = EP.map((e, q) => ({ id: e.id, label: `${e[lang]} (${e.start})`, short: e[lang], color: e.id === 'UKR' ? UKR_COL : EP_COL[q % EP_COL.length], labelColor: e.id === 'UKR' ? '#FF5C77' : undefined, width: e.id === 'UKR' ? 3.4 : 1.8, glow: e.id === 'UKR', values: xs.map(x => (x + 5 < e.pc.length ? e.pc[x + 5] : null)) }));
  const hist = EP.filter(e => e.id !== 'UKR' && e.r10 != null);
  const U = EP.find(e => e.id === 'UKR');
  const maxOther = EP.filter(e => e.id !== 'UKR').sort((a, b) => b.peak - a.peak);

  return (
    <>
      <Panel title={T.recTitle} sub={T.recSub} aside={
        <Segmented value={metric} onChange={m => { setMetric(m); track('rec_metric', { m }); }} label={T.metricLabel} options={['v', 'pc', 'gni'].map(m => ({ value: m, label: T.recMetricS[m] }))} />
      }>
        <div className="oa-flow">
          <GeoMap colorOf={colorOf} tipOf={tipOf} sel="UKR" T={T} label={T.recTitle} onPick={id => { setSelR(id); track('rec_pick', { c: id }); }} />
          <div className="oa-flow-side">
            <div className="oa-flow-total"><span>{T.recUkr(year)}</span><b>{REC[UKR_R][metric][k] != null ? fmtM(REC[UKR_R][metric][k]) : T.noData}</b><small>{uPos >= 0 ? T.recPos(uPos + 1, ranked.length) : ''}</small></div>
            <HBars rows={top.map((x, j) => ({ id: REC[x.i].id, rank: j + 1, label: REC[x.i][lang], value: x.v, color: x.i === UKR_R ? UKR_COL : BRAND.violet, on: x.i === UKR_R }))} fmt={fmtM} />
          </div>
        </div>
        <Player years={RY} value={year} onChange={y => { setPlay(false); setYear(y); track('rec_year', { y }); }} play={play} onPlay={() => { buzz(); if (!play && year >= RY[RY.length - 1]) setYear(RY[0]); setPlay(!play); }} T={T} label={T.yearL} />
        <p className="oa-note">{T.recNote}</p>
      </Panel>

      <Panel title={T.prTitle} sub={T.prSub(P.ids.length, P.k)}>
        <div className="oa-pr">
          <Scatter pts={pts} height={narrow ? 320 : 400} xTick={v => fmt.num(v, 0)} yTick={v => fmt.num(v, 0)} xTitle={T.pc1(fmt.pct(P.evr[0] * 100, 0))} yTitle={T.pc2(fmt.pct(P.evr[1] * 100, 0))}
            tipOf={profTip} onPick={id => setSelR(id === selR ? null : id)} labelIds={P.nn.map(i => REC[i].id)} quad label={T.prTitle} />
          <div className="oa-pr-side">
            <div className="oa-legend static col">{RK_NAMES[lang].map((n, c) => <span key={c} style={{ '--c': RK_COL[c] }}><i />{n} · {P.cn[c]}</span>)}<span className="oa-leg-ukr"><i />{T.ukraine}</span></div>
            <div className="oa-callout">
              <strong>{T.prUkr(RK_NAMES[lang][P.cl[iu]])}</strong>
              <p>{T.prUkrText(fmt.pct(P.x[iu][F.indexOf('budget')] * 100, 0), fmt.pct(P.x[iu][F.indexOf('loan')] * 100, 0), fmt.pct(P.x[iu][F.indexOf('hum')] * 100, 0), P.nn.map(i => REC[i][lang]).join(', '))}</p>
            </div>
          </div>
        </div>
        <div className="scroll">
          <table className="data-table oa-prof">
            <thead><tr><th>{T.cluster}</th>{F.map(f => <th key={f}>{T.featS[f]}</th>)}</tr></thead>
            <tbody>
              {P.cm.map((row, c) => (
                <tr key={c} className="plain-row"><td><span className="oa-dot" style={{ background: RK_COL[c] }} />{RK_NAMES[lang][c]}<small>{T.nCountries(P.cn[c])}</small></td>{row.map((v, q) => <td key={q} style={{ background: seq(v, RK_COL[c]) }}>{fmt.num(v * 100, 0)}</td>)}</tr>
              ))}
              <tr className="plain-row oa-row-ukr"><td><span className="oa-dot" style={{ background: UKR_COL }} />{T.ukraine}</td>{P.x[iu].map((v, q) => <td key={q}>{fmt.num(v * 100, 0)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className="oa-note">{T.prNote(fmt.num(P.sil[P.k], 2), Object.entries(P.sil).sort((a, b) => b[1] - a[1])[0][0])}</p>
      </Panel>

      <Panel title={T.epTitle} sub={T.epSub(D.meta.base)}>
        <Lines xs={xs} series={epSeries} logY fmt={v => fmt.usd(v)} tick={v => fmt.num(v, 0) + ' $'} xFmt={v => (v > 0 ? '+' + v : String(v))} height={narrow ? 300 : 360} label={T.epTitle}
          xTitle={T.epX} marks={[{ x: 0, label: T.epStart }]} endLabels />
        <div className="scroll">
          <table className="data-table oa-ep">
            <thead><tr><th>{T.epCountry}</th><th>{T.epStartY}</th><th>{T.epBase}</th><th>{T.epPeak}</th><th>{T.epPeakAt}</th><th>{T.epHalf}</th><th>{T.epR10}</th></tr></thead>
            <tbody>
              {EP.map(e => (
                <tr key={e.id} className={'plain-row' + (e.id === 'UKR' ? ' oa-row-ukr' : '')}>
                  <td><b>{e[lang]}</b></td><td>{e.start}</td><td>{fmt.usd(e.base)}</td><td>{fmt.usd(e.peak)}</td><td>{T.yearsN(e.peakAt)}</td>
                  <td>{e.half == null ? (e.id === 'UKR' ? T.epNotYet : T.epNever) : T.yearsN(e.half)}</td><td>{e.r10 == null ? '·' : fmt.pct(e.r10 * 100, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="oa-callout">
          <strong>{T.epRead}</strong>
          <p>{T.epText(hist.filter(e => e.r10 < 0.5).length, hist.length, fmt.usd(U.peak), maxOther[0][lang], fmt.usd(maxOther[0].peak))}</p>
        </div>
        <p className="oa-note">{T.epNote}</p>
      </Panel>
    </>
  );
}
