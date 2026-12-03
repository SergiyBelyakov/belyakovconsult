// Мова опису кейсів: t() дає три мови, c() варіант розрахунку, item() кейс.
// Вираз варіанта: індекс рядка даних або вкладена операція (див. calculate.mjs).
export const t = (uk, en, pt) => ({ uk, en, pt });
export const c = (label, expression, explanation, unit) => ({ label, expression, explanation, unit });
export const op = (operator, ...args) => [operator, ...args];
export const add = (...args) => op('add', ...args);
export const sub = (left, right) => op('sub', left, right);
export const mul = (left, right) => op('mul', left, right);
export const div = (left, right) => op('div', left, right);
export const pct = (left, right) => op('pct', left, right);
export const per1000 = (left, right) => op('per1000', left, right);
export const avg = (...args) => op('avg', ...args);
export const abs = (value) => op('abs', value);
export const median = (...args) => op('median', ...args);
export const rmse = (...args) => op('rmse', ...args);
export const growth = (current, base) => pct(sub(current, base), base);
// trap: головна пастка кейсу (traps у strings.mjs)
export const item = (id, group, unit, period, title, question, records, options, answer, trap) => (
  { id, group, unit, period, title, question, records, options, answer, trap }
);
