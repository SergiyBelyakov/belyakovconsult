// Схема «Громада»: населені пункти, домогосподарства, жителі, послуги й звернення (напрям «Громадам»)
import { rng, person, L, randDate, addDays } from './util.js';

export const info = {
  id: 'community',
  audience: 'communities',
  title: ['Громада та послуги', 'Community and services'],
  about: ['Умовна громада з 14 населених пунктів: домогосподарства, жителі, точки надання послуг і звернення до них за 18 місяців. Підходить для охоплення, строків надання послуг і доступності.', 'A fictional community of 14 settlements: households, residents, service points and requests over 18 months. Good for coverage, service times and access.'],
  links: [['requests', 'resident_id', 'residents']],
  tables: {
    settlements: { about: ['Населені пункти', 'Settlements'], cols: { settlement_id: ['ключ', 'key'], name: ['назва', 'name'], kind: ['тип: місто, селище, село', 'type: town, urban village, village'], population: ['населення за обліком', 'registered population'], distance_km: ['відстань до центру громади, км', 'distance to the community centre, km'] } },
    households: { about: ['Домогосподарства', 'Households'], cols: { household_id: ['ключ', 'key'], settlement_id: ['населений пункт → settlements', 'settlement → settlements'], address: ['адреса', 'address'], members: ['кількість членів', 'number of members'] } },
    residents: { about: ['Жителі', 'Residents'], cols: { resident_id: ['ключ', 'key'], household_id: ['домогосподарство → households', 'household → households'], full_name: ['прізвище й ім’я', 'full name'], birth_date: ['дата народження', 'date of birth'], sex: ['стать: F або M', 'sex: F or M'], is_idp: ['внутрішньо переміщена особа: 1 або 0', 'internally displaced person: 1 or 0'], disability: ['інвалідність: 1 або 0', 'disability: 1 or 0'] } },
    services: { about: ['Послуги', 'Services'], cols: { service_id: ['ключ', 'key'], name: ['назва', 'name'], category: ['напрям', 'area'], norm_days: ['нормативний строк, днів', 'standard time, days'] } },
    service_points: { about: ['Точки надання послуг', 'Service points'], cols: { point_id: ['ключ', 'key'], name: ['назва', 'name'], settlement_id: ['населений пункт → settlements', 'settlement → settlements'], kind: ['тип точки', 'point type'] } },
    requests: { about: ['Звернення по послуги', 'Service requests'], cols: { request_id: ['ключ', 'key'], resident_id: ['житель → residents', 'resident → residents'], service_id: ['послуга → services', 'service → services'], point_id: ['точка → service_points', 'point → service_points'], submitted_on: ['дата звернення', 'submission date'], completed_on: ['дата виконання, порожньо якщо ще в роботі', 'completion date, empty while in progress'], channel: ['канал', 'channel'], status: ['статус', 'status'] } },
  },
};

const DDL = `
CREATE TABLE settlements (settlement_id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT, population INTEGER, distance_km REAL);
CREATE TABLE households (household_id INTEGER PRIMARY KEY, settlement_id INTEGER REFERENCES settlements(settlement_id), address TEXT, members INTEGER);
CREATE TABLE residents (resident_id INTEGER PRIMARY KEY, household_id INTEGER REFERENCES households(household_id), full_name TEXT NOT NULL, birth_date TEXT, sex TEXT, is_idp INTEGER DEFAULT 0, disability INTEGER DEFAULT 0);
CREATE TABLE services (service_id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT, norm_days INTEGER);
CREATE TABLE service_points (point_id INTEGER PRIMARY KEY, name TEXT NOT NULL, settlement_id INTEGER REFERENCES settlements(settlement_id), kind TEXT);
CREATE TABLE requests (request_id INTEGER PRIMARY KEY, resident_id INTEGER, service_id INTEGER REFERENCES services(service_id), point_id INTEGER REFERENCES service_points(point_id), submitted_on TEXT NOT NULL, completed_on TEXT, channel TEXT, status TEXT);
`;

const KIND = { town: ['місто', 'town'], uv: ['селище', 'urban village'], village: ['село', 'village'] };
// [назва, тип, населення, км]
const SETTLEMENTS = [
  [['Сонячне', 'Soniachne'], 'town', 21400, 0], [['Зелений Гай', 'Zelenyi Hai'], 'uv', 4300, 12], [['Вербівка', 'Verbivka'], 'village', 1650, 8],
  [['Озерне', 'Ozerne'], 'village', 980, 17], [['Калинівка', 'Kalynivka'], 'village', 1210, 22], [['Підгір’я', 'Pidhiria'], 'village', 640, 31],
  [['Лугове', 'Luhove'], 'village', 520, 26], [['Степове', 'Stepove'], 'village', 410, 35], [['Новоселиця', 'Novoselytsia'], 'village', 870, 14],
  [['Березове', 'Berezove'], 'village', 760, 19], [['Ясне', 'Yasne'], 'village', 330, 41], [['Дубки', 'Dubky'], 'village', 450, 28],
  [['Криниці', 'Krynytsi'], 'village', 290, 38], [['Садове', 'Sadove'], 'uv', 2900, 9],
];
const STREETS = [['вул. Шевченка', 'Shevchenka St'], ['вул. Миру', 'Myru St'], ['вул. Садова', 'Sadova St'], ['вул. Центральна', 'Tsentralna St'], ['вул. Лісова', 'Lisova St'], ['вул. Козацька', 'Kozatska St'], ['вул. Молодіжна', 'Molodizhna St'], ['вул. Польова', 'Polova St']];
const CAT = { soc: ['соціальні', 'social'], adm: ['адміністративні', 'administrative'], med: ['медичні', 'medical'], edu: ['освіта', 'education'] };
const SERVICES = [
  [['Довідка про склад сім’ї', 'Household composition certificate'], 'adm', 1, 14], [['Реєстрація місця проживання', 'Residence registration'], 'adm', 1, 9],
  [['Оформлення паспорта', 'Passport application'], 'adm', 20, 6], [['Реєстрація народження', 'Birth registration'], 'adm', 1, 2],
  [['Житлова субсидія', 'Housing subsidy'], 'soc', 10, 10], [['Допомога ВПО на проживання', 'IDP living allowance'], 'soc', 10, 7],
  [['Компенсація за пошкоджене житло', 'Compensation for damaged housing'], 'soc', 30, 3], [['Соціальні послуги вдома', 'Home care services'], 'soc', 14, 3],
  [['Запис до сімейного лікаря', 'Family doctor registration'], 'med', 1, 9], [['Вакцинація', 'Vaccination'], 'med', 1, 6],
  [['Зарахування до школи', 'School enrolment'], 'edu', 5, 4], [['Підвезення учнів', 'School transport'], 'edu', 7, 2],
];
const POINT = { cnap: ['ЦНАП', 'administrative service centre'], remote: ['віддалене робоче місце', 'remote workplace'], clinic: ['амбулаторія', 'outpatient clinic'], school: ['ліцей', 'lyceum'] };
const POINTS = [
  [['ЦНАП Сонячне', 'Soniachne service centre'], 1, 'cnap'], [['Віддалене місце Зелений Гай', 'Zelenyi Hai remote desk'], 2, 'remote'],
  [['Віддалене місце Садове', 'Sadove remote desk'], 14, 'remote'], [['Віддалене місце Калинівка', 'Kalynivka remote desk'], 5, 'remote'],
  [['Амбулаторія Сонячне', 'Soniachne clinic'], 1, 'clinic'], [['Амбулаторія Вербівка', 'Verbivka clinic'], 3, 'clinic'],
  [['Ліцей Сонячне', 'Soniachne lyceum'], 1, 'school'], [['Ліцей Зелений Гай', 'Zelenyi Hai lyceum'], 2, 'school'],
];
const CHANNEL = [['особисто', 'in person'], ['онлайн', 'online'], ['телефон', 'phone']];
const STATUS = { done: ['виконано', 'completed'], work: ['в роботі', 'in progress'], refused: ['відмовлено', 'refused'] };

export function build(lang) {
  const r = rng(20261219);
  const data = { settlements: [], households: [], residents: [], services: [], service_points: [], requests: [] };
  SETTLEMENTS.forEach(([n, k, pop, km], i) => data.settlements.push({ settlement_id: i + 1, name: L(lang, n), kind: L(lang, KIND[k]), population: pop, distance_km: km }));
  // домогосподарства й жителі пропорційно до населення (вибірка 1:10)
  let hid = 0, rid = 0;
  SETTLEMENTS.forEach(([, , pop], si) => {
    const nH = Math.max(6, Math.round(pop / 25));
    for (let h = 0; h < nH; h++) {
      hid++;
      const members = r.weighted([[1, 22], [2, 30], [3, 22], [4, 16], [5, 7], [6, 3]]);
      data.households.push({ household_id: hid, settlement_id: si + 1, address: `${L(lang, r.pick(STREETS))}, ${r.int(1, 120)}`, members });
      const idpHouse = r.chance(0.11);
      for (let m = 0; m < members; m++) {
        rid++;
        const p = person(r, lang);
        const child = m >= 2 && r.chance(0.7);
        const year = child ? r.int(2008, 2025) : r.weighted([[r.int(1936, 1960), 30], [r.int(1961, 1985), 40], [r.int(1986, 2007), 30]]);
        data.residents.push({ resident_id: rid, household_id: hid, full_name: p.name, birth_date: `${year}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`, sex: p.sex, is_idp: idpHouse ? 1 : 0, disability: r.chance(year < 1960 ? 0.18 : 0.04) ? 1 : 0 });
      }
    }
  });
  // 9 дублікатів жителів: та сама людина в іншому домогосподарстві (повторна реєстрація)
  for (let i = 0; i < 9; i++) {
    const src = data.residents[50 + i * 211];
    rid++;
    data.residents.push({ ...src, resident_id: rid, household_id: r.int(1, hid) });
  }
  SERVICES.forEach(([n, c, norm], i) => data.services.push({ service_id: i + 1, name: L(lang, n), category: L(lang, CAT[c]), norm_days: norm }));
  POINTS.forEach(([n, s, k], i) => data.service_points.push({ point_id: i + 1, name: L(lang, n), settlement_id: s, kind: L(lang, POINT[k]) }));
  const pointsFor = (cat) => (cat === 'med' ? [5, 6] : cat === 'edu' ? [7, 8] : [1, 1, 1, 2, 3, 4]);
  const svcWeights = SERVICES.map(([, , , w], i) => [i, w]);
  let qid = 50000;
  for (let i = 0; i < 4600; i++) {
    const si = r.weighted(svcWeights);
    const [, cat, norm] = SERVICES[si];
    const res = data.residents[r.int(0, data.residents.length - 1)];
    const submitted = randDate(r, '2025-01-02', '2026-06-30');
    let point = r.pick(pointsFor(cat));
    const channel = r.weighted([[0, 60], [1, cat === 'adm' ? 30 : 15], [2, 10]]);
    // віддалені села частіше чекають довше
    const settlement = data.households[res.household_id - 1].settlement_id;
    const far = SETTLEMENTS[settlement - 1][3] > 25;
    const days = Math.max(0, Math.round(norm * r.logn(far ? 1.05 : 0.75, 0.45)));
    let status = 'done', completed = addDays(submitted, days);
    if (completed > '2026-06-30') { status = 'work'; completed = null; }
    else if (r.chance(0.05)) status = 'refused';
    if (cat === 'soc' && point !== 1 && r.chance(0.5)) point = 1;
    qid++;
    data.requests.push({ request_id: qid, resident_id: res.resident_id, service_id: si + 1, point_id: point, submitted_on: submitted, completed_on: completed, channel: L(lang, CHANNEL[channel]), status: L(lang, STATUS[status]) });
  }
  // 7 звернень від жителів, яких немає в реєстрі (сиротські записи після міграції)
  for (let i = 0; i < 7; i++) data.requests[300 + i * 501].resident_id = 99000 + i;
  data.requests.sort((a, b) => (a.submitted_on < b.submitted_on ? -1 : a.submitted_on > b.submitted_on ? 1 : a.request_id - b.request_id));
  data.requests.forEach((q, i) => { q.request_id = 50001 + i; });
  return { ddl: DDL, data };
}
