// Вода на знімках: сім оптичних моделей (Sentinel-2) і чотири радарні (Sentinel-1) на карті долини, площа води за весну
// поруч із витратою, якість моделей (постійна вода, стабільна суша, сніг, згода між моделями), пастки.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { TimeChart } from '../../../flood-demo/src/charts.jsx';
import { MaskCanvas, Legend } from '../map.jsx';
import { D, BRAND, S2M, S1M, WCOL, WBIT, WATER_C, SNOW_C, CLOUD_C, ymd, useBits, slice } from '../common.jsx';

const W2 = D.water?.s2, W1 = D.water?.s1, MP = D.maps || {};
const temp = (m, i) => (m.basin[i] != null && m.perm[i] != null ? m.basin[i] - m.perm[i] : null);
// дата, з якої відкривається карта: для оптики перший ясний знімок після піку (той самий, що «після» на огляді), для
// радара прохід, найближчий до піку витрати
const startIdx = s => {
  const L = (s === 's2' ? MP.s2 : MP.s1) || [];
  if (!L.length) return 0;
  if (s === 's2' && MP.swipe) { const k = L.findIndex(x => x.date === MP.swipe.dateAfter); if (k >= 0) return k; }
  const pk = D.meta.focalPeak ? Date.parse(D.meta.focalPeak.qmaxDate) : 0;
  let best = 0;
  L.forEach((x, k) => { if (Math.abs(Date.parse(ymd(x.date)) - pk) < Math.abs(Date.parse(ymd(L[best].date)) - pk)) best = k; });
  return best;
};

export default function Water({ ctx }) {
  const { T, fmt, series, assetBase, track } = ctx;
  const t = T.wt;
  const [sensor, setSensor] = useState(MP.s2?.length ? 's2' : 's1');
  const list = (sensor === 's2' ? MP.s2 : MP.s1) || [];
  const [di, setDi] = useState(() => startIdx(MP.s2?.length ? 's2' : 's1'));
  const cur = list[Math.min(di, list.length - 1)];
  const models = sensor === 's2' ? S2M : S1M;
  const [model, setModel] = useState('agree');
  const [bg, setBg] = useState('tc');
  const bits = useBits(cur ? assetBase + 'data/dniester/' + cur.bits : null);
  const Wd = sensor === 's2' ? W2 : W1;
  const idx = cur && Wd ? Wd.dates.findIndex((d, i) => d === cur.date && (sensor === 's2' || Wd.orbit[i] === cur.orbit)) : -1;
  const img = cur ? assetBase + 'data/dniester/' + (sensor === 's2' ? (bg === 'fc' ? cur.fc : cur.tc) : cur.vv) : null;

  // площа води за весну: моделі (км², ліва вісь) і витрата в Заліщиках (права вісь)
  const ch = useMemo(() => {
    if (!series || !Wd) return null;
    const a = `${D.meta.focal}-02-01`, b = `${D.meta.focal}-05-31`;
    const s = slice(series, 'q', a, b);
    const pos = new Map(s.dates.map((d, i) => [d, i]));
    const out = { dates: s.dates, h: s.v, m: {} };
    const thr = sensor === 's2' ? 0.6 : 0.9;
    const share = sensor === 's2' ? Wd.clear : Wd.cover;
    // без снігу: на снігу оптичні індекси й радар бачать «воду», і такі дати показано в пастках, а не тут
    const dry = i => (sensor === 's2' ? Wd.snow[i] < 0.2 * Wd.clear[i] * Wd.zones.basin : Wd.scf?.[i] != null && Wd.scf[i] < 0.2);
    for (const m of models) {
      const v = new Array(s.dates.length).fill(null);
      Wd.dates.forEach((d, i) => { const j = pos.get(ymd(d)); const x = temp(Wd.models[m], i); if (j != null && share[i] >= thr && dry(i) && x != null) v[j] = Math.max(v[j] ?? -1, x); });
      out.m[m] = v;
    }
    return out;
  }, [series, sensor]);
  const hs = ch ? ch.h.filter(Number.isFinite) : [];
  const hDom = hs.length ? [Math.floor(Math.min(...hs) / 50) * 50, Math.ceil(Math.max(...hs) / 50) * 50] : [0, 1];

  const qual = models.map(m => {
    const M = Wd?.models[m]; if (!M) return null;
    const ok = (sensor === 's2' ? Wd.clear : Wd.cover).map(v => v >= (sensor === 's2' ? 0.3 : 0.6));
    const avg = a => { const f = a.filter((v, i) => ok[i] && Number.isFinite(v)); return f.length ? f.reduce((x, y) => x + y, 0) / f.length : NaN; };
    const snowShare = (() => { let w = 0, s = 0; M.basin.forEach((v, i) => { if (ok[i] && Number.isFinite(v) && Number.isFinite(M.on_snow[i])) { w += v; s += M.on_snow[i]; } }); return w > 0 ? s / w : NaN; })();
    const ious = Object.entries(Wd.iou).filter(([k, v]) => v != null && k.split('|').includes(m)).map(([, v]) => v);
    return { m, recall: avg(M.recall), fa: avg(M.fa), snow: snowShare, rho: Wd.gauge[m]?.rho, iou: ious.length ? ious.reduce((a, b) => a + b, 0) / ious.length : NaN };
  }).filter(Boolean);

  return (
    <>
      <Panel title={t.mapTitle} sub={t.mapSub}
        aside={<Segmented value={sensor} onChange={v => { setSensor(v); setDi(startIdx(v)); setModel('agree'); track('sensor', { v }); }} label={t.sensor}
          options={[{ value: 's2', label: 'Sentinel-2' }, { value: 's1', label: 'Sentinel-1' }]} />}>
        <div className="sf-mapbar">
          <div className="sf-years" role="group" aria-label={t.datePick}>
            {list.map((d, i) => <button key={d.date + (d.orbit || '')} type="button" className={i === di ? 'on' : ''} onClick={() => { setDi(i); track('date', { sensor, d: d.date }); }}>{fmt.date(ymd(d.date))}</button>)}
          </div>
          {sensor === 's2' && <Segmented value={bg} onChange={setBg} label={t.bands} options={[{ value: 'tc', label: t.bandTc }, { value: 'fc', label: t.bandFc }]} />}
        </div>
        <div className="sf-models" role="group" aria-label={t.modelPick}>
          <button type="button" className={model === 'agree' ? 'on' : ''} style={{ '--c': WATER_C }} onClick={() => setModel('agree')}><i />{t.agree}</button>
          {models.map(m => <button key={m} type="button" className={model === m ? 'on' : ''} style={{ '--c': WCOL[m] }} onClick={() => { setModel(m); track('model', { m }); }}><i />{T.wm[m]}</button>)}
        </div>
        {cur && (
          <div className="sf-side" style={{ marginTop: 10 }}>
            <div className="sf-img" style={{ aspectRatio: `${cur.w} / ${cur.h}` }}>
              <img className="sf-img-layer" src={img} alt={t.imgAlt(sensor, fmt.date(ymd(cur.date)))} width={cur.w} height={cur.h} />
              {bits && <MaskCanvas bits={bits} bit={model === 'agree' ? 'agree' : WBIT[model]} models={models.map(m => WBIT[m])} color={WCOL[model] || WATER_C} showSnow={sensor === 's2'} />}
            </div>
            <div>
              {idx >= 0 && (
                <div className="scroll">
                <table className="data-table sf-table compact" style={{ minWidth: 0 }}>
                  <thead><tr><th>{t.colModel}</th><th className="num">{t.colTemp}</th><th className="num">{t.colAll}</th></tr></thead>
                  <tbody>
                    {models.map(m => (
                      <tr key={m} className={'plain-row' + (model === m ? ' on' : '')}>
                        <td><i className="sf-dot" style={{ background: WCOL[m] }} />{T.wm[m]}</td>
                        <td className="num">{fmt.num(temp(Wd.models[m], idx), 1)}</td>
                        <td className="num">{fmt.num(Wd.models[m].basin[idx], 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              )}
              <p className="sf-note">{t.dateNote(sensor, Wd, idx, fmt)}</p>
            </div>
          </div>
        )}
        <Legend items={model === 'agree'
          ? [{ color: '#123A5C', label: t.agreeFew }, { color: '#B9F6FF', label: t.agreeAll }, ...(sensor === 's2' ? [{ color: SNOW_C, label: t.legSnow }] : []), { color: CLOUD_C, label: sensor === 's2' ? t.legCloud : t.legNoData }]
          : [{ color: WCOL[model], label: T.wm[model] }, ...(sensor === 's2' ? [{ color: SNOW_C, label: t.legSnow }] : []), { color: CLOUD_C, label: sensor === 's2' ? t.legCloud : t.legNoData }]} />
      </Panel>

      <Panel title={t.tsTitle(sensor)} sub={t.tsSub(sensor)}>
        {ch ? (
          <TimeChart dates={ch.dates} height={320} fmt={fmt} label={t.tsTitle(sensor)} yFmt={v => fmt.int(v)} rFmt={v => fmt.int(v)} rDomain={hDom}
            yTitle={T.km2} rTitle={t.level}
            series={[
              { id: 'h', label: t.level, v: ch.h, color: BRAND.pale, axis: 'right', w: 1.6, dash: '5 4' },
              ...models.map(m => ({ id: m, label: T.wm[m], v: ch.m[m], color: WCOL[m], kind: 'dots', r: 3.4, fmt: v => fmt.num(v, 1) + ' ' + T.km2 })),
            ]} />
        ) : <p className="oe-note">{T.loading}</p>}
        <Legend items={[{ color: BRAND.pale, label: t.level, kind: 'line' }, ...models.map(m => ({ color: WCOL[m], label: T.wm[m], kind: 'dot' }))]} />
        <p className="sf-note">{t.tsNote(sensor, fmt)}</p>
      </Panel>

      <Panel title={t.qTitle(sensor)} sub={t.qSub(sensor)}>
        <div className="scroll">
          <table className="data-table sf-table" style={{ minWidth: 700 }}>
            <thead><tr>{t.qCols(sensor).map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {qual.map(q => (
                <tr key={q.m} className="plain-row">
                  <td><i className="sf-dot" style={{ background: WCOL[q.m] }} />{T.wm[q.m]}<small>{t.desc[q.m]}</small></td>
                  <td className="num">{fmt.pct(q.recall * 100, 0)}</td>
                  <td className="num">{q.fa * 100 < 0.005 ? '< ' + fmt.num(0.01, 2) + '%' : fmt.num(q.fa * 100, 2) + '%'}</td>
                  <td className="num">{Number.isFinite(q.snow) ? fmt.pct(q.snow * 100, 0) : '·'}</td>
                  {sensor === 's1' && <td className="num">{Number.isFinite(q.rho) ? fmt.num(q.rho, 2) : '·'}</td>}
                  <td className="num">{fmt.num(q.iou, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="oe-note">{t.qNote(sensor, fmt, qual)}</p>
      </Panel>

      <div className="sf-two">
        {t.traps(fmt).map(tr => <div key={tr[0]} className="oe-callout"><strong>{tr[0]}</strong><p>{tr[1]}</p></div>)}
      </div>
    </>
  );
}
