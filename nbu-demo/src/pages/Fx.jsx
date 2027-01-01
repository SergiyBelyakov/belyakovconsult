// Курс гривні: 30 років щоденних курсів з режимами й найбільшими стрибками, порівняння з шістьма валютами,
// календар змін за рік і «хребти» розподілів за роками.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { TimeChart, CalendarHeat, Ridges, DivLegend, C, dn, DAY } from '../charts.jsx';
import { rateOn, yearStats } from '../common.jsx';

const CUR = ['USD', 'EUR', 'PLN', 'GBP', 'CNY', 'CHF'];
const CC = { USD: C.usd, EUR: C.eur, PLN: C.pln, GBP: C.gbp, CNY: C.cny, CHF: C.chf };

export default function Fx({ ctx }) {
  const { T, fmt, D, q, setParam, track } = ctx;
  const t = T.f;
  const cur = CUR.includes(q.c) ? q.c : 'USD';
  const F = D.fx[cur], last = F.last;
  const [log, setLog] = useState(true);
  const presets = { '1y': last - 365, '5y': last - 5 * 365, '10y': last - 10 * 365, all: F.s };
  const [preset, setPreset] = useState('all');
  const [win, setWin] = useState([F.s, last]);
  const pick = k => { setPreset(k); setWin([Math.max(F.s, presets[k]), last]); track('preset', { k }); };
  const setCur = c => { setParam('c', c === 'USD' ? null : c); const f = D.fx[c]; setPreset('all'); setWin([f.s, f.last]); track('cur', { c }); };
  const isUsd = cur === 'USD';
  const spans = isUsd ? D.an.regimes.map(g => ({ x0: dn(g.a), x1: dn(g.b), label: fmt.num(g.lvl, 2), color: C.band, op: 0.1, lpos: 'bottom' })) : [];
  const events = isUsd ? D.an.jumps.slice(0, 6).map(j => ({ x: dn(j.d), label: fmt.spct(j.pct, 1), color: j.pct > 0 ? C.neg : C.pos })) : [];

  // порівняння: база 100 на початок вікна
  const [iw, setIw] = useState([last - 3 * 365, last]);
  // за замовчуванням три валюти: шість ліній разом не розрізнити при дальтонізмі (перевірка палітри)
  const [hidden, setHidden] = useState({ GBP: true, CNY: true, CHF: true });
  const idx = useMemo(() => CUR.filter(c => D.fx[c]).map(c => {
    const f = D.fx[c], base = rateOn(c, Math.max(iw[0], f.s));
    const i0 = Math.max(0, Math.round(iw[0] - f.s) - 40);
    return { id: c, label: c, color: CC[c], hidden: hidden[c], pts: f.pts.slice(i0).map(([x, v]) => [x, (v / base) * 100]), fmt: v => fmt.num(v, 1), end: (rateOn(c, iw[1]) / base) * 100 };
  }), [iw, hidden]);

  // календар і хребти
  const yrs = D.an.years.filter(y => y.n >= 60).map(y => y.y);
  const y = yrs.includes(+q.y) ? +q.y : yrs[yrs.length - 1];
  const ys = useMemo(() => yearStats(y), [y]);
  const rows = useMemo(() => yrs.map(yy => ({ label: String(yy), vals: D.chg.filter(c => new Date(c.d * DAY).getUTCFullYear() === yy).map(c => c.v) })), []);
  const setYear = yy => { setParam('y', String(yy)); track('year', { y: yy }); };
  const yRow = D.an.years.find(r => r.y === y);

  return (
    <>
      <Panel title={t.mainTitle(cur)} sub={t.mainSub(cur)} className="nb-main"
        aside={<div className="nb-ctl"><Segmented value={cur} onChange={setCur} label={t.cur} options={CUR.filter(c => D.fx[c]).map(c => ({ value: c, label: c }))} /></div>}>
        <div className="nb-ctl-row">
          <Segmented value={preset} onChange={pick} label={t.period} options={Object.keys(presets).map(k => ({ value: k, label: t.presets[k] }))} />
          <button type="button" className={'nb-toggle' + (log ? ' on' : '')} aria-pressed={log} onClick={() => { setLog(!log); track('log', { on: !log }); }}>{t.log}</button>
          {isUsd && <span className="nb-lg"><i className="nb-lg-span" />{t.lgRegime}<i className="nb-lg-ev" style={{ background: C.neg }} />{t.lgJump}</span>}
        </div>
        <TimeChart series={[{ id: cur, label: t.rateOf(cur), color: CC[cur], kind: 'area', pts: F.pts, fmt: v => fmt.rate4(v) }]} win={win} height={380} log={log}
          yFmt={v => fmt.num(v, v < 1 ? 2 : v < 10 ? 1 : 0)} spans={spans} events={events} fmt={fmt} fmtX={x => fmt.day(x)} label={t.mainTitle(cur)}
          nav={{ pts: F.pts, lo: F.s, hi: last, setWin: w => { setPreset(''); setWin(w); }, color: CC[cur], label: T.navLabel, minSpan: 30 }} />
        <p className="oe-note">{t.mainNote(fmt, D, cur)}</p>
      </Panel>

      {isUsd && (
        <div className="grid sm-two">
          <Panel title={t.regTitle} sub={t.regSub}>
            <div className="scroll">
              <table className="nb-table">
                <thead><tr>{t.regCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{D.an.regimes.map(g => (
                  <tr key={g.a}><td>{fmt.dmy(g.a)}</td><td>{fmt.dmy(g.b)}</td><td className="num">{fmt.num(g.days, 0)}</td><td className="num">{g.exact ? fmt.rate4(g.lvl) : `${fmt.num(g.lo, 2)}…${fmt.num(g.hi, 2)}`}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
          <Panel title={t.jumpTitle} sub={t.jumpSub}>
            <div className="scroll">
              <table className="nb-table">
                <thead><tr>{t.jumpCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{D.an.jumps.map(j => (
                  <tr key={j.d}><td>{fmt.dmy(j.d)}</td><td className="num">{fmt.rate4(j.r0)}</td><td className="num">{fmt.rate4(j.r1)}</td>
                    <td className={'num ' + (j.pct > 0 ? 'nb-up' : 'nb-dn')}>{fmt.spct(j.pct, 1)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      <Panel title={t.idxTitle} sub={t.idxSub(fmt.day(iw[0]))}>
        <div className="nb-idx-lg">
          {idx.map(s => (
            <button key={s.id} type="button" className={'nb-idx-b' + (s.hidden ? ' off' : '')} aria-pressed={!s.hidden} style={{ '--c': s.color }}
              onClick={() => setHidden(h => ({ ...h, [s.id]: !h[s.id] }))}>
              <i />{s.id}<b>{fmt.num(s.end, 1)}</b>
            </button>
          ))}
        </div>
        <TimeChart series={idx} win={iw} height={300} yFmt={v => fmt.num(v, 0)} fmt={fmt} fmtX={x => fmt.day(x)} label={t.idxTitle} live={false}
          bands={[{ y0: 99.6, y1: 100.4, color: '#ffffff', op: 0.18, fit: false }]}
          nav={{ pts: D.fx.USD.pts, lo: dn('2000-01-01'), hi: last, setWin: setIw, color: C.usd, label: T.navLabel, minSpan: 60 }} />
        <p className="oe-note">{t.idxNote(fmt, idx)}</p>
      </Panel>

      <Panel title={t.calTitle(y)} sub={t.calSub}
        aside={<label className="select glass-control"><span className="sr-only">{t.year}</span>
          <select value={y} onChange={e => setYear(+e.target.value)} aria-label={t.year}>{[...yrs].reverse().map(v => <option key={v} value={v}>{v}</option>)}</select></label>}>
        <CalendarHeat year={y} days={ys ? ys.days : []} fmt={fmt} T={t} />
        <DivLegend thresholds={[0.05, 0.3, 1]} fmt={fmt} T={T} labels={[t.stronger, t.weaker]} />
        {ys && yRow && <p className="oe-note">{t.calNote(fmt, ys, yRow)}</p>}
      </Panel>

      <Panel title={t.ridgeTitle} sub={t.ridgeSub}>
        <Ridges rows={rows} range={2} fmt={fmt} T={t} sel={String(y)} onSel={v => setYear(+v)} />
        <p className="oe-note">{t.ridgeNote(fmt, D)}</p>
      </Panel>
    </>
  );
}
