// Одна модель на місто: розсіювання температури проти кожної ознаки, кореляції, VIF, ефекти OLS з інтервалами, карта залишків і I Морана.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Scatter, Bars, Forest } from '../../../oecd-demo/src/charts.jsx';
import { D, VARS, BRAND, HEAT, DIV, DIV_STOPS, ramp, distName, mix } from '../common.jsx';
import { CityMap, Scale, WaterKey } from '../map.jsx';
import { cellRows } from './Overview.jsx';

const LR = D.meta.img.lstRange;
// двобічне p-значення за нормальним наближенням (для сумарних ефектів)
const erfc = x => { const z = Math.abs(x), t = 1 / (1 + 0.5 * z); const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? r : 2 - r; };
const pNorm = z => erfc(Math.abs(z) / Math.SQRT2);

export default function Global({ ctx }) {
  const { T, fmt, lang, cells, assetBase, track } = ctx;
  const t = T.gl, O = D.ols;
  const [feat, setFeat] = useState('ndvi');
  const step = cells ? Math.ceil(cells.n / 900) : 1;
  const pts = useMemo(() => {
    if (!cells) return [];
    const out = [];
    for (let i = 0; i < cells.n; i += step) {
      out.push({ id: 'c' + i, i, x: feat === 'built' ? cells.built[i] * 100 : cells[feat][i], y: cells.lst[i], r: 3, c: ramp(HEAT, (cells.lst[i] - LR[0]) / (LR[1] - LR[0])), lab: cells.dist[i] >= 0 ? distName(cells.dist[i], lang) : T.cell });
    }
    return out;
  }, [cells, feat, lang]);
  const xf = feat === 'built' ? v => fmt.pct(v, 0) : v => fmt.num(v, 2);
  const keys = ['lst', ...VARS, 'tree'];
  const ci = (b, se) => [b - 1.96 * se, b + 1.96 * se];
  const fRows = [
    ...VARS.map((v, k) => { const [lo, hi] = ci(O.eff[k], O.effSe[k]); return { label: t.effRows[v], b: O.eff[k], lo, hi, p: O.p[k + 1] }; }),
    ...['green', 'seal'].map(k => { const c = O.combo[k], [lo, hi] = ci(c.eff, c.se); return { label: t.effRows[k], sub: t.effSubs[k], b: c.eff, lo, hi, p: pNorm(c.eff / c.se), c: BRAND.ruby }; }),
  ];
  const resStyle = useMemo(() => (cells ? i => [DIV(cells.olsRes[i] / 2), 1] : null), [cells]);
  return (
    <>
      <div className="oe-callout big"><strong>{t.leadTitle(fmt)}</strong><p>{t.leadText(fmt)}</p></div>
      <Panel title={t.scTitle} sub={t.scSub(step, D.single[feat].R2, fmt)}
        aside={<Segmented value={feat} onChange={v => { setFeat(v); track('feature', { v }); }} label={t.scVar} options={VARS.map(v => ({ value: v, label: T.v[v] }))} />}>
        <Scatter pts={pts} height={380} xFmt={xf} yFmt={v => fmt.num(v, 1)} xTitle={T.vLong[feat]} yTitle={T.v.lst + ', °C'} label={t.scTitle}
          tipRows={p => [{ label: T.v.lst, value: fmt.num(p.y, 1) + ' °C', color: p.c }, { label: T.v[feat], value: xf(p.x) }]} />
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.corrTitle} sub={t.corrSub}>
          <div className="gw-corr" style={{ '--n': keys.length }} role="table" aria-label={t.corrTitle}>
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
          <Bars rows={VARS.map((v, k) => ({ id: v, label: T.v[v], v: D.desc.vif[k], c: D.desc.vif[k] > 10 ? BRAND.ruby : BRAND.cobalt, text: fmt.num(D.desc.vif[k], 1) }))}
            refs={[{ v: 10, label: 'VIF = 10' }]} fmt={v => fmt.num(v, 1)} label={t.vifTitle} valueW={52} />
          <p className="oe-note">{t.vifNote}</p>
        </Panel>
      </div>
      <Panel title={t.effTitle} sub={t.effSub}>
        <Forest rows={fRows} fmt={v => fmt.signed(v, 2) + ' °C'} label={t.effTitle} T={T} />
      </Panel>
      <Panel title={t.resTitle} sub={t.resSub}>
        <div className="oe-kv" style={{ marginTop: 0, marginBottom: 12 }}>
          <span><em>{t.kR2}</em><b>{fmt.num(O.R2, 3)}</b></span>
          <span><em>{t.kAicc}</em><b>{fmt.int(O.aicc)}</b></span>
          <span><em>{t.kMoran}</em><b>{fmt.num(O.moran, 2)}</b><small>{t.kMoranSub(fmt.num(O.moranP, 3))}</small></span>
          <span><em>{t.kMae}</em><b>{fmt.num(O.mae, 2)}</b><small>{t.kMaeSub}</small></span>
        </div>
        <CityMap cells={cells} style={resStyle} base={assetBase} label={t.resTitle} T={T} lang={lang}
          tip={i => [{ label: T.v.res, value: fmt.signed(cells.olsRes[i], 2) + ' °C', color: DIV(cells.olsRes[i] / 2) }, ...cellRows(cells, i, T, fmt).slice(0, 2)]} />
        <div className="gw-mapfoot">
          <Scale stops={DIV_STOPS} lo={'−2 °C'} mid="0" hi={'+2 °C'} title={T.v.res} />
          <WaterKey T={T} />
        </div>
        <p className="oe-note">{t.resNote(fmt)}</p>
      </Panel>
    </>
  );
}
