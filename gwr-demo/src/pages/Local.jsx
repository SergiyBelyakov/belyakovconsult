// Локальна модель GWR: карта локальних ефектів для обраної ширини вікна, значущість, локальне R² і число обумовленості,
// крива вибору ширини (AICc і частка околів з CN > 30), порівняння OLS і GWR, ефекти за районами.
import { useMemo, useRef, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { useWidth, niceTicks, Tip } from '../../../oecd-demo/src/charts.jsx';
import { D, VARS, MODELS, STABLE, OPT, modelOf, DIV, DIV_STOPS, FIT, CNR, NS, ramp, distName } from '../common.jsx';

// сумарні ефекти мають один знак майже всюди: послідовна шкала сили ефекту дає більше відтінків, ніж двобічна
const COOLR = ['#232B39', '#1E3A8A', '#1D4ED8', '#22D3EE', '#E8FBFF'];
const WARMR = ['#232B39', '#7A1F33', '#D90429', '#FF6B5C', '#FFE1D6'];
import { CityMap, Scale, WaterKey } from '../map.jsx';

const LIM = { green: 3, seal: 2, ndvi: 3, ndbi: 3, built: 1 };
const CN_LIM = 30;

// крива: AICc (ліва вісь) і частка околів з CN > 30 (права вісь) за шириною вікна, логарифмічна вісь X
function BwCurve({ T, fmt, bw }) {
  const ref = useRef(null), W = useWidth(ref, 720), H = 280;
  const [tip, setTip] = useState(null);
  const t = T.lc;
  const A = D.gwr.curve.map(([b, a]) => ({ b, a })).concat(D.gwr.fine.map(f => ({ b: f.bw, a: f.aicc }))).sort((x, y) => x.b - y.b)
    .filter((p, j, arr) => j === 0 || p.b !== arr[j - 1].b);
  const C = D.gwr.fine.map(f => ({ b: f.bw, c: f.cn30 * 100 }));
  const narrow = W < 560;
  const M = { l: narrow ? 46 : 54, r: narrow ? 38 : 46, t: 18, b: 34 };
  const bx = [Math.min(A[0].b, C[0].b), Math.max(A[A.length - 1].b, C[C.length - 1].b)];
  const X = b => M.l + ((Math.log(b) - Math.log(bx[0])) / (Math.log(bx[1]) - Math.log(bx[0]))) * (W - M.l - M.r);
  const at = niceTicks(Math.min(...A.map(p => p.a)), Math.max(...A.map(p => p.a)), 5);
  const YA = v => M.t + (1 - (v - at[0]) / (at[at.length - 1] - at[0])) * (H - M.t - M.b);
  const YC = v => M.t + (1 - v / 60) * (H - M.t - M.b);
  const xt = [50, 100, 200, 500, 1000].filter(v => v >= bx[0] && v <= bx[1]);
  const path = (pts, y) => pts.map((p, j) => (j ? 'L' : 'M') + X(p.b).toFixed(1) + ' ' + y(p).toFixed(1)).join('');
  const move = e => {
    const r = ref.current.getBoundingClientRect(), mx = e.clientX - r.left;
    const f = D.gwr.fine.reduce((best, p) => (Math.abs(X(p.bw) - mx) < Math.abs(X(best.bw) - mx) ? p : best), D.gwr.fine[0]);
    setTip({ x: X(f.bw), y: YA(f.aicc), title: `${fmt.int(f.bw)} · R² ${fmt.num(f.R2, 3)}`, rows: [{ label: t.curveA, value: fmt.int(f.aicc), color: '#FF5C77' }, { label: t.curveC, value: fmt.pct(f.cn30 * 100, 1), color: '#22D3EE' }] });
  };
  return (
    <div className="gw-curve" ref={ref} style={{ height: H }} role="img" aria-label={t.curveTitle}>
      <svg width={W} height={H} onPointerMove={move} onPointerLeave={() => setTip(null)}>
        {at.map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={YA(v)} y2={YA(v)} className="oe-grid" /><text x={M.l - 8} y={YA(v) + 3.5} textAnchor="end" className="oe-tick">{fmt.int(v)}</text></g>)}
        {[0, 20, 40, 60].map(v => <text key={v} x={W - M.r + 8} y={YC(v) + 3.5} className="oe-tick">{v}%</text>)}
        {xt.map(v => <text key={v} x={X(v)} y={H - M.b + 16} textAnchor="middle" className="oe-tick">{fmt.int(v)}</text>)}
        <text x={W - M.r} y={H - 4} textAnchor="end" className="oe-axis-t">{t.bw}</text>
        <line x1={M.l} x2={W - M.r} y1={YC(10)} y2={YC(10)} className="lim" />
        <text x={W - M.r - 4} y={YC(10) - 5} textAnchor="end" className="oe-tick" style={{ fill: '#22D3EE' }}>10%</text>
        {[OPT, STABLE].map(m => (
          <g key={m.bw}>
            <line x1={X(m.bw)} x2={X(m.bw)} y1={M.t} y2={H - M.b} className="mk" />
            <text x={X(m.bw) + (m.opt ? 6 : -6)} y={M.t + 10} textAnchor={m.opt ? 'start' : 'end'} className="mk-t">{m.opt ? t.bwOpt : t.bwStable}</text>
          </g>
        ))}
        {bw && <circle cx={X(bw)} cy={YA(modelOf(bw).aicc)} r={5} fill="#fff" stroke="#D90429" strokeWidth={2} />}
        <path d={path(A, p => YA(p.a))} className="a" />
        <path d={path(C, p => YC(p.c))} className="c" />
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

export default function Local({ ctx }) {
  const { T, fmt, lang, cells, assetBase, track, sel, setSel } = ctx;
  const t = T.lc;
  const [bw, setBw] = useState(STABLE.bw);
  const [layer, setLayer] = useState('green');
  const m = modelOf(bw);
  const g = cells ? cells.gwr[String(bw)] : null;
  const k = VARS.indexOf(layer);
  const val = i => (layer === 'green' ? g.g[i] : layer === 'seal' ? g.k[i] : layer === 'lr2' ? g.lr2[i] : layer === 'cn' ? g.cn[i] : g.e[k][i]);
  const sig = i => (layer === 'green' ? g.gs[i] : layer === 'seal' ? g.ks[i] : k >= 0 ? g.s[k][i] : 1);
  const style = useMemo(() => {
    if (!g) return null;
    if (layer === 'lr2') return i => [ramp(FIT, (g.lr2[i] - 0.5) / 0.5), 1];
    if (layer === 'cn') return i => [ramp(CNR, g.cn[i] / 60), 1];
    if (layer === 'green') return i => { const v = g.g[i]; return [v <= 0 ? ramp(COOLR, -v / LIM.green) : DIV(v / LIM.green), g.gs[i] ? 1 : 0.32]; };
    if (layer === 'seal') return i => { const v = g.k[i]; return [v >= 0 ? ramp(WARMR, v / LIM.seal) : DIV(v / LIM.seal), g.ks[i] ? 1 : 0.32]; };
    return i => { const v = val(i); if (v == null) return [NS, 1]; return [DIV(v / LIM[layer]), sig(i) ? 1 : 0.32]; };
  }, [g, layer]);
  const scale = layer === 'lr2' ? { stops: FIT, lo: fmt.num(0.5, 1), hi: '1' } : layer === 'cn' ? { stops: CNR, lo: '0', mid: String(CN_LIM), hi: '60+' }
    : layer === 'green' ? { stops: COOLR.slice().reverse(), lo: fmt.signed(-LIM.green, 0) + ' °C', hi: '0' }
    : layer === 'seal' ? { stops: WARMR, lo: '0', hi: fmt.signed(LIM.seal, 0) + ' °C' }
    : { stops: DIV_STOPS, lo: fmt.signed(-LIM[layer], 0) + ' °C', mid: '0', hi: fmt.signed(LIM[layer], 0) + ' °C' };
  const unit = T.unitE[layer] || '';
  const tip = i => {
    const v = val(i);
    const rows = [{ label: t.layers[layer] + (unit ? ', ' + unit : ''), value: v == null ? '·' : layer === 'lr2' ? fmt.num(v, 3) : layer === 'cn' ? fmt.num(v, 1) : fmt.signed(v, 2) + ' °C', color: v == null ? NS : layer === 'lr2' || layer === 'cn' ? undefined : layer === 'green' && v <= 0 ? ramp(COOLR, -v / LIM.green) : layer === 'seal' && v >= 0 ? ramp(WARMR, v / LIM.seal) : DIV(v / LIM[layer]) }];
    if (layer !== 'green') rows.push({ label: T.v.green, value: fmt.signed(g.g[i], 2) + ' °C' });
    rows.push({ label: T.v.lst, value: fmt.num(cells.lst[i], 1) + ' °C' });
    if (layer !== 'lr2') rows.push({ label: T.v.lr2, value: fmt.num(g.lr2[i], 3) });
    return rows;
  };
  const sigShare = layer === 'green' ? m.combo.green.sig : layer === 'seal' ? m.combo.seal.sig : k >= 0 ? m.vars[k].sig : null;
  const degen = k >= 0 ? m.vars[k].degen : 0;
  const tag = mm => [mm.opt ? t.bwOpt : '', mm.stable ? t.bwStable : ''].filter(Boolean).join(', ');
  const dist = D.districts.map((d, i) => ({ ...d, i })).sort((a, b) => a.green - b.green);
  return (
    <>
      <div className="oe-callout big"><strong>{t.leadTitle(fmt)}</strong><p>{t.leadText(fmt)}</p></div>
      <Panel title={t.layers[layer]} sub={t.mapSub[layer]}>
        <div className="gw-bwbar">
          <Select value={String(bw)} onChange={v => { setBw(+v); track('bw', { v }); }} label={t.bw}
            options={MODELS.map(mm => ({ value: String(mm.bw), label: `${t.bw}: ${fmt.int(mm.bw)} · ${fmt.num(mm.km, 1)} ${T.km}${tag(mm) ? ' · ' + tag(mm) : ''}` }))} />
          <Segmented value={layer} onChange={v => { setLayer(v); track('layer', { v, where: 'local' }); }} label={t.layer}
            options={Object.keys(t.layers).map(id => ({ value: id, label: t.layers[id] }))} />
        </div>
        <div className="oe-kv" style={{ marginTop: 0, marginBottom: 12 }}>
          {sigShare != null
            ? <span><em>{t.kSig}</em><b>{fmt.pct(sigShare * 100, 0)}</b><small>{t.kSigSub}</small></span>
            : <span><em>{layer === 'lr2' ? t.kLr2 : t.kCnMed}</em><b>{layer === 'lr2' ? fmt.num(m.lr2Med, 3) : fmt.num(m.cnMed, 1)}</b></span>}
          <span><em>{t.kCn}</em><b className={m.cn30 > 0.1 ? 'neg' : ''}>{fmt.pct(m.cn30 * 100, m.cn30 > 0 && m.cn30 < 0.1 ? 1 : 0)}</b></span>
          <span><em>{t.kBw}</em><b>{fmt.int(m.bw)}</b><small>{t.kBwSub(fmt.num(m.km, 1))}</small></span>
          <span><em>R²</em><b>{fmt.num(m.R2, 3)}</b><small>AICc {fmt.int(m.aicc)}</small></span>
        </div>
        <CityMap cells={cells} style={style} base={assetBase} sel={sel} onPick={i => setSel(i)} tip={g ? tip : null} label={t.layers[layer]} T={T} lang={lang} />
        <div className="gw-mapfoot">
          <Scale {...scale} title={t.layers[layer] + (unit ? ', ' + unit : '')} />
          {layer !== 'lr2' && layer !== 'cn' && (
            <div className="gw-legend">
              <span style={{ '--c': layer === 'green' ? COOLR[3] : DIV(-0.8) }}><i />{t.scaleLess}</span>
              <span style={{ '--c': layer === 'seal' ? WARMR[3] : DIV(0.8) }}><i />{t.scaleMore}</span>
              <span style={{ '--c': 'rgba(120,130,150,.45)' }}><i />{t.scaleNs}</span>
              {degen > 0 && <span style={{ '--c': NS }}><i />{t.scaleDeg}</span>}
              <span style={{ '--c': '#123A5C' }}><i />{T.water}</span>
            </div>
          )}
          {(layer === 'lr2' || layer === 'cn') && <WaterKey T={T} />}
        </div>
      </Panel>
      <Panel title={t.curveTitle} sub={t.curveSub}>
        <div className="oe-legend"><span style={{ '--c': '#FF5C77' }}><i />{t.curveA}</span><span style={{ '--c': '#22D3EE' }}><i />{t.curveC}</span></div>
        <BwCurve T={T} fmt={fmt} bw={bw} />
        <p className="oe-note">{t.curveText(fmt)}</p>
      </Panel>
      <Panel title={t.cmpTitle}>
        <div className="scroll">
          <table className="data-table gw-table" style={{ minWidth: 640 }}>
            <thead><tr>{t.cmpCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              <tr className="plain-row">
                <td>{t.mOls}</td><td className="num">{fmt.num(D.ols.R2, 3)}</td><td className="num">{fmt.int(D.ols.aicc)}</td><td className="num">{fmt.num(D.ols.moran, 2)}</td><td className="num">·</td><td className="num">{fmt.pct(Math.abs(D.ols.combo.green.eff / D.ols.combo.green.se) > 1.96 ? 100 : 0, 0)}</td>
              </tr>
              {MODELS.map(mm => (
                <tr key={mm.bw} className={'plain-row' + (mm.bw === bw ? ' on' : '')} onClick={() => setBw(mm.bw)} style={{ cursor: 'pointer' }}>
                  <td>{t.mGwr(fmt.num(mm.km, 1), tag(mm))}<small>{fmt.int(mm.bw)}</small></td>
                  <td className="num">{fmt.num(mm.R2, 3)}</td><td className="num">{fmt.int(mm.aicc)}</td><td className="num">{fmt.num(mm.moran, 2)}</td>
                  <td className={'num' + (mm.cn30 > 0.1 ? ' gw-warm' : '')}>{fmt.pct(mm.cn30 * 100, mm.cn30 < 0.1 && mm.cn30 > 0 ? 1 : 0)}</td>
                  <td className="num">{fmt.pct(mm.combo.green.sig * 100, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="oe-callout"><strong>{t.whyTitle}</strong><p>{t.whyText}</p></div>
      <Panel title={t.dTitle} sub={t.dSub}>
        <div className="scroll">
          <table className="data-table gw-table" style={{ minWidth: 520 }}>
            <thead><tr>{t.dCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {dist.map(d => (
                <tr key={d.name} className="plain-row">
                  <td>{distName(d.i, lang)}</td>
                  <td className="num gw-cool">{fmt.num(d.green, 2)} °C</td>
                  <td className="num gw-warm">{fmt.signed(d.seal, 2)} °C</td>
                  <td className="num">{fmt.num(d.lst, 1)} °C</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
