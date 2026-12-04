import { useState } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { BLOCKS, INDICATORS, BY_BLOCK, SOURCES } from '../model/catalog.js';
import { HOSPITALS } from '../model/data.js';
import { median, scoreFor } from '../model/index.js';
import { RankRace, Strip, NormCurve } from '../charts.jsx';
import { Chips, PeerSwitch, Slider } from '../ui.jsx';
import { scoreColor, valFmt, dirText, hShort, iUnit } from '../common.jsx';

export default function Blocks({ ctx }) {
  const { T, lang, fmt, R, P, blk, setBlk, ind, setInd, sel, setSel, openProfile } = ctx;
  const [hov, setHov] = useState(null);
  const cols = blk == null ? BLOCKS.map((b, k) => ({ k, color: b.color, label: b[lang + 'S'] })) : BY_BLOCK[blk].map(i => ({ i, color: BLOCKS[blk].color, label: INDICATORS[i][lang] }));
  const cell = (h, c) => (c.k != null ? R.blk[h][c.k] : R.S[h][c.i]);
  const raw = (h, c) => (c.k != null ? null : HOSPITALS[h].vals[c.i]);
  return (
    <>
      <Chips label={T.nav.blocks} value={blk ?? 'all'} onChange={v => { setBlk(v === 'all' ? null : v); setInd(v === 'all' ? null : BY_BLOCK[v][0]); ctx.track('block', { b: v === 'all' ? 'all' : BLOCKS[v].id }); }}
        options={[{ value: 'all', label: T.bl.all }, ...BLOCKS.map((b, k) => ({ value: k, label: b[lang + 'S'], color: b.color }))]} />
      {blk != null && <p className="hx-blk-desc"><i style={{ background: BLOCKS[blk].color }} />{BLOCKS[blk][lang + 'D']}</p>}

      <div className={'hx-blk-grid' + (blk == null ? ' all' : '')}>
        <section className="panel glass">
          <div className="panel-head"><div><h3>{blk == null ? T.bl.rankAll : T.bl.rankBy(BLOCKS[blk][lang])}</h3></div><PeerSwitch ctx={ctx} /></div>
          <RankRace R={R} rows={HOSPITALS.map((h, j) => j)} sortBy={blk ?? 'idx'} lang={lang} T={T} fmt={fmt} selected={sel} onPick={openProfile} />
        </section>

        <section className="panel glass hx-matrix-panel">
          <div className="panel-head"><div><h3>{T.bl.matrix}</h3><p>{T.bl.matrixSub}</p></div></div>
          <div className="hx-matrix-wrap">
            <table className="hx-matrix">
              <thead><tr><th />{cols.map((c, ci) => (
                <th key={ci} className={c.i != null && c.i === ind ? 'on' : ''}>
                  <button type="button" onClick={() => { if (c.k != null) { setBlk(c.k); setInd(BY_BLOCK[c.k][0]); } else setInd(c.i); ctx.track('indicator', { i: c.i != null ? INDICATORS[c.i].id : BLOCKS[c.k].id }); }}>
                    <i style={{ background: c.color }} /><span>{c.label}</span>
                  </button>
                </th>
              ))}</tr></thead>
              <tbody>
                {R.order.map(h => (
                  <tr key={h} className={sel === h ? 'sel' : ''}>
                    <th><button type="button" onClick={() => setSel(h)}>{hShort(h, lang)}</button></th>
                    {cols.map((c, ci) => {
                      const s = cell(h, c), x = raw(h, c), na = c.i != null && x == null;
                      return (
                        <td key={ci} style={{ '--bg': scoreColor(s), '--fg': s != null && Math.abs(s - 50) < 28 ? '#F4F6F8' : '#05070A', animationDelay: (ci * 30 + R.rank[h] * 12) + 'ms' }} className={(na ? 'na ' : '') + (hov && hov[0] === h && hov[1] === ci ? 'hv' : '')}
                          onPointerEnter={() => setHov([h, ci])} onPointerLeave={() => setHov(null)} onClick={() => { setSel(h); if (c.i != null) setInd(c.i); }}
                          title={`${HOSPITALS[h][lang]} · ${c.label}: ${na ? (INDICATORS[c.i].na ? T.na : T.noData) : (x != null ? valFmt(fmt, c.i, x) + ' ' + iUnit(c.i, lang) + ' · ' : '') + (s == null ? '' : T.bl.score.toLowerCase() + ' ' + fmt.sc(s))}`}>
                          {na ? '·' : s == null ? '·' : fmt.sc(s)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {blk != null && ind != null && <IndicatorPanel ctx={ctx} i={ind} />}
    </>
  );
}

function IndicatorPanel({ ctx, i }) {
  const { T, lang, fmt, R, P, sel, setSel, setIw, commitW } = ctx;
  const x = INDICATORS[i], b = BLOCKS.findIndex(bb => bb.id === x.block);
  const values = HOSPITALS.map(h => h.vals[i]);
  const has = values.filter(v => v != null);
  const med = median(has);
  const fmtV = v => valFmt(fmt, i, v);
  const ref = sel ?? R.order[0];
  const members = P.peer === 'peer' ? HOSPITALS.map((h, j) => j).filter(j => HOSPITALS[j].peer === HOSPITALS[ref].peer) : HOSPITALS.map((h, j) => j);
  const mv = members.map(j => values[j]).filter(v => v != null);
  const lo = Math.min(x.lo, ...mv), hi = Math.max(x.hi, ...mv);
  const curve = Array.from({ length: 61 }, (_, t) => { const v = lo + ((hi - lo) * t) / 60; return [v, scoreFor(R.np, ref, i, P.norm, v)]; });
  const pts = members.filter(j => values[j] != null).map(j => [values[j], R.S[j][i], j]);
  return (
    <section className="panel glass hx-ind" key={i}>
      <div className="panel-head">
        <div><h3><i className="hx-dotc" style={{ background: BLOCKS[b].color }} />{x[lang]}</h3><p>{x[lang + 'N']}</p></div>
      </div>
      <div className="hx-ind-grid">
        <div>
          <h4 className="sm-h4">{T.bl.strip}</h4>
          <Strip ind={x} values={values} lang={lang} fmt={fmt} fmtV={fmtV} selected={sel} onPick={setSel} median={med}
            color={h => (HOSPITALS[h].peer === 'large' ? '#3B82F6' : '#A8B0BC')} />
          <p className="note"><span className="hx-key"><i style={{ background: '#3B82F6' }} />{lang === 'uk' ? 'великі' : 'large'}</span><span className="hx-key"><i style={{ background: '#A8B0BC' }} />{lang === 'uk' ? 'загальні' : 'general'}</span><span className="hx-key"><i style={{ background: '#D90429' }} />{lang === 'uk' ? 'обраний' : 'selected'}</span>{x.dir === -1 && <span>{lang === 'uk' ? 'Вісь розвернута: менше значення праворуч.' : 'Axis reversed: lower values on the right.'}</span>}</p>
        </div>
        <div>
          <h4 className="sm-h4">{T.bl.curve}</h4>
          <NormCurve ind={x} curve={curve} points={pts} fmtV={fmtV} lang={lang} selected={sel} />
          <p className="note">{T.bl.curveSub(P.norm)}{P.peer === 'peer' ? ' ' + (lang === 'uk' ? `Група: ${HOSPITALS[ref].peer === 'large' ? 'великі' : 'загальні'} лікарні.` : `Group: ${HOSPITALS[ref].peer} hospitals.`) : ''}</p>
        </div>
        <div className="hx-pass">
          <h4 className="sm-h4">{T.bl.passport}</h4>
          <dl>
            <dt>{T.bl.unit}</dt><dd>{x[lang + 'U']}</dd>
            <dt>{T.bl.direction}</dt><dd>{dirText(T, i)}</dd>
            <dt>{T.bl.source}</dt><dd>{SOURCES[x.src][lang]}</dd>
            <dt>{T.median}</dt><dd>{fmtV(med)}</dd>
            <dt>{lang === 'uk' ? 'Покриття' : 'Coverage'}</dt><dd>{T.bl.coverage(has.length, HOSPITALS.length)}{x.na ? ' · ' + T.na + (lang === 'uk' ? ' для решти' : ' for the rest') : ''}</dd>
          </dl>
          <Slider id={'iw' + i} label={T.bl.weightIn} value={P.iw[i]} min={0} max={3} step={0.5} color={BLOCKS[b].color}
            onChange={v => setIw(i, v)} onCommit={commitW} fmtV={T.bl.weightX} />
          {sel != null && (
            <div className="hx-sel-val">
              <span>{HOSPITALS[sel][lang]}</span>
              <b>{values[sel] == null ? (x.na ? T.na : T.noData) : fmtV(values[sel]) + ' ' + x[lang + 'U']}</b>
              {R.S[sel][i] != null && <small>{T.bl.score}: {fmt.sc(R.S[sel][i])} {T.of100}</small>}
            </div>
          )}
          {sel == null && <p className="note"><Icon name="info" size={14} />{T.bl.pickHint}</p>}
        </div>
      </div>
    </section>
  );
}
