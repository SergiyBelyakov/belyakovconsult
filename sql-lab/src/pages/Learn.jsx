// Навчання: огляд п’яти рівнів і сторінка уроку (пояснення, синтаксис, приклади, завдання з перевіркою)
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button } from '../../../dashboard/src/ui.jsx';
import { LEVELS, LESSONS } from '../lessons/curriculum.js';
import { CodeBlock } from '../editor.jsx';
import { Example, Runner } from '../runner.jsx';

// `код` і **жирний** у тексті уроку
export function Rich({ text }) {
  const parts = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p));
}

export default function Learn({ ctx }) {
  const { route } = ctx;
  const lesson = route.lesson && LESSONS.find((l) => l.id === route.lesson);
  return (
    <div className="sq-learn">
      <LessonNav ctx={ctx} current={lesson} />
      <div className="sq-learn-main">{lesson ? <Lesson ctx={ctx} lesson={lesson} key={lesson.id} /> : <Overview ctx={ctx} />}</div>
    </div>
  );
}

function LessonNav({ ctx, current }) {
  const { T, lang, prog, navigate } = ctx;
  const i = lang === 'uk' ? 0 : 1;
  return (
    <nav className="sq-lnav glass" aria-label={T.lessons}>
      {LEVELS.map((lv) => {
        const ls = LESSONS.filter((l) => l.level === lv.id);
        const tasks = ls.flatMap((l) => l.tasks);
        const done = tasks.filter((t) => prog.solved[t.id]).length;
        return (
          <div key={lv.id} className="sq-lnav-level">
            <p className="sq-lnav-head"><span className="sq-num">{lv.id}</span>{lv.title[i]}<small>{done}/{tasks.length}</small></p>
            <ul>
              {ls.map((l) => {
                const all = l.tasks.length && l.tasks.every((t) => prog.solved[t.id]);
                return (
                  <li key={l.id}>
                    <a href={`?lesson=${l.id}`} className={current && current.id === l.id ? 'on' : ''} aria-current={current && current.id === l.id ? 'page' : undefined}
                      onClick={(e) => { e.preventDefault(); navigate({ view: 'learn', lesson: l.id }); }}>
                      {all ? <Icon name="check" size={13} /> : <span className="sq-dot" />}{l.title[i]}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function Overview({ ctx }) {
  const { T, lang, prog, navigate, resetProgress } = ctx;
  const i = lang === 'uk' ? 0 : 1;
  const [armed, setArmed] = useState(false);
  const next = LESSONS.find((l) => l.id === prog.lesson) || LESSONS[0];
  return (
    <>
      <div className="sq-start glass">
        <div>
          <h2>{prog.lesson ? next.title[i] : LESSONS[0].title[i]}</h2>
          <p className="kp-sub">{T.lesson} {LESSONS.indexOf(next) + 1} · {LEVELS[next.level - 1].title[i]}</p>
        </div>
        <Button kind="primary" icon="arrowRight" onClick={() => navigate({ view: 'learn', lesson: next.id })}>{prog.lesson ? T.continue : T.start}</Button>
      </div>
      <div className="sq-levels">
        {LEVELS.map((lv) => {
          const ls = LESSONS.filter((l) => l.level === lv.id);
          const tasks = ls.flatMap((l) => l.tasks);
          const done = tasks.filter((t) => prog.solved[t.id]).length;
          return (
            <article key={lv.id} className="sq-level glass">
              <div className="sq-level-head"><span className="sq-big">{lv.id}</span><div><h3>{lv.title[i]}</h3><p className="kp-sub">{T.levelDone(done, tasks.length)}</p></div></div>
              <p>{lv.about[i]}</p>
              <i className="kp-bar-track"><em style={{ width: tasks.length ? (100 * done) / tasks.length + '%' : 0 }} /></i>
              <ul>
                {ls.map((l) => (
                  <li key={l.id}><button type="button" className="sq-link" onClick={() => navigate({ view: 'learn', lesson: l.id })}>{l.title[i]}</button></li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <div className="kp-actions">
        <Button icon="reset" className={armed ? 'kp-danger' : ''} onClick={() => { if (armed) { resetProgress(); setArmed(false); } else { setArmed(true); setTimeout(() => setArmed(false), 4000); } }}>{armed ? T.resetConfirm : T.resetProgress}</Button>
      </div>
    </>
  );
}

function Lesson({ ctx, lesson }) {
  const { T, lang, prog, navigate, setLesson, solve, schemaTitle } = ctx;
  const i = lang === 'uk' ? 0 : 1;
  const idx = LESSONS.indexOf(lesson);
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const injectors = useRef({});
  useEffect(() => { setLesson(lesson.id); }, [lesson.id]);
  const toTask = (code) => {
    const first = lesson.tasks[0];
    if (first && injectors.current[first.id]) { injectors.current[first.id](code, true); document.getElementById('task-' + first.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  };
  return (
    <article className="sq-lesson">
      <header className="sq-lesson-head glass">
        <span className="kp-eyebrow">{T.lesson} {idx + 1} · {T.level} {lesson.level} · {LEVELS[lesson.level - 1].title[i]}</span>
        <h2>{lesson.title[i]}</h2>
        <p className="sq-meta"><Icon name="database" size={13} />{T.taskSchema(schemaTitle(lesson.schema))}{lesson.write && <span className="sq-badge">{T.modeWrite}</span>}</p>
      </header>

      <section className="sq-block glass" aria-labelledby="th">
        <h3 id="th">{T.theory}</h3>
        {lesson.theory[i].map((p, k) => <p key={k} className="kp-prose"><Rich text={p} /></p>)}
        <h4 className="sm-h4">{T.syntax}</h4>
        <CodeBlock code={lesson.syntax} />
      </section>

      <section className="sq-block glass" aria-labelledby="ex">
        <h3 id="ex">{T.examples}</h3>
        {lesson.examples.map((ex, k) => (
          <Example key={k} ctx={ctx} schema={ex.schema || lesson.schema} sql={ex.sql} write={ex.write} title={ex.title[i]} onToEditor={lesson.tasks.length ? toTask : null} />
        ))}
      </section>

      {lesson.tasks.length > 0 && (
        <section className="sq-block glass" aria-labelledby="ts">
          <h3 id="ts">{T.tasks}</h3>
          {lesson.tasks.map((task, k) => {
            const schema = task.schema || lesson.schema;
            const done = !!prog.solved[task.id];
            const ref = { current: null };
            return (
              <div key={task.id} className={'sq-task' + (done ? ' done' : '')} id={'task-' + task.id}>
                <div className="sq-task-head">
                  <span className="sq-num">{k + 1}</span>
                  <p><Rich text={task.text[i]} /></p>
                  <span className={'kp-status ' + (done ? 'solved' : 'new')}>{done ? <><Icon name="check" size={12} />{T.solved}</> : T.notSolved}</span>
                </div>
                {schema !== lesson.schema && <p className="sq-meta"><Icon name="database" size={13} />{T.taskSchema(schemaTitle(schema))}</p>}
                {task.write && <p className="sq-meta">{T.writeTask}</p>}
                <Runner ctx={ctx} schema={schema} mode={task.write ? 'write' : 'read'} task={task} storeKey={`sqlt-${lang}-${task.id}`} onSolved={(id) => { solve(id); ctx.notify(T.verdict.ok); }} rows={5}
                  injectRef={{ set current(f) { injectors.current[task.id] = f; ref.current = f; }, get current() { return ref.current; } }} />
              </div>
            );
          })}
        </section>
      )}

      <nav className="kp-pager" aria-label={T.lessons}>
        {prev ? <Button icon="back" onClick={() => navigate({ view: 'learn', lesson: prev.id })}>{prev.title[i]}</Button> : <span />}
        {next && <Button kind="primary" icon="arrowRight" onClick={() => navigate({ view: 'learn', lesson: next.id })}>{next.title[i]}</Button>}
      </nav>
    </article>
  );
}
