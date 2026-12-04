// Синтетична мережа лікарень умовної області: 22 заклади, 28 індикаторів за рік.
// Кожен заклад має приховані риси (управління, клініка, досвід пацієнтів, фінанси, інфраструктура, доступність),
// з яких генератор із зерном виводить індикатори з шумом. Назви міст умовні.
import { INDICATORS, II } from './catalog.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const R = rng(20261204);
const gauss = () => { const u = Math.max(1e-9, R()), v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

export const TYPES = {
  super: { uk: 'Надкластерний', en: 'Supra-cluster', ukL: 'Надкластерні', enL: 'Supra-cluster', peer: 'large' },
  cluster: { uk: 'Кластерний', en: 'Cluster', ukL: 'Кластерні', enL: 'Cluster', peer: 'large' },
  general: { uk: 'Загальний', en: 'General', ukL: 'Загальні', enL: 'General', peer: 'general' },
};
export const PEERS = {
  large: { uk: 'Великі: надкластерні й кластерні', en: 'Large: supra-cluster and cluster', ukS: 'Великі', enS: 'Large' },
  general: { uk: 'Загальні лікарні', en: 'General hospitals', ukS: 'Загальні', enS: 'General' },
};
export const DISTRICTS = [
  { id: 'c', uk: 'Центральний', en: 'Central', seed: [480, 345], lab: [560, 430], pop: 520 },
  { id: 'n', uk: 'Північний', en: 'Northern', seed: [440, 140], lab: [300, 178], pop: 210 },
  { id: 'e', uk: 'Східний', en: 'Eastern', seed: [790, 330], lab: [800, 392], pop: 240 },
  { id: 's', uk: 'Південний', en: 'Southern', seed: [520, 580], lab: [470, 568], pop: 190 },
  { id: 'w', uk: 'Західний', en: 'Western', seed: [175, 345], lab: [176, 560], pop: 170 },
];

// [id, назва UA, назва EN, тип, район, x, y, ліжка, мешканців у зоні (тис.), пакет «Інсульт», анкет опитування,
//  риси: управління, клініка, пацієнти, фінанси, інфраструктура, доступність]
const RAW = [
  ['okl', 'Обласна клінічна лікарня', 'Regional clinical hospital', 'super', 'c', 466, 326, 640, 0, 1, 640, [0.3, 0.5, -0.1, 0.2, 0.5, 0.4]],
  ['ml1', 'Міська лікарня №1', 'City hospital No. 1', 'super', 'c', 512, 352, 520, 310, 1, 580, [0.4, 0.2, 0.1, 0.3, 0.3, 0.6]],
  ['ml2', 'Міська лікарня №2', 'City hospital No. 2', 'cluster', 'c', 448, 372, 330, 210, 1, 410, [0.65, 0.1, -0.85, 0.4, 0.1, 0.5]],
  ['lis', 'Лікарня м. Лісове', 'Lisove hospital', 'cluster', 'n', 468, 150, 260, 130, 1, 290, [0.0, 0.3, 0.2, -0.2, 0.0, 0.1]],
  ['step', 'Лікарня м. Степове', 'Stepove hospital', 'cluster', 'e', 792, 318, 280, 150, 1, 300, [-0.35, -0.45, -0.2, -0.55, -0.4, 0.0]],
  ['rich', 'Лікарня м. Річне', 'Richne hospital', 'cluster', 's', 548, 572, 230, 120, 1, 260, [0.2, 0.0, 0.45, 0.1, 0.3, -0.1]],
  ['oz', 'Лікарня м. Озерне', 'Ozerne hospital', 'cluster', 'w', 196, 336, 240, 110, 1, 280, [0.1, 0.45, 0.3, 0.3, 0.4, -0.3]],
  ['zav', 'Лікарня м. Заводське', 'Zavodske hospital', 'cluster', 'e', 688, 468, 210, 95, 1, 230, [-0.1, -0.2, -0.45, -0.1, -0.2, 0.2]],
  ['dub', 'Лікарня м. Дубове', 'Dubove hospital', 'general', 'n', 318, 106, 110, 34, 0, 130, [-0.2, 0.0, 0.3, -0.1, -0.3, -0.2]],
  ['sos', 'Лікарня м. Соснове', 'Sosnove hospital', 'general', 'n', 616, 96, 120, 38, 0, 140, [0.3, 0.2, 0.1, 0.4, 0.2, 0.0]],
  ['lyp', 'Лікарня м. Липове', 'Lypove hospital', 'general', 'n', 388, 222, 95, 30, 0, 110, [0.0, -0.3, 0.0, 0.0, -0.1, 0.3]],
  ['klen', 'Лікарня м. Кленове', 'Klenove hospital', 'general', 'e', 872, 214, 100, 31, 0, 105, [-0.45, -0.25, -0.1, -0.35, -0.55, -0.5]],
  ['vysh', 'Лікарня м. Вишневе', 'Vyshneve hospital', 'general', 'e', 884, 430, 90, 29, 0, 150, [-0.2, 0.3, 0.95, -0.95, -0.2, -0.1]],
  ['yas', 'Лікарня м. Ясенове', 'Yasenove hospital', 'general', 'c', 618, 246, 140, 44, 1, 170, [0.55, 0.25, 0.45, 0.5, 0.35, 0.5]],
  ['hor', 'Лікарня м. Горіхове', 'Horikhove hospital', 'general', 'c', 344, 300, 105, 36, 0, 125, [0.2, 0.1, 0.0, 0.2, 0.0, 0.65]],
  ['kal', 'Лікарня м. Калинове', 'Kalynove hospital', 'general', 's', 366, 522, 115, 35, 0, 120, [-0.1, 0.0, -0.2, 0.1, 0.0, -0.1]],
  ['top', 'Лікарня м. Тополине', 'Topolyne hospital', 'general', 's', 656, 612, 100, 30, 0, 100, [-0.3, -0.5, -0.3, -0.2, -0.3, -0.4]],
  ['vil', 'Лікарня м. Вільхове', 'Vilkhove hospital', 'general', 's', 452, 648, 110, 33, 0, 125, [0.1, 0.2, 0.2, 0.0, 0.4, 0.1]],
  ['ber', 'Лікарня м. Березове', 'Berezove hospital', 'general', 'w', 112, 214, 85, 26, 0, 70, [-0.1, 0.1, 0.2, -0.2, -0.1, -0.65]],
  ['lish', 'Лікарня м. Ліщинове', 'Lishchynove hospital', 'general', 'w', 252, 470, 100, 32, 0, 115, [0.2, -0.1, 0.1, 0.3, 0.1, 0.0]],
  ['hrab', 'Лікарня м. Грабове', 'Hrabove hospital', 'general', 'w', 78, 432, 75, 21, 0, 45, [-0.6, -0.3, 0.1, -0.4, -0.6, -0.9]],
  ['yal', 'Лікарня м. Ялинове', 'Yalynove hospital', 'general', 'n', 226, 64, 80, 24, 0, 0, [0.0, 0.0, 0.0, 0.0, -0.2, -0.4]],
];

const BASE = {
  super: { cases: 26, surg: 11, cmi: 1.5, packs: 34, occ: 82, alos: 6.0, cost: 13.6, surgAct: 64, hai: 2.6, stroke: 26, budget: 99, energy: 9, staff: 90, power: 72, wait: 34, ed: 122 },
  cluster: { cases: 12, surg: 4.2, cmi: 1.12, packs: 24, occ: 80, alos: 6.4, cost: 11.8, surgAct: 55, hai: 2.1, stroke: 17, budget: 99, energy: 10.5, staff: 82, power: 48, wait: 27, ed: 96 },
  general: { cases: 4.2, surg: 1.1, cmi: 0.86, packs: 12, occ: 75, alos: 7.1, cost: 12.6, surgAct: 42, hai: 1.5, stroke: 13, budget: 99, energy: 12, staff: 74, power: 38, wait: 19, ed: 72 },
};

// Ручні значення для історій, які варто знайти в демо
const OVERRIDE = {
  hrab: { occ: 61.4, cases: 2.3, staff: 58, reach: 54, power: 9 },   // віддалена, ліжка простоюють
  vysh: { budget: 104.6, arrears: 44 },                               // пацієнти задоволені, фінанси в мінусі
  step: { budget: 92.3, equip: 15 },                                  // зірвані закупівлі, старе обладнання
  top: { hai: 0.3 },                                                  // підозріло мало інфекцій
  ml2: { compl: 8.6, occ: 91.5 },                                     // перевантажена і з багатьма скаргами
  klen: { power: 14, golden: 49 },
  ber: { reach: 61 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const HOSPITALS = RAW.map(([id, uk, en, type, district, x, y, beds, pop, strokePack, survey, L]) => {
  const [mg, cl, px, fh, inf, ac] = L, b = BASE[type], e = () => gauss();
  const v = {};
  v.cases = b.cases * (1 + 0.12 * mg + 0.08 * e());
  v.surg = b.surg * (1 + 0.15 * mg + 0.12 * cl + 0.08 * e());
  v.cmi = b.cmi + 0.05 * cl + 0.025 * e();
  v.packs = Math.round(b.packs + 3 * mg + 1.5 * e());
  v.occ = b.occ + 8 * mg + 2.5 * e();
  v.alos = b.alos - 1.0 * mg + 0.3 * e();
  v.cost = b.cost - 1.6 * mg - 0.6 * fh + 0.45 * e();
  v.surgAct = b.surgAct + 8 * mg + 3 * e();
  v.smr = 1.0 - 0.24 * cl + 0.05 * e();
  v.readm = 7.4 - 2.3 * cl - 0.6 * px + 0.45 * e();
  v.hai = Math.max(0.4, b.hai - 0.8 * cl + 0.25 * e());
  v.stroke = strokePack ? b.stroke + 8 * cl + 2 * e() : null;
  v.sat = survey ? 4.12 + 0.48 * px + 0.06 * e() : null;
  v.nps = survey ? 30 + 32 * px + 4 * e() : null;
  v.compl = Math.max(0.6, 4.2 - 2.6 * px + 0.45 * e());
  v.comm = survey ? 74 + 16 * px + 3 * e() : null;
  v.budget = b.budget + 1.6 * e();
  v.income = Math.max(2, 14 + 12 * fh + 3 * e());
  v.arrears = Math.max(0, 12 - 20 * fh + 4 * e());
  v.energy = b.energy - 3 * inf + 0.8 * e();
  v.staff = Math.min(99, b.staff + 10 * mg + 3.5 * e());
  v.nurse = 2.3 + 0.5 * inf + 0.4 * mg + 0.15 * e();
  v.equip = Math.max(2, 9 - 5 * inf + 1.2 * e());
  v.power = Math.max(6, b.power + 30 * inf + 6 * e());
  v.reach = Math.min(99, 82 + 16 * ac + 3 * e());
  v.wait = Math.max(3, b.wait - 9 * mg - 8 * ac + 4 * e());
  v.ed = Math.max(25, b.ed - 30 * mg - 10 * ac + 9 * e());
  v.golden = Math.min(98, 70 + 18 * ac + 4 * e());
  Object.assign(v, OVERRIDE[id] || {});
  const vals = INDICATORS.map(ind => {
    const x = v[ind.id];
    if (x == null) return null;
    const r = 10 ** ind.d;
    return Math.round(clamp(x, ind.lo, ind.hi) * r) / r;
  });
  return { id, uk, en, type, peer: type === 'general' ? 'general' : 'large', district, x, y, beds, pop, stroke: !!strokePack, survey, vals };
});
export const HI = Object.fromEntries(HOSPITALS.map((h, i) => [h.id, i]));
export const val = (h, ind) => HOSPITALS[h].vals[II[ind]];

// Обрис умовної області: еліпс із хвилястим краєм (детерміновано), замкнений контур для SVG.
export const MAP = { W: 960, H: 700 };
export const OUTLINE = (() => {
  const pts = [];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const r = 1 + 0.07 * Math.sin(3 * a + 0.7) + 0.045 * Math.sin(7 * a + 2.1) + 0.025 * Math.sin(13 * a + 0.3) + 0.015 * Math.sin(23 * a);
    pts.push([480 + Math.cos(a) * 452 * r, 352 + Math.sin(a) * 318 * r]);
  }
  return pts;
})();
export const RIVER = 'M 300 -10 C 330 120, 420 210, 430 300 S 470 440, 560 520 S 700 640, 760 720';
export const ROADS = [
  [466, 326, 468, 150], [468, 150, 318, 106], [468, 150, 616, 96], [468, 150, 226, 64], [466, 326, 792, 318], [792, 318, 872, 214], [792, 318, 884, 430],
  [512, 352, 688, 468], [512, 352, 548, 572], [548, 572, 656, 612], [548, 572, 452, 648], [466, 326, 196, 336], [196, 336, 112, 214], [196, 336, 78, 432],
  [196, 336, 252, 470], [448, 372, 366, 522], [466, 326, 344, 300], [512, 352, 618, 246], [468, 150, 388, 222],
];
