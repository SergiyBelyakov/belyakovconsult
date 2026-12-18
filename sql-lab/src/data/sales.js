// Схема «Продажі»: мережа магазинів продуктів (напрям «Бізнесу»)
import { rng, person, L, randDate, addDays, round2, toDate, ms } from './util.js';

export const info = {
  id: 'sales',
  audience: 'business',
  title: ['Продажі мережі магазинів', 'Retail chain sales'],
  about: ['Умовна мережа з 12 магазинів продуктів: клієнти, товари, замовлення й рядки замовлень за 18 місяців. Підходить для виручки, маржі, сезонності й аналізу клієнтів.', 'A fictional chain of 12 grocery stores: customers, products, orders and order lines over 18 months. Good for revenue, margin, seasonality and customer analysis.'],
  links: [['orders', 'customer_id', 'customers']],
  tables: {
    regions: { about: ['Регіони мережі', 'Chain regions'], cols: { region_id: ['ключ регіону', 'region key'], name: ['назва', 'name'] } },
    stores: { about: ['Магазини', 'Stores'], cols: { store_id: ['ключ магазину', 'store key'], name: ['назва', 'name'], city: ['місто', 'city'], region_id: ['регіон → regions', 'region → regions'], format: ['формат магазину', 'store format'], opened_on: ['дата відкриття', 'opening date'] } },
    categories: { about: ['Категорії товарів', 'Product categories'], cols: { category_id: ['ключ категорії', 'category key'], name: ['назва', 'name'] } },
    products: { about: ['Товари', 'Products'], cols: { product_id: ['ключ товару', 'product key'], name: ['назва', 'name'], category_id: ['категорія → categories', 'category → categories'], brand: ['бренд', 'brand'], list_price: ['ціна за прайсом, грн', 'list price, UAH'], unit_cost: ['собівартість одиниці, грн', 'unit cost, UAH'] } },
    customers: { about: ['Клієнти з картою лояльності', 'Loyalty card customers'], cols: { customer_id: ['ключ клієнта', 'customer key'], full_name: ['прізвище й ім’я', 'full name'], segment: ['сегмент', 'segment'], city: ['місто', 'city'], signup_date: ['дата реєстрації', 'sign-up date'], email: ['email, буває порожнім або з помилкою', 'email, may be empty or invalid'] } },
    orders: { about: ['Замовлення (чеки)', 'Orders (receipts)'], cols: { order_id: ['ключ замовлення', 'order key'], order_date: ['дата', 'date'], customer_id: ['клієнт → customers, порожньо без карти', 'customer → customers, empty without a card'], store_id: ['магазин → stores', 'store → stores'], channel: ['канал продажу', 'sales channel'], status: ['статус', 'status'] } },
    order_items: { about: ['Рядки замовлень', 'Order lines'], cols: { order_id: ['замовлення → orders', 'order → orders'], line_no: ['номер рядка', 'line number'], product_id: ['товар → products', 'product → products'], quantity: ['кількість', 'quantity'], unit_price: ['ціна продажу, грн', 'selling price, UAH'], discount: ['знижка, частка від 0 до 1', 'discount, share from 0 to 1'] } },
  },
};

const DDL = `
CREATE TABLE regions (region_id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE stores (store_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, region_id INTEGER REFERENCES regions(region_id), format TEXT, opened_on TEXT);
CREATE TABLE categories (category_id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE products (product_id INTEGER PRIMARY KEY, name TEXT NOT NULL, category_id INTEGER REFERENCES categories(category_id), brand TEXT, list_price REAL, unit_cost REAL);
CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, segment TEXT, city TEXT, signup_date TEXT, email TEXT);
CREATE TABLE orders (order_id INTEGER PRIMARY KEY, order_date TEXT NOT NULL, customer_id INTEGER, store_id INTEGER REFERENCES stores(store_id), channel TEXT, status TEXT);
CREATE TABLE order_items (order_id INTEGER REFERENCES orders(order_id), line_no INTEGER, product_id INTEGER REFERENCES products(product_id), quantity INTEGER, unit_price REAL, discount REAL DEFAULT 0, PRIMARY KEY (order_id, line_no));
`;

const REGIONS = [['Столиця', 'Capital'], ['Захід', 'West'], ['Південь', 'South'], ['Схід', 'East'], ['Центр', 'Centre']];
const STORES = [
  [['Поділ', 'Podil'], ['Київ', 'Kyiv'], 1, 'hyper', '2019-03-01'], [['Оболонь', 'Obolon'], ['Київ', 'Kyiv'], 1, 'super', '2020-05-15'], [['Позняки', 'Pozniaky'], ['Київ', 'Kyiv'], 1, 'near', '2022-09-01'],
  [['Личаків', 'Lychakiv'], ['Львів', 'Lviv'], 2, 'super', '2019-11-01'], [['Сихів', 'Sykhiv'], ['Львів', 'Lviv'], 2, 'near', '2023-04-10'],
  [['Аркадія', 'Arkadiia'], ['Одеса', 'Odesa'], 3, 'hyper', '2018-06-01'], [['Таїрове', 'Tairove'], ['Одеса', 'Odesa'], 3, 'near', '2024-02-20'],
  [['Набережна', 'Naberezhna'], ['Дніпро', 'Dnipro'], 4, 'super', '2020-08-01'], [['Салтівка', 'Saltivka'], ['Харків', 'Kharkiv'], 4, 'super', '2021-03-12'],
  [['Центральний', 'Tsentralnyi'], ['Вінниця', 'Vinnytsia'], 5, 'super', '2021-10-01'], [['Соборний', 'Sobornyi'], ['Полтава', 'Poltava'], 5, 'near', '2023-07-01'],
  [['Нова Дарниця', 'Nova Darnytsia'], ['Київ', 'Kyiv'], 1, 'near', '2026-06-25'],
];
const FORMAT = { hyper: ['гіпермаркет', 'hypermarket'], super: ['супермаркет', 'supermarket'], near: ['магазин біля дому', 'convenience store'] };
const CATS = [['Кава і чай', 'Coffee and tea'], ['Солодощі', 'Sweets'], ['Напої', 'Drinks'], ['Молочні продукти', 'Dairy'], ['Бакалія', 'Pantry'], ['Заморожені продукти', 'Frozen food'], ['Побутова хімія', 'Household'], ['Снеки', 'Snacks']];
// [назва, ціна, частка собівартості]
const PRODUCTS = [
  [[['Кава мелена 250 г', 'Ground coffee 250 g'], 189, 0.62], [['Кава в зернах 1 кг', 'Coffee beans 1 kg'], 690, 0.6], [['Чай чорний 100 пакетиків', 'Black tea 100 bags'], 129, 0.55], [['Чай зелений 25 пакетиків', 'Green tea 25 bags'], 59, 0.5], [['Кава розчинна 100 г', 'Instant coffee 100 g'], 155, 0.58], [['Какао 150 г', 'Cocoa 150 g'], 72, 0.52], [['Капсули кави 10 шт', 'Coffee capsules 10 pcs'], 165, 0.6]],
  [[['Шоколад чорний 90 г', 'Dark chocolate 90 g'], 64, 0.55], [['Цукерки асорті 200 г', 'Assorted sweets 200 g'], 142, 0.6], [['Печиво вівсяне 300 г', 'Oat cookies 300 g'], 58, 0.5], [['Вафлі 150 г', 'Wafers 150 g'], 39, 0.48], [['Зефір 250 г', 'Marshmallow 250 g'], 49, 0.5], [['Торт медовий 450 г', 'Honey cake 450 g'], 179, 0.58], [['Мармелад 200 г', 'Jelly sweets 200 g'], 52, 0.47]],
  [[['Вода мінеральна 1,5 л', 'Mineral water 1.5 l'], 24, 0.45], [['Сік яблучний 1 л', 'Apple juice 1 l'], 48, 0.55], [['Лимонад 0,5 л', 'Lemonade 0.5 l'], 29, 0.4], [['Квас 1 л', 'Kvass 1 l'], 36, 0.45], [['Енергетик 0,25 л', 'Energy drink 0.25 l'], 39, 0.42], [['Узвар 1 л', 'Uzvar compote 1 l'], 42, 0.5], [['Вода негазована 6 л', 'Still water 6 l'], 54, 0.44]],
  [[['Молоко 2,5% 900 г', 'Milk 2.5% 900 g'], 39, 0.72], [['Кефір 1% 900 г', 'Kefir 1% 900 g'], 37, 0.7], [['Сир кисломолочний 350 г', 'Cottage cheese 350 g'], 79, 0.68], [['Йогурт 280 г', 'Yoghurt 280 g'], 34, 0.6], [['Масло вершкове 200 г', 'Butter 200 g'], 96, 0.74], [['Сметана 20% 350 г', 'Sour cream 20% 350 g'], 49, 0.7], [['Сир твердий 200 г', 'Hard cheese 200 g'], 119, 0.7]],
  [[['Гречка 1 кг', 'Buckwheat 1 kg'], 62, 0.7], [['Рис 1 кг', 'Rice 1 kg'], 68, 0.66], [['Борошно 2 кг', 'Flour 2 kg'], 54, 0.65], [['Олія соняшникова 0,85 л', 'Sunflower oil 0.85 l'], 72, 0.7], [['Макарони 400 г', 'Pasta 400 g'], 34, 0.55], [['Цукор 1 кг', 'Sugar 1 kg'], 39, 0.78], [['Сіль 1 кг', 'Salt 1 kg'], 14, 0.5]],
  [[['Вареники з картоплею 800 г', 'Potato dumplings 800 g'], 95, 0.6], [['Пельмені 800 г', 'Pelmeni 800 g'], 149, 0.62], [['Морозиво пломбір 500 г', 'Ice cream 500 g'], 89, 0.55], [['Овочева суміш 400 г', 'Vegetable mix 400 g'], 59, 0.55], [['Риба філе 500 г', 'Fish fillet 500 g'], 189, 0.64], [['Піца заморожена 400 г', 'Frozen pizza 400 g'], 119, 0.56], [['Ягоди заморожені 300 г', 'Frozen berries 300 g'], 99, 0.58]],
  [[['Засіб для посуду 500 мл', 'Dish soap 500 ml'], 49, 0.5], [['Пральний порошок 3 кг', 'Washing powder 3 kg'], 259, 0.6], [['Туалетний папір 8 рулонів', 'Toilet paper 8 rolls'], 109, 0.62], [['Губки 5 шт', 'Sponges 5 pcs'], 29, 0.4], [['Засіб для скла 500 мл', 'Glass cleaner 500 ml'], 69, 0.5], [['Мило рідке 300 мл', 'Liquid soap 300 ml'], 45, 0.48], [['Серветки 100 шт', 'Napkins 100 pcs'], 25, 0.45]],
  [[['Чипси 130 г', 'Crisps 130 g'], 54, 0.45], [['Горішки 100 г', 'Nuts 100 g'], 69, 0.55], [['Сухарики 70 г', 'Croutons 70 g'], 19, 0.4], [['Попкорн 90 г', 'Popcorn 90 g'], 32, 0.4], [['Насіння 200 г', 'Sunflower seeds 200 g'], 35, 0.45], [['Батончик злаковий 40 г', 'Cereal bar 40 g'], 22, 0.45], [['Крекер 180 г', 'Crackers 180 g'], 36, 0.45]],
];
const BRANDS = [['Ранок', 'Ranok'], ['Добродій', 'Dobrodii'], ['Смачно', 'Smachno'], ['Лан', 'Lan'], ['Чисто', 'Chysto'], ['Хрум', 'Khrum'], ['Зоря', 'Zoria'], ['Свої', 'Svoi']];
const SEGMENT = [['роздріб', 'retail'], ['опт', 'wholesale'], ['HoReCa', 'HoReCa']];
const CHANNEL = [['магазин', 'store'], ['онлайн', 'online']];
const STATUS = [['виконано', 'completed'], ['скасовано', 'cancelled'], ['повернено', 'returned']];

export function build(lang) {
  const r = rng(20261218);
  const data = { regions: [], stores: [], categories: [], products: [], customers: [], orders: [], order_items: [] };
  REGIONS.forEach((n, i) => data.regions.push({ region_id: i + 1, name: L(lang, n) }));
  STORES.forEach(([n, c, reg, f, d], i) => data.stores.push({ store_id: i + 1, name: L(lang, n), city: L(lang, c), region_id: reg, format: L(lang, FORMAT[f]), opened_on: d }));
  CATS.forEach((n, i) => data.categories.push({ category_id: i + 1, name: L(lang, n) }));
  let pid = 0;
  PRODUCTS.forEach((list, ci) => list.forEach(([n, price, cost]) => {
    pid++;
    data.products.push({ product_id: pid, name: L(lang, n), category_id: ci + 1, brand: L(lang, BRANDS[(pid * 3 + ci) % BRANDS.length]), list_price: price, unit_cost: round2(price * cost) });
  }));
  const newProducts = new Set([pid - 1, pid, 20]); // три новинки ще без продажів
  const cities = STORES.slice(0, 11).map((s) => s[1]);
  for (let i = 1; i <= 420; i++) {
    const p = person(r, lang);
    const seg = r.weighted([[0, 72], [1, 14], [2, 14]]);
    let email = p.latin + (r.chance(0.5) ? r.int(1, 99) : '') + '@' + r.pick(['ukr.net', 'gmail.com', 'i.ua', 'meta.ua']);
    if (r.chance(0.16)) email = null; else if (r.chance(0.04)) email = email.replace(/\.[a-z]+$/, '');
    data.customers.push({ customer_id: i, full_name: p.name, segment: L(lang, SEGMENT[seg]), city: L(lang, r.pick(cities)), signup_date: randDate(r, '2023-01-10', '2026-05-30'), email });
  }
  const custSeg = data.customers.map((c) => c.segment);
  // замовлення з сезонністю: грудень і березень вищі, серпень нижчий
  const SEASON = [1.0, 0.9, 1.1, 1.0, 1.0, 0.95, 0.95, 0.85, 1.0, 1.05, 1.1, 1.45];
  let oid = 10000;
  for (let t = ms('2025-01-01'); t <= ms('2026-06-30'); t += 86400000) {
    const d = toDate(t);
    const month = new Date(t).getUTCMonth();
    const growth = d >= '2026-01-01' ? 1.12 : 1;
    const n = Math.round(r.logn(5.2 * SEASON[month] * growth, 0.25));
    for (let k = 0; k < n; k++) {
      const storeId = r.weighted([[1, 16], [2, 12], [3, 7], [4, 11], [5, 6], [6, 14], [7, 5], [8, 10], [9, 9], [10, 7], [11, 4]]);
      if (data.stores[storeId - 1].opened_on > d) continue;
      let customer = r.chance(0.22) ? null : r.int(1, 420);
      if (customer && data.customers[customer - 1].signup_date > d) customer = null;
      oid++;
      const status = r.weighted([[0, 90], [1, 6], [2, 4]]);
      data.orders.push({ order_id: oid, order_date: d, customer_id: customer, store_id: storeId, channel: L(lang, CHANNEL[r.chance(d >= '2026-01-01' ? 0.3 : 0.2) ? 1 : 0]), status: L(lang, STATUS[status]) });
      const lines = r.int(1, 4);
      const used = new Set();
      const wholesale = customer && custSeg[customer - 1] !== L(lang, SEGMENT[0]);
      for (let ln = 1; ln <= lines; ln++) {
        let prod; do { prod = r.int(1, pid); } while (used.has(prod) || newProducts.has(prod));
        used.add(prod);
        const pr = data.products[prod - 1];
        const priceUp = d >= '2026-03-01' ? 1.06 : d >= '2025-09-01' ? 1.03 : 1;
        data.order_items.push({ order_id: oid, line_no: ln, product_id: prod, quantity: wholesale ? r.int(4, 36) : r.int(1, 5), unit_price: round2(pr.list_price * priceUp), discount: r.weighted([[0, 70], [0.05, 14], [0.1, 10], [0.15, 6]]) });
      }
    }
  }
  // 12 замовлень зі старої системи з клієнтами, яких немає в довіднику: сиротські записи для уроку про LEFT JOIN
  for (let i = 0; i < 12; i++) data.orders[200 + i * 97].customer_id = 9001 + i;
  return { ddl: DDL, data };
}
