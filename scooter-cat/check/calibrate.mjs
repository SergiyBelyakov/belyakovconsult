// Калібрування складності «Котика на самокаті» ботом-«людиною» (check/bot.mjs).
// 1. Еталони старої гри: складні траси першого сезону (log, control, multiples, forecast) зі звичайними правилами
//    і Адіще першого сезону (candles, gantt, tunnel, saw) з його правилами й лімітами.
// 2. Цілі: легкі як колишні складні; середні як колишнє Адіще; складні на 25% важчі (спроб ×1,25); Адіще вдвічі важче (спроб ×2).
// 3. Для кожної траси бісекцією підбирається крутизна (AMP), а для трас з правилами 90-х ліміт часу.
// Запуск: node scooter-cat/check/calibrate.mjs base | <рівні…> ; результат дописується в check/calibration.json
import fs from 'node:fs';
import { makeGame, rate, fastest } from './bot.mjs';
import { DIFF, RULES } from '../src/catalog.js';

const FILE = new URL(process.env.CAL || './calibration.json', import.meta.url);
const db = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { base: null, levels: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(db, null, 1));
const g = makeGame(), N = +(process.env.N || 40);
const OLD_HELL = { candles: 33, gantt: 25, tunnel: 25, saw: 31 };
const SLACK = { 2: 1.6, 3: 1.5, 4: 1.4 };   // ліміт часу = найшвидший прохід × запас
const AMIN = { tunnel: 1, sla: 1 };          // у коридорі вужча шкала робить його непрохідним
const NEVER_EASIER = ['trend', 'hist', 'season', 'pareto'];   // легкі траси першого сезону не стають легшими

if (process.argv[2] === 'base') {
  const hard = ['log', 'control', 'multiples', 'forecast'].map(id => rate(g, id, 100, { amp: 1, rules: RULES[1] }).p);
  const hell = Object.entries(OLD_HELL).map(([id, lim]) => rate(g, id, 100, { amp: 1, rules: RULES[2], limit: lim }).p);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  db.base = { hard, hell, pHard: mean(hard), pHell: mean(hell) };
  save(); console.log(db.base); process.exit(0);
}
if (!db.base) { console.error('Спершу: calibrate.mjs base'); process.exit(1); }
const target = d => (d === 1 ? db.base.pHard : d === 2 ? db.base.pHell : d === 3 ? db.base.pHell / 1.25 : db.base.pHell / 2);

function evalAmp(id, amp, bugs = 1) {
  const d = DIFF[id], rules = RULES[d];
  let limit;
  if (rules.strict) {
    const f = fastest(g, id, { amp, rules, limit: 999, bugs }), fin = f.filter(Number.isFinite);
    if (fin.length < 3) return { amp, bugs, p: 0, per: [0, 0, 0], fast: f, limit: null, blocked: true };
    limit = Math.ceil(Math.max(Math.min(...fin) * SLACK[d], Math.max(...fin) * 1.1));
  }
  const r = rate(g, id, N, { amp, rules, limit, bugs });
  return { amp, bugs, p: r.p, per: r.per, limit };
}

// пошук: груба сітка крутизни (непрохідні для якогось героя точки відкидаються), потім бісекція на спадній ділянці
const GRID = [0.4, 0.55, 0.7, 0.85, 1, 1.2, 1.45, 1.75, 2.1, 2.5, 3];
for (const id of process.argv.slice(2)) {
  const d = DIFF[id], tgt = target(d), amin = Math.max(AMIN[id] || 0.4, NEVER_EASIER.includes(id) ? 1 : 0.4);
  const tried = [];
  const at = a => { const r = evalAmp(id, Math.round(a * 1000) / 1000); tried.push(r); return r; };
  const grid = GRID.filter(a => a >= amin - 1e-9).map(at), ok = grid.filter(r => !r.blocked);
  let best;
  if (!ok.length) best = grid[0];
  else {
    // найлегша прохідна точка і перша важча за неї, де частка вже нижча за ціль
    const easy = ok.reduce((b, r) => (r.p > b.p ? r : b), ok[0]);
    if (easy.p <= tgt) best = easy;
    else {
      // непрохідна точка теж «заважко»: межа прохідності стає верхньою межею бісекції
      const k = grid.indexOf(easy), hard = grid.slice(k + 1).find(r => r.blocked || r.p <= tgt);
      if (!hard) best = ok.filter(r => r.amp >= easy.amp).reduce((b, r) => (Math.abs(r.p - tgt) < Math.abs(b.p - tgt) ? r : b), easy);
      else {
        let lo = easy, hi = hard;
        for (let n = 0; n < 4; n++) {
          const r = at((lo.amp + hi.amp) / 2);
          if (!r.blocked && r.p > tgt) lo = r; else hi = r;
        }
        best = [lo, hi].filter(r => !r.blocked).reduce((b, r) => (Math.abs(r.p - tgt) < Math.abs(b.p - tgt) ? r : b));
      }
    }
  }
  // крутіше не можна (траса стає непрохідною), а ще легко: густіше баги, бісекція множника від 1 до 4
  if (!best.blocked && best.p > tgt + 0.03 && d > 1) {
    let lo = best, hi = evalAmp(id, best.amp, 4); tried.push(hi);
    if (hi.blocked || hi.p <= tgt) {
      for (let n = 0; n < 5; n++) {
        const r = evalAmp(id, best.amp, Math.round(((lo.bugs + hi.bugs) / 2) * 100) / 100); tried.push(r);
        if (!r.blocked && r.p > tgt) lo = r; else hi = r;
      }
      best = [lo, hi].filter(r => !r.blocked).reduce((b, r) => (Math.abs(r.p - tgt) < Math.abs(b.p - tgt) ? r : b));
    } else best = hi;
  }
  db.levels[id] = { d, target: tgt, ...best, tried: tried.map(t => [t.amp, t.bugs, Math.round(t.p * 1000) / 1000, t.limit]) };
  save();
  console.log(id.padEnd(10), 'd' + d, 'ціль', (tgt * 100).toFixed(1), '→ amp', best.amp, 'bugs', best.bugs, 'p', (best.p * 100).toFixed(1), best.per.map(p => (p * 100).toFixed(0)).join('/'), 'ліміт', best.limit, best.blocked ? 'НЕПРОХІДНА' : '');
}
