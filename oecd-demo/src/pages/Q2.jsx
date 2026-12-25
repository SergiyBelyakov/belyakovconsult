// Q2. Де зарплата купує найбільше і що буде далі: перегони зарплат, прогноз до 2030 року з бектестом, шок 2022 року.
import { useMemo, useState } from 'react';
import { Panel, Select, Segmented } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, YEARS, OECD, MODEL_C, cName, oecdOptions } from '../common.jsx';
import { Bars, Lines } from '../charts.jsx';
import { Answer, Race } from '../charts2.jsx';
import { answers } from '../answers.js';

const FY = [2026, 2027, 2028, 2029, 2030];
export default function Q2({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const t = T.q2, A = answers(T, fmt, lang).q2, Q = D.q2;
  const [cmp, setCmp] = useState(sel === 'DEU' ? 'POL' : 'DEU');
  const [show, setShow] = useState('chosen');
  const xs = [...YEARS, ...FY];
  const pad = (hist, fc) => [...hist, ...(fc || FY.map(() => null))];
  const fcOf = (id, k = 'mid') => [...YEARS.map((y, i) => (i === YEARS.length - 1 ? Q.wage[id][i] : null)), ...Q.fc[id][k]];
  const usdk = v => fmt.usd(v);
  const series = [
    { id: 'OECDh', label: t.oecdAvg, color: BRAND.silver, v: pad(Q.wage.OECD), dash: '5 4', pickable: false, noEnd: true },
    { id: 'OECD', label: t.oecdAvg, color: BRAND.silver, v: fcOf('OECD'), dash: '2 4', pickable: false },
    { id: cmp + 'h', label: cName(cmp, lang), color: BRAND.cyan, v: pad(Q.wage[cmp]), noEnd: true, pickable: false },
    { id: cmp, label: cName(cmp, lang), color: BRAND.cyan, v: fcOf(cmp), dash: '4 4', band: { lo: fcOf(cmp, 'lo80'), hi: fcOf(cmp, 'hi80') }, pickable: false },
    { id: sel + 'h', label: cName(sel, lang), color: BRAND.ruby, v: pad(Q.wage[sel]), w: 3, noEnd: true, pickable: false },
    { id: sel, label: cName(sel, lang), color: BRAND.ruby, v: fcOf(sel, show === 'chosen' ? 'mid' : show), dash: '5 4', w: 3, pickable: false,
      band: show === 'chosen' ? { lo: fcOf(sel, 'lo80'), hi: fcOf(sel, 'hi80') } : null, band2: show === 'chosen' ? { lo: fcOf(sel, 'lo95'), hi: fcOf(sel, 'hi95') } : null },
  ];
  const cross = Q.cross.filter(c => c.a === sel || c.b === sel);
  const raceData = useMemo(() => Object.fromEntries(OECD.map(id => [id, Q.wage[id]])), []);
  const growth = OECD.map(id => ({ id, label: cName(id, lang), m1: Q.wage[id][0], m2: Q.wage[id][25], d: Q.growth[id] })).filter(r => r.d != null).sort((a, b) => b.d - a.d)
    .map(r => ({ ...r, text: fmt.signed(r.d, 0) + '%', c2: r.d >= 0 ? BRAND.cyan : BRAND.coral }));
  const g22 = OECD.map(id => ({ id, label: cName(id, lang), v: Q.g22[id], c: Q.g22[id] < 0 ? BRAND.coral : BRAND.cyan, tag: Q.below21.includes(id) ? t.stillBelow : null })).sort((a, b) => a.v - b.v)
    .map(r => ({ ...r, text: fmt.signed(r.v, 1) + '%' }));
  const models = ['drift', 'drift10', 'holt', 'arima', 'ens'];
  const best = models.reduce((a, m) => (Q.maseAll[m] < Q.maseAll[a] ? m : a), models[0]);
  const s25 = Q.wage[sel][25], s30 = Q.fc[sel].mid[4];
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <Panel title={t.raceTitle} sub={t.raceSub}>
        <Race years={YEARS} data={raceData} n={12} fmt={usdk} labelOf={id => cName(id, lang)} colorOf={() => BRAND.cobalt} picked={sel} onPick={setSel} T={T} label={t.raceTitle} 
          onPlay={() => track('race_play', { p: 'q2' })} speed={1.5} unit={t.raceUnit} />
      </Panel>

      <Panel title={t.fcTitle(cName(sel, lang))} sub={t.fcSub} aside={<div className="oe-ctl">
        <Select value={sel} onChange={v => { setSel(v); track('pick', { c: v, p: 'q2' }); }} label={T.country} options={oecdOptions(lang)} />
        <Select value={cmp} onChange={setCmp} label={t.compare} options={oecdOptions(lang)} />
      </div>}>
        <div className="oe-ctlbar">
          <Segmented value={show} onChange={v => { setShow(v); track('fc_model', { v }); }} label={t.model} options={[['chosen', t.mChosen], ['drift', t.m.drift], ['holt', t.m.holt], ['arima', t.m.arima]].map(([value, label]) => ({ value, label }))} />
          <span className="oe-ctl-note">{t.fcNow(fmt, s25, s30, Q.fc[sel].lo80[4], Q.fc[sel].hi80[4])}</span>
        </div>
        <Lines xs={xs} series={series} height={340} yFmt={usdk} future={YEARS.length} futureLabel={T.forecast} label={t.fcTitle(cName(sel, lang))} />
        {cross.length > 0 && <div className="oe-chips2">{cross.map(c => <span key={c.a + c.b} className={c.a === sel ? 'up' : 'down'}>{c.a === sel ? t.overtakes(cName(c.b, lang), c.year) : t.overtakenBy(cName(c.a, lang), c.year)}</span>)}</div>}
        <p className="oe-note">{t.fcNote(fmt, Q)}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.btTitle} sub={t.btSub(Q.btN)}>
          <div className="scroll">
            <table className="data-table oe-bt">
              <thead><tr><th>{t.model}</th>{[1, 2, 3, 4, 5].map(h => <th key={h}>h{h}</th>)}<th>{t.all}</th></tr></thead>
              <tbody>{models.map(m => (
                <tr key={m} className={'plain-row' + (m === Q.chosen ? ' oe-best' : '')}>
                  <td><i className="oe-sw" style={{ background: MODEL_C[m] }} />{t.m[m]}</td>
                  {Q.mase[m].map((v, h) => <td key={h}>{fmt.num(v, 2)}</td>)}
                  <td><b>{fmt.num(Q.maseAll[m], 3)}</b></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="oe-callout"><strong>{t.btHead(t.m[best])}</strong><p>{t.btText} {t.bestCnt(['drift', 'drift10', 'holt', 'arima'].map(m => [t.m[m], Q.bestCnt[m]]))}</p></div>
        </Panel>
        <Panel title={t.g22Title} sub={t.g22Sub}>
          <Bars rows={g22} fmt={v => fmt.signed(v, 1) + '%'} picked={sel} onPick={setSel} label={t.g22Title} />
          <p className="oe-note">{t.g22Note(Q.nFall22, Q.below21.length, Q.nC)}</p>
        </Panel>
      </div>

      <Panel title={t.grTitle} sub={t.grSub}>
        <Bars rows={growth} fmt={usdk} min={0} picked={sel} onPick={setSel} label={t.grTitle}
          legend={[{ label: '2000', c: BRAND.silver, kind: 'dot' }, { label: '2025', c: BRAND.cyan, kind: 'dot' }]} />
      </Panel>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
