// Множинна регресія: що пов'язано з тривалістю життя, коли дохід уже врахований.
import { useEffect, useMemo, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Num } from '../../../sales-demo/src/charts.jsx';
import { HexMap } from '../charts.jsx';
import { Forest, LmgBar, Ladder, ActualPred, ResidBars, ResidFitted, R_COL } from '../charts2.jsx';
import { D, N, REG, MAIN, diverge, cName, regMean, buzz, findCountries, UKR } from '../common.jsx';

export default function Regression({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const [mid, setMid] = useState('m3');
  const model = REG.models.find(m => m.id === mid);
  const pick = i => { setSel(i); track('pick', { c: D.countries[i].id, where: 'regression' }); };
  const b = id => model.coefs.find(c => c.v === id);
  const eq = MAIN.coefs;
  return (
    <>
      <div className="wb-eq glass">
        <span className="wb-eq-y">{T.v.LE}</span><span className="wb-eq-op">=</span>
        <span>{fmt.num(eq[0].b, 1)}</span>
        {eq.slice(1).map(c => <span key={c.v} className="wb-eq-term" style={{ '--c': R_COL[c.v] }}>{c.b >= 0 ? '+' : '−'} {fmt.num(Math.abs(c.b), c.v === 'lnGDP' ? 2 : 3)} × <b>{T.regVarEq[c.v]}</b></span>)}
        <span className="wb-eq-op">+ ε</span>
      </div>

      <div className="wb-kpis">
        <div className="wb-kpi glass ruby"><span>R²</span><b><Num value={model.r2 * 100} fmt={v => fmt.num(v, 1) + '%'} /></b><small>{T.r2s}</small></div>
        <div className="wb-kpi glass"><span>{T.adjR2}</span><b>{fmt.num(model.ar2 * 100, 1)}%</b><small>{T.adjR2s}</small></div>
        <div className="wb-kpi glass"><span>{T.rmse}</span><b>{fmt.num(model.rmse, 2)}</b><small>{T.rmses}</small></div>
        <div className="wb-kpi glass"><span>{T.nObs}</span><b>{model.n}</b><small>{T.nObss}</small></div>
        <div className="wb-kpi glass"><span>F</span><b>{fmt.num(model.F, 0)}</b><small>p {model.pF < 0.001 ? fmt.p(model.pF) : '= ' + fmt.p(model.pF)}</small></div>
      </div>

      <div className="grid sm-two">
        <Panel title={T.ladderTitle} sub={T.ladderSub}>
          <Ladder T={T} fmt={fmt} active={mid} setActive={id => { setMid(id); track('model', { m: id }); }} />
          <p className="wb-note">{T.ladderNote(fmt.num(REG.m3onM4 * 100, 1), fmt.num(REG.models[3].r2 * 100, 1))}</p>
        </Panel>
        <Panel title={T.lmgTitle} sub={T.lmgSub}>
          <LmgBar T={T} fmt={fmt} />
          <p className="wb-note">{T.lmgNote}</p>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={T.forestTitle(T.modelFull[mid])} sub={T.forestSub}>
          <Forest model={model} T={T} fmt={fmt} lang={lang} />
          <div className="scroll">
            <table className="data-table wb-coef">
              <thead><tr><th>{T.factor}</th><th>b</th><th>SE (HC3)</th><th>t</th><th>p</th><th>VIF</th></tr></thead>
              <tbody>
                {model.coefs.map(c => (
                  <tr key={c.v} className="plain-row"><td>{c.v === '_c' ? T.intercept : T.regVar[c.v]}</td><td>{fmt.num(c.b, 3)}</td><td>{fmt.num(c.se, 3)}</td><td>{fmt.num(c.t, 1)}</td><td className={c.p < 0.05 ? 'wb-sig' : ''}>{fmt.p(c.p)}</td><td>{c.vif == null ? '' : fmt.num(c.vif, 1)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title={T.readTitle} sub={T.readSub}>
          <ul className="wb-read">
            {b('lnGDP') && <li style={{ '--c': R_COL.lnGDP }}><b>{T.regVar.lnGDP}</b>{T.readGdp(fmt.num(b('lnGDP').b * Math.log(2), 1))}</li>}
            {b('SAN') && <li style={{ '--c': R_COL.SAN }}><b>{T.regVar.SAN}</b>{T.readSan(fmt.num(b('SAN').b * 10, 1))}</li>}
            {b('HEXP') && <li style={{ '--c': R_COL.HEXP }}><b>{T.regVar.HEXP}</b>{T.readHexp(fmt.num(b('HEXP').b, 2), b('HEXP').p < 0.05)}</li>}
            {b('MEAS') && <li style={{ '--c': R_COL.MEAS }}><b>{T.regVar.MEAS}</b>{T.readMeas(fmt.num(b('MEAS').b * 10, 1), b('MEAS').p < 0.05)}</li>}
            {b('HIV') && <li style={{ '--c': R_COL.HIV }}><b>{T.regVar.HIV}</b>{T.readHiv(fmt.num(Math.abs(b('HIV').b), 2))}</li>}
          </ul>
          <div className="wb-callout"><strong>{T.causTitle}</strong><p>{T.regCaution}</p></div>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={T.apTitle} sub={T.apSub}>
          <ActualPred sel={sel} onPick={pick} lang={lang} T={T} fmt={fmt} height={ctx.narrow ? 320 : 400} />
        </Panel>
        <Panel title={T.residTitle} sub={T.residSub}>
          <ResidBars n={7} sel={sel} onPick={pick} lang={lang} T={T} fmt={fmt} />
        </Panel>
      </div>

      <Panel title={T.residMapTitle} sub={T.residMapSub}>
        <HexMap color={i => (REG.resid[i] == null ? '#161C27' : diverge(REG.resid[i] / 6))} sel={sel} onPick={pick} lang={lang} T={T} label={T.residMapTitle}
          tipRows={i => REG.resid[i] == null ? [{ label: T.noModel, value: '' }] : [{ label: T.actual, value: fmt.num(D.X.LE[i], 1) }, { label: T.predicted, value: fmt.num(REG.pred[i], 1) }, { label: T.residual, value: fmt.signed(REG.resid[i], 1), color: diverge(REG.resid[i] / 6) }]} />
        <p className="wb-note">{T.residMapNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Simulator ctx={ctx} />
        <Panel title={T.diagTitle} sub={T.diagSub}>
          <ResidFitted sel={sel} T={T} fmt={fmt} />
          <ul className="wb-tests">
            <li><b>Breusch-Pagan</b><span>{T.bp(fmt.num(MAIN.bp, 1), fmt.p(MAIN.pbp), MAIN.pbp < 0.05)}</span></li>
            <li><b>Jarque-Bera</b><span>{T.jb(fmt.num(MAIN.jb, 1), fmt.p(MAIN.pjb), MAIN.pjb < 0.05)}</span></li>
            <li><b>VIF</b><span>{(() => { const v = Math.max(...MAIN.coefs.filter(c => c.vif).map(c => c.vif)); return T.vif(fmt.num(v, 1), v < 5); })()}</span></li>
            <li><b>{T.cook}</b><span>{(() => { const a = REG.cook.map((c, i) => [c, i]).filter(p => p[0] != null).sort((p, q) => q[0] - p[0]).slice(0, 3); return T.cookTop(a.map(p => `${cName(p[1], lang)} (${fmt.num(p[0], 2)})`).join(', ')); })()}</span></li>
          </ul>
        </Panel>
      </div>
    </>
  );
}

// «Що, якби»: зміна факторів обраної країни і прогноз тривалості життя за основною моделлю
function Simulator({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const ok = i => i != null && REG.inb[i] === 1;
  const i = ok(sel) ? sel : UKR;
  const base = { lnGDP: Math.log(D.X.GDP[i]), SAN: D.X.SAN[i], HEXP: D.X.HEXP[i], MEAS: D.X.MEAS[i] };
  const [x, setX] = useState(base);
  useEffect(() => { setX(base); }, [i]);
  const [q, setQ] = useState('');
  const hits = q ? findCountries(q, lang).filter(ok) : [];
  const d = MAIN.coefs.filter(c => c.v !== '_c').reduce((s, c) => s + c.b * (x[c.v] - base[c.v]), 0);
  const now = D.X.LE[i];
  const sl = [
    { v: 'lnGDP', min: Math.log(800), max: Math.log(140000), step: 0.01, show: v => fmt.usd(Math.exp(v)) },
    { v: 'SAN', min: 5, max: 100, step: 0.5, show: v => fmt.num(v, 0) + '%' },
    { v: 'HEXP', min: 1, max: 18, step: 0.1, show: v => fmt.num(v, 1) + '%' },
    { v: 'MEAS', min: 20, max: 99, step: 1, show: v => fmt.num(v, 0) + '%' },
  ];
  return (
    <Panel title={T.simTitle} sub={T.simSub} className="wb-sim">
      <div className="wb-sim-head">
        <label className="wb-search"><input value={q} onChange={e => setQ(e.target.value)} placeholder={T.searchCountry} aria-label={T.searchCountry} />
          {hits.length > 0 && <ul>{hits.map(h => <li key={h}><button type="button" onClick={() => { setSel(h); setQ(''); track('sim_country', { c: D.countries[h].id }); }}>{cName(h, lang)}</button></li>)}</ul>}
        </label>
        <div className="wb-sim-out">
          <span>{cName(i, lang)}</span>
          <b><Num value={now + d} fmt={v => fmt.num(v, 1)} /> <small>{T.yearsShort}</small></b>
          <em className={d >= 0.05 ? 'pos' : d <= -0.05 ? 'neg' : ''}>{fmt.signed(d, 1)} {T.vsNow(fmt.num(now, 1))}</em>
        </div>
      </div>
      {sl.map(s => (
        <label key={s.v} className="wb-sim-row" style={{ '--c': R_COL[s.v] }}>
          <span>{T.regVar[s.v]}</span>
          <input type="range" min={s.min} max={s.max} step={s.step} value={x[s.v]} style={{ '--p': ((x[s.v] - s.min) / (s.max - s.min)) * 100 + '%' }}
            onChange={e => setX({ ...x, [s.v]: +e.target.value })} onPointerUp={() => track('sim', { v: s.v })} />
          <b>{s.show(x[s.v])}</b>
          <small>{T.nowWas(s.show(base[s.v]))}</small>
        </label>
      ))}
      <div className="wb-sim-foot">
        <button type="button" className="wb-link" onClick={() => { buzz(); setX(base); }}>{T.reset}</button>
        <p className="wb-note">{T.simNote}</p>
      </div>
    </Panel>
  );
}
