// Сигнали до перевірки: кожен сигнал це питання, а не висновок. Картки з кількістю, поясненням «може бути нормою»
// і прикладами (коди сторін ведуть у граф огляду), скупчення сум під порогами.
import { useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { BunchChart } from '../charts.jsx';
import { D, FOP } from '../common.jsx';

const KINDS = ['singleBig', 'notLowest', 'repeatSingle', 'split', 'cover', 'rotation', 'close'];

export default function Signals({ ctx }) {
  const { T, fmt, openNode, track, assetBase, params } = ctx;
  const t = T.si;
  const S = D.signals;
  const [open, setOpen] = useState(params.sig && KINDS.includes(params.sig) ? params.sig : 'singleBig');
  const cur = S[open] || { list: [] };
  const rowOf = x => {
    if (open === 'cover' || open === 'rotation' || open === 'close') return { a: [1, x.a], b: [1, x.b], text: t.pairText(fmt, x) };
    if (open === 'split') return { a: [0, x.b], b: [1, x.s], text: t.splitText(fmt, x) };
    if (open === 'repeatSingle') return { a: [0, x.b], b: [1, x.s], text: t.repeatText(fmt, x) };
    if (open === 'notLowest') return { a: [0, x.b], b: [1, x.s], text: t.notLowText(fmt, x) };
    return { a: [0, x.b], b: [1, x.s], text: t.singleText(fmt, x) };
  };
  const name = ([tt, code]) => (tt === 0 ? fmt.buyer(code) : fmt.sup(code));
  const open1 = (tt, code) => openNode(tt, tt === 1 && code === -1 ? FOP : code);
  return (
    <>
      <div className="pz-signals">
        {KINDS.map(k => (
          <button key={k} type="button" className={'pz-sig glass' + (open === k ? ' on' : '')} onClick={() => { setOpen(k); track('signal', { k }); }} aria-pressed={open === k}>
            <small>{t.names[k]}</small>
            <b>{fmt.int(S[k]?.n || 0)}</b>
            <span>{t.cardSub[k](fmt, S[k] || {})}</span>
          </button>
        ))}
      </div>

      <Panel title={t.names[open]} sub={t.why[open]} className="pz-sig-panel">
        <div className="grid sm-two pz-flat">
          <div>
            <h4 className="pz-h4">{t.questionTitle}</h4>
            <p className="pz-p">{t.question[open]}</p>
            <h4 className="pz-h4">{t.normalTitle}</h4>
            <p className="pz-p">{t.normal[open]}</p>
            <h4 className="pz-h4">{t.checkTitle}</h4>
            <p className="pz-p">{t.check[open]}</p>
          </div>
          <div>
            <h4 className="pz-h4">{t.examples(fmt, cur.list.length, S[open]?.n || 0)}</h4>
            <div className="pz-pairs">
              {cur.list.slice(0, 12).map((x, j) => {
                const r = rowOf(x);
                return (
                  <div key={j} className="pz-pair static">
                    <span className="pz-ex-who">
                      <button type="button" onClick={() => { open1(r.a[0], r.a[1]); track('sig_open'); }}>{name(r.a)}</button>
                      <Icon name="arrowRight" size={12} />
                      <button type="button" onClick={() => { open1(r.b[0], r.b[1]); track('sig_open'); }}>{name(r.b)}</button>
                    </span>
                    <span>{r.text}</span>
                  </div>
                );
              })}
              {cur.list.length === 0 && <p className="pz-note">{t.none}</p>}
            </div>
          </div>
        </div>
      </Panel>

      <Panel title={t.bunchTitle} sub={t.bunchSub}>
        <div className="pz-bunch">
          {D.bunch.map(b => (
            <div key={b.t} className="pz-bunch-one">
              <h4 className="pz-h4">{t.bunchHead(fmt, b)}</h4>
              <p className="pz-note pz-law">{t.bunchLaw[b.t]}</p>
              <BunchChart h={b.h} cf={b.cf} T={b.t} fmt={fmt} label={t.bunchHead(fmt, b)} tipRow={(h, cf) => [{ label: t.bunchFact, value: fmt.int(h) }, { label: t.bunchCf, value: fmt.num(cf, 0) }]} />
              <p className="pz-note">{t.bunchNote(fmt, b)}</p>
            </div>
          ))}
        </div>
        <p className="pz-note">{t.bunchFoot}</p>
      </Panel>

      <Panel title={t.dlTitle} sub={t.dlSub}>
        <div className="oe-files">
          <a className="btn btn-primary" href={assetBase + 'data/pz/signals.csv'} download="procurement-signals.csv" onClick={() => track('download', { f: 'signals' })}><span>{t.dlSignals}</span></a>
          <a className="btn btn-ghost" href={assetBase + 'data/pz/cobidding_pairs.csv'} download="procurement-cobidding-pairs.csv" onClick={() => track('download', { f: 'cobid' })}><span>{t.dlPairs}</span></a>
        </div>
        <p className="pz-note">{t.dlNote}</p>
      </Panel>
    </>
  );
}
