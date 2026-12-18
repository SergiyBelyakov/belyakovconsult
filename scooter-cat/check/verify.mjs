// Перевірка складності «Котика на самокаті» з поточними налаштуваннями гри (AMP, BUGX, LIMIT, RULES).
// Для кожної траси: чи проходить її чистий автопілот кожним героєм хоча б на одній швидкості в межах ліміту,
// і частка чистих заїздів бота-«людини» з першої спроби. Підсумок за групами проти еталонів першого сезону.
// Запуск: N=100 node scooter-cat/check/verify.mjs [рівні…]  (без рівнів перевіряє всі; JSON=файл зберігає результат)
import fs from 'node:fs';
import { makeGame, rate, run, HEROES } from './bot.mjs';
import { LEVEL_IDS, DIFF } from '../src/catalog.js';

const base = JSON.parse(fs.readFileSync(new URL('./calibration.json', import.meta.url), 'utf8')).base;
const g = makeGame(), N = +(process.env.N || 100), ids = process.argv.slice(2).length ? process.argv.slice(2) : LEVEL_IDS;
const out = {};
for (const id of ids) {
  const pass = HEROES.map(ch => { for (let v = 6; v <= 13.5; v += 0.5) if (run(g, id, ch, 1, { human: false, v }).ok) return v; return null; });
  const r = rate(g, id, N, undefined, 1001);
  out[id] = { d: DIFF[id], p: r.p, per: r.per, pass };
  console.log(id.padEnd(10), 'd' + DIFF[id], 'автопілот', pass.map(v => (v == null ? 'НІ' : v)).join('/'), ' бот', r.per.map(p => (p * 100).toFixed(0).padStart(3)).join('/'), ' p', (r.p * 100).toFixed(1), ' спроб', (1 / Math.max(r.p, 1e-9)).toFixed(2));
}
if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify(out));
