// Схема «Програма допомоги»: отримувачі, партнери, види допомоги, видачі й цілі (напрям «Програмам та донорам»)
import { rng, person, L, randDate, addDays, round2 } from './util.js';

export const info = {
  id: 'programme',
  audience: 'donors',
  title: ['Програма гуманітарної допомоги', 'Humanitarian aid programme'],
  about: ['Умовна програма в шести областях: 8 партнерських організацій, 8 видів допомоги, отримувачі, видачі за 18 місяців і цілі на рік. Підходить для охоплення, унікальних отримувачів, виконання цілей і пошуку дублікатів.', 'A fictional programme in six regions: 8 partner organisations, 8 types of assistance, beneficiaries, distributions over 18 months and annual targets. Good for reach, unique beneficiaries, target attainment and duplicate checks.'],
  tables: {
    regions: { about: ['Області програми', 'Programme regions'], cols: { region_id: ['ключ', 'key'], name: ['назва', 'name'] } },
    partners: { about: ['Партнерські організації', 'Partner organisations'], cols: { partner_id: ['ключ', 'key'], name: ['назва', 'name'], region_id: ['область → regions', 'region → regions'] } },
    activities: { about: ['Види допомоги', 'Types of assistance'], cols: { activity_id: ['ключ', 'key'], name: ['назва', 'name'], kind: ['вид: натуральна, грошова, послуга', 'kind: in-kind, cash, service'], unit: ['одиниця', 'unit'], unit_cost: ['вартість одиниці, грн', 'unit cost, UAH'] } },
    beneficiaries: { about: ['Отримувачі', 'Beneficiaries'], cols: { beneficiary_id: ['ключ', 'key'], full_name: ['прізвище й ім’я', 'full name'], sex: ['стать: F або M', 'sex: F or M'], birth_year: ['рік народження', 'year of birth'], household_size: ['розмір домогосподарства', 'household size'], region_id: ['область → regions', 'region → regions'], partner_id: ['хто зареєстрував → partners', 'registered by → partners'], is_idp: ['ВПО: 1 або 0', 'IDP: 1 or 0'], vulnerability: ['рівень вразливості', 'vulnerability level'], registered_on: ['дата реєстрації', 'registration date'] } },
    distributions: { about: ['Видачі допомоги', 'Distributions'], cols: { distribution_id: ['ключ', 'key'], beneficiary_id: ['отримувач → beneficiaries', 'beneficiary → beneficiaries'], activity_id: ['вид допомоги → activities', 'assistance type → activities'], partner_id: ['хто видав → partners', 'delivered by → partners'], distributed_on: ['дата видачі', 'distribution date'], quantity: ['кількість одиниць', 'units'], value: ['вартість, грн', 'value, UAH'] } },
    targets: { about: ['Цілі програми: скільки людей охопити', 'Programme targets: people to reach'], cols: { region_id: ['область → regions', 'region → regions'], activity_id: ['вид допомоги → activities', 'assistance type → activities'], year: ['рік', 'year'], target_people: ['ціль, людей', 'target, people'] } },
  },
};

const DDL = `
CREATE TABLE regions (region_id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE partners (partner_id INTEGER PRIMARY KEY, name TEXT NOT NULL, region_id INTEGER REFERENCES regions(region_id));
CREATE TABLE activities (activity_id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT, unit TEXT, unit_cost REAL);
CREATE TABLE beneficiaries (beneficiary_id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, sex TEXT, birth_year INTEGER, household_size INTEGER, region_id INTEGER REFERENCES regions(region_id), partner_id INTEGER REFERENCES partners(partner_id), is_idp INTEGER DEFAULT 0, vulnerability TEXT, registered_on TEXT);
CREATE TABLE distributions (distribution_id INTEGER PRIMARY KEY, beneficiary_id INTEGER REFERENCES beneficiaries(beneficiary_id), activity_id INTEGER REFERENCES activities(activity_id), partner_id INTEGER REFERENCES partners(partner_id), distributed_on TEXT, quantity INTEGER, value REAL);
CREATE TABLE targets (region_id INTEGER REFERENCES regions(region_id), activity_id INTEGER REFERENCES activities(activity_id), year INTEGER, target_people INTEGER, PRIMARY KEY (region_id, activity_id, year));
`;

const REGIONS = [['Північна', 'Northern'], ['Південна', 'Southern'], ['Східна', 'Eastern'], ['Західна', 'Western'], ['Центральна', 'Central'], ['Прикордонна', 'Border']];
const PARTNERS = [[['БФ «Надія»', 'Nadiia Foundation'], 1], [['ГО «Разом»', 'Razom NGO'], 2], [['БФ «Світло»', 'Svitlo Foundation'], 3], [['ГО «Крок»', 'Krok NGO'], 3], [['БФ «Добро»', 'Dobro Foundation'], 4], [['ГО «Опора»', 'Opora NGO'], 5], [['БФ «Схід»', 'Skhid Foundation'], 6], [['ГО «Поруч»', 'Poruch NGO'], 6]];
const KIND = { inkind: ['натуральна', 'in-kind'], cash: ['грошова', 'cash'], service: ['послуга', 'service'] };
// [назва, вид, одиниця, вартість, вага]
const ACTS = [
  [['Продуктовий набір', 'Food kit'], 'inkind', ['набір', 'kit'], 1200, 30], [['Грошова допомога', 'Cash assistance'], 'cash', ['виплата', 'payment'], 3600, 18],
  [['Гігієнічний набір', 'Hygiene kit'], 'inkind', ['набір', 'kit'], 650, 18], [['Психологічна консультація', 'Psychosocial session'], 'service', ['сесія', 'session'], 800, 10],
  [['Ремонт вікон', 'Window repair'], 'service', ['домогосподарство', 'household'], 9000, 4], [['Зимовий одяг', 'Winter clothing'], 'inkind', ['комплект', 'set'], 2500, 8],
  [['Паливні брикети', 'Fuel briquettes'], 'inkind', ['тонна', 'tonne'], 7000, 6], [['Навчання з підприємництва', 'Business skills course'], 'service', ['курс', 'course'], 5000, 3],
];
const VULN = [['висока', 'high'], ['середня', 'medium'], ['низька', 'low']];

export function build(lang) {
  const r = rng(20261221);
  const data = { regions: [], partners: [], activities: [], beneficiaries: [], distributions: [], targets: [] };
  REGIONS.forEach((n, i) => data.regions.push({ region_id: i + 1, name: L(lang, n) }));
  PARTNERS.forEach(([n, reg], i) => data.partners.push({ partner_id: i + 1, name: L(lang, n), region_id: reg }));
  ACTS.forEach(([n, k, u, c], i) => data.activities.push({ activity_id: i + 1, name: L(lang, n), kind: L(lang, KIND[k]), unit: L(lang, u), unit_cost: c }));
  const partnersIn = (reg) => data.partners.filter((p) => p.region_id === reg).map((p) => p.partner_id);
  for (let i = 1; i <= 3200; i++) {
    const reg = r.weighted([[1, 14], [2, 16], [3, 24], [4, 10], [5, 12], [6, 24]]);
    const p = person(r, lang, r.chance(0.6) ? 'F' : 'M');
    data.beneficiaries.push({ beneficiary_id: i, full_name: p.name, sex: p.sex, birth_year: r.weighted([[r.int(1936, 1959), 34], [r.int(1960, 1985), 40], [r.int(1986, 2007), 26]]), household_size: r.weighted([[1, 25], [2, 28], [3, 22], [4, 15], [5, 10]]), region_id: reg, partner_id: r.pick(partnersIn(reg)), is_idp: r.chance(reg === 3 || reg === 6 ? 0.45 : 0.2) ? 1 : 0, vulnerability: L(lang, VULN[r.weighted([[0, 30], [1, 45], [2, 25]])]), registered_on: randDate(r, '2025-01-05', '2026-06-15') });
  }
  // 36 людей зареєстровано двічі різними партнерами в одній області: дублікати для уроку про якість даних
  const dupRegions = [3, 6];
  let n = 3200;
  for (let i = 0; i < 36; i++) {
    const src = data.beneficiaries.find((b, j) => j > i * 80 && dupRegions.includes(b.region_id) && partnersIn(b.region_id).length > 1);
    const other = partnersIn(src.region_id).find((p) => p !== src.partner_id);
    n++;
    data.beneficiaries.push({ ...src, beneficiary_id: n, partner_id: other, registered_on: addDays(src.registered_on, r.int(5, 60)) });
  }
  const acts = ACTS.map((a, i) => [i, a[4]]);
  let did = 0;
  for (const b of data.beneficiaries) {
    const times = r.weighted([[1, 34], [2, 30], [3, 20], [4, 10], [6, 6]]);
    for (let k = 0; k < times; k++) {
      const ai = r.weighted(acts);
      const d = addDays(b.registered_on, r.int(0, 200));
      if (d > '2026-06-30') continue;
      const [, , , cost] = ACTS[ai];
      const qty = ai === 6 ? r.int(1, 3) : ai === 3 ? r.int(1, 6) : 1;
      did++;
      data.distributions.push({ distribution_id: did, beneficiary_id: b.beneficiary_id, activity_id: ai + 1, partner_id: r.chance(0.92) ? b.partner_id : r.pick(partnersIn(b.region_id)), distributed_on: d, quantity: qty, value: round2(qty * cost) });
    }
  }
  // 15 видач внесено «заднім числом»: дата видачі раніша за дату реєстрації отримувача
  const regOn = new Map(data.beneficiaries.map((b) => [b.beneficiary_id, b.registered_on]));
  for (let i = 0; i < 15; i++) { const x = data.distributions[100 + i * 397]; x.distributed_on = addDays(regOn.get(x.beneficiary_id), -r.int(3, 20)); }
  data.distributions.sort((a, b) => (a.distributed_on < b.distributed_on ? -1 : a.distributed_on > b.distributed_on ? 1 : a.distribution_id - b.distribution_id));
  data.distributions.forEach((x, i) => { x.distribution_id = i + 1; });
  for (const reg of data.regions) for (const a of data.activities) for (const year of [2025, 2026]) {
    const base = Math.round(ACTS[a.activity_id - 1][4] * (reg.region_id === 3 || reg.region_id === 6 ? 7 : 4.5) * (year === 2026 ? 0.8 : 1));
    data.targets.push({ region_id: reg.region_id, activity_id: a.activity_id, year, target_people: Math.max(10, Math.round(base * (0.8 + r.next() * 0.5))) });
  }
  return { ddl: DDL, data };
}
