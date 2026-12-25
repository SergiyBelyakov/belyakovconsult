// Q4. Де житло найменше по кишені: ціни проти доходів, доступність до власної історії, кластери траєкторій, падіння від піку.
import { Panel, Select } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, YEARS, CL_C, Q4R, cName } from '../common.jsx';
import { Bars, Lines } from '../charts.jsx';
import { Answer, Mini } from '../charts2.jsx';
import { answers } from '../answers.js';

export default function Q4({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const t = T.q4, A = answers(T, fmt, lang).q4, Q = D.q4;
  const has = id => Q.rhp[id] != null;
  const cur = has(sel) ? sel : A.id;
  const r = Q4R[cur];
  const opts = Q.rows.filter(x => has(x.id)).map(x => ({ value: x.id, label: cName(x.id, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang));
  const pg = Q.rows.filter(x => x.g15 != null && x.inc15 != null).map(x => ({ id: x.id, label: cName(x.id, lang), m1: x.inc15, m2: x.g15, d: x.g15 - x.inc15, c1: BRAND.emerald, c2: BRAND.coral }))
    .sort((a, b) => b.d - a.d).map(x => ({ ...x, text: fmt.signed(x.d, 0) + ' ' + T.pp }));
  const aff = Q.rows.filter(x => x.ptia != null).map(x => ({ id: x.id, label: cName(x.id, lang), v: x.ptia, c: x.ptia > 100 ? BRAND.coral : BRAND.cyan })).sort((a, b) => b.v - a.v).map(x => ({ ...x, text: fmt.num(x.v, 0) }));
  const k = Q.clus.k, cy = YEARS.slice(YEARS.indexOf(Q.clus.y0));
  const below07 = Q.rows.filter(x => x.r07 != null && x.r07 < 0).sort((a, b) => a.r07 - b.r07);
  const yI = YEARS.indexOf(Q.clus.y0);
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <div className="grid sm-two">
        <Panel title={t.pgTitle} sub={t.pgSub}>
          <Bars rows={pg} fmt={v => fmt.signed(v, 0) + '%'} min={0} picked={cur} onPick={id => { if (has(id)) setSel(id); }} label={t.pgTitle}
            legend={[{ label: t.incomes, c: BRAND.emerald, kind: 'dot' }, { label: t.prices, c: BRAND.coral, kind: 'dot' }]} />
          <p className="oe-note">{t.pgNote}</p>
        </Panel>
        <Panel title={t.affTitle} sub={t.affSub}>
          <Bars rows={aff} fmt={v => fmt.num(v, 0)} refs={[{ v: 100, label: t.ltAvg }]} min={0} picked={cur} onPick={id => { if (has(id)) setSel(id); }} label={t.affTitle} />
          <p className="oe-note">{t.affNote(fmt, Q.oecdPtia)}</p>
        </Panel>
      </div>

      <Panel title={t.clTitle} sub={t.clSub(k, fmt.num(Q.clus.sil[String(k)], 2))}>
        <div className="oe-clgrid">
          {Q.clus.cent.map((c, i) => {
            const mem = Object.keys(Q.clus.lab).filter(id => Q.clus.lab[id] === i);
            return (
              <div key={i} className="oe-clcard" style={{ '--c': CL_C[i] }}>
                <b>{t.clNames[i]}</b>
                <Mini series={mem.map(id => Q.pti[id].slice(yI))} center={c} color={CL_C[i]} label={t.clNames[i]} />
                <div className="oe-clax"><span>{cy[0]}</span><span>2015 = 100</span><span>{cy[cy.length - 1]}</span></div>
                <p>{t.clText[i](fmt, c)}</p>
                <div className="oe-clmem">{mem.map(id => <button type="button" key={id} className={id === cur ? 'on' : ''} onClick={() => { setSel(id); track('pick', { c: id, p: 'q4' }); }}>{cName(id, lang)}</button>)}</div>
              </div>
            );
          })}
        </div>
        <p className="oe-note">{t.clNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.rhpTitle(cName(cur, lang))} sub={t.rhpSub} aside={<Select value={cur} onChange={v => { setSel(v); track('pick', { c: v, p: 'q4' }); }} label={T.country} options={opts} />}>
          <Lines xs={YEARS} height={260} yFmt={v => fmt.num(v, 0)} label={t.rhpTitle(cName(cur, lang))} marks={[{ x: 2007, label: '2007' }]} series={[
            { id: 'rhp', label: t.realPrice, color: BRAND.ruby, v: Q.rhp[cur], w: 3 },
            ...(Q.pti[cur] ? [{ id: 'pti', label: t.ptiShort, color: BRAND.amber, v: Q.pti[cur], dash: '5 4' }] : []),
          ]} />
          <div className="oe-kv">
            <span><em>{t.peak}</em><b>{r.rhpPeak}</b><small>{t.peakSub}</small></span>
            <span><em>{t.dd}</em><b className={r.dd < 0 ? 'neg' : ''}>{fmt.signed(r.dd, 1)}%</b><small>{t.ddSub(r.last)}</small></span>
            {r.r07 != null && <span><em>{t.vs07}</em><b className={r.r07 < 0 ? 'neg' : 'pos'}>{fmt.signed(r.r07, 0)}%</b><small>{t.vs07Sub}</small></span>}
          </div>
        </Panel>
        <Panel title={t.b07Title} sub={t.b07Sub}>
          <Bars rows={below07.map(x => ({ id: x.id, label: cName(x.id, lang), v: x.r07, c: BRAND.coral, text: fmt.signed(x.r07, 1) + '%' }))} fmt={v => fmt.signed(v, 1) + '%'} picked={cur} onPick={setSel} label={t.b07Title} />
          <p className="oe-note">{t.b07Note}</p>
        </Panel>
      </div>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
