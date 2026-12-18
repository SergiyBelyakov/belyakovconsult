// Підсумок перевірки за групами: середня частка чистих заїздів, спроби до чистого заїзду і відношення до еталонів
import fs from 'node:fs';
const base = JSON.parse(fs.readFileSync(new URL('./calibration.json', import.meta.url), 'utf8')).base;
const res = Object.assign({}, ...process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8'))));
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const target = { 1: base.pHard, 2: base.pHell, 3: base.pHell / 1.25, 4: base.pHell / 2 };
const name = { 1: 'легкі (як колишні складні)', 2: 'середні (як колишнє Адіще)', 3: 'складні (Адіще +25%)', 4: 'Адіще (×2)' };
for (const d of [1, 2, 3, 4]) {
  const ps = Object.values(res).filter(r => r.d === d).map(r => r.p), p = mean(ps);
  console.log(`d${d} ${name[d].padEnd(28)} трас ${ps.length}  p ${(p * 100).toFixed(1)}%  спроб ${(1 / p).toFixed(2)}  ціль спроб ${(1 / target[d]).toFixed(2)}  відношення до колишнього Адіща ${((1 / p) / (1 / base.pHell)).toFixed(2)}`);
}
const blocked = Object.entries(res).filter(([, r]) => r.pass.some(v => v == null)).map(([id]) => id);
console.log('непрохідні для якогось героя:', blocked.length ? blocked.join(', ') : 'немає');
