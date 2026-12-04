import { useMemo } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Num, useSpring } from '../../../sales-demo/src/charts.jsx';
import { BLOCKS, INDICATORS, BY_BLOCK } from '../model/catalog.js';
import { HOSPITALS, TYPES } from '../model/data.js';
import { median, levers, ALL_SIGNALS, groupOf } from '../model/index.js';
import { Radar } from '../charts.jsx';
import { scoreColor, valFmt, dName, iUnit } from '../common.jsx';

export default function Profile({ ctx }) {
  const { T, lang, fmt, R, rob, P, sel, setSel, cmp, setCmp } = ctx;
  const h = sel ?? R.order[0];
  const H = HOSPITALS[h];
  const peers = groupOf(h, 'peer');
  const peerMed = BLOCKS.map((b, k) => median(peers.map(j => R.blk[j][k])));
  const lv = useMemo(() => levers(R, h).slice(0, 3), [R, h]);
  const order = R.order, pos = order.indexOf(h);
  const ranked = BY_BLOCK.flatMap(ids => ids).filter(i => R.S[h][i] != null);
  const strong = ranked.slice().sort((a, b) => R.S[h][b] - R.S[h][a]).slice(0, 3);
  const weak = ranked.slice().sort((a, b) => R.S[h][a] - R.S[h][b]).slice(0, 3);
  const series = [{ values: peerMed, color: '#A8B0BC', dashed: true, fill: 0.04, width: 1.5 }];
  if (cmp != null && cmp !== h) series.push({ values: R.blk[cmp], color: '#22D3EE', fill: 0.08 });
  series.push({ values: R.blk[h], color: '#D90429', glow: true, fill: 0.2, width: 2.4 });
  const bars = useSpring(R.blk[h].map(v => v ?? 0), { stiff: 160, damp: 18 });
  return (
    <>
      <div className="hx-pick glass">
        <button type="button" className="icon-btn" aria-label={T.pf.prev} onClick={() => setSel(order[(pos - 1 + order.length) % order.length])}><Icon name="back" size={16} /></button>
        <label className="hx-select"><span>{T.pf.pick}</span>
          <select value={h} onChange={e => { setSel(+e.target.value); ctx.track('profile', { h: HOSPITALS[+e.target.value].id }); }}>
            {order.map(j => <option key={j} value={j}>{R.rank[j]}. {HOSPITALS[j][lang]}</option>)}
          </select>
        </label>
        <button type="button" className="icon-btn" aria-label={T.pf.next} onClick={() => setSel(order[(pos + 1) % order.length])}><Icon name="arrowRight" size={16} /></button>
      </div>

      <section className="hx-head glass" key={h}>
        <div className="hx-head-main">
          <div className="hx-head-tags"><span>{TYPES[H.type][lang]}</span><span>{T.pf.district}: {dName(H.district, lang)}</span><span>{T.pf.beds}: {H.beds}</span><span>{T.pf.survey}: {H.survey || T.noData}</span></div>
          <h2>{H[lang]}</h2>
          {R.missing[h].length > 0 && <p className="hx-warnline"><Icon name="warning" size={14} />{T.incompleteNote(BLOCKS[R.missing[h][0]][lang])}</p>}
        </div>
        <div className="hx-head-score">
          <div className="hx-big" style={{ '--c': scoreColor(R.idx[h]) }}><Num value={R.idx[h]} fmt={fmt.sc1} /><small>{T.of100}</small></div>
          <div className="hx-head-places">
            <div><span>{T.place}</span><b>{R.rank[h]}<em> / {HOSPITALS.length}</em></b></div>
            <div><span>{T.peerPlace}</span><b>{R.rankPeer[h]}<em> / {peers.length}</em></b></div>
            <div><span>{T.rangeLabel}</span><b className="sm">{T.range(rob[h].lo, rob[h].hi)}</b></div>
          </div>
        </div>
      </section>

      <div className="hx-pf-grid">
        <section className="panel glass">
          <div className="panel-head"><div><h3>{T.pf.radar}</h3><p>{T.pf.radarSub}</p></div>
            <label className="hx-select sm"><span>{T.pf.compare}</span>
              <select value={cmp ?? ''} onChange={e => { setCmp(e.target.value === '' ? null : +e.target.value); ctx.track('compare'); }}>
                <option value="">{T.pf.none}</option>
                {order.filter(j => j !== h).map(j => <option key={j} value={j}>{HOSPITALS[j][lang]}</option>)}
              </select>
            </label>
          </div>
          <Radar series={series} lang={lang} size={400} />
          <div className="hx-legend static">
            <span><i style={{ background: '#D90429' }} />{H[lang]}</span>
            {cmp != null && cmp !== h && <span><i style={{ background: '#22D3EE' }} />{HOSPITALS[cmp][lang]}</span>}
            <span><i className="dash" />{T.medianPeer}</span>
          </div>
        </section>
        <div className="side-stack">
          <section className="panel glass">
            <div className="panel-head"><div><h3>{T.pf.blocks}</h3></div></div>
            <div className="hx-bbars">
              {BLOCKS.map((b, k) => (
                <div key={b.id} className="hx-bbar">
                  <span>{b[lang + 'S']}</span>
                  <div className="track">
                    <i style={{ width: Math.max(0, bars[k]) + '%', background: b.color }} />
                    {Number.isFinite(peerMed[k]) && <em style={{ left: peerMed[k] + '%' }} title={T.medianPeer} />}
                  </div>
                  <b>{R.blk[h][k] == null ? '·' : fmt.sc(R.blk[h][k])}</b>
                </div>
              ))}
            </div>
            <p className="note"><i className="hx-tickkey" />{T.medianPeer}</p>
          </section>
          <section className="panel glass">
            <div className="panel-head"><div><h3>{T.pf.levers}</h3><p>{T.pf.leversSub}</p></div></div>
            {lv.length ? (
              <ol className="hx-levers">
                {lv.map(l => (
                  <li key={l.i}>
                    <i style={{ background: BLOCKS.find(b => b.id === INDICATORS[l.i].block).color }} />
                    <div><b>{INDICATORS[l.i][lang]}</b><small>{valFmt(fmt, l.i, l.from)} → {T.pf.leverRow(valFmt(fmt, l.i, l.to) + ' ' + iUnit(l.i, lang), fmt.num(l.gain, 1), l.rank)}</small></div>
                    <span className="gain">+{fmt.num(l.gain, 1)}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="muted small">{T.pf.noLevers}</p>}
          </section>
        </div>
      </div>

      <div className="hx-pf-grid three">
        <section className="panel glass">
          <div className="panel-head"><div><h3>{T.pf.strengths}</h3></div></div>
          <ul className="hx-sw">{strong.map(i => <li key={i}><span style={{ '--c': scoreColor(R.S[h][i]) }}>{fmt.sc(R.S[h][i])}</span>{INDICATORS[i][lang]}</li>)}</ul>
        </section>
        <section className="panel glass">
          <div className="panel-head"><div><h3>{T.pf.weaknesses}</h3></div></div>
          <ul className="hx-sw">{weak.map(i => <li key={i}><span style={{ '--c': scoreColor(R.S[h][i]) }}>{fmt.sc(R.S[h][i])}</span>{INDICATORS[i][lang]}</li>)}</ul>
        </section>
        <section className="panel glass">
          <div className="panel-head"><div><h3>{T.pf.signals}</h3></div></div>
          {ALL_SIGNALS[h].length ? (
            <ul className="hx-sigs compact">{ALL_SIGNALS[h].map(s => <li key={s.id} className={s.level}><div><b>{T.sig[s.id][0]}</b><small>{T.sig[s.id][1]}</small></div></li>)}</ul>
          ) : <p className="muted small">{T.mp.noSignals}</p>}
        </section>
      </div>

      <section className="panel glass">
        <div className="panel-head"><div><h3>{T.pf.table}</h3></div></div>
        <div className="table-scroll">
          <table className="data-table hx-itable">
            <thead><tr><th>{T.bl.indicator}</th><th>{T.bl.raw}</th><th>{T.median}</th><th>{T.bl.score}</th><th>{T.pf.rankIn}</th></tr></thead>
            <tbody>
              {BLOCKS.map((b, k) => [
                <tr key={b.id} className="grp"><td colSpan={5}><i style={{ background: b.color }} />{b[lang]}<span>{R.blk[h][k] == null ? '·' : fmt.sc(R.blk[h][k])}</span></td></tr>,
                ...BY_BLOCK[k].map(i => {
                  const v = H.vals[i], s = R.S[h][i];
                  const grp = groupOf(h, P.peer).filter(j => R.S[j][i] != null);
                  const rk = s == null ? null : grp.filter(j => R.S[j][i] > s + 1e-9).length + 1;
                  return (
                    <tr key={i}>
                      <td>{INDICATORS[i][lang]}<small>{iUnit(i, lang)}</small></td>
                      <td className="num">{v == null ? (INDICATORS[i].na ? T.na : T.noData) : valFmt(fmt, i, v)}</td>
                      <td className="num muted">{valFmt(fmt, i, median(HOSPITALS.map(o => o.vals[i]).filter(x => x != null)))}</td>
                      <td><div className="hx-sbar"><i style={{ width: (s ?? 0) + '%', background: scoreColor(s) }} /><span>{s == null ? '·' : fmt.sc(s)}</span></div></td>
                      <td className="num">{rk == null ? '·' : `${rk} / ${grp.length}`}</td>
                    </tr>
                  );
                }),
              ])}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
