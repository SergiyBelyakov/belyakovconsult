// Редактор SQL: textarea з підсвіткою синтаксису під нею, номерами рядків і клавішами
// Ctrl/Cmd+Enter (запуск, або запуск виділеного), Tab (два пробіли), Enter (зберігає відступ).
import { useLayoutEffect, useRef } from 'react';

const KEYWORDS = new Set(('select from where and or not in is null like between exists as on join left right full outer inner cross natural using ' +
  'group by having order asc desc limit offset distinct all union intersect except with recursive case when then else end ' +
  'insert into values update set delete create table view index trigger drop alter add column primary key foreign references unique default ' +
  'begin commit rollback transaction savepoint release returning conflict do nothing replace if explain query plan pragma attach detach vacuum ' +
  'over partition rows range preceding following current row unbounded window filter collate glob escape cast integer real text blob numeric true false').split(' '));

const TOKEN = /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^']|'')*'?)|("(?:[^"]|"")*"?|`[^`]*`?|\[[^\]]*\]?)|(\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_\u0400-\u04FF][\w\u0400-\u04FF]*)|(\s+)|([^\sA-Za-z_\d'"`[\u0400-\u04FF]+)/gi;

export function highlight(code) {
  const out = [];
  let m, i = 0;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(code))) {
    if (m.index === TOKEN.lastIndex) TOKEN.lastIndex++;
    const [text, com, str, ident, num, word] = m;
    let cls = null;
    if (com) cls = 'sq-com';
    else if (str) cls = 'sq-str';
    else if (ident) cls = 'sq-id';
    else if (num) cls = 'sq-num';
    else if (word) {
      const lw = word.toLowerCase();
      if (KEYWORDS.has(lw)) cls = 'sq-kw';
      else if (code[m.index + word.length] === '(') cls = 'sq-fn';
    }
    out.push(cls ? <span key={i++} className={cls}>{text}</span> : text);
  }
  return out;
}

export function CodeBlock({ code }) {
  return <pre className="sq-code"><code>{highlight(code)}</code></pre>;
}

export function SqlEditor({ value, onChange, onRun, label, rows = 8, id }) {
  const ta = useRef(null), pre = useRef(null), gutter = useRef(null);
  const lines = Math.max(rows, value.split('\n').length);

  const sync = () => {
    if (!ta.current) return;
    pre.current.scrollTop = ta.current.scrollTop;
    pre.current.scrollLeft = ta.current.scrollLeft;
    gutter.current.scrollTop = ta.current.scrollTop;
  };
  useLayoutEffect(sync, [value]);

  const insert = (text, selectBack = 0) => {
    const el = ta.current;
    const s = el.selectionStart, e = el.selectionEnd;
    const next = value.slice(0, s) + text + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + text.length - selectBack; });
  };

  const onKeyDown = (e) => {
    const el = e.currentTarget;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      const sel = value.slice(el.selectionStart, el.selectionEnd);
      onRun && onRun(sel.trim() ? sel : value);
      return;
    }
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      // Tab вставляє відступ; Esc, потім Tab виводить фокус із редактора (не пастка для клавіатури)
      if (el.dataset.escaped === '1') { el.dataset.escaped = ''; return; }
      e.preventDefault(); insert('  '); return;
    }
    if (e.key === 'Escape') { el.dataset.escaped = '1'; return; }
    if (e.key === 'Enter' && !e.shiftKey) {
      const start = value.lastIndexOf('\n', el.selectionStart - 1) + 1;
      const indent = value.slice(start).match(/^[ \t]*/)[0];
      if (indent) { e.preventDefault(); insert('\n' + indent); }
    }
  };

  return (
    <div className="sq-editor" style={{ '--rows': Math.min(lines, 22) }}>
      <div className="sq-gutter" ref={gutter} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => <span key={i}>{i + 1}</span>)}
      </div>
      <div className="sq-area">
        <pre className="sq-hl" ref={pre} aria-hidden="true"><code>{highlight(value)}{'\n'}</code></pre>
        <textarea
          id={id}
          ref={ta}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
          onScroll={sync}
          onKeyDown={onKeyDown}
        />
      </div>
    </div>
  );
}
