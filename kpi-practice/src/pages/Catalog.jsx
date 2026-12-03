// Каталог 150 кейсів: пошук, теми, статус, рівень, пастка
import { useMemo } from 'react';
import { Icon } from '../../../dashboard/src/icons.jsx';
import { Button, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { GROUP_ICON, TRAP_IDS, LANGS } from '../i18n.js';
import { groups, GROUP_IDS, TOTAL, statusOf } from '../model.js';
import { Level, StatusMark, Tile, summary } from './common.jsx';

export default function Catalog({ ctx }) {
  const { T, lang, list, prog, filters: f, setFilters, NO_FILTERS, goCase } = ctx;
  const L = (o) => o[lang];
  const locale = LANGS.find((l) => l.id === lang).locale;
  const set = (k, v) => setFilters({ ...f, [k]: v });
  const norm = (s) => s.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu, '').replace(/[’ʼ']/g, '');

  const hay = useMemo(() => new Map(list.map((x) => [x.id, norm(`${x.no} ${L(x.title)} ${L(x.question)} ${L(groups[x.group].label)} ${x.options.map((o) => L(o.label)).join(' ')}`)])), [lang]);
  const q = norm(f.q.trim());
  const match = (x, skip) => (skip === 'topic' || !f.topic || x.group === f.topic)
    && (!f.level || String(x.level) === f.level)
    && (!f.trap || x.trap === f.trap)
    && (!f.status || (f.status === 'solved' ? !!prog[x.id]?.s : statusOf(prog[x.id]) === f.status))
    && (!q || hay.get(x.id).includes(q));
  const rows = list.filter((x) => match(x));
  const s = summary(list, prog);
  const topicsDone = GROUP_IDS.filter((g) => list.filter((x) => x.group === g).every((x) => prog[x.id]?.s)).length;
  const dirty = Object.keys(NO_FILTERS).some((k) => f[k] !== NO_FILTERS[k]);

  return (
    <>
      <div className="grid kp-tiles">
        <Tile icon="check" label={T.stats.solved} value={`${s.solved} / ${TOTAL}`} accent />
        <Tile icon="medal" label={T.stats.first} value={s.tried ? `${Math.round((100 * s.first) / s.tried)}%` : '·'} sub={`${s.first} / ${s.tried}`} />
        <Tile icon="layers" label={T.stats.topics} value={`${topicsDone} / ${GROUP_IDS.length}`} />
        <Tile icon="target" label={T.stats.left} value={TOTAL - s.solved} />
      </div>

      <section className="panel glass kp-filters">
        <label className="search glass-control">
          <Icon name="search" size={16} />
          <span className="sr-only">{T.search}</span>
          <input type="search" value={f.q} placeholder={T.searchHint} onChange={(e) => set('q', e.target.value)} aria-label={T.search} />
        </label>
        <div className="sm-chips kp-topics" role="radiogroup" aria-label={T.topic}>
          <button type="button" role="radio" aria-checked={!f.topic} className={'sm-chip sm' + (!f.topic ? ' on' : '')} onClick={() => set('topic', '')}>
            {T.allTopics} <b>{list.filter((x) => match(x, 'topic')).length}</b>
          </button>
          {GROUP_IDS.map((g) => {
            const n = list.filter((x) => x.group === g && match(x, 'topic')).length;
            return (
              <button type="button" role="radio" key={g} aria-checked={f.topic === g} disabled={!n && f.topic !== g} className={'sm-chip sm' + (f.topic === g ? ' on' : '')} onClick={() => set('topic', f.topic === g ? '' : g)}>
                <Icon name={GROUP_ICON[g]} size={13} />{L(groups[g].label)} <b>{n}</b>
              </button>
            );
          })}
        </div>
        <div className="kp-filter-row">
          <Segmented label={T.filterStatus} value={f.status} onChange={(v) => set('status', v)}
            options={[['', T.any], ['new', T.status.new], ['solved', T.status.solved], ['missed', T.status.missed]].map(([value, label]) => ({ value, label }))} />
          <Segmented label={T.filterLevel} value={f.level} onChange={(v) => set('level', v)}
            options={[{ value: '', label: T.any }, ...T.levels.map((label, i) => ({ value: String(i), label }))]} />
          <Select label={T.filterTrap} value={f.trap} onChange={(v) => set('trap', v)}
            options={[{ value: '', label: T.anyTrap }, ...TRAP_IDS.map((id) => ({ value: id, label: T.traps[id].name }))]} />
          {dirty && <Button icon="reset" onClick={() => setFilters(NO_FILTERS)}>{T.resetFilters}</Button>}
        </div>
      </section>

      <p className="kp-count" role="status">{rows.length ? T.found(rows.length, TOTAL) : T.empty}</p>
      <div className="kp-cards">
        {rows.map((x) => (
          <a key={x.id} href={`?case=${x.id}`} className={'kp-card glass ' + statusOf(prog[x.id])}
            onClick={(e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); goCase(x.id); }}>
            <span className="kp-card-top"><span className="kp-card-no">{x.no}</span><Icon name={GROUP_ICON[x.group]} size={13} />{L(groups[x.group].label)}</span>
            <strong>{L(x.title)}</strong>
            <span className="kp-card-foot"><Level n={x.level} T={T} /><StatusMark st={statusOf(prog[x.id])} T={T} compact /></span>
          </a>
        ))}
      </div>
    </>
  );
}
