// Гроші і банки: зростання грошової маси, частка готівки, депозити в гривні й валюті та доларизація,
// ОВДП проти кредитів бізнесу, кількість банків і прибутковість.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { TimeChart, C, BRAND, dn } from '../charts.jsx';
import { aPts } from '../common.jsx';

export default function Money({ ctx }) {
  const { T, fmt, D, track } = ctx;
  const t = T.m2;
  const M = D.money, B = D.banks;
  const yoy = arr => arr.map((v, i) => (i >= 12 && v != null && arr[i - 12] ? (v / arr[i - 12] - 1) * 100 : null));
  const mp = (arr, n = 1) => aPts(M.d0, arr);
  const last = aPts(M.d0, M.m3).slice(-1)[0][0] + 20;
  const lo0 = aPts(M.d0, M.m3)[12][0] - 20;
  const presets = { '5y': last - 5 * 365, '10y': last - 10 * 365, all: lo0 };
  const [preset, setPreset] = useState('10y');
  const [win, setWin] = useState([presets['10y'], last]);
  const pick = k => { setPreset(k); setWin([presets[k], last]); track('preset', { k }); };
  const xDay = (x, px) => fmt.day(px ?? x);
  const pf = v => fmt.pct(v, 1);
  const mser = [
    { id: 'm0', label: t.m0, color: C.usd, pts: mp(yoy(M.m0)), fmt: pf, tol: 20 },
    { id: 'm1', label: t.m1, color: C.eur, pts: mp(yoy(M.m1)), fmt: pf, tol: 20 },
    { id: 'm3', label: t.m3, color: BRAND.violet, pts: mp(yoy(M.m3)), fmt: pf, tol: 20 },
  ];
  const cash = [{ id: 'cash', label: t.cash, color: C.usd, kind: 'area', pts: mp(M.m0.map((v, i) => (v != null && M.m3[i] ? (100 * v) / M.m3[i] : null))), fmt: pf, tol: 20 }];

  const bp = arr => aPts(B.d0, arr);
  const b0 = bp(B.assets)[0][0] - 20, b1 = bp(B.assets).slice(-1)[0][0] + 20;
  const bw = [b0, b1];
  const depNC = B.hhNC.map((v, i) => (v != null && B.coNC[i] != null ? v + B.coNC[i] : null));
  const depFC = B.hhFC.map((v, i) => (v != null && B.coFC[i] != null ? v + B.coFC[i] : null));
  const bnf = v => fmt.num(v, 0) + ' ' + T.bnUahShort;
  const dep = [
    { id: 'nc', label: t.depNC, color: C.nc, kind: 'stack', pts: bp(depNC), fmt: bnf, tol: 20 },
    { id: 'fc', label: t.depFC, color: C.fc, kind: 'stack', pts: bp(depFC), fmt: bnf, tol: 20 },
  ];
  const dollar = [{ id: 'dol', label: t.dollar, color: C.fc, kind: 'area', pts: bp(depFC.map((v, i) => (v != null && depNC[i] != null ? (100 * v) / (v + depNC[i]) : null))), fmt: pf, tol: 20 }];
  const assets = [
    { id: 'corp', label: t.corp, color: C.usd, pts: bp(B.corp), fmt: bnf, tol: 20 },
    { id: 'iglb', label: t.iglb, color: C.eur, pts: bp(B.iglb), fmt: bnf, tol: 20 },
    { id: 'ret', label: t.retail, color: BRAND.violet, pts: bp(B.retail), fmt: bnf, tol: 20 },
  ];
  const segs = D.kpi.iglb.segs.map(([a, b]) => ({ x0: dn(a) - 15, x1: dn(b) + 15, color: C.eur, op: 0.08, label: t.iglbSpan }));
  const nb = [
    { id: 'n', label: t.nBanks, color: C.usd, kind: 'step', pts: bp(B.n), fmt: v => fmt.num(v, 0), tol: 20 },
    { id: 'nf', label: t.nForeign, color: C.eur, kind: 'step', pts: bp(B.nF), fmt: v => fmt.num(v, 0), tol: 20 },
  ];
  const roe = [{ id: 'roe', label: t.roe, color: C.res, pts: bp(B.roe), fmt: pf, tol: 20 }];

  return (
    <>
      <Panel title={t.mTitle} sub={t.mSub(fmt, D)} className="nb-main"
        aside={<Segmented value={preset} onChange={pick} label={t.period} options={Object.keys(presets).map(k => ({ value: k, label: t.presets[k] }))} />}>
        <div className="nb-lg">{mser.map(s => <span key={s.id}><i className="nb-lg-line" style={{ background: s.color }} />{s.label}</span>)}</div>
        <TimeChart series={mser} win={win} height={320} zero yFmt={v => fmt.num(v, 0) + '%'} fmt={fmt} fmtX={xDay} label={t.mTitle}
          nav={{ pts: mp(yoy(M.m3)), lo: lo0, hi: last, setWin: w => { setPreset(''); setWin(w); }, color: BRAND.violet, label: T.navLabel, minSpan: 365 }} />
        <h4 className="nb-h4">{t.cashTitle}</h4>
        <TimeChart series={cash} win={win} height={150} small yFmt={v => fmt.num(v, 0) + '%'} fmt={fmt} fmtX={xDay} label={t.cashTitle} />
        <p className="oe-note">{t.mNote(fmt, D)}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.depTitle} sub={t.depSub(fmt, D)}>
          <div className="nb-lg">{dep.map(s => <span key={s.id}><i className="nb-lg-area" style={{ background: s.color }} />{s.label}</span>)}</div>
          <TimeChart series={dep} win={bw} height={250} yFmt={v => fmt.num(v, 0)} fmt={fmt} fmtX={xDay} label={t.depTitle} zero />
          <h4 className="nb-h4">{t.dollarTitle}</h4>
          <TimeChart series={dollar} win={bw} height={140} small yFmt={v => fmt.num(v, 0) + '%'} fmt={fmt} fmtX={xDay} label={t.dollarTitle} />
          <p className="oe-note">{t.depNote(fmt, D)}</p>
        </Panel>
        <Panel title={t.aTitle} sub={t.aSub(fmt, D)}>
          <div className="nb-lg">{assets.map(s => <span key={s.id}><i className="nb-lg-line" style={{ background: s.color }} />{s.label}</span>)}<span><i className="nb-lg-area" style={{ background: C.eur, opacity: 0.4 }} />{t.iglbSpan}</span></div>
          <TimeChart series={assets} win={bw} height={250} yFmt={v => fmt.num(v, 0)} fmt={fmt} fmtX={xDay} label={t.aTitle} zero spans={segs.map(s => ({ ...s, label: null }))} />
          <p className="oe-note">{t.aNote(fmt, D)}</p>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={t.nTitle} sub={t.nSub(fmt, D)}>
          <div className="nb-lg">{nb.map(s => <span key={s.id}><i className="nb-lg-line" style={{ background: s.color }} />{s.label}</span>)}</div>
          <TimeChart series={nb} win={bw} height={220} zero yFmt={v => fmt.num(v, 0)} fmt={fmt} fmtX={xDay} label={t.nTitle} />
        </Panel>
        <Panel title={t.roeTitle} sub={t.roeSub(fmt, D)}>
          <TimeChart series={roe} win={bw} height={220} zero yFmt={v => fmt.num(v, 0) + '%'} fmt={fmt} fmtX={xDay} label={t.roeTitle} />
        </Panel>
      </div>
    </>
  );
}
