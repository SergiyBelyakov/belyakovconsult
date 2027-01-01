// Спільне для сторінок демо НБУ: завантаження data.json (його щодня оновлює GitHub Actions, тож демо не треба
// перебудовувати), розпакування курсів, точки рядів для графіків, похідні показники, які рахує браузер.
import { useEffect, useState } from 'react';
import { dn, di, mIdx, mStr, mMid, DAY } from './charts.jsx';

export let D = null;
const dec = (q, k = 10000) => { const out = new Array(q.length); let acc = 0; for (let i = 0; i < q.length; i++) { acc += q[i]; out[i] = Math.round(acc) / k; } return out; };
const first = iso => dn(iso.slice(0, 7) + '-01');
// місячні ряди: звітний місяць у середині місяця (ІСЦ, валютний ринок)
export const mPts = (k0, arr) => { const k = mIdx(k0); const out = []; arr.forEach((v, i) => { if (v != null) out.push([mMid(k + i), v]); }); return out; };
// залишки на дату: перше число місяця (резерви, гроші, банки)
export const aPts = (d0, arr) => { const k = mIdx(d0.slice(0, 7)); const out = []; arr.forEach((v, i) => { if (v != null) out.push([dn(mStr(k + i) + '-01'), v]); }); return out; };
// сходинки ставки до останнього дня даних
const stepPts = (chg, lastDay) => { const p = chg.map(([d, v]) => [dn(d), v]); if (p.length && lastDay > p[p.length - 1][0]) p.push([lastDay, p[p.length - 1][1]]); return p; };

function prep(R) {
  const fx = {};
  for (const [c, o] of Object.entries(R.fx)) {
    const v = dec(o.q), s = dn(o.s);
    fx[c] = { s, v, pts: v.map((y, i) => [s + i, y]), last: s + v.length - 1 };
  }
  const lastFx = fx.USD.last, lastKey = dn(R.meta.last.key);
  const key = { policy: stepPts(R.key.policy, lastKey), cd: stepPts(R.key.cd, lastKey), onl: stepPts(R.key.onl, lastKey) };
  const k0 = mIdx(R.cpi.k0);
  const cpi = { ...R.cpi, k0n: k0, k1n: k0 + R.cpi.yy.length - 1, yyP: mPts(R.cpi.k0, R.cpi.yy), coreP: mPts(R.cpi.k0, R.cpi.core), mmP: mPts(R.cpi.k0, R.cpi.mm) };
  cpi.at = (arr, k) => (k >= k0 && k - k0 < arr.length ? arr[k - k0] : null);
  const res = { ...R.res, totP: aPts(R.res.d0, R.res.tot) };
  // робочі дні курсу долара: зміни між буднями (на вихідні діє курс п'ятниці)
  const bday = [];
  const U = fx.USD;
  for (let i = 0; i < U.v.length; i++) { const d = U.s + i, wd = (new Date(d * DAY).getUTCDay() + 6) % 7; if (wd < 5) bday.push([d, U.v[i]]); }
  const chg = [];
  for (let i = 1; i < bday.length; i++) chg.push({ d: bday[i][0], r: bday[i][1], v: (bday[i][1] / bday[i - 1][1] - 1) * 100 });
  return { ...R, fx, key, cpi, res, chg, lastFx, lastKey, updated: R.meta.updated };
}

export function useData(base) {
  const [st, setSt] = useState({ D, err: null });
  useEffect(() => {
    if (D) return;
    // дата в адресі: щодня свіжий файл попри кеш браузера й CDN
    const day = new Date().toISOString().slice(0, 10);
    fetch(base + 'data/nbu/data.json?d=' + day)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('data ' + r.status))))
      .then(R => { D = prep(R); setSt({ D, err: null }); })
      .catch(err => setSt({ D: null, err }));
  }, []);
  return st;
}

// значення ряду на день (останнє відоме)
export function rateOn(c, d) { const f = D.fx[c]; const i = Math.round(d - f.s); return i >= 0 && i < f.v.length ? f.v[i] : null; }
export const keyOn = d => { let v = null; for (const [x, y] of D.key.policy) { if (x <= d) v = y; else break; } return v; };

// пороги: кризи з аналізу, режими як періоди для графіків
export const crisisSpans = () => D.an.crises.map(c => ({ x0: first(c.a), x1: dn(mStr(mIdx(c.b) + 1) + '-01') - 1, c }));

// статистика за рік з робочих днів (для календаря й підписів)
export function yearStats(y) {
  const a = Date.UTC(y, 0, 1) / DAY, b = Date.UTC(y + 1, 0, 1) / DAY;
  const days = D.chg.filter(q => q.d >= a && q.d < b);
  if (!days.length) return null;
  const up = days.reduce((m, q) => (q.v > m.v ? q : m), days[0]), dnq = days.reduce((m, q) => (q.v < m.v ? q : m), days[0]);
  const r0 = rateOn('USD', a - 1) ?? days[0].r, r1 = days[days.length - 1].r;
  return { y, days, up, dn: dnq, chg: (r1 / r0 - 1) * 100, r0, r1, nUp: days.filter(q => q.v > 0.0001).length, nDn: days.filter(q => q.v < -0.0001).length };
}

// скільки місяців поспіль до останнього виконується умова
export function streak(arr, test) { let n = 0; for (let i = arr.length - 1; i >= 0; i--) { if (arr[i] == null) break; if (test(arr[i])) n++; else break; } return n; }

// наступний запуск щоденного оновлення (розклад у .github/workflows/nbu-data.yml: 14:47 UTC)
export const CRON_UTC = [14, 47];
export function nextUpdate(now = new Date()) {
  const t = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), CRON_UTC[0], CRON_UTC[1]));
  if (t <= now) t.setUTCDate(t.getUTCDate() + 1);
  return t;
}
export { dn, di, mIdx, mStr, mMid, first };
