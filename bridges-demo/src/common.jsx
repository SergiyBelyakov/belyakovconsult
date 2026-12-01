// Спільне для сторінок: картка показника, маршрути через кожен міст, шкала доби з відтворенням
import { useEffect, useRef, useState } from 'react';
import { BR, pathTo, NX, NY } from './model/graph.js';
import { BANK_F } from './model/traffic.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Num, useWidth } from '../../sales-demo/src/charts.jsx';
import { BRAND, TO_R, TO_L } from './colors.js';
import { DEF_PAR } from './model/traffic.js';

export const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* немає вібрації */ } };

export function Stat({ label, value, fmtV, delta, good, sub, accent, icon }) {
  return (
    <div className={'sm-stat glass' + (accent ? ' accent' : '')}>
      <span className="sm-stat-label">{icon && <Icon name={icon} size={14} />}{label}</span>
      <Num value={value} fmt={fmtV} className="sm-stat-value" />
      <span className="sm-stat-foot">
        {delta != null && <span className={good == null ? 'muted' : good ? 'pos' : 'neg'}>{delta}</span>}
        {sub && <span className="sm-stat-sub">{sub}</span>}
      </span>
    </div>
  );
}

// Варіанти маршруту між вузлом лівого берега L і правого R через кожен міст у годину h і напрямку dir
export function routeOptions(pins, h, dir, simH, open, withPts = 3) {
  const [L, R] = pins, f = BANK_F[h];
  const opts = BR.map((B, b) => {
    const r = simH.res[b], ok = open[b] && Number.isFinite(r.C);
    const tL = B.DL[L] * f / 60, tR = B.DR[R] * f / 60;
    return { b, ok, time: ok ? tL + tR + r.C : Infinity, tA: dir === 0 ? tL : tR, tBr: r.C, tB: dir === 0 ? tR : tL, delay: r.delay, freeBr: B.t0 / 60 };
  });
  const order = [...opts].sort((a, b) => a.time - b.time);
  order.forEach((o, i) => {
    o.rank = i; o.best = i === 0 && o.ok;
    if (i < withPts || !o.ok) Object.assign(o, routeGeom(o.b, L, R, dir));
  });
  return order;
}
export function routeGeom(b, L, R, dir) {
  const B = BR[b], a = pathTo(L, B.PL), c = pathTo(R, B.PR);
  const mid = B.manual ? B.geo[0].slice().reverse() : [[NX[B.nL], NY[B.nL]], [NX[B.nR], NY[B.nR]]];
  const pts = [...a.pts, ...mid, ...c.pts.slice().reverse()];
  return { pts: dir === 0 ? pts : pts.reverse(), km: (a.len + B.len + c.len) / 1000 };
}

// Шкала доби: стовпці середнього часу поїздки за годинами (сценарій і сіра база), вибір години, відтворення
export function HourBar({ values, base, hour, setHour, T, fmt, onPlay }) {
  const ref = useRef(null), W = useWidth(ref, 700), H = 74;
  const [play, setPlay] = useState(false);
  const drag = useRef(false);
  const max = Math.max(...values.filter(Number.isFinite), ...base.filter(Number.isFinite), 1);
  const bw = W / 24;
  useEffect(() => {
    if (!play) return undefined;
    const id = setInterval(() => setHour(h => (h >= 23 ? 5 : h + 1)), 850);
    return () => clearInterval(id);
  }, [play]);
  const pick = e => { const r = ref.current.getBoundingClientRect(), h = Math.max(0, Math.min(23, Math.floor((e.clientX - r.left) / bw))); setHour(h); };
  return (
    <div className="kb-hours">
      <button type="button" className={'kb-play' + (play ? ' on' : '')} onClick={() => { setPlay(p => !p); if (!play && onPlay) onPlay(); }} aria-label={play ? T.mp.pause : T.mp.play} title={play ? T.mp.pause : T.mp.play}>
        <Icon name={play ? 'pause' : 'play'} size={16} />
      </button>
      <div className="kb-hours-plot" ref={ref}
        onPointerDown={e => { drag.current = true; setPlay(false); e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
        onPointerMove={e => { if (drag.current) pick(e); }} onPointerUp={() => { drag.current = false; }}
        role="slider" aria-label={T.mp.hour} aria-valuemin={0} aria-valuemax={23} aria-valuenow={hour} aria-valuetext={fmt.hour(hour)} tabIndex={0}
        onKeyDown={e => { if (e.key === 'ArrowRight') setHour(h => Math.min(23, h + 1)); if (e.key === 'ArrowLeft') setHour(h => Math.max(0, h - 1)); }}>
        <svg width={W} height={H + 18}>
          {values.map((v, h) => {
            const hb = Number.isFinite(base[h]) ? base[h] / max * H : 0, hv = Number.isFinite(v) ? Math.min(H, v / max * H) : H, over = !Number.isFinite(v) || v > base[h] * 1.15;
            return (
              <g key={h} transform={`translate(${h * bw} 0)`} className={'kb-hb' + (h === hour ? ' on' : '')}>
                <rect x={bw * 0.18} y={H - hb} width={bw * 0.64} height={hb} rx="2" className="base" />
                <rect x={bw * 0.3} y={H - hv} width={bw * 0.4} height={hv} rx="2" fill={over ? BRAND.coral : h === hour ? BRAND.ruby : BRAND.cyan} className="cur" />
                {(h % 3 === 0 || h === hour) && <text x={bw / 2} y={H + 14} textAnchor="middle" className={h === hour ? 'on' : ''}>{fmt.hh(h)}</text>}
              </g>
            );
          })}
          <rect x={hour * bw} y="0" width={bw} height={H} className="kb-hb-sel" />
        </svg>
      </div>
    </div>
  );
}

// Напрямок і година зі шкалою доби (спільне для карти й сценаріїв)
export function TimeCtl({ ctx }) {
  const { T, fmt, sim, base, hour, setHour, dir, setDir, track } = ctx;
  return (
    <div className="kb-ctl glass">
      <div className="kb-dir" role="radiogroup" aria-label={T.mp.hour}>
        {[0, 1].map(d => (
          <button key={d} type="button" role="radio" aria-checked={dir === d} className={'kb-dir-btn' + (dir === d ? ' on' : '')} style={{ '--dc': d === 0 ? TO_R : TO_L }} onClick={() => { setDir(d); setHour(d === 0 ? 8 : 18); buzz(8); track('dir', { d }); }}>
            <Icon name="swap" size={15} /><span>{T.dir[d]}</span>
          </button>
        ))}
      </div>
      <div className="kb-hourlab"><span className="sm-chips-label">{T.mp.hour}</span><b>{fmt.hour(hour)}</b><small>{T.mp.dayBar}</small></div>
      <HourBar values={sim[dir].map(r => r.avg)} base={base[dir].map(r => r.avg)} hour={hour} setHour={setHour} T={T} fmt={fmt} onPlay={() => track('play')} />
    </div>
  );
}

// Підпис сценарію: що змінено проти базового дня, з переходом на сторінку сценаріїв
export function scenTags(ctx) {
  const { T, fmt, lang, lanes, par, FULL } = ctx, out = [];
  lanes.forEach((v, i) => { if (v > 0 && v < FULL[i]) out.push(`${lang === 'en' ? BR[i].en : BR[i].uk} ${v}/${FULL[i]}`); });
  if (par.demand !== DEF_PAR.demand) out.push(`${T.sc.p.demand[0]} ${fmt.pct(par.demand)}`);
  if (par.stay !== DEF_PAR.stay) out.push(`${T.sc.p.stay[0]} ${fmt.pct(par.stay)}`);
  if (par.kappa !== DEF_PAR.kappa) out.push(`${T.sc.p.kappa[0]} ${fmt.h(par.kappa * 100)}%`);
  if (par.capK !== DEF_PAR.capK) out.push(`${T.sc.p.capK[0]} ${fmt.pct(par.capK)}`);
  if (!(par.win[0] === 0 && par.win[1] === 24) && lanes.some((v, i) => v < FULL[i])) out.push(`${T.sc.win} ${fmt.hh(par.win[0])}:00-${par.win[1] === 24 ? '24' : fmt.hh(par.win[1])}:00`);
  return out;
}
export function ScenBadge({ ctx }) {
  const tags = scenTags(ctx);
  if (!tags.length) return null;
  return (
    <div className="kb-scen-badge">
      <Icon name="sliders" size={15} /><span className="sm-chips-label">{ctx.T.sc.badge}</span>
      {tags.map(t => <span key={t} className="tag">{t}</span>)}
      <button type="button" className="sm-chip sm" onClick={() => ctx.go('scen')}>{ctx.T.sc.edit}</button>
    </div>
  );
}
