// Прогрес за темами й пастками, словник KPI у CSV, скидання прогресу
import { useState } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button, Panel } from '../../../dashboard/src/ui.jsx';
import { GROUP_ICON, TRAP_IDS, TRAP_ICON } from '../i18n.js';
import { groups, GROUP_IDS, TOTAL, dictionaryRows, toCsv, download } from '../model.js';
import { Bar, Tile, summary } from './common.jsx';

export default function Progress({ ctx }) {
  const { T, lang, format, list, prog, train, resetProgress, track } = ctx;
  const [armed, setArmed] = useState(false);
  const s = summary(list, prog);
  const solved = list.filter((x) => prog[x.id]?.s);
  const dict = (rows, tag) => { download(`kpi-dictionary-${tag}-${lang}.csv`, toCsv(dictionaryRows(rows, T, lang, format), lang)); track('dictionary', { tag, n: rows.length }); };

  return (
    <>
      <div className="grid kp-tiles">
        <Tile icon="check" label={T.stats.solved} value={`${s.solved} / ${TOTAL}`} accent />
        <Tile icon="medal" label={T.stats.first} value={s.tried ? `${Math.round((100 * s.first) / s.tried)}%` : '·'} sub={`${s.first} / ${s.tried}`} />
        <Tile icon="target" label={T.stats.left} value={TOTAL - s.solved} />
      </div>

      <div className="grid sm-two kp-two">
        <Panel title={T.byTopic} sub={T.byTopicSub}>
          <div className="kp-bars">
            {GROUP_IDS.map((g) => {
              const cs = list.filter((x) => x.group === g);
              return <Bar key={g} icon={GROUP_ICON[g]} label={groups[g].label[lang]} value={cs.filter((x) => prog[x.id]?.s).length} total={cs.length} onClick={() => train({ topic: g })} />;
            })}
          </div>
        </Panel>
        <div className="side-stack">
          <Panel title={T.byTrap} sub={T.byTrapSub}>
            <div className="kp-bars">
              {TRAP_IDS.map((id) => {
                const cs = list.filter((x) => x.trap === id);
                const tried = cs.filter((x) => prog[x.id]?.a || prog[x.id]?.r).length;
                const first = cs.filter((x) => prog[x.id]?.s && prog[x.id]?.f).length;
                return <Bar key={id} icon={TRAP_ICON[id]} label={T.traps[id].name} value={first} total={tried} accent note={tried ? `${first} / ${tried}` : '·'} onClick={() => train({ trap: id })} />;
              })}
            </div>
          </Panel>
          <Panel title={T.dictTitle} sub={T.dictText}>
            <div className="kp-actions">
              <Button kind="primary" icon="download" disabled={!solved.length} onClick={() => dict(solved, 'solved')}>{T.dictSolved(solved.length)}</Button>
              <Button icon="download" onClick={() => dict(list, 'all')}>{T.dictAll}</Button>
            </div>
            {!solved.length && <p className="kp-sub">{T.dictNone}</p>}
          </Panel>
          <Panel>
            <p className="note"><Icon name="shield" size={14} />{T.storageNote}</p>
            <div className="kp-actions">
              <Button icon="reset" className={armed ? 'kp-danger' : ''} onClick={() => { if (armed) { resetProgress(); setArmed(false); } else { setArmed(true); setTimeout(() => setArmed(false), 4000); } }}>
                {armed ? T.resetConfirm : T.reset}
              </Button>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
