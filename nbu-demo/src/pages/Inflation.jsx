// Інфляція і облікова ставка: річна інфляція, ставка, реальна ставка між ними й ціль НБУ; спіраль інфляції;
// теплова карта груп товарів; карта областей з повзунком місяців; переніс курсу в ціни (кореляція за лагами й регресія).
import { useMemo, useState } from 'react';
import { Panel, Segmented, Button } from '../../../dashboard/src/ui.jsx';
import { TimeChart, Spiral, Heatmap, Dumbbell, UaMap, Scatter, LagBars, DivLegend, C, SEQW, dn, mIdx, mStr, mMid } from '../charts.jsx';
import { GROUP3 } from '../../../chart-gallery/src/palette.js';

const GR = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

export default function Inflation({ ctx }) {
  const { T, fmt, D, track } = ctx;
  const t = T.i;
  const cpi = D.cpi, k0 = cpi.k0n, k1 = cpi.k1n;
  const last = Math.max(D.lastKey, mMid(k1));
  const lo0 = mMid(k0) - 15;
  const presets = { '5y': last - 5 * 365, '10y': last - 10 * 365, all: lo0 };
  const [preset, setPreset] = useState('all');
  const [win, setWin] = useState([lo0, last]);
  const [core, setCore] = useState(false);
  const pick = k => { setPreset(k); setWin([presets[k], last]); track('preset', { k }); };
  const xMon = (x, px) => fmt.month(mIdx(new Date((px ?? x) * 864e5).toISOString().slice(0, 7)));
  const series = [
    { id: 'key', label: t.sKey, color: C.key, kind: 'step', pts: D.key.policy, fmt: v => fmt.pct(v, 1), w: 2.2 },
    { id: 'cpi', label: t.sCpi, color: C.cpi, pts: cpi.yyP, tol: 20, fmt: v => fmt.pct(v, 1), w: 2.4 },
    { id: 'core', label: t.sCore, color: C.core, pts: cpi.coreP, tol: 20, fmt: v => fmt.pct(v, 1), hidden: !core, w: 1.6, glow: false },
  ];
  const [playing, setPlaying] = useState(false);

  // теплова карта: останні п'ять років за групами
  const hk0 = Math.max(k0, k1 - 59);
  const rows = useMemo(() => [
    { id: 'Total', label: t.total, bold: true, get: k => cpi.at(cpi.yy, k) },
    ...GR.map(g => ({ id: g, label: T.groups[g], get: k => cpi.at(cpi.g[g], k) })),
  ], []);
  const db = useMemo(() => [{ id: 'Total', label: t.total, bold: true, a: cpi.at(cpi.yy, k1 - 12), b: cpi.at(cpi.yy, k1) },
    ...GR.map(g => ({ id: g, label: T.groups[g], a: cpi.at(cpi.g[g], k1 - 12), b: cpi.at(cpi.g[g], k1) })).sort((p, q) => q.b - p.b)], []);

  // карта областей
  const regIds = Object.keys(D.reg.yy);
  const rk0 = mIdx(D.reg.k0);
  const kFirstMap = rk0 + 11;
  const [mk, setMk] = useState(k1);
  const mapVals = useMemo(() => Object.fromEntries(regIds.map(id => [id, D.reg.yy[id][mk - rk0]]).filter(([, v]) => v != null)), [mk]);
  const vs = Object.values(mapVals);
  const vmin = Math.min(...vs), vmax = Math.max(...vs);
  const breaks = Array.from({ length: 6 }, (_, i) => vmin + ((vmax - vmin) * i) / 5);
  const scale = v => SEQW[2 + Math.min(4, Math.floor(((v - vmin) / (vmax - vmin || 1)) * 5))];
  const ranked = Object.entries(mapVals).sort((a, b) => b[1] - a[1]);

  // переніс курсу
  const P = D.an.pass;
  const eraOf = k => (k < mIdx('2015-01') ? 0 : k < mIdx('2022-01') ? 1 : 2);
  const pts = P.pts.map(([x, y, m]) => ({ x, y, g: eraOf(mIdx(m)), label: fmt.month(mIdx(m)) }));
  const groups = t.eras.map((l, i) => ({ label: l, color: GROUP3[i] }));

  return (
    <>
      <Panel title={t.mainTitle} sub={t.mainSub} className="nb-main"
        aside={<Segmented value={preset} onChange={pick} label={t.period} options={Object.keys(presets).map(k => ({ value: k, label: t.presets[k] }))} />}>
        <div className="nb-ctl-row">
          <span className="nb-lg">
            <i className="nb-lg-line" style={{ background: C.key }} />{t.sKey}
            <i className="nb-lg-line" style={{ background: C.cpi }} />{t.sCpi}
            <i className="nb-lg-area" style={{ background: C.pos }} />{t.lgPos}
            <i className="nb-lg-area" style={{ background: C.neg }} />{t.lgNeg}
            <i className="nb-lg-band" />{t.lgTarget}
          </span>
          <button type="button" className={'nb-toggle' + (core ? ' on' : '')} aria-pressed={core} onClick={() => setCore(!core)}><i style={{ background: C.core }} />{t.sCore}</button>
        </div>
        <TimeChart series={series} win={win} height={380} zero yFmt={v => fmt.num(v, 0) + '%'} fmt={fmt} fmtX={xMon} label={t.mainTitle}
          between={{ a: 'key', b: 'cpi', pos: C.pos, neg: C.neg }}
          bands={[{ y0: 4, y1: 6, x0: dn('2020-01-01'), line: 5, label: t.target, fit: false }]}
          tipNote={x => { const k = mIdx(new Date(x * 864e5).toISOString().slice(0, 7)); const rv = D.an.real.v[k - mIdx(D.an.real.k0)]; return rv != null ? <span className="nb-tip-note"><i style={{ background: rv >= 0 ? C.pos : C.neg }} /><em>{t.sReal}</em><b>{fmt.pp(rv, 1)}</b></span> : null; }}
          nav={{ pts: cpi.yyP, lo: lo0, hi: last, setWin: w => { setPreset(''); setWin(w); }, color: C.cpi, label: T.navLabel, minSpan: 180 }} />
        <p className="oe-note">{t.mainNote(fmt, D)}</p>
      </Panel>

      <div className="grid nb-two-a">
        <Panel title={t.spTitle} sub={t.spSub(fmt, D)}
          aside={<Button icon={playing ? 'pause' : 'play'} onClick={() => { setPlaying(!playing); track('spiral', { play: !playing }); }}>{playing ? t.pause : t.play}</Button>}>
          <Spiral k0={k0} vals={cpi.yy} fmt={fmt} T={t} playing={playing} setPlaying={setPlaying} rings={[0, 5, 10, 20, 40, 60]} />
          <p className="oe-note">{t.spNote(fmt, D)}</p>
        </Panel>
        <Panel title={t.dbTitle(fmt.month(k1), fmt.month(k1 - 12))} sub={t.dbSub}>
          <Dumbbell rows={db} fmt={fmt} T={t} />
          <div className="nb-lg nb-lg-db"><i className="nb-lg-dot" style={{ background: '#64748B' }} />{fmt.month(k1 - 12)}<i className="nb-lg-dot" style={{ background: C.cpi }} />{fmt.month(k1)}</div>
          <p className="oe-note">{t.dbNote(fmt, db)}</p>
        </Panel>
      </div>

      <Panel title={t.heatTitle} sub={t.heatSub(fmt.month(hk0), fmt.month(k1))}>
        <Heatmap rows={rows} k0={hk0} k1={k1} fmt={fmt} T={t} thresholds={[1, 6, 15]} />
        <DivLegend thresholds={[1, 6, 15]} fmt={fmt} T={T} labels={[t.cheaper, t.dearer]} />
      </Panel>

      <Panel title={t.mapTitle(fmt.month(mk))} sub={t.mapSub(fmt, D)}>
        <div className="nb-map-wrap">
          <UaMap values={mapVals} fmt={fmt} T={t} scale={scale} />
          <div className="nb-map-side">
            <div className="nb-scale">
              {SEQW.slice(2, 7).map((c, i) => <span key={c}><i style={{ background: c }} />{fmt.num(breaks[i], 1)}…{fmt.num(breaks[i + 1], 1)}%</span>)}
              <span><i className="nb-hatch" />{t.noData}</span>
            </div>
            <ol className="nb-rank">
              {ranked.slice(0, 3).map(([id, v]) => <li key={id}><span>{t.region(id)}</span><b>{fmt.pct(v, 1)}</b></li>)}
              <li className="nb-rank-gap">…</li>
              {ranked.slice(-3).map(([id, v]) => <li key={id}><span>{t.region(id)}</span><b>{fmt.pct(v, 1)}</b></li>)}
            </ol>
          </div>
        </div>
        <div className="nb-slider">
          <span>{fmt.monthS(kFirstMap)}</span>
          <input type="range" min={kFirstMap} max={k1} value={mk} onChange={e => setMk(+e.target.value)} aria-label={t.mapSlider} aria-valuetext={fmt.month(mk)} />
          <span>{fmt.monthS(k1)}</span>
        </div>
        <p className="oe-note">{t.mapNote(fmt, D, vmax - vmin)}</p>
      </Panel>

      <Panel title={t.ptTitle} sub={t.ptSub(fmt, P)}>
        <div className="grid nb-two-b">
          <div>
            <Scatter pts={pts} groups={groups} fit={{ a: P.a, b: P.b }} xFmt={v => fmt.num(v, 0) + '%'} yFmt={v => fmt.num(v, 0) + '%'}
              xLabel={t.ptX(P.best)} yLabel={t.ptY} fmt={fmt} T={t} label={t.ptTitle} />
            <div className="nb-lg">{groups.map(g => <span key={g.label}><i className="nb-lg-dot" style={{ background: g.color }} />{g.label}</span>)}<span><i className="nb-lg-line" style={{ background: C.ruby }} />{t.ptFit}</span></div>
          </div>
          <div>
            <h4 className="nb-h4">{t.lagTitle}</h4>
            <LagBars r={P.r} best={P.best} fmt={fmt} T={t} />
            <table className="nb-table nb-eras">
              <thead><tr>{t.eraCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {[['all', P], ['old', D.an.passOld], ['new', D.an.passNew]].map(([k, p]) => (
                  <tr key={k}><td>{t.eraName(k, fmt, p)}</td><td className="num">{p.best}</td><td className="num">{fmt.num(p.b, 2)}</td><td className="num">{fmt.num(p.r2, 2)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="oe-note">{t.ptNote(fmt, P, D)}</p>
      </Panel>
    </>
  );
}
