// Огляд: анімована бульбашкова діаграма 1990-2024, головні числа і висновки дослідження.
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Num, reduced } from '../../../sales-demo/src/charts.jsx';
import { BubbleChart, yearAt } from '../charts.jsx';
import { WorldPanel } from '../worldmap.jsx';
import { D, N, REG_COL, UKR, MAIN, REG, cName, buzz } from '../common.jsx';

export default function Story({ ctx }) {
  const { T, fmt, lang, sel, setSel, go, track } = ctx;
  const F = D.panel.years.length;
  const [t, setT] = useState(reduced() ? F - 1 : 0);
  const [play, setPlay] = useState(!reduced());
  const [curve, setCurve] = useState(true);
  const [trails, setTrails] = useState(true);
  const [focus, setFocus] = useState(null);
  const raf = useRef(0), last = useRef(0), started = useRef(false);
  useEffect(() => {
    if (!play) return undefined;
    last.current = performance.now();
    const step = now => {
      const dt = Math.min(0.05, (now - last.current) / 1000); last.current = now;
      setT(prev => {
        const f0 = Math.floor(prev), Y = D.panel.years;
        const span = f0 < F - 1 ? Y[f0 + 1] - Y[f0] : 1;
        const nx = prev + (dt * 5.2) / span;   // ~5 років на секунду
        if (nx >= F - 1) { setPlay(false); return F - 1; }
        return nx;
      });
      raf.current = requestAnimationFrame(step);
    };
    const delay = started.current ? 0 : 700; started.current = true;
    const to = setTimeout(() => { raf.current = requestAnimationFrame(step); }, delay);
    return () => { clearTimeout(to); cancelAnimationFrame(raf.current); };
  }, [play]);
  const toggle = () => { buzz(); if (!play && t >= F - 1) setT(0); setPlay(!play); track('play', { on: !play }); };

  const le24 = D.X.LE.map((v, i) => [v, i]).filter(p => p[0] != null).sort((a, b) => a[0] - b[0]);
  const lo = le24[0], hi = le24[le24.length - 1];
  const W0 = D.world['1990'], W1 = D.world['2024'];
  const P0 = D.preston[0], P1 = D.preston[F - 1];
  const kd0 = D.kde.rows.find(r => r.y === 1990), kd1 = D.kde.rows.find(r => r.y === 2024);
  const pick = i => { setSel(i); track('pick', { c: D.countries[i].id, where: 'bubbles' }); };
  const neg = []; for (let i = 0; i < N; i++) if (REG.inb[i] && REG.resid[i] != null) neg.push([i, REG.resid[i]]);
  neg.sort((a, b) => a[1] - b[1]);

  const findings = [
    { id: 'regression', icon: 'target', n: fmt.num(D.reg.models[0].r2 * 100, 0) + '%', t: T.f1t, d: T.f1d(fmt.num(D.reg.models[0].r2 * 100, 0), fmt.num(Math.log(2) * D.reg.models[0].coefs[1].b, 1)) },
    { id: 'trends', icon: 'pulse', n: fmt.signed(P1.at10k - P0.at10k, 1), t: T.f2t, d: T.f2d(fmt.num(P0.at10k, 1), fmt.num(P1.at10k, 1)) },
    { id: 'trends', icon: 'layers', n: `${fmt.num(kd0.p90 - kd0.p10, 0)} → ${fmt.num(kd1.p90 - kd1.p10, 0)}`, t: T.f3t, d: T.f3d },
    { id: 'clusters', icon: 'grid', n: '5', t: T.f4t, d: T.f4d },
    { id: 'regression', icon: 'warning', n: fmt.signed(neg[0][1], 0), t: T.f5t, d: T.f5d(cName(neg[0][0], lang), cName(neg[1][0], lang), cName(neg[2][0], lang)) },
    { id: 'country', icon: 'flag', n: fmt.num(D.X.LE[UKR], 1), t: T.f6t, d: T.f6d(fmt.usd(D.X.GDP[UKR]), fmt.num(REG.pred[UKR], 1)) },
  ];

  return (
    <>
      <div className="wb-kpis">
        <div className="wb-kpi glass"><span>{T.k1}</span><b><Num value={hi[0] - lo[0]} fmt={v => fmt.num(v, 1)} /></b><small>{T.k1s(cName(hi[1], lang), fmt.num(hi[0], 1), cName(lo[1], lang), fmt.num(lo[0], 1))}</small></div>
        <div className="wb-kpi glass"><span>{T.k2}</span><b>{fmt.num(W0.wle, 1)} → <em><Num value={W1.wle} fmt={v => fmt.num(v, 1)} /></em></b><small>{T.k2s}</small></div>
        <div className="wb-kpi glass"><span>{T.k3}</span><b>{fmt.num(W0.gdp / 1000, 1)} → <em>{fmt.num(W1.gdp / 1000, 1)}</em></b><small>{T.k3s(fmt.signed((W1.gdp / W0.gdp - 1) * 100, 0))}</small></div>
        <div className="wb-kpi glass"><span>{T.k4}</span><b>{fmt.num(P0.gini, 2)} → <em>{fmt.num(P1.gini, 2)}</em></b><small>{T.k4s}</small></div>
        <div className="wb-kpi glass ruby"><span>{T.k5}</span><b><Num value={MAIN.r2 * 100} fmt={v => fmt.num(v, 0) + '%'} /></b><small>{T.k5s}</small></div>
      </div>

      <Panel title={T.bubTitle} sub={T.bubSub} className="wb-bubpanel" aside={
        <div className="wb-ctl">
          <button type="button" className={'wb-tog' + (curve ? ' on' : '')} onClick={() => setCurve(!curve)}><i />{T.curve}</button>
          <button type="button" className={'wb-tog' + (trails ? ' on' : '')} onClick={() => setTrails(!trails)}><i />{T.trails}</button>
        </div>
      }>
        <div className="wb-legend" role="group" aria-label={T.regions}>
          {T.regShort.map((r, g) => (
            <button type="button" key={g} className={focus === g ? 'on' : focus != null ? 'off' : ''} onClick={() => setFocus(focus === g ? null : g)} style={{ '--c': REG_COL[g] }}><i />{r}</button>
          ))}
        </div>
        <BubbleChart t={t} sel={[sel]} onPick={pick} focusReg={focus} showCurve={curve} showTrails={trails} lang={lang} T={T} fmt={fmt} height={ctx.narrow ? 380 : 500} />
        <div className="wb-player">
          <button type="button" className="wb-play" onClick={toggle} aria-label={play ? T.pause : T.play}><Icon name={play ? 'pause' : 'play'} size={18} /></button>
          <div className="wb-scrub">
            <input type="range" min={0} max={F - 1} step={0.01} value={t} aria-label={T.yearSlider} style={{ '--p': (t / (F - 1)) * 100 + '%' }}
              onChange={e => { setPlay(false); setT(+e.target.value); }} onPointerUp={e => { const v = Math.round(+e.target.value); setT(v); track('year', { y: D.panel.years[v] }); }} />
            <div className="wb-scrub-ticks">{D.panel.years.map((y, f) => <button type="button" key={y} style={{ left: (f / (F - 1)) * 100 + '%' }} className={Math.round(t) === f ? 'on' : ''} onClick={() => { setPlay(false); setT(f); }}>{y}</button>)}</div>
          </div>
          <span className="wb-year">{yearAt(t)}</span>
        </div>
        <p className="wb-note">{T.bubNote}</p>
      </Panel>

      <WorldPanel ctx={ctx} />

      <div className="wb-findings">
        {findings.map((f, j) => (
          <button type="button" key={j} className="wb-find glass" onClick={() => { go(f.id); track('finding', { n: j + 1 }); }}>
            <span className="wb-find-ic"><Icon name={f.icon} size={18} /></span>
            <b className="wb-find-n">{f.n}</b>
            <strong>{f.t}</strong>
            <p>{f.d}</p>
            <span className="wb-find-go">{T.open}<Icon name="arrowRight" size={14} /></span>
          </button>
        ))}
      </div>
    </>
  );
}
