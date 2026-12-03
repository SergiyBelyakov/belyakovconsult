// Кейс: запит, три картки з цифрами, дані, розбір і паспорт KPI
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button } from '../../../dashboard/src/ui.jsx';
import { GROUP_ICON } from '../i18n.js';
import { groups, periods, TOTAL, statusOf, withUnit, equation, passportFields, toCsv, download } from '../model.js';
import { Level, StatusMark } from './common.jsx';

const LETTERS = ['A', 'B', 'C'];

export default function Practice({ ctx }) {
  const { T, lang, format, list, x, prog, record, goCase, randomCase, nextUnsolved, train, notify, track } = ctx;
  const L = (o) => o[lang];
  const [stage, setStage] = useState(1);
  const [choice, setChoice] = useState(null);
  const [checked, setChecked] = useState(null);
  const [hint, setHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [missing, setMissing] = useState(false);
  const stageRef = useRef(null);
  const p = prog[x.id] || {};

  useEffect(() => { setStage(1); setChoice(null); setChecked(null); setHint(false); setRevealed(false); setMissing(false); }, [x.id]);

  const correct = checked === x.answer;
  const open = correct || revealed;                // повний розбір відкрито
  const maxStage = open ? 3 : checked !== null ? 2 : 1;
  const goStage = (s) => { setStage(s); requestAnimationFrame(() => stageRef.current?.focus({ preventScroll: true })); };

  const check = () => {
    if (choice === null) { setMissing(true); return; }
    const ok = choice === x.answer;
    setChecked(choice);
    record(x.id, (q) => ({ ...q, a: (q.a || 0) + 1, s: q.s || (ok ? 1 : 0), f: q.s ? q.f : (ok && !q.a && !q.h && !hint ? 1 : 0) }));
    track('check', { case: x.id, ok });
    goStage(2);
  };
  const useHint = () => { setHint(true); record(x.id, (q) => ({ ...q, h: q.s ? q.h : 1 })); track('hint', { case: x.id }); };
  const reveal = () => { setRevealed(true); record(x.id, (q) => ({ ...q, r: 1 })); track('reveal', { case: x.id }); };
  const retry = () => { setChoice(null); setChecked(null); goStage(1); };

  // клавіатура: 1, 2, 3 або A, B, C обирають картку, Enter перевіряє
  useEffect(() => {
    if (stage !== 1) return undefined;
    const on = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || document.body.classList.contains('modal-open')) return;
      const k = e.key.toLowerCase();
      const i = ['1', '2', '3'].indexOf(k) >= 0 ? ['1', '2', '3'].indexOf(k) : ['a', 'b', 'c'].indexOf(k);
      if (i >= 0) { setChoice(i); setMissing(false); }
      else if (e.key === 'Enter' && !['BUTTON', 'A'].includes(tag)) { e.preventDefault(); check(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const prev = list[x.index - 1], next = list[x.index + 1];
  const st = statusOf(p);

  return (
    <>
      <div className="kp-strip glass">
        <button type="button" className="icon-btn" disabled={!prev} onClick={() => goCase(prev.id)} title={T.previous} aria-label={T.previous}><Icon name="back" size={16} /></button>
        <span className="kp-no">{T.case} <b>{x.no}</b> / {TOTAL}</span>
        <button type="button" className="icon-btn" disabled={!next} onClick={() => goCase(next.id)} title={T.next} aria-label={T.next}><Icon name="arrowRight" size={16} /></button>
        <button type="button" className="kp-topic" onClick={() => train({ topic: x.group })}><Icon name={GROUP_ICON[x.group]} size={14} />{L(groups[x.group].label)}</button>
        <Level n={x.level} T={T} />
        <StatusMark st={st} T={T} />
        <span className="sm-sp" />
        <Button icon="bulb" onClick={useHint} disabled={hint || open} className="kp-hint-btn">{T.hint}</Button>
        <Button icon="shuffle" onClick={randomCase} title={T.random} className="show-sm" />
      </div>

      <section className="kp-brief glass" aria-labelledby="kp-case-title">
        <div className="kp-brief-head">
          <span className="kp-eyebrow">{T.brief}</span>
          <h2 id="kp-case-title">{L(x.title)}</h2>
        </div>
        <blockquote>{L(x.question)}</blockquote>
        <p className="kp-meta"><span><Icon name="clock" size={13} />{L(periods[x.period])}</span><span><Icon name="user" size={13} />{L(groups[x.group].owner)}</span></p>
        {hint && !open && (
          <div className="kp-hint" role="status">
            <Icon name={'bulb'} size={16} />
            <div><b>{T.hintTitle}: {T.traps[x.trap].name}.</b> {T.traps[x.trap].check}<small>{T.hintNote}</small></div>
          </div>
        )}
      </section>

      <nav className="kp-steps" aria-label={T.stepsLabel}>
        {T.steps.map((label, i) => (
          <button type="button" key={label} className={'kp-step' + (stage === i + 1 ? ' on' : '') + (i + 1 < stage || (i + 1 <= maxStage && stage !== i + 1) ? ' done' : '')}
            aria-current={stage === i + 1 ? 'step' : undefined} disabled={i + 1 > maxStage} onClick={() => goStage(i + 1)}>
            <span>{i + 1}</span>{label}
          </button>
        ))}
      </nav>

      <div className={'kp-work' + (stage < 3 ? ' with-data' : '')}>
        <section className="kp-stage glass" tabIndex={-1} ref={stageRef} aria-labelledby="kp-stage-title">
          {stage === 1 && (
            <>
              <h3 id="kp-stage-title">{T.compare}</h3>
              <p className="kp-sub">{T.compareHint}</p>
              <div className="kp-options" role="radiogroup" aria-labelledby="kp-stage-title">
                {x.options.map((o, i) => {
                  const r = x.results[i];
                  return (
                    <button type="button" role="radio" aria-checked={choice === i} key={i} className={'kp-option' + (choice === i ? ' on' : '')}
                      onClick={() => { setChoice(i); setMissing(false); }}>
                      <span className="kp-option-top"><span className="kp-letter">{LETTERS[i]}</span><span className="kp-radio" /></span>
                      <span className="kp-value">{format(r.value)}{r.unit && <small> {r.unit}</small>}</span>
                      <span className="kp-caption">{L(o.label)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="kp-actions">
                <Button kind="primary" icon="check" onClick={check}>{T.check}</Button>
                {missing && <span className="kp-missing" role="status">{T.missing}</span>}
              </div>
            </>
          )}

          {stage === 2 && checked !== null && !open && (
            <>
              <div className="kp-result bad">
                <span className="kp-result-label"><Icon name="x" size={15} />{T.wrong}</span>
                <h3 id="kp-stage-title">{withUnit(format, x.results[checked])}</h3>
                <p>{L(x.options[checked].explanation)}</p>
              </div>
              <div className="kp-actions">
                <Button kind="primary" icon="reset" onClick={retry}>{T.tryAgain}</Button>
                <Button icon="book" onClick={reveal}>{T.reveal}</Button>
                <span className="kp-sub">{T.revealNote}</span>
              </div>
            </>
          )}

          {stage === 2 && open && (
            <>
              <div className={'kp-result ' + (correct ? 'good' : 'neutral')}>
                <span className="kp-result-label"><Icon name={correct ? 'check' : 'book'} size={15} />{correct ? T.correct : T.correctMethod}{correct && p.f ? ` · ${T.status.first}` : ''}</span>
                <h3 id="kp-stage-title">{withUnit(format, x.results[x.answer])}</h3>
                <p>{L(x.options[x.answer].explanation)}</p>
              </div>
              <h4 className="sm-h4">{T.allMethods}</h4>
              <div className="kp-methods">
                {x.options.map((o, i) => (
                  <article key={i} className={'kp-method' + (i === x.answer ? ' ok' : '')}>
                    <div className="kp-method-head">
                      <span className="kp-letter">{LETTERS[i]}</span>
                      <h5>{L(o.label)}</h5>
                      {i === x.answer && <span className="kp-tag ok"><Icon name="check" size={12} />{T.correctMethod}</span>}
                      {i === checked && i !== x.answer && <span className="kp-tag">{T.yourChoice}</span>}
                    </div>
                    <p className="kp-eq">{equation(format, x.results[i])}</p>
                    <p>{L(o.explanation)}</p>
                  </article>
                ))}
              </div>
              <div className="kp-trap-note">
                <Icon name="warning" size={15} />
                <p><b>{T.traps[x.trap].name}.</b> {T.traps[x.trap].what}</p>
              </div>
              <div className="kp-actions">
                <Button kind="primary" icon="file" onClick={() => goStage(3)}>{T.toPassport}</Button>
              </div>
            </>
          )}

          {stage === 3 && open && <Passport ctx={ctx} />}
        </section>

        {stage < 3 && (
          <section className="kp-data glass" aria-labelledby="kp-data-title">
            <div className="kp-data-head">
              <h3 id="kp-data-title">{T.records}</h3>
              {open && <span className="kp-key"><i />{T.reference}</span>}
            </div>
            <table className="kp-table">
              <thead><tr><th scope="col">{T.record}</th><th scope="col">{T.figure}</th></tr></thead>
              <tbody>
                {x.records.map(([label, v], i) => (
                  <tr key={i} className={open && x.used.has(i) ? 'used' : ''}>
                    <td>{open && x.used.has(i) && <span className="sr-only">{T.reference}. </span>}{L(label)}</td>
                    <td>{format(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>

      <nav className="kp-pager" aria-label={T.nav.cases}>
        {prev ? <Button icon="back" onClick={() => goCase(prev.id)}>{T.previous}</Button> : <span />}
        <div className="kp-pager-right">
          <Button icon="shuffle" onClick={nextUnsolved}>{T.nextUnsolved}</Button>
          {next && <Button kind={open ? 'primary' : 'ghost'} icon="arrowRight" onClick={() => goCase(next.id)}>{T.next}</Button>}
        </div>
      </nav>
    </>
  );
}

function Passport({ ctx }) {
  const { T, lang, format, x, notify, nextUnsolved, track } = ctx;
  const fields = passportFields(x, T, lang, format);
  const csv = () => { download(`kpi-${x.id}-${lang}.csv`, toCsv([[T.field, T.value], ...fields], lang)); track('passport_csv', { case: x.id }); };
  const copy = async () => {
    const text = fields.map(([k, v]) => `${k}: ${v}`).join('\n');
    try { await navigator.clipboard.writeText(text); notify(T.copied); track('passport_copy', { case: x.id }); }
    catch { notify(T.copyFail, 'warning'); }
  };
  return (
    <>
      <h3 id="kp-stage-title">{T.passport}</h3>
      <p className="kp-sub">{T.passportLead}</p>
      <dl className="kp-passport">
        {fields.map(([k, v]) => (
          <div key={k} className={k === T.pf.result ? 'res' : ''}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      <div className="kp-actions">
        <Button kind="primary" icon="download" onClick={csv}>{T.csv}</Button>
        <Button icon="file" onClick={copy}>{T.copy}</Button>
        <span className="sm-sp" />
        <Button icon="arrowRight" onClick={nextUnsolved}>{T.nextUnsolved}</Button>
      </div>
    </>
  );
}
