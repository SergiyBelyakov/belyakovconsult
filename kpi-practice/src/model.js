// Модель практикуму: кейси з розрахованими варіантами, рівень складності, прогрес у браузері, паспорт і словник KPI
import { cases, groups, periods } from './library.mjs';
import { calculate, references } from './calculate.mjs';

export { groups, periods };
export const GROUP_IDS = Object.keys(groups);
export const TOTAL = cases.length;

const ops = (e) => (Array.isArray(e) ? 1 + e.slice(1).reduce((s, x) => s + ops(x), 0) : 0);

// Рівень: скільки операцій у правильній формулі і скільки рядків треба переглянути
function levelOf(x) {
  const n = ops(x.options[x.answer].expression) + (x.records.length > 5 ? 1 : 0);
  return n <= 1 ? 0 : n <= 3 ? 1 : 2;
}

export function buildExercises(T, locale) {
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const format = (v) => nf.format(v);
  const list = cases.map((x, index) => ({
    ...x,
    index,
    no: String(index + 1).padStart(3, '0'),
    level: levelOf(x),
    used: new Set(references(x.options[x.answer].expression)),
    results: x.options.map((o) => {
      const r = calculate(o.expression, x.records, format, T.median);
      return { ...r, unit: T.units[o.unit ?? x.unit] ?? '' };
    }),
  }));
  return { list, byId: new Map(list.map((x) => [x.id, x])), format };
}

export const withUnit = (format, { value, unit }) => `${format(value)}${unit && unit !== '%' ? ' ' : ''}${unit}`;
export const equation = (format, r) => {
  const rounded = Math.abs(Number(r.value.toFixed(2)) - r.value) > 1e-9;
  return `${r.formula} ${rounded ? '≈' : '='} ${withUnit(format, r)}`;
};

// ——— прогрес: { id: { a: спроби, s: пройдено, f: з першої спроби, h: підказка, r: розбір без розв’язку } }
const KEY = 'belyakov-kpi-practice-v2';
const OLD_KEY = 'belyakov-kpi-practice-v1';

export function loadProgress(byId) {
  const out = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') {
      for (const [id, p] of Object.entries(saved)) if (byId.has(id) && p && typeof p === 'object') out[id] = p;
      return out;
    }
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
    if (Array.isArray(old)) for (const id of old) if (byId.has(id)) out[id] = { a: 1, s: 1 };
  } catch { /* сховище недоступне: працюємо без збереження */ }
  return out;
}

export function saveProgress(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* приватний режим */ }
}

export function statusOf(p) {
  if (!p || (!p.a && !p.r)) return 'new';
  if (p.s && p.f) return 'first';
  if (p.s) return 'solved';
  return 'missed';
}

// ——— паспорт KPI
export function passportFields(x, T, lang, format) {
  const L = (o) => o[lang];
  const opt = x.options[x.answer];
  const res = x.results[x.answer];
  const rows = [...new Set(references(opt.expression))].map((i) => `${L(x.records[i][0])} · ${format(x.records[i][1])}`);
  return [
    [T.pf.indicator, L(x.title)],
    [T.pf.question, L(x.question)],
    [T.pf.rule, L(opt.label)],
    [T.pf.period, L(periods[x.period])],
    [T.pf.inputs, rows.join('\n')],
    [T.pf.formula, equation(format, res)],
    [T.pf.unit, T.unitNames[x.unit]],
    [T.pf.owner, L(groups[x.group].owner)],
    [T.pf.trap, `${T.traps[x.trap].name}. ${T.traps[x.trap].check}`],
    [T.pf.result, withUnit(format, res)],
  ];
}

// ——— CSV з захистом від формул і BOM для Excel
const cell = (v) => {
  const s = String(v);
  const safe = /^[=+@\-\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
};
export function toCsv(rows, lang) {
  const d = lang === 'en' ? ',' : ';';
  return rows.map((r) => r.map(cell).join(d)).join('\r\n');
}
export function download(name, text) {
  const url = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function dictionaryRows(list, T, lang, format) {
  const L = (o) => o[lang];
  return [T.csvCols, ...list.map((x) => {
    const opt = x.options[x.answer];
    const res = x.results[x.answer];
    return [x.no, L(groups[x.group].label), L(x.title), L(x.question), L(opt.label), equation(format, res), withUnit(format, res),
      T.unitNames[x.unit], L(periods[x.period]), L(groups[x.group].owner), T.traps[x.trap].name];
  })];
}
