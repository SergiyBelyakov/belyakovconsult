// Статична перевірка тексту SQL перед виконанням. Це перший шар захисту: він дає зрозуміле пояснення,
// а справжній контроль робить авторизатор SQLite у core.js (його не обійти коментарями чи регістром).
export const LIMITS = {
  sqlChars: 20000,        // довжина скрипта
  statements: 25,         // інструкцій за один запуск
  timeMs: 3000,           // час виконання до зупинки
  showRows: 1000,         // рядків у таблиці результату
  checkRows: 5000,        // рядків для перевірки завдання
  stringBytes: 1000000,   // найбільший рядок або BLOB
};

// Прибирає коментарі й рядкові літерали, щоб шукати ключові слова лише в коді
export function stripSql(sql) {
  let out = '', i = 0;
  while (i < sql.length) {
    const c = sql[i], n = sql[i + 1];
    if (c === '-' && n === '-') { while (i < sql.length && sql[i] !== '\n') i++; out += ' '; continue; }
    if (c === '/' && n === '*') { const e = sql.indexOf('*/', i + 2); i = e < 0 ? sql.length : e + 2; out += ' '; continue; }
    if (c === "'" || c === '"' || c === '`' || c === '[') {
      const close = c === '[' ? ']' : c; let j = i + 1;
      while (j < sql.length) { if (sql[j] === close) { if (sql[j + 1] === close && close !== ']') { j += 2; continue; } break; } j++; }
      out += c === "'" ? " '' " : ' x '; i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}

const READ_PRAGMAS = new Set(['table_info', 'table_xinfo', 'table_list', 'foreign_key_list', 'index_list', 'index_info', 'index_xinfo']);
export const isReadPragma = (name) => READ_PRAGMAS.has(String(name || '').toLowerCase());

// Повертає null або { code, word } для зрозумілого повідомлення
export function lint(sql, mode) {
  if (!sql || !sql.trim()) return { code: 'empty' };
  if (sql.length > LIMITS.sqlChars) return { code: 'tooLong', n: LIMITS.sqlChars };
  const code = stripSql(sql).toLowerCase();
  const word = (re) => { const m = code.match(re); return m ? m[1] || m[0] : null; };
  let w;
  if ((w = word(/\b(attach|detach)\b/))) return { code: 'attach', word: w.toUpperCase() };
  if ((w = word(/\b(load_extension|fts3_tokenizer|readfile|writefile|edit)\s*\(/))) return { code: 'function', word: w };
  if ((w = word(/\b(vacuum)\b/))) return { code: 'vacuum', word: 'VACUUM' };
  const pragma = code.match(/\bpragma\s+(?:\w+\s*\.\s*)?(\w+)\s*(=|\()?/);
  if (pragma && !(isReadPragma(pragma[1]) && pragma[2] !== '=')) return { code: 'pragma', word: 'PRAGMA ' + pragma[1] };
  if (mode !== 'write' && (w = word(/\b(insert|update|delete|replace|create|drop|alter|reindex|analyze)\b/))) {
    // UPDATE/DELETE/INSERT ... може стояти лише як інструкція, тож шукаємо їх на початку інструкції
    const stmts = code.split(';').map((s) => s.trim().replace(/^\(+/, ''));
    const hit = stmts.find((s) => /^(with\b[\s\S]*?\)\s*)?(insert|update|delete|replace|create|drop|alter|reindex|analyze)\b/.test(s));
    if (hit) return { code: 'readOnly', word: hit.match(/\b(insert|update|delete|replace|create|drop|alter|reindex|analyze)\b/)[1].toUpperCase() };
  }
  return null;
}
