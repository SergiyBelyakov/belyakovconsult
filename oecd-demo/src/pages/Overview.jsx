// Огляд: дев'ять питань з відповідями-числами, джерела і методи одним поглядом.
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { D } from '../common.jsx';
import { answers } from '../answers.js';

const ICON = { q1: 'coins', q2: 'fan', q3: 'clock', q4: 'houseUp', q5: 'gap', q6: 'wheat', q7: 'crack', q8: 'price', q9: 'ship' };
export default function Overview({ ctx }) {
  const { T, fmt, lang, go, track } = ctx;
  const A = answers(T, fmt, lang), t = T.ov;
  const card = id => (
    <button type="button" key={id} className="oe-qcard glass" onClick={() => { go(id); track('card', { q: id }); }}>
      <span className="oe-qcard-top"><em>{id.toUpperCase()}</em><Icon name={ICON[id]} size={18} /></span>
      <strong>{T.titles[id]}</strong>
      <b className="oe-qcard-big">{A[id].big}{A[id].unit && <small>{A[id].unit}</small>}</b>
      <p>{A[id].text}</p>
      <span className="oe-qcard-m">{T[id].chips.slice(0, 3).map(c => <i key={c}>{c}</i>)}</span>
      <span className="oe-qcard-go">{t.open}<Icon name="arrowRight" size={14} /></span>
    </button>
  );
  return (
    <>
      <div className="oe-ovstats">
        {t.stats(D).map(([n, l]) => <div key={l} className="glass"><b>{n}</b><span>{l}</span></div>)}
      </div>
      <h2 className="oe-h2"><span>{T.groups[1]}</span><small>{t.part1}</small></h2>
      <div className="oe-qcards g5">{['q1', 'q2', 'q3', 'q4', 'q5'].map(card)}</div>
      <h2 className="oe-h2"><span>{T.groups[2]}</span><small>{t.part2}</small></h2>
      <div className="oe-qcards g4">{['q6', 'q7', 'q8', 'q9'].map(card)}</div>
      <Panel title={t.howTitle} sub={t.howSub}>
        <div className="oe-methods">{t.how.map(([h, p]) => <div key={h} className="oe-m"><b>{h}</b><p>{p}</p></div>)}</div>
      </Panel>
      <div className="oe-callout big"><strong>{t.honestTitle}</strong><p>{t.honestText}</p></div>
    </>
  );
}
