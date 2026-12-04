import { Icon } from '../../../dashboard/src/icons.jsx';
import { BLOCKS } from '../model/catalog.js';
import { HOSPITALS, DISTRICTS } from '../model/data.js';
import { ALL_SIGNALS } from '../model/index.js';
import MapView from '../MapView.jsx';
import { Chips, PeerSwitch } from '../ui.jsx';
import { scoreColor, bName } from '../common.jsx';

export default function Network({ ctx }) {
  const { T, lang, fmt, R, sel, setSel, openProfile, colorBy, setColorBy, district, setDistrict } = ctx;
  const values = HOSPITALS.map((h, j) => (colorBy === 'idx' ? R.idx[j] : R.blk[j][colorBy]));
  const dist = DISTRICTS.map(d => {
    const hs = HOSPITALS.map((h, j) => j).filter(j => HOSPITALS[j].district === d.id);
    const avg = hs.reduce((a, j) => a + (values[j] ?? 0), 0) / hs.length;
    return { d, hs, avg, sig: hs.reduce((a, j) => a + ALL_SIGNALS[j].filter(s => s.level !== 'info').length, 0) };
  });
  const sigs = HOSPITALS.map((h, j) => j).filter(j => !district || HOSPITALS[j].district === district)
    .flatMap(j => ALL_SIGNALS[j].map(s => ({ ...s, h: j })))
    .sort((a, b) => ({ bad: 0, warn: 1, info: 2 }[a.level] - { bad: 0, warn: 1, info: 2 }[b.level]) || R.rank[b.h] - R.rank[a.h]);
  return (
    <>
      <div className="hx-ctl-row top">
        <Chips label={T.mp.colorBy} value={colorBy} onChange={v => { setColorBy(v); ctx.track('map_color', { by: v }); }}
          options={[{ value: 'idx', label: T.index, color: '#F4F6F8' }, ...BLOCKS.map((b, k) => ({ value: k, label: b[lang + 'S'], color: b.color }))]} />
        <PeerSwitch ctx={ctx} />
      </div>
      <div className="hx-map-grid">
        <section className="panel glass hx-map-panel">
          <MapView values={values} lang={lang} fmt={fmt} T={T} selected={sel} onPick={j => { setSel(j); ctx.track('map_pick', { h: HOSPITALS[j].id }); }} district={district} setDistrict={setDistrict} />
          <div className="hx-map-legend">
            <span>{T.mp.legendLow}</span><i className="grad" /><span>{T.mp.legendHigh}</span>
            <span className="sep" /><i className="ring" /><span>{lang === 'uk' ? 'великі лікарні' : 'large hospitals'}</span>
            <span className="sep" /><i className="ping" /><span>{lang === 'uk' ? 'критичний сигнал' : 'critical signal'}</span>
            <span className="sep" /><span>{T.mp.sizeBy}</span>
          </div>
          <p className="note"><Icon name="info" size={14} />{T.mp.network}</p>
          {sel != null && (
            <div className="hx-map-sel">
              <div><b>{HOSPITALS[sel][lang]}</b><small>{T.place} {R.rank[sel]} · {fmt.sc1(R.idx[sel])} {T.of100}{colorBy !== 'idx' ? ` · ${bName(colorBy, lang, true)} ${values[sel] == null ? '·' : fmt.sc(values[sel])}` : ''}</small></div>
              <button type="button" className="btn btn-ghost" onClick={() => openProfile(sel)}>{T.open}<Icon name="arrowRight" size={14} /></button>
            </div>
          )}
        </section>
        <div className="side-stack">
          <section className="panel glass">
            <div className="panel-head"><div><h3>{T.mp.districts}</h3></div></div>
            <div className="table-scroll"><table className="data-table hx-dist">
              <thead><tr><th>{T.mp.district}</th><th>{T.mp.hosp}</th><th>{T.mp.avg}</th><th>{T.mp.sig}</th></tr></thead>
              <tbody>
                {dist.map(({ d, hs, avg, sig }) => (
                  <tr key={d.id} className={district === d.id ? 'on' : ''} onClick={() => setDistrict(district === d.id ? null : d.id)}>
                    <td>{d[lang]}</td><td>{hs.length}</td>
                    <td><span className="hx-pill" style={{ '--c': scoreColor(avg) }}>{fmt.sc1(avg)}</span></td>
                    <td>{sig ? <span className="hx-sigc">{sig}</span> : '·'}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </section>
          <section className="panel glass">
            <div className="panel-head"><div><h3>{T.mp.signals}</h3><p>{T.mp.signalsSub}</p></div></div>
            {sigs.length ? (
              <ul className="hx-sigs">
                {sigs.map((s, n) => (
                  <li key={n} className={s.level}>
                    <button type="button" onClick={() => { setSel(s.h); ctx.track('signal', { s: s.id }); }}>
                      <i style={{ background: BLOCKS.find(b => b.id === s.block).color }} />
                      <div><b>{T.sig[s.id][0]}</b><span>{HOSPITALS[s.h][lang]}</span><small>{T.sig[s.id][1]}</small></div>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="muted small">{T.mp.noSignals}</p>}
          </section>
        </div>
      </div>
    </>
  );
}
