// Числа й дати за мовою інтерфейсу (основа з демо Світового банку): курси, відсотки, пункти, мільярди, місяці.
import { makeFmt as baseFmt } from '../../wb-demo/src/format.js';
import { di } from './charts.jsx';

export function makeFmt(T) {
  const f = baseFmt(T);
  const monShort = m => T.mon[((m % 12) + 12) % 12];
  const month = k => `${T.monLong[k % 12]} ${Math.floor(k / 12)}`;
  const monthIn = k => `${T.monIn[k % 12]} ${Math.floor(k / 12)}`;          // «у листопаді 2026»
  const monthS = k => `${T.mon[k % 12]} ${Math.floor(k / 12)}`;
  const monthGen = k => `${T.monGen[k % 12]} ${Math.floor(k / 12)}`;        // «з грудня 2016», «до листопада 2026»
  const dmy = s => s.slice(0, 10).split('-').reverse().join('.');
  const day = n => { const s = di(n); return T.dayFmt(+s.slice(8, 10), +s.slice(5, 7) - 1, s.slice(0, 4)); };
  const dayIso = s => day(Math.round(Date.parse(s) / 86400000));
  const pct = (v, d = 1) => f.num(v, d) + '%';
  const spct = (v, d = 1) => f.signed(v, d) + '%';
  const pp = (v, d = 1) => f.signed(v, d) + ' ' + T.pp;
  const bn = (mln, d = 1) => f.num(mln / 1e3, d) + ' ' + T.bnUsd;            // мільйони доларів у мільярди
  const sbn = (mln, d = 1) => f.signed(mln / 1e3, d) + ' ' + T.bnUsd;
  const uahBn = (bn, d = 0) => f.num(bn, d) + ' ' + T.bnUah;
  const rate = v => f.num(v, v < 1 ? 4 : v < 10 ? 4 : 2);
  const rate4 = v => f.num(v, 4);
  return { ...f, monShort, month, monthIn, monthS, monthGen, dmy, day, dayIso, pct, spct, pp, bn, sbn, uahBn, rate, rate4 };
}
