// Локальна модель GWR: карта локальних ефектів доріг, промислових земель і населення для обраної ширини вікна, значущість,
// локальне R² і число обумовленості, крива вибору ширини, порівняння OLS і GWR, ефекти за країнами, залишки.
import { useMemo, useRef, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { useWidth, niceTicks, Tip } from '../../../oecd-demo/src/charts.jsx';
import { D, VARS, MODELS, STABLE, OPT, CELL_MODELS, modelOf, DIV, DIV_STOPS, FIT, CNR, NS, ramp, cName } from '../common.jsx';
import { RegionMap, Scale } from '../map.jsx';
import { HotList } from './Overview.jsx';

const CN_LIM = 30;
// межа шкали ефекту з даних: найбільший за модулем 10-й чи 90-й процентиль стійкої моделі
const LIM = Object.fromEntries(VARS.map((v, k) => [v, Math.max(Math.abs(STABLE.vars[k].p10), Math.abs(STABLE.vars[k].p90)) * 1.2 || 1]));

function BwCurve({ T, fmt, bw }) {
  const ref = useRef(null), W = useWidth(ref, 720), H = 280;
  const [tip, setTip] = useState(null);
  const t = T.lc;
  const A = D.gwr.curve.map(([b, a]) => ({ b, a })).concat(D.gwr.fine.map(f => ({ b: f.bw, a: f.aicc }))).sort((x, y) => x.b - y.b)
    .filter((p, j, arr) => j === 0 || p.b !== arr[j - 1].b);
  const C = D.gwr.fine.map(f => ({ b: f.bw, c: f.sigPop * 100 }));
  const LIMC = D.gwr.sigShare * 100;
  const narrow = W < 560;
  const M = { l: narrow ? 52 : 60, r: narrow ? 38 : 46, t: 18, b: 34 };
  const bx = [Math.min(A[0].b, C[0].b), Math.max(A[A.length - 1].b, C[C.length - 1].b)];
  const X = b => M.l + ((Math.log(b) - Math.log(bx[0])) / (Math.log(bx[1]) - Math.log(bx[0]))) * (W - M.l - M.r);
  const at = niceTicks(Math.min(...A.map(p => p.a)), Math.max(...A.map(p => p.a)), 5);
  const YA = v => M.t + (1 - (v - at[0]) / (at[at.length - 1] - at[0])) * (H - M.t - M.b);
  const cMax = 100;
  const YC = v => M.t + (1 - v / cMax) * (H - M.t - M.b);
  const xt = [50, 100, 200, 500, 1000, 2000].filter(v => v >= bx[0] && v <= bx[1]);
  const path = (pts, y) => pts.map((p, j) => (j ? 'L' : 'M') + X(p.b).toFixed(1) + ' ' + y(p).toFixed(1)).join('');
  const move = e => {
    const r = ref.current.getBoundingClientRect(), mx = e.clientX - r.left;
    const f = D.gwr.fine.reduce((best, p) => (Math.abs(X(p.bw) - mx) < Math.abs(X(best.bw) - mx) ? p : best), D.gwr.fine[0]);
    setTip({ x: X(f.bw), y: YA(f.aicc), title: `${fmt.int(f.bw)} · R² ${fmt.num(f.R2, 3)}`, rows: [{ label: t.curveA, value: fmt.int(f.aicc), color: '#FF5C77' }, { label: t.curveC, value: fmt.pct(f.sigPop * 100, 0), color: '#22D3EE' }] });
  };
  const ticksC = Array.from({ length: cMax / 20 + 1 }, (_, j) => j * 20);
  const marks = [OPT, STABLE].filter((m, j, arr) => arr.findIndex(x => x.bw === m.bw) === j);
  return (
    <div className="aq-curve" ref={ref} style={{ height: H }} role="img" aria-label={t.curveTitle}>
      <svg width={W} height={H} onPointerMove={move} onPointerLeave={() => setTip(null)}>
        {at.map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={YA(v)} y2={YA(v)} className="oe-grid" /><text x={M.l - 8} y={YA(v) + 3.5} textAnchor="end" className="oe-tick">{fmt.int(v)}</text></g>)}
        {ticksC.map(v => <text key={v} x={W - M.r + 8} y={YC(v) + 3.5} className="oe-tick">{v}%</text>)}
        {xt.map(v => <text key={v} x={X(v)} y={H - M.b + 16} textAnchor="middle" className="oe-tick">{fmt.int(v)}</text>)}
        <text x={W - M.r} y={H - 4} textAnchor="end" className="oe-axis-t">{t.bw}</text>
        <line x1={M.l} x2={W - M.r} y1={YC(LIMC)} y2={YC(LIMC)} className="lim" />
        <text x={W - M.r - 4} y={YC(LIMC) - 5} textAnchor="end" className="oe-tick" style={{ fill: '#22D3EE' }}>{LIMC}%</text>
        {marks.map(m => (
          <g key={m.bw}>
            <line x1={X(m.bw)} x2={X(m.bw)} y1={M.t} y2={H - M.b} className="mk" />
            <text x={X(m.bw) + (m.opt ? 6 : -6)} y={M.t + 10} textAnchor={m.opt ? 'start' : 'end'} className="mk-t">{[m.opt ? t.bwOpt : '', m.stable ? t.bwStable : ''].filter(Boolean).join(', ')}</text>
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
  const { T, fmt, lang, cells, track, sel, setSel } = ctx;
  const t = T.lc;
  const [bw, setBw] = useState(STABLE.bw);
  const [layer, setLayer] = useState('roads');
  const m = modelOf(bw);
  const g = cells ? cells.gwr[String(bw)] : null;
  const k = VARS.indexOf(layer);
  const val = i => (layer === 'lr2' ? g.lr2[i] : layer === 'cn' ? g.cn[i] : g.e[k][i]);
  const style = useMemo(() => {
    if (!g) return null;
    if (layer === 'lr2') return i => [ramp(FIT, g.lr2[i]), 1];
    if (layer === 'cn') return i => [ramp(CNR, g.cn[i] / 60), 1];
    return i => { const v = g.e[k][i]; if (v == null) return [NS, 1]; return [DIV(v / LIM[layer]), g.s[k][i] ? 1 : 0.3]; };
  }, [g, layer]);
  const unit = T.unitE[layer] || '';
  const scale = layer === 'lr2' ? { stops: FIT, lo: '0', hi: '1' } : layer === 'cn' ? { stops: CNR, lo: '0', mid: String(CN_LIM), hi: '60+' }
    : { stops: DIV_STOPS, lo: fmt.signed(-LIM[layer], 1), mid: '0', hi: fmt.signed(LIM[layer], 1) + ' ' + T.unitShort };
  const tip = i => {
    const v = val(i);
    const rows = [{ label: t.layers[layer] + (unit ? ', ' + unit : ''), value: v == null ? '·' : layer === 'lr2' ? fmt.num(v, 2) : layer === 'cn' ? fmt.num(v, 0) : fmt.signed(v, 2) + ' ' + T.unitShort,
      color: v == null ? NS : layer === 'lr2' || layer === 'cn' ? undefined : DIV(v / LIM[layer]) }];
    rows.push({ label: T.v.no2, value: fmt.num(cells.no2[i], 1) + ' ' + T.unitShort });
    if (layer !== 'lr2') rows.push({ label: T.v.lr2, value: fmt.num(g.lr2[i], 2) });
    return rows;
  };
  const sigShare = k >= 0 ? m.vars[k].sig : null;
  const degen = k >= 0 ? m.vars[k].degen : 0;
  const tag = mm => [mm.opt ? t.bwOpt : '', mm.stable ? t.bwStable : ''].filter(Boolean).join(', ');
  const rows = D.countries.slice().sort((a, b) => b.no2 - a.no2);
  return (
    <>
      <div className="oe-callout big"><strong>{t.leadTitle(fmt)}</strong><p>{t.leadText(fmt)}</p></div>
      <Panel title={t.layers[layer]} sub={t.mapSub[layer]}>
        <div className="aq-bwbar">
          <Select value={String(bw)} onChange={v => { setBw(+v); track('bw', { v }); }} label={t.bw}
            options={CELL_MODELS.map(mm => ({ value: String(mm.bw), label: `${t.bw}: ${fmt.int(mm.bw)} · ${fmt.int(mm.km)} ${T.km}${tag(mm) ? ' · ' + tag(mm) : ''}` }))} />
          <Segmented value={layer} onChange={v => { setLayer(v); track('layer', { v, where: 'local' }); }} label={t.layer}
            options={Object.keys(t.layers).map(id => ({ value: id, label: t.layers[id] }))} />
        </div>
        <div className="oe-kv" style={{ marginTop: 0, marginBottom: 12 }}>
          {sigShare != null
            ? <span><em>{t.kSig}</em><b>{fmt.pct(sigShare * 100, 0)}</b><small>{t.kSigSub}</small></span>
            : <span><em>{layer === 'lr2' ? t.kLr2 : t.kCnMed}</em><b>{layer === 'lr2' ? fmt.num(m.lr2Med, 2) : fmt.num(m.cnMed, 1)}</b></span>}
          <span><em>{t.kCn}</em><b className={m.cn30 > 0.1 ? 'neg' : ''}>{fmt.pct(m.cn30 * 100, m.cn30 > 0 && m.cn30 < 0.1 ? 1 : 0)}</b></span>
          <span><em>{t.kBw}</em><b>{fmt.int(m.bw)}</b><small>{t.kBwSub(fmt.int(m.km))}</small></span>
          <span><em>R²</em><b>{fmt.num(m.R2, 3)}</b><small>AICc {fmt.int(m.aicc)}</small></span>
        </div>
        <RegionMap cells={cells} style={style} sel={sel} onPick={i => setSel(i)} tip={g ? tip : null} label={t.layers[layer]} T={T} lang={lang} />
        <div className="aq-mapfoot">
          <Scale {...scale} title={t.layers[layer] + (unit ? ', ' + unit : '')} />
          {layer !== 'lr2' && layer !== 'cn' && (
            <div className="aq-legend">
              <span style={{ '--c': DIV(0.8) }}><i />{t.scaleMore}</span>
              <span style={{ '--c': DIV(-0.8) }}><i />{t.scaleLess}</span>
              <span style={{ '--c': 'rgba(120,130,150,.45)' }}><i />{t.scaleNs}</span>
              {degen > 0 && <span style={{ '--c': NS }}><i />{t.scaleDeg}</span>}
            </div>
          )}
        </div>
      </Panel>
      <Panel title={t.curveTitle} sub={t.curveSub}>
        <div className="oe-legend"><span style={{ '--c': '#FF5C77' }}><i />{t.curveA}</span><span style={{ '--c': '#22D3EE' }}><i />{t.curveC}</span></div>
        <BwCurve T={T} fmt={fmt} bw={bw} />
        <p className="oe-note">{t.curveText(fmt)}</p>
      </Panel>
      <Panel title={t.cmpTitle}>
        <div className="scroll">
          <table className="data-table aq-table" style={{ minWidth: 640 }}>
            <thead><tr>{t.cmpCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              <tr className="plain-row">
                <td>{t.mOls}</td><td className="num">{fmt.num(D.ols.R2, 3)}</td><td className="num">{fmt.int(D.ols.aicc)}</td><td className="num">{fmt.num(D.ols.moran, 2)}</td><td className="num">·</td><td className="num">{fmt.num(D.ols.mae, 1)}</td>
              </tr>
              {MODELS.map(mm => (
                <tr key={mm.bw} className={'plain-row' + (mm.bw === bw ? ' on' : '')} onClick={() => { if (CELL_MODELS.some(c => c.bw === mm.bw)) setBw(mm.bw); }} style={{ cursor: CELL_MODELS.some(c => c.bw === mm.bw) ? 'pointer' : 'default' }}>
                  <td>{t.mGwr(fmt.int(mm.km), tag(mm))}<small>{fmt.int(mm.bw)}</small></td>
                  <td className="num">{fmt.num(mm.R2, 3)}</td><td className="num">{fmt.int(mm.aicc)}</td><td className="num">{fmt.num(mm.moran, 2)}</td>
                  <td className={'num' + (mm.cn30 > 0.1 ? ' aq-warm' : '')}>{fmt.pct(mm.cn30 * 100, mm.cn30 < 0.1 && mm.cn30 > 0 ? 1 : 0)}</td>
                  <td className="num">{fmt.num(mm.mae, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title={t.cTitle} sub={t.cSub}>
        <div className="scroll">
          <table className="data-table aq-table" style={{ minWidth: 600 }}>
            <thead><tr>{t.cCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.a3} className="plain-row">
                  <td>{cName(c.a3, lang)}</td>
                  {c.eff.map((e, j) => <td key={j} className={'num ' + (e > 0 ? 'aq-warm' : 'aq-cool')}>{e == null ? '·' : fmt.signed(e, 2)}<small>{t.sigShare(fmt.pct(c.sig[j] * 100, 0))}</small></td>)}
                  <td className="num">{fmt.num(c.lr2, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="oe-note">{t.cNote(fmt)}</p>
      </Panel>
      <Panel title={t.resTitle} sub={t.resSub}>
        <div className="grid sm-two" style={{ gap: 14 }}>
          <div><h4 className="aq-h4">{t.resPos}</h4><HotList items={D.hot.resPos} T={T} fmt={fmt} lang={lang} cells={cells} signed /></div>
          <div><h4 className="aq-h4">{t.resNeg}</h4><HotList items={D.hot.resNeg} T={T} fmt={fmt} lang={lang} cells={cells} signed /></div>
        </div>
        <p className="oe-note">{t.resNote}</p>
      </Panel>
    </>
  );
}
