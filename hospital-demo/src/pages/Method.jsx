import { useEffect, useRef } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button } from '../../../dashboard/src/ui.jsx';
import { BLOCKS, INDICATORS, SOURCES } from '../model/catalog.js';
import { HOSPITALS, TYPES, DISTRICTS } from '../model/data.js';
import { dirText } from '../common.jsx';

const csvCell = v => { const s = v == null ? '' : String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function download(name, rows) {
  const blob = new Blob(['﻿' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export default function Method({ ctx }) {
  const { T, lang, R, rob, params, track } = ctx;
  const M = T.md, files = useRef(null);
  useEffect(() => { if (params.files && files.current) files.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [params.files]);
  const raw = () => {
    download(lang === 'uk' ? 'likarni-indykatory.csv' : 'hospitals-indicators.csv', [
      ['id', lang === 'uk' ? 'заклад' : 'hospital', lang === 'uk' ? 'тип' : 'type', lang === 'uk' ? 'район' : 'district', lang === 'uk' ? 'ліжок' : 'beds', ...INDICATORS.map(x => `${x.id} (${x[lang + 'U']})`)],
      ...HOSPITALS.map(h => [h.id, h[lang], TYPES[h.type][lang], DISTRICTS.find(d => d.id === h.district)[lang], h.beds, ...h.vals]),
    ]);
    track('download', { f: 'raw' });
  };
  const res = () => {
    download(lang === 'uk' ? 'likarni-rezultat.csv' : 'hospitals-result.csv', [
      [lang === 'uk' ? 'місце' : 'place', 'id', lang === 'uk' ? 'заклад' : 'hospital', lang === 'uk' ? 'показник' : 'index', lang === 'uk' ? 'місце серед схожих' : 'place among similar', lang === 'uk' ? 'діапазон від' : 'range from', lang === 'uk' ? 'діапазон до' : 'range to', ...BLOCKS.map(b => b[lang + 'S'])],
      ...R.order.map(h => [R.rank[h], HOSPITALS[h].id, HOSPITALS[h][lang], R.idx[h].toFixed(1), R.rankPeer[h], rob[h].lo, rob[h].hi, ...R.blk[h].map(v => (v == null ? '' : v.toFixed(1)))]),
      [],
      [lang === 'uk' ? 'ваги блоків' : 'block weights', ...R.P.bw.map(v => v.toFixed(1))],
      [lang === 'uk' ? 'нормування' : 'normalisation', R.P.norm, lang === 'uk' ? 'зведення' : 'aggregation', R.P.agg, lang === 'uk' ? 'група' : 'group', R.P.peer],
    ]);
    track('download', { f: 'result' });
  };
  return (
    <>
      <section className="panel glass hx-why">
        <div className="panel-head"><div><h3>{M.why}</h3></div></div>
        <div className="hx-why-grid">
          <div>{M.whyText.map((p, i) => <p key={i}>{p}</p>)}</div>
          <div className="hx-not">
            <h4 className="sm-h4">{M.notTitle}</h4>
            <ul>{M.not.map((p, i) => <li key={i}>{p}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="panel glass">
        <div className="panel-head"><div><h3>{M.steps}</h3></div></div>
        <ol className="hx-steps">
          {M.stepList.map(([t, d], i) => <li key={i} style={{ animationDelay: i * 70 + 'ms' }}><span>{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>)}
        </ol>
        <h4 className="sm-h4">{M.formula}</h4>
        <ul className="hx-formulas">{M.formulas.map((f, i) => <li key={i}><code>{f}</code></li>)}</ul>
        <h4 className="sm-h4">{M.weightsTitle}</h4>
        <p className="hx-p">{M.weightsText}</p>
      </section>

      <section className="panel glass">
        <div className="panel-head"><div><h3>{M.catalog}</h3></div></div>
        <div className="table-scroll">
          <table className="data-table hx-cat">
            <thead><tr><th>{M.colBlock}</th><th>{M.colInd}</th><th>{M.colUnit}</th><th>{M.colDir}</th><th>{M.colSrc}</th></tr></thead>
            <tbody>
              {INDICATORS.map((x, i) => (
                <tr key={x.id}>
                  <td><i className="hx-dotc" style={{ background: BLOCKS.find(b => b.id === x.block).color }} />{BLOCKS.find(b => b.id === x.block)[lang + 'S']}</td>
                  <td><b>{x[lang]}</b><small>{x[lang + 'N']}</small></td>
                  <td>{x[lang + 'U']}</td>
                  <td>{dirText(T, i)}</td>
                  <td>{SOURCES[x.src][lang]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="hx-w-grid two">
        <section className="panel glass" ref={files}>
          <div className="panel-head"><div><h3>{M.files}</h3><p>{M.filesSub}</p></div></div>
          <div className="hx-files">
            <Button icon="download" onClick={raw}>{M.csvRaw}</Button>
            <Button icon="download" onClick={res}>{M.csvRes}</Button>
          </div>
          <p className="note"><Icon name="info" size={14} />{M.dataNote}</p>
        </section>
        <section className="panel glass">
          <div className="panel-head"><div><h3>{M.glossary}</h3></div></div>
          <dl className="glossary">{M.gloss.map(([t, d]) => [<dt key={t}>{t}</dt>, <dd key={t + 'd'}>{d}</dd>])}</dl>
        </section>
      </div>
    </>
  );
}
