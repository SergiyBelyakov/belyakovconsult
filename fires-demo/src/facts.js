// Похідні числа для текстів, карток і знахідок. Усе рахується з data.js (тобто з analyze.py), нічого не вписано вручну.
import { D, C, CI, REG, YEARS, VYEARS, NY, sum, mean, argmax } from './common.jsx';

const regShare = ids => { const t = sum(REG.map(r => sum(r.n))); return (100 * sum(REG.filter(r => ids.includes(r.id)).map(r => sum(r.n)))) / (t || 1); };

export function facts() {
  if (facts.cache) return facts.cache;
  const g = D.global;
  const total = sum(g.n);
  const avg = total / NY;
  const africa = regShare(['afn', 'afs']);
  const regsSorted = REG.map((r, i) => ({ i, s: r.share })).sort((a, b) => b.s - a.s);
  const top10c = C.slice(0, 10).reduce((s, c) => s + sum(c.n), 0) / (total || 1) * 100;
  const peakN = argmax(g.north), peakS = argmax(g.south);
  const nShare = sum(g.north) / (sum(g.north) + sum(g.south) || 1) * 100;
  const a0 = D.anomTop || D.anom[0] || null;     // найбільше перевищення норми серед місяців від 10 тис. виявлень
  const first3 = mean(g.n.slice(0, 3)), last3 = mean(g.n.slice(-3));
  const change = (last3 / (first3 || 1) - 1) * 100;
  // MODIS проти VIIRS: перший повний рік VIIRS (2013) і останній
  const r13 = g.ratio[VYEARS.indexOf(2013)], rLast = g.ratio[g.ratio.length - 1];
  // статичні джерела: найбільша країна і її частка в усіх виявленнях країни
  const st = C.filter(c => c.st2 > 0).map((c, k) => ({ i: CI[c.id], n: c.st2, sh: (100 * c.st2) / (c.st2 + sum(c.n)) })).sort((a, b) => b.n - a.n);
  const stShare = (100 * g.st2) / (g.st2 + g.veg || 1);
  // найбільший випадок Sentinel-2 за площею, пов'язаною з виявленнями
  const cs = D.cases.slice().sort((a, b) => b.linked_total_ha - a.linked_total_ha)[0] || null;
  // регіон із найбільшим значущим (q < 0,05) спадом і зростанням (Тейл-Сен, % на рік)
  const trs = REG.map((r, i) => ({ i, s: r.tr.s, q: r.tr.q })).filter(x => Number.isFinite(x.s) && x.q != null && x.q < 0.05);
  const regDown = trs.filter(x => x.s < 0).sort((a, b) => a.s - b.s)[0] || null, regUp = trs.filter(x => x.s > 0).sort((a, b) => b.s - a.s)[0] || null;
  // зміщення орбіт: співвідношення Terra / Aqua до 2019 року і в останньому році; тренди датчиків на спільних роках
  const dr = g.drift;
  const taPre = dr.terraPre / (dr.aquaPre || 1), taLast = dr.terraLast / (dr.aquaLast || 1);
  const recYear = YEARS[argmax(g.n)], lowYear = YEARS[g.n.indexOf(Math.min(...g.n))];
  facts.cache = {
    total, avg, africa, regsSorted, top10c, peakN, peakS, nShare, a0, change, first3, last3, r13, rLast, st, stShare, cs,
    regDown, regUp, recYear, lowYear, dr, taPre, taLast,
    top10cells: g.top10cells, cells80: g.cells80, nCells: D.meta.nCells, landCells: D.meta.landCells,
    trUp: D.trend.up, trDown: D.trend.down, tested: D.trend.tested, shDown: D.trend.shDown, shUp: D.trend.shUp,
    K: D.clusters.k, gs: g.tr.s, gp: g.tr.p, ua: C[CI.UKR] || null,
  };
  return facts.cache;
}
