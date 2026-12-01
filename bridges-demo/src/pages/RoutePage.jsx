// Карта і маршрут: карта з мостами, ваш маршрут і варіанти через кожен міст, стан міста в обрану годину
import { useMemo, useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import MapView from '../MapView.jsx';
import { BR, nearest, toMap } from '../model/graph.js';
import { lanesAt } from '../model/bridges.js';
import { Stat, routeOptions, HourBar, buzz } from '../common.jsx';
import { loadColor, BRAND, TO_R, TO_L } from '../colors.js';

export default function RoutePage({ ctx }) {
  const { T, fmt, lang, sim, base, open, toggle, setAll, rv, hour, setHour, dir, setDir, pins, setPins, layers, setLayers, go, track, cutting } = ctx;
  const [focus, setFocus] = useState(null);
  const H = sim[dir][hour], B0 = base[dir][hour];
  const routes = useMemo(() => routeOptions(pins, hour, dir, H, open, 3), [pins, hour, dir, H, open]);
  const baseBest = useMemo(() => routeOptions(pins, hour, dir, B0, BR.map(() => true), 0)[0], [pins, hour, dir, B0]);
  const best = routes.find(r => r.best);
  const bstate = BR.map((B, b) => {
    const r = H.res[b], ln = lanesAt(B, rv[b], hour)[dir];
    return { open: open[b], v: r.v, cap: r.cap, x: r.cap > 0 ? r.v / r.cap : Infinity, delay: r.delay, Q: r.Qe, lanes: ln };
  });
  const sumQ = H.res.reduce((s, r, b) => s + (open[b] ? r.Qe : 0), 0), sumQ0 = B0.res.reduce((s, r) => s + r.Qe, 0);
  const lost = H.total > 0 ? 1 - H.served / H.total : 0;
  const overN = bstate.filter(s => s.open && s.x > 1).length, overN0 = B0.res.filter(r => r.v > r.cap).length;
  const allClosed = open.every(o => !o);
  const onPin = (s, n, live) => {
    if (n == null) { track('pin', { side: s }); return; }
    setPins(p => (p[s] === n ? p : s === 0 ? [n, p[1]] : [p[0], n]));
    if (!live) { buzz(6); track('pin', { side: s }); }
  };
  const setOD = ([, lo1, la1, lo2, la2]) => {
    const a = toMap(lo1, la1), b = toMap(lo2, la2);
    setPins([nearest(a[0], a[1], 0), nearest(b[0], b[1], 1)]); buzz(8); track('od_preset');
  };
  const nm = b => (lang === 'en' ? BR[b].en : BR[b].uk);
  const dayVals = sim[dir].map(r => r.avg), dayBase = base[dir].map(r => r.avg);
  const maxT = Math.max(...routes.filter(r => r.ok).map(r => r.time), 1);

  return (
    <>
      <div className="kb-ctl glass">
        <div className="kb-dir" role="radiogroup" aria-label={T.mp.hour}>
          {[0, 1].map(d => (
            <button key={d} type="button" role="radio" aria-checked={dir === d} className={'kb-dir-btn' + (dir === d ? ' on' : '')} style={{ '--dc': d === 0 ? TO_R : TO_L }} onClick={() => { setDir(d); setHour(d === 0 ? 8 : 18); buzz(8); track('dir', { d }); }}>
              <Icon name="swap" size={15} /><span>{T.dir[d]}</span>
            </button>
          ))}
        </div>
        <div className="kb-hourlab"><span className="sm-chips-label">{T.mp.hour}</span><b>{fmt.hour(hour)}</b><small>{T.mp.dayBar}</small></div>
        <HourBar values={dayVals} base={dayBase} hour={hour} setHour={setHour} T={T} fmt={fmt} onPlay={() => track('play')} />
      </div>

      <div className="grid kb-main">
        <div className="kb-mapcol">
          <MapView T={T} fmt={fmt} lang={lang} dir={dir} pins={pins} onPin={onPin} bstate={bstate} onToggle={b => toggle(b, 'map')} routes={routes} focus={focus} setFocus={setFocus} layers={layers} cutting={cutting} />
          <div className="kb-mapbar">
            <div className="sm-chips"><span className="sm-chips-label">{T.mp.presets}</span>
              {T.od.map(o => <button key={o[0]} type="button" className="sm-chip sm" onClick={() => setOD(o)}>{o[0]}</button>)}
            </div>
            <div className="sm-chips"><span className="sm-chips-label">{T.mp.layers}</span>
              {['pop', 'jobs', 'metro', 'rail', 'names'].map(k => (
                <button key={k} type="button" className={'sm-chip sm' + (layers[k] ? ' on' : '')} aria-pressed={!!layers[k]} style={{ '--cc': k === 'pop' ? BRAND.cobalt : k === 'jobs' ? BRAND.violet : k === 'metro' ? '#E0405A' : BRAND.silver }}
                  onClick={() => setLayers(l => ({ ...l, [k]: !l[k], ...(k === 'pop' && !l.pop ? { jobs: false } : k === 'jobs' && !l.jobs ? { pop: false } : {}) }))}><i />{T.mp[k]}</button>
              ))}
            </div>
            <div className="sm-legend static kb-legend">
              {T.mp.legend.map((l, i) => <span key={l} style={{ '--lc': [BRAND.cyan, BRAND.amber, BRAND.coral, BRAND.slate][i] }}><i className={i === 3 ? 'dash' : ''} />{l}</span>)}
              <span style={{ '--lc': BRAND.ruby }}><i />{T.mp.route}</span>
            </div>
          </div>
        </div>

        <div className="side-stack">
          <Panel title={T.mp.route} sub={`${T.dirArrow[dir]} · ${fmt.hour(hour)}`} className="kb-routecard">
            {best ? <>
              <div className="kb-rt-head">
                <div><span className="muted small">{T.mp.fastest}</span><b className="kb-rt-br">{lang === 'en' ? BR[best.b].enL : BR[best.b].ukL}</b></div>
                <div className="kb-rt-time"><b>{fmt.min(best.time)}</b><span>{fmt.km(best.km)}</span></div>
              </div>
              <div className="kb-rt-split">
                {[['tA', T.mp.toBr, BRAND.silver], ['tBr', T.mp.onBr, best.delay > 1 ? BRAND.coral : BRAND.ruby], ['tB', T.mp.fromBr, BRAND.silver]].map(([k, l, c]) => (
                  <span key={k} style={{ flexGrow: Math.max(0.05, best[k]), '--sc': c }}><i /><small>{l}</small><b>{fmt.min(best[k])}</b></span>
                ))}
              </div>
              <p className={'kb-rt-delta ' + (best.time - baseBest.time > 1 ? 'neg' : 'muted')}>
                {best.time - baseBest.time > 0.5 ? <><b>{fmt.minS(best.time - baseBest.time)}</b> {T.mp.vsBase}</> : T.mp.same}
              </p>
            </> : (
              <div className="kb-noroute">
                <Icon name="warning" size={18} /><p>{T.mp.noRoute}</p>
                <Button kind="primary" icon="route" onClick={() => go('detour')}>{T.mp.goDetour}</Button>
              </div>
            )}
          </Panel>
          <Panel title={T.mp.options} sub={T.mp.optionsSub}>
            <div className="kb-opts" onPointerLeave={() => setFocus(null)}>
              {routes.map(r => (
                <button key={r.b} type="button" className={'kb-opt' + (r.best ? ' best' : '') + (r.ok ? '' : ' off')} onPointerEnter={() => setFocus(r.ok ? r.b : null)} onFocus={() => setFocus(r.ok ? r.b : null)}
                  onClick={() => toggle(r.b, 'list')} aria-label={`${nm(r.b)}: ${r.ok ? fmt.min(r.time) : T.br.closed}`}>
                  <span className="kb-opt-name"><i style={{ background: open[r.b] ? loadColor(bstate[r.b].x) : BRAND.slate }} />{nm(r.b)}</span>
                  <span className="kb-opt-bar">
                    {r.ok ? <>
                      <i className="a" style={{ width: r.tA / maxT * 100 + '%' }} />
                      <i className={'m' + (r.delay > 1 ? ' q' : '')} style={{ width: r.tBr / maxT * 100 + '%' }} />
                      <i className="a" style={{ width: r.tB / maxT * 100 + '%' }} />
                    </> : <em>{T.br.closed}</em>}
                  </span>
                  <span className="kb-opt-val">{r.ok ? fmt.min(r.time) : ''}</span>
                  <span className="kb-opt-cut" title={open[r.b] ? T.br.closed : T.br.open}><Icon name={open[r.b] ? 'cut' : 'reset'} size={14} /></span>
                </button>
              ))}
            </div>
            <p className="note"><Icon name="info" size={14} />{T.mp.hint}</p>
          </Panel>
        </div>
      </div>

      <div className="sm-stats">
        <Stat icon="clock" label={T.mp.avg} value={H.avg} fmtV={v => (Number.isFinite(v) ? fmt.min(v) : T.mp.noRoad)} delta={Number.isFinite(H.avg) && Math.abs(H.avg - B0.avg) >= 0.5 ? fmt.minS(H.avg - B0.avg) : null} good={H.avg - B0.avg < 0.5} sub={!Number.isFinite(H.avg) ? T.mp.noRoadSub : Math.abs(H.avg - B0.avg) >= 0.5 ? T.mp.vsBase : T.mp.same} accent />
        <Stat icon="warning" label={T.mp.queue} value={sumQ} fmtV={fmt.int} delta={Math.abs(sumQ - sumQ0) >= 1 ? fmt.signed(sumQ - sumQ0) : null} good={sumQ - sumQ0 < 50} sub={Math.abs(sumQ - sumQ0) >= 1 ? T.mp.vsBase : T.mp.same} />
        <Stat icon="train" label={T.mp.lost} value={lost} fmtV={v => fmt.pct(v)} delta={H.total - H.served >= 1 ? fmt.k(H.total - H.served) + ' ' + (lang === 'en' ? 'trips' : 'поїздок') : null} good={lost < 0.01} sub={T.mp.lostSub} />
        <Stat icon="span" label={T.mp.overN} value={overN} fmtV={v => fmt.int(v) + ' ' + T.mp.of6} delta={overN !== overN0 ? fmt.signed(overN - overN0) : null} good={overN <= overN0} sub={allClosed ? T.br.closed : overN !== overN0 ? T.mp.vsBase : T.mp.same} />
      </div>

      <div className="grid sm-two">
        <Panel title={T.mp.loads} sub={`${T.mp.loadsSub}: ${T.dir[dir].toLowerCase()}, ${fmt.hour(hour)}`}>
          <div className="kb-loads">
            {BR.map((B, b) => {
              const s = bstate[b], w = s.cap > 0 ? Math.min(1.6, s.x) / 1.6 * 100 : 0;
              return (
                <div key={B.id} className={'kb-load' + (s.open ? '' : ' off')}>
                  <span className="kb-load-name">{nm(b)}<small>{s.lanes} {T.pl.lanes(s.lanes)}</small></span>
                  <span className="kb-load-track"><i style={{ width: (s.open ? w : 0) + '%', background: loadColor(s.x) }} /><b style={{ left: 100 / 1.6 + '%' }} /></span>
                  <span className="kb-load-val">{s.open ? fmt.pct(s.x) : T.br.closed}<small>{s.open && s.delay > 0.5 ? '+' + fmt.min(s.delay) : ''}</small></span>
                </div>
              );
            })}
          </div>
          <p className="note"><Icon name="info" size={14} />{lang === 'en' ? 'The white mark is 100% of capacity.' : 'Біла позначка: 100% пропускної здатності.'}</p>
        </Panel>
        <Panel title={T.mp.bridges} aside={<div className="sm-chips">
          <button type="button" className="sm-chip sm" onClick={() => setAll(true)}><Icon name="reset" size={13} />{T.mp.openAll}</button>
          <button type="button" className="sm-chip sm" onClick={() => setAll(false)}><Icon name="cut" size={13} />{T.mp.closeAll}</button>
        </div>}>
          <div className="kb-brtoggles">
            {BR.map((B, b) => (
              <button key={B.id} type="button" className={'kb-brt' + (open[b] ? ' on' : '')} aria-pressed={!open[b]} onClick={() => toggle(b, 'chips')} style={{ '--bc': open[b] ? loadColor(bstate[b].x) : BRAND.slate }}>
                <Icon name={open[b] ? 'span' : 'cut'} size={18} />
                <span><b>{lang === 'en' ? B.enL : B.ukL}</b><small>{B.lanes[0]}+{B.lanes[1]}{B.ded ? '+1' : ''} {T.pl.lanes(B.lanes[0] + B.lanes[1] + B.ded)} · {open[b] ? T.br.open : T.br.closed}</small></span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
