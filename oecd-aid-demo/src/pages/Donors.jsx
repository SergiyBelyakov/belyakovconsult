// Донори: рейтинг за обраний період і показник, карта донорів, концентрація (Герфіндаль-Гіршман, Лоренц, Джині)
// і регресія: що пов'язано з більшою часткою ВНД, яку країна спрямовує Україні.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { HBars, Lines, Lorenz, Scatter } from '../charts.jsx';
import { GeoMap } from '../maps.jsx';
import { D, YEARS, DON, DIX, groupOf, GROUP_COL, PERIODS, periodYears, sumYears, seq, BRAND, WAR } from '../common.jsx';

const METRICS = ['bil', 'tot', 'gni', 'pc'];

export function donorMetric(d, metric, ys) {
  if (metric === 'bil') return sumYears(d.q, ys);
  if (d.kind !== 'country') return null;
  if (metric === 'tot') return sumYears(d.q, ys) + sumYears(d.imp, ys);
  const gni = sumYears(d.gniv, ys);
  if (metric === 'gni') return gni > 0 ? ((sumYears(d.v, ys) + sumYears(d.impv, ys)) / gni) * 100 : null;
  const pops = ys.map(y => d.pop[YEARS.indexOf(y)]).filter(v => v > 0);
  if (!pops.length || !gni) return null;
  return (sumYears(d.v, ys) + sumYears(d.impv, ys)) / ys.length / (pops.reduce((a, b) => a + b, 0) / pops.length);
}

export default function Donors({ ctx }) {
  const { T, fmt, lang, period, setPeriod, openDonor, track, narrow } = ctx;
  const [metric, setMetric] = useState('bil');
  const ys = periodYears(period);
  const noGni = (metric === 'gni' || metric === 'pc') && ys.some(y => y < 2010);
  const met = noGni ? 'bil' : metric;
  const vals = useMemo(() => DON.map(d => donorMetric(d, met, ys)), [met, period]);
  const fmtM = v => (met === 'gni' ? fmt.pct(v, v < 0.1 ? 3 : 2) : met === 'pc' ? fmt.usd(v) : fmt.money(v));
  const rows = DON.map((d, i) => ({ i, d, v: vals[i] })).filter(r => r.v != null && r.v > 0).sort((a, b) => b.v - a.v);
  const allBil = sumYears(D.ukr.total, ys);
  const top = rows.slice(0, narrow ? 12 : 20);
  const countryVals = rows.filter(r => r.d.kind === 'country');
  const vmax = Math.max(...countryVals.map(r => r.v)), vmin = Math.min(...countryVals.map(r => r.v));
  const scaleT = v => (met === 'bil' || met === 'tot' ? Math.log10(1 + v) / Math.log10(1 + vmax) : Math.sqrt((v - 0) / (vmax || 1)));
  const byIso = Object.fromEntries(DON.map((d, i) => [d.id, i]));
  const colorOf = id => { const i = byIso[id]; if (i == null || DON[i].kind !== 'country') return null; const v = vals[i]; return v > 0 ? seq(scaleT(v), BRAND.cyan) : null; };
  const tipOf = id => {
    const i = byIso[id]; const d = DON[i];
    const rows2 = [{ label: T.metricL[met], value: fmtM(vals[i]), color: GROUP_COL[groupOf(d)] }];
    if (met !== 'bil') rows2.push({ label: T.metricL.bil, value: fmt.money(sumYears(d.q, ys)) });
    rows2.push({ label: T.rankL, value: String(rows.findIndex(r => r.i === i) + 1) });
    return { title: `${d[lang]} · ${period}`, rows: rows2, note: T.clickProfile };
  };

  // концентрація
  const C = D.conc;
  // регресія
  const R = D.reg, cf = v => R.coefs.find(c => c.v === v);
  const [b0, b1, b2, b3] = ['_c', 'ld', 'lg', 'eu'].map(v => cf(v).b);
  const fitLine = eu => { const out = []; for (let k = 0; k <= 40; k++) { const dd = Math.exp(Math.log(300) + (Math.log(17000) - Math.log(300)) * k / 40); out.push([dd, Math.exp(b0 + b1 * Math.log(dd) + b2 * R.medLg + b3 * eu)]); } return out; };
  const pts = R.rows.map(r => { const d = DON[r.i]; return { id: d.id, x: d.dist, y: r.tot, c: r.eu ? BRAND.cobalt : BRAND.amber, r: 5.5, label: d[lang], on: false }; });
  const pos = [...R.rows].sort((a, b) => b.res - a.res).slice(0, 5);
  const regTip = p => { const r = R.rows.find(q => DON[q.i].id === p.id); const d = DON[r.i]; return { title: d[lang], rows: [{ label: T.regY, value: fmt.pct(r.tot, 3), color: p.c }, { label: T.regFit, value: fmt.pct(r.fit, 3) }, { label: T.distL, value: fmt.num(d.dist, 0) + ' ' + T.km }, { label: T.gnipcL, value: fmt.usd(r.gnipc) }, { label: T.perInh, value: fmt.usd(r.pc) }] }; };
  const pStar = p => (p < 0.01 ? '***' : p < 0.05 ? '**' : p < 0.1 ? '*' : '');

  return (
    <>
      <div className="oa-ctlbar glass">
        <span className="oa-ctl-l">{T.periodL}</span>
        <select className="oa-select" value={period} onChange={e => { setPeriod(e.target.value); track('period', { p: e.target.value }); }} aria-label={T.periodL}>
          {PERIODS.map(p => <option key={p} value={p}>{p === '2022-2025' ? T.warPeriod : p}</option>)}
        </select>
        <span className="oa-ctl-l">{T.metricLabel}</span>
        <Segmented value={met} onChange={m => { setMetric(m); track('metric', { m }); }} label={T.metricLabel} options={METRICS.map(m => ({ value: m, label: T.metricS[m] }))} />
        {noGni && <span className="oa-ctl-note">{T.noGni}</span>}
      </div>

      <div className="grid sm-two">
        <Panel title={T.rankTitle(period === '2022-2025' ? T.warPeriod : period)} sub={T.metricSub[met]}>
          <HBars rows={top.map((r, j) => ({ id: r.d.id, rank: j + 1, label: r.d[lang], value: r.v, color: GROUP_COL[groupOf(r.d)], sub: met === 'bil' && allBil > 0 ? fmt.pct((r.v / allBil) * 100, 1) : null }))} fmt={fmtM} onPick={id => openDonor(DIX[id])} />
          <p className="oa-note">{T.rankDonNote(rows.length)}</p>
        </Panel>
        <Panel title={T.mapDonTitle} sub={T.mapDonSub}>
          <GeoMap colorOf={colorOf} tipOf={tipOf} onPick={id => openDonor(DIX[id])} T={T} label={T.mapDonTitle} />
          <div className="oa-mapscale"><i style={{ background: `linear-gradient(90deg, ${seq(0.02, BRAND.cyan)}, ${seq(0.5, BRAND.cyan)}, ${seq(1, BRAND.cyan)})` }} /><small>{fmtM(vmin)}</small><small>{met === 'bil' || met === 'tot' ? T.logScale : ''}</small><small>{fmtM(vmax)}</small></div>
          <p className="oa-note">{T.mapDonNote}</p>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={T.hhiTitle} sub={T.hhiSub}>
          <Lines xs={YEARS} series={[{ id: 'h', label: T.hhi, color: BRAND.violet, values: C.hhi, glow: true, dots: true }]} fmt={v => fmt.num(v, 0)} tick={v => fmt.num(v, 0)} height={narrow ? 220 : 250} label={T.hhiTitle}
            band={{ note: t => T.hhiTip(fmt.pct(C.top3[t], 1), C.n[t]) }} marks={[{ x: 2022, label: '2022' }]} />
          <p className="oa-note">{T.hhiNote(fmt.num(C.hhi[YEARS.indexOf(2021)], 0), fmt.num(C.hhi[YEARS.length - 1], 0), fmt.pct(C.top3[YEARS.length - 1], 0))}</p>
        </Panel>
        <Panel title={T.lorTitle} sub={T.lorSub(C.nCum)}>
          <div className="oa-lor">
            <Lorenz pts={C.lorenz} T={T} fmt={fmt} height={narrow ? 240 : 250} label={T.lorTitle} />
            <div className="oa-lor-side">
              <div><span>{T.gini}</span><b>{fmt.num(C.gini, 2)}</b></div>
              <div><span>{T.topDonor}</span><b>{fmt.pct(C.top1Cum[1], 0)}</b><small>{DON[DIX[C.top1Cum[0]]][lang]}</small></div>
            </div>
          </div>
          <p className="oa-note">{T.lorNote}</p>
        </Panel>
      </div>

      <Panel title={T.regTitle} sub={T.regSub(R.n)}>
        <div className="oa-reg">
          <Scatter pts={pts} logX logY height={narrow ? 320 : 400} xTick={v => (v >= 1000 ? fmt.num(v / 1000, 0) + ' ' + T.thkm : fmt.num(v, 0))} yTick={v => fmt.num(v, v < 0.01 ? 3 : v < 0.1 ? 2 : 1) + '%'}
            xTitle={T.regX} yTitle={T.regYAxis} lines={[{ pts: fitLine(1), color: BRAND.cobalt }, { pts: fitLine(0), color: BRAND.amber, dash: '6 5' }]} onPick={id => openDonor(DIX[id])} tipOf={regTip}
            labelIds={pos.map(r => DON[r.i].id).concat(['USA', 'DEU', 'POL'])} label={T.regTitle} />
          <div className="oa-reg-side">
            <div className="oa-legend static"><span style={{ '--c': BRAND.cobalt }}><i />{T.euMember}</span><span style={{ '--c': BRAND.amber }}><i />{T.nonEu}</span></div>
            <div className="scroll"><table className="data-table oa-coef">
              <thead><tr><th>{T.coefVar}</th><th>b</th><th>{T.coefSe}</th><th>p</th></tr></thead>
              <tbody>
                {R.coefs.filter(c => c.v !== '_c').map(c => <tr key={c.v} className="plain-row"><td>{T.coefName[c.v]}</td><td>{fmt.signed(c.b, 2)}</td><td>{fmt.num(c.se, 2)}</td><td>{fmt.p(c.p)}{pStar(c.p)}</td></tr>)}
              </tbody>
            </table></div>
            <div className="oa-mini-stats">
              <div><span>R²</span><b>{fmt.pct(R.r2 * 100, 1)}</b></div>
              <div><span>{T.r2d}</span><b>{fmt.pct(R.r2d * 100, 1)}</b></div>
              <div><span>{T.spearman}</span><b>{fmt.signed(R.rho, 2)}</b><small>p = {fmt.p(R.prho)}</small></div>
            </div>
          </div>
        </div>
        <div className="oa-callout">
          <strong>{T.regRead}</strong>
          <p>{T.regText(fmt.signed(R.rho, 2), fmt.p(R.prho), fmt.pct(R.r2d * 100, 0), fmt.p(cf('ld').p), fmt.times(Math.exp(b3)), fmt.p(cf('eu').p), fmt.num(b2, 2), fmt.p(cf('lg').p), fmt.pct(R.r2 * 100, 0))}</p>
          <p>{T.regPos(pos.map(r => DON[r.i][lang]).join(', '))}</p>
        </div>
        <p className="oa-note">{T.regNote(WAR[0], WAR[WAR.length - 1])}</p>
      </Panel>
    </>
  );
}
