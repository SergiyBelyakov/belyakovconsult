// Тексти демо статистики НБУ. Без довгих і середніх тире. Усі числа рахуються з data.json (analyze.py) або
// в браузері з тих самих даних, тож після щоденного оновлення тексти змінюються разом із графіками.
import { mIdx, mStr, dn, C, BRAND } from './charts.jsx';
import { REGIONS } from '../../chart-gallery/src/geo.js';
import { streak } from './common.jsx';

export const LANGS = [{ id: 'uk', short: 'UA', prefix: '' }, { id: 'en', short: 'EN', prefix: '/en' }];
const plUk = (n, f) => { const a = Math.abs(Math.round(n)) % 10, b = Math.abs(Math.round(n)) % 100; return f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2]; };
const plEn = (n, one, many) => (Math.round(n) === 1 ? one : many);
const REG = Object.fromEntries(REGIONS.map(r => [r[0], { uk: r[6], en: r[7] }]));
const sum = arr => arr.reduce((s, v) => s + (v || 0), 0);
const lastIdx = arr => { let i = arr.length - 1; while (i >= 0 && arr[i] == null) i--; return i; };
const yearOf = iso => iso.slice(0, 4);
const rtTmp = D => D.res.tot;

// ---------- факти, спільні для обох мов ----------
const cache = new WeakMap();
export function facts(D) {
  if (cache.has(D)) return cache.get(D);
  const K = D.kpi, cpi = D.cpi, k1 = cpi.k1n, k0 = cpi.k0n;
  const yy = cpi.yy;
  const F = { K, k0, k1 };
  F.yyPrev = cpi.at(yy, k1 - 1);
  F.above = streak(yy, v => v > 6);
  F.inBand = streak(yy, v => v >= 4 && v <= 6);
  F.realStreak = streak(D.an.real.v, v => v > 0);
  F.realNegStreak = streak(D.an.real.v, v => v < 0);
  // розклад резервів: останній місяць, де є і резерви, і операції НБУ
  const di = lastIdx(D.dec.d);
  F.decK = mIdx(D.dec.k0) + di; F.decD = D.dec.d[di]; F.decNbu = D.dec.nbu[di]; F.decOth = D.dec.oth[di];
  // з березня 2022 року
  const fk0 = mIdx(D.fxm.k0), kw = mIdx('2022-03') - fk0;
  F.warNet = sum(D.fxm.net.slice(kw)); F.warMonths = lastIdx(D.fxm.net) - kw + 1;
  F.warOth = sum(D.dec.oth.slice(kw)); F.warOthMonths = lastIdx(D.dec.oth) - kw + 1;
  F.warK0 = mIdx('2022-03'); F.netK1 = fk0 + lastIdx(D.fxm.net); F.othK1 = fk0 + lastIdx(D.dec.oth);
  const hi = lastIdx(D.fxm.hhCash);
  F.hh12 = sum(D.fxm.hhCash.slice(Math.max(0, hi - 11), hi + 1)); F.hhK1 = fk0 + hi;
  let hr = 0; D.fxm.hhCash.forEach((v, i) => { if (v != null && v > (D.fxm.hhCash[hr] ?? -1e9)) hr = i; });
  F.hhRec = D.fxm.hhCash[hr]; F.hhRecK = fk0 + hr;
  // резерви: мінімум і рекорд
  const rt = D.res.tot, rk0 = mIdx(D.res.d0.slice(0, 7));
  let rmin = 0; rt.forEach((v, i) => { if (v != null && v < rt[rmin]) rmin = i; });
  F.resMin = rt[rmin]; F.resMinD = mStr(rk0 + rmin) + '-01';
  // роки курсу: найспокійніший і найнервовіший з повних
  const full = D.an.years.filter(y => !y.partial && y.n >= 200 && y.y >= 1997);
  const fixed = full.filter(y => y.flat / y.n > 0.5), floating = full.filter(y => y.flat / y.n <= 0.5);
  F.fixedN = fixed.length;
  F.calm = floating.reduce((m, y) => (y.sd < m.sd ? y : m), floating[0]);
  F.wild = full.reduce((m, y) => (y.sd > m.sd ? y : m), full[0]);
  // найглибше падіння резервів від піку
  let pk = 0, dd = 0, ddA = 0, ddB = 0;
  rtTmp(D).forEach((v, i, a) => { if (v == null) return; if (v > a[pk]) pk = i; const x = v / a[pk] - 1; if (x < dd) { dd = x; ddA = pk; ddB = i; } });
  const rk0x = mIdx(D.res.d0.slice(0, 7));
  F.dd = dd * 100; F.ddFrom = D.res.tot[ddA]; F.ddTo = D.res.tot[ddB]; F.ddA = mStr(rk0x + ddA) + '-01'; F.ddB = mStr(rk0x + ddB) + '-01';
  // роки, коли інфляція виходила за 20%
  const hot = new Set();
  yy.forEach((v, i) => { if (v != null && v > 20) hot.add(Math.floor((k0 + i) / 12)); });
  F.hot = [...hot];
  // грошова маса, готівка
  const m = D.money, mi = lastIdx(m.m3);
  F.m3 = m.m3[mi]; F.m3yy = (m.m3[mi] / m.m3[mi - 12] - 1) * 100; F.moneyD = mStr(mIdx(m.d0.slice(0, 7)) + mi) + '-01';
  const cs = m.m0.map((v, i) => (v != null && m.m3[i] ? (100 * v) / m.m3[i] : null));
  F.cash = cs[mi];
  let cmax = 0; cs.forEach((v, i) => { if (v != null && v > cs[cmax]) cmax = i; });
  F.cashMax = cs[cmax]; F.cashMaxD = mStr(mIdx(m.d0.slice(0, 7)) + cmax) + '-01';
  // банки
  const B = D.banks, bi = lastIdx(B.assets), bk0 = mIdx(B.d0.slice(0, 7));
  const depNC = i => (B.hhNC[i] || 0) + (B.coNC[i] || 0), depFC = i => (B.hhFC[i] || 0) + (B.coFC[i] || 0);
  F.bankD = mStr(bk0 + bi) + '-01'; F.bankD0 = B.d0;
  F.dep = depNC(bi) + depFC(bi); F.dollar = (100 * depFC(bi)) / F.dep; F.dollar0 = (100 * depFC(0)) / (depNC(0) + depFC(0));
  const nIdx = lastIdx(B.n);
  F.n1 = B.n[nIdx]; F.n0 = B.n[0]; F.nD1 = mStr(bk0 + nIdx) + '-01';
  const ri = lastIdx(B.roe); F.roe = B.roe[ri]; F.roeD = mStr(bk0 + ri) + '-01';
  let rmn = 0; B.roe.forEach((v, i) => { if (v != null && v < B.roe[rmn]) rmn = i; }); F.roeMin = B.roe[rmn]; F.roeMinD = mStr(bk0 + rmn) + '-01';
  F.iglb = B.iglb[bi]; F.corp = B.corp[bi]; F.retail = B.retail[bi];
  // інфляція за групами: найшвидше і найповільніше
  const gr = Object.keys(cpi.g).map(g => ({ g, v: cpi.at(cpi.g[g], k1) })).filter(x => x.v != null).sort((a, b) => b.v - a.v);
  F.gTop = gr[0]; F.gLow = gr[gr.length - 1];
  // курс за весь час
  const U = D.fx.USD;
  F.usd0 = U.v[0]; F.usd1 = U.v[U.v.length - 1]; F.usdTimes = F.usd1 / F.usd0;
  cache.set(D, F);
  return F;
}

const MON_UK = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'];
const MON_UK_L = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
const MON_UK_IN = ['січні', 'лютому', 'березні', 'квітні', 'травні', 'червні', 'липні', 'серпні', 'вересні', 'жовтні', 'листопаді', 'грудні'];
const MON_UK_G = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_EN_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const k = s => mIdx(s);

const uk = {
  locale: 'uk-UA', dec: ',', mln: 'млн', bln: 'млрд', thou: 'тис.', uah: 'грн', pp: 'в.п.', ppShort: 'в.п.',
  usdK: s => `${s} тис. $`, usd1: s => `${s} $`,
  mon: MON_UK, monLong: MON_UK_L, monIn: MON_UK_IN, monGen: MON_UK_G, dayFmt: (d, m, y) => `${d} ${MON_UK_G[m]} ${y}`,
  bnUsd: 'млрд $', bnUsdShort: 'млрд $', bnUah: 'млрд грн', bnUahShort: 'млрд грн', uahShort: 'грн',
  today: 'сьогодні', tomorrow: 'завтра', at: 'о', freshUpd: 'Дані оновлено', freshNext: 'наступне оновлення',
  loading: 'Завантажую дані НБУ…', loadErr: 'Не вдалося завантажити дані демо. Оновіть сторінку.', navLabel: 'Вікно перегляду: тягніть за середину або за краї',
  demoName: 'Статистика НБУ з щоденним оновленням',
  navCaption: 'Дослідження',
  nav: { pulse: 'Пульс', fx: 'Курс гривні', inflation: 'Інфляція і ставка', reserves: 'Резерви і ринок', money: 'Гроші і банки', method: 'Дані й методика' },
  kickers: {
    pulse: 'Відкриті дані НБУ • оновлюється щодня',
    fx: 'Щоденний офіційний курс з 1996 року',
    inflation: 'Споживчі ціни, облікова ставка, ціль НБУ',
    reserves: 'Резерви, інтервенції, готівкова валюта',
    money: 'Грошова маса, депозити, банки',
    method: 'API, оновлення, формули, файли',
  },
  titles: {
    pulse: 'Пульс гривні, цін і резервів',
    fx: 'Курс гривні за 30 років',
    inflation: 'Інфляція і облікова ставка',
    reserves: 'Резерви і валютний ринок',
    money: 'Гроші і банки',
    method: 'Дані й методика',
  },
  leads: {
    pulse: (f, D) => { const K = D.kpi; return `Офіційний курс на ${f.day(D.lastFx)}: ${f.rate4(K.usd.v)} грн за долар. Інфляція у ${f.monthIn(k(K.cpi.k))}: ${f.pct(K.cpi.yy, 1)} за рік, облікова ставка ${f.pct(K.key.v, 1)}, резерви ${f.num(K.res.v / 1e3, 1)} млрд $. Сторінка щодня оновлюється з відкритого API Національного банку.`; },
    fx: (f, D) => { const F = facts(D); return `Від ${f.rate4(F.usd0)} грн за долар у ${yearOf(D.meta.first.fx)} році до ${f.rate4(F.usd1)} на ${f.day(D.lastFx)}. Алгоритм знайшов у щоденних даних ${D.an.regimes.length} ${plUk(D.an.regimes.length, ['період', 'періоди', 'періодів'])} майже незмінного курсу і ${D.an.crises.length} ${plUk(D.an.crises.length, ['кризу', 'кризи', 'криз'])} девальвації.`; },
    inflation: (f, D) => { const K = D.kpi; return `Інфляція у ${f.monthIn(k(K.cpi.k))}: ${f.pct(K.cpi.yy, 1)} за рік при обліковій ставці ${f.pct(K.key.v, 1)}. Спіраль інфляції з ${yearOf(D.cpi.k0)} року, групи товарів, області й те, як курс переходить у ціни.`; },
    reserves: (f, D) => { const F = facts(D); return `Резерви на ${f.dayIso(D.kpi.res.d)}: ${f.num(D.kpi.res.v / 1e3, 1)} млрд $. У ${f.monthIn(F.decK)} операції НБУ на ринку дали ${f.sbn(F.decNbu)}, а інші потоки ${f.sbn(F.decOth)}.`; },
    money: (f, D) => { const F = facts(D); return `Грошова маса M3 на ${f.dayIso(F.moneyD)}: ${f.num(F.m3, 0)} млрд грн, ${f.spct(F.m3yy, 1)} за рік. ${f.pct(F.dollar, 1)} депозитів у валюті, ${F.n1} ${plUk(F.n1, ['банк', 'банки', 'банків'])} у системі.`; },
    method: () => 'Сім наборів відкритого API НБУ, щоденне оновлення через GitHub Actions, правила й формули аналізу, CSV і код Python.',
  },
  groups: { '01': 'Продукти й безалкогольні напої', '02': 'Алкоголь і тютюн', '03': 'Одяг і взуття', '04': 'Житло, вода, енергія', '05': 'Меблі й побутова техніка',
    '06': 'Охорона здоров’я', '07': 'Транспорт', '08': 'Зв’язок', '09': 'Відпочинок і культура', 10: 'Освіта', 11: 'Ресторани й готелі', 12: 'Різні товари й послуги' },
  p: {
    tickHead: d => `Офіційні курси на ${d}`, tickLabel: d => `Офіційні курси НБУ на ${d}`,
    kUsd: 'Долар США', kEur: 'Євро', kKey: 'Облікова ставка', kCpi: m => `Інфляція у ${m}`, kRes: d => `Резерви на ${d}`,
    kNbu: m => `Інтервенції НБУ у ${m}`, kReal: m => `Реальна ставка, ${m}`, kDollar: d => `Валютні депозити на ${d}`,
    kUsdSub: (f, x) => `${f.spct(x.d30, 1)} за 30 днів · ${f.spct(x.d365, 1)} за рік`,
    kEurSub: (f, x) => `${f.spct(x.d30, 1)} за 30 днів · ${f.spct(x.d365, 1)} за рік`,
    kKeySub: (f, x) => `діє з ${f.dayIso(x.since)} · змін за рік: ${x.n12}`,
    kCpiSub: (f, c) => `за місяць ${f.spct(c.mm, 1)} · базова ${f.pct(c.core, 1)} · ціль 5% ± 1 в.п.`,
    kResSub: (f, r) => `за рік ${f.signed(r.y1 / 1e3, 1)} млрд $ · рекорд ${f.num(r.max / 1e3, 1)} млрд на ${f.dayIso(r.maxD)}`,
    kNbuSub: (f, n) => `${n.net < 0 ? 'чистий продаж' : 'чиста купівля'} валюти · за 12 місяців ${n.y12 < 0 ? 'продано' : 'куплено'} ${f.num(Math.abs(n.y12) / 1e3, 1)} млрд $`,
    sold: 'продаж', bought: 'купівля',
    kRealSub: (f, r, s) => `облікова мінус інфляція · ${r.v >= 0 ? `додатна ${s} ${plUk(s, ['місяць', 'місяці', 'місяців'])} поспіль` : 'від’ємна'}`,
    kDollarSub: (f, pts) => `частка депозитів у валюті · рік тому ${f.pct(pts[Math.max(0, pts.length - 13)][1], 1)}`,
    gaugeLabel: 'Річна інфляція відносно цілі НБУ',
    panTitle: 'Макропанорама', panSub: 'Чотири ряди на одній шкалі часу. Наведіть курсор, щоб побачити значення в один день; червоні смуги: кризи девальвації, знайдені в даних.',
    period: 'Період', presets: { '5y': '5 років', '10y': '10 років', 2007: 'з 2007', all: 'усе' },
    panUsd: 'Долар, грн', panCpi: 'Інфляція, % за рік', panKey: 'Облікова ставка, %', panRes: 'Резерви, млрд $', target: 'ціль 5% ± 1 в.п.',
    crisis: (a, b) => (a === b ? a : `${a}-${b}`),
    panNote: (f, D) => { const cr = D.an.crises, deep = cr.reduce((m, c) => (c.dep > m.dep ? c : m), cr[0]); return `Криза девальвації: місяці, коли середній курс долара за рік зріс більш ніж на 30%. Таких епізодів ${cr.length}; найглибший: ${f.spct(deep.dep, 0)} за рік у ${f.monthIn(k(deep.peak))}. Вікно внизу змінює період для всіх чотирьох графіків.`; },
    insTitle: 'Що нового в даних', insSub: (f, D) => `Висновки рахує браузер з даних на ${f.day(D.lastFx)}; після кожного оновлення вони переписуються самі.`,
    insights: (f, D) => {
      const F = facts(D), K = D.kpi, out = [];
      out.push({ icon: 'uah', c: C.usd, go: 'fx', title: 'Курс за 30 днів', text: `Долар ${K.usd.d30 >= 0 ? 'подорожчав' : 'подешевшав'} на ${f.pct(Math.abs(K.usd.d30), 1)}, до ${f.rate4(K.usd.v)} грн; євро ${K.eur.d30 >= 0 ? 'подорожчало' : 'подешевшало'} на ${f.pct(Math.abs(K.eur.d30), 1)}. Курс долара вищий, ніж у ${f.num(K.usd.rank, 1)}% днів з 1996 року.` });
      const acc = K.cpi.yy > F.yyPrev;
      out.push({ icon: 'trend', c: C.cpi, go: 'inflation', title: 'Інфляція', text: `У ${f.monthIn(k(K.cpi.k))} ціни зросли на ${f.pct(K.cpi.yy, 1)} за рік: ${acc ? 'прискорення' : K.cpi.yy < F.yyPrev ? 'сповільнення' : 'без змін'} з ${f.pct(F.yyPrev, 1)} місяцем раніше. ${F.above > 0 ? `Вище цілі 5% ± 1 в.п. ${F.above} ${plUk(F.above, ['місяць', 'місяці', 'місяців'])} поспіль.` : F.inBand > 0 ? `У межах цілі ${F.inBand} ${plUk(F.inBand, ['місяць', 'місяці', 'місяців'])} поспіль.` : 'Нижче цілі.'}` });
      const up = K.key.prev != null && K.key.v > K.key.prev;
      out.push({ icon: 'percent', c: C.key, go: 'inflation', title: 'Облікова ставка', text: `${f.dayIso(K.key.since)} НБУ ${up ? 'підвищив' : 'знизив'} облікову ставку до ${f.pct(K.key.v, 1)} (${f.pp(K.key.v - K.key.prev, 1)}), змін за останні 12 місяців: ${K.key.n12}. Реальна ставка ${f.pp(K.real.v, 1)} при інфляції ${f.pct(K.cpi.yy, 1)}.` });
      out.push({ icon: 'shield', c: C.res, go: 'reserves', title: 'Резерви', text: `За ${MON_UK_L[F.decK % 12]} резерви ${F.decD >= 0 ? 'зросли' : 'зменшилися'} на ${f.num(Math.abs(F.decD) / 1e3, 1)} млрд $, до ${f.num(K.res.v / 1e3, 1)} млрд. Операції НБУ на ринку: ${f.sbn(F.decNbu)}, інші потоки: ${f.sbn(F.decOth)}.` });
      const rec = K.nbu.recK === K.nbu.k;
      out.push({ icon: 'coins', c: C.neg, go: 'reserves', title: 'Валютний ринок', text: `У ${f.monthIn(k(K.nbu.k))} НБУ ${K.nbu.net < 0 ? 'продав' : 'купив'} на міжбанку ${f.num(Math.abs(K.nbu.net) / 1e3, 1)} млрд $ чистими${rec ? `: це найбільший місячний продаж з ${f.monthGen(k(D.fxm.k0))}` : ''}. Населення за 12 місяців чисто купило ${f.num(F.hh12 / 1e3, 1)} млрд $ готівкою.` });
      out.push({ icon: 'bank', c: C.fc, go: 'money', title: 'Банки', text: `Частка валютних депозитів ${f.pct(F.dollar, 1)} (${f.pct(F.dollar0, 1)} на ${f.dayIso(F.bankD0)}). У портфелях банків ${f.num(F.iglb, 0)} млрд грн ОВДП і ${f.num(F.corp, 0)} млрд грн кредитів бізнесу.` });
      return out;
    },
  },
  f: {
    cur: 'Валюта', period: 'Період', presets: { '1y': 'рік', '5y': '5 років', '10y': '10 років', all: 'усе' }, log: 'Логарифмічна шкала',
    mainTitle: c => `Офіційний курс: гривень за ${c === 'USD' ? 'долар США' : c === 'EUR' ? 'євро' : '1 ' + c}`,
    mainSub: c => (c === 'USD' ? 'Щодня з вересня 1996 року. Світлі смуги: періоди майже незмінного курсу з рівнем курсу; ромби: найбільші денні стрибки.' : 'Щодня; вихідні й пропуски мають курс попереднього дня.'),
    rateOf: c => `${c}, грн`, lgRegime: 'майже незмінний курс', lgJump: 'найбільший стрибок',
    mainNote: (f, D, c) => { const fx = D.fx[c]; const a = fx.v[0], b = fx.v[fx.v.length - 1]; return `З ${f.day(fx.s)} курс ${c} зріс з ${f.rate4(a)} до ${f.rate4(b)} грн, у ${f.num(b / a, 1)} раза. На логарифмічній шкалі однакова відсоткова зміна має однакову висоту, тож кризи ${D.an.crises.map(x => yearOf(x.a)).join(', ')} років видно поруч.`; },
    regTitle: 'Періоди майже незмінного курсу', regSub: 'Алгоритм шукає відрізки, де курс долара коливався не більш ніж на 0,4%, зливає сусідні з близьким рівнем і лишає періоди від 120 днів.',
    regCols: ['Від', 'До', 'Днів', 'Курс, грн'],
    jumpTitle: 'Найбільші денні зміни', jumpSub: 'Зміна офіційного курсу долара між сусідніми робочими днями з 1997 року.',
    jumpCols: ['Дата', 'Було', 'Стало', 'Зміна'],
    idxTitle: 'Гривня проти шести валют', idxSub: d => `Курс кожної валюти, коли ${d} = 100. Вище 100: гривня подешевшала до цієї валюти. Кнопки вмикають інші валюти, вікно внизу змінює базову дату.`,
    idxNote: (f, idx) => { const v = idx.filter(s => !s.hidden && Number.isFinite(s.end)).sort((a, b) => b.end - a.end); if (v.length < 2) return 'Увімкніть щонайменше дві валюти, щоб порівняти їх.'; return `На кінець вікна гривня найбільше подешевшала до ${v[0].id} (${f.num(v[0].end, 1)}), найменше до ${v[v.length - 1].id} (${f.num(v[v.length - 1].end, 1)}). Курси крос-валют НБУ рахує через долар, тож різниця показує рух самих валют на світовому ринку.`; },
    calTitle: y => `Календар змін курсу долара: ${y}`, calSub: 'Кожна клітинка: зміна офіційного курсу за робочий день. Рожеве: гривня подешевшала, синє: подорожчала.',
    year: 'Рік', stronger: 'гривня дорожчає', weaker: 'гривня дешевшає', calRate: 'Курс', calChg: 'Зміна за день', dow: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
    calLabel: y => `Календар змін курсу долара за ${y} рік`,
    calNote: (f, s, yr) => `${s.y}: курс ${s.chg >= 0 ? 'зріс' : 'знизився'} на ${f.pct(Math.abs(s.chg), 1)}, з ${f.rate4(s.r0)} до ${f.rate4(s.r1)} грн. Днів зростання ${s.nUp}, зниження ${s.nDn}. Найбільше зростання ${f.spct(s.up.v, 2)} (${f.day(s.up.d)}), найбільше зниження ${f.spct(s.dn.v, 2)} (${f.day(s.dn.d)}).`,
    ridgeTitle: 'Розподіл денних змін за роками', ridgeSub: 'Кожен «хребет»: форма розподілу щоденних змін курсу долара за рік. Вузький пік означає спокійний рік, широкий нервовий. Клік вибирає рік для календаря.',
    ridgeLabel: 'Розподіли денних змін курсу долара за роками',
    ridgeNote: (f, D) => { const F = facts(D); return `Найнервовіший рік за стандартним відхиленням денних змін: ${F.wild.y} (σ ${f.num(F.wild.sd, 2)}%); найспокійніший з років плаваючого курсу: ${F.calm.y} (σ ${f.num(F.calm.sd, 2)}%). У ${F.fixedN} ${plUk(F.fixedN, ['році', 'роках', 'роках'])} курс більш ніж половину робочих днів не змінювався, тож їхні хребти стискаються в пік біля нуля. Зміни понад 2% за день стоять на краю шкали.`; },
  },
  i: {
    mainTitle: 'Інфляція, облікова ставка і реальна ставка', mainSub: 'Річна інфляція (індекс споживчих цін), облікова ставка НБУ і середньострокова ціль 5% ± 1 в.п. Заливка між ними показує реальну ставку.',
    period: 'Період', presets: { '5y': '5 років', '10y': '10 років', all: 'усе' },
    sKey: 'Облікова ставка', sCpi: 'Інфляція за рік', sCore: 'Базова інфляція', sReal: 'Реальна ставка',
    lgPos: 'ставка вища за інфляцію', lgNeg: 'ставка нижча', lgTarget: 'ціль НБУ', target: 'ціль 5% ± 1 в.п.',
    mainNote: (f, D) => { const K = D.kpi; return `Пік інфляції ${f.pct(K.cpi.max, 1)} у ${f.monthIn(k(K.cpi.maxK))}, мінімум ${f.pct(K.cpi.min, 1)} у ${f.monthIn(k(K.cpi.minK))}. Реальна ставка була від’ємною ${K.real.negMonths} ${plUk(K.real.negMonths, ['місяць', 'місяці', 'місяців'])} з ${K.real.n}; у ${f.monthIn(k(K.real.k))} вона становить ${f.pp(K.real.v, 1)}, а ціль показано з 2020 року, коли діє середньострокова ціль 5%.`; },
    spTitle: 'Спіраль інфляції', spSub: (f, D) => `Кожен виток: рік з ${yearOf(D.cpi.k0)} до ${Math.floor(D.cpi.k1n / 12)}. Відстань від центру: річна інфляція; виділене коло: ціль 5%.`,
    play: 'Відтворити', pause: 'Пауза', spiralLabel: 'Спіраль річної інфляції за місяцями',
    spNote: (f, D) => { const F = facts(D); return `Витки виходять за коло 20% у ${F.hot.length} ${plUk(F.hot.length, ['році', 'роках', 'роках'])}: ${F.hot.join(', ')}. Колір від темного до світлого: від старших років до новіших; рубінова точка: останній місяць.`; },
    dbTitle: (m1, m0) => `Групи товарів: ${m1} проти ${m0}`, dbSub: 'Річна інфляція за групами споживчого кошика, рік тому і зараз.',
    dbNote: (f, db) => { const g = db.filter(r => r.id !== 'Total'); return `Найшвидше дорожчає «${g[0].label}» (${f.pct(g[0].b, 1)}), найповільніше «${g[g.length - 1].label}» (${f.pct(g[g.length - 1].b, 1)}).`; },
    dbLabel: 'Річна інфляція за групами товарів', total: 'Усі товари й послуги',
    heatTitle: 'Теплова карта інфляції за групами', heatSub: (a, b) => `Річна зміна цін за групами, ${a} … ${b}. Наведіть на клітинку, щоб побачити значення.`,
    heatLabel: 'Теплова карта річної інфляції за групами й місяцями', cheaper: 'ціни нижчі, ніж рік тому', dearer: 'ціни вищі',
    mapTitle: m => `Інфляція за областями: ${m}`, mapSub: () => 'Річна зміна цін у кожній області, порахована з дванадцяти місячних змін (для областей НБУ публікує місячні зміни). Повзунок гортає місяці.',
    mapVal: 'Інфляція за рік', noData: 'немає даних', mapSlider: 'Місяць карти', mapLabel: 'Карта інфляції за областями України', region: id => REG[id]?.uk || id,
    mapNote: (f, D, spread) => `Розкид між областями: ${f.num(spread, 1)} в.п. Похибка способу на даних усієї країни: у середньому ${f.num(D.an.chainErr.mae, 2)} в.п., найбільша ${f.num(D.an.chainErr.max, 1)} в.п. АР Крим і Севастополь показано у складі України; дані для них не публікуються з 2014 року.`,
    ptTitle: 'Як курс переходить у ціни', ptSub: (f, P) => `Річна інфляція і зміна курсу долара за рік ${P.best} ${plUk(P.best, ['місяць', 'місяці', 'місяців'])} тому, ${f.month(k(P.k0))} … ${f.month(k(P.k1))}.`,
    ptX: L => `Зміна курсу долара за рік, ${L} міс. тому`, ptY: 'Інфляція за рік', ptFit: 'лінія регресії',
    eras: ['до 2015', '2015-2021', 'з 2022'],
    lagTitle: 'Кореляція за лагом', lagAxis: 'лаг, місяців', lagLabel: 'Кореляція інфляції зі зміною курсу за лагами',
    eraCols: ['Період', 'Лаг, міс.', 'Коефіцієнт', 'R²'], eraName: (key, f, p) => `${{ all: 'Увесь період', old: 'До 2016', new: 'З 2016' }[key]}, ${p.n} міс.`,
    ptNote: (f, P) => `Найтісніший зв’язок з лагом ${P.best} міс.: r = ${f.num(P.r[P.best], 2)}. Кожен відсотковий пункт річної девальвації збігається в середньому з ${f.num(P.b, 2)} в.п. інфляції, а модель пояснює ${f.num(P.r2 * 100, 0)}% коливань. Це кореляція, а не доказ причинності: на ціни впливають і врожай, і тарифи, і війна.`,
  },
  r: {
    resTitle: 'Міжнародні резерви і їхній склад', resSub: (f, D) => `Залишок на перше число кожного місяця з ${f.dayIso(D.res.d0)}, млрд доларів.`,
    period: 'Період', presets: { '5y': '5 років', '10y': '10 років', all: 'усе' },
    cFx: 'Валюта', cGold: 'Золото', cSdr: 'СПЗ', cImf: 'Позиція в МВФ', cOth: 'Інше', total: 'Разом',
    resNote: (f, D) => { const F = facts(D), K = D.kpi; return `Рекорд: ${f.num(K.res.max / 1e3, 1)} млрд $ на ${f.dayIso(K.res.maxD)}. Найглибше падіння: з ${f.num(F.ddFrom / 1e3, 1)} млрд $ на ${f.dayIso(F.ddA)} до ${f.num(F.ddTo / 1e3, 1)} млрд на ${f.dayIso(F.ddB)} (${f.spct(F.dd, 0)}). Валюта становить ${f.pct((100 * D.res.fx[D.res.fx.length - 1]) / D.res.tot[D.res.tot.length - 1], 0)} резервів.`; },
    decTitle: 'З чого складається зміна резервів', decSub: 'Щомісячна зміна резервів = чисті операції НБУ на валютному ринку + інші потоки: надходження від партнерів, погашення боргу, переоцінка. Млрд доларів.',
    dNbu: 'Операції НБУ на ринку', dOth: 'Інші потоки', dTot: 'Зміна резервів',
    sums: (f, D) => { const F = facts(D), K = D.kpi; return [
      { c: C.pos, label: `Операції НБУ, ${f.monthS(F.warK0)} … ${f.monthS(F.netK1)}`, value: f.sbn(F.warNet), text: `чисто за ${F.warMonths} ${plUk(F.warMonths, ['місяць', 'місяці', 'місяців'])}` },
      { c: BRAND.amber, label: `Інші потоки, ${f.monthS(F.warK0)} … ${f.monthS(F.othK1)}`, value: f.sbn(F.warOth), text: 'надходження мінус виплати й переоцінка' },
      { c: C.neg, label: 'Найбільший продаж за місяць', value: f.bn(Math.abs(K.nbu.rec)), text: f.month(k(K.nbu.recK)) },
    ]; },
    decNote: () => 'Інші потоки рахуємо як різницю між зміною резервів і чистими операціями НБУ, тож у них потрапляє й переоцінка золота та валют. Це наближення, а не офіційний розклад платіжного балансу.',
    hhTitle: 'Населення купує готівкову валюту', hhSub: 'Чиста купівля готівкової валюти населенням у банках, млрд доларів на місяць; додатне значення: купують більше, ніж продають.',
    hhCash: 'Чиста купівля готівки',
    hhNote: (f, D) => { const F = facts(D); return `За 12 місяців до ${f.monthGen(F.hhK1)} включно населення чисто купило ${f.num(F.hh12 / 1e3, 1)} млрд $ готівкою. Рекордний місяць: ${f.month(F.hhRecK)}, ${f.num(F.hhRec / 1e3, 2)} млрд $.`; },
  },
  m2: {
    period: 'Період', presets: { '5y': '5 років', '10y': '10 років', all: 'усе' },
    mTitle: 'Зростання грошової маси', mSub: (f, D) => { const F = facts(D); return `Річна зміна грошових агрегатів; M3 на ${f.dayIso(F.moneyD)}: ${f.num(F.m3, 0)} млрд грн.`; },
    m0: 'M0: готівка поза банками', m1: 'M1: готівка і кошти до запитання в гривні', m3: 'M3: уся грошова маса',
    cashTitle: 'Частка готівки в грошовій масі (M0 / M3)', cash: 'Частка готівки',
    mNote: (f, D) => { const F = facts(D); return `Частка готівки ${f.pct(F.cash, 1)} на ${f.dayIso(F.moneyD)}; найвища ${f.pct(F.cashMax, 1)} була на ${f.dayIso(F.cashMaxD)}. M2 майже збігається з M3, тому його не показано.`; },
    depTitle: 'Депозити в гривні та валюті', depSub: (f, D) => { const F = facts(D); return `Кошти населення й бізнесу в банках на ${f.dayIso(F.bankD)}: ${f.num(F.dep, 0)} млрд грн.`; },
    depNC: 'У гривні', depFC: 'У валюті (за курсом у гривні)', dollarTitle: 'Частка валютних депозитів', dollar: 'Частка валюти',
    depNote: (f, D) => { const F = facts(D); return `Частка валютних депозитів ${f.pct(F.dollar, 1)} проти ${f.pct(F.dollar0, 1)} на ${f.dayIso(F.bankD0)}. Валютні депозити рахуються в гривні за курсом, тож девальвація сама збільшує їхню частку.`; },
    aTitle: 'Кому позичають банки', aSub: () => 'Кредити бізнесу, кредити населенню й ОВДП у портфелях банків, млрд грн.',
    corp: 'Кредити бізнесу', iglb: 'ОВДП', retail: 'Кредити населенню', iglbSpan: 'ОВДП більше за кредити бізнесу',
    aNote: (f, D) => { const s = D.kpi.iglb.segs; return s.length ? `Банки тримали більше ОВДП, ніж кредитів бізнесу, ${D.kpi.iglb.months} ${plUk(D.kpi.iglb.months, ['місяць', 'місяці', 'місяців'])}: ${s.map(([a, b]) => `${f.dayIso(a)} … ${f.dayIso(b)}`).join('; ')}. ${D.kpi.iglb.now ? 'Так і зараз.' : 'Зараз кредитів бізнесу знову більше.'}` : 'Кредитів бізнесу в портфелях банків весь час більше, ніж ОВДП.'; },
    nTitle: 'Кількість банків', nSub: (f, D) => { const F = facts(D); return `${F.n0} на ${f.dayIso(F.bankD0)}, ${F.n1} на ${f.dayIso(F.nD1)}.`; }, nBanks: 'Усі банки', nForeign: 'З іноземним капіталом',
    roeTitle: 'Рентабельність капіталу банків', roeSub: (f, D) => { const F = facts(D); return `ROE за даними НБУ: ${f.pct(F.roe, 1)} на ${f.dayIso(F.roeD)}; мінімум ${f.pct(F.roeMin, 1)} на ${f.dayIso(F.roeMinD)}.`; }, roe: 'ROE',
  },
  mt: {
    srcTitle: 'Джерела: відкритий API НБУ', srcSub: (f, D) => `Усі ряди беруться з bank.gov.ua без ключа доступу. Останній збір: ${f.day(Math.round(Date.parse(D.meta.fetched || D.meta.updated) / 864e5))}.`,
    cols: ['Набір', 'Запит API', 'Частота', 'Охоплення в демо'],
    src: (f, D) => { const a = D.meta.first, b = D.meta.last; return [
      ['Офіційний курс гривні (6 валют)', 'NBU_Exchange/exchange_site', 'щодня', `${f.dayIso(a.fx)} … ${f.dayIso(b.fx)}`],
      ['Облікова ставка, ставки овернайт', 'statdirectory/key', 'щодня', `${f.dayIso(a.key)} … ${f.dayIso(b.key)}`],
      ['Індекс споживчих цін: країна, 12 груп, області', 'statdirectory/inflation', 'щомісяця', `${f.month(k(a.cpi))} … ${f.month(k(b.cpi))}`],
      ['Міжнародні резерви і їхній склад', 'statdirectory/res', 'щомісяця', `${f.dayIso(a.res)} … ${f.dayIso(b.res)}`],
      ['Валютний ринок: інтервенції, населення', 'statdirectory/kursf', 'щомісяця', `${f.month(k(a.fxm))} … ${f.month(k(b.fxm))}`],
      ['Грошові агрегати M0…M3', 'statdirectory/monetary', 'щомісяця', `${f.dayIso(a.money)} … ${f.dayIso(b.money)}`],
      ['Основні показники банків', 'statdirectory/basindbank', 'щомісяця', `${f.dayIso(a.banks)} … ${f.dayIso(b.banks)}`],
    ]; },
    stepsTitle: 'Як зроблено',
    steps: () => [
      ['Збір.', 'Скрипт на Python запитує API НБУ: курси п’ятирічними відрізками, ставки роками, місячні набори по місяцю. Сирі вибірки лежать у CSV поруч зі скриптом.'],
      ['Дати.', 'Для ІСЦ і валютного ринку НБУ ставить дату першого дня наступного місяця, тож її зсунуто на звітний місяць; резерви, гроші й банки показано на дату залишку.'],
      ['Курси.', 'Пропуски в ранніх роках і вихідні мають курс попереднього дня; денні зміни рахуються лише між робочими днями.'],
      ['Аналіз.', 'Режими курсу, кризи, річні зміни, реальна ставка, переніс курсу в ціни й розклад резервів рахує один скрипт; тексти демо беруть числа з його результатів.'],
      ['Публікація.', 'Результат лягає в data.json і CSV; сторінка завантажує їх під час відкриття, тому оновлення даних не потребує перебудови демо.'],
    ],
    updTitle: 'Постійне оновлення',
    upd: (f, D) => [
      'Щодня о 14:47 UTC (16:47 за Києвом узимку, 17:47 влітку) GitHub Actions запускає збір: курси й ставки за останні 60 днів, місячні набори за останні чотири місяці.',
      'Нові значення зливаються з архівом за ключем дати; якщо НБУ уточнив минулі значення, архів їх оновлює.',
      'Після злиття скрипт перераховує весь аналіз і кладе data.json і CSV на сайт окремим комітом; Cloudflare Pages публікує їх за кілька хвилин.',
      `Сторінка бере data.json з датою в адресі, тож браузер не показує вчорашні дані. Поточна версія: ${f.day(Math.round(Date.parse(D.meta.updated) / 864e5))}.`,
    ],
    fTitle: 'Правила й формули',
    formulas: (f, D) => [
      ['Річна зміна', 'Δ = xₜ / xₜ₋₁₂ − 1', 'Для грошових агрегатів і середнього місячного курсу долара.'],
      ['Інфляція в областях', 'π = ∏ (1 + mₜ₋ⱼ) − 1, j = 0…11', `Ланцюг дванадцяти місячних змін; на даних країни похибка в середньому ${f.num(D.an.chainErr.mae, 2)} в.п.`],
      ['Реальна ставка', 'r = i − π', 'Облікова ставка на кінець місяця мінус річна інфляція того ж місяця (ex post).'],
      ['Майже незмінний курс', 'max / min − 1 ≤ 0,4%', 'Відрізки від 90 днів; сусідні з рівнем у межах 1,5% і проміжком до 45 днів злито; лишаються періоди від 120 днів.'],
      ['Криза девальвації', 'd = курс / курсₜ₋₁₂ − 1 > 30%', 'За середнім місячним курсом; епізоди з проміжком до чотирьох місяців злито.'],
      ['Переніс курсу в ціни', 'πₜ = a + b · dₜ₋ₗ', 'Лаг L з найбільшою кореляцією серед 0…18 місяців; a, b і R² методом найменших квадратів.'],
      ['Розклад зміни резервів', 'ΔR = N + O', 'N: купівля мінус продаж валюти НБУ на ринку; O: інші потоки, залишок.'],
      ['Доларизація депозитів', 'FX / (UAH + FX)', 'Кошти населення й бізнесу; валютні депозити в гривневому еквіваленті.'],
    ],
    cavTitle: 'Застереження',
    caveats: (f, D) => [
      'Демо не є офіційною публікацією Національного банку: це незалежний аналіз його відкритих даних. Офіційні значення завжди на bank.gov.ua.',
      'Офіційний курс НБУ відрізняється від курсу в обмінниках і на міжбанку; у 2022 і 2023 роках він тривалий час був фіксованим.',
      'Дані Держстату, які публікує НБУ, не охоплюють тимчасово окуповані території; для АР Крим і Севастополя регіональних даних немає з 2014 року.',
      `Інфляцію в областях пораховано з округлених місячних змін, тому вона може відрізнятися від офіційної річної на десяті частки пункту (найбільша розбіжність на даних країни ${f.num(D.an.chainErr.max, 1)} в.п.).`,
      'Кореляція курсу й цін не доводить причинності; коефіцієнт перенесення залежить від періоду і режиму курсу.',
      'Валютні депозити й кредити НБУ наводить у гривневому еквіваленті, тому їхні частки змінюються й від курсу.',
      'Банківські показники доступні з 2016 року, дані валютного ринку з 2017 року; ранні роки курсу мають поодинокі пропуски, заповнені попереднім значенням.',
    ],
    filesTitle: 'Файли', filesSub: 'CSV, які щодня перераховуються разом з демо',
    fFx: 'Курси щодня', fKey: 'Облікова ставка', fCpi: 'ІСЦ щомісяця', fReg: 'ІСЦ за областями', fRes: 'Резерви', fFxm: 'Валютний ринок', fMoney: 'Грошові агрегати', fBanks: 'Банки', fYears: 'Курс за роками', fPass: 'Переніс курсу',
    filesNote: 'Сирі вибірки з API і скрипти збору та аналізу лежать у репозиторії сайту (nbu-demo/analysis).',
    codeTitle: 'Код: курс і ціни з API НБУ та переніс курсу в ціни (Python)',
    codeNote: 'Код повторює головні кроки: середній місячний курс, річна інфляція зі зсувом дати і регресія з лагом. Документація:', apiDocs: 'API відкритих даних НБУ', repo: 'скрипти демо на GitHub',
  },
  demo: 'Демо', nextPage: 'Далі', copyCode: 'Копіювати', copiedCode: 'Скопійовано',
  files: 'Файли', cta: 'Обговорити задачу', ctaLong: 'Такий дашборд для вас',
  ctaSide: 'Живі дашборди на відкритих даних', ctaSideText: 'Налаштую щоденне оновлення з API державних і міжнародних джерел, аналіз і дашборд, які не треба оновлювати вручну.', ctaSideButton: 'Обговорити',
  ctaTitle: 'Дашборди, що оновлюються самі',
  ctaText: 'Макропоказники для фінансового відділу, моніторинг курсу й цін для закупівель, аналітика для донорських програм: зберу дані з API, налаштую щоденне оновлення й перевірки, побудую дашборд.',
  foot: 'Аналітика даних для бізнесу, держсектору і громад',
  dataNote: (f, D) => `Дані: відкритий API Національного банку України (bank.gov.ua), оновлюються щодня. Курс на ${f.day(D.lastFx)}, інфляція за ${f.month(D.cpi.k1n)}, резерви на ${f.dayIso(D.meta.last.res)}. Незалежний аналіз, не офіційна публікація НБУ.`,
  dataNote0: 'Дані: відкритий API Національного банку України (bank.gov.ua), оновлюються щодня. Незалежний аналіз, не офіційна публікація НБУ.',
  close: 'Закрити', menu: 'Меню', language: 'Мова', copied: 'Посилання скопійовано', link: 'Посилання',
  leadMsg: page => `Демо: статистика НБУ з щоденним оновленням. Переглядав(ла): ${page}.`,
  lead: {
    title: 'Обговорити дашборд на відкритих даних', subject: 'Заявка з демо статистики НБУ',
    text: 'Опишіть задачу: які показники потрібні, звідки дані і хто користуватиметься дашбордом. Відповім і запропоную, з чого почати.',
    name: 'Ім’я', email: 'Email', org: 'Організація', orgHint: '(необов’язково)', message: 'Задача', messagePh: 'Наприклад: щоденний дашборд курсів і цін для фінвідділу, моніторинг інфляції за регіонами, звіт, що оновлюється сам',
    send: 'Надіслати', sending: 'Надсилаю…', ok: 'Дякую! Заявку отримано, відповім найближчим часом.', fail: 'Не вдалося надіслати. Спробуйте ще раз або напишіть на пошту з сайту.',
    note: 'Дані з форми потрапляють лише до Belyakov Consult і не передаються третім особам.',
  },
};

const en = {
  locale: 'en-GB', dec: '.', mln: 'm', bln: 'bn', thou: 'k', uah: 'UAH', pp: 'pp', ppShort: 'pp',
  usdK: s => `$${s}k`, usd1: s => `$${s}`,
  mon: MON_EN, monLong: MON_EN_L, monIn: MON_EN_L, monGen: MON_EN_L, dayFmt: (d, m, y) => `${d} ${MON_EN[m]} ${y}`,
  bnUsd: 'bn USD', bnUsdShort: 'bn USD', bnUah: 'bn UAH', bnUahShort: 'bn UAH', uahShort: 'UAH',
  today: 'today', tomorrow: 'tomorrow', at: 'at', freshUpd: 'Data updated', freshNext: 'next update',
  loading: 'Loading NBU data…', loadErr: 'Could not load the demo data. Please reload the page.', navLabel: 'View window: drag the middle or the edges',
  demoName: 'NBU statistics, updated daily',
  navCaption: 'Study',
  nav: { pulse: 'Pulse', fx: 'Hryvnia rate', inflation: 'Inflation and rates', reserves: 'Reserves and FX market', money: 'Money and banks', method: 'Data and methods' },
  kickers: {
    pulse: 'National Bank of Ukraine open data • updated daily',
    fx: 'Daily official exchange rate since 1996',
    inflation: 'Consumer prices, the policy rate, the NBU target',
    reserves: 'Reserves, interventions, cash currency',
    money: 'Money supply, deposits, banks',
    method: 'API, updates, formulas, files',
  },
  titles: {
    pulse: 'The pulse of the hryvnia, prices and reserves',
    fx: 'Thirty years of the hryvnia',
    inflation: 'Inflation and the policy rate',
    reserves: 'Reserves and the FX market',
    money: 'Money and banks',
    method: 'Data and methods',
  },
  leads: {
    pulse: (f, D) => { const K = D.kpi; return `Official rate for ${f.day(D.lastFx)}: UAH ${f.rate4(K.usd.v)} per US dollar. Inflation in ${f.monthIn(k(K.cpi.k))}: ${f.pct(K.cpi.yy, 1)} year on year, policy rate ${f.pct(K.key.v, 1)}, reserves ${f.num(K.res.v / 1e3, 1)} bn USD. The page refreshes daily from the National Bank of Ukraine open data API.`; },
    fx: (f, D) => { const F = facts(D); return `From UAH ${f.rate4(F.usd0)} per dollar in ${yearOf(D.meta.first.fx)} to ${f.rate4(F.usd1)} on ${f.day(D.lastFx)}. An algorithm found ${D.an.regimes.length} ${plEn(D.an.regimes.length, 'period', 'periods')} of an almost unchanged rate and ${D.an.crises.length} devaluation ${plEn(D.an.crises.length, 'crisis', 'crises')} in the daily data.`; },
    inflation: (f, D) => { const K = D.kpi; return `Inflation in ${f.monthIn(k(K.cpi.k))}: ${f.pct(K.cpi.yy, 1)} year on year with the policy rate at ${f.pct(K.key.v, 1)}. An inflation spiral since ${yearOf(D.cpi.k0)}, product groups, regions and how the exchange rate passes into prices.`; },
    reserves: (f, D) => { const F = facts(D); return `Reserves on ${f.dayIso(D.kpi.res.d)}: ${f.num(D.kpi.res.v / 1e3, 1)} bn USD. In ${f.monthIn(F.decK)} NBU market operations gave ${f.sbn(F.decNbu)} and other flows ${f.sbn(F.decOth)}.`; },
    money: (f, D) => { const F = facts(D); return `Broad money M3 on ${f.dayIso(F.moneyD)}: UAH ${f.num(F.m3, 0)} bn, ${f.spct(F.m3yy, 1)} year on year. ${f.pct(F.dollar, 1)} of deposits are in foreign currency; ${F.n1} banks in the system.`; },
    method: () => 'Seven National Bank of Ukraine open data API datasets, a daily update through GitHub Actions, analysis rules and formulas, CSV files and Python code.',
  },
  groups: { '01': 'Food and soft drinks', '02': 'Alcohol and tobacco', '03': 'Clothing and footwear', '04': 'Housing, water, energy', '05': 'Furnishings and appliances',
    '06': 'Health', '07': 'Transport', '08': 'Communication', '09': 'Recreation and culture', 10: 'Education', 11: 'Restaurants and hotels', 12: 'Miscellaneous' },
  p: {
    tickHead: d => `Official rates for ${d}`, tickLabel: d => `NBU official exchange rates for ${d}`,
    kUsd: 'US dollar', kEur: 'Euro', kKey: 'Policy rate', kCpi: m => `Inflation in ${m}`, kRes: d => `Reserves on ${d}`,
    kNbu: m => `NBU interventions in ${m}`, kReal: m => `Real rate, ${m}`, kDollar: d => `FX deposits on ${d}`,
    kUsdSub: (f, x) => `${f.spct(x.d30, 1)} in 30 days · ${f.spct(x.d365, 1)} in a year`,
    kEurSub: (f, x) => `${f.spct(x.d30, 1)} in 30 days · ${f.spct(x.d365, 1)} in a year`,
    kKeySub: (f, x) => `since ${f.dayIso(x.since)} · changes in a year: ${x.n12}`,
    kCpiSub: (f, c) => `month on month ${f.spct(c.mm, 1)} · core ${f.pct(c.core, 1)} · target 5% ± 1 pp`,
    kResSub: (f, r) => `year on year ${f.signed(r.y1 / 1e3, 1)} bn · record ${f.num(r.max / 1e3, 1)} bn on ${f.dayIso(r.maxD)}`,
    kNbuSub: (f, n) => `net ${n.net < 0 ? 'sales' : 'purchases'} of currency · ${f.num(Math.abs(n.y12) / 1e3, 1)} bn USD ${n.y12 < 0 ? 'sold' : 'bought'} in 12 months`,
    sold: 'sold', bought: 'bought',
    kRealSub: (f, r, s) => `policy rate minus inflation · ${r.v >= 0 ? `positive for ${s} ${plEn(s, 'month', 'months')} in a row` : 'negative'}`,
    kDollarSub: (f, pts) => `share of deposits in foreign currency · a year ago ${f.pct(pts[Math.max(0, pts.length - 13)][1], 1)}`,
    gaugeLabel: 'Annual inflation against the NBU target',
    panTitle: 'Macro panorama', panSub: 'Four series on one time scale. Hover to see the values on one day; the red bands are devaluation crises found in the data.',
    period: 'Period', presets: { '5y': '5 years', '10y': '10 years', 2007: 'since 2007', all: 'all' },
    panUsd: 'US dollar, UAH', panCpi: 'Inflation, % y/y', panKey: 'Policy rate, %', panRes: 'Reserves, bn USD', target: 'target 5% ± 1 pp',
    crisis: (a, b) => (a === b ? a : `${a}-${b}`),
    panNote: (f, D) => { const cr = D.an.crises, deep = cr.reduce((m, c) => (c.dep > m.dep ? c : m), cr[0]); return `A devaluation crisis: months when the average dollar rate was more than 30% higher than a year before. There are ${cr.length} such episodes; the deepest: ${f.spct(deep.dep, 0)} year on year in ${f.monthIn(k(deep.peak))}. The window below sets the period for all four charts.`; },
    insTitle: 'What is new in the data', insSub: (f, D) => `Your browser computes these findings from the data for ${f.day(D.lastFx)}; they rewrite themselves after each update.`,
    insights: (f, D) => {
      const F = facts(D), K = D.kpi, out = [];
      out.push({ icon: 'uah', c: C.usd, go: 'fx', title: 'The rate over 30 days', text: `The dollar ${K.usd.d30 >= 0 ? 'rose' : 'fell'} by ${f.pct(Math.abs(K.usd.d30), 1)} to UAH ${f.rate4(K.usd.v)}; the euro ${K.eur.d30 >= 0 ? 'rose' : 'fell'} by ${f.pct(Math.abs(K.eur.d30), 1)}. The dollar is higher than on ${f.num(K.usd.rank, 1)}% of days since 1996.` });
      const acc = K.cpi.yy > F.yyPrev;
      out.push({ icon: 'trend', c: C.cpi, go: 'inflation', title: 'Inflation', text: `In ${f.monthIn(k(K.cpi.k))} prices rose ${f.pct(K.cpi.yy, 1)} year on year: ${acc ? 'up' : K.cpi.yy < F.yyPrev ? 'down' : 'unchanged'} from ${f.pct(F.yyPrev, 1)} a month earlier. ${F.above > 0 ? `Above the 5% ± 1 pp target for ${F.above} ${plEn(F.above, 'month', 'months')} in a row.` : F.inBand > 0 ? `Within the target for ${F.inBand} ${plEn(F.inBand, 'month', 'months')} in a row.` : 'Below the target.'}` });
      const up = K.key.prev != null && K.key.v > K.key.prev;
      out.push({ icon: 'percent', c: C.key, go: 'inflation', title: 'Policy rate', text: `On ${f.dayIso(K.key.since)} the NBU ${up ? 'raised' : 'cut'} the policy rate to ${f.pct(K.key.v, 1)} (${f.pp(K.key.v - K.key.prev, 1)}), with ${K.key.n12} changes over the last 12 months. The real rate is ${f.pp(K.real.v, 1)} with inflation at ${f.pct(K.cpi.yy, 1)}.` });
      out.push({ icon: 'shield', c: C.res, go: 'reserves', title: 'Reserves', text: `In ${MON_EN_L[F.decK % 12]} reserves ${F.decD >= 0 ? 'grew' : 'fell'} by ${f.num(Math.abs(F.decD) / 1e3, 1)} bn USD to ${f.num(K.res.v / 1e3, 1)} bn. NBU market operations: ${f.sbn(F.decNbu)}, other flows: ${f.sbn(F.decOth)}.` });
      const rec = K.nbu.recK === K.nbu.k;
      out.push({ icon: 'coins', c: C.neg, go: 'reserves', title: 'FX market', text: `In ${f.monthIn(k(K.nbu.k))} the NBU ${K.nbu.net < 0 ? 'sold' : 'bought'} a net ${f.num(Math.abs(K.nbu.net) / 1e3, 1)} bn USD on the interbank market${rec ? `, the largest monthly sale since ${f.monthGen(k(D.fxm.k0))}` : ''}. Households bought a net ${f.num(F.hh12 / 1e3, 1)} bn USD in cash over 12 months.` });
      out.push({ icon: 'bank', c: C.fc, go: 'money', title: 'Banks', text: `Foreign currency deposits make up ${f.pct(F.dollar, 1)} (${f.pct(F.dollar0, 1)} on ${f.dayIso(F.bankD0)}). Banks hold UAH ${f.num(F.iglb, 0)} bn of government bonds and UAH ${f.num(F.corp, 0)} bn of corporate loans.` });
      return out;
    },
  },
  f: {
    cur: 'Currency', period: 'Period', presets: { '1y': '1 year', '5y': '5 years', '10y': '10 years', all: 'all' }, log: 'Log scale',
    mainTitle: c => `Official rate: hryvnias per ${c === 'USD' ? 'US dollar' : c === 'EUR' ? 'euro' : '1 ' + c}`,
    mainSub: c => (c === 'USD' ? 'Daily since September 1996. Light bands: periods of an almost unchanged rate with its level; diamonds: the largest daily jumps.' : 'Daily; weekends and gaps carry the previous day’s rate.'),
    rateOf: c => `${c}, UAH`, lgRegime: 'almost unchanged rate', lgJump: 'largest jump',
    mainNote: (f, D, c) => { const fx = D.fx[c]; const a = fx.v[0], b = fx.v[fx.v.length - 1]; return `Since ${f.day(fx.s)} the ${c} rate rose from ${f.rate4(a)} to UAH ${f.rate4(b)}, ${f.num(b / a, 1)} times. On a log scale an equal percentage change has an equal height, so the crises of ${D.an.crises.map(x => yearOf(x.a)).join(', ')} sit side by side.`; },
    regTitle: 'Periods of an almost unchanged rate', regSub: 'The algorithm looks for stretches where the dollar rate moved by no more than 0.4%, merges neighbours at a similar level and keeps periods of 120 days or more.',
    regCols: ['From', 'To', 'Days', 'Rate, UAH'],
    jumpTitle: 'Largest daily changes', jumpSub: 'Change of the official dollar rate between adjacent working days since 1997.',
    jumpCols: ['Date', 'Before', 'After', 'Change'],
    idxTitle: 'The hryvnia against six currencies', idxSub: d => `Each currency’s rate with ${d} = 100. Above 100: the hryvnia weakened against that currency. The buttons add other currencies; the window below changes the base date.`,
    idxNote: (f, idx) => { const v = idx.filter(s => !s.hidden && Number.isFinite(s.end)).sort((a, b) => b.end - a.end); if (v.length < 2) return 'Turn on at least two currencies to compare them.'; return `At the end of the window the hryvnia weakened most against the ${v[0].id} (${f.num(v[0].end, 1)}) and least against the ${v[v.length - 1].id} (${f.num(v[v.length - 1].end, 1)}). The NBU sets cross rates through the dollar, so the gap reflects how the currencies move on world markets.`; },
    calTitle: y => `Calendar of dollar rate changes: ${y}`, calSub: 'Each cell is the change of the official rate over a working day. Pink: the hryvnia weakened; blue: it strengthened.',
    year: 'Year', stronger: 'hryvnia strengthens', weaker: 'hryvnia weakens', calRate: 'Rate', calChg: 'Daily change', dow: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    calLabel: y => `Calendar of dollar rate changes in ${y}`,
    calNote: (f, s) => `${s.y}: the rate ${s.chg >= 0 ? 'rose' : 'fell'} by ${f.pct(Math.abs(s.chg), 1)}, from ${f.rate4(s.r0)} to UAH ${f.rate4(s.r1)}. Days up ${s.nUp}, days down ${s.nDn}. Largest rise ${f.spct(s.up.v, 2)} (${f.day(s.up.d)}), largest fall ${f.spct(s.dn.v, 2)} (${f.day(s.dn.d)}).`,
    ridgeTitle: 'Distribution of daily changes by year', ridgeSub: 'Each ridge is the shape of the distribution of daily dollar rate changes in a year. A narrow peak means a calm year, a wide one a nervous year. Click to pick the year for the calendar.',
    ridgeLabel: 'Distributions of daily dollar rate changes by year',
    ridgeNote: (f, D) => { const F = facts(D); return `The most nervous year by the standard deviation of daily changes: ${F.wild.y} (σ ${f.num(F.wild.sd, 2)}%); the calmest year of a floating rate: ${F.calm.y} (σ ${f.num(F.calm.sd, 2)}%). In ${F.fixedN} ${plEn(F.fixedN, 'year', 'years')} the rate stayed put on more than half of working days, so their ridges shrink to a spike at zero. Changes beyond 2% a day sit at the edge of the scale.`; },
  },
  i: {
    mainTitle: 'Inflation, the policy rate and the real rate', mainSub: 'Annual inflation (consumer price index), the NBU policy rate and the medium term target of 5% ± 1 pp. The fill between them shows the real rate.',
    period: 'Period', presets: { '5y': '5 years', '10y': '10 years', all: 'all' },
    sKey: 'Policy rate', sCpi: 'Inflation, y/y', sCore: 'Core inflation', sReal: 'Real rate',
    lgPos: 'rate above inflation', lgNeg: 'rate below', lgTarget: 'NBU target', target: 'target 5% ± 1 pp',
    mainNote: (f, D) => { const K = D.kpi; return `Peak inflation ${f.pct(K.cpi.max, 1)} in ${f.monthIn(k(K.cpi.maxK))}, minimum ${f.pct(K.cpi.min, 1)} in ${f.monthIn(k(K.cpi.minK))}. The real rate was negative in ${K.real.negMonths} of ${K.real.n} months; in ${f.monthIn(k(K.real.k))} it stands at ${f.pp(K.real.v, 1)}. The target is drawn from 2020, when the 5% medium term target took effect.`; },
    spTitle: 'Inflation spiral', spSub: (f, D) => `Each loop is a year from ${yearOf(D.cpi.k0)} to ${Math.floor(D.cpi.k1n / 12)}. Distance from the centre: annual inflation; the highlighted circle is the 5% target.`,
    play: 'Play', pause: 'Pause', spiralLabel: 'Spiral of annual inflation by month',
    spNote: (f, D) => { const F = facts(D); return `The loops go beyond the 20% circle in ${F.hot.length} ${plEn(F.hot.length, 'year', 'years')}: ${F.hot.join(', ')}. Colour runs from dark for older years to light for recent ones; the ruby dot is the latest month.`; },
    dbTitle: (m1, m0) => `Product groups: ${m1} against ${m0}`, dbSub: 'Annual inflation by consumer basket group, a year ago and now.',
    dbNote: (f, db) => { const g = db.filter(r => r.id !== 'Total'); return `Prices rise fastest in “${g[0].label}” (${f.pct(g[0].b, 1)}) and slowest in “${g[g.length - 1].label}” (${f.pct(g[g.length - 1].b, 1)}).`; },
    dbLabel: 'Annual inflation by product group', total: 'All goods and services',
    heatTitle: 'Inflation heat map by group', heatSub: (a, b) => `Annual price change by group, ${a} … ${b}. Hover over a cell to see the value.`,
    heatLabel: 'Heat map of annual inflation by group and month', cheaper: 'prices lower than a year ago', dearer: 'prices higher',
    mapTitle: m => `Inflation by region: ${m}`, mapSub: () => 'Annual price change in each region, computed from twelve monthly changes (the NBU publishes monthly changes for regions). The slider moves through the months.',
    mapVal: 'Inflation, y/y', noData: 'no data', mapSlider: 'Map month', mapLabel: 'Map of inflation by region of Ukraine', region: id => REG[id]?.en || id,
    mapNote: (f, D, spread) => `Spread between regions: ${f.num(spread, 1)} pp. The method’s error on national data: ${f.num(D.an.chainErr.mae, 2)} pp on average, ${f.num(D.an.chainErr.max, 1)} pp at most. Crimea and Sevastopol are shown as part of Ukraine; no data have been published for them since 2014.`,
    ptTitle: 'How the exchange rate passes into prices', ptSub: (f, P) => `Annual inflation against the annual change of the dollar rate ${P.best} ${plEn(P.best, 'month', 'months')} earlier, ${f.month(k(P.k0))} … ${f.month(k(P.k1))}.`,
    ptX: L => `Dollar rate change y/y, ${L} months earlier`, ptY: 'Inflation, y/y', ptFit: 'regression line',
    eras: ['before 2015', '2015-2021', 'since 2022'],
    lagTitle: 'Correlation by lag', lagAxis: 'lag, months', lagLabel: 'Correlation of inflation with the exchange rate change by lag',
    eraCols: ['Period', 'Lag, months', 'Coefficient', 'R²'], eraName: (key, f, p) => `${{ all: 'Whole period', old: 'Before 2016', new: 'Since 2016' }[key]}, ${p.n} months`,
    ptNote: (f, P) => `The link is tightest at a lag of ${P.best} months: r = ${f.num(P.r[P.best], 2)}. Each percentage point of annual devaluation goes with ${f.num(P.b, 2)} pp of inflation on average, and the model explains ${f.num(P.r2 * 100, 0)}% of the variation. This is a correlation, not proof of causation: harvests, tariffs and the war move prices too.`,
  },
  r: {
    resTitle: 'International reserves and their composition', resSub: (f, D) => `Stock on the first day of each month since ${f.dayIso(D.res.d0)}, bn USD.`,
    period: 'Period', presets: { '5y': '5 years', '10y': '10 years', all: 'all' },
    cFx: 'Foreign currency', cGold: 'Gold', cSdr: 'SDR', cImf: 'IMF position', cOth: 'Other', total: 'Total',
    resNote: (f, D) => { const F = facts(D), K = D.kpi; return `Record: ${f.num(K.res.max / 1e3, 1)} bn USD on ${f.dayIso(K.res.maxD)}. The deepest fall: from ${f.num(F.ddFrom / 1e3, 1)} bn USD on ${f.dayIso(F.ddA)} to ${f.num(F.ddTo / 1e3, 1)} bn on ${f.dayIso(F.ddB)} (${f.spct(F.dd, 0)}). Foreign currency makes up ${f.pct((100 * D.res.fx[D.res.fx.length - 1]) / D.res.tot[D.res.tot.length - 1], 0)} of reserves.`; },
    decTitle: 'What moves the reserves', decSub: 'Monthly change of reserves = net NBU operations on the FX market + other flows: inflows from partners, debt repayments, revaluation. Bn USD.',
    dNbu: 'NBU market operations', dOth: 'Other flows', dTot: 'Change in reserves',
    sums: (f, D) => { const F = facts(D), K = D.kpi; return [
      { c: C.pos, label: `NBU operations, ${f.monthS(F.warK0)} … ${f.monthS(F.netK1)}`, value: f.sbn(F.warNet), text: `net over ${F.warMonths} months` },
      { c: BRAND.amber, label: `Other flows, ${f.monthS(F.warK0)} … ${f.monthS(F.othK1)}`, value: f.sbn(F.warOth), text: 'inflows minus payments and revaluation' },
      { c: C.neg, label: 'Largest monthly sale', value: f.bn(Math.abs(K.nbu.rec)), text: f.month(k(K.nbu.recK)) },
    ]; },
    decNote: () => 'Other flows are the gap between the change in reserves and net NBU operations, so they also include the revaluation of gold and currencies. This is an approximation, not the official balance of payments breakdown.',
    hhTitle: 'Households buy cash currency', hhSub: 'Net purchases of cash currency by households at banks, bn USD a month; a positive value means they buy more than they sell.',
    hhCash: 'Net cash purchases',
    hhNote: (f, D) => { const F = facts(D); return `Over the 12 months to ${f.monthGen(F.hhK1)} households bought a net ${f.num(F.hh12 / 1e3, 1)} bn USD in cash. Record month: ${f.month(F.hhRecK)}, ${f.num(F.hhRec / 1e3, 2)} bn USD.`; },
  },
  m2: {
    period: 'Period', presets: { '5y': '5 years', '10y': '10 years', all: 'all' },
    mTitle: 'Money supply growth', mSub: (f, D) => { const F = facts(D); return `Annual change of the monetary aggregates; M3 on ${f.dayIso(F.moneyD)}: UAH ${f.num(F.m3, 0)} bn.`; },
    m0: 'M0: cash outside banks', m1: 'M1: cash and hryvnia demand deposits', m3: 'M3: broad money',
    cashTitle: 'Share of cash in money supply (M0 / M3)', cash: 'Cash share',
    mNote: (f, D) => { const F = facts(D); return `The cash share is ${f.pct(F.cash, 1)} on ${f.dayIso(F.moneyD)}; the highest was ${f.pct(F.cashMax, 1)} on ${f.dayIso(F.cashMaxD)}. M2 almost equals M3, so it is not shown.`; },
    depTitle: 'Deposits in hryvnia and foreign currency', depSub: (f, D) => { const F = facts(D); return `Household and corporate funds in banks on ${f.dayIso(F.bankD)}: UAH ${f.num(F.dep, 0)} bn.`; },
    depNC: 'In hryvnia', depFC: 'In foreign currency (valued in hryvnia)', dollarTitle: 'Share of foreign currency deposits', dollar: 'Foreign currency share',
    depNote: (f, D) => { const F = facts(D); return `Foreign currency deposits make up ${f.pct(F.dollar, 1)} against ${f.pct(F.dollar0, 1)} on ${f.dayIso(F.bankD0)}. They are valued in hryvnia at the official rate, so a devaluation alone raises their share.`; },
    aTitle: 'Who banks lend to', aSub: () => 'Corporate loans, household loans and government bonds in bank portfolios, bn UAH.',
    corp: 'Corporate loans', iglb: 'Government bonds', retail: 'Household loans', iglbSpan: 'bonds above corporate loans',
    aNote: (f, D) => { const s = D.kpi.iglb.segs; return s.length ? `Banks held more government bonds than corporate loans for ${D.kpi.iglb.months} months: ${s.map(([a, b]) => `${f.dayIso(a)} … ${f.dayIso(b)}`).join('; ')}. ${D.kpi.iglb.now ? 'They still do.' : 'Corporate loans are larger again now.'}` : 'Corporate loans have always exceeded government bonds in bank portfolios.'; },
    nTitle: 'Number of banks', nSub: (f, D) => { const F = facts(D); return `${F.n0} on ${f.dayIso(F.bankD0)}, ${F.n1} on ${f.dayIso(F.nD1)}.`; }, nBanks: 'All banks', nForeign: 'With foreign capital',
    roeTitle: 'Return on bank equity', roeSub: (f, D) => { const F = facts(D); return `ROE as reported by the NBU: ${f.pct(F.roe, 1)} on ${f.dayIso(F.roeD)}; minimum ${f.pct(F.roeMin, 1)} on ${f.dayIso(F.roeMinD)}.`; }, roe: 'ROE',
  },
  mt: {
    srcTitle: 'Sources: the NBU open data API', srcSub: (f, D) => `All series come from bank.gov.ua without an access key. Last collection: ${f.day(Math.round(Date.parse(D.meta.fetched || D.meta.updated) / 864e5))}.`,
    cols: ['Dataset', 'API request', 'Frequency', 'Coverage in the demo'],
    src: (f, D) => { const a = D.meta.first, b = D.meta.last; return [
      ['Official hryvnia rate (6 currencies)', 'NBU_Exchange/exchange_site', 'daily', `${f.dayIso(a.fx)} … ${f.dayIso(b.fx)}`],
      ['Policy rate, overnight rates', 'statdirectory/key', 'daily', `${f.dayIso(a.key)} … ${f.dayIso(b.key)}`],
      ['Consumer price index: country, 12 groups, regions', 'statdirectory/inflation', 'monthly', `${f.month(k(a.cpi))} … ${f.month(k(b.cpi))}`],
      ['International reserves and composition', 'statdirectory/res', 'monthly', `${f.dayIso(a.res)} … ${f.dayIso(b.res)}`],
      ['FX market: interventions, households', 'statdirectory/kursf', 'monthly', `${f.month(k(a.fxm))} … ${f.month(k(b.fxm))}`],
      ['Monetary aggregates M0…M3', 'statdirectory/monetary', 'monthly', `${f.dayIso(a.money)} … ${f.dayIso(b.money)}`],
      ['Main banking indicators', 'statdirectory/basindbank', 'monthly', `${f.dayIso(a.banks)} … ${f.dayIso(b.banks)}`],
    ]; },
    stepsTitle: 'How it is made',
    steps: () => [
      ['Collection.', 'A Python script queries the NBU API: rates in five year chunks, policy rates by year, monthly datasets month by month. Raw extracts are stored as CSV next to the script.'],
      ['Dates.', 'For the CPI and the FX market the NBU uses the first day of the following month, so dates are shifted to the reference month; reserves, money and banks are shown at the stock date.'],
      ['Rates.', 'Gaps in the early years and weekends carry the previous day’s rate; daily changes are computed between working days only.'],
      ['Analysis.', 'Rate regimes, crises, annual changes, the real rate, pass-through and the reserves breakdown come from one script; the demo texts take their numbers from its results.'],
      ['Publishing.', 'The results go to data.json and CSV files; the page loads them when it opens, so a data update needs no rebuild of the demo.'],
    ],
    updTitle: 'Continuous updates',
    upd: (f, D) => [
      'Every day at 14:47 UTC (16:47 Kyiv time in winter, 17:47 in summer) GitHub Actions runs the collection: rates for the last 60 days, monthly datasets for the last four months.',
      'New values are merged into the archive by date key; if the NBU revises past values, the archive picks up the revision.',
      'After the merge the script recomputes the whole analysis and commits data.json and the CSV files to the site; Cloudflare Pages publishes them within minutes.',
      `The page requests data.json with the date in the address, so the browser never shows yesterday’s data. Current version: ${f.day(Math.round(Date.parse(D.meta.updated) / 864e5))}.`,
    ],
    fTitle: 'Rules and formulas',
    formulas: (f, D) => [
      ['Annual change', 'Δ = xₜ / xₜ₋₁₂ − 1', 'For monetary aggregates and the average monthly dollar rate.'],
      ['Regional inflation', 'π = ∏ (1 + mₜ₋ⱼ) − 1, j = 0…11', `A chain of twelve monthly changes; on national data the error is ${f.num(D.an.chainErr.mae, 2)} pp on average.`],
      ['Real rate', 'r = i − π', 'The policy rate at the end of the month minus annual inflation in that month (ex post).'],
      ['Almost unchanged rate', 'max / min − 1 ≤ 0.4%', 'Stretches of 90 days or more; neighbours within 1.5% of each other and up to 45 days apart are merged; periods of 120 days or more remain.'],
      ['Devaluation crisis', 'd = rate / rateₜ₋₁₂ − 1 > 30%', 'By the average monthly rate; episodes up to four months apart are merged.'],
      ['Exchange rate pass-through', 'πₜ = a + b · dₜ₋ₗ', 'The lag L with the highest correlation among 0…18 months; a, b and R² by ordinary least squares.'],
      ['Change in reserves', 'ΔR = N + O', 'N: NBU purchases minus sales on the market; O: other flows, the remainder.'],
      ['Deposit dollarisation', 'FX / (UAH + FX)', 'Household and corporate funds; foreign currency deposits valued in hryvnia.'],
    ],
    cavTitle: 'Caveats',
    caveats: (f, D) => [
      'This demo is not an official National Bank of Ukraine publication: it is an independent analysis of its open data. Official figures are always on bank.gov.ua.',
      'The NBU official rate differs from exchange office and interbank rates; in 2022 and 2023 it was fixed for long periods.',
      'State Statistics Service data published by the NBU do not cover the temporarily occupied territories; there are no regional data for Crimea and Sevastopol since 2014.',
      `Regional inflation is computed from rounded monthly changes, so it may differ from official annual figures by tenths of a point (the largest gap on national data is ${f.num(D.an.chainErr.max, 1)} pp).`,
      'A correlation between the exchange rate and prices does not prove causation; the pass-through coefficient depends on the period and the exchange rate regime.',
      'The NBU reports foreign currency deposits and loans in hryvnia, so their shares also move with the exchange rate.',
      'Banking indicators are available from 2016 and FX market data from 2017; the early rate years have a few gaps filled with the previous value.',
    ],
    filesTitle: 'Files', filesSub: 'CSV files recomputed daily together with the demo',
    fFx: 'Daily rates', fKey: 'Policy rate', fCpi: 'Monthly CPI', fReg: 'CPI by region', fRes: 'Reserves', fFxm: 'FX market', fMoney: 'Monetary aggregates', fBanks: 'Banks', fYears: 'Rate by year', fPass: 'Pass-through',
    filesNote: 'Raw API extracts and the collection and analysis scripts are in the site repository (nbu-demo/analysis).',
    codeTitle: 'Code: rates and prices from the NBU API and exchange rate pass-through (Python)',
    codeNote: 'The code repeats the main steps: the average monthly rate, annual inflation with the date shift and a lagged regression. Documentation:', apiDocs: 'NBU open data API', repo: 'demo scripts on GitHub',
  },
  demo: 'Demo', nextPage: 'Next', copyCode: 'Copy', copiedCode: 'Copied',
  files: 'Files', cta: 'Discuss a task', ctaLong: 'A dashboard like this for you',
  ctaSide: 'Live dashboards on open data', ctaSideText: 'I will set up daily updates from government and international APIs, the analysis and a dashboard that never needs manual refreshing.', ctaSideButton: 'Discuss',
  ctaTitle: 'Dashboards that update themselves',
  ctaText: 'Macro indicators for a finance team, exchange rate and price monitoring for procurement, analytics for donor programmes: I will collect the data from APIs, set up daily updates and checks, and build the dashboard.',
  foot: 'Data analytics for business, the public sector and communities',
  dataNote: (f, D) => `Data: National Bank of Ukraine open data API (bank.gov.ua), updated daily. Rate for ${f.day(D.lastFx)}, inflation for ${f.month(D.cpi.k1n)}, reserves on ${f.dayIso(D.meta.last.res)}. Independent analysis, not an official NBU publication.`,
  dataNote0: 'Data: National Bank of Ukraine open data API (bank.gov.ua), updated daily. Independent analysis, not an official NBU publication.',
  close: 'Close', menu: 'Menu', language: 'Language', copied: 'Link copied', link: 'Link',
  leadMsg: page => `Demo: NBU statistics with daily updates. Looked at: ${page}.`,
  lead: {
    title: 'Discuss a dashboard on open data', subject: 'Enquiry from the NBU statistics demo',
    text: 'Describe the task: which indicators you need, where the data come from and who will use the dashboard. I will reply and suggest where to start.',
    name: 'Name', email: 'Email', org: 'Organisation', orgHint: '(optional)', message: 'Task', messagePh: 'For example: a daily dashboard of exchange rates and prices for the finance team, regional inflation monitoring, a report that updates itself',
    send: 'Send', sending: 'Sending…', ok: 'Thank you! Your request has arrived; I will reply soon.', fail: 'Could not send. Please try again or write to the email on the site.',
    note: 'Form data go only to Belyakov Consult and are not shared with third parties.',
  },
};

export const STRINGS = { uk, en };
