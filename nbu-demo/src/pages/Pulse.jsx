// Пульс: стрічка курсів, плитки головних показників, макропанорама з чотирьох синхронних графіків і висновки,
// які браузер рахує з щойно завантажених даних НБУ.
import { useMemo, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Segmented } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { TimeChart, Spark, Gauge, C, dn, mIdx, mMid } from '../charts.jsx';
import { crisisSpans, streak, aPts, mPts } from '../common.jsx';

const CUR = ['USD', 'EUR', 'PLN', 'GBP', 'CNY', 'CHF'];
const CC = { USD: C.usd, EUR: C.eur, PLN: C.pln, GBP: C.gbp, CNY: C.cny, CHF: C.chf };

export default function Pulse({ ctx }) {
  const { T, fmt, D, track, go } = ctx;
  const t = T.p;
  const [preset, setPreset] = useState('2007');
  const [hx, setHx] = useState(null);
  const last = D.lastFx;
  const lo0 = D.fx.USD.s;
  const presets = { '5y': last - 5 * 365, '10y': last - 10 * 365, '2007': dn('2007-01-01'), all: lo0 };
  const [win, setWin] = useState([presets['2007'], last]);
  const pick = k => { setPreset(k); setWin([presets[k], last]); track('preset', { k }); };
  const onWin = w => { setPreset(''); setWin(w); };
  const spans = crisisSpans().map(s => ({ ...s, color: C.neg, op: 0.08 }));
  const spansL = spans.map(s => ({ ...s, label: t.crisis(s.c.a.slice(0, 4), s.c.b.slice(0, 4)) }));
  const K = D.kpi;
  const keyP = D.key.policy, resP = D.res.totP.map(([x, v]) => [x, v / 1e3]);
  const fxSpark = c => D.fx[c].pts.slice(-180);
  const netP = mPts(D.fxm.k0, D.fxm.net).slice(-24).map(([x, v]) => [x, v / 1e3]);
  const realP = mPts(D.an.real.k0, D.an.real.v).slice(-60);
  const dollarP = useMemo(() => {
    const b = D.banks, out = [];
    b.hhNC.forEach((_, i) => { const fc = (b.hhFC[i] || 0) + (b.coFC[i] || 0), tot = fc + (b.hhNC[i] || 0) + (b.coNC[i] || 0); if (tot) out.push(100 * fc / tot); else out.push(null); });
    return aPts(b.d0, out);
  }, [D]);
  const xDay = x => fmt.day(x);
  const xMon = (x, px) => fmt.month(mIdx(new Date((px ?? x) * 864e5).toISOString().slice(0, 7)));

  return (
    <>
      <Ticker D={D} fmt={fmt} T={T} />
      <div className="nb-kpis">
        <Tile icon="uah" label={t.kUsd} value={fmt.rate4(K.usd.v)} unit={T.uahShort} chip={K.usd.d1} chipFmt={v => fmt.spct(v, 2)} up="bad"
          sub={t.kUsdSub(fmt, K.usd)} spark={<Spark pts={fxSpark('USD')} color={C.usd} />} onClick={() => go('fx')} />
        <Tile icon="uah" label={t.kEur} value={fmt.rate4(K.eur.v)} unit={T.uahShort} chip={K.tick.EUR.d} chipFmt={v => fmt.spct(v, 2)} up="bad"
          sub={t.kEurSub(fmt, K.eur)} spark={<Spark pts={fxSpark('EUR')} color={C.eur} />} onClick={() => go('fx', { q: { c: 'EUR' } })} />
        <Tile icon="percent" label={t.kKey} value={fmt.num(K.key.v, 1)} unit="%" chip={K.key.prev != null ? K.key.v - K.key.prev : null} chipFmt={v => fmt.pp(v, 1)} up="neutral"
          sub={t.kKeySub(fmt, K.key)} spark={<Spark pts={keyP.filter(p => p[0] > last - 4 * 365)} color={C.key} kind="step" />} onClick={() => go('inflation')} />
        <Tile icon="trend" label={t.kCpi(fmt.monthIn(mIdx(K.cpi.k)))} value={fmt.num(K.cpi.yy, 1)} unit="%" chip={K.cpi.yy12 != null ? K.cpi.yy - D.cpi.at(D.cpi.yy, mIdx(K.cpi.k) - 1) : null} chipFmt={v => fmt.pp(v, 1)} up="bad"
          sub={t.kCpiSub(fmt, K.cpi)} spark={<Gauge v={K.cpi.yy} band={[4, 6]} fmt={fmt} label={t.gaugeLabel} />} gauge onClick={() => go('inflation')} />
        <Tile icon="shield" label={t.kRes(fmt.dayIso(K.res.d))} value={fmt.num(K.res.v / 1e3, 1)} unit={T.bnUsdShort} chip={K.res.m1 / 1e3} chipFmt={v => fmt.signed(v, 1) + ' ' + T.bnUsdShort} up="good"
          sub={t.kResSub(fmt, K.res)} spark={<Spark pts={resP.filter(p => p[0] > last - 6 * 365)} color={C.res} />} onClick={() => go('reserves')} />
        <Tile icon="coins" label={t.kNbu(fmt.monthIn(mIdx(K.nbu.k)))} value={fmt.num(Math.abs(K.nbu.net) / 1e3, 1)} unit={T.bnUsdShort} chipText={K.nbu.net < 0 ? t.sold : t.bought} up="neutral"
          sub={t.kNbuSub(fmt, K.nbu)} spark={<Spark pts={netP} color={C.neg} zero />} onClick={() => go('reserves')} />
        <Tile icon="scale" label={t.kReal(fmt.monthIn(mIdx(K.real.k)))} value={fmt.signed(K.real.v, 1)} unit={T.ppShort} up="neutral"
          sub={t.kRealSub(fmt, K.real, streak(D.an.real.v, v => v > 0))} spark={<Spark pts={realP} color={K.real.v >= 0 ? C.res : C.neg} zero />} onClick={() => go('inflation')} />
        <Tile icon="wallet" label={t.kDollar(fmt.dayIso(K.dollar.d))} value={fmt.num(K.dollar.v, 1)} unit="%" up="neutral"
          sub={t.kDollarSub(fmt, dollarP)} spark={<Spark pts={dollarP} color={C.fc} />} onClick={() => go('money')} />
      </div>

      <Panel title={t.panTitle} sub={t.panSub} className="nb-pan"
        aside={<Segmented value={preset} onChange={pick} label={t.period} options={Object.keys(presets).map(k => ({ value: k, label: t.presets[k] }))} />}>
        <div className="nb-pan-row">
          <div className="nb-pan-h"><i style={{ background: C.usd }} />{t.panUsd}</div>
          <TimeChart series={[{ id: 'usd', label: t.panUsd, color: C.usd, kind: 'area', pts: D.fx.USD.pts, fmt: v => fmt.rate4(v) }]} win={win} height={150} small
            yFmt={v => fmt.num(v, v < 10 ? 1 : 0)} spans={spansL} hx={hx} setHx={setHx} fmt={fmt} fmtX={xDay} label={t.panUsd} />
        </div>
        <div className="nb-pan-row">
          <div className="nb-pan-h"><i style={{ background: C.cpi }} />{t.panCpi}<span className="nb-pan-band">{t.target}</span></div>
          <TimeChart series={[{ id: 'cpi', label: t.panCpi, color: C.cpi, pts: D.cpi.yyP, tol: 20, fmt: v => fmt.pct(v, 1) }]} win={win} height={130} small zero
            yFmt={v => fmt.num(v, 0) + '%'} spans={spans} bands={[{ y0: 4, y1: 6, x0: dn('2020-01-01'), line: 5, fit: false }]} hx={hx} setHx={setHx} fmt={fmt} fmtX={xMon} label={t.panCpi} />
        </div>
        <div className="nb-pan-row">
          <div className="nb-pan-h"><i style={{ background: C.key }} />{t.panKey}</div>
          <TimeChart series={[{ id: 'key', label: t.panKey, color: C.key, kind: 'step', pts: keyP, fmt: v => fmt.pct(v, 1) }]} win={win} height={120} small zero
            yFmt={v => fmt.num(v, 0) + '%'} spans={spans} hx={hx} setHx={setHx} fmt={fmt} fmtX={xDay} label={t.panKey} />
        </div>
        <div className="nb-pan-row">
          <div className="nb-pan-h"><i style={{ background: C.res }} />{t.panRes}</div>
          <TimeChart series={[{ id: 'res', label: t.panRes, color: C.res, kind: 'area', pts: resP, tol: 20, fmt: v => fmt.num(v, 1) + ' ' + T.bnUsdShort }]} win={win} height={150} small zero
            yFmt={v => fmt.num(v, 0)} spans={spans} hx={hx} setHx={setHx} fmt={fmt} fmtX={xDay} label={t.panRes}
            nav={{ pts: D.fx.USD.pts, lo: lo0, hi: last, setWin: onWin, color: C.usd, label: T.navLabel, minSpan: 180 }} />
        </div>
        <p className="oe-note">{t.panNote(fmt, D)}</p>
      </Panel>

      <Panel title={t.insTitle} sub={t.insSub(fmt, D)}>
        <div className="nb-ins">
          {t.insights(fmt, D).map((x, k) => (
            <button type="button" key={k} className="nb-in" onClick={() => go(x.go)} style={{ '--c': x.c }}>
              <span className="nb-in-ic"><Icon name={x.icon} size={16} /></span>
              <b>{x.title}</b>
              <p>{x.text}</p>
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}

// Плитка показника: велике число, зміна зі знаком і стрілкою, підпис, мініатюра
function Tile({ icon, label, value, unit, chip, chipFmt, chipText, up, sub, spark, onClick, gauge }) {
  const dir = chip == null ? 'flat' : chip > 0.0001 ? 'up' : chip < -0.0001 ? 'down' : 'flat';
  const tone = up === 'neutral' || dir === 'flat' ? 'neutral' : (dir === 'up') === (up === 'good') ? 'good' : 'bad';
  return (
    <button type="button" className={'nb-tile glass' + (gauge ? ' nb-tile-g' : '')} onClick={onClick}>
      <span className="nb-tile-top"><Icon name={icon} size={15} /><span>{label}</span></span>
      <span className="nb-tile-v"><b>{value}</b><small>{unit}</small></span>
      {(chip != null || chipText) && (
        <span className={'nb-chip ' + tone}>{dir !== 'flat' && <Icon name={dir === 'up' ? 'arrowUp' : 'arrowDown'} size={11} />}{chipText || chipFmt(chip)}</span>
      )}
      <span className="nb-tile-sub">{sub}</span>
      <span className="nb-tile-spark">{spark}</span>
    </button>
  );
}

// Біжучий рядок курсів: поточний офіційний курс і зміна до попереднього
function Ticker({ D, fmt, T }) {
  const items = CUR.filter(c => D.kpi.tick[c]).map(c => ({ c, ...D.kpi.tick[c] }));
  const row = items.map(x => (
    <span key={x.c} className="nb-tk">
      <i style={{ background: CC[x.c] }} /><b>{x.c}</b><span>{fmt.rate4(x.v)}</span>
      <em className={x.d > 0 ? 'up' : x.d < 0 ? 'down' : ''}>{x.d > 0 ? '▲' : x.d < 0 ? '▼' : '•'} {fmt.spct(x.d, 2)}</em>
    </span>
  ));
  return (
    <div className="nb-ticker glass" role="marquee" aria-label={T.p.tickLabel(fmt.day(D.lastFx))}>
      <span className="nb-ticker-l"><span className="nb-live-dot" />{T.p.tickHead(fmt.day(D.lastFx))}</span>
      <div className="nb-ticker-w"><div className="nb-ticker-t"><span className="nb-tk-set">{row}</span><span className="nb-tk-set" aria-hidden="true">{row}</span></div></div>
    </div>
  );
}
