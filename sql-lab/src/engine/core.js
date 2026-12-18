// Рушій тренажера SQL поверх офіційної збірки SQLite WASM. Працює у Web Worker (worker.js) і в Node для тестів.
// Шари захисту:
//   1. lint(): довжина, кількість інструкцій, заборонені команди (ATTACH, PRAGMA на запис, VACUUM, load_extension).
//   2. Авторизатор SQLite: білий список дій для режиму читання; у пісочниці дозволено змінювати дані,
//      але ніколи ATTACH/DETACH, PRAGMA на запис, віртуальні таблиці й небезпечні функції.
//   3. Ліміти SQLite (довжина рядка, глибина виразів, кількість стовпців, вкладених SELECT, тригерів),
//      захисний режим (DEFENSIVE), без довіри до схеми.
//   4. Обробник прогресу зупиняє запит після LIMITS.timeMs; головний потік додатково знищує воркер, якщо той мовчить.
//   5. Обмеження виводу: не більше LIMITS.showRows рядків у таблиці, рядки й BLOB обрізаються.
// Бази живуть лише в пам’яті браузера; мережі й файлів SQLite у WASM не має.
import { LIMITS, lint, isReadPragma } from './guard.js';
import { SCHEMAS } from '../data/index.js';

const BAD_FUNCS = new Set(['load_extension', 'fts3_tokenizer', 'readfile', 'writefile', 'edit', 'sqlite_dbpage']);

export function createEngine(sqlite3, { now = () => Date.now() } = {}) {
  const { capi, wasm, oo1 } = sqlite3;
  const A = capi;
  const dbs = new Map();       // schemaId → { db, lang }
  let guard = null;            // поточна політика авторизатора
  let deadline = 0, interrupted = false;

  const WRITE_ACTIONS = new Set([A.SQLITE_INSERT, A.SQLITE_UPDATE, A.SQLITE_DELETE, A.SQLITE_CREATE_TABLE, A.SQLITE_CREATE_TEMP_TABLE,
    A.SQLITE_CREATE_VIEW, A.SQLITE_CREATE_TEMP_VIEW, A.SQLITE_CREATE_INDEX, A.SQLITE_CREATE_TEMP_INDEX, A.SQLITE_CREATE_TRIGGER,
    A.SQLITE_CREATE_TEMP_TRIGGER, A.SQLITE_DROP_TABLE, A.SQLITE_DROP_TEMP_TABLE, A.SQLITE_DROP_VIEW, A.SQLITE_DROP_TEMP_VIEW,
    A.SQLITE_DROP_INDEX, A.SQLITE_DROP_TEMP_INDEX, A.SQLITE_DROP_TRIGGER, A.SQLITE_DROP_TEMP_TRIGGER, A.SQLITE_ALTER_TABLE,
    A.SQLITE_REINDEX, A.SQLITE_ANALYZE]);
  const ALWAYS = new Set([A.SQLITE_SELECT, A.SQLITE_READ, A.SQLITE_RECURSIVE]);
  const DML = new Set([A.SQLITE_INSERT, A.SQLITE_UPDATE, A.SQLITE_DELETE]);
  const CATALOG = /^sqlite_(master|temp_master|schema|temp_schema|sequence|stat\d)$/i;
  const NAMES = {};
  for (const k of Object.keys(A)) if (/^SQLITE_(INSERT|UPDATE|DELETE|CREATE_\w+|DROP_\w+|ALTER_TABLE|REINDEX|ANALYZE|ATTACH|DETACH|PRAGMA|TRANSACTION|SAVEPOINT)$/.test(k)) NAMES[A[k]] = k.slice(7);

  function authorizer(_p, code, s0, s1, s2) {
    const g = guard;
    if (!g) return A.SQLITE_OK;                         // внутрішні запити рушія
    if (ALWAYS.has(code)) return A.SQLITE_OK;
    if (code === A.SQLITE_FUNCTION) {
      const fn = String(s1 || '').toLowerCase();
      if (BAD_FUNCS.has(fn)) { g.denied = { code: 'function', word: fn }; return A.SQLITE_DENY; }
      return A.SQLITE_OK;
    }
    if (code === A.SQLITE_PRAGMA) {
      if (isReadPragma(s0) && (s1 == null || /^[\w.]+$/.test(s1)) && !String(s0).match(/=/)) {
        // table_info(x) передає ім'я таблиці як s1; присвоєння значень ми відсікли в lint()
        return A.SQLITE_OK;
      }
      g.denied = { code: 'pragma', word: 'PRAGMA ' + s0 }; return A.SQLITE_DENY;
    }
    if (code === A.SQLITE_ATTACH || code === A.SQLITE_DETACH) { g.denied = { code: 'attach', word: NAMES[code] }; return A.SQLITE_DENY; }
    if (code === A.SQLITE_CREATE_VTABLE || code === A.SQLITE_DROP_VTABLE) { g.denied = { code: 'vtable', word: 'VIRTUAL TABLE' }; return A.SQLITE_DENY; }
    if (code === A.SQLITE_TRANSACTION || code === A.SQLITE_SAVEPOINT) {
      if (g.mode === 'check') { g.denied = { code: 'txInCheck', word: NAMES[code] }; return A.SQLITE_DENY; }
      return A.SQLITE_OK;
    }
    if (WRITE_ACTIONS.has(code)) {
      if (g.mode === 'write' || g.mode === 'check') {
        if (g.mode === 'check' && !g.allowWrite) { g.denied = { code: 'readOnly', word: NAMES[code] }; return A.SQLITE_DENY; }
        // службові таблиці SQLite (sqlite_schema та інші) змінювати не можна навіть у пісочниці.
        // Виняток: запис у каталог, який сам SQLite робить для CREATE, DROP чи ALTER. SQLite питає про нього
        // то до, то після самої дії CREATE/DROP, тому тут лише запам'ятовуємо, а рішення ухвалює run() після підготовки:
        // запис у каталог без CREATE, DROP чи ALTER у тій самій інструкції відхиляється.
        const sys = (x) => /^sqlite_/i.test(x || '');
        if (!DML.has(code)) {
          // sqlite_sequence (AUTOINCREMENT) і sqlite_stat1 (ANALYZE) SQLite створює сам; вручну такі імена він не дозволяє
          const internal = code === A.SQLITE_CREATE_TABLE && /^sqlite_(sequence|stat\d)$/i.test(s0 || '');
          if ((sys(s0) && !internal) || sys(s1)) { g.denied = { code: 'system', word: sys(s0) ? s0 : s1 }; return A.SQLITE_DENY; }
          g.ddl = true;
        } else if (sys(s0)) {
          if (!CATALOG.test(s0)) { g.denied = { code: 'system', word: s0 }; return A.SQLITE_DENY; }
          g.catalog = s0;
        }
        return A.SQLITE_OK;
      }
      // Записи в службову таблицю sqlite_master під час підготовки схеми не приходять: guard тоді null
      g.denied = { code: 'readOnly', word: (NAMES[code] || '').replace(/_/g, ' ') }; return A.SQLITE_DENY;
    }
    g.denied = { code: 'action', word: String(code) };
    return A.SQLITE_DENY;
  }

  function progress() {
    if (now() > deadline) { interrupted = true; return 1; }
    return 0;
  }

  function hardenDb(db) {
    const p = db.pointer;
    capi.sqlite3_db_config(p, A.SQLITE_DBCONFIG_DEFENSIVE, 1, 0);
    capi.sqlite3_db_config(p, A.SQLITE_DBCONFIG_TRUSTED_SCHEMA, 0, 0);
    if (A.SQLITE_DBCONFIG_ENABLE_LOAD_EXTENSION !== undefined) capi.sqlite3_db_config(p, A.SQLITE_DBCONFIG_ENABLE_LOAD_EXTENSION, 0, 0);
    const lim = (k, v) => { if (A[k] !== undefined) capi.sqlite3_limit(p, A[k], v); };
    lim('SQLITE_LIMIT_LENGTH', LIMITS.stringBytes);
    lim('SQLITE_LIMIT_SQL_LENGTH', LIMITS.sqlChars * 4);
    lim('SQLITE_LIMIT_COLUMN', 200);
    lim('SQLITE_LIMIT_EXPR_DEPTH', 200);
    lim('SQLITE_LIMIT_COMPOUND_SELECT', 50);
    lim('SQLITE_LIMIT_VDBE_OP', 50000);
    lim('SQLITE_LIMIT_FUNCTION_ARG', 32);
    lim('SQLITE_LIMIT_ATTACHED', 0);
    lim('SQLITE_LIMIT_LIKE_PATTERN_LENGTH', 1000);
    lim('SQLITE_LIMIT_VARIABLE_NUMBER', 100);
    lim('SQLITE_LIMIT_TRIGGER_DEPTH', 10);
    lim('SQLITE_LIMIT_WORKER_THREADS', 0);
    capi.sqlite3_set_authorizer(p, authorizer, 0);
    capi.sqlite3_progress_handler(p, 1000, progress, 0);
  }

  function build(schemaId, lang) {
    const old = dbs.get(schemaId);
    if (old) { try { old.db.close(); } catch { /* вже закрито */ } }
    const S = SCHEMAS[schemaId];
    if (!S) throw new Error('unknown schema ' + schemaId);
    const db = new oo1.DB(':memory:', 'c');
    guard = null; deadline = Infinity;
    const { ddl, data } = S.build(lang);
    db.exec(ddl);
    db.exec('BEGIN');
    for (const [table, rows] of Object.entries(data)) {
      if (!rows.length) continue;
      const cols = Object.keys(rows[0]);
      const st = db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
      for (const r of rows) { st.bind(cols.map((c) => r[c] ?? null)).stepReset(); }
      st.finalize();
    }
    db.exec('COMMIT');
    hardenDb(db);
    const entry = { db, lang };
    dbs.set(schemaId, entry);
    return entry;
  }

  const get = (schemaId, lang) => {
    const e = dbs.get(schemaId);
    return e && e.lang === lang ? e : build(schemaId, lang);
  };

  // Опис схеми для провідника: таблиці, стовпці, ключі, кількість рядків
  function meta(schemaId, lang) {
    const { db } = get(schemaId, lang);
    guard = null; deadline = Infinity;
    const tables = db.selectValues("SELECT name FROM sqlite_schema WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY rowid");
    const kinds = Object.fromEntries(db.selectArrays("SELECT name, type FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'"));
    return tables.map((t) => ({
      name: t,
      view: kinds[t] === 'view',
      rows: db.selectValue(`SELECT count(*) FROM "${t.replace(/"/g, '""')}"`),
      columns: db.selectObjects(`SELECT name, type, pk, "notnull" AS nn FROM pragma_table_info('${t.replace(/'/g, "''")}')`),
      fks: db.selectObjects(`SELECT "from" AS col, "table" AS ref, "to" AS refCol FROM pragma_foreign_key_list('${t.replace(/'/g, "''")}')`),
    }));
  }

  // Значення стовпця поточного рядка у вигляді, зручному для JSON
  function cell(pStmt, i) {
    switch (capi.sqlite3_column_type(pStmt, i)) {
      case A.SQLITE_NULL: return null;
      case A.SQLITE_INTEGER: {
        const d = capi.sqlite3_column_double(pStmt, i);
        return Number.isSafeInteger(d) ? d : String(capi.sqlite3_column_int64(pStmt, i));
      }
      case A.SQLITE_FLOAT: return capi.sqlite3_column_double(pStmt, i);
      case A.SQLITE_BLOB: return { blob: capi.sqlite3_column_bytes(pStmt, i) };
      default: {
        const s = capi.sqlite3_column_text(pStmt, i) ?? '';
        return s.length > 2000 ? s.slice(0, 2000) + '…' : s;
      }
    }
  }

  // Виконати скрипт з кількох інструкцій. mode: 'read' | 'write' | 'check'
  function run(db, sql, mode, { maxRows = LIMITS.showRows, allowWrite = false } = {}) {
    const bad = lint(sql, mode === 'write' || allowWrite ? 'write' : 'read');
    if (bad) return { ok: false, error: bad, results: [] };
    const results = [];
    const p = db.pointer;
    const t0 = now();
    deadline = t0 + LIMITS.timeMs; interrupted = false;
    guard = { mode, allowWrite, denied: null, ddl: false, catalog: null };
    const stack = wasm.scopedAllocPush();
    let pStmt = 0, index = 0;
    try {
      let len = wasm.jstrlen(sql);
      const ppStmt = wasm.scopedAlloc(2 * wasm.ptr.size + len + 1);
      const pzTail = wasm.ptr.add(ppStmt, wasm.ptr.size);
      let pSql = wasm.ptr.add(pzTail, wasm.ptr.size);
      const pStart = pSql, pEnd = wasm.ptr.add(pSql, len);
      wasm.jstrcpy(sql, wasm.heap8(), pSql, len, false);
      wasm.poke8(pEnd, 0);
      const bytes = new TextEncoder().encode(sql);
      const offsetToChar = (ptr) => new TextDecoder().decode(bytes.subarray(0, Number(wasm.ptr.add(ptr, -pStart)))).length;
      while (pSql && wasm.peek8(pSql)) {
        wasm.pokePtr([ppStmt, pzTail], 0);
        const from = offsetToChar(pSql);
        guard.ddl = false; guard.catalog = null;
        const rc = capi.sqlite3_prepare_v3(p, pSql, len, 0, ppStmt, pzTail);
        if (rc !== 0) return fail(rc, from, null);
        pStmt = wasm.peekPtr(ppStmt);
        if (guard.catalog && !guard.ddl) { guard.denied = { code: 'system', word: guard.catalog }; return fail(A.SQLITE_AUTH, from, null); }
        pSql = wasm.peekPtr(pzTail);
        len = Number(wasm.ptr.add(pEnd, -pSql));
        if (!pStmt) continue;
        if (++index > LIMITS.statements) return { ok: false, error: { code: 'tooMany', n: LIMITS.statements }, results };
        const text = capi.sqlite3_sql(pStmt).trim();
        const nCol = capi.sqlite3_column_count(pStmt);
        const columns = [];
        for (let i = 0; i < nCol; i++) columns.push(capi.sqlite3_column_name(pStmt, i));
        const rows = []; let more = false, total = 0;
        const before = capi.sqlite3_total_changes(p);
        let s;
        while ((s = capi.sqlite3_step(pStmt)) === A.SQLITE_ROW) {
          total++;
          if (rows.length < maxRows) { const r = new Array(nCol); for (let i = 0; i < nCol; i++) r[i] = cell(pStmt, i); rows.push(r); }
          else { more = true; if (total > maxRows) break; }
        }
        if (s !== A.SQLITE_ROW && s !== A.SQLITE_DONE) return fail(s, from, text);
        const changes = capi.sqlite3_total_changes(p) - before;
        results.push({ sql: text, columns, rows, more, changes: nCol ? 0 : changes, kind: nCol ? 'rows' : 'done', readonly: !!capi.sqlite3_stmt_readonly(pStmt) });
        capi.sqlite3_finalize(pStmt); pStmt = 0;
      }
      return { ok: true, results, ms: Math.max(0, Math.round(now() - t0)) };
    } finally {
      if (pStmt) capi.sqlite3_finalize(pStmt);
      wasm.scopedAllocPop(stack);
      guard = null; deadline = Infinity;
    }

    function fail(rc, from, text) {
      const g = guard;
      const msg = capi.sqlite3_errmsg(p);
      let error;
      if (interrupted) error = { code: 'timeout', n: LIMITS.timeMs / 1000 };
      else if (g && g.denied) error = { ...g.denied };
      else if (/too big|string or blob/i.test(msg)) error = { code: 'tooBig' };
      else error = { code: 'sqlite', detail: msg };
      error.index = index + (text ? 0 : 1);
      error.from = from;
      if (text) error.sql = text;
      return { ok: false, error, results };
    }
  }

  function exec({ schema, lang, sql, mode = 'read' }) {
    const { db } = get(schema, lang);
    const out = run(db, sql, mode === 'write' ? 'write' : 'read');
    // відкрита користувачем транзакція не повинна лишатися висіти між запусками
    if (capi.sqlite3_get_autocommit(db.pointer) === 0 && !out.ok) { guard = null; try { db.exec('ROLLBACK'); } catch { /* немає транзакції */ } out.rolledBack = true; }
    out.inTx = capi.sqlite3_get_autocommit(db.pointer) === 0;
    return out;
  }

  // Порівняння результату користувача з еталонним
  const norm = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v && typeof v === 'object' ? '[blob]' : v);
  const key = (r) => JSON.stringify(r.map(norm));
  function compare(got, exp, ordered) {
    if (!got) return { verdict: 'noRows' };
    if (got.columns.length !== exp.columns.length) return { verdict: 'cols', got: got.columns.length, exp: exp.columns.length };
    if (got.rows.length !== exp.rows.length || got.more !== exp.more) return { verdict: 'rows', got: got.rows.length, exp: exp.rows.length, more: got.more };
    const g = got.rows.map(key), e = exp.rows.map(key);
    if (ordered) {
      const i = g.findIndex((k, j) => k !== e[j]);
      if (i < 0) return { verdict: 'ok' };
      const gs = [...g].sort(), es = [...e].sort();
      if (gs.every((k, j) => k === es[j])) return { verdict: 'order' };
      return { verdict: 'values', row: i + 1 };
    }
    const gs = [...g].sort(), es = [...e].sort();
    const i = gs.findIndex((k, j) => k !== es[j]);
    return i < 0 ? { verdict: 'ok' } : { verdict: 'values' };
  }

  // Перевірка завдання. Для завдань на зміну даних: еталон і відповідь виконуються в окремих точках збереження,
  // результат дивимось запитом verify, і обидві зміни відкочуються, щоб дані лишались однаковими для всіх уроків.
  function check({ schema, lang, sql, ref, verify, ordered = false, write = false }) {
    const { db } = get(schema, lang);
    const p = db.pointer;
    const lastSelect = (r) => [...r.results].reverse().find((x) => x.kind === 'rows');
    if (capi.sqlite3_get_autocommit(p) === 0) { guard = null; try { db.exec('ROLLBACK'); } catch { /* */ } }
    if (!write) {
      const mine = run(db, sql, 'check', { maxRows: LIMITS.checkRows });
      if (!mine.ok) return { ...mine, verdict: 'error' };
      const exp = run(db, ref, 'check', { maxRows: LIMITS.checkRows });
      if (!exp.ok) return { ok: false, error: { code: 'refFailed', detail: JSON.stringify(exp.error) }, results: [] };
      const got = lastSelect(mine);
      const res = compare(got, lastSelect(exp), ordered);
      return { ok: true, ...res, results: mine.results.map(trimRows), ms: mine.ms };
    }
    guard = null;
    db.exec('SAVEPOINT exp');
    let exp, mine;
    try {
      const e1 = run(db, ref, 'check', { allowWrite: true });
      if (!e1.ok) return { ok: false, error: { code: 'refFailed', detail: JSON.stringify(e1.error) }, results: [] };
      exp = run(db, verify, 'check', { maxRows: LIMITS.checkRows });
      if (!exp.ok) return { ok: false, error: { code: 'refFailed', detail: JSON.stringify(exp.error) }, results: [] };
    } finally { guard = null; db.exec('ROLLBACK TO exp'); db.exec('RELEASE exp'); }
    db.exec('SAVEPOINT mine');
    try {
      const m1 = run(db, sql, 'check', { allowWrite: true });
      if (!m1.ok) return { ...m1, verdict: 'error' };
      mine = run(db, verify, 'check', { maxRows: LIMITS.checkRows });
      if (!mine.ok) return { ...mine, verdict: 'error' };
      const res = compare(lastSelect(mine), lastSelect(exp), ordered);
      return { ok: true, ...res, results: [...m1.results, ...mine.results].map(trimRows), ms: m1.ms, rolledBack: true };
    } finally { guard = null; db.exec('ROLLBACK TO mine'); db.exec('RELEASE mine'); }
  }
  const trimRows = (r) => (r.rows.length > LIMITS.showRows ? { ...r, rows: r.rows.slice(0, LIMITS.showRows), more: true } : r);

  return {
    version: sqlite3.version.libVersion,
    meta, exec, check,
    reset: ({ schema, lang }) => { build(schema, lang); return { ok: true }; },
  };
}
