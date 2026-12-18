// Доведення складності густотою багів (BUGX) за незмінної крутизни: бісекція множника багів до цільової частки чистих заїздів.
// Запуск: N=100 OUT=файл.json node scooter-cat/check/bugtune.mjs рівень:ціль% [рівень:ціль% …]
import fs from 'node:fs';
import { makeGame, rate } from './bot.mjs';
import { AMP, BUGX } from '../src/levels.js';
const g = makeGame(), N = +(process.env.N || 100), out = {};
for (const arg of process.argv.slice(2)) {
  const [id, t] = arg.split(':'), target = +t / 100, amp = AMP[id] || 1;
  const p = b => rate(g, id, N, { amp, bugs: b }, 2001);
  let lo = BUGX[id] || 1, hi = 5, best = { b: lo, r: p(lo) };
  if (best.r.p > target) {
    for (let i = 0; i < 5; i++) {
      const m = (lo + hi) / 2, r = p(m);
      if (Math.abs(r.p - target) < Math.abs(best.r.p - target)) best = { b: m, r };
      if (r.p > target) lo = m; else hi = m;
    }
  }
  out[id] = { bugs: +best.b.toFixed(2), p: best.r.p, per: best.r.per };
  console.log(id, 'bugs', best.b.toFixed(2), 'p', (best.r.p * 100).toFixed(1), best.r.per.map(x => (x * 100).toFixed(0)).join('/'));
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(out));
