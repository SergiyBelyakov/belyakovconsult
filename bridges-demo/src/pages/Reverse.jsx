// Реверсний рух: поперечний переріз мосту зі смугами, що змінюють напрямок, розклад з вікнами, що перетягуються,
// доба на мосту (потік проти пропускної здатності в обидва боки) і виграш у затримках для мосту й міста
import { useMemo, useRef, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { BR } from '../model/graph.js';
import { REV_PRESETS, lanesAt, maxFlip, inWin, LANE_CAP } from '../model/bridges.js';
import { simulate, daySummary } from '../model/traffic.js';
import { useWidth } from '../../../sales-demo/src/charts.jsx';
import { Stat, buzz } from '../common.jsx';
import { BRAND, TO_R, TO_L } from '../colors.js';

function bridgeDay(sim, b) {
  let vh = 0, maxQ = 0, maxH = 0;
  for (let d = 0; d < 2; d++) for (let h = 0; h < 24; h++) {
    const r = sim[d][h].res[b];
    if (r.v > 0 && Number.isFinite(r.delay)) vh += r.v * r.delay / 60;
    if (r.Qe > maxQ) { maxQ = r.Qe; maxH = h; }
  }
  return { vh, maxQ, maxH };
}

// Поперечний переріз: ліворуч смуги на лівий берег, посередині окрема реверсна, праворуч на правий берег
function Deck({ B, r, win, onLane, T, openN = B.lanes[0] }) {
  const n = B.lanes[1] + B.ded + B.lanes[0], lw = 46, W = n * lw + 28, H = 150;
  const lanes = [], kk = Math.max(0, Math.min(r.k, openN - 1));
  for (let i = 0; i < B.lanes[1]; i++) { const j = B.lanes[1] - 1 - i, shut = j >= openN; lanes.push({ side: 'L', j, dir: shut ? -1 : win === 'am' && j < kk ? 0 : 1, flip: !shut && j < kk, shut }); }
  if (B.ded) lanes.push({ side: 'C', j: -1, dir: r.ded && openN > 0 ? (win === 'am' ? 0 : win === 'pm' ? 1 : -1) : -1, flip: true, ded: true });
  for (let i = 0; i < B.lanes[0]; i++) { const shut = i >= openN; lanes.push({ side: 'R', j: i, dir: shut ? -1 : win === 'pm' && i < kk ? 1 : 0, flip: !shut && i < kk, shut }); }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="kb-deck" role="group" aria-label={T.rv.deck}>
      <rect x="4" y="6" width={W - 8} height={H - 12} rx="14" className="kb-deck-bg" />
      {lanes.map((l, i) => {
        const x = 14 + i * lw, c = l.dir === 0 ? TO_R : l.dir === 1 ? TO_L : BRAND.slate;
        const clickable = !l.shut && (l.ded ? openN > 0 : l.j >= 0 && l.j < Math.min(maxFlip(B), openN - 1));
        return (
          <g key={i} transform={`translate(${x} 0)`} className={'kb-lane' + (l.flip ? ' flip' : '') + (clickable ? ' click' : '') + (l.dir < 0 ? ' shut' : '')} style={{ '--lc': c }}
            onClick={() => clickable && onLane(l)} role={clickable ? 'button' : undefined} tabIndex={clickable ? 0 : undefined}
            aria-label={`${T.rv.lane} ${i + 1}: ${l.dir === 0 ? T.rv.toR : l.dir === 1 ? T.rv.toL : T.rv.closedLane}${l.flip ? ', ' + T.rv.rev : ''}`}
            onKeyDown={e => { if (clickable && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onLane(l); } }}>
            <rect x="2" y="14" width={lw - 4} height={H - 28} rx="6" className="kb-lane-bg" />
            {l.dir >= 0 ? [0, 1, 2].map(k => (
              <path key={k} d={l.dir === 0 ? `M${lw / 2 - 8} ${46 + k * 30}l8 -10 8 10` : `M${lw / 2 - 8} ${36 + k * 30}l8 10 8 -10`} className="kb-arrow" style={{ animationDelay: (l.dir === 0 ? 2 - k : k) * 0.22 + 's' }} />
            )) : <path d={`M${lw / 2 - 9} ${H / 2 - 9}l18 18M${lw / 2 + 9} ${H / 2 - 9}l-18 18`} className="kb-lane-x" />}
            {l.flip && l.dir >= 0 && <text x={lw / 2} y={H - 20} textAnchor="middle" className="kb-lane-tag">R</text>}
            {i < n - 1 && <line x1={lw} x2={lw} y1="18" y2={H - 18} className={(lanes[i + 1].side !== l.side) ? 'kb-lane-mid' : 'kb-lane-sep'} />}
          </g>
        );
      })}
    </svg>
  );
}

// Розклад: дві смуги доби з вікнами, які можна тягнути за тіло чи край
function Schedule({ r, setR, T, fmt }) {
  const ref = useRef(null), W = useWidth(ref, 640), H = 64, hx = W / 24;
  const drag = useRef(null);
  const at = e => { const b = ref.current.getBoundingClientRect(); return Math.max(0, Math.min(24, (e.clientX - b.left) / hx)); };
  const down = (e, w, part) => { e.stopPropagation(); drag.current = { w, part, h0: at(e), win: [...r[w]] }; e.currentTarget.setPointerCapture(e.pointerId); buzz(5); };
  const move = e => {
    const g = drag.current; if (!g) return;
    const dh = Math.round(at(e) - g.h0); let [a, b] = g.win;
    if (g.part === 'body') { a += dh; b += dh; if (a < 0) { b -= a; a = 0; } if (b > 24) { a -= b - 24; b = 24; } }
    else if (g.part === 'a') a = Math.min(b - 1, Math.max(0, a + dh));
    else b = Math.max(a + 1, Math.min(24, b + dh));
    // ранкове вікно лишається перед вечірнім
    const other = g.w === 'am' ? r.pm : r.am;
    if (g.w === 'am' && b > other[0]) { const s = b - other[0]; b -= s; if (g.part === 'body') a -= s; }
    if (g.w === 'pm' && a < other[1]) { const s = other[1] - a; a += s; if (g.part === 'body') b += s; }
    if (a < 0 || b > 24 || a >= b) return;
    if (a !== r[g.w][0] || b !== r[g.w][1]) { setR({ ...r, [g.w]: [a, b] }); buzz(3); }
  };
  const up = () => { drag.current = null; };
  return (
    <div className="kb-sched" ref={ref}>
      <svg width={W} height={H + 22} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <rect x="0" y="14" width={W} height={H - 20} rx="8" className="kb-sched-bg" />
        {Array.from({ length: 25 }, (_, h) => <line key={h} x1={h * hx} x2={h * hx} y1="14" y2={H - 6} className={'kb-sched-tick' + (h % 6 ? '' : ' major')} />)}
        {[['am', TO_R, T.rv.toR], ['pm', TO_L, T.rv.toL]].map(([w, c, lab]) => {
          const [a, b] = r[w], x = a * hx, wd = (b - a) * hx;
          return (
            <g key={w} className="kb-win" style={{ '--wc': c }}>
              <rect x={x} y="14" width={wd} height={H - 20} rx="8" className="body" onPointerDown={e => down(e, w, 'body')} />
              <text x={x + wd / 2} y={H / 2 + 6} textAnchor="middle" className="lab">{wd > 96 ? `${fmt.hh(a)}:00-${fmt.hh(b)}:00` : wd > 38 ? `${a}-${b}` : a}</text>
              <rect x={x - 7} y="10" width="14" height={H - 12} rx="5" className="edge" onPointerDown={e => down(e, w, 'a')} />
              <rect x={x + wd - 7} y="10" width="14" height={H - 12} rx="5" className="edge" onPointerDown={e => down(e, w, 'b')} />
              <text x={x + wd / 2} y="9" textAnchor="middle" className="cap">{lab}</text>
            </g>
          );
        })}
        {[0, 6, 12, 18, 24].map(h => <text key={h} x={Math.min(W - 12, Math.max(10, h * hx))} y={H + 16} textAnchor="middle" className="kb-sched-h">{fmt.hh(h)}:00</text>)}
      </svg>
    </div>
  );
}

// Доба на мосту: угорі на правий берег, унизу на лівий
function DayChart({ sim, simNone, b, rv, T, fmt }) {
  const ref = useRef(null), W = useWidth(ref, 760), H = 300, mid = H / 2, pad = 30;
  const [hv, setHv] = useState(null);
  const B = BR[b];
  const rows = Array.from({ length: 24 }, (_, h) => [0, 1].map(d => ({ v: sim[d][h].res[b].v, cap: sim[d][h].res[b].cap, q: sim[d][h].res[b].Qe, delay: sim[d][h].res[b].delay, cap0: B.lanes[d] * LANE_CAP })));
  const max = Math.max(...rows.flat().map(x => Math.max(x.v, x.cap, x.cap0)), 1) * 1.08;
  const x = h => pad + h * (W - pad - 8) / 24, ys = (v, d) => (d === 0 ? mid - v / max * (mid - 10) : mid + v / max * (mid - 10));
  const step = (key, d) => rows.map((r, h) => `${h ? 'L' : 'M'}${x(h)} ${ys(r[d][key], d)}H${x(h + 1)}`).join('');
  const area = (key, d) => step(key, d) + `L${x(24)} ${mid}L${x(0)} ${mid}Z`;
  const over = d => rows.map((r, h) => { const o = r[d]; if (o.v <= o.cap + 1) return null; return <rect key={h} x={x(h)} y={Math.min(ys(o.v, d), ys(o.cap, d))} width={x(h + 1) - x(h)} height={Math.abs(ys(o.v, d) - ys(o.cap, d))} className="kb-over" />; });
  return (
    <div className="kb-day" ref={ref} onPointerLeave={() => setHv(null)}>
      <svg width={W} height={H} role="img" aria-label={T.rv.chart}
        onPointerMove={e => { const bb = ref.current.getBoundingClientRect(), h = Math.floor((e.clientX - bb.left - pad) / ((W - pad - 8) / 24)); setHv(h >= 0 && h < 24 ? h : null); }}>
        {[0, 1].map(d => <path key={'a' + d} d={area('v', d)} className="kb-day-area" style={{ '--dc': d === 0 ? TO_R : TO_L }} />)}
        {over(0)}{over(1)}
        {[0, 1].map(d => <path key={'n' + d} d={step('cap0', d)} className="kb-day-cap0" />)}
        {[0, 1].map(d => <path key={'c' + d} d={step('cap', d)} className="kb-day-cap" />)}
        <line x1={pad} x2={W - 8} y1={mid} y2={mid} className="kb-day-axis" />
        {[0, 6, 12, 18, 24].map(h => <text key={h} x={x(h)} y={mid + 4} dx={h === 0 ? 2 : 0} textAnchor={h === 0 ? 'start' : 'middle'} className="kb-day-h">{h === 0 ? '' : fmt.hh(h)}</text>)}
        <text x={pad} y="14" className="kb-day-lab" fill={TO_R}>↑ {T.rv.toR}</text>
        <text x={pad} y={H - 4} className="kb-day-lab" fill={TO_L}>↓ {T.rv.toL}</text>
        {hv != null && <rect x={x(hv)} y="0" width={x(hv + 1) - x(hv)} height={H} className="kb-day-hv" />}
      </svg>
      {hv != null && (
        <div className="sm-tip" style={hv > 14 ? { right: W - x(hv) + 8, top: 20 } : { left: x(hv + 1) + 8, top: 20 }}>
          <b>{fmt.hour(hv)}-{fmt.hour(hv + 1)}</b>
          {[0, 1].map(d => { const o = rows[hv][d]; return <span key={d} style={{ color: d === 0 ? TO_R : TO_L }}>{d === 0 ? '↑' : '↓'} {fmt.int(o.v)} / {fmt.int(o.cap)} · {o.delay > 0.5 ? '+' + fmt.min(o.delay) : fmt.pct(o.cap ? o.v / o.cap : 0)}</span>; })}
        </div>
      )}
      <div className="sm-legend static">
        <span style={{ '--lc': TO_R }}><i className="area" />{T.rv.flow}</span>
        <span style={{ '--lc': BRAND.white }}><i />{T.rv.cap}</span>
        <span style={{ '--lc': BRAND.silver }}><i className="dash" />{T.rv.capNo}</span>
        <span style={{ '--lc': BRAND.coral }}><i className="area" />{T.rv.queue.split(',')[0]}</span>
      </div>
    </div>
  );
}

export default function Reverse({ ctx }) {
  const { T, fmt, lang, sim, base, open, lanes, par, rv, setRv, track } = ctx;
  const [b, setB] = useState(3);
  const [win, setWin] = useState('am');
  const B = BR[b], r = rv[b];
  const sKey = JSON.stringify([lanes, par]);
  const simNone = useMemo(() => simulate({ lanes, rv: REV_PRESETS.none(), par }, base), [sKey]);
  const setR = nr => { setRv(all => all.map((x, i) => (i === b ? nr : x))); };
  const onLane = l => {
    if (l.ded) { setR({ ...r, ded: r.ded ? 0 : 1 }); buzz(10); track('rev_lane', { b: B.id, ded: 1 }); return; }
    const k = r.k >= l.j + 1 ? l.j : Math.min(maxFlip(B), l.j + 1);
    setR({ ...r, k }); buzz(10); track('rev_lane', { b: B.id, k });
  };
  const preset = p => { setRv(REV_PRESETS[p]()); buzz(12); track('rev_preset', { p }); };
  const cur = bridgeDay(sim, b), none = bridgeDay(simNone, b);
  const S = daySummary(sim), S0 = daySummary(simNone);
  const nmL = i => (lang === 'en' ? BR[i].enL : BR[i].ukL);
  const lnAm = lanesAt(B, r, r.am[0], lanes[b]), lnPm = lanesAt(B, r, r.pm[0], lanes[b]), lnOff = lanesAt(B, r, Array.from({ length: 24 }, (_, h) => h).find(h => !inWin(h, r.am) && !inWin(h, r.pm)) ?? 3, lanes[b]);
  const anyRev = r.k > 0 || (B.ded && r.ded);

  return (
    <>
      <div className="sm-chips kb-brpick"><span className="sm-chips-label">{T.rv.pick}</span>
        {BR.map((x, i) => {
          const on = rv[i].k > 0 || (x.ded && rv[i].ded);
          return <button key={x.id} type="button" className={'sm-chip' + (i === b ? ' on' : '')} onClick={() => { setB(i); buzz(6); }} disabled={!open[i]}><i style={{ background: on ? BRAND.ruby : BRAND.slate }} />{lang === 'en' ? x.en : x.uk}<b>{x.lanes[0]}+{x.lanes[1]}{x.ded ? '+1' : ''}</b></button>;
        })}
      </div>
      <div className="sm-presets">
        {['city', 'none', 'max'].map(p => <button key={p} type="button" className="sm-chip" onClick={() => preset(p)}><Icon name={p === 'none' ? 'reset' : p === 'max' ? 'bolt' : 'lanes'} size={14} />{T.rv.presets[p]}</button>)}
      </div>

      <div className="grid sm-two">
        <Panel title={`${T.rv.deck}: ${nmL(b)}`} sub={T.rv.deckSub}>
          <div className="kb-wintabs" role="tablist">
            {['am', 'pm', 'off'].map(w => (
              <button key={w} type="button" role="tab" aria-selected={win === w} className={'kb-wintab' + (win === w ? ' on' : '')} onClick={() => setWin(w)} style={{ '--wc': w === 'am' ? TO_R : w === 'pm' ? TO_L : BRAND.silver }}>
                {T.rv.win[w]}<small>{w === 'off' ? '' : `${fmt.hh(r[w][0])}:00-${fmt.hh(r[w][1])}:00`}</small>
              </button>
            ))}
          </div>
          <Deck B={B} r={r} win={win} onLane={onLane} T={T} openN={lanes[b]} />
          <div className="kb-lanesum">
            {[['am', lnAm], ['pm', lnPm], ['off', lnOff]].map(([w, ln]) => (
              <span key={w} className={win === w ? 'on' : ''}><small>{T.rv.win[w]}</small><b style={{ color: TO_R }}>↑ {ln[0]}</b><b style={{ color: TO_L }}>↓ {ln[1]}</b></span>
            ))}
          </div>
          <div className="kb-revctl">
            {B.ded ? <label className="kb-switch"><input type="checkbox" checked={!!r.ded} onChange={() => onLane({ ded: true })} /><span />{T.rv.ded}</label> : null}
            <div className="kb-stepper"><span>{T.rv.flip}</span>
              <button type="button" className="icon-btn" disabled={r.k <= 0} onClick={() => { setR({ ...r, k: r.k - 1 }); buzz(6); }} aria-label="−"><Icon name="minus" size={14} /></button>
              <b>{r.k}</b>
              <button type="button" className="icon-btn" disabled={r.k >= maxFlip(B)} onClick={() => { setR({ ...r, k: r.k + 1 }); buzz(6); }} aria-label="+"><Icon name="plus" size={14} /></button>
            </div>
          </div>
          {r.k > 0 && Math.min(B.lanes[0], B.lanes[1]) - r.k === 1 && <p className="note"><Icon name="warning" size={14} />{T.rv.noFlip}</p>}
          <h4 className="sm-h4">{T.rv.schedule}</h4>
          <Schedule r={r} setR={nr => { setR(nr); }} T={T} fmt={fmt} />
          <p className="note"><Icon name="hand" size={14} />{T.rv.scheduleSub}</p>
        </Panel>
        <div className="side-stack">
          <div className="sm-stats two kb-two">
            <Stat icon="clock" label={T.rv.kBridge} value={cur.vh} fmtV={v => fmt.k(v)} delta={(cur.vh - none.vh <= 0 ? '' : '+') + fmt.k(cur.vh - none.vh) + ' ' + T.rv.vh} good={cur.vh <= none.vh + 1} sub={T.rv.vsNone} accent={anyRev} />
            <Stat icon="span" label={T.rv.kCity} value={S.delayVH} fmtV={v => fmt.k(v)} delta={(S.delayVH - S0.delayVH <= 0 ? '' : '+') + fmt.k(S.delayVH - S0.delayVH) + ' ' + T.rv.vh} good={S.delayVH <= S0.delayVH + 1} sub={T.rv.vsNone} />
            <Stat icon="warning" label={T.rv.kQ} value={cur.maxQ} fmtV={v => fmt.int(v) + ' ' + T.rv.veh} delta={fmt.hour(cur.maxH)} sub={`${T.rv.capNo}: ${fmt.int(none.maxQ)}`} />
            <Stat icon="train" label={T.rv.kLost} value={S.lost} fmtV={v => fmt.k(v)} delta={fmt.signed(S.lost - S0.lost)} good={S.lost <= S0.lost + 1} sub={T.rv.vsNone} />
          </div>
          <Panel title={`${T.rv.chart}: ${nmL(b)}`} sub={T.rv.chartSub}>
            <DayChart sim={sim} simNone={simNone} b={b} rv={rv} T={T} fmt={fmt} />
          </Panel>
        </div>
      </div>
    </>
  );
}
