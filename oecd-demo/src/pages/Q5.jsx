// Q5. Наскільки менше заробляють жінки: розрив у медіанних зарплатах, дні «без оплати», тренди Тейла-Сена, конвергенція, скляна стеля.
import { Panel, Select } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, YEARS, Q5R, cName } from '../common.jsx';
import { Bars, Lines, Scatter } from '../charts.jsx';
import { Answer, Calendar } from '../charts2.jsx';
import { answers } from '../answers.js';

export default function Q5({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const t = T.q5, A = answers(T, fmt, lang).q5, Q = D.q5;
  const rows = Q.rows.filter(r => r.id !== 'OECD');
  const cur = Q5R[sel] ? sel : 'KOR';
  const r = Q5R[cur], o = Q5R.OECD;
  const opts = rows.map(x => ({ value: x.id, label: cName(x.id, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang));
  const rank = [...rows.map(x => ({ id: x.id, label: cName(x.id, lang), v: x.gap, tag: String(x.y), c: x.gap < 0 ? BRAND.cyan : BRAND.violet })),
    { id: 'OECD', label: t.oecdAvg, v: o.gap, tag: String(o.y), hl: true, pickable: false, c: BRAND.silver }].sort((a, b) => b.v - a.v).map(x => ({ ...x, text: fmt.num(x.v, 1) + '%' }));
  const conv = rows.filter(x => x.slope != null).map(x => ({ id: x.id, x: x.g0, y: x.slope, lab: cName(x.id, lang), c: x.slope < 0 ? BRAND.cyan : BRAND.coral }));
  const ceil = rows.filter(x => x.d1 != null && x.d9 != null).map(x => ({ id: x.id, label: cName(x.id, lang), m1: x.d1, m2: x.d9, d: x.d9 - x.d1, c1: BRAND.amber, c2: BRAND.violet }))
    .sort((a, b) => b.d - a.d).map(x => ({ ...x, text: fmt.signed(x.d, 1) + ' ' + T.pp }));
  const ser = [{ id: 'OECD', label: t.oecdAvg, color: BRAND.silver, v: Q.gm.OECD, dash: '5 4', pickable: false, connect: true }];
  if (cur !== 'KOR') ser.push({ id: 'KOR', label: cName('KOR', lang), color: BRAND.violet, v: Q.gm.KOR, connect: true });
  if (Q.gm[cur]) ser.push({ id: cur, label: cName(cur, lang), color: BRAND.ruby, v: Q.gm[cur], w: 3, dots: 2.5, connect: true });
  return (
    <>
      <Answer q={t.q} big={A.big} unit={A.unit} text={A.text} chips={t.chips} />

      <div className="grid sm-two">
        <Panel title={t.rankTitle} sub={t.rankSub}>
          <Bars rows={rank} fmt={v => fmt.num(v, 1) + '%'} picked={cur} onPick={id => { setSel(id); track('pick', { c: id, p: 'q5' }); }} label={t.rankTitle} />
          <p className="oe-note">{t.rankNote}</p>
        </Panel>
        <div className="oe-side">
          <Panel title={t.calTitle(cName(cur, lang))} sub={t.calSub} aside={<Select value={cur} onChange={v => { setSel(v); track('pick', { c: v, p: 'q5' }); }} label={T.country} options={opts} />}>
            <Calendar days={r.days} T={T} lang={lang} />
            <div className="oe-kv">
              <span><em>{t.gap}</em><b>{fmt.num(r.gap, 1)}%</b><small>{r.y}</small></span>
              {r.slope != null && <span><em>{t.trend}</em><b className={r.slope < 0 ? 'pos' : 'neg'}>{fmt.signed(r.slope, 2)} {T.pp}</b><small>{t.trendSub(r.y0)}</small></span>}
              {r.d1 != null && <span><em>{t.d1d9}</em><b>{fmt.num(r.d1, 1)}% · {fmt.num(r.d9, 1)}%</b><small>{t.d1d9Sub}</small></span>}
            </div>
          </Panel>
          <Panel title={t.trTitle} sub={t.trSub}>
            <Lines xs={YEARS} height={230} yFmt={v => fmt.num(v, 0) + '%'} label={t.trTitle} series={ser} />
            <p className="oe-note">{t.trNote(Q.nShrink, Q.nTrend, fmt, o)}</p>
          </Panel>
        </div>
      </div>

      <div className="grid sm-two">
        <Panel title={t.cvTitle} sub={t.cvSub}>
          <Scatter pts={conv} xFmt={v => fmt.num(v, 0) + '%'} yFmt={v => fmt.signed(v, 2) + ' ' + T.pp} xTitle={t.cvX} yTitle={t.cvY} picked={cur} onPick={setSel} height={320} label={t.cvTitle}
            labelIds={['KOR', 'JPN', 'EST', 'CHE', 'NOR', 'GBR']} />
          <div className="oe-callout"><strong>{t.cvHead(fmt, Q.conv)}</strong><p>{t.cvText}</p></div>
        </Panel>
        <Panel title={t.ceilTitle} sub={t.ceilSub}>
          <Bars rows={ceil} fmt={v => fmt.num(v, 1) + '%'} min={Math.min(0, ...ceil.map(c => Math.min(c.m1, c.m2)))} picked={cur} onPick={setSel} label={t.ceilTitle}
            legend={[{ label: t.d1, c: BRAND.amber, kind: 'dot' }, { label: t.d9, c: BRAND.violet, kind: 'dot' }]} />
          <p className="oe-note">{t.ceilNote(Q.nCeil, Q.nFloor)}</p>
        </Panel>
      </div>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
