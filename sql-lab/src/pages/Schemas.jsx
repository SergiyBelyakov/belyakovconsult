// Схеми даних: опис, діаграма зв’язків (рівні за глибиною посилань) і таблиці з поясненнями стовпців
import { useEffect } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button } from '../../../dashboard/src/ui.jsx';
import { SCHEMA_IDS, SCHEMA_INFO } from '../data/index.js';

export default function Schemas({ ctx }) {
  const { T, lang, route, navigate, metas, loadMeta, db } = ctx;
  const i = lang === 'uk' ? 0 : 1;
  const schema = route.schema || 'sales';
  useEffect(() => { if (db.ready) loadMeta(schema); }, [schema, db.ready]);
  const info = SCHEMA_INFO[schema];
  const meta = metas[schema];
  return (
    <>
      <div className="sq-schema-tabs" role="tablist" aria-label={T.schema}>
        {SCHEMA_IDS.map((id) => (
          <button type="button" role="tab" key={id} aria-selected={id === schema} className={'sq-schema-tab' + (id === schema ? ' on' : '')} onClick={() => navigate({ view: 'schemas', schema: id })}>
            <b>{SCHEMA_INFO[id].title[i]}</b>
            <small>{T.tablesCount(Object.keys(SCHEMA_INFO[id].tables).length)}</small>
          </button>
        ))}
      </div>
      <section className="panel glass sq-schema-about">
        <div className="panel-head">
          <div><h3>{info.title[i]}</h3><p className="panel-sub">{info.about[i]}</p></div>
          <Button kind="primary" icon="terminal" onClick={() => navigate({ view: 'play', schema })}>{T.openPlay}</Button>
        </div>
        {meta ? <Diagram meta={meta} info={info} T={T} /> : <p className="kp-sub">{T.loading}</p>}
      </section>
      <div className="sq-tables">
        {Object.entries(info.tables).map(([name, tb]) => {
          const m = meta && meta.find((x) => x.name === name);
          return (
            <article key={name} className="sq-tcard glass">
              <header><h4><code>{name}</code></h4>{m && <span className="kp-sub">{m.rows} {T.rows}</span>}</header>
              <p className="kp-sub">{tb.about[i]}</p>
              <table className="sq-cols">
                <tbody>
                  {Object.entries(tb.cols).map(([c, d]) => {
                    const col = m && m.columns.find((x) => x.name === c);
                    return (
                      <tr key={c}>
                        <th scope="row">{col && col.pk ? <Icon name="key" size={11} /> : null}<code>{c}</code></th>
                        <td className="sq-type">{col ? col.type.toLowerCase() : ''}</td>
                        <td>{d[i]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </article>
          );
        })}
      </div>
    </>
  );
}

// Діаграма: таблиці-довідники ліворуч, таблиці подій праворуч; лінія від стовпця-посилання до таблиці, на яку він посилається
function Diagram({ meta, info, T }) {
  const links = [];
  for (const t of meta) for (const f of t.fks) links.push([t.name, f.col, f.ref]);
  for (const l of info.links || []) if (!links.some((x) => x[0] === l[0] && x[1] === l[1])) links.push(l);
  const depth = {};
  const d = (name, seen = new Set()) => {
    if (depth[name] !== undefined) return depth[name];
    if (seen.has(name)) return 0;
    seen.add(name);
    const parents = links.filter((l) => l[0] === name && l[2] !== name).map((l) => d(l[2], seen));
    return (depth[name] = parents.length ? Math.max(...parents) + 1 : 0);
  };
  meta.forEach((t) => d(t.name));
  // довідник ставимо в стовпчик просто перед найближчою таблицею, що на нього посилається, щоб лінії не перетинали чужі таблиці
  for (let pass = 0; pass < meta.length; pass++) {
    let moved = false;
    for (const t of meta) {
      const kids = links.filter((l) => l[2] === t.name && l[0] !== t.name).map((l) => depth[l[0]]);
      if (kids.length && Math.min(...kids) - 1 > depth[t.name]) { depth[t.name] = Math.min(...kids) - 1; moved = true; }
    }
    if (!moved) break;
  }
  const levels = Math.max(...Object.values(depth)) + 1;
  // порядок у стовпчику: за середньою позицією пов’язаних таблиць (кілька проходів), щоб менше перетинів
  const order = {};
  meta.forEach((t, k) => { order[t.name] = k; });
  const near = (name) => links.flatMap((l) => (l[0] === name ? [l[2]] : l[2] === name ? [l[0]] : [])).filter((n) => n !== name && depth[n] !== undefined);
  for (let pass = 0; pass < 4; pass++) {
    for (let lv = 0; lv < levels; lv++) {
      const col = meta.filter((t) => depth[t.name] === lv).map((t) => {
        const ns = near(t.name).map((n) => order[n]);
        return { name: t.name, key: ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : order[t.name] };
      }).sort((a, b) => a.key - b.key);
      const slots = col.map((c) => order[c.name]).sort((a, b) => a - b);
      col.forEach((c, k) => { order[c.name] = slots[k]; });
    }
  }
  const W = 176, GAP = 64, ROW = 17, HEAD = 26;
  const boxes = {};
  const colY = Array(levels).fill(12);
  for (const t of [...meta].sort((a, b) => order[a.name] - order[b.name])) {
    const keys = t.columns.filter((c) => c.pk || links.some((l) => l[0] === t.name && l[1] === c.name));
    const h = HEAD + keys.length * ROW + 22;
    const lv = depth[t.name];
    boxes[t.name] = { x: 12 + lv * (W + GAP), y: colY[lv], h, keys, more: t.columns.length - keys.length, rows: t.rows };
    colY[lv] += h + 18;
  }
  const width = 24 + levels * W + (levels - 1) * GAP, height = Math.max(...colY);
  return (
    <div className="sq-diagram" tabIndex={0} role="img" aria-label={T.diagram}>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
        {links.map(([from, col, to], k) => {
          const a = boxes[from], b = boxes[to];
          if (!a || !b) return null;
          const ry = a.y + HEAD + a.keys.findIndex((c) => c.name === col) * ROW + ROW / 2 + 2;
          const x1 = a.x, x2 = b.x + W, y2 = b.y + 14;
          const mx = (x1 + x2) / 2;
          return <path key={k} d={`M${x1} ${ry} C${mx} ${ry} ${mx} ${y2} ${x2} ${y2}`} className="sq-er-link" />;
        })}
        {meta.map((t) => {
          const b = boxes[t.name];
          return (
            <g key={t.name} transform={`translate(${b.x} ${b.y})`}>
              <rect width={W} height={b.h} rx="8" className="sq-er-box" />
              <text x="12" y="18" className="sq-er-title">{t.name}</text>
              <text x={W - 10} y="18" textAnchor="end" className="sq-er-rows">{b.rows}</text>
              <line x1="0" x2={W} y1={HEAD - 4} y2={HEAD - 4} className="sq-er-sep" />
              {b.keys.map((c, k) => (
                <text key={c.name} x="12" y={HEAD + k * ROW + 12} className={c.pk ? 'sq-er-pk' : 'sq-er-fk'}>{c.pk ? '◆ ' : '→ '}{c.name}</text>
              ))}
              {b.more > 0 && <text x="12" y={HEAD + b.keys.length * ROW + 12} className="sq-er-more">+ {b.more}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
