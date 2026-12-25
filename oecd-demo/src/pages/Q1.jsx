// Q1. Скільки з зарплати лишається на руки: податковий клин 2025 року, складові, історія, сім'ї, Україна.
import { useMemo, useState } from 'react';
import { Panel, Select, Segmented } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, YEARS, Q1R, NET_C, cName, oecdOptions, seq, median } from '../common.jsx';
import { Bars, Lines } from '../charts.jsx';
import { Answer, Stack100 } from '../charts2.jsx';
import { WorldMap, MapScale } from '../worldmap.jsx';
import { answers } from '../answers.js';

export default function Q1({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const t = T.q1, A = answers(T, fmt, lang).q1;
  const [hh, setHh] = useState('single');
  const rows = D.q1.rows.filter(r => r.id !== 'OECD_REP');
  const o = Q1R.OECD_REP, ua = D.q1.ua, s = Q1R[sel];
  const pc = v => fmt.num(v, 1) + '%';
  const segsOf = r => [
    { k: 'net', v: 100 - r.tw, c: NET_C, dark: true, label: t.seg.net },
    { k: 'it', v: r.it, c: BRAND.amber, label: t.seg.it },
    ...(r.mil ? [{ k: 'mil', v: r.mil, c: BRAND.magenta, label: t.seg.mil }] : []),
    { k: 'ee', v: r.ee, c: BRAND.cyan, label: t.seg.ee },
    { k: 'er', v: r.er, c: BRAND.cobalt, label: t.seg.er },
  ];
  const legend = [{ label: t.seg.net, c: NET_C }, { label: t.seg.it, c: BRAND.amber }, { label: t.seg.mil, c: BRAND.magenta }, { label: t.seg.ee, c: BRAND.cyan }, { label: t.seg.er, c: BRAND.cobalt }];
  const key = { single: 'tw', low: 'lo', high: 'hi', family: 'fam' }[hh];
  const rank = useMemo(() => {
    const rs = rows.map(r => ({ id: r.id, label: cName(r.id, lang), v: r[key], segs: hh === 'single' ? segsOf(r).filter(x => x.k !== 'net') : null, c: BRAND.cobalt }));
    rs.push({ id: 'OECD_REP', label: t.oecdAvg, v: o[key], segs: hh === 'single' ? segsOf(o).filter(x => x.k !== 'net') : null, hl: true, pickable: false, c: BRAND.silver });
    if (hh === 'single') rs.push({ id: 'UKR', label: cName('UKR', lang), tag: t.ourCalc, v: ua.tw, segs: segsOf(ua).filter(x => x.k !== 'net'), hl: true, pickable: false });
    return rs.filter(r => r.v != null).sort((a, b) => b.v - a.v).map(r => ({ ...r, text: pc(r.v) }));
  }, [hh, lang]);
  const tws = rows.map(r => r.tw), lo = Math.min(...tws), hi = Math.max(...tws);
  const colorOf = id => { if (id === 'UKR') return seq((ua.tw - lo) / (hi - lo), BRAND.cobalt); const r = Q1R[id]; return r && id !== 'OECD_REP' ? seq((r.tw - lo) / (hi - lo), BRAND.cobalt) : null; };
  const tipRows = id => (id === 'UKR'
    ? [{ label: t.wedge, value: pc(ua.tw) }, { label: t.netShare, value: pc(ua.net) }, { label: '', value: t.ourCalc }]
    : [{ label: t.wedge, value: pc(Q1R[id].tw) }, { label: t.takeHome, value: fmt.usd(Q1R[id].niat) }, { label: t.since2000, value: fmt.signed(Q1R[id].tw - Q1R[id].t00, 1) + ' ' + T.pp }]);
  const vd = D.q1.vdec;
  const fam = rows.map(r => ({ id: r.id, label: cName(r.id, lang), v: r.tw - r.fam, c: BRAND.emerald })).sort((a, b) => b.v - a.v).map(r => ({ ...r, text: fmt.num(r.v, 1) + ' ' + T.pp }));
  const take = rows.map(r => ({ id: r.id, label: cName(r.id, lang), v: r.niat, c: BRAND.teal })).sort((a, b) => b.v - a.v).map(r => ({ ...r, text: fmt.usd(r.v) }));
  const chg = rows.map(r => ({ id: r.id, label: cName(r.id, lang), m1: r.t00, m2: r.tw, d: r.tw - r.t00, c2: r.tw > r.t00 ? BRAND.coral : BRAND.cyan })).sort((a, b) => b.d - a.d).map(r => ({ ...r, text: fmt.signed(r.d, 1) + ' ' + T.pp }));
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <div className="grid sm-two">
        <Panel title={t.stackTitle} sub={t.stackSub} aside={<Select value={sel} onChange={v => { setSel(v); track('pick', { c: v, p: 'q1' }); }} label={T.country} options={oecdOptions(lang)} />}>
          <Stack100 fmt={v => fmt.num(v, 1)} legend={legend} rows={[
            { id: sel, label: cName(sel, lang), segs: segsOf(s), hl: true },
            { id: 'OECD', label: t.oecdAvg, segs: segsOf(o) },
            { id: 'UKR', label: cName('UKR', lang), tag: t.ourCalc, segs: segsOf(ua) },
          ]} />
          <div className="oe-kv">
            <span><em>{t.takeHome}</em><b>{fmt.usd(s.niat)}</b><small>{t.takeHomeSub}</small></span>
            <span><em>{t.marginal}</em><b>{pc(s.mr)}</b><small>{t.marginalSub}</small></span>
            <span><em>{t.prog}</em><b>{pc(s.lo)} → {pc(s.hi)}</b><small>{t.progSub}</small></span>
          </div>
          <p className="oe-note">{t.uaNote(fmt, ua)}</p>
        </Panel>
        <Panel title={t.mapTitle} sub={t.mapSub}>
          <WorldMap colorOf={colorOf} sel={sel} onPick={id => { if (id !== 'UKR') { setSel(id); track('map_pick', { c: id }); } }} tipRows={tipRows} lang={lang} T={T} label={t.mapTitle} focus="europe" />
          <MapScale grad={[seq(0, BRAND.cobalt), seq(0.5, BRAND.cobalt), seq(1, BRAND.cobalt)]} lo={pc(lo)} mid={pc((lo + hi) / 2)} hi={pc(hi)} T={T} />
        </Panel>
      </div>

      <Panel title={t.rankTitle} sub={t.rankSub} aside={<Segmented value={hh} onChange={v => { setHh(v); track('hh', { v }); }} label={t.household} options={t.hhOpts.map(([value, label]) => ({ value, label }))} />}>
        <Bars rows={rank} fmt={pc} picked={sel} onPick={setSel} legend={hh === 'single' ? legend.slice(1) : null} label={t.rankTitle} max={hh === 'single' ? 56 : undefined} />
        <p className="oe-note">{t.rankNote[hh]}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.vdTitle} sub={t.vdSub}>
          <Stack100 fmt={v => fmt.num(v, 0) + '%'} rows={[{ id: 'vd', label: t.vdRow, segs: [
            { k: 'er', v: vd.er, c: BRAND.cobalt, label: t.seg.er }, { k: 'ee', v: vd.ee, c: BRAND.cyan, label: t.seg.ee }, { k: 'it', v: vd.it, c: BRAND.amber, label: t.seg.it }] }]}
          legend={[{ label: t.seg.er, c: BRAND.cobalt }, { label: t.seg.ee, c: BRAND.cyan }, { label: t.seg.it, c: BRAND.amber }]} />
          <div className="oe-callout"><strong>{t.vdHead(fmt, vd)}</strong><p>{t.vdText}</p></div>
        </Panel>
        <Panel title={t.histTitle(cName(sel, lang))} sub={t.histSub}>
          <Lines xs={YEARS} height={250} yFmt={pc} label={t.histTitle(cName(sel, lang))} picked={sel} series={[
            { id: 'OECD', label: t.oecdAvg, color: BRAND.silver, v: D.q1.oecd.hist, dash: '5 4', pickable: false },
            { id: sel, label: cName(sel, lang), color: BRAND.ruby, v: s.hist, w: 3 },
          ]} />
          <p className="oe-note">{t.histNote(fmt, D.q1)}</p>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={t.takeTitle} sub={t.takeSub}>
          <Bars rows={take} fmt={fmt.usd} picked={sel} onPick={setSel} label={t.takeTitle} />
        </Panel>
        <div className="oe-side">
          <Panel title={t.famTitle} sub={t.famSub}>
            <Bars rows={fam.slice(0, 12)} fmt={v => fmt.num(v, 1)} picked={sel} onPick={setSel} label={t.famTitle} />
            <p className="oe-note">{t.famNote(fmt, D.q1, cName(D.q1.famGapMax.id, lang), median(fam.map(f => f.v)))}</p>
          </Panel>
          <Panel title={t.chgTitle} sub={t.chgSub}>
            <Bars rows={[...chg.slice(0, 6), ...chg.slice(-6)]} fmt={pc} min={0} max={60} picked={sel} onPick={setSel} label={t.chgTitle}
              legend={[{ label: '2000', c: BRAND.silver, kind: 'dot' }, { label: t.y2025up, c: BRAND.coral, kind: 'dot' }, { label: t.y2025down, c: BRAND.cyan, kind: 'dot' }]} />
            <p className="oe-note">{t.chgNote(D.q1.nUp, D.q1.nDown)}</p>
          </Panel>
        </div>
      </div>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
