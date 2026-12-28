import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from './format.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { C, CI, cName, useGrid } from './common.jsx';
import { track } from './track.js';
import Overview from './pages/Overview.jsx';
import Calendar from './pages/Calendar.jsx';
import Trends from './pages/Trends.jsx';
import Anomalies from './pages/Anomalies.jsx';
import Regimes from './pages/Regimes.jsx';
import Satellite from './pages/Satellite.jsx';
import Method from './pages/Method.jsx';

// [id, іконка, сторінка]
const VIEWS = [['overview', 'flame', Overview], ['calendar', 'calendar', Calendar], ['trends', 'trend', Trends], ['anomalies', 'spikes', Anomalies],
  ['regimes', 'layers', Regimes], ['satellite', 'sat', Satellite], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
export const ORDER = VIEWS.map(v => v[0]);

function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  return { view: PAGES[view] ? view : null, c: q.c && CI[q.c] != null ? CI[q.c] : null, s: q.s || null };
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const fmt = useMemo(() => makeFmt(T), [lang]);
  const init = useMemo(parseHash, []);
  const [view, setView] = useState(init.view || 'overview');
  const [sel, setSel] = useState(init.c);          // обрана країна (індекс у D.countries) або null
  const [caseId, setCaseId] = useState(init.s);    // випадок Sentinel-2
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [g, gErr] = useGrid(assetBase);

  useEffect(() => {
    const parts = [view];
    if (sel != null) parts.push('c=' + C[sel].id);
    if (view === 'satellite' && caseId) parts.push('s=' + caseId);
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, sel, caseId]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); if (h.c != null) setSel(h.c); if (h.s) setCaseId(h.s); };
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
  const go = (id, p = {}) => { setParams(p); setView(id); setMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const next = () => { const i = ORDER.indexOf(view); return i < ORDER.length - 1 ? ORDER[i + 1] : null; };
  const switchLang = id => {
    if (id === lang) return;
    const cur = LANGS.find(l => l.id === lang).prefix;
    const path = cur && location.pathname.startsWith(cur + '/') ? location.pathname.slice(cur.length) : location.pathname;
    location.href = LANGS.find(l => l.id === id).prefix + path + location.search + location.hash;
  };
  const copyLink = () => { try { navigator.clipboard.writeText(location.href); notify(T.copied, 'link'); track('link'); } catch { /* немає доступу до буфера */ } };
  const openLead = where => { setLead({ where }); track('lead_open', { where }); };
  const pick = i => { setSel(i); if (i != null) track('pick', { c: C[i].id }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, sel, setSel: pick, go, next, params, notify, openLead, track, g, gErr, assetBase, caseId, setCaseId };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = T.leadMsg(T.nav[view], sel != null ? cName(sel, lang) : null) + '\n\n';

  return (
    <div className="app motion sm-app oe-app fw-app">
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
            <p>{T.leads[view]}</p>
          </div>
          <HeroArt />
        </section>

        <div className="page" key={view}>
          <Page ctx={ctx} />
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
          <p>{T.dataNote}</p>
          <div className="foot-actions">
            <Button icon="book" onClick={() => go('method')}>{T.nav.method}</Button>
            <Button kind="primary" onClick={() => openLead('footer')}>{T.ctaLong}</Button>
          </div>
        </footer>
      </main>

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="world-fires" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Мала заставка в шапці: дуга орбіти, супутник і спалахи на темній кулі
function HeroArt() {
  const fires = [[118, 96], [142, 112], [161, 90], [176, 121], [131, 128], [190, 104], [108, 117]];
  return (
    <div className="fw-art" aria-hidden="true">
      <svg viewBox="0 0 300 170">
        <defs>
          <radialGradient id="fw-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#FFB020" stopOpacity=".95" /><stop offset=".45" stopColor="#D90429" stopOpacity=".55" /><stop offset="1" stopColor="#D90429" stopOpacity="0" /></radialGradient>
          <clipPath id="fw-earth"><circle cx="150" cy="110" r="70" /></clipPath>
        </defs>
        <circle cx="150" cy="110" r="70" className="fw-art-earth" />
        <g clipPath="url(#fw-earth)">
          {[-40, -20, 0, 20, 40].map(d => <ellipse key={d} cx="150" cy="110" rx={70} ry={Math.abs(d) + 6} className="fw-art-lat" transform={`translate(0 ${d * 0.9})`} />)}
          {fires.map(([x, y], j) => <circle key={j} cx={x} cy={y} r={9} fill="url(#fw-glow)" className="fw-art-fire" style={{ animationDelay: j * 0.37 + 's' }} />)}
        </g>
        <path d="M40 70 Q150 -20 262 64" className="fw-art-orbit" />
        <g className="fw-art-sat"><rect x="-5" y="-4" width="10" height="8" rx="1.5" /><rect x="-15" y="-2.5" width="8" height="5" /><rect x="7" y="-2.5" width="8" height="5" /></g>
      </svg>
    </div>
  );
}
