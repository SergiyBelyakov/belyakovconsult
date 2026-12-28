// Аномалії й рекорди: місяці, що найбільше перевищили свою норму, календар країни рік × місяць, рекордні роки.
import { useMemo, useState } from 'react';
import { Panel, Select } from '../../../dashboard/src/ui.jsx';
import { Bars } from '../../../oecd-demo/src/charts.jsx';
import { D, C, CI, YEARS, NY, cName, sum, argmax, BRAND } from '../common.jsx';
import { YearMonthHeat } from '../charts.jsx';
import { facts } from '../facts.js';

export default function Anomalies({ ctx }) {
  const { T, fmt, lang, track, sel, setSel } = ctx;
  const t = T.an, F = facts();
  const withMonthly = C.map((c, i) => i).filter(i => D.monthly[C[i].id]);
  const first = F.a0 && D.monthly[F.a0.id] ? CI[F.a0.id] : withMonthly[0];
  const ci = sel != null && D.monthly[C[sel].id] ? sel : first;
  const c = C[ci];
  const series = D.monthly[c.id];
  const anomSet = useMemo(() => new Set(D.anom.filter(a => a.id === c.id).map(a => a.y * 100 + a.m)), [c.id]);
  const top = D.anom.slice(0, 14);
  const myAnoms = D.anom.filter(a => a.id === c.id).slice(0, 6);
  // рекорди: рік з найбільшою кількістю виявлень серед 20 найбільших країн
  const rec = C.slice(0, 20).map((x, i) => ({ i, y: YEARS[argmax(x.n)], ratio: Math.max(...x.n) / ((sum(x.n) - Math.max(...x.n)) / (NY - 1) || 1) }));
  const recByYear = {};
  rec.forEach(r => { recByYear[r.y] = (recByYear[r.y] || 0) + 1; });
  const recentRec = rec.filter(r => r.y >= YEARS[NY - 5]).length;
  return (
    <>
      <div className="oe-callout big"><strong>{t.leadTitle(F, fmt, lang)}</strong><p>{t.leadText(D.anomRule, fmt)}</p></div>
      <div className="sm-two">
        <Panel title={t.topTitle} sub={t.topSub}>
          <Bars rows={top.map((a, k) => ({ id: CI[a.id], key: String(k), label: `${cName(CI[a.id], lang)} · ${T.monthsShort[a.m - 1]} ${a.y}`, tag: t.times(fmt.num(a.ratio, 1)), v: a.excess, c: k === 0 ? BRAND.ruby : BRAND.amber, text: '+' + fmt.big(a.excess) }))}
            fmt={v => fmt.big(v)} onPick={i => { setSel(i); track('anom_pick', { c: C[i].id }); }} picked={ci} label={t.topTitle} valueW={72} />
          <p className="oe-note">{t.topNote}</p>
        </Panel>
        <Panel title={t.recTitle} sub={t.recSub(recentRec, YEARS[NY - 5], YEARS[NY - 1])}>
          <Bars rows={rec.slice().sort((a, b) => b.y - a.y || b.ratio - a.ratio).slice(0, 12).map(r => ({ id: r.i, label: cName(r.i, lang), tag: String(r.y), v: r.ratio, c: r.y >= YEARS[NY - 5] ? BRAND.ruby : BRAND.cobalt, text: t.times(fmt.num(r.ratio, 1)) }))}
            fmt={v => fmt.num(v, 1)} onPick={setSel} picked={ci} label={t.recTitle} valueW={64} />
          <p className="oe-note">{t.recNote}</p>
        </Panel>
      </div>
      <Panel title={t.calTitle(cName(ci, lang))} sub={t.calSub}
        aside={<Select value={String(ci)} onChange={v => { setSel(+v); track('anom_country', { c: C[+v].id }); }} label={T.country}
          options={withMonthly.map(i => ({ value: String(i), label: cName(i, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang))} />}>
        <div className="scroll"><YearMonthHeat series={series} years={YEARS} anomSet={anomSet} T={T} fmt={fmt} label={t.calTitle(cName(ci, lang))} /></div>
        <div className="fw-legend" style={{ marginTop: 10 }}><span style={{ '--c': '#5A0010' }}><i />{t.legLow}</span><span style={{ '--c': '#D90429' }}><i />{t.legNorm}</span><span style={{ '--c': '#FFF3C4' }}><i />{t.legHigh}</span><span><i style={{ background: 'transparent', outline: '1.5px solid #FFF3C4' }} />{t.legAnom}</span></div>
        {myAnoms.length > 0
          ? <div className="oe-chips2">{myAnoms.map(a => <span key={a.y * 100 + a.m}>{T.months[a.m - 1]} {a.y}: {fmt.int(a.x)} · {t.times(fmt.num(a.ratio, 1))}</span>)}</div>
          : <p className="oe-note">{t.noAnom}</p>}
        {ci === CI.UKR && <div className="fw-note-ua" style={{ marginTop: 10 }}>{T.prof.uaNote}</div>}
      </Panel>
      <div className="oe-callout"><strong>{t.howTitle}</strong><p>{t.howText}</p></div>
    </>
  );
}
