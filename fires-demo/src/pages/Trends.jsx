// Тренди 2003-2025: значущі зміни на карті (Тейл-Сен, Манн-Кендалл, FDR), світ і регіони, країни, перевірка датчиків.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Lines, Bars } from '../../../oecd-demo/src/charts.jsx';
import { D, C, REG, YEARS, TYEARS, VYEARS, NY, cName, rName, sum, mean, REG_C, UP, DOWN, BRAND } from '../common.jsx';
import { FireMap, MapLegend } from '../map.jsx';
import { cellTip } from './Overview.jsx';
import { facts } from '../facts.js';

export default function Trends({ ctx }) {
  const { T, fmt, lang, track, g, sel, setSel, assetBase } = ctx;
  const t = T.tr, F = facts();
  const [view, setView] = useState('index');
  const [pickedReg, setPickedReg] = useState(null);
  // регіони: індекс до середнього 2003-2005 = 100 або кількість виявлень
  const regSeries = REG.map((r, i) => {
    const base = mean(r.n.slice(0, 3)) || 1;
    return { id: r.id, label: rName(i, lang), color: REG_C[i], v: view === 'index' ? r.n.map(v => (100 * v) / base) : r.n.map(v => v / 1e3) };
  });
  // країни: значущі тренди (q < 0,05), найбільші зростання і спади
  const sigC = C.map((c, i) => ({ c, i })).filter(x => x.c.tr && x.c.tr.q != null && x.c.tr.q < 0.05 && sum(x.c.n) / NY >= 200);
  const ups = sigC.filter(x => x.c.tr.s > 0).sort((a, b) => b.c.tr.s - a.c.tr.s).slice(0, 8);
  const downs = sigC.filter(x => x.c.tr.s < 0).sort((a, b) => a.c.tr.s - b.c.tr.s).slice(0, 8);
  const row = x => ({ id: x.i, label: cName(x.i, lang), tag: fmt.big(sum(x.c.n) / NY) + ' ' + T.perYr, v: x.c.tr.s, c: x.c.tr.s > 0 ? UP : DOWN, text: fmt.signed(x.c.tr.s, 1) + '%' });
  // датчики: MODIS (Terra + Aqua), лише Terra, VIIRS; індекс до 2013 року (перший повний рік VIIRS)
  const i13 = YEARS.indexOf(2013), t13 = TYEARS.indexOf(2013), v13 = VYEARS.indexOf(2013);
  const idx = (a, k) => a.map(v => (100 * v) / (a[k] || 1));
  const sensor = [
    { id: 'm', label: t.sM, color: BRAND.ruby, v: YEARS.map((y, k) => idx(D.global.n, i13)[k]) },
    { id: 't', label: t.sT, color: BRAND.amber, v: YEARS.map(y => idx(D.global.t, t13)[TYEARS.indexOf(y)]), dash: '5 4' },
    { id: 'a', label: t.sA, color: BRAND.violet, v: idx(D.global.drift.a, i13), dash: '2 3' },
    { id: 'v', label: t.sV, color: BRAND.cyan, v: YEARS.map(y => (VYEARS.includes(y) ? idx(D.global.v, v13)[VYEARS.indexOf(y)] : null)) },
  ];
  const ratio = D.global.ratio;
  return (
    <>
      <div className="oe-callout big"><strong>{t.leadTitle(F, fmt)}</strong><p>{t.leadText(F, fmt, lang)}</p></div>
      <Panel title={t.mapTitle} sub={t.mapSub(F, fmt)}>
        <FireMap g={g} mode="trend" sel={sel} onPick={setSel} base={assetBase} T={T} lang={lang} fmt={fmt} label={t.mapTitle}
          tipExtra={p => (g ? cellTip(g, p, T, fmt, lang, 'trend', 0) : [])} />
        <div className="fw-mapfoot"><MapLegend mode="trend" T={T} fmt={fmt} /><span className="oe-note" style={{ margin: 0 }}>{t.mapHint}</span></div>
        <div className="oe-kv">
          <span><em>{t.kTested}</em><b>{fmt.int(F.tested)}</b><small>{t.kTestedSub}</small></span>
          <span><em>{t.kDown}</em><b className="pos">{fmt.int(F.trDown)}</b><small>{t.kShare(fmt.pct(F.shDown, 1))}</small></span>
          <span><em>{t.kUp}</em><b className="neg">{fmt.int(F.trUp)}</b><small>{t.kShare(fmt.pct(F.shUp, 1))}</small></span>
          <span><em>{t.kWorld}</em><b>{fmt.signed(F.gs, 2)}%</b><small>{t.kWorldSub(fmt.p(F.gp))}</small></span>
        </div>
      </Panel>
      <div className="sm-two">
        <Panel title={t.regTitle} sub={view === 'index' ? t.regSubIdx : t.regSubAbs}
          aside={<Segmented value={view} onChange={v => { setView(v); track('tr_view', { v }); }} label={t.regView} options={[{ value: 'index', label: t.vIdx }, { value: 'abs', label: t.vAbs }]} />}>
          <Lines xs={YEARS} series={regSeries} height={320} picked={pickedReg} onPick={id => setPickedReg(id === pickedReg ? null : id)}
            yFmt={v => (view === 'index' ? fmt.num(v, 0) : fmt.num(v, 0) + ' ' + T.thou)} tickFmt={v => fmt.num(v, 0)} label={t.regTitle} />
        </Panel>
        <Panel title={t.regBarsTitle} sub={t.regBarsSub}>
          <Bars rows={REG.map((r, i) => ({ id: r.id, label: rName(i, lang), v: r.tr.s, c: r.tr.q != null && r.tr.q < 0.05 ? (r.tr.s > 0 ? UP : DOWN) : '#4B5568', tag: r.tr.q != null && r.tr.q < 0.05 ? t.sig : t.ns, text: fmt.signed(r.tr.s, 1) + '%' })).sort((a, b) => a.v - b.v)}
            fmt={v => fmt.signed(v, 1) + '%'} label={t.regBarsTitle} valueW={64} />
          <p className="oe-note">{t.regBarsNote}</p>
        </Panel>
      </div>
      <div className="sm-two">
        <Panel title={t.downTitle} sub={t.downSub}>
          {downs.length ? <Bars rows={downs.map(row)} fmt={v => fmt.signed(v, 1) + '%'} onPick={setSel} picked={sel} label={t.downTitle} valueW={64} /> : <p className="oe-note">{t.none}</p>}
        </Panel>
        <Panel title={t.upTitle} sub={t.upSub}>
          {ups.length ? <Bars rows={ups.map(row)} fmt={v => fmt.signed(v, 1) + '%'} onPick={setSel} picked={sel} label={t.upTitle} valueW={64} /> : <p className="oe-note">{t.none}</p>}
        </Panel>
      </div>
      <Panel title={t.sensTitle} sub={t.sensSub(F, fmt)}>
        <Lines xs={YEARS} series={sensor} height={300} yFmt={v => fmt.num(v, 0)} tickFmt={v => fmt.num(v, 0)} label={t.sensTitle} marks={[{ x: 2013, label: '2013 = 100' }]} />
        <div className="oe-kv">
          <span><em>{t.kTA}</em><b>{fmt.num(F.taPre, 2)} → {fmt.num(F.taLast, 2)}</b><small>{t.kTASub(YEARS[NY - 1])}</small></span>
          <span><em>{t.kLast(YEARS[NY - 1], F.dr.years[0], YEARS[NY - 2])}</em><b>{fmt.signed(F.dr.lastM, 0)}% · {fmt.signed(F.dr.lastV, 0)}%</b><small>{t.kLastSub(F.dr, fmt)}</small></span>
          <span><em>{t.kTrM(F.dr.years[0], F.dr.years[1])}</em><b>{fmt.signed(F.dr.trM.s, 1)}%</b><small>{t.kTrSub(F.dr.trM.p, fmt)}</small></span>
          <span><em>{t.kTrV(F.dr.years[0], F.dr.years[1])}</em><b>{fmt.signed(F.dr.trV.s, 1)}%</b><small>{t.kTrSub(F.dr.trV.p, fmt)}</small></span>
        </div>
        <p className="oe-note">{t.sensNote(F, fmt)}</p>
      </Panel>
    </>
  );
}
