// Пісочниця: вибір схеми, провідник таблиць, редактор з режимами «Читання» і «Пісочниця», готові скрипти за рівнями, історія
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button, Segmented } from '../../../dashboard/src/ui.jsx';
import { SCHEMA_IDS, SCHEMA_INFO } from '../data/index.js';
import { RECIPES } from '../lessons/recipes.js';
import { localizeSql } from '../lessons/curriculum.js';
import { Runner } from '../runner.jsx';

const START = {
  sales: 'SELECT s.name AS store, count(*) AS orders\nFROM orders o\nJOIN stores s ON s.store_id = o.store_id\nGROUP BY s.name\nORDER BY orders DESC;',
  community: 'SELECT name, kind, population, distance_km\nFROM settlements\nORDER BY population DESC;',
  procurement: 'SELECT method, count(*) AS tenders, round(sum(expected_value)) AS expected\nFROM tenders\nGROUP BY method;',
  programme: 'SELECT a.name, count(DISTINCT d.beneficiary_id) AS people\nFROM distributions d\nJOIN activities a ON a.activity_id = d.activity_id\nGROUP BY a.name;',
};

export default function Play({ ctx }) {
  const { T, lang, route, navigate, metas, loadMeta, db, history } = ctx;
  const i = lang === 'uk' ? 0 : 1;
  const schema = route.schema || 'sales';
  const [mode, setMode] = useState('read');
  const [level, setLevel] = useState('');
  const inject = useRef(null);
  useEffect(() => { if (db.ready) loadMeta(schema); }, [schema, db.ready]);
  const meta = metas[schema];
  const add = (text) => inject.current && inject.current(text, 'word');
  const recipes = RECIPES[schema].filter((r) => !level || String(r.level) === level);

  return (
    <>
      <div className="sq-schema-tabs" role="tablist" aria-label={T.schema}>
        {SCHEMA_IDS.map((id) => (
          <button type="button" role="tab" key={id} aria-selected={id === schema} className={'sq-schema-tab' + (id === schema ? ' on' : '')} onClick={() => navigate({ view: 'play', schema: id })}>
            <b>{SCHEMA_INFO[id].title[i]}</b>
            <small>{SCHEMA_INFO[id].about[i].split('.')[0]}.</small>
          </button>
        ))}
      </div>

      <div className="sq-play">
        <aside className="sq-explorer glass" aria-labelledby="ex-h">
          <h3 id="ex-h">{T.explorer}</h3>
          <p className="kp-sub">{T.explorerHint}</p>
          {!meta && <p className="kp-sub">{T.loading}</p>}
          {meta && meta.map((tb) => (
            <details key={tb.name} className="sq-tree">
              <summary>
                <button type="button" className="sq-ins" onClick={(e) => { e.preventDefault(); add(tb.name); }} title={T.insert}>{tb.name}</button>
                <small>{tb.rows}</small>
              </summary>
              <ul>
                {tb.columns.map((c) => (
                  <li key={c.name}>
                    <button type="button" className="sq-ins" onClick={() => add(c.name)} title={T.insert}>
                      {c.pk ? <Icon name="key" size={11} /> : tb.fks.some((f) => f.col === c.name) ? <Icon name="arrowRight" size={11} /> : <span className="sq-dot" />}
                      {c.name}
                    </button>
                    <small>{c.type.toLowerCase()}</small>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </aside>

        <section className="sq-play-main" aria-label={T.editor}>
          <div className="sq-toolbar glass">
            <Segmented value={mode} onChange={setMode} label={T.mode} options={[{ value: 'read', label: T.modeRead }, { value: 'write', label: T.modeWrite }]} />
            <span className="kp-sub">{mode === 'read' ? T.modeReadHint : T.modeWriteHint}</span>
            <span className="sm-sp" />
            <Button icon="reset" onClick={() => db.reset(schema)} disabled={!db.ready}>{T.reset}</Button>
          </div>
          <div className="glass sq-play-editor">
            <Runner key={schema} ctx={ctx} schema={schema} mode={mode} initial={START[schema]} storeKey={`sqlt-play-${lang}-${schema}`} rows={12} injectRef={inject} />
          </div>
        </section>
      </div>

      <div className="grid sm-two sq-play-extra">
        <section className="panel glass" aria-labelledby="rc-h">
          <div className="panel-head"><div><h3 id="rc-h">{T.recipes}</h3><p className="panel-sub">{T.recipesHint}</p></div></div>
          <Segmented value={level} onChange={setLevel} label={T.level} options={[{ value: '', label: T.allLevels }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))]} />
          <ul className="sq-recipes">
            {recipes.map((r, k) => (
              <li key={k}>
                <button type="button" onClick={() => { inject.current && inject.current(localizeSql(r.sql, lang), true); if (r.write) setMode('write'); window.scrollTo({ top: document.querySelector('.sq-play')?.offsetTop - 12 || 0, behavior: 'smooth' }); }}>
                  <span className="sq-num">{r.level}</span>
                  <span><b>{r.title[i]}</b><small>{r.about[i]}</small></span>
                  {r.write && <span className="sq-badge">{T.modeWrite}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel glass" aria-labelledby="hs-h">
          <div className="panel-head"><div><h3 id="hs-h">{T.history}</h3></div></div>
          {!history.filter((h) => h.schema === schema).length && <p className="kp-sub">{T.historyEmpty}</p>}
          <ul className="sq-history">
            {history.filter((h) => h.schema === schema).slice(0, 12).map((h, k) => (
              <li key={k}>
                <button type="button" onClick={() => inject.current && inject.current(h.sql, true)} title={T.insert}>
                  <Icon name={h.ok ? 'check' : 'warning'} size={13} />
                  <code>{h.sql.replace(/\s+/g, ' ').slice(0, 120)}</code>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
