// Тексти демо весняної повені Бебжі. Без довгих і середніх тире. Усі числа з data.js (analyze_flood.py).
import { D, S2M, S1M, RUNOFF, isoAdd } from './common.jsx';

export const LANGS = [{ id: 'uk', short: 'UA', prefix: '' }, { id: 'en', short: 'EN', prefix: '/en' }];
const plUk = (n, f) => { const a = Math.abs(Math.round(n)) % 10, b = Math.abs(Math.round(n)) % 100; return f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2]; };
const MON_UK_G = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dmy = iso => iso.split('-').reverse().join('.');
const ymd = s => (s && s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : s);

// ---------- похідні числа ----------
const M = D.meta, RG = D.runoff.regime, RM = D.runoff.metrics, PC = D.runoff.peakCal, PV = D.runoff.peakVal;
const FP = M.focalPeak;
const yrs = D.snow.years;
const snowOld = yrs.filter(r => r.y <= 2013), snowNew = yrs.filter(r => r.y >= 2014);
const avg = a => a.reduce((s, v) => s + v, 0) / a.length;
// найбільший пік після зими зі снігом нижче медіани (за висотою на станціях)
const lowSnowFlood = (() => {
  const v = yrs.map(r => r.snowMax).filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return null;
  const med = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
  const qs = yrs.map(r => r.qmax).filter(Number.isFinite).sort((a, b) => a - b);
  const qmed = qs.length % 2 ? qs[(qs.length - 1) / 2] : (qs[qs.length / 2 - 1] + qs[qs.length / 2]) / 2;
  const c = yrs.filter(r => r.snowMax < med && r.qmax > qmed).sort((a, b) => b.qmax - a.qmax);
  return c.length ? { ...c[0], n: c.length, med, qmed } : null;
})();
const bestVal = RUNOFF.filter(k => k !== 'clim').reduce((b, k) => (RM[k].val.kge > RM[b].val.kge ? k : b), 'gr4j');
const corrBest = Object.entries(D.snow.corr).sort((a, b) => b[1].rho_max - a[1].rho_max)[0];
const V = D.snow.valid;
const W1 = D.water?.s1, W2 = D.water?.s2;
const tempAt = (W, m, i) => W.models[m].basin[i] - W.models[m].perm[i];
// найбільше відкритої води за радаром (VV, поріг Оцу на заплаві): повне покриття басейну і менше 20% басейну під
// снігом за MODIS (мокрий сніг радар теж бачить темним)
const s1Peak = (() => {
  if (!W1) return null; let best = null;
  W1.dates.forEach((d, i) => { if (W1.cover[i] < 0.9 || !(W1.scf?.[i] < 0.2)) return; const v = tempAt(W1, 'vv_otsu', i); if (!best || v > best.v) best = { v, d: ymd(d), i }; });
  return best;
})();
const s1Min = (() => {
  if (!W1) return null; let best = null;
  W1.dates.forEach((d, i) => { if (W1.cover[i] < 0.9 || +d.slice(4, 6) > 2) return; const v = tempAt(W1, 'vv_otsu', i); if (!best || v < best.v) best = { v, d: ymd(d), i }; });
  return best;
})();
// оптичні моделі в дні зі снігом: скільки «води» лягає на сніг
const s2Snow = (() => {
  if (!W2) return null; let best = null;
  W2.dates.forEach((d, i) => { if (W2.clear[i] < 0.15) return; const s = W2.snow[i]; if (!best || s > best.snow) best = { snow: s, d: ymd(d), i }; });
  if (!best) return null;
  const i = best.i;
  return { ...best, mndwi: W2.models.mndwi.basin[i], mndwiSnow: W2.models.mndwi.on_snow[i], nir: W2.models.mndwi_nir.basin[i], rf: W2.models.rf?.basin[i], scl: W2.models.scl.basin[i], clear: W2.clear[i] };
})();
const s2ClearMar = W2 ? Math.max(0, ...W2.dates.map((d, i) => (d.slice(4, 6) === '03' ? W2.clear[i] : 0))) : null;
const NV = W2?.naive, WET = W1?.wet, SH = W2?.shadow;
// хмари: усі дати каталогу Sentinel-2 весни FOCAL, знімки з половиною басейну без хмар, тиждень навколо піку витрати
const s2All = W2?.allDates || [];
const s2Half = s2All.filter(x => x[1] >= 0.5).length;
const s2Clear85 = s2All.filter(x => x[1] >= 0.85).length;
const s2Week = (() => {
  if (!s2All.length || !FP) return null;
  const from = isoAdd(FP.qmaxDate, -3), to = isoAdd(FP.qmaxDate, 3);
  const win = s2All.filter(x => ymd(x[0]) >= from && ymd(x[0]) <= to);
  return { n: win.length, best: win.length ? Math.max(...win.map(x => x[1])) : 0 };
})();
const s2DryHalf = W2 ? W2.dates.filter((d, i) => W2.clear[i] >= 0.5 && W2.snow[i] < 0.2 * W2.clear[i] * W2.zones.basin).length : 0;
const shAt = SH && W2 ? W2.dates.indexOf(SH.date) : -1;
const qv = (qual, k) => qual.find(q => q.m === k) || {};
const sat = D.runoff.sat;
const satBest = sat ? Object.entries(sat.fits).sort((a, b) => b[1].loyo_nse_log - a[1].loyo_nse_log)[0] : null;
export const F = { bestVal, corrBest, s1Peak, s1Min, s2Snow, s2ClearMar, satBest, NV, WET };

const GAUGE_UK = { Burzyn: 'Бурзин', Osowiec: 'Осовець', 'Dolistowo stare': 'Старе Долістово', 'Dębowo': 'Дембово', Prostki: 'Простки', 'Białobrzegi': 'Бялобжеги', Sztabin: 'Штабін' };
const RIVER_UK = { Biebrza: 'Бебжа', 'Ełk': 'Елк', Netta: 'Нетта', Lega: 'Леґа', Jegrznia: 'Єґжня', 'Brzozówka': 'Бжозувка', Wissa: 'Вісса', Sidra: 'Сідра', Blizna: 'Блізна' };

const uk = {
  locale: 'uk-UA', dec: ',', mln: 'млн', thou: 'тис.', thouHa: 'тис. га', haShort: 'га',
  dateFmt: (y, m, d) => `${d} ${MON_UK_G[m - 1]} ${y}`,
  monthsShort: ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'],
  m3s: 'м³/с', km2: 'км²', cm: 'см', loading: 'Завантажую дані…', play: 'Відтворити', pause: 'Пауза',
  demoName: 'Весняна повінь Бебжі: сніг, вода і стік у моделях',
  navCaption: 'Дослідження',
  nav: { overview: 'Повінь', snow: 'Сніг', water: 'Вода на знімках', runoff: 'Стік', method: 'Дані й методика' },
  kickers: {
    overview: `Бебжа, Польща • ${M.winters} зим • MODIS, Sentinel-1, Sentinel-2, IMGW`,
    snow: 'MODIS Terra і Aqua • станції IMGW • модель CemaNeige',
    water: `Copernicus Sentinel-2 і Sentinel-1 • весна ${M.focal} року`,
    runoff: `Гідропост Бурзин • ${M.cal[0].slice(0, 4)}-${M.val[1].slice(0, 4)}`,
    method: 'Джерела, кроки, формули, файли',
  },
  titles: {
    overview: 'Як сніг стає повінню: Бебжа на супутникових і відкритих даних',
    snow: 'Сніг: що бачить супутник, що міряють станції і що рахує модель',
    water: 'Вода на знімках: сім оптичних і чотири радарні моделі',
    runoff: 'Стік: шість моделей весняної повені і басейн, що висихає',
    method: 'Дані й методика',
  },
  leads: {
    overview: fmt => `Бебжа на північному сході Польщі живе весняною повінню: сніг тане, вода розливається по одній з найбільших у Європі заплав і стікає до Нарви. Тут порівнюємо три групи моделей на відкритих даних за ${M.winters} зим: сніг (MODIS, Sentinel-2, модель CemaNeige), воду на знімках (Sentinel-2 і радар Sentinel-1) і стік у гідропості Бурзин (від кліматології до градієнтного бустингу з супутниковим снігом).`,
    snow: fmt => `MODIS знімає басейн двічі на день із 2000 року, але бачить землю лише між хмарами. Перевіряємо його за висотою снігу на станціях IMGW, порівнюємо з моделлю CemaNeige і з’ясовуємо, наскільки сніг зими підказує, якою буде весняна повінь.`,
    water: fmt => `Сім оптичних моделей води (індекси, пороги, класифікація ESA, випадковий ліс) і чотири радарні (пороги, Оцу, виявлення змін) на тих самих датах весни ${M.focal} року. Порівнюємо площі, згоду між моделями, перевірку на постійній воді й суші і зв’язок з рівнем води на гідропості.`,
    runoff: fmt => `Шість моделей щоденної витрати Бебжі в Бурзині: від середнього за днем року до концептуальної моделі GR4J зі сніговим модулем і градієнтного бустингу на погоді та супутниковому снігу. Калібрування ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}, перевірка ${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)}.`,
    method: fmt => `Звідки дані, як зібрано межу басейну й ряди, формули моделей і метрик, застереження. Усі ряди можна завантажити як CSV, код читання радарних знімків наведено нижче.`,
  },
  aoiLabel: 'Долина: збільшені знімки',
  gaugeName: g => `${GAUGE_UK[g.name] || g.name}`,
  swipeLabel: 'Положення повзунка до і після',
  wm: { ndwi: 'NDWI > 0', mndwi: 'MNDWI > 0', mndwi_otsu: 'MNDWI, поріг Оцу', awei: 'AWEIsh > 0', scl: 'Клас води Sen2Cor', mndwi_nir: 'MNDWI і темний NIR', rf: 'Випадковий ліс',
    vv_fixed: 'VV < −18 дБ', vv_otsu: 'VV, поріг Оцу', vh_fixed: 'VH < −24 дБ', change: 'Зміна VV' },
  ov: {
    kpis: fmt => [
      ['Басейн до Бурзина', fmt.int(M.basinKm2) + ' км²', `межа за рельєфом Copernicus з руслами OpenStreetMap; середня витрата ${fmt.num(M.qMean, 1)} м³/с`],
      [`Пік весни ${M.focal}`, fmt.int(FP.qmax) + ' м³/с', `${fmt.date(FP.qmaxDate)}; сніг до ${fmt.int(FP.snowMax)} см на станціях, MODIS бачив суцільний сніг ${FP.modisDays} ${plUk(FP.modisDays, ['день', 'дні', 'днів'])}`],
      ['Відкрита вода на радарі', s1Peak ? fmt.int(s1Peak.v) + ' км²' : '·', s1Peak ? `найбільше за весну без снігу, ${fmt.date(s1Peak.d)}: вода поза постійними водоймами (VV, поріг Оцу)` : 'радарні знімки Sentinel-1'],
      ['Стік зменшився', fmt.signed((RG.val.q / RG.cal.q - 1) * 100, 0) + '%', `${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)} проти ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}: на ${fmt.num(RG.val.t - RG.cal.t, 1)} °C тепліше, днів зі снігом ${fmt.int(RG.val.snow_days)} замість ${fmt.int(RG.cal.snow_days)} на рік`],
    ],
    mapTitle: `Басейн і сніг MODIS, зима ${M.focal}`,
    mapSub: 'Сніговий покрив щодня з 1 січня до 15 квітня: Terra і Aqua разом, під хмарами показано останній ясний стан не старший за 8 днів. Рамка показує долину, для якої є збільшені знімки.',
    dayLabel: 'День анімації снігу',
    frameRead: (sh, fmt) => (sh ? `сніг ${fmt.pct(sh.snow * 100, 0)} видимої частини, хмари ${fmt.pct(sh.cloud * 100, 0)}` : ''),
    legSnow: 'сніг', legCloud: 'хмари, землі не видно', legGauge: 'гідропост Бурзин', legRiver: 'річки й канали',
    chTitle: `Весна ${M.focal}: сніг і стік`, chSub: 'Частка басейну під снігом (MODIS) і щоденна витрата в Бурзині (IMGW).',
    axSnow: 'під снігом', sScf: 'Сніг MODIS, частка басейну', sQ: 'Витрата в Бурзині', sW: 'Вода на радарі, км²',
    peakMark: 'пік стоку', meltMark: 'сніг зійшов',
    chNote: fmt => `У ${M.focal} році сніг лежав до ${fmt.date(FP.melt)} (останній день, коли MODIS бачив сніг на половині басейну), а пік витрати прийшов ${fmt.date(FP.qmaxDate)}: ${fmt.int(FP.qmax)} м³/с.${s1Peak ? ` Найбільше води поза постійними водоймами радар показав ${fmt.date(s1Peak.d)}: ${fmt.int(s1Peak.v)} км².` : ''} За ${D.snow.lag.n} зим пік приходив у медіані через ${fmt.int(D.snow.lag.median)} ${plUk(D.snow.lag.median, ['день', 'дні', 'днів'])} після сходу снігу.`,
    swTitle: 'Долина до і після', swSub: fmt => 'Знімки Copernicus Sentinel-2 у справжніх кольорах. Повзунок відкриває лівий знімок, кнопка вмикає воду за моделлю випадкового лісу.',
    swMask: 'Вода (випадковий ліс)',
    swBefore: fmt => (D.maps?.swipe ? `До: ${fmt.date(ymd(D.maps.swipe.dateBefore))}` : ''),
    swAfter: fmt => (D.maps?.swipe ? `Після: ${fmt.date(ymd(D.maps.swipe.dateAfter))}` : ''),
    swNote: fmt => {
      const S = D.maps?.swipe; if (!S || !W2 || S.iBefore == null) return '';
      const a = S.iBefore, b = S.iAfter;
      return `Ліворуч ${fmt.date(ymd(S.dateBefore))}: сніг за NDSI на ${fmt.int(W2.snow[a])} км², видно ${fmt.pct(W2.clear[a] * 100, 0)} басейну. Праворуч ${fmt.date(ymd(S.dateAfter))}: випадковий ліс бачить ${fmt.num(tempAt(W2, 'rf', b), 1)} км² тимчасової води, видно ${fmt.pct(W2.clear[b] * 100, 0)} басейну.`;
    },
    findsTitle: 'Що показали моделі', findsSub: 'кожна картка веде на сторінку з розрахунками',
    finds: fmt => [
      { go: 'snow', kicker: 'Сніг', big: fmt.pct(V.terra40.acc * 100, 0), text: `MODIS вгадує, чи лежить сніг на станції, у ${fmt.pct(V.terra40.acc * 100, 0)} ясних днів, але ясно лише в ${fmt.pct(V.terra40.clear_share * 100, 0)} зимових днів. Поріг NDSI 0,4 пропускає ${fmt.pct(V.terra40.omission_thin * 100, 0)} днів з тонким снігом.`, link: 'Сніг →' },
      { go: 'water', kicker: 'Вода на знімках', big: s2Snow ? fmt.int(s2Snow.mndwi) + ' км²' : '·', text: s2Snow ? `Стільки «води» показав MNDWI ${fmt.date(s2Snow.d)}, коли басейн був під снігом: індекс снігу NDSI і індекс води MNDWI для Sentinel-2 одна формула. Модель з темним NIR лишила ${fmt.num(s2Snow.nir, 1)} км².` : 'Оптичні й радарні моделі на тих самих датах.', link: 'Вода на знімках →' },
      { go: 'runoff', kicker: 'Стік', big: `${fmt.int(PC.gr4j.dt_med)} → ${fmt.int(PC.gr4j_cn.dt_med)} дн.`, text: `Сніговий модуль CemaNeige зменшує похибку дати весняного піку з ${fmt.int(PC.gr4j.dt_med)} до ${fmt.int(PC.gr4j_cn.dt_med)} днів (медіана, роки калібрування). Найкраща модель на перевірці: ${uk.ro.m[bestVal]}, KGE ${fmt.num(RM[bestVal].val.kge, 2)}.`, link: 'Стік →' },
      { go: 'runoff', kicker: 'Басейн висихає', big: fmt.signed((RG.coef_val / RG.coef_cal - 1) * 100, 0) + '%', text: `Частка опадів, що стає стоком, упала з ${fmt.num(RG.coef_cal, 2)} до ${fmt.num(RG.coef_val, 2)}. Тому всі моделі, навчені на ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}, завищують стік останніх років.`, link: 'Стік →' },
    ],
  },
  sn: {
    wTitle: y => `Зима ${y - 1}/${String(y).slice(2)}: сніг на супутнику, у моделі і на станціях`,
    wSub: 'Частка басейну під снігом за MODIS (поріг NDSI 0,1, хмарні дні заповнено й інтерпольовано), частка снігового покриву моделі CemaNeige і середня висота снігу на станціях IMGW.',
    yearPick: 'Обрати зиму',
    axSnow: 'см', axShare: 'частка басейну',
    sScf: 'MODIS: частка під снігом', sScfm: 'CemaNeige: покрив моделі', sSnow: 'Станції: висота снігу',
    mMelt: 'сніг зійшов', mPeak: 'пік стоку',
    wNote: (r, fmt) => `Найбільша середня висота снігу на станціях ${fmt.num(r.snowMax, 0)} см, днів зі снігом ${r.snowDays}, MODIS бачив сніг на половині басейну й більше ${r.modisDays} ${plUk(r.modisDays, ['день', 'дні', 'днів'])}. Весняний пік у Бурзині ${fmt.int(r.qmax)} м³/с (${fmt.date(r.qmaxDate)}).${r.melt ? ` Останній день зі снігом на половині басейну за MODIS: ${fmt.date(r.melt)}${r.meltStation ? `, за станціями: ${fmt.date(r.meltStation)}` : ''}.` : ''}`,
    vTitle: 'MODIS проти станцій: чи лежить сніг',
    vSub: fmt => `${fmt.int(D.snow.nObs)} станціо-днів на ${D.snow.nStations} станціях IMGW, ${M.winters} зим. Сніг на станції: висота від 1 см. MODIS: піксель 500 м над станцією, лише ясні дні.`,
    vCols: ['Датчик і поріг', 'Ясних днів', 'Точність', 'Пропущений сніг', 'Хибний сніг', 'Пропущено тонкого снігу (< 5 см)'],
    vRow: { terra40: 'Terra, NDSI ≥ 0,4', terra10: 'Terra, NDSI ≥ 0,1', aqua40: 'Aqua, NDSI ≥ 0,4', aqua10: 'Aqua, NDSI ≥ 0,1', comb40: 'Terra і Aqua разом, 0,4', comb10: 'Terra і Aqua разом, 0,1',
      gf40: 'Разом із заповненням хмар, 0,4', gf10: 'Разом із заповненням хмар, 0,1' },
    vNote: fmt => `Головна межа MODIS узимку: хмари. Terra бачить землю над станцією лише в ${fmt.pct(V.terra40.clear_share * 100, 0)} днів, обидва супутники разом у ${fmt.pct(V.comb40.clear_share * 100, 0)}. Поріг 0,4 дає менше хибного снігу (${fmt.pct(V.terra40.commission * 100, 1)} проти ${fmt.pct(V.terra10.commission * 100, 1)}), а 0,1 краще ловить тонкий сніг (пропущено ${fmt.pct(V.terra10.omission_thin * 100, 0)} проти ${fmt.pct(V.terra40.omission_thin * 100, 0)}).${D.snow.validGf.gf40 ? ` Заповнення хмарних днів сусідніми ясними (зими ${M.focal} і 2024) піднімає частку днів з відповіддю до ${fmt.pct(D.snow.validGf.gf40.clear_share * 100, 0)} ціною точності ${fmt.pct(D.snow.validGf.gf40.acc * 100, 1)}.` : ''}`,
    cTitle: 'Сніг зими і весняний пік', cSub: 'Кожна точка: зима. Найбільша середня висота снігу на станціях і найбільша витрата в Бурзині з лютого по травень.',
    cX: 'висота снігу, см', cY: 'пік витрати, м³/с', cOld: `зими до 2013`, cNew: 'зими з 2014',
    rTitle: 'Що краще підказує пік', rSub: 'Рангова кореляція Спірмена з піком витрати, 25 зим (рубіновий: p < 0,05).',
    pred: { snowMax: 'Висота снігу (станції)', sweMax: 'Запас води в снігу (модель)', snowDays: 'Дні зі снігом (станції)', modisDays: 'Дні суцільного снігу (MODIS)' },
    rNote: (fmt, rows) => `Найтісніше з піком пов’язана ознака «${uk.sn.pred[rows[0].k].toLowerCase()}» (ρ = ${fmt.num(rows[0].rho_max, 2)}). Дні суцільного снігу за MODIS дають ρ = ${fmt.num(D.snow.corr.modisDays.rho_max, 2)}: супутник добре бачить, чи є сніг, але не скільки в ньому води. ${lowSnowFlood ? `Але великі повені бувають і після малосніжних зим: ${lowSnowFlood.n} ${plUk(lowSnowFlood.n, ['зима', 'зими', 'зим'])} зі снігом нижче медіани мали пік вище медіани, найбільший ${fmt.int(lowSnowFlood.qmax)} м³/с у ${lowSnowFlood.y} році після снігу до ${fmt.int(lowSnowFlood.snowMax)} см.` : ''}`,
    mTitle: 'Модель снігу CemaNeige проти MODIS',
    mSub: 'Частка снігового покриву моделі порівнюється з MODIS з листопада по травень.',
    mKv: fmt => [
      ['Кореляція з MODIS', fmt.num(D.snow.cn.r, 2), `калібрування лише на стоці`],
      ['З MODIS у калібруванні', fmt.num(D.snow.cnModis.r, 2), `75% стік, 25% сніговий покрив`],
      ['Коефіцієнт танення', `${fmt.num(D.runoff.params.gr4j_cn.x[5], 1)} → ${fmt.num(D.runoff.params.gr4j_cn_modis.x[5], 1)}`, 'мм за добу на 1 °C, без MODIS і з MODIS'],
      ['Різниця дат сходу снігу', fmt.int(D.snow.meltDiffMed) + ' дн.', 'медіана, модель проти MODIS'],
    ],
    mNote: fmt => `Без супутника модель підбирає танення так, щоб влучити в стік, і отримує ${fmt.num(D.runoff.params.gr4j_cn.x[5], 1)} мм на градус за добу, більше за звичні значення для рівнин. Коли в калібрування додано сніговий покрив MODIS, коефіцієнт стає ${fmt.num(D.runoff.params.gr4j_cn_modis.x[5], 1)}: сніг у моделі тане в реалістичному темпі, хоча загальна точність стоку майже не змінюється.`,
  },
  wt: {
    sensor: 'Супутник', datePick: 'Дата знімка', bands: 'Кольори', bandTc: 'Справжні', bandFc: 'SWIR, NIR, червоний', modelPick: 'Модель води',
    agree: 'Згода моделей', agreeFew: 'воду бачить одна модель', agreeAll: 'воду бачать усі',
    legSnow: 'сніг (NDSI)', legCloud: 'хмари й тіні', legNoData: 'немає даних',
    mapTitle: 'Долина Бебжі: вода за моделями', mapSub: 'Знімок обраної дати і вода за обраною моделлю або кількість моделей, що бачать воду в пікселі. Сітка 40 м, таблиця рахує весь басейн.',
    imgAlt: (s, d) => `${s === 's2' ? 'Знімок Sentinel-2' : 'Радарний знімок Sentinel-1 (VV)'} ${d}`,
    colModel: 'Модель', colTemp: 'Тимчасова вода, км²', colAll: 'Уся вода, км²',
    dateNote: (s, W, i, fmt) => (i < 0 || !W ? '' : s === 's2'
      ? `Видно ${fmt.pct(W.clear[i] * 100, 0)} басейну, решту закрили хмари й тіні. Сніг за NDSI: ${fmt.num(W.snow[i], 0)} км². Тимчасова вода: поза постійними водоймами JRC.${W.models.rf?.basin[i] == null ? ' Випадковий ліс цього дня не вчився: відкритої води для прикладів майже не було.' : ''}`
      : `Прохід ${W.pass[i] === 'ascending' ? 'висхідний' : 'низхідний'}, орбіта ${W.orbit[i]}, ${W.platform[i]}. Знімок покриває ${fmt.pct(W.cover[i] * 100, 0)} басейну.${W.scf?.[i] != null ? ` Сніг за MODIS (із заповненням хмар) цього дня на ${fmt.pct(W.scf[i] * 100, 0)} басейну.` : ''}`),
    level: 'Рівень у Бурзині, см',
    tsTitle: s => `Площа тимчасової води за весну ${M.focal}: ${s === 's2' ? 'Sentinel-2' : 'Sentinel-1'}`,
    tsSub: s => (s === 's2' ? 'Дати, коли видно щонайменше 60% басейну, а сніг лежить менше ніж на 20% видимої частини. Тимчасова вода: поза постійними водоймами JRC.' : 'Проходи, що покривають щонайменше 90% басейну, коли сніг за MODIS лежить менше ніж на 20% басейну. Тимчасова вода: поза постійними водоймами JRC.'),
    tsNote: (s, fmt) => (s === 's2'
      ? `Хмари забирають більшість дат: з ${s2All.length} знімків весни ${M.focal} року хоча б половину басейну відкрили ${s2Half}, а без снігу з них лише ${s2DryHalf}. Повінь оптика бачить уривками, тому для моніторингу потрібен радар.`
      : (s1Peak && s1Min ? `Радар бачить крізь хмари: узимку під кригою й сухим снігом відкритої води майже немає (${fmt.num(s1Min.v, 1)} км² ${fmt.date(s1Min.d)}), після сходу снігу щонайбільше ${fmt.num(s1Peak.v, 1)} км² (${fmt.date(s1Peak.d)}). Проходи зі снігом тут не показано: мокрий сніг радар бачить як воду (пастка 5).` : '')),
    qTitle: s => `Якість моделей: ${s === 's2' ? 'Sentinel-2' : 'Sentinel-1'}`,
    qSub: s => (s === 's2'
      ? 'Середнє за датами весни. Постійна вода: JRC від 90% років і клас води WorldCover, лише відкрита (без снігу на дату). Стабільна суша: JRC 0%, HAND від 5 м, будь-який покрив WorldCover, крім води й боліт, зокрема поля під снігом. Перевірка на блоках 1 км, на яких випадковий ліс не вчився.'
      : 'Середнє за проходами весни. Постійна вода: JRC від 90% років і клас води WorldCover, зокрема під кригою. Стабільна суша: JRC 0%, HAND від 5 м, ліс або забудова. Перевірка на половині блоків 1 км.'),
    qCols: s => (s === 's2' ? ['Модель', 'Знайдено постійної води', 'Хибна вода на суші', 'Частка «води» на снігу', 'Згода з іншими (IoU)']
      : ['Модель', 'Знайдено постійної води', 'Хибна вода на суші', 'Частка води на снігу MODIS', 'Зв’язок з рівнем (ρ)', 'Згода з іншими (IoU)']),
    desc: { ndwi: 'зелений проти ближнього ІЧ (McFeeters)', mndwi: 'зелений проти SWIR (Xu); та сама формула, що й NDSI', mndwi_otsu: 'поріг Оцу на заплаві для кожної дати', awei: 'зважена сума смуг (Feyisa)',
      scl: 'класифікація ESA у продукті L2A', mndwi_nir: 'MNDWI > 0 і NIR < 0,15: сніг відсіюється', rf: 'вчиться щодня на відкритій постійній воді JRC і стабільній суші',
      vv_fixed: 'поріг з літератури', vv_otsu: 'поріг Оцу на заплаві (−26 ... −14 дБ)', vh_fixed: 'крос-поляризація', change: 'падіння VV на 3 дБ щодо сухої осені' },
    qNote: (s, fmt, qual) => {
      const g = k => qv(qual, k), p = v => fmt.pct(v * 100, 0), f1 = v => fmt.num(v * 100, 1) + '%';
      if (s === 's2') {
        return `Індекси з порогом 0 знаходять майже всю постійну воду (MNDWI ${p(g('mndwi').recall)}, AWEIsh ${p(g('awei').recall)}), але бачать воду й на засніженій суші: хибної води ${f1(g('mndwi').fa)} і ${f1(g('awei').fa)}. Класифікація Sen2Cor і MNDWI з темним NIR обережні (хибної води ${f1(g('scl').fa)} і ${f1(g('mndwi_nir').fa)}), але пропускають ${p(1 - g('scl').recall)} і ${p(1 - g('mndwi_nir').recall)} постійної води. Випадковий ліс найкращий на еталоні (${p(g('rf').recall)} і ${f1(g('rf').fa)}), бо еталон того самого типу, що й його приклади.${SH && shAt >= 0 ? ` Його слабке місце хмари: ${fmt.date(ymd(SH.date))} він показав ${fmt.num(tempAt(W2, 'rf', shAt), 1)} км² тимчасової води проти ${fmt.num(tempAt(W2, 'mndwi_nir', shAt), 1)} км² у MNDWI з темним NIR, і ${p(SH.nearOnly)} води, яку в долині бачить лише ліс, лежить не далі ${SH.distM} м від хмар і їхніх тіней (серед усіх ясних пікселів долини таких ${p(SH.nearAll)}).` : ''} Зв’язок з рівнем для Sentinel-2 не рахуємо: знімків, що відкривають від 85% басейну, лише ${s2Clear85}.`;
      }
      return `Поріг Оцу на заплаві знаходить найбільше постійної води (${p(g('vv_otsu').recall)}) і найтісніше пов’язаний з рівнем у Бурзині (ρ = ${fmt.num(g('vv_otsu').rho, 2)}). Але ${p(g('vv_otsu').snow)} його «води» за весну лежить там, де MODIS бачить сніг (пастка 5 про мокрий сніг). Модель змін за задумом не бачить постійної води, бо в осінньому еталоні вона теж вода (знайдено ${p(g('change').recall)}), а ${p(g('change').snow)} її площі лежить на снігу.`;
    },
    traps: fmt => [
      ['Пастка 1: сніг виглядає як вода', s2Snow ? `NDSI для Sentinel-2 рахують за тими самими смугами, що й MNDWI. ${fmt.date(s2Snow.d)} MNDWI показав ${fmt.int(s2Snow.mndwi)} км² «води», з них ${fmt.int(s2Snow.mndwiSnow)} км² на снігу. Додатковий поріг темного NIR лишив ${fmt.num(s2Snow.nir, 1)} км²${s2Snow.rf != null ? `, випадковий ліс ${fmt.num(s2Snow.rf, 1)} км²` : ''}.` : 'Індекс снігу NDSI і індекс води MNDWI для Sentinel-2 одна формула.'],
      ['Пастка 2: модель вивчила не те', NV ? `Перша версія випадкового лісу брала за приклади води постійні водойми JRC, але ${fmt.date(ymd(NV.date))} вони були під кригою й снігом. Ліс вивчив, що сніг це вода, і показав ${fmt.int(NV.rf)} км² тимчасової «води» при ${fmt.int(NV.snow)} км² снігу. На еталонних пікселях усе виглядало добре: знайдено ${fmt.pct(NV.recall * 100, 0)} постійної води, хибної води на суші ${fmt.num(NV.fa * 100, 1)}%, бо еталон помилявся так само, як модель. ${NV.rfNew != null ? `Коли водою вважали лише відкриту воду, а сушею будь-яку стабільну сушу, зокрема поля під снігом, лишилося ${fmt.num(NV.rfNew, 1)} км².` : 'Коли водою вважали лише відкриту воду, ліс цього дня вже не вчився: відкритої води для прикладів майже не було.'}` : 'Мітки для навчання беруть з карти постійної води, але взимку вона під кригою й снігом.'],
      ['Пастка 3: хмари саме під час повені', s2Week ? `За лютий-травень ${M.focal} року Sentinel-2 знімав басейн ${s2All.length} ${plUk(s2All.length, ['раз', 'рази', 'разів'])}, але хоча б половину басейну без хмар відкрили лише ${s2Half} ${plUk(s2Half, ['знімок', 'знімки', 'знімків'])}. У тиждень навколо піку витрати (три дні до і після) знімків було ${s2Week.n}, найкращий відкрив ${fmt.pct(s2Week.best * 100, 0)} басейну. Радар Sentinel-1 знімає крізь хмари кожні кілька днів.` : 'Оптичні знімки відкривають басейн лише між хмарами. Радар Sentinel-1 знімає крізь хмари кожні кілька днів.'],
      ['Пастка 4: поріг Оцу на всьому знімку', W1 ? `Коли води мало, Оцу ділить не воду й сушу, а ліс і поля: поріг по всьому басейну опиняється в середньому на ${fmt.num(avg((W1.otsuGlobal || []).filter(Number.isFinite)), 1)} дБ і дає ${fmt.int(avg((W1.otsuGlobalKm2 || []).filter(Number.isFinite)))} км² «води». Тому поріг шукаємо лише на заплаві й у межах −26 ... −14 дБ.` : 'Поріг Оцу по всьому басейну ділить ліс і поля, а не воду й сушу.'],
      ['Пастка 5: мокрий сніг для радара', WET ? `${fmt.date(ymd(WET.date))} о ${WET.time}, коли вдень потеплішало до ${fmt.num(WET.tmax, 1)} °C, поріг Оцу показав ${fmt.int(WET.otsu)} км² «води»${WET.change != null ? `, модель змін ${fmt.int(WET.change)} км²` : ''}, хоча сніг за MODIS лежав на ${fmt.pct(WET.scf * 100, 0)} басейну. Мокрий сніг поглинає радарний сигнал так само, як гладка вода.${WET.morning ? ` Ранковий прохід ${fmt.date(ymd(WET.morning.date))} о ${WET.morning.time}, після нічного морозу до ${fmt.num(WET.morning.tmin, 1)} °C: ${fmt.num(WET.morning.otsu, 1)} км².` : ''}` : 'Мокрий сніг під час відлиги темнішає на радарі й схожий на воду.'],
      ['Пастка 6: повінь серед трави', s1Peak && sat ? `Навіть після сходу снігу радар бачив щонайбільше ${fmt.int(s1Peak.v)} км² відкритої води поза постійними водоймами (${fmt.date(s1Peak.d)}), хоча низин до 2 м над руслом у басейні ${fmt.int(W1.zones.low)} км². Найімовірніше, вода стоїть серед осоки й очерету, де її погано бачать і оптика, і радар C-діапазону. Тому площа води на радарі слабко пов’язана з витратою: ρ = ${fmt.num(sat.fits.vv_otsu.rho, 2)} на ${fmt.int(sat.fits.vv_otsu.n)} проходах ${sat.years[0]}-${sat.years[sat.years.length - 1]} років.` : 'Вода серед осоки й очерету для оптики й радара C-діапазону майже невидима.'],
    ],
  },
  ro: {
    hTitle: y => `Гідрограф ${y - 1}/${String(y).slice(2)}: факт і моделі`,
    hSubCal: 'Рік калібрування: моделі бачили ці дані (бустинг показано в перевірці «залиш один рік»).',
    hSubVal: 'Рік перевірки: моделі цих даних не бачили.',
    yearPick: 'Обрати рік', obs: 'Факт (IMGW)', scf: 'Сніг MODIS', peakMark: 'пік факту',
    m: { clim: 'Кліматологія', gr4j: 'GR4J без снігу', gr4j_cn: 'GR4J + CemaNeige', gr4j_cn_modis: 'GR4J + CemaNeige + MODIS', gbm: 'Бустинг на погоді', gbm_modis: 'Бустинг + MODIS' },
    mDesc: { clim: 'середній стік цього дня року', gr4j: 'концептуальна модель, опади йдуть у стік одразу', gr4j_cn: 'сніг накопичується й тане за температурою', gr4j_cn_modis: 'калібрування також на сніговому покриві MODIS',
      gbm: 'дерева рішень на сумах опадів і температур', gbm_modis: 'ще й частка снігу MODIS і її зміна' },
    pkCols: ['Модель', 'Пік моделі, м³/с', 'Похибка піку', 'Зсув дати, днів'],
    pkNote: (pk, fmt) => `Фактичний пік ${fmt.int(pk.obs * M.basinKm2 / 86.4)} м³/с ${fmt.date(pk.obs_date)}. Від’ємний зсув: модель дає пік раніше.`,
    mTitle: 'Метрики моделей', mSub: 'KGE і NSE: 1 означає ідеальний збіг. Весна: лютий ... травень. Піки: медіана абсолютних похибок за роками калібрування / перевірки.',
    mCols: ['Модель', 'KGE калібр.', 'KGE перевірка', 'NSE весни, калібр.', 'NSE весни, перевірка', 'Похибка дати піку, дн.', 'Похибка піку'],
    mNote: fmt => `Сніговий модуль робить весну правильною: на роках калібрування NSE весни зростає з ${fmt.num(RM.gr4j.cal_spring.nse, 2)} до ${fmt.num(RM.gr4j_cn.cal_spring.nse, 2)}, похибка дати піку з ${fmt.int(PC.gr4j.dt_med)} до ${fmt.int(PC.gr4j_cn.dt_med)} днів. Сніг MODIS додає бустингу точності навесні (NSE весни на перевірці ${fmt.num(RM.gbm.val_spring.nse, 2)} → ${fmt.num(RM.gbm_modis.val_spring.nse, 2)}). Але на роках перевірки всі моделі завищують стік на ${fmt.int((Math.min(...RUNOFF.map(k => RM[k].val.beta)) - 1) * 100)}-${fmt.int((Math.max(...RUNOFF.map(k => RM[k].val.beta)) - 1) * 100)}%: басейн змінився.`,
    dTitle: 'Басейн висихає', dSub: 'Середні за періодами калібрування і перевірки',
    dCols: ['Показник', `${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}`, `${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)}`],
    dKv: fmt => [
      ['Витрата в Бурзині', fmt.num(RG.cal.q, 1) + ' м³/с', fmt.num(RG.val.q, 1) + ' м³/с'],
      ['Опади', fmt.int(RG.cal.p) + ' мм', fmt.int(RG.val.p) + ' мм'],
      ['Температура', fmt.num(RG.cal.t, 1) + ' °C', fmt.num(RG.val.t, 1) + ' °C'],
      ['Днів зі снігом на рік', fmt.int(RG.cal.snow_days), fmt.int(RG.val.snow_days)],
      ['Потенційне випаровування (Oudin)', fmt.int(RG.cal.pet) + ' мм', fmt.int(RG.val.pet) + ' мм'],
      ['Частка опадів у стоці', fmt.num(RG.coef_cal, 2), fmt.num(RG.coef_val, 2)],
    ],
    dNote: fmt => `Опадів стало менше на ${fmt.int((1 - RG.val.p / RG.cal.p) * 100)}%, а стоку на ${fmt.int((1 - RG.val.q / RG.cal.q) * 100)}%: тепліше на ${fmt.num(RG.val.t - RG.cal.t, 1)} °C, днів зі снігом на ${fmt.int((1 - RG.val.snow_days / RG.cal.snow_days) * 100)}% менше, потенційне випаровування за Oudin більше на ${fmt.int((RG.val.pet / RG.cal.pet - 1) * 100)}%. Моделі, навчені на минулому десятилітті, тут переоцінюють стік. Для прогнозів їх треба перекалібровувати на свіжих роках.`,
    pTitle: 'Параметри GR4J і CemaNeige', pSub: 'Підібрані differential evolution на KGE стоку',
    pKv: fmt => {
      const a = D.runoff.params.gr4j_cn.x, b = D.runoff.params.gr4j_cn_modis.x;
      return [['X1, ємність ґрунту', `${fmt.int(a[0])} / ${fmt.int(b[0])} мм`], ['X3, ємність руслового сховища', `${fmt.int(a[2])} / ${fmt.int(b[2])} мм`],
        ['X4, гідрограф', `${fmt.num(a[3], 1)} / ${fmt.num(b[3], 1)} дн.`], ['Kf, танення', `${fmt.num(a[5], 1)} / ${fmt.num(b[5], 1)} мм/°C`]];
    },
    pNote: fmt => 'Перше число: калібрування лише на стоці, друге: зі сніговим покривом MODIS. Повільний гідрограф (X4 у кілька днів) відбиває великі болота й озера басейну.',
    sTitle: 'Супутниковий витратомір', sSub: fmt => `Площа тимчасової води на радарних знімках Sentinel-1 проти витрати в Бурзині в той самий день, весни ${sat ? sat.years[0] + '-' + sat.years[sat.years.length - 1] : ''}.`,
    sX: 'вода на знімку, км²', sY: 'витрата, м³/с',
    sFit: (f, fmt) => `ρ зі стоком; похибка «залиш рік» ${fmt.int(f.loyo_mape)}% (медіана), ${f.n} знімків`,
    sNote: (fmt, k, f) => `Витратомір із супутника тут не спрацював. Найкраща радарна модель («${uk.wm[k]}») пов’язана зі стоком лише на ρ = ${fmt.num(f.rho, 2)}, а коли рік не брав участі в підборі кривої, медіанна похибка витрати ${fmt.int(f.loyo_mape)}% і крива не краща за середнє (NSE логарифмів ${fmt.num(f.loyo_nse_log, 2)}). Найімовірніше, повінь Бебжі розливається серед осоки й очерету, де радар C-діапазону не бачить відкритої води, а взимку воду ховає крига. Радар корисний для карти розливу, але не замінить гідропост.`,
  },
  m: {
    srcTitle: 'Джерела даних', srcSub: 'Усі відкриті, з вільним використанням за умови посилання',
    cols: ['Дані', 'Що взято', 'Період і роздільність', 'Ліцензія'],
    src: fmt => [
      ['IMGW-PIB, щоденні гідрологічні дані', `рівень і витрата води на постах басейну Бебжі (код річки MPHP 262), льодові явища`, `листопад 2000 ... жовтень 2025, ${D.map.gauges.length} постів з витратою`, 'відкриті дані IMGW-PIB (Źródłem pochodzenia danych jest IMGW-PIB)'],
      ['IMGW-PIB, щоденні метеодані', `температура (${M.nT} станцій), опади (${M.nP}), висота снігу (${M.nSnow}), запас води в снігу на синоптичних станціях`, '2000 ... 2025', 'відкриті дані IMGW-PIB'],
      ['MODIS MOD10A1 і MYD10A1, колекція 6.1', 'NDSI Snow Cover, Terra і Aqua', `${M.winters} зим, листопад ... травень, 500 м, ${fmt.int(M.modisImages)} знімків`, 'NASA NSIDC DAAC, вільне використання; через Microsoft Planetary Computer'],
      ['Copernicus Sentinel-2 L2A', 'смуги B2, B3, B4, B8, B11, B12 і класифікація SCL', `лютий ... травень ${M.focal}, 20 м`, 'Copernicus, вільне використання з посиланням'],
      ['Copernicus Sentinel-1 RTC', 'гамма-нуль VV і VH, рельєфна корекція', `весни 2017-2025, 20 і 40 м`, 'Copernicus; обробка RTC: Microsoft Planetary Computer'],
      ['Copernicus DEM GLO-30, JRC Global Surface Water, ESA WorldCover 2021', 'рельєф для межі басейну й HAND, частота води 1984-2021, класи покриву', '30 м, 10 м', 'Copernicus; CC BY 4.0'],
      ['OpenStreetMap (Geofabrik)', 'річки й канали для впалювання в рельєф і карти', 'стан грудня 2026', '© учасники OpenStreetMap, ODbL'],
      ['GeoNames', 'координати станцій, яких уже немає в API IMGW', '', 'CC BY 4.0'],
    ],
    stepsTitle: 'Кроки',
    steps: fmt => [
      ['GitHub Actions.', 'Мережа сесії до IMGW, Planetary Computer і Geofabrik закрита, тож дані збирає workflow flood-data.yml: кожна зима MODIS, весна Sentinel і набір IMGW окремою задачею, сирі вибірки комітяться в репозиторій.'],
      ['Межа басейну.', `Рельєф Copernicus 60 м, річки OSM впалено на 5 м, каналізовану Нетту і Бистрий канал на 15 м (без них озера Августова відтікали б повз Бебжу), заповнення западин, напрямки стоку D8 (pysheds). Площа до Бурзина ${fmt.int(M.basinKm2)} км², разом із замкненими западинами всередині.`],
      ['Погода басейну.', 'Щодня середнє по клітинках 5 км: зважування оберненою відстанню до шести найближчих станцій (опади до 40 км, температура до 80 км). Потенційне випаровування за Oudin.'],
      ['Сніг MODIS.', 'Terra і Aqua разом (сніг, якщо його бачить хоч один), хмарні дні заповнюються станом сусідніх ясних днів до трьох днів, для ряду по басейну беруться дні, коли ясно щонайменше 50%, і лінійна інтерполяція до 10 днів.'],
      ['Вода на знімках.', 'Sentinel-2 і Sentinel-1 на сітці 20 м (UTM 34N), моделі для кожної дати; площі за зонами (постійна вода JRC, тимчасова, HAND < 2 м). Половина блоків 1 км шаховим порядком іде на навчання випадкового лісу, друга половина на перевірку всіх моделей: чи знаходять вони постійну воду і чи не бачать воду на стабільній суші. Задачі на кожен проміжок дат ідуть паралельно, підписи доступу до знімків оновлюються перед кожним читанням.'],
      ['Моделі стоку.', `GR4J і CemaNeige за схемою airGR (власний код), калібрування differential evolution на KGE за ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}; бустинг HistGradientBoosting на log стоку з перевіркою «залиш один рік»; перевірка ${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)}.`],
    ],
    cavTitle: 'Застереження',
    caveats: fmt => [
      'Межа басейну в пласкій долині залежить від того, як провести канали; площі підбасейнів перевірено на постах IMGW за питомим стоком.',
      'MODIS у зимові місяці закритий хмарами більшість днів; заповнення хмар зменшує точність.',
      'Оптичні знімки в березні 2021 року відкривали лише частину басейну; площі води на неповних знімках не порівнюються з повними.',
      'Під лісом і очеретом вода невидима і для оптики, і для радара C-діапазону; площі показують відкриту воду.',
      'Метеостанцій з температурою в басейні мало, тому температура басейну згладжена.',
      'Щоденні гідрологічні дані IMGW за 2023-2025 гідрологічні роки опубліковано одним файлом на рік замість помісячних і в інших форматах (крапка з комою, лапки навколо рядків); скрипт читає всі варіанти.',
    ],
    fTitle: 'Формули',
    formulas: [
      ['NDWI', 'NDWI = (B3 − B8) / (B3 + B8)', 'McFeeters (1996): вода, якщо більше 0.'],
      ['MNDWI і NDSI', 'MNDWI = NDSI = (B3 − B11) / (B3 + B11)', 'Xu (2006); для Sentinel-2 це та сама формула, що й індекс снігу.'],
      ['AWEIsh', 'AWEI = B2 + 2,5·B3 − 1,5·(B8 + B11) − 0,25·B12', 'Feyisa et al. (2014): вода, якщо більше 0.'],
      ['Радар', 'σ⁰ (дБ) = 10·log10(γ⁰); вода: VV < −18 дБ', 'Гладка водна поверхня відбиває сигнал убік і темніє.'],
      ['KGE', 'KGE = 1 − √((r − 1)² + (α − 1)² + (β − 1)²)', 'Gupta et al. (2009): r кореляція, α відношення мінливості, β відношення середніх.'],
      ['NSE', 'NSE = 1 − Σ(Q_мод − Q_факт)² / Σ(Q_факт − Q̄_факт)²', 'Nash і Sutcliffe (1970): 0 означає точність кліматології середнього.'],
      ['CemaNeige', 'танення = (0,9·G/G_пор + 0,1)·min(G, Kf·T), коли тепловий стан снігу 0 і T > 0', 'Valéry et al. (2014); G запас води в снігу.'],
    ],
    filesTitle: 'Файли', filesSub: 'CSV з усіма рядами й метриками демо',
    fDaily: 'Щоденні ряди 2000-2025', fRunoff: 'Метрики моделей стоку', fWater: 'Моделі води за датами', fSnow: 'Перевірка MODIS', fWinters: 'Зими: сніг і повінь',
    codeTitle: 'Код Python: вода в долині з Sentinel-1', codeNote: 'Те саме, що робить задача s1 у flood-data.yml, для одного вікна. Дані:',
  },
  demo: 'Демо', nextPage: 'Далі',
  copyCode: 'Копіювати', copiedCode: 'Скопійовано', downloaded: 'Файл завантажено',
  files: 'Файли', cta: 'Обговорити задачу', ctaLong: 'Таке дослідження для вас',
  ctaSide: 'Повені й вода', ctaSideText: 'Зберу супутникові й відкриті дані для вашого басейну, побудую моделі снігу, води й стоку і покажу, яка з них працює.', ctaSideButton: 'Обговорити',
  ctaTitle: 'Повені, сніг і супутники',
  ctaText: 'Карти затоплення з радара, моніторинг снігу, моделі стоку для громад і водного господарства: допоможу зібрати дані, порівняти моделі й показати результат картою та зрозумілими числами. Методику можна перенести на українські річки, де гідрологічні ряди закриті: супутник бачить усе.',
  foot: 'Аналітика даних для бізнесу, держсектору і громад',
  dataNote: `Дані: IMGW-PIB, NASA MODIS (NSIDC), містить модифіковані дані Copernicus Sentinel (2017-2025) через Microsoft Planetary Computer, Copernicus DEM, JRC Global Surface Water, ESA WorldCover, © учасники OpenStreetMap (ODbL), GeoNames. Знімок ${dmy(M.snapshot)}. Розрахунки Belyakov Consult.`,
  close: 'Закрити', menu: 'Меню', language: 'Мова', copied: 'Посилання скопійовано', link: 'Посилання',
  leadMsg: page => `Демо: весняна повінь Бебжі, моделі снігу, води й стоку. Переглядав(ла): ${page}.`,
  lead: {
    title: 'Обговорити дослідження', subject: 'Заявка з демо весняної повені',
    text: 'Опишіть басейн і питання: повені, сніг, моніторинг затоплень чи прогноз стоку. Відповім і запропоную, з чого почати.',
    name: 'Ім’я', email: 'Email', org: 'Організація', orgHint: '(необов’язково)', message: 'Задача', messagePh: 'Наприклад: карта затоплень громади з радара, оцінка снігу в басейні, модель стоку',
    send: 'Надіслати', sending: 'Надсилаю…', ok: 'Дякую! Заявку отримано, відповім найближчим часом.', fail: 'Не вдалося надіслати. Спробуйте ще раз або напишіть на пошту з сайту.',
    note: 'Дані з форми потрапляють лише до Belyakov Consult і не передаються третім особам.',
  },
};

const en = {
  locale: 'en-GB', dec: '.', mln: 'million', thou: 'thousand', thouHa: 'thousand ha', haShort: 'ha',
  dateFmt: (y, m, d) => `${d} ${MON_EN[m - 1]} ${y}`,
  monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  m3s: 'm³/s', km2: 'km²', cm: 'cm', loading: 'Loading data…', play: 'Play', pause: 'Pause',
  demoName: 'Biebrza spring flood: snow, water and runoff models',
  navCaption: 'Study',
  nav: { overview: 'The flood', snow: 'Snow', water: 'Water in images', runoff: 'Runoff', method: 'Data and methods' },
  kickers: {
    overview: `Biebrza, Poland • ${M.winters} winters • MODIS, Sentinel-1, Sentinel-2, IMGW`,
    snow: 'MODIS Terra and Aqua • IMGW stations • CemaNeige model',
    water: `Copernicus Sentinel-2 and Sentinel-1 • spring ${M.focal}`,
    runoff: `Burzyn gauge • ${M.cal[0].slice(0, 4)}-${M.val[1].slice(0, 4)}`,
    method: 'Sources, steps, formulas, files',
  },
  titles: {
    overview: 'How snow becomes a flood: the Biebrza in satellite and open data',
    snow: 'Snow: what the satellite sees, what stations measure and what a model computes',
    water: 'Water in images: seven optical and four radar models',
    runoff: 'Runoff: six models of the spring flood and a basin that is drying out',
    method: 'Data and methods',
  },
  leads: {
    overview: fmt => `The Biebrza in north-east Poland lives by its spring flood: snow melts, water spreads over one of the largest floodplains in Europe and drains to the Narew. Here three groups of models are compared on open data for ${M.winters} winters: snow (MODIS, Sentinel-2, the CemaNeige model), water in images (Sentinel-2 and Sentinel-1 radar) and runoff at the Burzyn gauge (from climatology to gradient boosting with satellite snow).`,
    snow: fmt => 'MODIS has imaged the basin twice a day since 2000, but it sees the ground only between clouds. We check it against snow depth at IMGW stations, compare it with the CemaNeige model and see how far the winter’s snow hints at the coming spring flood.',
    water: fmt => `Seven optical water models (indices, thresholds, ESA classification, random forest) and four radar ones (thresholds, Otsu, change detection) on the same dates of spring ${M.focal}. We compare areas, agreement between models, checks on permanent water and land, and the link with the water level at the gauge.`,
    runoff: fmt => `Six models of daily Biebrza discharge at Burzyn: from the day-of-year average to the conceptual GR4J model with a snow module and gradient boosting on weather and satellite snow. Calibration ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}, validation ${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)}.`,
    method: fmt => 'Where the data come from, how the basin boundary and series were built, model and metric formulas, caveats. All series can be downloaded as CSV, and code for reading radar images is below.',
  },
  aoiLabel: 'Valley: zoomed images',
  gaugeName: g => g.name.replace(/(^|\s)(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase()),
  swipeLabel: 'Before and after slider position',
  wm: { ndwi: 'NDWI > 0', mndwi: 'MNDWI > 0', mndwi_otsu: 'MNDWI, Otsu threshold', awei: 'AWEIsh > 0', scl: 'Sen2Cor water class', mndwi_nir: 'MNDWI and dark NIR', rf: 'Random forest',
    vv_fixed: 'VV < −18 dB', vv_otsu: 'VV, Otsu threshold', vh_fixed: 'VH < −24 dB', change: 'VV change' },
  ov: {
    kpis: fmt => [
      ['Basin above Burzyn', fmt.int(M.basinKm2) + ' km²', `boundary from Copernicus terrain with OpenStreetMap channels; mean discharge ${fmt.num(M.qMean, 1)} m³/s`],
      [`Peak of spring ${M.focal}`, fmt.int(FP.qmax) + ' m³/s', `${fmt.date(FP.qmaxDate)}; up to ${fmt.int(FP.snowMax)} cm of snow at stations, MODIS saw complete snow cover on ${FP.modisDays} days`],
      ['Open water on radar', s1Peak ? fmt.int(s1Peak.v) + ' km²' : '·', s1Peak ? `the most in a snow-free spring image, ${fmt.date(s1Peak.d)}: water outside permanent water bodies (VV, Otsu threshold)` : 'Sentinel-1 radar images'],
      ['Runoff fell', fmt.signed((RG.val.q / RG.cal.q - 1) * 100, 0) + '%', `${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)} against ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}: ${fmt.num(RG.val.t - RG.cal.t, 1)} °C warmer, ${fmt.int(RG.val.snow_days)} snow days a year instead of ${fmt.int(RG.cal.snow_days)}`],
    ],
    mapTitle: `The basin and MODIS snow, winter ${M.focal}`,
    mapSub: 'Snow cover every day from 1 January to 15 April: Terra and Aqua together, under clouds the last clear state no older than 8 days is shown. The frame shows the valley with zoomed images.',
    dayLabel: 'Snow animation day',
    frameRead: (sh, fmt) => (sh ? `snow on ${fmt.pct(sh.snow * 100, 0)} of the visible part, clouds ${fmt.pct(sh.cloud * 100, 0)}` : ''),
    legSnow: 'snow', legCloud: 'clouds, ground not visible', legGauge: 'Burzyn gauge', legRiver: 'rivers and canals',
    chTitle: `Spring ${M.focal}: snow and runoff`, chSub: 'Share of the basin under snow (MODIS) and daily discharge at Burzyn (IMGW).',
    axSnow: 'under snow', sScf: 'MODIS snow, share of basin', sQ: 'Discharge at Burzyn', sW: 'Water on radar, km²',
    peakMark: 'runoff peak', meltMark: 'snow gone',
    chNote: fmt => `In ${M.focal} snow lay until ${fmt.date(FP.melt)} (the last day MODIS saw snow on half of the basin), and the discharge peak came on ${fmt.date(FP.qmaxDate)}: ${fmt.int(FP.qmax)} m³/s.${s1Peak ? ` The radar showed the most water outside permanent water bodies on ${fmt.date(s1Peak.d)}: ${fmt.int(s1Peak.v)} km².` : ''} Over ${D.snow.lag.n} winters the peak came a median ${fmt.int(D.snow.lag.median)} days after the snow was gone.`,
    swTitle: 'The valley before and after', swSub: fmt => 'Copernicus Sentinel-2 images in true colour. The slider reveals the left image, the button shows water from the random forest model.',
    swMask: 'Water (random forest)',
    swBefore: fmt => (D.maps?.swipe ? `Before: ${fmt.date(ymd(D.maps.swipe.dateBefore))}` : ''),
    swAfter: fmt => (D.maps?.swipe ? `After: ${fmt.date(ymd(D.maps.swipe.dateAfter))}` : ''),
    swNote: fmt => {
      const S = D.maps?.swipe; if (!S || !W2 || S.iBefore == null) return '';
      const a = S.iBefore, b = S.iAfter;
      return `Left, ${fmt.date(ymd(S.dateBefore))}: snow by NDSI on ${fmt.int(W2.snow[a])} km², ${fmt.pct(W2.clear[a] * 100, 0)} of the basin visible. Right, ${fmt.date(ymd(S.dateAfter))}: the random forest sees ${fmt.num(tempAt(W2, 'rf', b), 1)} km² of temporary water, ${fmt.pct(W2.clear[b] * 100, 0)} of the basin visible.`;
    },
    findsTitle: 'What the models showed', findsSub: 'each card leads to a page with the calculations',
    finds: fmt => [
      { go: 'snow', kicker: 'Snow', big: fmt.pct(V.terra40.acc * 100, 0), text: `MODIS gets right whether snow lies at a station on ${fmt.pct(V.terra40.acc * 100, 0)} of clear days, but only ${fmt.pct(V.terra40.clear_share * 100, 0)} of winter days are clear. The NDSI 0.4 threshold misses ${fmt.pct(V.terra40.omission_thin * 100, 0)} of days with thin snow.`, link: 'Snow →' },
      { go: 'water', kicker: 'Water in images', big: s2Snow ? fmt.int(s2Snow.mndwi) + ' km²' : '·', text: s2Snow ? `That much “water” came from MNDWI on ${fmt.date(s2Snow.d)}, when the basin was under snow: for Sentinel-2 the NDSI snow index and the MNDWI water index are one formula. The dark NIR model left ${fmt.num(s2Snow.nir, 1)} km².` : 'Optical and radar models on the same dates.', link: 'Water in images →' },
      { go: 'runoff', kicker: 'Runoff', big: `${fmt.int(PC.gr4j.dt_med)} → ${fmt.int(PC.gr4j_cn.dt_med)} days`, text: `The CemaNeige snow module cuts the error in the date of the spring peak from ${fmt.int(PC.gr4j.dt_med)} to ${fmt.int(PC.gr4j_cn.dt_med)} days (median, calibration years). The best model in validation: ${en.ro.m[bestVal]}, KGE ${fmt.num(RM[bestVal].val.kge, 2)}.`, link: 'Runoff →' },
      { go: 'runoff', kicker: 'The basin is drying', big: fmt.signed((RG.coef_val / RG.coef_cal - 1) * 100, 0) + '%', text: `The share of precipitation that becomes runoff fell from ${fmt.num(RG.coef_cal, 2)} to ${fmt.num(RG.coef_val, 2)}. So every model trained on ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)} overestimates runoff in recent years.`, link: 'Runoff →' },
    ],
  },
  sn: {
    wTitle: y => `Winter ${y - 1}/${String(y).slice(2)}: snow from the satellite, in the model and at stations`,
    wSub: 'Share of the basin under snow from MODIS (NDSI threshold 0.1, cloudy days filled and interpolated), snow cover fraction of the CemaNeige model and mean snow depth at IMGW stations.',
    yearPick: 'Choose a winter',
    axSnow: 'cm', axShare: 'share of basin',
    sScf: 'MODIS: share under snow', sScfm: 'CemaNeige: model cover', sSnow: 'Stations: snow depth',
    mMelt: 'snow gone', mPeak: 'runoff peak',
    wNote: (r, fmt) => `Largest mean snow depth at stations ${fmt.num(r.snowMax, 0)} cm, ${r.snowDays} snow days, MODIS saw snow on half of the basin or more on ${r.modisDays} days. Spring peak at Burzyn ${fmt.int(r.qmax)} m³/s (${fmt.date(r.qmaxDate)}).${r.melt ? ` Last day with snow on half of the basin by MODIS: ${fmt.date(r.melt)}${r.meltStation ? `, by stations: ${fmt.date(r.meltStation)}` : ''}.` : ''}`,
    vTitle: 'MODIS against stations: is there snow',
    vSub: fmt => `${fmt.int(D.snow.nObs)} station-days at ${D.snow.nStations} IMGW stations, ${M.winters} winters. Snow at a station: depth of 1 cm or more. MODIS: the 500 m pixel over the station, clear days only.`,
    vCols: ['Sensor and threshold', 'Clear days', 'Accuracy', 'Missed snow', 'False snow', 'Missed thin snow (< 5 cm)'],
    vRow: { terra40: 'Terra, NDSI ≥ 0.4', terra10: 'Terra, NDSI ≥ 0.1', aqua40: 'Aqua, NDSI ≥ 0.4', aqua10: 'Aqua, NDSI ≥ 0.1', comb40: 'Terra and Aqua together, 0.4', comb10: 'Terra and Aqua together, 0.1',
      gf40: 'Together with cloud filling, 0.4', gf10: 'Together with cloud filling, 0.1' },
    vNote: fmt => `The main limit of MODIS in winter is clouds. Terra sees the ground over a station on only ${fmt.pct(V.terra40.clear_share * 100, 0)} of days, both satellites together on ${fmt.pct(V.comb40.clear_share * 100, 0)}. The 0.4 threshold gives less false snow (${fmt.pct(V.terra40.commission * 100, 1)} against ${fmt.pct(V.terra10.commission * 100, 1)}), while 0.1 catches thin snow better (missed ${fmt.pct(V.terra10.omission_thin * 100, 0)} against ${fmt.pct(V.terra40.omission_thin * 100, 0)}).${D.snow.validGf.gf40 ? ` Filling cloudy days from neighbouring clear ones (winters ${M.focal} and 2024) raises the share of days with an answer to ${fmt.pct(D.snow.validGf.gf40.clear_share * 100, 0)} at an accuracy of ${fmt.pct(D.snow.validGf.gf40.acc * 100, 1)}.` : ''}`,
    cTitle: 'Winter snow and the spring peak', cSub: 'Each point is a winter. Largest mean snow depth at stations and largest discharge at Burzyn from February to May.',
    cX: 'snow depth, cm', cY: 'peak discharge, m³/s', cOld: 'winters to 2013', cNew: 'winters from 2014',
    rTitle: 'What hints at the peak best', rSub: 'Spearman rank correlation with peak discharge, 25 winters (ruby: p < 0.05).',
    pred: { snowMax: 'Snow depth (stations)', sweMax: 'Water in the snowpack (model)', snowDays: 'Snow days (stations)', modisDays: 'Days of full snow cover (MODIS)' },
    rNote: (fmt, rows) => `The peak is most closely tied to ${en.sn.pred[rows[0].k].toLowerCase()} (ρ = ${fmt.num(rows[0].rho_max, 2)}). Days of full snow cover from MODIS give ρ = ${fmt.num(D.snow.corr.modisDays.rho_max, 2)}: the satellite sees well whether there is snow, but not how much water it holds. ${lowSnowFlood ? `But large floods also follow winters with little snow: ${lowSnowFlood.n} winters with snow below the median had a peak above the median, the largest ${fmt.int(lowSnowFlood.qmax)} m³/s in ${lowSnowFlood.y} after snow of up to ${fmt.int(lowSnowFlood.snowMax)} cm.` : ''}`,
    mTitle: 'CemaNeige snow model against MODIS',
    mSub: 'The model’s snow cover fraction is compared with MODIS from November to May.',
    mKv: fmt => [
      ['Correlation with MODIS', fmt.num(D.snow.cn.r, 2), 'calibrated on runoff only'],
      ['With MODIS in calibration', fmt.num(D.snow.cnModis.r, 2), '75% runoff, 25% snow cover'],
      ['Melt factor', `${fmt.num(D.runoff.params.gr4j_cn.x[5], 1)} → ${fmt.num(D.runoff.params.gr4j_cn_modis.x[5], 1)}`, 'mm per day per 1 °C, without and with MODIS'],
      ['Difference in melt-out date', fmt.int(D.snow.meltDiffMed) + ' days', 'median, model against MODIS'],
    ],
    mNote: fmt => `Without the satellite the model tunes melt to hit the runoff and ends up with ${fmt.num(D.runoff.params.gr4j_cn.x[5], 1)} mm per degree per day, above the usual values for lowlands. When MODIS snow cover is added to calibration, the factor becomes ${fmt.num(D.runoff.params.gr4j_cn_modis.x[5], 1)}: snow in the model melts at a realistic pace, while overall runoff accuracy barely changes.`,
  },
  wt: {
    sensor: 'Satellite', datePick: 'Image date', bands: 'Colours', bandTc: 'True', bandFc: 'SWIR, NIR, red', modelPick: 'Water model',
    agree: 'Model agreement', agreeFew: 'one model sees water', agreeAll: 'all models see water',
    legSnow: 'snow (NDSI)', legCloud: 'clouds and shadows', legNoData: 'no data',
    mapTitle: 'The Biebrza valley: water by model', mapSub: 'The image of the chosen date and water by the chosen model, or the number of models that see water in a pixel. 40 m grid; the table covers the whole basin.',
    imgAlt: (s, d) => `${s === 's2' ? 'Sentinel-2 image' : 'Sentinel-1 radar image (VV)'} ${d}`,
    colModel: 'Model', colTemp: 'Temporary water, km²', colAll: 'All water, km²',
    dateNote: (s, W, i, fmt) => (i < 0 || !W ? '' : s === 's2'
      ? `${fmt.pct(W.clear[i] * 100, 0)} of the basin is visible, clouds and shadows cover the rest. Snow by NDSI: ${fmt.num(W.snow[i], 0)} km². Temporary water: outside JRC permanent water bodies.${W.models.rf?.basin[i] == null ? ' The random forest did not train that day: there was almost no open water to learn from.' : ''}`
      : `${W.pass[i] === 'ascending' ? 'Ascending' : 'Descending'} pass, orbit ${W.orbit[i]}, ${W.platform[i]}. The image covers ${fmt.pct(W.cover[i] * 100, 0)} of the basin.${W.scf?.[i] != null ? ` Snow by MODIS (clouds filled) on ${fmt.pct(W.scf[i] * 100, 0)} of the basin that day.` : ''}`),
    level: 'Level at Burzyn, cm',
    tsTitle: s => `Temporary water area in spring ${M.focal}: ${s === 's2' ? 'Sentinel-2' : 'Sentinel-1'}`,
    tsSub: s => (s === 's2' ? 'Dates when at least 60% of the basin is visible and snow covers less than 20% of the visible part. Temporary water: outside JRC permanent water bodies.' : 'Passes covering at least 90% of the basin when MODIS sees snow on less than 20% of it. Temporary water: outside JRC permanent water bodies.'),
    tsNote: (s, fmt) => (s === 's2'
      ? `Clouds take most dates: of ${s2All.length} images in spring ${M.focal}, ${s2Half} showed at least half of the basin, and only ${s2DryHalf} of those without snow. Optics sees the flood in fragments, so monitoring needs radar.`
      : (s1Peak && s1Min ? `Radar sees through clouds: in winter under ice and dry snow there is almost no open water (${fmt.num(s1Min.v, 1)} km² on ${fmt.date(s1Min.d)}), and after the snow is gone at most ${fmt.num(s1Peak.v, 1)} km² (${fmt.date(s1Peak.d)}). Passes with snow are not shown here: radar sees wet snow as water (trap 5).` : '')),
    qTitle: s => `Model quality: ${s === 's2' ? 'Sentinel-2' : 'Sentinel-1'}`,
    qSub: s => (s === 's2'
      ? 'Mean over spring dates. Permanent water: JRC in 90% of years or more and the WorldCover water class, open water only (no snow on the date). Stable land: JRC 0%, HAND of 5 m or more, any WorldCover class except water and wetland, including fields under snow. Checked on 1 km blocks the random forest did not learn from.'
      : 'Mean over spring passes. Permanent water: JRC in 90% of years or more and the WorldCover water class, including water under ice. Stable land: JRC 0%, HAND of 5 m or more, forest or built-up. Checked on half of the 1 km blocks.'),
    qCols: s => (s === 's2' ? ['Model', 'Permanent water found', 'False water on land', 'Share of “water” on snow', 'Agreement with others (IoU)']
      : ['Model', 'Permanent water found', 'False water on land', 'Share of water on MODIS snow', 'Link with level (ρ)', 'Agreement with others (IoU)']),
    desc: { ndwi: 'green against near infrared (McFeeters)', mndwi: 'green against SWIR (Xu); the same formula as NDSI', mndwi_otsu: 'Otsu threshold on the floodplain for each date', awei: 'weighted sum of bands (Feyisa)',
      scl: 'ESA classification in the L2A product', mndwi_nir: 'MNDWI > 0 and NIR < 0.15: snow is filtered out', rf: 'learns every day on open JRC permanent water and stable land',
      vv_fixed: 'threshold from the literature', vv_otsu: 'Otsu threshold on the floodplain (−26 ... −14 dB)', vh_fixed: 'cross-polarisation', change: 'VV drop of 3 dB against a dry autumn' },
    qNote: (s, fmt, qual) => {
      const g = k => qv(qual, k), p = v => fmt.pct(v * 100, 0), f1 = v => fmt.num(v * 100, 1) + '%';
      if (s === 's2') {
        return `Indices with a threshold of 0 find almost all permanent water (MNDWI ${p(g('mndwi').recall)}, AWEIsh ${p(g('awei').recall)}) but also see water on snowy land: ${f1(g('mndwi').fa)} and ${f1(g('awei').fa)} false water. The Sen2Cor classification and MNDWI with dark NIR are cautious (${f1(g('scl').fa)} and ${f1(g('mndwi_nir').fa)} false water) but miss ${p(1 - g('scl').recall)} and ${p(1 - g('mndwi_nir').recall)} of permanent water. The random forest is best on the reference (${p(g('rf').recall)} and ${f1(g('rf').fa)}) because the reference is the same kind of pixel as its examples.${SH && shAt >= 0 ? ` Its weak spot is clouds: on ${fmt.date(ymd(SH.date))} it showed ${fmt.num(tempAt(W2, 'rf', shAt), 1)} km² of temporary water against ${fmt.num(tempAt(W2, 'mndwi_nir', shAt), 1)} km² for MNDWI with dark NIR, and ${p(SH.nearOnly)} of the water that only the forest sees in the valley lies within ${SH.distM} m of clouds and their shadows (against ${p(SH.nearAll)} of all clear valley pixels).` : ''} The link with level is not computed for Sentinel-2: only ${s2Clear85} images show 85% of the basin or more.`;
      }
      return `The Otsu threshold on the floodplain finds the most permanent water (${p(g('vv_otsu').recall)}) and is most closely linked with the level at Burzyn (ρ = ${fmt.num(g('vv_otsu').rho, 2)}). But ${p(g('vv_otsu').snow)} of its spring “water” lies where MODIS sees snow (trap 5 on wet snow). Change detection by design does not see permanent water, because it is water in the autumn reference too (${p(g('change').recall)} found), and ${p(g('change').snow)} of its area lies on snow.`;
    },
    traps: fmt => [
      ['Trap 1: snow looks like water', s2Snow ? `For Sentinel-2, NDSI is computed from the same bands as MNDWI. On ${fmt.date(s2Snow.d)} MNDWI showed ${fmt.int(s2Snow.mndwi)} km² of “water”, ${fmt.int(s2Snow.mndwiSnow)} km² of it on snow. An extra dark NIR threshold left ${fmt.num(s2Snow.nir, 1)} km²${s2Snow.rf != null ? `, the random forest ${fmt.num(s2Snow.rf, 1)} km²` : ''}.` : 'For Sentinel-2 the NDSI snow index and the MNDWI water index are one formula.'],
      ['Trap 2: the model learned the wrong thing', NV ? `The first version of the random forest took JRC permanent water as its water examples, but on ${fmt.date(ymd(NV.date))} those lakes were under ice and snow. The forest learned that snow is water and showed ${fmt.int(NV.rf)} km² of temporary “water” with ${fmt.int(NV.snow)} km² of snow. On the reference pixels everything looked fine: ${fmt.pct(NV.recall * 100, 0)} of permanent water found, ${fmt.num(NV.fa * 100, 1)}% false water on land, because the reference was wrong in the same way as the model. ${NV.rfNew != null ? `With only open water as water and any stable land as land, including fields under snow, ${fmt.num(NV.rfNew, 1)} km² remained.` : 'With only open water as water, the forest no longer trained that day: there was almost no open water to learn from.'}` : 'Training labels come from a permanent water map, but in winter that water is under ice and snow.'],
      ['Trap 3: clouds right during the flood', s2Week ? `Between February and May ${M.focal} Sentinel-2 imaged the basin ${s2All.length} times, but only ${s2Half} images showed at least half of it free of cloud. In the week around the discharge peak (three days either side) there were ${s2Week.n} images, and the best showed ${fmt.pct(s2Week.best * 100, 0)} of the basin. Sentinel-1 radar images through clouds every few days.` : 'Optical images reveal the basin only between clouds. Sentinel-1 radar images through clouds every few days.'],
      ['Trap 4: an Otsu threshold over the whole image', W1 ? `When there is little water, Otsu splits forest from fields, not water from land: the threshold over the whole basin lands at ${fmt.num(avg((W1.otsuGlobal || []).filter(Number.isFinite)), 1)} dB on average and gives ${fmt.int(avg((W1.otsuGlobalKm2 || []).filter(Number.isFinite)))} km² of “water”. So the threshold is searched only on the floodplain and within −26 ... −14 dB.` : 'An Otsu threshold over the whole basin splits forest from fields, not water from land.'],
      ['Trap 5: wet snow for the radar', WET ? `On ${fmt.date(ymd(WET.date))} at ${WET.time}, when the day warmed to ${fmt.num(WET.tmax, 1)} °C, the Otsu threshold showed ${fmt.int(WET.otsu)} km² of “water”${WET.change != null ? ` and the change model ${fmt.int(WET.change)} km²` : ''}, while MODIS saw snow on ${fmt.pct(WET.scf * 100, 0)} of the basin. Wet snow absorbs the radar signal just as smooth water does.${WET.morning ? ` The morning pass on ${fmt.date(ymd(WET.morning.date))} at ${WET.morning.time}, after a night frost down to ${fmt.num(WET.morning.tmin, 1)} °C: ${fmt.num(WET.morning.otsu, 1)} km².` : ''}` : 'Wet snow during a thaw darkens on radar and looks like water.'],
      ['Trap 6: a flood among the grass', s1Peak && sat ? `Even after the snow was gone, radar saw at most ${fmt.int(s1Peak.v)} km² of open water outside permanent water bodies (${fmt.date(s1Peak.d)}), although the basin has ${fmt.int(W1.zones.low)} km² of lowland within 2 m of the channel. Most likely the water stands among sedge and reeds, where both optics and C-band radar see it poorly. So the radar water area is only weakly linked to discharge: ρ = ${fmt.num(sat.fits.vv_otsu.rho, 2)} over ${fmt.int(sat.fits.vv_otsu.n)} passes in ${sat.years[0]}-${sat.years[sat.years.length - 1]}.` : 'Water among sedge and reeds is almost invisible to optics and C-band radar.'],
    ],
  },
  ro: {
    hTitle: y => `Hydrograph ${y - 1}/${String(y).slice(2)}: observed and models`,
    hSubCal: 'Calibration year: the models saw these data (boosting is shown in leave-one-year-out validation).',
    hSubVal: 'Validation year: the models did not see these data.',
    yearPick: 'Choose a year', obs: 'Observed (IMGW)', scf: 'MODIS snow', peakMark: 'observed peak',
    m: { clim: 'Climatology', gr4j: 'GR4J without snow', gr4j_cn: 'GR4J + CemaNeige', gr4j_cn_modis: 'GR4J + CemaNeige + MODIS', gbm: 'Boosting on weather', gbm_modis: 'Boosting + MODIS' },
    mDesc: { clim: 'mean runoff of that day of the year', gr4j: 'conceptual model, precipitation goes to runoff at once', gr4j_cn: 'snow accumulates and melts with temperature', gr4j_cn_modis: 'also calibrated on MODIS snow cover',
      gbm: 'decision trees on sums of precipitation and temperature', gbm_modis: 'plus the MODIS snow share and its change' },
    pkCols: ['Model', 'Model peak, m³/s', 'Peak error', 'Date shift, days'],
    pkNote: (pk, fmt) => `Observed peak ${fmt.int(pk.obs * M.basinKm2 / 86.4)} m³/s on ${fmt.date(pk.obs_date)}. A negative shift means the model peaks earlier.`,
    mTitle: 'Model metrics', mSub: 'KGE and NSE: 1 means a perfect match. Spring: February to May. Peaks: median absolute errors over calibration / validation years.',
    mCols: ['Model', 'KGE calib.', 'KGE valid.', 'Spring NSE, calib.', 'Spring NSE, valid.', 'Peak date error, days', 'Peak error'],
    mNote: fmt => `The snow module gets spring right: in calibration years spring NSE rises from ${fmt.num(RM.gr4j.cal_spring.nse, 2)} to ${fmt.num(RM.gr4j_cn.cal_spring.nse, 2)}, and the peak date error falls from ${fmt.int(PC.gr4j.dt_med)} to ${fmt.int(PC.gr4j_cn.dt_med)} days. MODIS snow makes boosting more accurate in spring (validation spring NSE ${fmt.num(RM.gbm.val_spring.nse, 2)} → ${fmt.num(RM.gbm_modis.val_spring.nse, 2)}). But in validation years every model overestimates runoff by ${fmt.int((Math.min(...RUNOFF.map(k => RM[k].val.beta)) - 1) * 100)}-${fmt.int((Math.max(...RUNOFF.map(k => RM[k].val.beta)) - 1) * 100)}%: the basin has changed.`,
    dTitle: 'The basin is drying', dSub: 'Means over the calibration and validation periods',
    dCols: ['Indicator', `${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}`, `${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)}`],
    dKv: fmt => [
      ['Discharge at Burzyn', fmt.num(RG.cal.q, 1) + ' m³/s', fmt.num(RG.val.q, 1) + ' m³/s'],
      ['Precipitation', fmt.int(RG.cal.p) + ' mm', fmt.int(RG.val.p) + ' mm'],
      ['Temperature', fmt.num(RG.cal.t, 1) + ' °C', fmt.num(RG.val.t, 1) + ' °C'],
      ['Snow days a year', fmt.int(RG.cal.snow_days), fmt.int(RG.val.snow_days)],
      ['Potential evaporation (Oudin)', fmt.int(RG.cal.pet) + ' mm', fmt.int(RG.val.pet) + ' mm'],
      ['Share of precipitation in runoff', fmt.num(RG.coef_cal, 2), fmt.num(RG.coef_val, 2)],
    ],
    dNote: fmt => `Precipitation fell by ${fmt.int((1 - RG.val.p / RG.cal.p) * 100)}%, runoff by ${fmt.int((1 - RG.val.q / RG.cal.q) * 100)}%: ${fmt.num(RG.val.t - RG.cal.t, 1)} °C warmer, ${fmt.int((1 - RG.val.snow_days / RG.cal.snow_days) * 100)}% fewer snow days, Oudin potential evaporation ${fmt.int((RG.val.pet / RG.cal.pet - 1) * 100)}% higher. Models trained on the previous decade overestimate runoff here. For forecasts they have to be recalibrated on recent years.`,
    pTitle: 'GR4J and CemaNeige parameters', pSub: 'Tuned by differential evolution on runoff KGE',
    pKv: fmt => {
      const a = D.runoff.params.gr4j_cn.x, b = D.runoff.params.gr4j_cn_modis.x;
      return [['X1, soil store', `${fmt.int(a[0])} / ${fmt.int(b[0])} mm`], ['X3, routing store', `${fmt.int(a[2])} / ${fmt.int(b[2])} mm`],
        ['X4, hydrograph', `${fmt.num(a[3], 1)} / ${fmt.num(b[3], 1)} days`], ['Kf, melt', `${fmt.num(a[5], 1)} / ${fmt.num(b[5], 1)} mm/°C`]];
    },
    pNote: fmt => 'First number: calibrated on runoff only; second: with MODIS snow cover. The slow hydrograph (X4 of several days) reflects the basin’s large marshes and lakes.',
    sTitle: 'A satellite gauge', sSub: fmt => `Temporary water area in Sentinel-1 radar images against discharge at Burzyn on the same day, springs ${sat ? sat.years[0] + '-' + sat.years[sat.years.length - 1] : ''}.`,
    sX: 'water in the image, km²', sY: 'discharge, m³/s',
    sFit: (f, fmt) => `ρ with runoff; leave-one-year-out error ${fmt.int(f.loyo_mape)}% (median), ${f.n} images`,
    sNote: (fmt, k, f) => `A gauge from space did not work here. The best radar model (“${en.wm[k]}”) is linked to runoff by only ρ = ${fmt.num(f.rho, 2)}, and when the year took no part in fitting the curve, the median discharge error is ${fmt.int(f.loyo_mape)}% and the curve is no better than the mean (NSE of logs ${fmt.num(f.loyo_nse_log, 2)}). Most likely the Biebrza flood spreads among sedge and reeds, where C-band radar sees no open water, and in winter ice hides the water. Radar is useful for mapping the flood, but it will not replace a gauge.`,
  },
  m: {
    srcTitle: 'Data sources', srcSub: 'All open, free to use with attribution',
    cols: ['Data', 'What was taken', 'Period and resolution', 'Licence'],
    src: fmt => [
      ['IMGW-PIB, daily hydrological data', 'water level and discharge at gauges of the Biebrza basin (MPHP river code 262), ice phenomena', `November 2000 to October 2025, ${D.map.gauges.length} gauges with discharge`, 'IMGW-PIB open data (Źródłem pochodzenia danych jest IMGW-PIB)'],
      ['IMGW-PIB, daily weather data', `temperature (${M.nT} stations), precipitation (${M.nP}), snow depth (${M.nSnow}), snow water equivalent at synoptic stations`, '2000 to 2025', 'IMGW-PIB open data'],
      ['MODIS MOD10A1 and MYD10A1, collection 6.1', 'NDSI Snow Cover, Terra and Aqua', `${M.winters} winters, November to May, 500 m, ${fmt.int(M.modisImages)} images`, 'NASA NSIDC DAAC, free use; via Microsoft Planetary Computer'],
      ['Copernicus Sentinel-2 L2A', 'bands B2, B3, B4, B8, B11, B12 and the SCL classification', `February to May ${M.focal}, 20 m`, 'Copernicus, free use with attribution'],
      ['Copernicus Sentinel-1 RTC', 'gamma nought VV and VH, terrain corrected', 'springs 2017-2025, 20 and 40 m', 'Copernicus; RTC processing: Microsoft Planetary Computer'],
      ['Copernicus DEM GLO-30, JRC Global Surface Water, ESA WorldCover 2021', 'terrain for the basin boundary and HAND, water occurrence 1984-2021, land cover classes', '30 m, 10 m', 'Copernicus; CC BY 4.0'],
      ['OpenStreetMap (Geofabrik)', 'rivers and canals burned into the terrain and for the map', 'state of December 2026', '© OpenStreetMap contributors, ODbL'],
      ['GeoNames', 'coordinates of stations no longer in the IMGW API', '', 'CC BY 4.0'],
    ],
    stepsTitle: 'Steps',
    steps: fmt => [
      ['GitHub Actions.', 'The session network cannot reach IMGW, Planetary Computer or Geofabrik, so the flood-data.yml workflow collects the data: each MODIS winter, Sentinel spring and the IMGW set as a separate task, raw extracts committed to the repository.'],
      ['Basin boundary.', `Copernicus terrain at 60 m, OSM rivers burned by 5 m, the canalised Netta and the Bystry canal by 15 m (without them the Augustów lakes would drain past the Biebrza), depression filling, D8 flow directions (pysheds). Area above Burzyn ${fmt.int(M.basinKm2)} km², including closed depressions inside.`],
      ['Basin weather.', 'Each day, a mean over 5 km cells: inverse distance weighting from the six nearest stations (precipitation within 40 km, temperature within 80 km). Potential evaporation after Oudin.'],
      ['MODIS snow.', 'Terra and Aqua together (snow if either sees it), cloudy days filled with the state of neighbouring clear days up to three days away; for the basin series, days with at least 50% clear and linear interpolation up to 10 days.'],
      ['Water in images.', 'Sentinel-2 and Sentinel-1 on a 20 m grid (UTM 34N), models for each date; areas by zone (JRC permanent water, temporary, HAND < 2 m). Half of the 1 km blocks in a checkerboard trains the random forest, the other half checks all models: do they find permanent water, and do they avoid water on stable land. Tasks for each date range run in parallel, and image access signatures are renewed before every read.'],
      ['Runoff models.', `GR4J and CemaNeige after the airGR scheme (own code), calibrated by differential evolution on KGE for ${M.cal[0].slice(0, 4)}-${M.cal[1].slice(0, 4)}; HistGradientBoosting on log runoff with leave-one-year-out checks; validation ${M.val[0].slice(0, 4)}-${M.val[1].slice(0, 4)}.`],
    ],
    cavTitle: 'Caveats',
    caveats: fmt => [
      'In a flat valley the basin boundary depends on how the canals are treated; sub-basin areas were checked at IMGW gauges by specific runoff.',
      'In the winter months MODIS is blocked by clouds on most days; cloud filling reduces accuracy.',
      'Optical images in March 2021 showed only part of the basin; water areas from partial images are not compared with full ones.',
      'Under forest and reeds water is invisible to both optics and C-band radar; the areas show open water.',
      'There are few stations with temperature in the basin, so basin temperature is smoothed.',
      'IMGW daily hydrological data for hydrological years 2023-2025 are published as one file per year instead of monthly files and in other formats (semicolons, quotes around rows); the script reads every variant.',
    ],
    fTitle: 'Formulas',
    formulas: [
      ['NDWI', 'NDWI = (B3 − B8) / (B3 + B8)', 'McFeeters (1996): water if above 0.'],
      ['MNDWI and NDSI', 'MNDWI = NDSI = (B3 − B11) / (B3 + B11)', 'Xu (2006); for Sentinel-2 this is the same formula as the snow index.'],
      ['AWEIsh', 'AWEI = B2 + 2.5·B3 − 1.5·(B8 + B11) − 0.25·B12', 'Feyisa et al. (2014): water if above 0.'],
      ['Radar', 'σ⁰ (dB) = 10·log10(γ⁰); water: VV < −18 dB', 'A smooth water surface reflects the signal away and appears dark.'],
      ['KGE', 'KGE = 1 − √((r − 1)² + (α − 1)² + (β − 1)²)', 'Gupta et al. (2009): r correlation, α ratio of variability, β ratio of means.'],
      ['NSE', 'NSE = 1 − Σ(Q_mod − Q_obs)² / Σ(Q_obs − Q̄_obs)²', 'Nash and Sutcliffe (1970): 0 means the accuracy of the mean.'],
      ['CemaNeige', 'melt = (0.9·G/G_thr + 0.1)·min(G, Kf·T) when the snowpack thermal state is 0 and T > 0', 'Valéry et al. (2014); G is the water stored in snow.'],
    ],
    filesTitle: 'Files', filesSub: 'CSV with all series and metrics of the demo',
    fDaily: 'Daily series 2000-2025', fRunoff: 'Runoff model metrics', fWater: 'Water models by date', fSnow: 'MODIS check', fWinters: 'Winters: snow and flood',
    codeTitle: 'Python code: water in the valley from Sentinel-1', codeNote: 'The same as the s1 task in flood-data.yml does, for one window. Data:',
  },
  demo: 'Demo', nextPage: 'Next',
  copyCode: 'Copy', copiedCode: 'Copied', downloaded: 'File downloaded',
  files: 'Files', cta: 'Discuss a task', ctaLong: 'A study like this for you',
  ctaSide: 'Floods and water', ctaSideText: 'I will collect satellite and open data for your basin, build snow, water and runoff models and show which of them works.', ctaSideButton: 'Discuss',
  ctaTitle: 'Floods, snow and satellites',
  ctaText: 'Flood maps from radar, snow monitoring, runoff models for communities and water management: I will help collect the data, compare models and present the result as a map and clear numbers. The method transfers to rivers where hydrological records are closed: the satellite sees everything.',
  foot: 'Data analytics for business, the public sector and communities',
  dataNote: `Data: IMGW-PIB, NASA MODIS (NSIDC), contains modified Copernicus Sentinel data (2017-2025) via Microsoft Planetary Computer, Copernicus DEM, JRC Global Surface Water, ESA WorldCover, © OpenStreetMap contributors (ODbL), GeoNames. Snapshot of ${dmy(M.snapshot)}. Calculations by Belyakov Consult.`,
  close: 'Close', menu: 'Menu', language: 'Language', copied: 'Link copied', link: 'Link',
  leadMsg: page => `Demo: Biebrza spring flood, snow, water and runoff models. Looked at: ${page}.`,
  lead: {
    title: 'Discuss a study', subject: 'Request from the spring flood demo',
    text: 'Describe the basin and the question: floods, snow, flood monitoring or runoff forecasting. I will reply and suggest where to start.',
    name: 'Name', email: 'Email', org: 'Organisation', orgHint: '(optional)', message: 'Task', messagePh: 'For example: a flood map for a community from radar, snow in a basin, a runoff model',
    send: 'Send', sending: 'Sending…', ok: 'Thank you! Your request has arrived, I will reply soon.', fail: 'Could not send. Please try again or use the email on the site.',
    note: 'Form data goes only to Belyakov Consult and is not shared with third parties.',
  },
};

export const STRINGS = { uk, en };
