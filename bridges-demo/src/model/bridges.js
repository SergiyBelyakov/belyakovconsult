// Мости через Дніпро в межах моделі (з півночі на південь). Кількість смуг у кожному напрямку
// спрощена до припущень моделі: це не поточні обмеження руху, а базова конфігурація для сценаріїв.
// ded: окрема реверсна смуга посередині (на мосту Патона місто тестує таку з 9 листопада 2026 року).
export const BRIDGES = [
  { id: 'north', uk: 'Північний', en: 'North', ukL: 'Північний міст', enL: 'North Bridge', lanes: [3, 3], ded: 0, opened: 1976 },
  { id: 'podil', uk: 'Подільський', en: 'Podilskyi', ukL: 'Подільсько-Воскресенський міст', enL: 'Podilskyi Bridge', lanes: [2, 2], ded: 0, opened: 2023 },
  { id: 'metro', uk: 'Метро', en: 'Metro', ukL: 'Міст Метро', enL: 'Metro Bridge', lanes: [2, 2], ded: 0, opened: 1965 },
  { id: 'paton', uk: 'Патона', en: 'Paton', ukL: 'Міст Патона', enL: 'Paton Bridge', lanes: [2, 2], ded: 1, opened: 1953 },
  { id: 'darn', uk: 'Дарницький', en: 'Darnytskyi', ukL: 'Дарницький міст', enL: 'Darnytskyi Bridge', lanes: [3, 3], ded: 0, opened: 2011 },
  { id: 'south', uk: 'Південний', en: 'South', ukL: 'Південний міст', enL: 'South Bridge', lanes: [3, 3], ded: 0, opened: 1990 },
];
export const NB = BRIDGES.length;
export const BI = Object.fromEntries(BRIDGES.map((b, i) => [b.id, i]));
export const LANE_CAP = 1800;   // авт./год на смугу
export const BR_SPEED = 55;     // км/год на ланці перетину

// Схема реверсу для моста: ded (0/1) окрема реверсна смуга працює, k звичайних смуг змінюють напрямок;
// у вікні am усі вони на правий берег, у вікні pm на лівий. Поза вікнами окрема смуга закрита.
export const maxFlip = b => Math.max(0, Math.min(b.lanes[0], b.lanes[1]) - 1);
const mk = (ded, k, am = [7, 10], pm = [16, 20]) => ({ ded, k, am, pm });
export const REV_PRESETS = {
  none: () => BRIDGES.map(() => mk(0, 0)),
  city: () => BRIDGES.map(b => mk(b.ded, 0)),
  max: () => BRIDGES.map(b => mk(b.ded, b.lanes[0] >= 3 ? 1 : 0, [7, 10], [17, 20])),
};
export const inWin = (h, w) => w[0] !== w[1] && (w[0] < w[1] ? h >= w[0] && h < w[1] : h >= w[0] || h < w[1]);
// Смуги моста b у годину h: [на правий берег, на лівий берег]. open: скільки звичайних смуг у кожен бік відкрито
// (часткове перекриття на ремонт); реверс не забирає в зустрічного напрямку останню смугу.
export function lanesAt(b, r, h, open = b.lanes[0]) {
  if (open <= 0) return [0, 0];
  const am = inWin(h, r.am), pm = !am && inWin(h, r.pm), k = Math.max(0, Math.min(r.k, open - 1)), extra = (b.ded && r.ded ? 1 : 0) + k;
  return [open + (am ? extra : 0) - (pm ? k : 0), open + (pm ? extra : 0) - (am ? k : 0)];
}
export const sameRev = (a, b) => a.ded === b.ded && a.k === b.k && a.am[0] === b.am[0] && a.am[1] === b.am[1] && a.pm[0] === b.pm[0] && a.pm[1] === b.pm[1];
