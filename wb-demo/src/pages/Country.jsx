// Профіль країни: місце серед 177 економік, внески факторів моделі, траєкторія і схожі країни.
import { useMemo, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Percentiles, Contrib, Trajectory } from '../charts2.jsx';
import { D, N, REG, REG_COL, CL_COL, cName, clusterNames, neighbours, findCountries, regMean, MAIN, buzz } from '../common.jsx';

export default function Country({ ctx }) {
  const { T, fmt, lang, sel, setSel, go, setStatVar, track } = ctx;
  const i = sel ?? D.countries.findIndex(c => c.id === 'UKR');
  const c = D.countries[i];
  const [q, setQ] = useState('');
  const hits = q ? findCountries(q, lang) : [];
  const k5 = D.clus.k[5].labels[i], names = clusterNames(5, lang);
  const nb = useMemo(() => neighbours(i, 6), [i]);
  const means = useMemo(() => Object.fromEntries(MAIN.coefs.filter(x => x.v !== '_c').map(x => [x.v, regMean(x.v)])), []);
  const rk = (() => { const v = D.X.LE[i]; return 1 + D.X.LE.filter(x => x != null && x > v).length; })();
  const choose = j => { buzz(); setSel(j); setQ(''); track('country', { c: D.countries[j].id }); };
  const quick = ['UKR', 'POL', 'DEU', 'USA', 'CHN', 'IND', 'NGA', 'BRA', 'JPN'].map(id => D.countries.findIndex(x => x.id === id));
  return (
    <>
      <div className="wb-ctlbar glass wb-cpick">
        <label className="wb-search"><input value={q} onChange={e => setQ(e.target.value)} placeholder={T.searchCountry} aria-label={T.searchCountry} />
          {hits.length > 0 && <ul>{hits.map(h => <li key={h}><button type="button" onClick={() => choose(h)}>{cName(h, lang)}</button></li>)}</ul>}
        </label>
        <div className="wb-quick">{quick.map(j => <button type="button" key={j} className={j === i ? 'on' : ''} onClick={() => choose(j)}>{cName(j, lang)}</button>)}</div>
      </div>

      <div className="wb-chead glass">
        <div>
          <h2>{cName(i, lang)}</h2>
          <p><span className="wb-reg" style={{ '--c': REG_COL[c.r] }}>{T.regFull[c.r]}</span> · {T.inc[c.inc]} · {fmt.people(D.POP[i] * 1000)}</p>
        </div>
        <div className="wb-chead-k">
          <span><em>{T.v.LE}</em><b>{fmt.num(D.X.LE[i], 1)}</b><small>{T.rankOf(rk, N)}</small></span>
          <span><em>{T.cluster}</em><b style={{ color: CL_COL[k5] }}>{names[k5]}</b></span>
          {REG.resid[i] != null && <span><em>{T.vsModel}</em><b className={REG.resid[i] >= 0 ? 'pos' : 'neg'}>{fmt.signed(REG.resid[i], 1)}</b><small>{T.predictedIs(fmt.num(REG.pred[i], 1))}</small></span>}
        </div>
      </div>

      <div className="grid sm-two">
        <Panel title={T.pctTitle} sub={T.pctSub}>
          <Percentiles i={i} T={T} fmt={fmt} lang={lang} onVar={v => { setStatVar(v); go('stats'); }} />
        </Panel>
        <div className="wb-side">
          <Panel title={T.contribTitle} sub={T.contribSub}>
            <Contrib i={i} means={means} T={T} fmt={fmt} />
          </Panel>
          <Panel title={T.trajTitle} sub={T.trajSub}>
            <Trajectory i={i} lang={lang} T={T} fmt={fmt} />
          </Panel>
          <Panel title={T.nbTitle} sub={T.nbSub}>
            <div className="wb-nb">{nb.map(([j, d]) => <button type="button" key={j} onClick={() => choose(j)} style={{ '--c': CL_COL[D.clus.k[5].labels[j]] }}><i />{cName(j, lang)}<small>{fmt.num(d, 2)}</small></button>)}</div>
          </Panel>
        </div>
      </div>
    </>
  );
}
