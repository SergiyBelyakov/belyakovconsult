// Конкуренція: скільки учасників і що це дає ціні (квартилі й регресія), хто частіше має одного учасника (логістична
// регресія), граф спільної участі постачальників з ринками й парами, що повторюються.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { StarGraph } from '../stars.jsx';
import { BarList, CoefPlot, QuartileRows } from '../charts.jsx';
import { Tip } from '../../../sales-demo/src/charts.jsx';
import { D, useCobid, cmColor, FORMS, BRAND, RUBY } from '../common.jsx';

export default function Competition({ ctx }) {
  const { T, fmt, assetBase, track, openNode } = ctx;
  const t = T.co;
  const M = D.models, S = M.sav, L1 = M.single;
  const cob = useCobid(assetBase);
  const [sel, setSel] = useState(-1);
  const [tip, setTip] = useState(null);
  const [show, setShow] = useState('all');
  const flagSet = useMemo(() => {
    if (!cob) return null;
    const want = show === 'all' ? null : show;
    return cob.flags.filter(f => !want || f.f.includes(want)).map(f => [cob.byCode.get(f.a), cob.byCode.get(f.b), f.co]).filter(e => e[0] != null && e[1] != null);
  }, [cob, show]);
  const edges = useMemo(() => (cob ? cob.edges.map(e => [e[0], e[1], e[2]]) : []), [cob]);
  const nodeV = useMemo(() => (cob ? Float64Array.from(cob.nodes.map(n => n.bids)) : null), [cob]);
  // розмір зорі: з кількома конкурентами постачальник зустрічався на торгах (ребра графа спільної участі)
  const deg = useMemo(() => { if (!cob) return null; const d = new Float64Array(cob.nodes.length); for (const e of cob.edges) { d[e[0]]++; d[e[1]]++; } return d; }, [cob]);
  const nodeCaption = (i, hub, w) => {
    const n = cob.nodes[i];
    return hub >= 0 ? { kicker: t.capRival, name: t.capPartner(fmt, fmt.sup(n.code), w) } : { kicker: t.capSup, name: t.capHub(fmt, fmt.sup(n.code), n.bids, deg ? deg[i] : 0) };
  };
  const node = cob && sel >= 0 ? cob.nodes[sel] : null;
  const nodePairs = useMemo(() => {
    if (!cob || sel < 0) return [];
    return cob.edges.filter(e => e[0] === sel || e[1] === sel).map(e => {
      const other = e[0] === sel ? e[1] : e[0];
      const mine = e[0] === sel ? e[3] : e[4], theirs = e[0] === sel ? e[4] : e[3];
      return { other, co: e[2], mine, theirs, gap: e[5] };
    }).sort((a, b) => b.co - a.co).slice(0, 8);
  }, [cob, sel]);
  const mk = c => T.marketLabel(D.cobid.markets[c] || cob?.markets[c]);
  return (
    <>
      <div className="sf-kpis">
        {t.kpis(fmt).map((k, j) => <div key={j} className={'sf-kpi glass' + (j === 0 ? ' hot' : '')}><em>{k[0]}</em><b>{k[1]}</b><p>{k[2]}</p></div>)}
      </div>

      {S && (
        <div className="grid sm-two">
          <Panel title={t.binsTitle} sub={t.binsSub(fmt)}>
            <QuartileRows label={t.binsTitle} fmtV={v => fmt.num(v, 1) + '%'}
              rows={S.bins.filter(b => b.n > 0).map(b => ({ label: t.binLabel(b.k, fmt, b.n), q1: b.q1, med: b.med, q3: b.q3, color: b.k === '1' ? BRAND.pale : BRAND.cyan, hot: b.k === '1' }))} />
            <p className="pz-note">{t.binsNote(fmt)}</p>
          </Panel>
          <Panel title={t.regTitle} sub={t.regSub(fmt)}>
            <CoefPlot label={t.regTitle} fmtV={v => fmt.signed(v, 1)} unit={' ' + T.ppShort}
              rows={S.coefs.map(c => ({ label: t.coefLabel(c.k), b: c.b, lo: c.lo, hi: c.hi }))} />
            <p className="pz-note">{t.regNote(fmt)}</p>
          </Panel>
        </div>
      )}

      {L1 && (
        <Panel title={t.logitTitle} sub={t.logitSub(fmt)}>
          <div className="grid sm-two pz-flat">
            <CoefPlot label={t.logitTitle} fmtV={v => fmt.num(v, 2)} zero={1}
              rows={L1.ors.map(o => ({ label: T.btNames[o.k] || o.k, b: o.or, lo: o.lo, hi: o.hi }))} />
            <div>
              <p className="pz-p">{t.logitText(fmt)}</p>
              <BarList label={t.logitShare} compact
                rows={[{ key: L1.base, label: T.btNames[L1.base], value: L1.baseShare, valueText: fmt.share(L1.baseShare), sub: fmt.int(L1.baseN) }, ...L1.ors.map(o => ({ key: o.k, label: T.btNames[o.k] || o.k, value: o.share, valueText: fmt.share(o.share), sub: fmt.int(o.n) }))]} />
            </div>
          </div>
          <p className="pz-note">{t.logitNote(fmt)}</p>
        </Panel>
      )}

      <div className="pz-main">
        <Panel title={t.cbTitle} sub={t.cbSub(fmt)} className="pz-graph-panel"
          aside={<Segmented value={show} onChange={v => { setShow(v); track('cb_flags', { v }); }} label={t.flagsLabel}
            options={[{ value: 'all', label: t.flAll }, { value: 'cover', label: t.flCover }, { value: 'rotation', label: t.flRot }, { value: 'close', label: t.flClose }]} />}>
          {cob ? (
            <div className="pz-graph-wrap">
              <StarGraph T={T} nodes={cob.nodes} edges={edges} nodeV={nodeV} sizeV={deg} nodeCaption={nodeCaption} colorOf={n => cmColor(n.cm)} shapeOf={() => 1} selected={sel} hiEdges={flagSet}
                clusters={(cob.markets || []).slice(0, 8).map(m => ({ x: m.x, y: m.y, cm: m.c, text: String(m.c + 1), color: cmColor(m.c), name: mk(m.c) }))} clusterWord={t.tipMarket}
                height={typeof window !== 'undefined' && window.innerWidth < 700 ? 380 : 520} ariaLabel={t.cbTitle} labelOf={n => fmt.sup(n.code)} labelTop={5}
                onPick={i => { setSel(i === sel ? -1 : i); if (i >= 0) track('cb_pick'); }}
                onHover={(i, x, y, W) => setTip(i >= 0 ? { i, x, y, W } : null)} />
              {tip && <Tip W={tip.W} tip={(() => { const n = cob.nodes[tip.i]; return { x: tip.x, y: tip.y, title: fmt.sup(n.code), rows: [
                { label: t.tipBids, value: fmt.int(n.bids) }, { label: t.tipWins, value: `${fmt.int(n.wins)} (${fmt.share(n.wins / Math.max(1, n.bids))})` },
                { label: t.tipRivals, value: fmt.int(deg ? deg[tip.i] : 0) },
                { label: t.tipMarket, value: n.cm >= 0 ? `${n.cm + 1}: ${mk(n.cm)}` : '·', color: cmColor(n.cm) }] }; })()} />}
            </div>
          ) : <p className="oe-note">{T.loading}</p>}
          <div className="pz-legend">
            {(D.cobid.markets || []).slice(0, 8).map(m => <span key={m.c}><i style={{ background: cmColor(m.c), color: cmColor(m.c) }} />{m.c + 1}. {T.marketLabel(m)}</span>)}
            <span><i className="pz-lg-line" style={{ background: '#FFB020' }} />{t.legFlag}</span>
            <span className="pz-lg-size"><i /><i />{t.legSize}</span>
          </div>
          <p className="pz-note">{t.cbNote(fmt)}</p>
          <p className="pz-note">{t.cbStars}</p>
        </Panel>
        <div className="pz-side">
          {node ? (
            <Panel title={fmt.sup(node.code)} sub={T.formNames[FORMS[node.cls]] || ''} className="pz-card"
              aside={<button type="button" className="pz-x" onClick={() => setSel(-1)} aria-label={T.close}><Icon name="x" size={16} /></button>}>
              <div className="pz-mini">
                <div><em>{t.tipBids}</em><b>{fmt.int(node.bids)}</b><small>{t.bidsSub}</small></div>
                <div><em>{t.tipWins}</em><b>{fmt.share(node.wins / Math.max(1, node.bids))}</b><small>{t.winsSub(fmt, node.wins)}</small></div>
              </div>
              <h4 className="pz-h4">{t.partners}</h4>
              <div className="pz-pairs">
                {nodePairs.map(p => (
                  <button key={p.other} type="button" className="pz-pair" onClick={() => setSel(p.other)}>
                    <b>{fmt.sup(cob.nodes[p.other].code)}</b>
                    <span>{t.pairLine(fmt, p)}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="pz-link" onClick={() => openNode(1, node.code)}>{t.openInGraph}<Icon name="arrowRight" size={14} /></button>
            </Panel>
          ) : (
            <Panel title={t.flagsTitle} sub={t.flagsSub(fmt)}>
              <div className="pz-pairs">
                {(cob ? cob.flags.filter(f => show === 'all' || f.f.includes(show)).slice(0, 10) : []).map((f, j) => (
                  <button key={j} type="button" className="pz-pair" onClick={() => { setSel(cob.byCode.get(f.a)); track('cb_flag'); }}>
                    <b>{fmt.sup(f.a)} · {fmt.sup(f.b)}</b>
                    <span>{t.flagLine(fmt, f)}</span>
                    <small>{f.f.map(x => t.flagName[x]).join(', ')}</small>
                  </button>
                ))}
              </div>
              <p className="pz-note">{t.flagsNote}</p>
            </Panel>
          )}
        </div>
      </div>

      <Panel title={t.divTitle} sub={t.divSub}>
        <div className="scroll">
          <table className="pz-table">
            <thead><tr>{t.divCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {D.ov.byDiv.filter(x => x.single != null).sort((a, b) => b.single - a.single).slice(0, 14).map(x => (
                <tr key={x.d}>
                  <td>{x.d}</td><td>{T.divName(x.d)}</td>
                  <td className="num">{fmt.int(x.nComp)}</td>
                  <td className="num"><span className="pz-cellbar"><i style={{ width: `${x.single * 100}%`, background: x.single >= 0.5 ? RUBY : BRAND.cyan }} /></span>{fmt.share(x.single)}</td>
                  <td className="num">{x.sav != null ? fmt.num(x.sav, 1) + '%' : '·'}</td>
                  <td className="num">{fmt.share(x.comp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="pz-note">{t.divNote}</p>
      </Panel>
    </>
  );
}
