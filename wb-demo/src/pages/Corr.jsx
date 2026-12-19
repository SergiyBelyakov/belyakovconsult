// Кореляції: теплова карта, пара показників на точковій діаграмі і мережа сильних зв'язків.
import { useMemo } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Heatmap, PairScatter, CorrNetwork } from '../charts.jsx';
import { D, diverge, buzz } from '../common.jsx';

export default function Corr({ ctx }) {
  const { T, fmt, lang, sel, setSel, pair, setPair, method, setMethod, onlySig, setOnlySig, thr, setThr, track } = ctx;
  const C = D.corr, M = method === 'rho' ? C.rho : C.r;
  const ia = C.vars.indexOf(pair[0]), ib = C.vars.indexOf(pair[1]);
  const top = useMemo(() => {
    const a = []; for (let i = 0; i < C.vars.length; i++) for (let j = i + 1; j < C.vars.length; j++) a.push([i, j, M[i][j]]);
    return a.sort((p, q) => Math.abs(q[2]) - Math.abs(p[2])).slice(0, 8);
  }, [method]);
  const setP = p => { setPair(p); track('pair', { a: p[0], b: p[1] }); };
  const r = C.r[ia][ib], rho = C.rho[ia][ib];
  return (
    <>
      <div className="wb-ctlbar glass">
        <div className="segmented glass-control" role="radiogroup" aria-label={T.method}>
          {[['r', T.pearson], ['rho', T.spearman]].map(([id, l]) => <button type="button" key={id} role="radio" aria-checked={method === id} className={method === id ? 'active' : ''} onClick={() => { buzz(); setMethod(id); track('corr_method', { m: id }); }}>{l}</button>)}
        </div>
        <button type="button" className={'wb-tog' + (onlySig ? ' on' : '')} onClick={() => setOnlySig(!onlySig)}><i />{T.onlySig}</button>
        <span className="wb-scale"><i style={{ background: `linear-gradient(90deg, ${diverge(-1)}, ${diverge(0)}, ${diverge(1)})` }} /><small>−1</small><small>0</small><small>+1</small></span>
      </div>

      <div className="grid sm-two wb-corr-two">
        <Panel title={T.heatTitle} sub={T.heatSub}>
          <Heatmap method={method} onlySig={onlySig} pair={pair} onPair={setP} T={T} fmt={fmt} lang={lang} />
        </Panel>
        <Panel title={`${T.v[pair[0]]} × ${T.v[pair[1]]}`} sub={T.pairSub(fmt.num(r, 2), fmt.num(rho, 2), C.n[ia][ib], fmt.num(r * r * 100, 0))} aside={
          <button type="button" className="wb-link" onClick={() => setP([pair[1], pair[0]])}>{T.swap}</button>
        }>
          <PairScatter a={pair[0]} b={pair[1]} sel={sel} onPick={i => setSel(i)} lang={lang} T={T} fmt={fmt} height={ctx.narrow ? 320 : 400} />
          <p className="wb-note">{(C.logv.includes(pair[0]) || C.logv.includes(pair[1])) ? T.logNote + ' ' : ''}{T.corrCaution}</p>
        </Panel>
      </div>

      <div className="grid sm-two wb-corr-two">
        <Panel title={T.netTitle} sub={T.netSub} aside={
          <label className="wb-thr"><span>|r| ≥ {fmt.num(thr, 2)}</span><input type="range" min={0.4} max={0.9} step={0.05} value={thr} style={{ '--p': ((thr - 0.4) / 0.5) * 100 + '%' }} onChange={e => setThr(+e.target.value)} aria-label={T.threshold} /></label>
        }>
          <CorrNetwork thr={thr} method={method} onPair={setP} T={T} fmt={fmt} />
        </Panel>
        <Panel title={T.topTitle} sub={T.topSub}>
          <ol className="wb-top">
            {top.map(([i, j, v]) => (
              <li key={i + '-' + j}><button type="button" onClick={() => setP([C.vars[i], C.vars[j]])}>
                <span>{T.v[C.vars[i]]} <em>×</em> {T.v[C.vars[j]]}</span><b style={{ color: diverge(v) }}>{fmt.num(v, 2)}</b>
              </button></li>
            ))}
          </ol>
          <div className="wb-callout"><strong>{T.causTitle}</strong><p>{T.causText(fmt.num(C.r[C.vars.indexOf('LE')][C.vars.indexOf('CO2')], 2))}</p></div>
        </Panel>
      </div>
    </>
  );
}
