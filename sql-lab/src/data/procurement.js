// Схема «Публічні закупівлі»: замовники, постачальники, тендери, пропозиції, договори й оплати (напрям «Державному сектору»)
import { rng, person, L, randDate, addDays, round2 } from './util.js';

export const info = {
  id: 'procurement',
  audience: 'public',
  title: ['Публічні закупівлі', 'Public procurement'],
  about: ['Умовні закупівлі 24 замовників у п’яти областях за два роки: тендери, пропозиції учасників, договори й оплати. У даних є типові червоні прапорці: один учасник, переможець не з найнижчою ціною, оплата понад суму договору.', 'Fictional purchases by 24 buyers in five regions over two years: tenders, bids, contracts and payments. The data contains typical red flags: a single bidder, a winner without the lowest price, payments above the contract amount.'],
  tables: {
    buyers: { about: ['Замовники', 'Buyers'], cols: { buyer_id: ['ключ', 'key'], name: ['назва', 'name'], region: ['область', 'region'], kind: ['тип замовника', 'buyer type'] } },
    suppliers: { about: ['Постачальники', 'Suppliers'], cols: { supplier_id: ['ключ', 'key'], name: ['назва', 'name'], tax_code: ['код ЄДРПОУ (умовний)', 'company code (fictional)'], region: ['область', 'region'], registered_on: ['дата реєстрації компанії', 'company registration date'] } },
    cpv: { about: ['Предмети закупівлі за класифікатором CPV', 'Procurement subjects by CPV code'], cols: { cpv_code: ['код CPV', 'CPV code'], name: ['назва', 'name'] } },
    tenders: { about: ['Закупівлі (тендери)', 'Tenders'], cols: { tender_id: ['ключ', 'key'], buyer_id: ['замовник → buyers', 'buyer → buyers'], cpv_code: ['предмет → cpv', 'subject → cpv'], method: ['процедура', 'procedure'], announced_on: ['дата оголошення', 'announcement date'], expected_value: ['очікувана вартість, грн', 'expected value, UAH'], status: ['статус', 'status'] } },
    bids: { about: ['Пропозиції учасників', 'Bids'], cols: { bid_id: ['ключ', 'key'], tender_id: ['тендер → tenders', 'tender → tenders'], supplier_id: ['учасник → suppliers', 'bidder → suppliers'], amount: ['ціна пропозиції, грн', 'bid amount, UAH'], is_winner: ['переможець: 1 або 0', 'winner: 1 or 0'] } },
    contracts: { about: ['Договори', 'Contracts'], cols: { contract_id: ['ключ', 'key'], tender_id: ['тендер → tenders', 'tender → tenders'], supplier_id: ['постачальник → suppliers', 'supplier → suppliers'], signed_on: ['дата підписання', 'signing date'], amount: ['сума договору, грн', 'contract amount, UAH'] } },
    payments: { about: ['Оплати за договорами', 'Contract payments'], cols: { payment_id: ['ключ', 'key'], contract_id: ['договір → contracts', 'contract → contracts'], paid_on: ['дата оплати', 'payment date'], amount: ['сума, грн', 'amount, UAH'] } },
  },
};

const DDL = `
CREATE TABLE buyers (buyer_id INTEGER PRIMARY KEY, name TEXT NOT NULL, region TEXT, kind TEXT);
CREATE TABLE suppliers (supplier_id INTEGER PRIMARY KEY, name TEXT NOT NULL, tax_code TEXT, region TEXT, registered_on TEXT);
CREATE TABLE cpv (cpv_code TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE tenders (tender_id INTEGER PRIMARY KEY, buyer_id INTEGER REFERENCES buyers(buyer_id), cpv_code TEXT REFERENCES cpv(cpv_code), method TEXT, announced_on TEXT, expected_value REAL, status TEXT);
CREATE TABLE bids (bid_id INTEGER PRIMARY KEY, tender_id INTEGER REFERENCES tenders(tender_id), supplier_id INTEGER REFERENCES suppliers(supplier_id), amount REAL, is_winner INTEGER DEFAULT 0);
CREATE TABLE contracts (contract_id INTEGER PRIMARY KEY, tender_id INTEGER REFERENCES tenders(tender_id), supplier_id INTEGER REFERENCES suppliers(supplier_id), signed_on TEXT, amount REAL);
CREATE TABLE payments (payment_id INTEGER PRIMARY KEY, contract_id INTEGER REFERENCES contracts(contract_id), paid_on TEXT, amount REAL);
`;

const REGIONS = [['Північна', 'Northern'], ['Південна', 'Southern'], ['Східна', 'Eastern'], ['Західна', 'Western'], ['Центральна', 'Central']];
const BKIND = { council: ['громада', 'community council'], school: ['заклад освіти', 'school'], hospital: ['лікарня', 'hospital'], dept: ['департамент', 'regional department'] };
const TOWNS = [['Сонячне', 'Soniachne', 'Сонячненська'], ['Озерне', 'Ozerne', 'Озернянська'], ['Степове', 'Stepove', 'Степівська'], ['Лісове', 'Lisove', 'Лісівська'], ['Річне', 'Richne', 'Річненська']];
const CPV = [
  ['09130000-9', ['Нафта і дистиляти (пальне)', 'Petroleum and distillates (fuel)'], 900000, ['council', 'hospital', 'dept']],
  ['15800000-6', ['Продукти харчування різні', 'Miscellaneous food products'], 450000, ['school', 'hospital']],
  ['45233140-2', ['Дорожні роботи', 'Roadworks'], 6500000, ['council', 'dept']],
  ['33140000-3', ['Медичні матеріали', 'Medical consumables'], 700000, ['hospital']],
  ['30230000-0', ['Комп’ютерне обладнання', 'Computer equipment'], 380000, ['council', 'school', 'hospital', 'dept']],
  ['30190000-7', ['Офісне приладдя', 'Office supplies'], 60000, ['council', 'school', 'hospital', 'dept']],
  ['09310000-5', ['Електрична енергія', 'Electricity'], 2400000, ['council', 'hospital', 'school']],
  ['50110000-9', ['Ремонт транспортних засобів', 'Vehicle repair'], 180000, ['council', 'hospital', 'dept']],
  ['90910000-9', ['Послуги з прибирання', 'Cleaning services'], 320000, ['hospital', 'school', 'dept']],
  ['39160000-1', ['Шкільні меблі', 'School furniture'], 520000, ['school']],
];
const METHOD = { open: ['відкриті торги', 'open tender'], simple: ['спрощена закупівля', 'simplified procurement'], nego: ['переговорна процедура', 'negotiated procedure'], direct: ['пряма закупівля', 'direct award'] };
const STATUS = { done: ['завершено', 'completed'], cancelled: ['скасовано', 'cancelled'], failed: ['не відбулася', 'unsuccessful'] };
const ROOTS = [['Будмайстер', 'Budmaister'], ['Техносервіс', 'Tekhnoservis'], ['Агропродукт', 'Ahroprodukt'], ['Медтрейд', 'Medtreid'], ['Енергозбут', 'Enerhozbut'], ['Дорбуд', 'Dorbud'], ['Офіспром', 'Ofisprom'], ['Чистий дім', 'Chystyi Dim'], ['Паливо плюс', 'Palyvo Plius'], ['Меблевик', 'Meblevyk'], ['Автоцентр', 'Avtotsentr'], ['Смак', 'Smak'], ['Інфоком', 'Infokom'], ['Світанок', 'Svitanok'], ['Граніт', 'Hranit']];
const SECTOR = { '09130000-9': 8, '15800000-6': 11, '45233140-2': 5, '33140000-3': 3, '30230000-0': 12, '30190000-7': 6, '09310000-5': 4, '50110000-9': 10, '90910000-9': 7, '39160000-1': 9 };

export function build(lang) {
  const r = rng(20261220);
  const data = { buyers: [], suppliers: [], cpv: [], tenders: [], bids: [], contracts: [], payments: [] };
  let bid = 0;
  REGIONS.forEach((reg, ri) => {
    const town = TOWNS[ri];
    const list = [
      ['council', [`${town[2]} міська рада`, `${town[1]} City Council`]], ['school', [`Ліцей №1 м. ${town[0]}`, `Lyceum No. 1, ${town[1]}`]],
      ['hospital', [`Лікарня м. ${town[0]}`, `${town[1]} Hospital`]], ['school', [`Ліцей №2 м. ${town[0]}`, `Lyceum No. 2, ${town[1]}`]],
      ['dept', [`Департамент охорони здоров’я ${reg[0].replace(/а$/, 'ої')} області`, `${reg[1]} Region Health Department`]],
    ];
    for (const [k, n] of list.slice(0, ri < 4 ? 5 : 4)) { bid++; data.buyers.push({ buyer_id: bid, name: L(lang, n), region: L(lang, reg), kind: L(lang, BKIND[k]) }); }
  });
  const buyerKind = data.buyers.map((b) => Object.keys(BKIND).find((k) => L(lang, BKIND[k]) === b.kind));
  // постачальники: ТОВ, ПП і ФОП
  for (let i = 1; i <= 120; i++) {
    const root = ROOTS[(i * 7) % ROOTS.length];
    const form = r.weighted([['tov', 60], ['pp', 20], ['fop', 20]]);
    let name;
    if (form === 'fop') { const p = person(r, lang); name = lang === 'uk' ? `ФОП ${p.name}` : `Sole trader ${p.name}`; }
    else name = lang === 'uk' ? `${form === 'tov' ? 'ТОВ' : 'ПП'} «${root[0]}${i > ROOTS.length ? '-' + Math.ceil(i / ROOTS.length) : ''}»` : `${root[1]}${i > ROOTS.length ? '-' + Math.ceil(i / ROOTS.length) : ''} ${form === 'tov' ? 'LLC' : 'PE'}`;
    data.suppliers.push({ supplier_id: i, name, tax_code: String(r.int(30000000, 45999999)), region: L(lang, r.pick(REGIONS)), registered_on: randDate(r, '2008-01-01', '2024-03-01') });
  }
  // дві «свіжі» компанії, зареєстровані перед перемогою, і одна з тим самим кодом, що в іншої
  data.suppliers[117].registered_on = '2025-09-20';
  data.suppliers[118].registered_on = '2026-02-02';
  data.suppliers[119].tax_code = data.suppliers[40].tax_code;
  CPV.forEach(([code, n]) => data.cpv.push({ cpv_code: code, name: L(lang, n) }));
  const bySector = {};
  data.suppliers.forEach((s, i) => { const c = CPV[(i * 3 + (i >> 2)) % CPV.length][0]; (bySector[c] ||= []).push(s.supplier_id); });
  // постійний «свій» постачальник у кількох замовників
  const favourite = { 3: 41, 8: 118, 13: 119, 19: 77 };
  let tid = 100000, cid = 7000, pid = 0;
  for (let i = 0; i < 1000; i++) {
    const buyer = r.int(1, data.buyers.length);
    const kind = buyerKind[buyer - 1];
    const options = CPV.filter((c) => c[3].includes(kind));
    const [code, , median] = r.pick(options);
    const expected = round2(Math.round(r.logn(median, 0.6) / 100) * 100);
    const method = expected > 1500000 ? r.weighted([['open', 85], ['nego', 15]]) : expected > 200000 ? r.weighted([['open', 40], ['simple', 50], ['nego', 10]]) : r.weighted([['simple', 55], ['direct', 45]]);
    const announced = randDate(r, '2024-07-01', '2026-05-31');
    const status = r.weighted([['done', 82], ['cancelled', 10], ['failed', 8]]);
    tid++;
    data.tenders.push({ tender_id: tid, buyer_id: buyer, cpv_code: code, method: L(lang, METHOD[method]), announced_on: announced, expected_value: expected, status: L(lang, STATUS[status]) });
    if (status === 'cancelled') continue;
    const pool = bySector[code] || data.suppliers.map((s) => s.supplier_id);
    const fav = favourite[buyer];
    const nBids = method === 'direct' || method === 'nego' ? 1 : status === 'failed' ? r.int(0, 1) : fav && r.chance(0.6) ? 1 : r.weighted([[1, 22], [2, 26], [3, 24], [4, 16], [5, 8], [6, 4]]);
    const bidders = new Set();
    if (fav && status === 'done' && r.chance(0.7)) bidders.add(fav);
    while (bidders.size < nBids) bidders.add(r.chance(0.85) ? r.pick(pool) : r.int(1, 117));
    const rows = [...bidders].map((s) => ({ s, amount: round2(expected * (nBids > 1 ? r.next() * 0.22 + 0.8 : r.next() * 0.04 + 0.96)) }));
    if (!rows.length || status === 'failed') { rows.forEach((x) => { data.bids.push({ bid_id: data.bids.length + 1, tender_id: tid, supplier_id: x.s, amount: x.amount, is_winner: 0 }); }); continue; }
    rows.sort((a, b) => a.amount - b.amount);
    let win = 0;
    if (rows.length > 1 && (rows.some((x) => x.s === fav) || r.chance(0.04))) win = rows.findIndex((x) => x.s === fav) >= 0 ? rows.findIndex((x) => x.s === fav) : 1;
    rows.forEach((x, j) => data.bids.push({ bid_id: data.bids.length + 1, tender_id: tid, supplier_id: x.s, amount: x.amount, is_winner: j === win ? 1 : 0 }));
    cid++;
    const signed = addDays(announced, r.int(12, 45));
    const amount = rows[win].amount;
    data.contracts.push({ contract_id: cid, tender_id: tid, supplier_id: rows[win].s, signed_on: signed, amount });
    // оплати частинами; деякі договори переплачено
    const parts = r.int(1, 4);
    const share = r.chance(0.07) ? 1.06 + r.next() * 0.2 : signed > '2026-03-01' ? r.next() * 0.7 : 0.85 + r.next() * 0.13;
    for (let k = 0; k < parts; k++) {
      const paid = addDays(signed, 15 + k * r.int(20, 60));
      if (paid > '2026-06-30') break;
      pid++;
      data.payments.push({ payment_id: pid, contract_id: cid, paid_on: paid, amount: round2(amount * share / parts) });
    }
  }
  return { ddl: DDL, data };
}
