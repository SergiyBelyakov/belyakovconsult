// Методика: модель у п'ять кроків, припущення про мости, профіль доби, джерела, файли CSV і словник
import { useEffect, useRef, useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { BR } from '../model/graph.js';
import { lanesAt } from '../model/bridges.js';
import { openLanes } from '../model/traffic.js';
import { SHARE } from '../model/traffic.js';
import { routeOptions } from '../common.jsx';
import { useWidth } from '../../../sales-demo/src/charts.jsx';
import { csvBlob, saveBlob } from '../../../chart-gallery/src/xlsx.js';
import { TO_R, TO_L } from '../colors.js';

const LINKS = [
  'https://www.openstreetmap.org/copyright',
  'https://www.naturalearthdata.com/',
  'https://www.unian.ua/economics/transport/de-v-kiyevi-naybilshi-zatori-novini-ukrajina-11240216.html',
  'https://fakty.com.ua/ru/ukraine/20261109-dodatkova-smuga-u-godyny-pik-na-mostu-patona-zaprovadyly-reversyvnyj-ruh/',
  'https://www.slovoidilo.ua/2026/10/09/infografika/suspilstvo/alternatyva-holovnym-mostam-kyyeva-yaki-ye-najblyzhchi-obyizni-shlyaxy-cherez-dnipro',
];

function Profile({ T, fmt }) {
  const ref = useRef(null), W = useWidth(ref, 560), H = 200, pad = 26;
  const max = Math.max(...SHARE.flat()) * 1.12;
  const x = h => pad + h * (W - pad - 8) / 23, y = v => H - 22 - v / max * (H - 40);
  const [hv, setHv] = useState(null);
  return (
    <div className="kb-prof" ref={ref} onPointerLeave={() => setHv(null)}>
      <svg width={W} height={H} role="img" aria-label={T.me.profile} onPointerMove={e => { const r = ref.current.getBoundingClientRect(); setHv(Math.max(0, Math.min(23, Math.round((e.clientX - r.left - pad) / ((W - pad - 8) / 23))))); }}>
        {[0, 0.04, 0.08].map(v => <g key={v}><line x1={pad} x2={W - 8} y1={y(v)} y2={y(v)} className="kb-grid" /><text x={pad - 4} y={y(v) + 4} textAnchor="end" className="kb-ax">{fmt.pct(v)}</text></g>)}
        {[0, 6, 12, 18, 23].map(h => <text key={h} x={x(h)} y={H - 6} textAnchor="middle" className="kb-ax">{fmt.hh(h)}</text>)}
        {SHARE.map((s, d) => <path key={d} d={'M' + s.map((v, h) => `${x(h)} ${y(v)}`).join('L')} className="kb-prof-line" style={{ '--dc': d === 0 ? TO_R : TO_L }} />)}
        {hv != null && <><line x1={x(hv)} x2={x(hv)} y1="10" y2={H - 22} className="kb-cross" />{SHARE.map((s, d) => <circle key={d} cx={x(hv)} cy={y(s[hv])} r="4.5" fill={d === 0 ? TO_R : TO_L} />)}</>}
      </svg>
      {hv != null && <div className="sm-tip" style={hv > 12 ? { right: W - x(hv) + 10, top: 10 } : { left: x(hv) + 10, top: 10 }}><b>{fmt.hour(hv)}</b><span style={{ color: TO_R }}>{T.dir[0]}: {fmt.pct(SHARE[0][hv], 1)}</span><span style={{ color: TO_L }}>{T.dir[1]}: {fmt.pct(SHARE[1][hv], 1)}</span></div>}
      <div className="sm-legend static"><span style={{ '--lc': TO_R }}><i />{T.dir[0]}</span><span style={{ '--lc': TO_L }}><i />{T.dir[1]}</span></div>
    </div>
  );
}

export default function Method({ ctx }) {
  const { T, fmt, lang, sim, S, rv, pins, params, track } = ctx;
  const filesRef = useRef(null);
  useEffect(() => { if (params.files && filesRef.current) setTimeout(() => filesRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300); }, [params.files]);
  const nm = b => (lang === 'en' ? BR[b].en : BR[b].uk);
  const dlFlows = () => {
    const rows = [];
    for (let h = 0; h < 24; h++) for (let d = 0; d < 2; d++) BR.forEach((B, b) => {
      const r = sim[d][h].res[b];
      const ol = openLanes(S, b, h);
      rows.push([h, d === 0 ? T.dir[0] : T.dir[1], nm(b), lanesAt(B, rv[b], h, ol)[d], Math.round(r.cap), Math.round(r.v), r.cap ? (r.v / r.cap).toFixed(3) : '', r.cap ? r.delay.toFixed(1) : '', Math.round(r.Qe)]);
    });
    saveBlob('kyiv-bridges-flows.csv', csvBlob(T.me.csvHead, rows)); track('download', { kind: 'flows' });
  };
  const dlRoutes = () => {
    const rows = [];
    for (let h = 0; h < 24; h++) for (let d = 0; d < 2; d++) routeOptions(pins, h, d, sim[d][h], BR.map((B, b) => openLanes(S, b, h) > 0), 6).forEach(o => rows.push([h, T.dir[d], nm(o.b), o.ok ? 1 : 0, Number.isFinite(o.time) ? o.time.toFixed(1) : '', o.km ? o.km.toFixed(2) : '']));
    saveBlob('kyiv-bridges-route.csv', csvBlob(T.me.csvRoute, rows)); track('download', { kind: 'route' });
  };
  return (
    <>
      <Panel title={T.me.steps}>
        <ol className="kb-steps">{T.me.stepList.map(([a, b], i) => <li key={a}><span className="kb-step-n">{i + 1}</span><div><b>{a}</b><p>{b}</p></div></li>)}</ol>
      </Panel>
      <div className="grid sm-two">
        <Panel title={T.me.assume} sub={T.me.assumeSub}>
          <table className="kb-table">
            <thead><tr>{T.me.th.map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{BR.map(B => <tr key={B.id}><td>{lang === 'en' ? B.enL : B.ukL}</td><td>{B.lanes[0]}</td><td>{B.ded ? T.me.dedYes : T.me.dedNo}</td><td>{B.opened}</td></tr>)}</tbody>
          </table>
          <dl className="glossary kb-params">{T.me.params.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        </Panel>
        <Panel title={T.me.profile} sub={T.me.profileSub}>
          <Profile T={T} fmt={fmt} />
        </Panel>
      </div>
      <div className="grid sm-two" ref={filesRef}>
        <Panel title={T.me.files} sub={T.me.filesSub}>
          <div className="sm-files">
            <div><Button icon="download" kind="primary" onClick={dlFlows}>{T.me.dlCsv}</Button><p>{T.me.dlCsvHint}</p></div>
            <div><Button icon="download" onClick={dlRoutes}>{T.me.dlRoute}</Button><p>{T.me.dlRouteHint}</p></div>
          </div>
        </Panel>
        <Panel title={T.me.sources}>
          <ul className="kb-src">{T.me.srcList.map(([a, b], i) => <li key={a}><a href={LINKS[i]} target="_blank" rel="noopener noreferrer">{a}<Icon name="link" size={12} /></a><span>{b}</span></li>)}</ul>
        </Panel>
      </div>
      <Panel title={T.me.glossary}>
        <dl className="glossary kb-gl">{T.me.gl.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      </Panel>
    </>
  );
}
