// Огляд: дашборд, інтегрований з графом «замовник → постачальник». Фільтри (метод, категорія, розділ CPV, тип
// замовника, місяці) і вибір у графі (замовник, постачальник, спільнота) перераховують показники, графіки й ребра графа.
import { useMemo, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { StarGraph } from '../stars.jsx';
import { BarList, MonthBars } from '../charts.jsx';
import { Tip } from '../../../sales-demo/src/charts.jsx';
import { D, F0, isF0, aggregate, cmColor, BT_COL, HOME_COL, DIVS, BTYPES, MG, HOMES, FORMS, FOP, RUBY, BRAND, TOPS, TOP_ORDER } from '../common.jsx';

const PLACES = D.lists.places;
const SCALES = ['micro', 'sme', 'mid', 'large', ''];

export default function Overview({ ctx }) {
  const { T, fmt, data, F, setF, go, track } = ctx;
  const t = T.ov;
  const [mode, setMode] = useState('cm');
  const [tip, setTip] = useState(null);
  const ready = !!data.lots;
  const A = useMemo(() => (ready ? aggregate(data.lots, F, data.graph, data.attrs) : null), [ready, F]);
  const G = data.graph;
  const set = patch => setF(f => ({ ...f, ...patch }));
  const pickNode = i => {
    if (i < 0) { if (F.node) set({ node: null }); return; }
    const n = G.nodes[i];
    const same = F.node && F.node.t === n.t && F.node.code === n.code;
    set({ node: same ? null : { t: n.t, code: n.code }, cm: -1, top: null });
    track('pick', { t: n.t });
  };
  const selIdx = F.node && G ? (F.node.t === 0 ? G.bIdx[F.node.code] : G.sIdx[F.node.code]) : -1;
  const focusSet = useMemo(() => {
    if (!G || F.cm < 0) return null;
    const s = new Set(); G.nodes.forEach((n, i) => { if (n.cm === F.cm) s.add(i); }); return s;
  }, [G, F.cm]);
  // розмір зорі: кількість зв'язків за фільтром (ребер графа з договорами)
  const deg = useMemo(() => {
    if (!A) return null;
    const d = new Float64Array(G.nodes.length);
    for (const e of A.edges) { d[e[0]]++; d[e[1]]++; }
    return d;
  }, [A]);
  // фільтр «найбільші»: індекси цих сторін у графі (для підписів і прольоту) і їхні числа
  const topKind = A && A.topKind;
  const topIds = useMemo(() => (A && A.topList ? A.topList.map(x => (A.topKind.side === 'sup' ? G.sIdx[x.code] : G.bIdx[x.code])).filter(i => i >= 0) : null), [A]);
  const topN = useMemo(() => new Map((A && A.topList ? A.topList : []).map(x => [x.code, x.n])), [A]);
  const topNum = v => (topKind && topKind.by === 'value' ? fmt.uahU(v) : fmt.int(v));
  const colorOf = n => (mode === 'cm' ? cmColor(n.cm) : n.t === 0 ? BT_COL[BTYPES[n.cls]] || '#56627A' : HOME_COL[HOMES[n.home]] || '#56627A');
  const cmName = c => T.cmLabel(D.graph.communities[c]);
  const nodeName = n => (n.t === 0 ? fmt.buyer(n.code) : fmt.sup(n.code));
  const labelOf = n => (topKind && n.t === (topKind.side === 'sup' ? 1 : 0) && topN.has(n.code) ? `${nodeName(n)} · ${topNum(topN.get(n.code))}` : nodeName(n));
  // підписи прольоту: обрана сторона з її числами, партнери з сумою договорів з нею
  const nodeCaption = (i, hub, w) => {
    const n = G.nodes[i];
    if (hub >= 0) return { kicker: n.t === 0 ? t.capBuyer : t.capSup, name: t.capPartner(fmt, nodeName(n), w, nodeName(G.nodes[hub])) };
    return n.t === 0 ? { kicker: t.capBuyer, name: t.capHubBuyer(fmt, nodeName(n), A.buyN[n.code], A.buyDeg[n.code], A.buyV[n.code]) }
      : { kicker: t.capSup, name: t.capHubSup(fmt, nodeName(n), A.supDeg[n.code], A.supN[n.code], A.supVal[n.code]) };
  };

  if (!ready) return <><Kpis T={T} t={t} fmt={fmt} A={null} /><Panel title={t.graphTitle}><p className="oe-note">{T.loading}</p></Panel></>;

  const filtered = !isF0(F);
  const divOpts = [{ value: '-1', label: t.divAll }, ...D.ov.byDiv.slice(0, 24).map(x => ({ value: String(DIVS.indexOf(x.d)), label: `${x.d} · ${T.divName(x.d)}` }))];
  if (F.d >= 0 && !divOpts.some(o => o.value === String(F.d))) divOpts.push({ value: String(F.d), label: `${DIVS[F.d]} · ${T.divName(DIVS[F.d])}` });
  const months = T.monthsShort;
  const chips = [];
  if (F.node) chips.push({ k: 'node', label: (F.node.t === 0 ? t.chipBuyer : t.chipSup) + ' ' + (F.node.t === 0 ? fmt.buyer(F.node.code) : fmt.sup(F.node.code)), clear: () => set({ node: null }) });
  if (F.cm >= 0) chips.push({ k: 'cm', label: t.chipCm + ' ' + (F.cm + 1) + ': ' + cmName(F.cm), clear: () => set({ cm: -1 }), color: cmColor(F.cm) });
  if (TOPS[F.top]) chips.push({ k: 'top', label: t.topChip[F.top], clear: () => set({ top: null }) });

  return (
    <>
      <div className="pz-filters glass" role="group" aria-label={t.filterLabel}>
        <Segmented value={F.g} onChange={v => { set({ g: v }); track('filter', { k: 'g' }); }} label={t.gLabel}
          options={[{ value: 'all', label: t.gAll }, { value: 'comp', label: t.gComp }, { value: 'direct', label: t.gDirect }]} />
        <Select value={String(F.c)} onChange={v => { set({ c: +v }); track('filter', { k: 'c' }); }} label={t.catLabel}
          options={[{ value: '-1', label: t.catAll }, ...[0, 1, 2].map(i => ({ value: String(i), label: T.catNames[D.lists.cats[i]] }))]} />
        <Select value={String(F.d)} onChange={v => { set({ d: +v }); track('filter', { k: 'd' }); }} label={t.divLabel} options={divOpts} />
        <Select value={String(F.t)} onChange={v => { set({ t: +v }); track('filter', { k: 't' }); }} label={t.btLabel}
          options={[{ value: '-1', label: t.btAll }, ...BTYPES.map((b, i) => ({ value: String(i), label: T.btNames[b] })).filter(o => D.ov.byBt.some(x => x.b === BTYPES[+o.value]))]} />
        <TopSelect t={t} value={TOPS[F.top] ? F.top : 'all'} onChange={v => { set({ top: v === 'all' ? null : v, node: null }); track('filter', { k: 'top', v }); }} />
        <div className="pz-months">
          <Select value={String(F.m0)} onChange={v => set({ m0: Math.min(+v, F.m1) })} label={t.mFrom} options={months.map((m, i) => ({ value: String(i + 1), label: m }))} />
          <span>…</span>
          <Select value={String(F.m1)} onChange={v => set({ m1: Math.max(+v, F.m0) })} label={t.mTo} options={months.map((m, i) => ({ value: String(i + 1), label: m }))} />
        </div>
        {filtered && <button type="button" className="pz-reset" onClick={() => { setF(F0); track('reset'); }}><Icon name="reset" size={14} />{t.reset}</button>}
      </div>
      {chips.length > 0 && (
        <div className="pz-chips">
          {chips.map(c => <button key={c.k} type="button" className="pz-chip" onClick={c.clear} style={c.color ? { '--c': c.color } : undefined}><span>{c.label}</span><Icon name="x" size={13} /></button>)}
        </div>
      )}

      <Kpis T={T} t={t} fmt={fmt} A={A} />

      <div className="pz-main">
        <Panel title={t.graphTitle} sub={t.graphSub(fmt)} className="pz-graph-panel"
          aside={<Segmented value={mode} onChange={v => { setMode(v); track('color', { v }); }} label={t.colorLabel} options={[{ value: 'cm', label: t.colorCm }, { value: 'type', label: t.colorType }]} />}>
          <div className="pz-graph-wrap">
            <StarGraph T={T} nodes={G.nodes} edges={A.edges} nodeV={A.nodeV} sizeV={deg} colorOf={colorOf} colorKey={mode} shapeOf={n => n.t} selected={selIdx} focusSet={focusSet}
              labelIds={topIds} tourIds={topIds} nodeCaption={nodeCaption}
              clusters={D.graph.communities.filter(c => c.n >= 10).slice(0, 8).map(c => ({ x: c.x, y: c.y, cm: c.c, text: String(c.c + 1), color: cmColor(c.c), name: cmName(c.c) }))}
              clusterNums={mode === 'cm'} clusterWord={t.chipCm}
              height={typeof window !== 'undefined' && window.innerWidth < 700 ? 400 : 560} ariaLabel={t.graphTitle}
              labelOf={labelOf} labelTop={topKind ? 0 : 6}
              onPick={pickNode}
              onHover={(i, x, y, W) => setTip(i >= 0 ? { i, x, y, W } : null)} />
            {tip && <Tip W={tip.W} tip={(() => {
              const n = G.nodes[tip.i];
              return { x: tip.x, y: tip.y, title: nodeName(n), rows: [
                { label: n.t === 0 ? T.btNames[BTYPES[n.cls]] : T.formNames[FORMS[n.cls]] + ' · ' + T.homeNames[HOMES[n.home]], value: '' },
                { label: t.tipValue, value: fmt.uahU(A.nodeV[tip.i]) },
                { label: t.tipLinks, value: fmt.int(deg ? deg[tip.i] : 0) },
                n.t === 0 ? { label: t.tipLots, value: fmt.int(A.buyN[n.code]) } : { label: t.tipWins, value: fmt.int(A.supN[n.code]) },
                { label: t.tipCm, value: n.cm >= 0 ? `${n.cm + 1}: ${cmName(n.cm)}` : '·', color: cmColor(n.cm) },
              ], note: t.tipHint };
            })()} />}
          </div>
          <div className="pz-legend">
            <span><i className="pz-lg-b" />{t.legBuyer}</span><span><i className="pz-lg-s" />{t.legSup}</span>
            <span className="pz-lg-size"><i /><i />{t.legSize}</span>
            {mode === 'cm'
              ? D.graph.communities.filter(c => c.n >= 10).slice(0, 8).map(c => (
                <button key={c.c} type="button" className={'pz-lg-cm' + (F.cm === c.c ? ' on' : '')} onClick={() => { set({ cm: F.cm === c.c ? -1 : c.c, node: null }); track('comm', { c: c.c }); }}>
                  <i style={{ background: cmColor(c.c), color: cmColor(c.c) }} />{c.c + 1}. {cmName(c.c)}
                </button>))
              : <>{['education', 'health', 'authority', 'utility'].map(b => <span key={b}><i style={{ background: BT_COL[b] }} />{T.btNames[b]}</span>)}
                {['local', 'kyiv', 'other'].map(h => <span key={h}><i className="pz-lg-dia" style={{ background: HOME_COL[h] }} />{T.homeNames[h]}</span>)}</>}
          </div>
          <p className="pz-note">{t.graphNote}</p>
        </Panel>

        <div className="pz-side">
          {F.node ? <NodeCard ctx={ctx} A={A} /> : topKind ? <TopPanel ctx={ctx} A={A} /> : F.cm >= 0 ? <CommCard ctx={ctx} A={A} /> : (
            <Panel title={t.topTitle} sub={t.topSub}>
              <BarList label={t.topTitle} compact
                rows={A.top.slice(0, 10).map(([code, v]) => ({ key: code, label: fmt.sup(code), value: v, valueText: fmt.uah(v), sub: fmt.share(v / Math.max(1, A.v), 1),
                  color: HOME_COL[HOMES[data.attrs.sh[code]]] }))}
                onPick={code => { if (code != null) set({ node: { t: 1, code }, cm: -1, top: null }); }} />
              <p className="pz-note">{t.topNote(fmt, A)}</p>
            </Panel>
          )}
          <Panel title={t.homeTitle} sub={t.homeSub}>
            <BarList label={t.homeTitle} compact
              rows={[...HOMES.filter(h => h !== 'unknown').map(h => ({ key: h, label: T.homeNames[h], value: A.byHome[HOMES.indexOf(h)], valueText: fmt.share(A.byHome[HOMES.indexOf(h)] / Math.max(1, A.v)), color: HOME_COL[h] })),
                { key: 'fop', label: T.fopAll, value: A.vFop, valueText: fmt.share(A.vFop / Math.max(1, A.v)), color: BRAND.pale }]} />
          </Panel>
        </div>
      </div>

      <div className="grid sm-two">
        <Panel title={t.divTitle} sub={t.divSub}>
          <BarList label={t.divTitle}
            rows={DIVS.map((d, i) => ({ key: i, d, v: A.byDiv[i] })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 10)
              .map(x => ({ key: x.key, label: `${x.d} · ${T.divName(x.d)}`, value: x.v, valueText: fmt.uah(x.v), sub: fmt.share(x.v / Math.max(1, A.v)) }))}
            selected={F.d >= 0 ? F.d : null} onPick={k => { set({ d: k == null ? -1 : k }); track('filter', { k: 'd_bar' }); }} />
        </Panel>
        <Panel title={t.mgTitle} sub={t.mgSub}>
          <BarList label={t.mgTitle}
            rows={MG.map((g, i) => ({ key: g, label: T.mgNames[g], value: A.byMg[i], valueText: fmt.uah(A.byMg[i]), sub: fmt.share(A.byMg[i] / Math.max(1, A.v)), color: g === 'direct' || g === 'negotiation' ? '#7C8AA5' : BRAND.cyan })).filter(r => r.value > 0)} />
          <p className="pz-note">{t.mgNote(fmt, A)}</p>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={t.monthsTitle} sub={t.monthsSub}>
          <MonthBars a={Array.from(A.monthsC).slice(1, 13)} b={Array.from(A.months).slice(1, 13).map((v, i) => v - A.monthsC[i + 1])} labels={months} fmt={fmt}
            aLabel={t.sComp} bLabel={t.sOther} label={t.monthsTitle} mark={null} />
          <p className="pz-note">{t.monthsNote(fmt, A)}</p>
        </Panel>
        <Panel title={t.btTitle} sub={t.btSub}>
          <BarList label={t.btTitle}
            rows={BTYPES.map((b, i) => ({ key: i, b, v: A.byBt[i] })).filter(x => x.v > 0).sort((a, b) => b.v - a.v)
              .map(x => ({ key: x.key, label: T.btNames[x.b], value: x.v, valueText: fmt.uah(x.v), sub: fmt.share(x.v / Math.max(1, A.v)), color: BT_COL[x.b] }))}
            selected={F.t >= 0 ? F.t : null} onPick={k => { set({ t: k == null ? -1 : k }); track('filter', { k: 't_bar' }); }} />
        </Panel>
      </div>

      <Panel title={t.commTitle} sub={t.commSub(fmt)}>
        <div className="scroll">
          <table className="pz-table">
            <thead><tr>{t.commCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {D.graph.communities.filter(c => c.n >= 10).map(c => (
                <tr key={c.c} className={F.cm === c.c ? 'on' : ''} onClick={() => { set({ cm: F.cm === c.c ? -1 : c.c, node: null }); track('comm_row', { c: c.c }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                  <td><i className="pz-dot" style={{ background: cmColor(c.c) }} />{c.c + 1}</td>
                  <td>{cmName(c.c)}<small>{c.bt.slice(0, 2).map(([b, k]) => `${T.btNames[b]} ${k}`).join(', ')}</small></td>
                  <td className="num">{fmt.int(c.nb)} / {fmt.int(c.ns)}</td>
                  <td className="num">{fmt.uah(c.v)}</td>
                  <td className="num">{c.hhi != null ? fmt.int(c.hhi) : '·'}</td>
                  <td className="num">{c.single != null ? fmt.share(c.single) : '·'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="pz-note">{t.commNote}</p>
      </Panel>

      <Panel title={t.findsTitle} sub={t.findsSub}>
        <div className="sf-finds">
          {t.finds(fmt).map((f, j) => (
            <button key={j} type="button" className="sf-find glass" onClick={() => { go(f.go); track('find', { to: f.go }); }}>
              <small>{f.kicker}</small><b>{f.big}</b><p>{f.text}</p><span>{f.link}</span>
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}

function Kpis({ T, t, fmt, A }) {
  const k = A ? t.kpis(fmt, A) : t.kpis(fmt, null);
  return (
    <div className="sf-kpis pz-kpis">
      {k.map((x, j) => <div key={j} className={'sf-kpi glass' + (j === 0 ? ' hot' : '')}><em>{x[0]}</em><b>{x[1]}</b><p>{x[2]}</p></div>)}
    </div>
  );
}

// Картка обраного замовника чи постачальника: показники за фільтром і головні партнери
function NodeCard({ ctx, A }) {
  const { T, fmt, data, F, setF, track } = ctx;
  const t = T.ov;
  const { t: nt, code } = F.node;
  const at = data.attrs;
  const partners = useMemo(() => {
    const L = data.lots, m = new Map();
    for (let i = 0; i < L.n; i++) {
      if (L.v[i] <= 0) continue;
      if (L.m[i] < F.m0 || L.m[i] > F.m1) continue;
      if (nt === 0 ? L.b[i] !== code : L.w[i] !== code) continue;
      const k = nt === 0 ? L.w[i] : L.b[i];
      if (!k) continue;
      m.set(k, (m.get(k) || 0) + L.v[i]);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [nt, code, F.m0, F.m1]);
  const nPartners = useMemo(() => {
    const L = data.lots, s = new Set();
    for (let i = 0; i < L.n; i++) {
      if (L.v[i] <= 0 || L.m[i] < F.m0 || L.m[i] > F.m1) continue;
      if (nt === 0 ? L.b[i] !== code : L.w[i] !== code) continue;
      s.add(nt === 0 ? L.w[i] : L.b[i]);
    }
    return s.size;
  }, [nt, code, F.m0, F.m1]);
  const typ = nt === 0 ? `${T.btNames[BTYPES[at.bt[code]]]} · ${T.placeNames[PLACES[at.bp[code]]]}` : code === FOP ? t.fopSub : `${T.formNames[FORMS[at.sf[code]]]} · ${T.homeNames[HOMES[at.sh[code]]]}${SCALES[at.ss[code]] ? ' · ' + T.scaleNames[SCALES[at.ss[code]]] : ''}`;
  const inCore = nt === 0 ? data.graph.bIdx[code] >= 0 : data.graph.sIdx[code] >= 0;
  const cm = nt === 0 ? data.graph.bComm[code] : data.graph.sComm[code];
  return (
    <Panel title={(nt === 0 ? fmt.buyer(code) : fmt.sup(code))} sub={typ} className="pz-card"
      aside={<button type="button" className="pz-x" onClick={() => setF(f => ({ ...f, node: null }))} aria-label={T.close}><Icon name="x" size={16} /></button>}>
      <div className="pz-mini">
        <div><em>{t.cardValue}</em><b>{fmt.uahU(A.v)}</b><small>{t.cardContracts(fmt, A.nSigned)}</small></div>
        <div><em>{t.cardComp}</em><b>{fmt.share(A.vComp / Math.max(1, A.v))}</b><small>{t.cardCompSub}</small></div>
        <div><em>{t.cardSingle}</em><b>{A.nCompBid ? fmt.share(A.nSingle / A.nCompBid) : '·'}</b><small>{t.cardSingleSub(fmt, A.nCompBid)}</small></div>
        <div><em>{nt === 0 ? t.cardHhi : t.cardBuyers}</em><b>{nt === 0 ? (Number.isFinite(A.hhi) ? fmt.int(A.hhi) : '·') : fmt.int(nPartners)}</b><small>{nt === 0 ? t.cardHhiSub(A.hhi) : t.cardBuyersSub}</small></div>
      </div>
      {cm >= 0 && <p className="pz-note"><i className="pz-dot" style={{ background: cmColor(cm) }} />{t.cardCm(cm + 1, T.cmLabel(D.graph.communities[cm]))}</p>}
      {!inCore && <p className="pz-note">{t.cardNotCore}</p>}
      <h4 className="pz-h4">{nt === 0 ? t.cardTopSup : t.cardTopBuy}</h4>
      <BarList label={t.cardTopSup} compact
        rows={partners.map(([k, v]) => ({ key: k, label: nt === 0 ? fmt.sup(k) : fmt.buyer(k), value: v, valueText: fmt.uah(v), sub: fmt.share(v / Math.max(1, A.v)),
          color: nt === 0 ? (k === FOP ? BRAND.pale : HOME_COL[HOMES[at.sh[k]]]) : BT_COL[BTYPES[at.bt[k]]] }))}
        onPick={k => { if (k != null && k !== FOP) { setF(f => ({ ...f, node: { t: nt === 0 ? 1 : 0, code: k } })); track('partner'); } }} />
    </Panel>
  );
}

// Вибір «найбільших»: окремі групи для постачальників і замовників (той самий вигляд, що й Select дашборда)
function TopSelect({ t, value, onChange }) {
  return (
    <label className="select glass-control">
      <span className="sr-only">{t.topLabel}</span>
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={t.topLabel}>
        <option value="all">{t.topAll}</option>
        {['sup', 'buy'].map(side => (
          <optgroup key={side} label={t.topGroup[side]}>
            {TOP_ORDER.filter(k => TOPS[k].side === side).map(k => <option key={k} value={k}>{t.topOpt[k]}</option>)}
          </optgroup>
        ))}
      </select>
      <Icon name="chevron" size={14} />
    </label>
  );
}

// Фільтр «найбільші»: десять сторін за обраною мірою (зв'язки, закупівлі чи сума) за рештою фільтрів
function TopPanel({ ctx, A }) {
  const { T, fmt, data, setF, track } = ctx;
  const t = T.ov, kind = A.topKind, sup = kind.side === 'sup', at = data.attrs;
  const list = A.topList || [];
  return (
    <Panel title={sup ? t.topSupTitle : t.topBuyTitle} sub={t.topSubOf(kind)}>
      <BarList label={sup ? t.topSupTitle : t.topBuyTitle} compact
        rows={list.map(x => ({ key: x.code, label: sup ? fmt.sup(x.code) : fmt.buyer(x.code), value: x.n,
          valueText: t.topVal(fmt, x, kind), sub: t.topRow(fmt, x, kind),
          color: sup ? HOME_COL[HOMES[at.sh[x.code]]] : BT_COL[BTYPES[at.bt[x.code]]] }))}
        onPick={code => { if (code != null) { setF(f => ({ ...f, node: { t: sup ? 1 : 0, code }, cm: -1, top: null })); track('top_pick', { t: sup ? 1 : 0, by: kind.by }); } }} />
      <p className="pz-note">{t.topListNote}</p>
    </Panel>
  );
}

// Картка спільноти: головні розділи, постачальники, концентрація
function CommCard({ ctx, A }) {
  const { T, fmt, F, setF } = ctx;
  const t = T.ov;
  const c = D.graph.communities[F.cm];
  if (!c) return null;
  return (
    <Panel title={`${t.chipCm} ${c.c + 1}`} sub={T.cmLabel(c)} className="pz-card"
      aside={<button type="button" className="pz-x" onClick={() => setF(f => ({ ...f, cm: -1 }))} aria-label={T.close}><Icon name="x" size={16} /></button>}>
      <div className="pz-mini">
        <div><em>{t.cardValue}</em><b>{fmt.uahU(A.v)}</b><small>{t.cardContracts(fmt, A.nSigned)}</small></div>
        <div><em>{t.cmParties}</em><b>{fmt.int(c.nb)} / {fmt.int(c.ns)}</b><small>{t.cmPartiesSub}</small></div>
        <div><em>{t.cardHhi}</em><b>{Number.isFinite(A.hhi) ? fmt.int(A.hhi) : '·'}</b><small>{t.cardHhiSub(A.hhi)}</small></div>
        <div><em>{t.cardSingle}</em><b>{A.nCompBid ? fmt.share(A.nSingle / A.nCompBid) : '·'}</b><small>{t.cardSingleSub(fmt, A.nCompBid)}</small></div>
      </div>
      <h4 className="pz-h4">{t.cmDivs}</h4>
      <BarList label={t.cmDivs} compact rows={c.divs.map(([d, s]) => ({ key: d, label: `${d} · ${T.divName(d)}`, value: s, valueText: fmt.share(s) }))} />
      <h4 className="pz-h4">{t.cardTopSup}</h4>
      <BarList label={t.cardTopSup} compact
        rows={A.top.slice(0, 6).map(([k, v]) => ({ key: k, label: fmt.sup(k), value: v, valueText: fmt.uah(v), sub: fmt.share(v / Math.max(1, A.v)) }))}
        onPick={k => { if (k != null) setF(f => ({ ...f, node: { t: 1, code: k }, cm: -1 })); }} />
    </Panel>
  );
}
