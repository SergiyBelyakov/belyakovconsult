// Резерви і валютний ринок: склад резервів за 20+ років, розклад щомісячної зміни резервів на операції НБУ
// й інші потоки, купівля готівкової валюти населенням.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { TimeChart, C, BRAND, dn, mIdx, mMid } from '../charts.jsx';
import { aPts, mPts } from '../common.jsx';

export default function Reserves({ ctx }) {
  const { T, fmt, D, track } = ctx;
  const t = T.r;
  const R = D.res;
  const last = D.res.totP[D.res.totP.length - 1][0] + 20;
  const lo0 = D.res.totP[0][0];
  const presets = { '5y': last - 5 * 365, '10y': last - 10 * 365, all: lo0 };
  const [preset, setPreset] = useState('all');
  const [win, setWin] = useState([lo0, last]);
  const pick = k => { setPreset(k); setWin([presets[k], last]); track('preset', { k }); };
  const bn = arr => aPts(R.d0, arr.map(v => (v == null ? null : v / 1e3)));
  const comp = [
    { id: 'fx', label: t.cFx, color: C.res, kind: 'stack', pts: bn(R.fx) },
    { id: 'gold', label: t.cGold, color: BRAND.amber, kind: 'stack', pts: bn(R.gold) },
    { id: 'sdr', label: t.cSdr, color: BRAND.violet, kind: 'stack', pts: bn(R.sdr) },
    { id: 'imf', label: t.cImf, color: BRAND.cyan, kind: 'stack', pts: bn(R.imf) },
    { id: 'oth', label: t.cOth, color: '#64748B', kind: 'stack', pts: bn(R.oth) },
  ].map(s => ({ ...s, fmt: v => fmt.num(v, 1) + ' ' + T.bnUsdShort, tol: 20 }));
  const shown = comp.filter(s => s.pts.some(p => p[1] > 0.05));
  const lastIdx = R.tot.length - 1;
  const xDay = (x, px) => fmt.day(px ?? x);
  const xMon = (x, px) => fmt.month(mIdx(new Date((px ?? x) * 864e5).toISOString().slice(0, 7)));

  // розклад зміни резервів
  const dk0 = D.dec.k0;
  const decS = [
    { id: 'nbu', label: t.dNbu, color: C.pos, kind: 'bar', pts: mPts(dk0, D.dec.nbu.map(v => (v == null ? null : v / 1e3))), fmt: v => fmt.signed(v, 2) + ' ' + T.bnUsdShort },
    { id: 'oth', label: t.dOth, color: BRAND.amber, kind: 'bar', pts: mPts(dk0, D.dec.oth.map(v => (v == null ? null : v / 1e3))), fmt: v => fmt.signed(v, 2) + ' ' + T.bnUsdShort },
    { id: 'd', label: t.dTot, color: '#F4F6F8', kind: 'dot', pts: mPts(dk0, D.dec.d.map(v => (v == null ? null : v / 1e3))), fmt: v => fmt.signed(v, 2) + ' ' + T.bnUsdShort, tol: 20 },
  ];
  const d0 = mMid(mIdx(dk0)) - 20, d1 = mMid(mIdx(dk0) + D.dec.d.length - 1) + 20;
  const [dw, setDw] = useState([Math.max(d0, dn('2021-06-01')), d1]);
  const hh = [{ id: 'hh', label: t.hhCash, color: C.fc, kind: 'bar', pts: mPts(D.fxm.k0, D.fxm.hhCash.map(v => (v == null ? null : v / 1e3))), fmt: v => fmt.signed(v, 2) + ' ' + T.bnUsdShort }];
  const sums = useMemo(() => t.sums(fmt, D), []);

  return (
    <>
      <Panel title={t.resTitle} sub={t.resSub(fmt, D)} className="nb-main"
        aside={<Segmented value={preset} onChange={pick} label={t.period} options={Object.keys(presets).map(k => ({ value: k, label: t.presets[k] }))} />}>
        <div className="nb-idx-lg">
          {shown.map(s => <span key={s.id} className="nb-idx-b static" style={{ '--c': s.color }}><i />{s.label}<b>{fmt.num(R[s.id][lastIdx] / 1e3, R[s.id][lastIdx] < 1000 ? 2 : 1)}</b></span>)}
        </div>
        <TimeChart series={shown} win={win} height={360} yFmt={v => fmt.num(v, 0)} fmt={fmt} fmtX={xDay} label={t.resTitle} zero
          tipNote={x => { const i = D.res.totP.findIndex(p => Math.abs(p[0] - x) < 16); return i >= 0 ? <span className="nb-tip-note"><i /><em>{t.total}</em><b>{fmt.num(D.res.totP[i][1] / 1e3, 1)} {T.bnUsdShort}</b></span> : null; }}
          nav={{ pts: D.res.totP, lo: lo0, hi: last, setWin: w => { setPreset(''); setWin(w); }, color: C.res, label: T.navLabel, minSpan: 365 }} />
        <p className="oe-note">{t.resNote(fmt, D)}</p>
      </Panel>

      <Panel title={t.decTitle} sub={t.decSub}>
        <div className="nb-lg"><i className="nb-lg-area" style={{ background: C.pos }} />{t.dNbu}<i className="nb-lg-area" style={{ background: BRAND.amber }} />{t.dOth}<i className="nb-lg-dot" style={{ background: '#F4F6F8' }} />{t.dTot}</div>
        <TimeChart series={decS} win={dw} height={340} yFmt={v => fmt.num(v, 0)} fmt={fmt} fmtX={xMon} label={t.decTitle} live={false}
          nav={{ pts: mPts(dk0, D.dec.d.map(v => (v == null ? null : v / 1e3))), lo: d0, hi: d1, setWin: setDw, color: '#F4F6F8', label: T.navLabel, minSpan: 180 }} />
        <div className="nb-sums">
          {sums.map((s, k) => <div key={k} className="nb-sum" style={{ '--c': s.c }}><em>{s.label}</em><b>{s.value}</b><p>{s.text}</p></div>)}
        </div>
        <p className="oe-note">{t.decNote(fmt, D)}</p>
      </Panel>

      <Panel title={t.hhTitle} sub={t.hhSub}>
        <TimeChart series={hh} win={[d0, d1]} height={240} yFmt={v => fmt.num(v, 1)} fmt={fmt} fmtX={xMon} label={t.hhTitle} live={false} />
        <p className="oe-note">{t.hhNote(fmt, D)}</p>
      </Panel>
    </>
  );
}
