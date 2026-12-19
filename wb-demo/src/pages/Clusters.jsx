// Кластери: k-means на 13 стандартизованих показниках, головні компоненти, силует і гекс-карта світу.
import { useMemo, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { PcaPlot, KChart, HexMap, ProfileHeat, SilhouetteBars } from '../charts.jsx';
import { D, CL_COL, cName, clusterNames, fmtV, buzz } from '../common.jsx';

export default function Clusters({ ctx }) {
  const { T, fmt, lang, sel, setSel, k, setK, track } = ctx;
  const [load, setLoad] = useState(false);
  const K = D.clus.k[k], names = useMemo(() => clusterNames(k, lang), [k, lang]);
  const setKk = q => { setK(String(q)); track('k', { k: q }); };
  const pick = i => { setSel(i); track('pick', { c: D.countries[i].id, where: 'clusters' }); };
  const selC = sel != null ? K.labels[sel] : null;
  const members = useMemo(() => Array.from({ length: +k }, (_, c) => K.labels.map((l, i) => [l, i]).filter(p => p[0] === c).map(p => p[1]).sort((a, b) => cName(a, lang).localeCompare(cName(b, lang), lang))), [k, lang]);
  const imp = D.clus.imputed;
  return (
    <>
      <div className="wb-ctlbar glass">
        <span className="sm-chips-label">{T.kLabel}</span>
        <div className="segmented glass-control" role="radiogroup" aria-label={T.kLabel}>
          {[2, 3, 4, 5, 6, 7].map(q => <button type="button" key={q} role="radio" aria-checked={+k === q} className={+k === q ? 'active' : ''} onClick={() => { buzz(); setKk(q); }}>{q}</button>)}
        </div>
        <button type="button" className={'wb-tog' + (load ? ' on' : '')} onClick={() => setLoad(!load)}><i />{T.loadings}</button>
        <span className="wb-ctl-note">{T.silNow(fmt.num(K.sil, 2))}</span>
      </div>

      <div className="wb-clus-top">
        <Panel title={T.pcaTitle} sub={T.pcaSub(fmt.num((D.clus.expl[0] + D.clus.expl[1]) * 100, 0))}>
          <PcaPlot k={k} sel={sel} onPick={pick} showLoad={load} names={names} lang={lang} T={T} fmt={fmt} height={ctx.narrow ? 360 : 460} />
        </Panel>
        <div className="wb-side">
          <Panel title={T.kTitle} sub={T.kSub}>
            <KChart k={k} setK={setKk} T={T} fmt={fmt} />
            <p className="wb-note">{T.kNote}</p>
          </Panel>
          <Panel title={T.legendTitle}>
            <ul className="wb-clist">
              {names.map((n, c) => (
                <li key={c} className={selC === c ? 'on' : ''}><i style={{ background: CL_COL[c] }} /><span>{n}</span><b>{K.sizes[c]}</b></li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Panel title={T.mapTitle} sub={T.mapSub}>
        <HexMap color={i => CL_COL[K.labels[i]]} sel={sel} onPick={pick} lang={lang} T={T} label={T.mapTitle}
          tipRows={i => [{ label: T.cluster, value: names[K.labels[i]], color: CL_COL[K.labels[i]] }, { label: T.v.LE, value: fmtV(fmt, 'LE', D.X.LE[i]) }, { label: T.v.GDP, value: fmtV(fmt, 'GDP', D.X.GDP[i]) }]} />
      </Panel>

      <Panel title={T.profTitle} sub={T.profSub}>
        <ProfileHeat k={k} names={names} T={T} fmt={fmt} />
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.silTitle} sub={T.silSub}>
          <SilhouetteBars k={k} sel={sel} onPick={pick} lang={lang} T={T} fmt={fmt} />
          <p className="wb-note">{T.silNote(K.silI.filter(s => s < 0).length)}</p>
        </Panel>
        <Panel title={T.memTitle} sub={sel != null ? T.memSub(cName(sel, lang), names[selC]) : ''}>
          <div className="wb-members">
            {members.map((ms, c) => (
              <div key={c} className={'wb-mem' + (selC === c ? ' on' : '')}>
                <b style={{ color: CL_COL[c] }}>{names[c]}</b>
                <p>{ms.map((i, j) => <button type="button" key={i} className={sel === i ? 'on' : ''} onClick={() => pick(i)}>{cName(i, lang)}{j < ms.length - 1 ? ',' : ''}</button>)}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <p className="wb-note">{T.impNote(imp.length, [...new Set(imp.map(p => p[0]))].slice(0, 8).map(i => cName(i, lang)).join(', '))}</p>
    </>
  );
}
