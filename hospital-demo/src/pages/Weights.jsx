import { useState } from 'react';
import { Num } from '../../../sales-demo/src/charts.jsx';
import { BLOCKS, INDICATORS, BY_BLOCK, PRESETS } from '../model/catalog.js';
import { HOSPITALS } from '../model/data.js';
import { spearman } from '../model/index.js';
import { WeightRing, Bump, Ranges } from '../charts.jsx';
import { Chips, Presets, Slider } from '../ui.jsx';
import { weightPct } from '../common.jsx';

export default function Weights({ ctx }) {
  const { T, lang, fmt, R, base, rob, P, setP, setBw, commitBw, setIw, commitW, sel, openProfile } = ctx;
  const [open, setOpen] = useState(2);
  const pct = weightPct(P.bw);
  const rho = spearman(base.rank, R.rank);
  const changed = HOSPITALS.filter((h, j) => base.rank[j] !== R.rank[j]).length;
  const shift = Math.max(...HOSPITALS.map((h, j) => Math.abs(base.rank[j] - R.rank[j])));
  const W = T.wt;
  return (
    <>
      <div className="hx-w-grid">
        <section className="panel glass hx-ring-panel big">
          <div className="panel-head"><div><h3>{W.ring}</h3><p>{W.ringSub}</p></div></div>
          <WeightRing w={P.bw} onChange={setBw} onCommit={commitBw} lang={lang} T={T} active={ctx.activeBlock} setActive={ctx.setActiveBlock} size={380} />
          <Presets ctx={ctx} wide />
        </section>
        <div className="side-stack">
          <section className="panel glass">
            <div className="panel-head"><div><h3>{W.sliders}</h3></div><button type="button" className="hx-link" onClick={() => ctx.applyPreset('expert')}>{T.reset}</button></div>
            <div className="hx-sliders">
              {BLOCKS.map((b, k) => (
                <Slider key={b.id} id={'bw' + k} label={b[lang]} value={Math.round(pct[k] * 2) / 2} min={0} max={60} step={0.5} color={b.color}
                  onChange={v => setBw(null, { k, set: v })} onCommit={commitBw} fmtV={v => fmt.num(v, 0) + '%'} />
              ))}
            </div>
          </section>
          <section className="panel glass">
            <div className="panel-head"><div><h3>{W.method}</h3></div></div>
            <div className="hx-method">
              <Chips label={W.norm} value={P.norm} onChange={v => { setP({ norm: v }); ctx.track('norm', { m: v }); }} options={Object.keys(W.normOpt).map(k => ({ value: k, label: W.normOpt[k] }))} />
              <p className="note">{W.normHelp[P.norm]}</p>
              <Chips label={W.agg} value={P.agg} onChange={v => { setP({ agg: v }); ctx.track('agg', { a: v }); }} options={Object.keys(W.aggOpt).map(k => ({ value: k, label: W.aggOpt[k] }))} />
              <p className="note">{W.aggHelp[P.agg]}</p>
              <Chips label={W.peer} value={P.peer} onChange={v => { setP({ peer: v }); ctx.track('peer', { p: v }); }} options={[{ value: 'all', label: T.peerAll }, { value: 'peer', label: T.peerPeer }]} />
              <p className="note">{T.peerHint}</p>
            </div>
          </section>
        </div>
      </div>

      <section className="panel glass">
        <div className="panel-head"><div><h3>{W.ind}</h3><p>{W.indSub}</p></div></div>
        <div className="hx-acc">
          {BLOCKS.map((b, k) => (
            <div key={b.id} className={'hx-acc-item' + (open === k ? ' open' : '')}>
              <button type="button" className="hx-acc-head" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>
                <i style={{ background: b.color }} /><span>{b[lang]}</span><small>{BY_BLOCK[k].map(i => '×' + fmt.num(P.iw[i], P.iw[i] % 1 ? 1 : 0)).join(' ')}</small>
              </button>
              {open === k && (
                <div className="hx-acc-body">
                  {BY_BLOCK[k].map(i => (
                    <Slider key={i} id={'iw2' + i} label={INDICATORS[i][lang]} value={P.iw[i]} min={0} max={3} step={0.5} color={b.color}
                      onChange={v => setIw(i, v)} onCommit={commitW} fmtV={T.bl.weightX} />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="hx-w-grid two">
        <section className="panel glass">
          <div className="panel-head"><div><h3>{W.bump}</h3><p>{W.bumpSub(PRESETS[0][lang])}</p></div></div>
          <div className="hx-bump-stats">
            <div><span>{W.rho}</span><b><Num value={rho} fmt={fmt.rho} /></b><small>{W.rhoSub}</small></div>
            <div><span>{W.changed}</span><b><Num value={changed} fmt={fmt.sc} /></b><small>{W.changedSub}</small></div>
            <div><span>{W.maxShift}</span><b><Num value={shift} fmt={fmt.sc} /></b><small>{lang === 'uk' ? 'місць' : 'places'}</small></div>
          </div>
          <Bump a={base.rank} b={R.rank} lang={lang} onPick={openProfile} selected={sel} />
        </section>
        <section className="panel glass">
          <div className="panel-head"><div><h3>{W.robust}</h3><p>{W.robustSub}</p></div></div>
          <Ranges R={R} rob={rob} lang={lang} onPick={openProfile} selected={sel} />
        </section>
      </div>
    </>
  );
}
