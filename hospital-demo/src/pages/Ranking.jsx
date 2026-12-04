import { Icon } from '../../../dashboard/src/icons.jsx';
import { Num } from '../../../sales-demo/src/charts.jsx';
import { BLOCKS, PRESETS } from '../model/catalog.js';
import { HOSPITALS, TYPES } from '../model/data.js';
import { ALL_SIGNALS } from '../model/index.js';
import { RankRace, WeightRing } from '../charts.jsx';
import { Chips, Toggle, PeerSwitch, Presets, Purpose } from '../ui.jsx';

export default function Ranking({ ctx }) {
  const { T, lang, fmt, R, base, rob, P, sortBy, setSortBy, typeF, setTypeF, showRange, setShowRange, sel, openProfile, focusBlock, setFocusBlock } = ctx;
  const rows = HOSPITALS.map((h, j) => j).filter(j => typeF === 'all' || HOSPITALS[j].type === typeF);
  const nLarge = HOSPITALS.filter(h => h.peer === 'large').length;
  const stable = rob.filter((r, h) => Math.max(R.rank[h] - r.lo, r.hi - R.rank[h]) <= 2).length;
  const flagged = ALL_SIGNALS.filter(s => s.some(x => x.level !== 'info')).length;
  const moved = HOSPITALS.map((h, j) => j).map(j => ({ j, d: base.rank[j] - R.rank[j] })).filter(x => x.d).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 5);
  const best = R.idx[R.order[0]], worst = R.idx[R.order[R.order.length - 1]];
  return (
    <>
      <Purpose T={T} go={ctx.go} />
      <div className="hx-kpis">
        <div className="hx-kpi glass"><span>{T.kpi.n}</span><b>{HOSPITALS.length}</b><small>{T.kpi.nSub(nLarge, HOSPITALS.length - nLarge)}</small></div>
        <div className="hx-kpi glass"><span>{T.kpi.med}</span><b><Num value={R.med} fmt={fmt.sc1} /></b><small>{T.kpi.medSub}</small></div>
        <div className="hx-kpi glass"><span>{T.kpi.gap}</span><b><Num value={best - worst} fmt={fmt.sc1} /></b><small>{T.kpi.gapSub}</small></div>
        <div className="hx-kpi glass"><span>{T.kpi.stable}</span><b><Num value={stable} fmt={fmt.sc} /><em> / {HOSPITALS.length}</em></b><small>{T.kpi.stableSub}</small></div>
        <div className="hx-kpi glass warn"><span>{T.kpi.flags}</span><b>{ALL_SIGNALS.reduce((a, s) => a + s.filter(x => x.level !== 'info').length, 0)}</b><small>{T.kpi.flagsSub(flagged)}</small></div>
      </div>

      <div className="hx-rank-grid">
        <section className="panel glass">
          <div className="hx-ctl">
            <Chips label={T.sortBy} value={sortBy} onChange={v => { setSortBy(v); ctx.track('sort', { by: v }); }}
              options={[{ value: 'idx', label: T.index, color: '#F4F6F8' }, ...BLOCKS.map((b, k) => ({ value: k, label: b[lang + 'S'], color: b.color }))]} />
            <div className="hx-ctl-row">
              <Chips label={T.filterType} value={typeF} onChange={v => { setTypeF(v); ctx.track('type', { t: v }); }}
                options={[{ value: 'all', label: T.allTypes }, ...Object.keys(TYPES).map(t => ({ value: t, label: TYPES[t][lang + 'L'] }))]} />
              <PeerSwitch ctx={ctx} />
              {sortBy === 'idx' && <Toggle on={showRange} onChange={v => { setShowRange(v); ctx.track('range', { on: v ? 1 : 0 }); }} label={T.showRange} />}
            </div>
          </div>
          <div className="hx-race-head">
            <span>{T.placeShort}</span><span>{lang === 'uk' ? 'Заклад' : 'Hospital'}</span>
            <span>{sortBy === 'idx' ? T.indexFull : BLOCKS[sortBy][lang]}</span>
            {showRange && sortBy === 'idx' && <span className="r">{T.rangeLabel}</span>}
          </div>
          <RankRace R={R} rows={rows} sortBy={sortBy} lang={lang} T={T} fmt={fmt} rob={rob} base={base} showRange={showRange} selected={sel} onPick={openProfile} focusBlock={focusBlock} />
          {sortBy === 'idx' && (
            <div className="hx-legend">
              {BLOCKS.map((b, k) => (
                <button type="button" key={b.id} className={focusBlock === k ? 'on' : ''} onPointerEnter={() => setFocusBlock(k)} onPointerLeave={() => setFocusBlock(null)} onFocus={() => setFocusBlock(k)} onBlur={() => setFocusBlock(null)}
                  onClick={() => setSortBy(k)}><i style={{ background: b.color }} />{b[lang + 'S']}</button>
              ))}
            </div>
          )}
          {showRange && sortBy === 'idx' && <p className="note"><Icon name="info" size={14} />{T.rangeNote}</p>}
        </section>

        <div className="side-stack">
          <section className="panel glass hx-ring-panel">
            <div className="panel-head"><div><h3>{T.weights}</h3><p>{T.dragHint}</p></div></div>
            <WeightRing w={P.bw} onChange={ctx.setBw} onCommit={ctx.commitBw} lang={lang} T={T} active={ctx.activeBlock} setActive={ctx.setActiveBlock} size={260} compact />
            <Presets ctx={ctx} />
          </section>
          <section className="panel glass">
            <div className="panel-head"><div><h3>{T.moved}</h3><p>{T.movedSub(PRESETS[0][lang])}</p></div></div>
            {moved.length ? (
              <ul className="hx-moved">
                {moved.map(({ j, d }) => (
                  <li key={j}><button type="button" onClick={() => openProfile(j)}>
                    <span className={'hx-dl ' + (d > 0 ? 'up' : 'dn')}>{d > 0 ? '▲' + d : '▼' + -d}</span>
                    <b>{HOSPITALS[j][lang]}</b><small>{base.rank[j]} → {R.rank[j]}</small>
                  </button></li>
                ))}
              </ul>
            ) : <p className="muted small">{T.movedNone}</p>}
          </section>
        </div>
      </div>
    </>
  );
}
