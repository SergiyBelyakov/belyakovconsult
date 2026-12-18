// Бот-«людина» для перевірки складності «Котика на самокаті»: автопілот гри із затримкою реакції 83-150 мс,
// випадковою швидкістю і помилками (раптовий нахил, газ чи відпущений газ на 0,12-0,3 с, у середньому 0,45 раза на секунду).
// Складність траси = частка чистих заїздів з першої спроби p, або середня кількість спроб до чистого заїзду 1/p.
// Запуск: node scooter-cat/check/bot.mjs [заїздів на героя] [рівні…]
import { Game } from '../src/game.js';
import { STRINGS } from '../src/i18n.js';
import { rng } from '../src/levels.js';

export const BOT = { d0: 5, d1: 9, err: 0.45, e0: 0.12, e1: 0.3 };
export const HEROES = ['cat', 'capy', 'head'];
export function makeGame() { const g = new Game({ T: STRINGS.uk, lang: 'uk' }); g.quiet = true; g.emit = () => {}; return g; }

// один заїзд до першого падіння: { ok, time, why }. human: false дає чистий автопілот на швидкості v
export function run(g, id, ch, seed, { human = true, v = null, opts, maxT = 200 } = {}) {
  const R = rng(seed * 7919 + 13);
  g.load(id, ch, opts); g.start();
  const vT = v != null ? v : ch === 'head' ? 6.5 + 2.5 * R() : 8 + 3 * R();
  const delay = human ? BOT.d0 + Math.floor(R() * (BOT.d1 - BOT.d0 + 1)) : 0;
  const q = [], realFire = g.fire.bind(g);
  let errT = 0, errIn = null, wantFire = false, n = 0, res = null;
  g.fire = () => { wantFire = true; return true; };
  while (n++ < maxT * 60) {
    wantFire = false;
    g.autopilot(vT);
    q.push({ inp: { ...g.input }, fire: wantFire });
    let cur = q.length > delay ? q.shift() : { inp: { gas: false, brake: false, lean: 0 }, fire: false };
    if (human) {
      if (errT > 0) errT -= 1 / 60;
      else if (R() < BOT.err / 60) { errT = BOT.e0 + R() * (BOT.e1 - BOT.e0); const k = R(); errIn = k < 0.5 ? { lean: R() < 0.5 ? -1 : 1 } : k < 0.75 ? { gas: false, brake: false } : { gas: true, brake: false }; }
      if (errT > 0) cur = { inp: { ...cur.inp, ...errIn }, fire: cur.fire };
    }
    g.input = cur.inp;
    if (cur.fire) realFire();
    g.update(1 / 60);
    if (g.state === 'crash') { res = { ok: false, time: g.time, why: g.lastWhy || 'head' }; break; }
    if (g.finished) { res = { ok: true, time: g.time }; break; }
  }
  g.fire = realFire;
  return res || { ok: false, time: g.time, why: 'stall' };
}

// частка чистих заїздів бота для кожного героя і середня
export function rate(g, id, N, opts, seed0 = 1) {
  const per = HEROES.map(ch => { let ok = 0; for (let s = 0; s < N; s++) if (run(g, id, ch, seed0 + s, { opts }).ok) ok++; return ok / N; });
  return { per, p: per.reduce((a, b) => a + b, 0) / per.length };
}

// найшвидший чистий прохід автопілота для кожного героя (швидкості від 6 до 13,5 м/с)
export function fastest(g, id, opts) {
  return HEROES.map(ch => {
    let best = Infinity;
    for (let v = 6; v <= 13.5; v += 0.5) { const r = run(g, id, ch, 1, { human: false, v, opts }); if (r.ok) best = Math.min(best, r.time); }
    return best;
  });
}

if (process.argv[1] && process.argv[1].endsWith('bot.mjs')) {
  const g = makeGame(), N = +process.argv[2] || 60;
  for (const id of process.argv.slice(3)) {
    const r = rate(g, id, N);
    console.log(id.padEnd(10), r.per.map(p => (p * 100).toFixed(0).padStart(4)).join(' '), ' p', (r.p * 100).toFixed(1), ' спроб', (1 / Math.max(r.p, 1e-9)).toFixed(2));
  }
}
