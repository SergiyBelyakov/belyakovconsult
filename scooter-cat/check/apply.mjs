// Записує результати калібрування (check/calibration.json) у код гри: AMP і BUGX (levels.js), LIMIT і FLOOR (catalog.js), PAR (game.js).
// PAR: у легких час автопілота котика на 10 м/с плюс 15%, у трасах з правилами 90-х найшвидший прохід плюс 10%.
// FLOOR (найшвидший час, який приймає рейтинг): у легких 75% часу котика на 13,5 м/с, у решти 65% найшвидшого проходу.
// Запуск: node scooter-cat/check/apply.mjs [файли калібрування для злиття…]
import fs from 'node:fs';
import { LEVEL_IDS, DIFF, RULES } from '../src/catalog.js';

const here = f => new URL(f, import.meta.url);
const db = JSON.parse(fs.readFileSync(here('./calibration.json'), 'utf8'));
for (const f of process.argv.slice(2)) Object.assign(db.levels, JSON.parse(fs.readFileSync(here(f), 'utf8')).levels);
const miss = LEVEL_IDS.filter(id => !db.levels[id]);
if (miss.length) { console.error('Немає калібрування:', miss.join(', ')); process.exit(1); }

const AMP = {}, BUGX = {}, LIMIT = {};
for (const id of LEVEL_IDS) {
  const c = db.levels[id];
  if (Math.abs(c.amp - 1) > 1e-9) AMP[id] = c.amp;
  if (c.bugs && c.bugs > 1) BUGX[id] = c.bugs;
  if (RULES[DIFF[id]].strict) LIMIT[id] = c.limit;
}
const obj = o => '{ ' + Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ') + ' }';
function put(file, key, val) {
  const p = here('../src/' + file), s = fs.readFileSync(p, 'utf8'), re = new RegExp(`/\\*${key}\\*/[\\s\\S]*?/\\*/${key}\\*/`);
  if (!re.test(s)) throw new Error(key + ' у ' + file);
  fs.writeFileSync(p, s.replace(re, `/*${key}*/${val}/*/${key}*/`));
}
put('levels.js', 'AMP', obj(AMP)); put('levels.js', 'BUGX', obj(BUGX)); put('catalog.js', 'LIMIT', obj(LIMIT));
fs.writeFileSync(here('./calibration.json'), JSON.stringify(db, null, 1));

// часи автопілота вже з новою крутизною (свіжий імпорт після запису)
const { makeGame, run, HEROES } = await import('./bot.mjs?' + Date.now());
const g = makeGame(), PAR = {}, FLOOR = {};
for (const id of LEVEL_IDS) {
  const opts = { limit: 999 };
  if (DIFF[id] === 1) {
    const at = (ch, v) => run(g, id, ch, 1, { human: false, v, opts });
    let r10 = at('cat', 10), r13 = at('cat', 13.5);
    let all = [];
    for (const ch of HEROES) for (let v = 6; v <= 13.5; v += 0.5) { const r = at(ch, v); if (r.ok) all.push(r.time); }
    const best = Math.min(...all);
    PAR[id] = Math.ceil((r10.ok ? r10.time : best) * 1.15);
    FLOOR[id] = Math.floor(r13.ok ? r13.time * 0.75 : best * 0.65);
  } else {
    let best = Infinity;
    for (const ch of HEROES) for (let v = 6; v <= 13.5; v += 0.5) { const r = run(g, id, ch, 1, { human: false, v, opts }); if (r.ok) best = Math.min(best, r.time); }
    PAR[id] = Math.ceil(best * 1.1); FLOOR[id] = Math.floor(best * 0.65);
  }
  console.log(id.padEnd(10), 'd' + DIFF[id], 'amp', db.levels[id].amp, 'bugs', db.levels[id].bugs || 1, 'limit', LIMIT[id] || '', 'par', PAR[id], 'floor', FLOOR[id]);
}
put('game.js', 'PAR', obj(PAR)); put('catalog.js', 'FLOOR', obj(FLOOR));
