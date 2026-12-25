// Відповіді на дев'ять питань: великі числа для карток огляду, шапок сторінок і відео. Усі числа беруться з D.
import { D, Q4R, Q5R, cName, hoursGap, housingGap, lossRange, top5share35, yi } from './common.jsx';

const cache = {};
export function answers(T, fmt, lang) {
  if (cache[lang]) return cache[lang];
  const a = T.ans;
  const q1 = D.q1;
  const below = D.q2.below21.length, nC = D.q2.nC;
  const hg = hoursGap('MEX', 'DEU');
  const hs = housingGap();
  const kor = Q5R.KOR, oe = Q5R.OECD;
  const j25 = yi(2025);
  const wheatP = D.q6.people.wheat[j25], oilP = D.q6.people.vegoil[j25];
  const lr = lossRange();
  const sim = D.q8.sim.wheat.full[0];
  const t5 = top5share35();
  cache[lang] = {
    q1: { big: fmt.num(q1.oecd.tw, 1) + '%', text: a.q1(fmt, q1.oecd.highestSince, q1.ua.tw) },
    q2: { big: a.q2big(below, nC), text: a.q2(D.q2.nFall22) },
    q3: { big: '+' + fmt.num(hg.h, 0) + ' ' + T.hShort, text: a.q3(fmt, hg) },
    q4: { big: '+' + fmt.num(hs.g15, 0) + '%', text: a.q4(fmt, cName(hs.id, lang), hs), id: hs.id },
    q5: { big: fmt.num(kor.days, 0), unit: ' ' + a.days(kor.days), text: a.q5(fmt, kor, oe) },
    q6: { big: fmt.num(wheatP, 0) + ' ' + T.mlnShort, text: a.q6(fmt, oilP) },
    q7: { big: '≈' + fmt.num(lr.oecd, 0) + ' ' + T.mt, text: a.q7(fmt, lr) },
    q8: { big: fmt.signed(sim, 0) + '%', text: a.q8() },
    q9: { big: fmt.num(t5.pct, 0) + '%', text: a.q9(t5.ids.map(id => cName(id, lang))) },
  };
  return cache[lang];
}
export { Q4R };
