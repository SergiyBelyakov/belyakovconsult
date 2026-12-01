// Сценарії: смуги кожного моста повзунками, вікно годин перекриття, попит, частка водіїв, що їде іншим мостом,
// відмова через затори й пропускна здатність смуги. Результат: пропорційне зростання навантаження на мости,
// потоки перекритих мостів (куди переходять і скільки зникає з доріг) і порівняння збережених сценаріїв.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { BR } from '../model/graph.js';
import { DEF_PAR, daySummary, openLanes } from '../model/traffic.js';
import { useWidth } from '../../../sales-demo/src/charts.jsx';
import { Stat, TimeCtl, scenTags, buzz } from '../common.jsx';
import { loadColor, BRAND, TO_R, TO_L } from '../colors.js';

const KEY = 'kb-scenarios-v1';
const loadSaved = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.slice(0, 4) : []; } catch { return []; } };
const storeSaved = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* сховище недоступне: лишається в пам'яті */ } };
const kpis = sim => {
  const d = daySummary(sim), r8 = sim[0][8], r18 = sim[1][18];
  return { a8: r8.avg, a18: r18.avg, delay: d.delayVH, lost: d.lost, maxQ: d.maxQ, x8: Math.max(0, ...r8.res.map(x => (x.cap ? x.v / x.cap : 0))) };
};
// Готові сценарії: смуги відкриті в кожен бік (null = усі), параметри
const PRESETS = [
  ['base', null, {}],
  ['north1', [1, 2, 2, 2, 3, 3], {}],
  ['night', [0, 2, 2, 2, 3, 3], { win: [23, 5] }],
  ['two', [3, 2, 1, 1, 3, 3], {}],
  ['snow', null, { capK: 0.75, demand: 0.9, kappa: 0.015 }],
  ['holiday', null, { demand: 0.7 }],
  ['growth', null, { demand: 1.2 }],
  ['all', [0, 2, 2, 2, 3, 3], { stay: 1, kappa: 0 }],
];

function Slider({ label, sub, value, min, max, step, fmtV, onChange, onDone, on, ticks, color }) {
  const p = (value - min) / (max - min) * 100;
  return (
    <label className={'sm-lever kb-slider' + (on ? ' on' : '')} style={color ? { '--lc': color } : undefined}>
      <span className="sm-lever-top"><b>{label}</b><em>{fmtV(value)}</em></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} onPointerUp={onDone} onKeyUp={onDone} style={{ '--p': p + '%' }} />
      {ticks && <span className="kb-ticks">{ticks.map(t => <i key={t} style={{ left: (t - min) / (max - min) * 100 + '%' }} />)}</span>}
      {sub && <small>{sub}</small>}
    </label>
  );
}

// Потоки перекритих мостів: ліворуч перекриті мости (їхній потік у базовий день), праворуч мости, що його приймають,
// і «метро, інший час, відмова»
function Flows({ r, T, fmt, lang, sim, col }) {
  const ref = useRef(null), W = useWidth(ref, 520), H = 270;
  const [hv, setHv] = useState(null);
  if (!r || !r.T || !r.D || !r.D.some(x => x > 1)) return <div ref={ref} className="kb-flow-empty"><Icon name="cut" size={18} /><p>{T.sc.flowEmpty}</p></div>;
  const NB = BR.length, nm = b => (lang === 'en' ? BR[b].en : BR[b].uk);
  const K = BR.map((_, k) => k).filter(k => r.D[k] > 1);
  const inflow = BR.map((_, j) => K.reduce((s, k) => s + r.T[k * NB + j], 0));
  const J = BR.map((_, j) => j).filter(j => inflow[j] > 1);
  const lostK = K.map(k => Math.max(0, r.D[k] - BR.reduce((s, _, j) => s + r.T[k * NB + j], 0)));
  const lostT = lostK.reduce((s, x) => s + x, 0);
  const tot = K.reduce((s, k) => s + r.D[k], 0) || 1;
  const gapL = 12, gapR = 10, nR = J.length + (lostT > 1 ? 1 : 0);
  const sc = Math.max(0.0001, Math.min((H - 20 - gapL * (K.length - 1)) / tot, (H - 20 - gapR * (nR - 1)) / tot));
  const lw = Math.min(150, W * 0.3), rw = Math.min(170, W * 0.34), x0 = lw, x1 = W - rw;
  // ліві вузли
  let y = 10; const L = {};
  K.forEach(k => { L[k] = { y, h: r.D[k] * sc, off: 0 }; y += r.D[k] * sc + gapL; });
  y = 10; const R = {};
  J.forEach(j => { R[j] = { y, h: inflow[j] * sc, off: 0 }; y += inflow[j] * sc + gapR; });
  if (lostT > 1) R.lost = { y, h: lostT * sc, off: 0 };
  const band = (a, b, w, col, key) => {
    const ya = a.y + a.off, yb = b.y + b.off; a.off += w; b.off += w;
    const xm = (x0 + x1) / 2;
    return <path key={key} d={`M${x0} ${ya}C${xm} ${ya} ${xm} ${yb} ${x1} ${yb}L${x1} ${yb + w}C${xm} ${yb + w} ${xm} ${ya + w} ${x0} ${ya + w}Z`} fill={col} className={'kb-band' + (hv != null && hv !== key ? ' dim' : '')} onPointerEnter={() => setHv(key)} />;
  };
  const spread = (ids, M) => { let last = -Infinity; const out = {}; ids.forEach(id => { const c = Math.max(M[id].y + M[id].h / 2, last + 28); out[id] = c; last = c; }); const over = last - (H - 14); if (over > 0) ids.forEach(id => { out[id] -= over; }); return out; };
  const lyL = spread(K, L), lyR = spread([...J, ...(R.lost ? ['lost'] : [])], R);
  const bands = [];
  K.forEach((k, ki) => {
    J.forEach(j => { const w = r.T[k * NB + j] * sc; if (w > 0.2) bands.push(band(L[k], R[j], w, col, k + '-' + j)); });
    if (lostK[ki] * sc > 0.2) bands.push(band(L[k], R.lost, lostK[ki] * sc, BRAND.silver, k + '-lost'));
  });
  return (
    <div className="kb-flow" ref={ref} onPointerLeave={() => setHv(null)}>
      <svg width={W} height={H} role="img" aria-label={T.sc.flowTitle}>
        {bands}
        {K.map(k => <g key={'l' + k}><rect x={x0 - 6} y={L[k].y} width="6" height={Math.max(2, L[k].h)} rx="2" className="kb-node closed" />
          <text x={x0 - 12} y={lyL[k] - 2} textAnchor="end" className="kb-fl-n">{nm(k)}</text>
          <text x={x0 - 12} y={lyL[k] + 12} textAnchor="end" className="kb-fl-v">{fmt.int(r.D[k])} {T.sc.vph}</text></g>)}
        {J.map(j => <g key={'r' + j}><rect x={x1} y={R[j].y} width="6" height={Math.max(2, R[j].h)} rx="2" fill={loadColor(sim.res[j].cap ? sim.res[j].v / sim.res[j].cap : 0)} />
          <text x={x1 + 12} y={lyR[j] - 2} className="kb-fl-n">{nm(j)}</text>
          <text x={x1 + 12} y={lyR[j] + 12} className="kb-fl-v">+{fmt.int(inflow[j])} · {fmt.pct(inflow[j] / tot)}</text></g>)}
        {R.lost && <g><rect x={x1} y={R.lost.y} width="6" height={Math.max(2, R.lost.h)} rx="2" fill={BRAND.silver} />
          <text x={x1 + 12} y={lyR.lost - 2} className="kb-fl-n">{W < 480 ? T.sc.lostShort : T.sc.lost}</text>
          <text x={x1 + 12} y={lyR.lost + 12} className="kb-fl-v">{fmt.int(lostT)} · {fmt.pct(lostT / tot)}</text></g>}
      </svg>
    </div>
  );
}

export default function Scenarios({ ctx }) {
  const { T, fmt, lang, sim, base, S, lanes, setLanes, par, setPar, rv, setRv, FULL, hour, dir, notify, track } = ctx;
  const [saved, setSaved] = useState(loadSaved);
  useEffect(() => { storeSaved(saved); }, [saved]);
  const H = sim[dir][hour], H0 = base[dir][hour];
  const cur = useMemo(() => kpis(sim), [sim]), b0 = useMemo(() => kpis(base), [base]);
  const nm = b => (lang === 'en' ? BR[b].en : BR[b].uk);
  const P = T.sc.p;
  const setL = (b, v) => setLanes(l => l.map((x, i) => (i === b ? v : x)));
  const setP = (k, v) => setPar(p => ({ ...p, [k]: v }));
  const done = key => () => track('scen_lever', { key });
  const preset = ([id, l, p]) => { setLanes(l ? [...l] : [...FULL]); setPar({ ...DEF_PAR, ...p }); buzz(12); track('scen_preset', { id }); };
  const isPreset = ([, l, p]) => (l || FULL).every((v, i) => v === lanes[i]) && Object.entries({ ...DEF_PAR, ...p }).every(([k, v]) => JSON.stringify(par[k]) === JSON.stringify(v));
  const winAll = par.win[0] === 0 && par.win[1] === 24;
  const tags = scenTags(ctx), closedNames = BR.map((B, i) => i).filter(i => lanes[i] === 0).map(i => `${nm(i)}: ${T.sc.closed}`);
  const name = [...closedNames, ...tags].slice(0, 3).join(', ') || T.sc.baseName;
  const save = () => {
    if (saved.length >= 4) { notify(T.sc.full, 'info'); return; }
    setSaved(s => [...s, { name, lanes: [...lanes], par: { ...par }, rv: rv.map(r => ({ ...r })), k: cur }]); buzz(10); track('scen_save'); notify(T.sc.saved);
  };
  const open = s => { setLanes([...s.lanes]); setPar({ ...DEF_PAR, ...s.par }); if (s.rv) setRv(s.rv.map(r => ({ ...r }))); buzz(8); track('scen_load'); };
  const copy = () => { try { navigator.clipboard.writeText(location.href).then(() => notify(T.sc.copied), () => notify(location.href, 'link')); } catch { notify(location.href, 'link'); } track('scen_link'); };
  const xs = BR.map((B, b) => ({ x: H.res[b].cap ? H.res[b].v / H.res[b].cap : null, x0: H0.res[b].cap ? H0.res[b].v / H0.res[b].cap : 0, v: H.res[b].v, v0: H0.res[b].v, ol: openLanes(S, b, hour) }));
  const xmax = Math.max(1.6, ...xs.map(o => o.x || 0), ...xs.map(o => o.x0)) * 1.04;
  const worst = xs.reduce((m, o, b) => (o.x != null && o.x > (m.x ?? -1) ? { x: o.x, b } : m), { x: null, b: -1 });
  const fx = v => (Number.isFinite(v) ? fmt.min(v) : T.mp.noRoad);
  const rowsK = [['a8', fx, 1], ['a18', fx, 1], ['delay', v => fmt.k(v), 1], ['lost', v => fmt.k(v), 1], ['maxQ', v => fmt.int(v), 1], ['x8', v => fmt.pct(v), 1]];
  const cols = [{ name: T.sc.baseName, k: b0, base: true }, ...saved.map((s, i) => ({ ...s, i })), ...(saved.some(s => s.name === name && JSON.stringify(s.lanes) === JSON.stringify(lanes) && JSON.stringify(s.par) === JSON.stringify(par)) ? [] : [{ name: T.sc.current, k: cur, cur: true }])];

  return (
    <>
      <TimeCtl ctx={ctx} />
      <div className="sm-chips kb-presets"><span className="sm-chips-label">{T.sc.presets}</span>
        {PRESETS.map(pr => <button key={pr[0]} type="button" className={'sm-chip sm' + (isPreset(pr) ? ' on' : '')} onClick={() => preset(pr)}>{T.sc.P[pr[0]]}</button>)}
      </div>

      <div className="grid kb-scen">
        <Panel title={T.sc.lanesTitle} sub={T.sc.lanesSub} className="kb-scen-par">
          <div className="kb-lanes">
            {BR.map((B, b) => {
              const v = lanes[b], c = v === 0 ? BRAND.slate : loadColor(xs[b].x ?? 0);
              return (
                <div key={B.id} className={'kb-lanerow' + (v === 0 ? ' off' : v < FULL[b] ? ' part' : '')} style={{ '--lc': c }}>
                  <Slider label={nm(b)} value={v} min={0} max={FULL[b]} step={1} on={v < FULL[b]} color={c} ticks={Array.from({ length: FULL[b] + 1 }, (_, i) => i)}
                    fmtV={x => (x === 0 ? T.sc.closed : `${x} ${T.sc.of} ${FULL[b]}${B.ded ? ' +1' : ''}`)} onChange={x => { setL(b, x); buzz(4); }} onDone={done('lanes')} />
                  <button type="button" className="icon-btn" aria-label={(v > 0 ? T.sc.close : T.sc.open) + ': ' + nm(b)} title={v > 0 ? T.sc.close : T.sc.open} onClick={() => { setL(b, v > 0 ? 0 : FULL[b]); buzz(v > 0 ? [12, 30, 12] : 8); track(v > 0 ? 'bridge_close' : 'bridge_open', { b: B.id, where: 'scen' }); }}>
                    <Icon name={v > 0 ? 'cut' : 'reset'} size={15} />
                  </button>
                </div>
              );
            })}
          </div>
          <h4 className="sm-h4">{T.sc.winTitle}</h4>
          <div className="kb-win2">
            <Slider label={T.sc.from} value={par.win[0]} min={0} max={23} step={1} fmtV={x => fmt.hour(x)} on={!winAll} onChange={x => setP('win', [x, x === par.win[1] % 24 ? (x + 1) % 24 || 24 : par.win[1]])} onDone={done('win')} />
            <Slider label={T.sc.to} value={par.win[1]} min={1} max={24} step={1} fmtV={x => (x === 24 ? '24:00' : fmt.hour(x))} on={!winAll} onChange={x => setP('win', [x % 24 === par.win[0] ? (x + 23) % 24 : par.win[0], x])} onDone={done('win')} />
          </div>
          <div className="sm-chips">
            {[['day', [0, 24]], ['night', [23, 5]], ['mid', [10, 16]]].map(([k, w]) => <button key={k} type="button" className={'sm-chip sm' + (par.win[0] === w[0] && par.win[1] === w[1] ? ' on' : '')} onClick={() => { setP('win', w); buzz(6); }}>{T.sc.winP[k]}</button>)}
          </div>
          <p className="note"><Icon name="clock" size={14} />{T.sc.winSub}</p>
          <h4 className="sm-h4">{T.sc.parTitle}</h4>
          <div className="sm-levers">
            <Slider label={P.demand[0]} sub={P.demand[1]} value={par.demand} min={0.5} max={1.5} step={0.05} fmtV={x => fmt.pct(x)} on={par.demand !== 1} onChange={x => { setP('demand', x); buzz(3); }} onDone={done('demand')} />
            <Slider label={P.stay[0]} sub={P.stay[1]} value={par.stay} min={0} max={1} step={0.05} fmtV={x => fmt.pct(x)} on={par.stay !== 1} onChange={x => { setP('stay', x); buzz(3); }} onDone={done('stay')} />
            <Slider label={P.kappa[0]} sub={P.kappa[1]} value={par.kappa} min={0} max={0.03} step={0.001} fmtV={x => `${fmt.h(x * 100)}% ${T.sc.perMin}`} on={par.kappa !== 0.01} onChange={x => { setP('kappa', x); buzz(3); }} onDone={done('kappa')} />
            <Slider label={P.capK[0]} sub={P.capK[1]} value={par.capK} min={0.5} max={1.2} step={0.05} fmtV={x => `${fmt.pct(x)} · ${fmt.int(1800 * x)}`} on={par.capK !== 1} onChange={x => { setP('capK', x); buzz(3); }} onDone={done('capK')} />
          </div>
        </Panel>

        <div className="side-stack">
          <div className="sm-stats two kb-two">
            <Stat icon="clock" label={`${T.sc.kAvg}, ${fmt.hour(hour)}`} value={H.avg} fmtV={fx} delta={Number.isFinite(H.avg) && Math.abs(H.avg - H0.avg) >= 0.5 ? fmt.minS(H.avg - H0.avg) : null} good={H.avg - H0.avg < 0.5} sub={Number.isFinite(H.avg) ? (Math.abs(H.avg - H0.avg) >= 0.5 ? T.sc.vsBase : T.sc.same) : T.mp.noRoadSub} accent />
            <Stat icon="warning" label={T.sc.kDelay} value={cur.delay} fmtV={v => fmt.k(v)} delta={Math.abs(cur.delay - b0.delay) >= 1 ? (cur.delay > b0.delay ? '+' : '') + fmt.k(cur.delay - b0.delay) : null} good={cur.delay <= b0.delay + 1} sub={Math.abs(cur.delay - b0.delay) >= 1 ? T.sc.vsBase : T.sc.same} />
            <Stat icon="train" label={T.sc.kLost} value={cur.lost} fmtV={v => fmt.k(v)} delta={cur.lost >= 1 ? fmt.pct(cur.lost / Math.max(1, daySummary(sim).total)) : null} good={cur.lost < 1} sub={T.mp.lostSub} />
            <Stat icon="span" label={`${T.sc.kMax}, ${fmt.hour(hour)}`} value={worst.x ?? 0} fmtV={v => fmt.pct(v)} delta={worst.b >= 0 ? nm(worst.b) : null} good={(worst.x ?? 0) <= 1} sub={T.dir[dir]} />
          </div>
          <Panel title={T.sc.growTitle} sub={`${T.sc.growSub}. ${T.dir[dir]}, ${fmt.hour(hour)}`}>
            <div className="kb-grow">
              {BR.map((B, b) => {
                const o = xs[b], dv = o.v - o.v0, c = o.x == null ? BRAND.slate : loadColor(o.x);
                return (
                  <div key={B.id} className={'kb-grow-row' + (o.x == null ? ' off' : '')}>
                    <span className="kb-grow-name">{nm(b)}<small>{o.ol === 0 ? T.sc.closed : o.ol < FULL[b] ? `${o.ol} ${T.sc.of} ${FULL[b]} ${T.pl.lanes(FULL[b])}` : `${FULL[b]} ${T.pl.lanes(FULL[b])}`}</small></span>
                    <span className="kb-grow-track">
                      <i className="b0" style={{ width: o.x0 / xmax * 100 + '%' }} />
                      {o.x != null && <i className="b1" style={{ width: o.x / xmax * 100 + '%', background: c, color: c }} />}
                      <b style={{ left: 1 / xmax * 100 + '%' }} />
                    </span>
                    <span className="kb-grow-val">
                      {o.x == null ? <em className="neg">−{fmt.int(o.v0)}</em> : <>{fmt.pct(o.x0)} → <b style={{ color: c }}>{fmt.pct(o.x)}</b></>}
                      <small className={o.x == null ? 'muted' : dv > 1 ? 'neg' : dv < -1 ? 'pos' : 'muted'}>{o.x == null ? T.sc.vph : `${dv > 0 ? '+' : dv < 0 ? '−' : ''}${fmt.int(Math.abs(dv))} ${T.sc.vph}`}</small>
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="note"><Icon name="info" size={14} />{T.sc.growNote}</p>
          </Panel>
          <Panel title={T.sc.flowTitle} sub={`${T.sc.flowSub}. ${T.dir[dir]}, ${fmt.hour(hour)}`}>
            <Flows r={H} T={T} fmt={fmt} lang={lang} sim={H} col={dir === 0 ? TO_R : TO_L} />
          </Panel>
        </div>
      </div>

      <div>
        <Panel title={T.sc.cmpTitle} sub={T.sc.cmpSub} aside={<div className="sm-chips">
          <button type="button" className="sm-chip sm" onClick={copy}><Icon name="link" size={13} />{T.sc.link}</button>
          <button type="button" className="sm-chip sm on" onClick={save} disabled={saved.length >= 4}><Icon name="save" size={13} />{T.sc.save}</button>
        </div>}>
          <div className="kb-cmp-wrap">
            <table className="kb-cmp">
              <thead><tr><th />{cols.map((c, i) => (
                <th key={i} className={c.cur ? 'cur' : c.base ? 'base' : ''}>
                  <span title={c.name}>{c.name}</span>
                  {c.i != null && <span className="kb-cmp-act">
                    <button type="button" onClick={() => open(c)} aria-label={T.sc.load + ': ' + c.name} title={T.sc.load}><Icon name="play" size={12} /></button>
                    <button type="button" onClick={() => { setSaved(s => s.filter((_, j) => j !== c.i)); buzz(6); }} aria-label={T.sc.del + ': ' + c.name} title={T.sc.del}><Icon name="x" size={12} /></button>
                  </span>}
                </th>))}</tr></thead>
              <tbody>{rowsK.map(([k, f], ri) => (
                <tr key={k}><th>{T.sc.rows[ri]}</th>{cols.map((c, i) => {
                  const v = c.k[k], v0 = b0[k], worse = Number.isFinite(v) && Number.isFinite(v0) ? v > v0 * 1.02 + 0.5 : !Number.isFinite(v);
                  return <td key={i} className={c.base ? 'base' : worse ? 'neg' : v < v0 * 0.98 - 0.5 ? 'pos' : ''}>{f(v)}</td>;
                })}</tr>
              ))}</tbody>
            </table>
          </div>
          <p className="note"><Icon name="info" size={14} />{T.sc.cmpNote}</p>
        </Panel>
      </div>
    </>
  );
}
