import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from './format.js';
import { BR, nearest, toMap } from './model/graph.js';
import { REV_PRESETS, sameRev } from './model/bridges.js';
import { simulate } from './model/traffic.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { track } from './track.js';
import { buzz } from './common.jsx';
import RoutePage from './pages/RoutePage.jsx';
import Reverse from './pages/Reverse.jsx';
import NoBridges from './pages/NoBridges.jsx';
import Method from './pages/Method.jsx';

const VIEWS = [['map', 'map', RoutePage], ['reverse', 'lanes', Reverse], ['detour', 'route', NoBridges], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
const ALL_OPEN = BR.map(() => true);

function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  const closed = (q.c || '').split(',').filter(Boolean);
  const h = /^\d{1,2}$/.test(q.h || '') && +q.h < 24 ? +q.h : null;
  return { view: PAGES[view] ? view : null, open: closed.length ? BR.map(b => !closed.includes(b.id)) : null, hour: h, dir: q.d === '1' ? 1 : q.d === '0' ? 0 : null };
}

// Розрахунок доби у фоні наступного кадру: інтерфейс лишається чуйним, поки модель перераховує рівновагу
function useSim(open, rv, base) {
  const key = open.map(Number).join('') + JSON.stringify(rv);
  const isBase = open.every(Boolean) && rv.every((r, i) => sameRev(r, REV_PRESETS.city()[i]));
  const [st, setSt] = useState(() => ({ key, sim: isBase ? base : simulate(open, rv, base), openKey: open.map(Number).join('') }));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (st.key === key) return undefined;
    setBusy(true);
    const id = setTimeout(() => {
      const ok = open.map(Number).join('');
      const sim = isBase ? base : simulate(open, rv, base, ok === st.openKey ? st.sim : null);
      setSt({ key, sim, openKey: ok }); setBusy(false);
    }, 30);
    return () => clearTimeout(id);
  }, [key]);
  return [st.sim, busy];
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const fmt = useMemo(() => makeFmt(T), [lang]);
  const init = useMemo(parseHash, []);
  const [view, setView] = useState(init.view || 'map');
  const [open, setOpen] = useState(init.open || ALL_OPEN);
  const [rv, setRv] = useState(REV_PRESETS.city);
  const [hour, setHour] = useState(init.hour ?? (init.dir === 1 ? 18 : 8));
  const [dir, setDir] = useState(init.dir ?? 0);
  const [pins, setPins] = useState(() => { const a = toMap(30.605, 50.512), b = toMap(30.522, 50.447); return [nearest(a[0], a[1], 0), nearest(b[0], b[1], 1)]; });
  const [layers, setLayers] = useState({ pop: true, jobs: false, metro: true, rail: false, names: true });
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const [cutting, setCutting] = useState(null);
  const toastTimer = useRef(null), cutTimer = useRef(null);

  const base = useMemo(() => simulate(ALL_OPEN, REV_PRESETS.city()), []);
  const [sim, busy] = useSim(open, rv, base);

  useEffect(() => {
    const parts = [view];
    const closed = BR.filter((b, i) => !open[i]).map(b => b.id);
    if (closed.length) parts.push('c=' + closed.join(','));
    if (view === 'map') { parts.push('h=' + hour); if (dir) parts.push('d=1'); }
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, open, hour, dir]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    document.title = `${T.nav[view]} · ${T.demoName} | Belyakov Consult`;
    track('view', { view });
  }, [view]);

  const notify = (text, icon = 'check') => {
    setToast({ text, icon });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3600);
  };
  const nm = b => (lang === 'en' ? BR[b].enL : BR[b].ukL);
  const toggle = (b, where) => {
    const next = open.map((o, i) => (i === b ? !o : o));
    setOpen(next); buzz(next[b] ? 8 : [12, 30, 12]);
    setCutting(b); clearTimeout(cutTimer.current); cutTimer.current = setTimeout(() => setCutting(null), 900);
    track(next[b] ? 'bridge_open' : 'bridge_close', { b: BR[b].id, where });
    if (next.every(o => !o)) notify(T.mp.allClosedToast, 'warning');
    else notify(next[b] ? T.mp.openToast(nm(b)) : T.mp.cutToast(nm(b)), next[b] ? 'check' : 'cut');
  };
  const setAll = v => { setOpen(BR.map(() => v)); buzz(10); track(v ? 'open_all' : 'close_all'); if (!v) notify(T.mp.allClosedToast, 'warning'); };
  const go = (id, p = {}) => { setParams(p); setView(id); setMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const switchLang = id => {
    if (id === lang) return;
    const cur = LANGS.find(l => l.id === lang).prefix;
    const path = cur && location.pathname.startsWith(cur + '/') ? location.pathname.slice(cur.length) : location.pathname;
    location.href = LANGS.find(l => l.id === id).prefix + path + location.search + location.hash;
  };
  const openLead = where => { setLead({ where }); track('lead_open', { where }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, base, sim, busy, open, setOpen, toggle, setAll, rv, setRv, hour, setHour, dir, setDir, pins, setPins, layers, setLayers, go, params, notify, openLead, track, cutting, assetBase };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';

  return (
    <div className="app motion sm-app kb-app">
      <div className="bg" aria-hidden="true">
        <div className="bg-wave" />
        <div className="bg-grid" />
        <div className="bg-glow g1" />
        <div className="bg-glow g2" />
      </div>

      <aside className={'sidebar glass' + (menu ? ' open' : '')} aria-label={T.navCaption}>
        <a className="side-brand" href={home} aria-label="Belyakov Consult">
          <img src={assetBase + 'img/bc-negative.png'} alt="BC." width="102" height="52" />
          <span className="brand-name">Belyakov Consult</span>
          <span className="brand-caption">BI • Data Architecture • Data Governance</span>
        </a>
        <p className="nav-caption">{T.navCaption}</p>
        <nav>
          {VIEWS.map(([id, icon]) => (
            <a key={id} href={'#' + id} className={'nav-item' + (view === id ? ' active' : '')} aria-current={view === id ? 'page' : undefined}
              onClick={e => { e.preventDefault(); go(id); }}>
              <Icon name={icon} size={18} /><span>{T.nav[id]}</span>
            </a>
          ))}
        </nav>
        <div className="kb-side-state">
          <span className="sm-chips-label">{T.mp.bridges}</span>
          <div>{BR.map((B, i) => <i key={B.id} className={open[i] ? 'on' : ''} title={nm(i)} />)}</div>
          <small>{open.filter(Boolean).length} / 6 · {T.br.open}</small>
        </div>
        <div className="side-cta">
          <span className="signal-line" />
          <strong>{T.ctaSide}</strong>
          <p>{T.ctaSideText}</p>
          <Button kind="primary" onClick={() => openLead('sidebar')}>{T.ctaSideButton}</Button>
        </div>
        <a className="side-back" href={onSite ? (langPrefix || '') + '/cases/' : 'https://www.belyakovconsult.com/cases/'}>
          <Icon name="back" size={14} />belyakovconsult.com
        </a>
      </aside>
      {menu && <button type="button" className="scrim" aria-label={T.close} onClick={() => setMenu(false)} />}

      <main className="main">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setMenu(!menu)} aria-label={T.menu} aria-expanded={menu}><Icon name="menu" size={20} /></button>
          <div className="topbar-right">
            <span className={'kb-busy' + (busy ? ' on' : '')} role="status" aria-live="polite">{busy ? T.busy : ''}</span>
            <Segmented value={lang} onChange={switchLang} label={T.language} options={LANGS.map(l => ({ value: l.id, label: l.short }))} />
            <Button icon="download" className="hide-sm" onClick={() => go('method', { files: 1 })}>{T.files}</Button>
            <Button kind="primary" icon="mail" className="cta-top" onClick={() => openLead('topbar')}>{T.cta}</Button>
          </div>
        </header>

        <section className="hero">
          <div className="hero-text">
            <div className="kicker"><span className="ruby-dot" />{T.kicker}<span className="demo-badge">{T.demo}</span></div>
            <h1>{T.titles[view]}</h1>
            <p>{T.leads[view]}</p>
          </div>
          <HeroArt />
        </section>

        <div className={'page' + (busy ? ' kb-recalc' : '')} key={view}>
          <Page ctx={ctx} />
        </div>

        <section className="sm-cta glass">
          <div><h2>{T.ctaTitle}</h2><p>{T.ctaText}</p></div>
          <Button kind="primary" icon="mail" onClick={() => openLead('bottom')}>{T.ctaLong}</Button>
        </section>

        <footer className="footer">
          <div className="foot-brand">
            <img src={assetBase + 'img/bc-negative.png'} alt="BC." width="64" height="33" />
            <div><strong>Belyakov Consult</strong><span>{T.foot}</span></div>
          </div>
          <p>{T.dataNote}</p>
          <div className="foot-actions">
            <Button icon="book" onClick={() => go('method')}>{T.nav.method}</Button>
            <Button kind="primary" onClick={() => openLead('footer')}>{T.ctaLong}</Button>
          </div>
        </footer>
      </main>

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="kyiv-bridges" onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Hero: річка, три мости з потоками авто; середній міст перерізано і світиться рубіновим
function HeroArt() {
  return (
    <div className="hero-art kb-art" aria-hidden="true">
      <svg viewBox="0 0 264 172">
        <path d="M118 0C104 40 150 70 132 104S120 150 140 172H186C166 150 178 120 190 96S160 40 172 0Z" className="ka-river" />
        {[38, 86, 134].map((y, i) => (
          <g key={y} className={'ka-br' + (i === 1 ? ' cut' : '')}>
            <path d={`M40 ${y}H224`} className="ka-deck" />
            {i !== 1 && [0, 1, 2, 3].map(k => <circle key={k} r="2.6" cy={y + (k % 2 ? 3 : -3)} className={'ka-car' + (k % 2 ? ' back' : '')} style={{ animationDelay: k * 0.6 + i * 0.3 + 's' }} />)}
            {i === 1 && <g className="ka-x"><path d="M146 78l14 16M160 78l-14 16" /></g>}
          </g>
        ))}
      </svg>
    </div>
  );
}
