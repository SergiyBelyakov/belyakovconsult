// Довідник SQL: розділи з синтаксисом, поясненням і прикладом, який запускається на відповідній схемі
import { useState } from 'react';
import { REFERENCE } from '../lessons/reference.js';
import { CodeBlock } from '../editor.jsx';
import { Example } from '../runner.jsx';

export default function Reference({ ctx }) {
  const { T, lang, schemaTitle } = ctx;
  const i = lang === 'uk' ? 0 : 1;
  const [open, setOpen] = useState(null);
  const name = (n) => (Array.isArray(n) ? n[i] : n);
  return (
    <div className="sq-ref">
      <nav className="sq-ref-nav glass" aria-label={T.nav.reference}>
        {REFERENCE.map((s) => <a key={s.id} href={'#ref-' + s.id}>{s.title[i]}</a>)}
      </nav>
      <div className="sq-ref-main">
        {REFERENCE.map((s) => (
          <section key={s.id} id={'ref-' + s.id} className="sq-block glass" aria-labelledby={'rh-' + s.id}>
            <h3 id={'rh-' + s.id}>{s.title[i]}</h3>
            {s.items.map((it, k) => {
              const key = s.id + k;
              return (
                <article key={key} className="sq-ref-item">
                  <h4>{name(it.name)}</h4>
                  <p className="kp-prose">{it.about[i]}</p>
                  <CodeBlock code={it.syntax} />
                  {it.example && (open === key
                    ? <Example ctx={ctx} schema={it.schema || 'sales'} sql={it.example} write={it.write} title={`${T.schema}: ${schemaTitle(it.schema || 'sales')}`} />
                    : <button type="button" className="sq-link" onClick={() => setOpen(key)}>{T.runExample} →</button>)}
                </article>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
