// Редактор із запуском: для прикладів, завдань (з перевіркою) і пісочниці
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button } from '../../dashboard/src/ui.jsx';
import { SqlEditor, CodeBlock } from './editor.jsx';
import { Results, errorText } from './results.jsx';
import { localizeSql } from './lessons/curriculum.js';

// Приклад: код лише для читання, кнопки «Запустити» і «У редактор», результат під кодом
export function Example({ ctx, schema, sql, write, title, onToEditor }) {
  const { T, lang, db, fmt } = ctx;
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const code = localizeSql(sql, lang);
  useEffect(() => setOut(null), [code]);
  const run = async () => {
    setBusy(true);
    const r = await db.exec({ schema, lang, sql: code, mode: write ? 'write' : 'read' });
    setOut(r); setBusy(false);
    ctx.track('run_example', { schema, ok: r.ok });
  };
  return (
    <div className="sq-example">
      {title && <h4 className="sq-example-title">{title}{write && <span className="sq-badge">{T.modeWrite}</span>}</h4>}
      <CodeBlock code={code} />
      <div className="sq-example-actions">
        <Button kind="primary" icon="play" onClick={run} disabled={busy || !db.ready}>{busy ? T.running : T.runExample}</Button>
        {onToEditor && <Button icon="edit" onClick={() => onToEditor(code)}>{T.toEditor}</Button>}
      </div>
      <Results out={out} T={T} fmt={fmt} compact name={schema} />
    </div>
  );
}

// Редактор з запуском (і перевіркою, якщо передано task)
export function Runner({ ctx, schema, initial = '', mode = 'read', task, storeKey, onSolved, rows = 7, injectRef }) {
  const { T, lang, db, fmt } = ctx;
  const load = () => { try { return (storeKey && localStorage.getItem(storeKey)) ?? initial; } catch { return initial; } };
  const [sql, setSql] = useState(load);
  const [out, setOut] = useState(null);
  const [verdict, setVerdict] = useState(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    if (!storeKey) return undefined;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { try { localStorage.setItem(storeKey, sql); } catch { /* приватний режим */ } }, 400);
    return () => clearTimeout(timer.current);
  }, [sql, storeKey]);
  // зовнішня вставка тексту (з прикладу, провідника, бібліотеки скриптів)
  // how: true замінює весь текст, 'word' дописує ім’я в кінець рядка, інакше новий абзац
  if (injectRef) injectRef.current = (text, how) => setSql((s) => {
    if (how === true || !s.trim()) return text;
    if (how === 'word') return s.replace(/[ \t]*$/, '') + (/[\s(,.]$/.test(s.replace(/[ \t]*$/, '')) ? '' : ' ') + text;
    return s.replace(/\s*$/, '') + '\n\n' + text;
  });

  const run = async (code = sql) => {
    setBusy(true); setVerdict(null);
    const r = await db.exec({ schema, lang, sql: code, mode });
    setOut(r); setBusy(false);
    ctx.onRun && ctx.onRun({ schema, sql: code, ok: r.ok, mode });
    ctx.track('run', { schema, ok: r.ok, mode });
  };
  const check = async () => {
    setBusy(true);
    const ref = localizeSql(task.ref, lang);
    const r = await db.check({ schema, lang, sql, ref, verify: task.verify && localizeSql(task.verify, lang), ordered: !!task.ordered, write: !!task.write });
    setBusy(false);
    setOut(r.results ? { ok: r.ok && r.verdict !== 'error', results: r.results, ms: r.ms, error: r.error } : r);
    if (r.ok && r.verdict && r.verdict !== 'error') {
      setVerdict(r);
      if (r.verdict === 'ok') onSolved && onSolved(task.id);
    } else setVerdict(null);
    ctx.track('check', { task: task.id, verdict: r.verdict || 'error' });
  };

  const vText = verdict && (verdict.verdict === 'cols' ? T.verdict.cols(verdict.got, verdict.exp) : verdict.verdict === 'rows' ? T.verdict.rows(verdict.got, verdict.exp) : T.verdict[verdict.verdict]);

  return (
    <div className="sq-runner">
      <SqlEditor value={sql} onChange={setSql} onRun={(s) => run(s)} label={T.editor} rows={rows} />
      <div className="sq-actions">
        <Button kind={task ? 'ghost' : 'primary'} icon="play" onClick={() => run()} disabled={busy || !db.ready}>{busy ? T.running : T.run}<kbd>{T.runHint}</kbd></Button>
        {task && <Button kind="primary" icon="check" onClick={check} disabled={busy || !db.ready || !sql.trim()}>{busy ? T.checking : T.check}</Button>}
        {task && <button type="button" className="sq-link" onClick={() => setHint(!hint)} aria-expanded={hint}><Icon name="bulb" size={14} />{T.hint}</button>}
        {task && <button type="button" className="sq-link" onClick={() => setSolution(!solution)} aria-expanded={solution}><Icon name="eye" size={14} />{T.solution}</button>}
        <span className="sm-sp" />
        {mode === 'write' && <span className="sq-badge">{T.modeWrite}</span>}
      </div>
      {task && hint && <p className="sq-hint">{task.hint[lang === 'uk' ? 0 : 1]}</p>}
      {task && solution && (
        <div className="sq-solution">
          <CodeBlock code={localizeSql(task.ref, lang)} />
          <p className="kp-sub">{T.solutionNote}</p>
          <button type="button" className="sq-link" onClick={() => setSql(localizeSql(task.ref, lang))}><Icon name="edit" size={13} />{T.toEditor}</button>
        </div>
      )}
      {verdict && (
        <div className={'sq-verdict ' + (verdict.verdict === 'ok' ? 'ok' : 'bad')} role="status">
          <Icon name={verdict.verdict === 'ok' ? 'check' : 'warning'} size={16} />
          <p>{vText}</p>
        </div>
      )}
      <Results out={out} T={T} fmt={fmt} compact={!!task} name={schema} />
    </div>
  );
}

export { errorText };
