// Дрібні елементи керування демо лікарень.
import { Icon } from '../../dashboard/src/icons.jsx';
import { PRESETS } from './model/catalog.js';
import { buzz } from './common.jsx';

export function Chips({ label, value, onChange, options, small }) {
  return (
    <div className={'hx-chips' + (small ? ' small' : '')} role="radiogroup" aria-label={label}>
      {label && <span className="hx-chips-label">{label}</span>}
      <div>
        {options.map(o => (
          <button type="button" key={String(o.value)} role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''}
            style={o.color ? { '--c': o.color } : undefined} onClick={() => { if (value !== o.value) { buzz(6); onChange(o.value); } }}>
            {o.color && <i />}{o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={'hx-toggle' + (on ? ' on' : '')} onClick={() => { buzz(6); onChange(!on); }}>
      <span className="sw"><i /></span>{label}
    </button>
  );
}

export function PeerSwitch({ ctx }) {
  const { T, P, setPeer } = ctx;
  return (
    <div className="hx-peer">
      <Chips label={T.compareWith} value={P.peer} onChange={v => { setPeer(v); ctx.track('peer', { p: v }); }} options={[{ value: 'all', label: T.peerAll }, { value: 'peer', label: T.peerPeer }]} />
      <span className="hx-info" tabIndex={0} aria-label={T.peerHint}><Icon name="info" size={14} /><span role="tooltip">{T.peerHint}</span></span>
    </div>
  );
}

export function Presets({ ctx, wide }) {
  const { T, lang, presetId, applyPreset } = ctx;
  return (
    <div className={'hx-presets' + (wide ? ' wide' : '')}>
      <span className="hx-chips-label">{T.presets}</span>
      <div>
        {PRESETS.map(p => (
          <button type="button" key={p.id} className={presetId === p.id ? 'on' : ''} onClick={() => applyPreset(p.id)}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">{(() => { let c = 0; return p.w.map((w, k) => { const a0 = c / 100 * Math.PI * 2 - Math.PI / 2; c += w; const a1 = c / 100 * Math.PI * 2 - Math.PI / 2; const big = a1 - a0 > Math.PI ? 1 : 0; return <path key={k} d={`M10,10 L${10 + 9 * Math.cos(a0)},${10 + 9 * Math.sin(a0)} A9,9 0 ${big} 1 ${10 + 9 * Math.cos(a1)},${10 + 9 * Math.sin(a1)} Z`} fill={['#3B82F6', '#22D3EE', '#14B8A6', '#EC4899', '#FFB020', '#A855F7', '#94A3B8'][k]} />; }); })()}</svg>
            {p[lang]}
          </button>
        ))}
        {!presetId && <span className="hx-custom">{T.custom}</span>}
      </div>
    </div>
  );
}

export function Purpose({ T, go }) {
  return (
    <aside className="hx-purpose glass">
      <span className="hx-purpose-ic"><Icon name="target" size={20} /></span>
      <div><strong>{T.purposeTitle}</strong><p>{T.purpose}</p></div>
      <button type="button" className="hx-link" onClick={() => go('method')}>{T.purposeMore}<Icon name="arrowRight" size={14} /></button>
    </aside>
  );
}

export function Slider({ value, min, max, step, onChange, onCommit, color, label, fmtV, id }) {
  const t = (value - min) / (max - min);
  return (
    <label className="hx-slider" style={{ '--c': color, '--t': t }} htmlFor={id}>
      <span className="lab">{label}</span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} onPointerUp={onCommit} onKeyUp={onCommit} />
      <b>{fmtV ? fmtV(value) : value}</b>
    </label>
  );
}
