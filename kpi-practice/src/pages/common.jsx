// Спільні дрібниці: рівень складності, позначка статусу, смуга прогресу, плитка показника
import { Icon } from '../../../dashboard/src/icons.jsx';

export function Level({ n, T }) {
  return (
    <span className="kp-level" title={`${T.level}: ${T.levels[n]}`}>
      <span className="kp-dots" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
      {T.levels[n]}
    </span>
  );
}

const ST_ICON = { first: 'medal', solved: 'check', missed: 'reset' };
export function StatusMark({ st, T, compact }) {
  if (st === 'new') return compact ? null : <span className="kp-status new">{T.status.new}</span>;
  return <span className={'kp-status ' + st}><Icon name={ST_ICON[st]} size={12} />{T.status[st]}</span>;
}

export function Bar({ label, value, total, icon, note, onClick, accent }) {
  const share = total ? value / total : 0;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={'kp-bar' + (onClick ? ' click' : '')} onClick={onClick}>
      <span className="kp-bar-label">{icon && <Icon name={icon} size={14} />}{label}</span>
      <span className="kp-bar-track"><i className={accent ? 'accent' : ''} style={{ width: Math.max(share * 100, value ? 2 : 0) + '%' }} /></span>
      <span className="kp-bar-val">{note ?? `${value} / ${total}`}</span>
    </Tag>
  );
}

export function Tile({ label, value, sub, icon, accent }) {
  return (
    <div className={'sm-stat glass' + (accent ? ' accent' : '')}>
      <span className="sm-stat-label">{icon && <Icon name={icon} size={15} />}{label}</span>
      <span className="sm-stat-value">{value}</span>
      {sub && <span className="sm-stat-foot"><span className="sm-stat-sub">{sub}</span></span>}
    </div>
  );
}

// Підсумки прогресу для плиток і сторінок
export function summary(list, prog) {
  const tried = list.filter((x) => prog[x.id]?.a || prog[x.id]?.r);
  const solved = list.filter((x) => prog[x.id]?.s);
  const first = list.filter((x) => prog[x.id]?.s && prog[x.id]?.f);
  return { tried: tried.length, solved: solved.length, first: first.length };
}
