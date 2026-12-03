// Дев’ять пасток: що відбувається, як перевірити, скільки кейсів і ваш результат
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button } from '../../../dashboard/src/ui.jsx';
import { TRAP_IDS, TRAP_ICON } from '../i18n.js';

export default function Traps({ ctx }) {
  const { T, lang, list, prog, train, goCase } = ctx;
  return (
    <div className="kp-traps">
      {TRAP_IDS.map((id, n) => {
        const cases = list.filter((x) => x.trap === id);
        const tried = cases.filter((x) => prog[x.id]?.a || prog[x.id]?.r);
        const first = cases.filter((x) => prog[x.id]?.s && prog[x.id]?.f);
        const example = cases.find((x) => !prog[x.id]?.s) || cases[0];
        const tr = T.traps[id];
        return (
          <article key={id} className="kp-trap glass">
            <div className="kp-trap-head">
              <span className="kp-trap-icon"><Icon name={TRAP_ICON[id]} size={18} /></span>
              <div><span className="kp-eyebrow">{String(n + 1).padStart(2, '0')} · {T.trapCases(cases.length)}</span><h3>{tr.name}</h3></div>
            </div>
            <dl>
              <dt>{T.trapWhat}</dt><dd>{tr.what}</dd>
              <dt>{T.trapCheck}</dt><dd>{tr.check}</dd>
            </dl>
            <div className="kp-trap-score">
              <span>{T.trapScore}</span>
              {tried.length ? (
                <>
                  <span className="kp-bar-track"><i style={{ width: (100 * first.length) / tried.length + '%' }} /></span>
                  <b>{first.length} / {tried.length}</b>
                </>
              ) : <em>{T.trapNone}</em>}
            </div>
            <div className="kp-trap-actions">
              <Button kind="primary" icon="target" onClick={() => train({ trap: id })}>{T.train}</Button>
              <button type="button" className="kp-link" onClick={() => goCase(example.id)}>{example.title[lang]} <Icon name="arrowRight" size={13} /></button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
