// Результат запуску: помилка з поясненням, кілька таблиць результату (по одній на інструкцію з рядками),
// підсумок змін, час, CSV. Значення показуються як текст, тож вміст бази не може виконати код на сторінці.
import { useState } from 'react';
import { Icon } from '../../dashboard/src/icons.jsx';

export function errorText(T, error) {
  if (!error) return '';
  const f = T.err[error.code];
  return typeof f === 'function' ? f(error) : f || T.err.sqlite({ detail: error.detail || error.code });
}

const csvCell = (v) => {
  if (v == null) return '';
  const s = typeof v === 'object' ? '[blob]' : String(v);
  const safe = /^[=+@\-\t\r]/.test(s) ? `'${s}` : s;
  return /[",;\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
function downloadCsv(r, name) {
  const text = [r.columns, ...r.rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Cell({ v, fmt }) {
  if (v === null || v === undefined) return <td className="sq-null">NULL</td>;
  if (typeof v === 'object') return <td className="sq-null">BLOB · {v.blob} B</td>;
  if (typeof v === 'number') return <td className="sq-n">{fmt(v)}</td>;
  return <td>{v}</td>;
}

export function ResultTable({ r, T, fmt, maxHeight }) {
  // числові стовпці вирівнюються праворуч разом із заголовком
  const numeric = r.columns.map((_, j) => r.rows.some((row) => row[j] != null) && r.rows.every((row) => row[j] == null || typeof row[j] === 'number'));
  return (
    <div className="sq-table-wrap" style={maxHeight ? { maxHeight } : undefined} tabIndex={0}>
      <table className="sq-table">
        <thead><tr>{r.columns.map((c, i) => <th key={i} scope="col" className={numeric[i] ? 'sq-n' : undefined}>{c}</th>)}</tr></thead>
        <tbody>
          {r.rows.map((row, i) => <tr key={i}>{row.map((v, j) => <Cell key={j} v={v} fmt={fmt} />)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function Results({ out, T, fmt, compact, name = 'result' }) {
  const [tab, setTab] = useState(0);
  if (!out) return null;
  const tables = (out.results || []).filter((r) => r.kind === 'rows');
  const changes = (out.results || []).filter((r) => r.kind === 'done').reduce((s, r) => s + (r.changes || 0), 0);
  const cur = tables[Math.min(tab, tables.length - 1)];
  return (
    <div className={'sq-results' + (compact ? ' compact' : '')} aria-live="polite">
      {!out.ok && out.error && (
        <div className="sq-error" role="alert">
          <Icon name="warning" size={16} />
          <div>
            <p>{errorText(T, out.error)}</p>
            {out.error.sql && <p className="sq-error-at">{T.errAt(out.error.index)}: <code>{out.error.sql.length > 160 ? out.error.sql.slice(0, 160) + '…' : out.error.sql}</code></p>}
            {out.rolledBack && <p className="sq-error-at">{T.rolledBack}</p>}
          </div>
        </div>
      )}
      {tables.length > 1 && (
        <div className="sq-tabs" role="tablist">
          {tables.map((r, i) => (
            <button type="button" role="tab" key={i} aria-selected={i === tab} className={i === tab ? 'on' : ''} onClick={() => setTab(i)}>
              {T.resultN(i + 1)} <small>{r.rows.length}{r.more ? '+' : ''}</small>
            </button>
          ))}
        </div>
      )}
      {cur && (cur.columns.length ? <ResultTable r={cur} T={T} fmt={fmt} maxHeight={compact ? 280 : 440} /> : null)}
      <div className="sq-status">
        {out.ok && !tables.length && !changes && <span>{T.noResult}</span>}
        {cur && <span>{T.rowsShown(cur.rows.length, cur.more)}</span>}
        {changes > 0 && <span>{T.changes(changes)}</span>}
        {out.ok && out.ms !== undefined && <span>{T.ms(out.ms)}</span>}
        {out.inTx && <span className="sq-warn">{T.inTx}</span>}
        <span className="sm-sp" />
        {cur && cur.rows.length > 0 && <button type="button" className="sq-link" onClick={() => downloadCsv(cur, name + '.csv')}><Icon name="download" size={13} />{T.csv}</button>}
      </div>
    </div>
  );
}
