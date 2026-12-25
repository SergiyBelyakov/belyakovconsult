// Огляд: головні числа, карта потоків допомоги до Києва за роками, групи донорів 2005-2025 і висновки дослідження.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { StackCols, Legend, HBars, Player, Num, reduced } from '../charts.jsx';
import { FlowMap, fitView } from '../maps.jsx';
import { D, YEARS, LAST, WAR, yi, sumYears, GROUPS, GROUP_COL, DON, DIX, groupOf, seq, REC, UKR_R, RK_NAMES, buzz } from '../common.jsx';

const MAXV = Math.max(...DON.filter(d => d.xy).flatMap(d => d.q.map(v => v || 0)));
const EUROPE = (() => {
  const pts = DON.filter(d => d.xy && d.dist < 2700).map(d => d.xy).concat([D.kyiv]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return fitView([Math.min(...xs) - 14, Math.min(...ys) - 14, Math.max(...xs) + 14, Math.max(...ys) + 12]);
})();
const NORTH = fitView([90, 12, 960, 240]);

export default function Story({ ctx }) {
  const { T, fmt, lang, go, track, openDonor, narrow } = ctx;
  const U = D.ukr, k25 = yi(LAST), k21 = yi(2021), k22 = yi(2022), k24 = yi(2024);
  const [year, setYear] = useState(reduced() ? LAST : 2005);
  const [play, setPlay] = useState(!reduced());
  const [share, setShare] = useState(false);
  const [hidden, setHidden] = useState({});
  const [focus, setFocus] = useState(null);
  const [mapView, setMapView] = useState('north');
  const timer = useRef(0), started = useRef(false);
  useEffect(() => {
    if (!play) return undefined;
    const tick = () => setYear(y => { if (y >= LAST) { setPlay(false); return LAST; } return y + 1; });
    const delay = started.current ? 0 : 900; started.current = true;
    const to = setTimeout(() => { tick(); timer.current = setInterval(tick, 720); }, delay);
    return () => { clearTimeout(to); clearInterval(timer.current); };
  }, [play]);
  const toggle = () => { buzz(); if (!play && year >= LAST) setYear(YEARS[0]); setPlay(!play); track('play', { on: !play }); };

  const k = yi(year);
  const totalY = U.total[k];
  const flows = useMemo(() => DON.filter(d => d.xy).map(d => ({ id: d.id, xy: d.xy, v: Math.max(0, d.q[k] || 0), color: GROUP_COL[groupOf(d)] })), [k]);
  const byId = Object.fromEntries(DON.map(d => [d.id, d]));
  const vmax = Math.max(1, ...DON.filter(d => d.kind === 'country').map(d => d.q[k] || 0));
  const fill = id => { const d = byId[id]; const v = d ? d.q[k] : null; return d && d.kind === 'country' && v > 0 ? seq(Math.log10(1 + v) / Math.log10(1 + vmax), '#22D3EE') : null; };
  const tipOf = id => {
    const d = byId[id]; if (!d) return null;
    const v = d.q[k] || 0;
    return { title: `${d[lang]} · ${year}`, rows: [{ label: T.odaNet, value: fmt.money(v), color: GROUP_COL[groupOf(d)] }, { label: T.ofUkraine, value: fmt.pct((Math.max(0, v) / totalY) * 100, 1) }], note: T.clickProfile };
  };
  const top = DON.filter(d => (d.q[k] || 0) > 0).sort((a, b) => b.q[k] - a.q[k]).slice(0, 8);

  const total25 = U.total[k25], war = sumYears(U.total, WAR);
  const loan25 = (U.loans[k25] / U.gross[k25]) * 100, loan22 = (U.loans[k22] / U.gross[k22]) * 100;
  const eu25 = (D.grp.EUI[k25] / total25) * 100, eu22 = (D.grp.EUI[k22] / U.total[k22]) * 100;
  const usaChg = (D.grp.USA[k25] / D.grp.USA[k24] - 1) * 100;
  const gbs25 = D.sectors.groups.find(g => g.id === 'gbs');
  const gbsShare = (gbs25.v[gbs25.v.length - 1] / D.sectors.total[D.sectors.total.length - 1]) * 100;
  const P = D.rprof, iu = P.ids.indexOf(UKR_R), cu = P.cl[iu];
  const hist = D.episodes.filter(e => e.id !== 'UKR' && e.r10 != null);
  const below = hist.filter(e => e.r10 < 0.5).length;

  const findings = [
    { id: 'trends', icon: 'pulse', n: fmt.times(U.total[k22] / U.total[k21]), t: T.f1t, d: T.f1d(fmt.money(U.total[k21]), fmt.money(U.total[k22]), fmt.money(total25)) },
    { id: 'donors', icon: 'users', n: fmt.pct(eu25, 0), t: T.f2t, d: T.f2d(fmt.pct(eu22, 0), fmt.pct(eu25, 0), fmt.money(D.grp.USA[k24]), fmt.money(D.grp.USA[k25]), fmt.signed(usaChg, 0)) },
    { id: 'forms', icon: 'coins', n: fmt.pct(loan25, 0), t: T.f3t, d: T.f3d(fmt.pct(loan22, 0), fmt.pct(loan25, 0)) },
    { id: 'sectors', icon: 'grid', n: fmt.pct(gbsShare, 0), t: T.f4t, d: T.f4d(fmt.pct(gbsShare, 0)) },
    { id: 'compare', icon: 'layers', n: fmt.pct(P.x[iu][P.feat.indexOf('budget')] * 100, 0), t: T.f5t, d: T.f5d(fmt.pct(P.x[iu][P.feat.indexOf('budget')] * 100, 0), P.ids.length, RK_NAMES[lang][cu], P.nn.slice(0, 3).map(i => REC[i][lang]).join(', ')) },
    { id: 'compare', icon: 'surge', n: `${below} / ${hist.length}`, t: T.f6t, d: T.f6d(below, hist.length) },
  ];
  const grpItems = GROUPS.map(g => ({ id: g, label: T.grp[g], color: GROUP_COL[g] }));

  return (
    <>
      <div className="oa-kpis">
        <div className="oa-kpi glass ruby"><span>{T.k1(LAST)}</span><b><Num value={total25} fmt={v => fmt.money(v)} /></b><small>{T.k1s(fmt.times(total25 / U.total[k21]), D.meta.base)}</small></div>
        <div className="oa-kpi glass"><span>{T.k2}</span><b><Num value={U.share[k25]} fmt={v => fmt.pct(v, 1)} /></b><small>{T.k2s(U.rank[k25], YEARS[U.rank.findIndex((r, j) => r === 1 && U.rank.slice(j).every(q => q === 1))])}</small></div>
        <div className="oa-kpi glass"><span>{T.k3}</span><b><Num value={war} fmt={v => fmt.money(v)} /></b><small>{T.k3s(D.meta.base)}</small></div>
        <div className="oa-kpi glass"><span>{T.k4(LAST)}</span><b>{fmt.pct(loan22, 0)} → <em>{fmt.pct(loan25, 0)}</em></b><small>{T.k4s}</small></div>
        <div className="oa-kpi glass"><span>{T.k5(LAST)}</span><b>{fmt.pct(U.gni[k25], 1)}</b><small>{T.k5s(fmt.usd(U.pc[k25]))}</small></div>
      </div>

      <Panel title={T.flowTitle} sub={T.flowSub} className="oa-flowpanel" aside={
        <Segmented value={mapView} onChange={v => { setMapView(v); track('map_view', { v }); }} label={T.mapViewL} options={[{ value: 'north', label: T.viewWorld }, { value: 'europe', label: T.viewEurope }]} />
      }>
        <div className="oa-flow">
          <FlowMap key={mapView} flows={flows} fill={fill} tipOf={tipOf} onPick={id => DIX[id] != null && openDonor(DIX[id])} T={T} label={T.flowAria} init={mapView === 'europe' ? EUROPE : NORTH} maxV={MAXV} />
          <div className="oa-flow-side">
            <div className="oa-flow-total"><span>{T.flowTotal(year)}</span><b><Num value={totalY} fmt={v => fmt.money(v)} /></b><small>{T.flowRank(U.rank[k], fmt.pct(U.share[k], 1))}</small></div>
            <HBars rows={top.map((d, j) => ({ id: d.id, rank: j + 1, label: d[lang], value: d.q[k], color: GROUP_COL[groupOf(d)] }))} fmt={v => fmt.money(v)} onPick={id => openDonor(DIX[id])} />
          </div>
        </div>
        <Player years={YEARS} value={year} onChange={y => { setPlay(false); setYear(y); track('year', { y }); }} play={play} onPlay={toggle} T={T} label={T.yearL} />
        <div className="oa-legend static">{grpItems.filter(g => g.id !== 'MULO').map(g => <span key={g.id} style={{ '--c': g.color }}><i />{g.label}</span>)}<span className="oa-leg-ukr"><i />{T.ukraine}</span></div>
        <p className="oa-note">{T.flowNote(D.meta.base)}</p>
      </Panel>

      <Panel title={T.grpTitle} sub={T.grpSub} aside={
        <Segmented value={share ? 's' : 'a'} onChange={v => setShare(v === 's')} label={T.viewL} options={[{ value: 'a', label: T.abs }, { value: 's', label: T.shares }]} />
      }>
        <Legend items={grpItems} hidden={hidden} onToggle={id => setHidden(h => ({ ...h, [id]: !h[id] }))} focus={focus} setFocus={setFocus} />
        <StackCols xs={YEARS} series={GROUPS.map(g => ({ id: g, label: T.grp[g], color: GROUP_COL[g], values: D.grp[g] }))} hidden={hidden} focus={focus} share={share}
          fmt={v => fmt.money(v)} tick={fmt.tick} T={T} height={narrow ? 260 : 320} label={T.grpTitle}
          marks={[{ x: 2014, label: '2014' }, { x: 2022, label: '2022' }]} />
        <p className="oa-note">{T.grpNote}</p>
      </Panel>

      <div className="oa-findings">
        {findings.map((f, j) => (
          <button type="button" key={j} className="oa-find glass" onClick={() => { go(f.id); track('finding', { n: j + 1 }); }}>
            <span className="oa-find-ic"><Icon name={f.icon} size={18} /></span>
            <b className="oa-find-n">{f.n}</b>
            <strong>{f.t}</strong>
            <p>{f.d}</p>
            <span className="oa-find-go">{T.open}<Icon name="arrowRight" size={14} /></span>
          </button>
        ))}
      </div>
    </>
  );
}
