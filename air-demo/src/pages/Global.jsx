// Одна модель на регіон: розсіювання NO₂ проти кожної ознаки, кореляції, VIF, ефекти OLS з інтервалами, карта залишків і I Морана.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Scatter, Bars, Forest } from '../../../oecd-demo/src/charts.jsx';
import { D, VARS, BRAND, DIV, DIV_STOPS, mix, cName, no2Color } from '../common.jsx';
import { RegionMap, Scale } from '../map.jsx';
import { cellRows } from './Overview.jsx';

export const xVal = (cells, v, i) => (v === 'roads' ? cells.roads[i] : v === 'ind' ? cells.ind[i] : Math.log10(1 + cells.popd[i]));
export const xFmt = (v, fmt) => (v === 'roads' ? x => fmt.num(x, 2) : v === 'ind' ? x => fmt.num(x, 1) + '%' : x => fmt.num(10 ** x - 1, 10 ** x - 1 < 10 ? 1 : 0));

export default function Global({ ctx }) {
  const { T, fmt, lang, cells, track } = ctx;
  const t = T.gl, O = D.ols;
  const [feat, setFeat] = useState('pop');
  const step = cells ? Math.ceil(cells.n / 1200) : 1;
  const pts = useMemo(() => {
    if (!cells) return [];
    const out = [];
    for (let i = 0; i < cells.n; i += step) out.push({ id: 'c' + i, i, x: xVal(cells, feat, i), y: cells.no2[i], r: 2.6, c: no2Color(cells.no2[i]), lab: cName(D.meta.countries[cells.ctry[i]], lang) });
    return out;
  }, [cells, feat, lang]);
  const xf = xFmt(feat, fmt);
  const keys = ['no2', ...VARS];
  const ci = (b, se) => [b - 1.96 * se, b + 1.96 * se];
  const fRows = VARS.map((v, k) => { const [lo, hi] = ci(O.eff[k], O.effSe[k]); return { label: t.effRows[v], sub: T.unitE[v], b: O.eff[k], lo, hi, p: O.p[k + 1] }; });
  const resStyle = useMemo(() => (cells ? i => [DIV(cells.olsRes[i] / 15), 1] : null), [cells]);
  return (
    <>
      <div className="oe-callout big"><strong>{t.leadTitle(fmt)}</strong><p>{t.leadText(fmt)}</p></div>
      <Panel title={t.scTitle} sub={t.scSub(step, D.single[feat].R2, fmt)}
        aside={<Segmented value={feat} onChange={v => { setFeat(v); track('feature', { v }); }} label={t.scVar} options={VARS.map(v => ({ value: v, label: T.v[v] }))} />}>
        <Scatter pts={pts} height={380} xFmt={xf} yFmt={v => fmt.num(v, 0)} xTitle={T.vLong[feat]} yTitle={T.v.no2 + ', ' + T.unit} label={t.scTitle}
          tipRows={p => [{ label: T.v.no2, value: fmt.num(p.y, 1) + ' ' + T.unit, color: p.c }, { label: T.v[feat], value: xf(p.x) }]} />
        {feat === 'pop' && <p className="oe-note">{t.logNote}</p>}
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.corrTitle} sub={t.corrSub}>
          <div className="aq-corr" style={{ '--n': keys.length }} role="table" aria-label={t.corrTitle}>
            <div role="row"><span className="h l" />{keys.map(k => <span key={k} className="h">{T.v[k]}</span>)}</div>
            {keys.map(a => (
              <div key={a} role="row">
                <span className="l">{T.v[a]}</span>
                {keys.map(b => { const r = D.desc.corr[a][b]; return <span key={b} style={{ background: a === b ? 'rgba(255,255,255,.06)' : r < 0 ? mix('#141B27', '#1B8FA6', Math.abs(r)) : mix('#141B27', '#C2413A', Math.abs(r)) }}>{fmt.num(r, 2)}</span>; })}
              </div>
            ))}
          </div>
          <p className="oe-note">{t.corrNote(fmt)}</p>
        </Panel>
        <Panel title={t.vifTitle} sub={t.vifSub}>
          <Bars rows={VARS.map((v, k) => ({ id: v, label: T.v[v], v: D.desc.vif[k], c: D.desc.vif[k] > 10 ? BRAND.ruby : BRAND.cobalt, text: fmt.num(D.desc.vif[k], 2) }))}
            refs={[{ v: 5, label: 'VIF = 5' }]} max={Math.max(6, ...D.desc.vif) * 1.05} fmt={v => fmt.num(v, 2)} label={t.vifTitle} valueW={52} />
          <p className="oe-note">{t.vifNote(fmt)}</p>
        </Panel>
      </div>
      <Panel title={t.effTitle} sub={t.effSub}>
        <Forest rows={fRows} fmt={v => fmt.signed(v, 2) + ' ' + T.unitShort} label={t.effTitle} T={T} />
        <p className="oe-note">{t.effNote(fmt)}</p>
      </Panel>
      <Panel title={t.resTitle} sub={t.resSub}>
        <div className="oe-kv" style={{ marginTop: 0, marginBottom: 12 }}>
          <span><em>{t.kR2}</em><b>{fmt.num(O.R2, 3)}</b></span>
          <span><em>{t.kAicc}</em><b>{fmt.int(O.aicc)}</b></span>
          <span><em>{t.kMoran}</em><b>{fmt.num(O.moran, 2)}</b><small>{t.kMoranSub(fmt.num(O.moranP, 3))}</small></span>
          <span><em>{t.kMae}</em><b>{fmt.num(O.mae, 1)}</b><small>{t.kMaeSub}</small></span>
        </div>
        <RegionMap cells={cells} style={resStyle} label={t.resTitle} T={T} lang={lang}
          tip={i => [{ label: T.v.res, value: fmt.signed(cells.olsRes[i], 1) + ' ' + T.unitShort, color: DIV(cells.olsRes[i] / 15) }, ...cellRows(cells, i, T, fmt).slice(0, 2)]} />
        <div className="aq-mapfoot">
          <Scale stops={DIV_STOPS} lo={'−15'} mid="0" hi={'+15 ' + T.unitShort} title={T.v.res} />
        </div>
        <p className="oe-note">{t.resNote(fmt)}</p>
      </Panel>
    </>
  );
}
