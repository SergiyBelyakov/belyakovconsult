import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from './format.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { useData, nextUpdate } from './common.jsx';
import { track } from './track.js';
import Pulse from './pages/Pulse.jsx';
import Fx from './pages/Fx.jsx';
import Inflation from './pages/Inflation.jsx';
import Reserves from './pages/Reserves.jsx';
import Money from './pages/Money.jsx';
import Method from './pages/Method.jsx';

// [id, іконка, сторінка]
const VIEWS = [['pulse', 'pulse', Pulse], ['fx', 'uah', Fx], ['inflation', 'percent', Inflation], ['reserves', 'shield', Reserves], ['money', 'bank', Money], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
export const ORDER = VIEWS.map(v => v[0]);

// стан у хеші: #fx&c=EUR&y=2026
function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  return { view: PAGES[view] ? view : null, q };
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const fmt = useMemo(() => makeFmt(T), [lang]);
  const init = useMemo(parseHash, []);
  const [view, setView] = useState(init.view || 'pulse');
  const [q, setQ] = useState(init.q);
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const data = useData(assetBase);

  useEffect(() => {
    const parts = [view, ...Object.entries(q).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${v}`)];
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, q]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); setQ(h.q); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    document.title = `${T.nav[view]} · ${T.demoName} | Belyakov Consult`;
    track('view', { view });
  }, [view]);

  function notify(text, icon = 'check') {
    setToast({ text, icon });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }
  const go = (id, p = {}) => { setParams(p); setQ(p.q || {}); setView(id); setMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const next = () => { const i = ORDER.indexOf(view); return i < ORDER.length - 1 ? ORDER[i + 1] : null; };
  const setParam = (k, v) => setQ(o => ({ ...o, [k]: v }));
  const switchLang = id => {
    if (id === lang) return;
    const cur = LANGS.find(l => l.id === lang).prefix;
    const path = cur && location.pathname.startsWith(cur + '/') ? location.pathname.slice(cur.length) : location.pathname;
    location.href = LANGS.find(l => l.id === id).prefix + path + location.search + location.hash;
  };
  const copyLink = () => { try { navigator.clipboard.writeText(location.href); notify(T.copied, 'link'); track('link'); } catch { /* немає доступу до буфера */ } };
  const openLead = where => { setLead({ where }); track('lead_open', { where }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const D = data.D;
  const ctx = { T, lang, fmt, go, next, params, q, setParam, notify, openLead, track, assetBase, D };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = T.leadMsg(T.nav[view]) + '\n\n';

  return (
    <div className="app motion sm-app oe-app nb-app">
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
        <nav>
          <p className="nav-caption">{T.navCaption}</p>
          {VIEWS.map(([id, icon]) => (
            <a key={id} href={'#' + id} className={'nav-item' + (view === id ? ' active' : '')} aria-current={view === id ? 'page' : undefined}
              onClick={e => { e.preventDefault(); go(id); }}>
              <Icon name={icon} size={18} /><span>{T.nav[id]}</span>
            </a>
          ))}
        </nav>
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
            <Segmented value={lang} onChange={switchLang} label={T.language} options={LANGS.map(l => ({ value: l.id, label: l.short }))} />
            <Button icon="link" className="hide-sm" onClick={copyLink}>{T.link}</Button>
            <Button icon="download" className="hide-sm" onClick={() => go('method', { files: Date.now() })}>{T.files}</Button>
            <Button kind="primary" icon="mail" className="cta-top" onClick={() => openLead('topbar')}>{T.cta}</Button>
          </div>
        </header>

        <section className="hero">
          <div className="hero-text">
            <div className="kicker"><span className="ruby-dot" />{T.kickers[view]}<span className="demo-badge">{T.demo}</span></div>
            <h1>{T.titles[view]}</h1>
            <p>{D ? T.leads[view](fmt, D) : T.loading}</p>
            {D && <Fresh T={T} fmt={fmt} D={D} />}
          </div>
          <HeroArt />
        </section>

        <div className="page" key={view}>
          {data.err ? <p className="oe-note">{T.loadErr}</p> : D ? <Page ctx={ctx} /> : <div className="nb-loading glass"><span className="nb-live-dot" />{T.loading}</div>}
          {next() && (
            <button type="button" className="oe-next glass" onClick={() => { go(next()); track('next', { from: view }); }}>
              <span><small>{T.nextPage}</small><b>{T.titles[next()]}</b></span><Icon name="arrowRight" size={20} />
            </button>
          )}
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
          <p>{D ? T.dataNote(fmt, D) : T.dataNote0}</p>
          <div className="foot-actions">
            <Button icon="book" onClick={() => go('method')}>{T.nav.method}</Button>
            <Button kind="primary" onClick={() => openLead('footer')}>{T.ctaLong}</Button>
          </div>
        </footer>
      </main>

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="nbu-statistics" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Свіжість даних: коли оновлено, на які дати останні значення, коли наступне оновлення (у часі відвідувача)
function Fresh({ T, fmt, D }) {
  const up = new Date(D.updated), nx = nextUpdate();
  const tf = new Intl.DateTimeFormat(T.locale, { hour: '2-digit', minute: '2-digit' });
  const df = new Intl.DateTimeFormat(T.locale, { day: 'numeric', month: 'long' });
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  const when = d => (sameDay(d, new Date()) ? T.today : sameDay(d, new Date(Date.now() + 864e5)) ? T.tomorrow : df.format(d)) + ' ' + T.at + ' ' + tf.format(d);
  return (
    <div className="nb-fresh">
      <span className="nb-live-dot" />
      <span>{T.freshUpd} {when(up)}</span>
      <span className="nb-fresh-sep">·</span>
      <span>{T.freshNext} {when(nx)}</span>
    </div>
  );
}

// Заставка в шапці: неоновий ряд, що безперервно малюється, і «пульс» останньої точки
function HeroArt() {
  const P = [[0, 118], [22, 112], [40, 116], [58, 98], [74, 104], [92, 86], [108, 92], [122, 60], [134, 74], [150, 66], [168, 70], [186, 48], [202, 56], [220, 40], [238, 46], [256, 30], [272, 36], [290, 22]];
  const d = 'M' + P.map(p => p.join(' ')).join('L');
  return (
    <div className="nb-art" aria-hidden="true">
      <svg viewBox="0 0 300 150">
        <defs>
          <linearGradient id="nb-art-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#22D3EE" stopOpacity=".32" /><stop offset="1" stopColor="#22D3EE" stopOpacity="0" /></linearGradient>
          <linearGradient id="nb-art-l" x1="0" x2="1"><stop offset="0" stopColor="#22D3EE" /><stop offset=".7" stopColor="#EC4899" /><stop offset="1" stopColor="#D90429" /></linearGradient>
        </defs>
        {[30, 60, 90, 120].map(y => <line key={y} x1="0" x2="300" y1={y} y2={y} className="nb-art-grid" />)}
        <path d={d + 'L290 150L0 150Z'} fill="url(#nb-art-g)" />
        <path d={d} className="nb-art-line" stroke="url(#nb-art-l)" pathLength="1" />
        <circle cx="290" cy="22" r="10" className="nb-art-ring" />
        <circle cx="290" cy="22" r="4.5" className="nb-art-dot" />
        <text x="6" y="16" className="nb-art-t">₴</text>
      </svg>
    </div>
  );
}
