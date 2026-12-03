// Як працює практикум: три кроки, навіщо паспорт KPI, приклад паспорта, дані, послуга
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button, Panel } from '../../../dashboard/src/ui.jsx';
import { passportFields } from '../model.js';

export default function Method({ ctx }) {
  const { T, lang, format, list, goCase, navigate, openLead, labUrl } = ctx;
  const M = T.method;
  const sample = list.find((x) => x.id === 'net-revenue') || list[0];
  return (
    <>
      <h2 className="kp-h2">{M.stepsTitle}</h2>
      <div className="kp-how">
        {M.steps.map(([h, p], i) => (
          <article key={h} className="glass">
            <span className="kp-how-no">{i + 1}</span>
            <h3>{h}</h3>
            <p>{p}</p>
          </article>
        ))}
      </div>

      <div className="grid sm-two kp-two">
        <Panel title={M.passportTitle}>
          <p className="kp-prose">{M.passportText}</p>
          <p className="kp-prose">{M.traps}</p>
          <div className="kp-actions">
            <Button kind="primary" icon="target" onClick={() => goCase(sample.id)}>{T.nav.practice}</Button>
            <Button icon="warning" onClick={() => navigate('traps')}>{T.nav.traps}</Button>
          </div>
        </Panel>
        <Panel title={`${T.passport} · ${sample.title[lang]}`}>
          <dl className="kp-passport small">
            {passportFields(sample, T, lang, format).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </Panel>
      </div>

      <div className="grid sm-two kp-two">
        <Panel title={M.dataTitle}>
          <p className="kp-prose">{M.dataText}</p>
          <a className="kp-link" href={labUrl}>{M.labTitle}: {M.labLink} <Icon name="arrowRight" size={13} /></a>
        </Panel>
        <Panel title={M.serviceTitle}>
          <p className="kp-prose">{M.serviceText}</p>
          <div className="kp-actions"><Button kind="primary" icon="mail" onClick={() => openLead('method')}>{T.ctaLong}</Button></div>
        </Panel>
      </div>
    </>
  );
}
