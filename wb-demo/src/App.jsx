import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from './format.js';
import { D, CI, VI, UKR, cName } from './common.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { track } from './track.js';
import Story from './pages/Story.jsx';
import Stats from './pages/Stats.jsx';
import Corr from './pages/Corr.jsx';
import Clusters from './pages/Clusters.jsx';
import Regression from './pages/Regression.jsx';
import Trends from './pages/Trends.jsx';
import Country from './pages/Country.jsx';
import Method from './pages/Method.jsx';

const VIEWS = [['story', 'bubbles', Story], ['stats', 'histo', Stats], ['corr', 'heat', Corr], ['clusters', 'clusters', Clusters], ['regression', 'regline', Regression], ['trends', 'waves', Trends], ['country', 'globe', Country], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));

function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  return {
    view: PAGES[view] ? view : null,
    v: VI[q.v] ? q.v : null,
    pair: VI[q.a] && VI[q.b] && q.a !== q.b ? [q.a, q.b] : null,
    k: ['2', '3', '4', '5', '6', '7'].includes(q.k) ? q.k : null,
    c: CI[q.c] != null ? CI[q.c] : null,
  };
}

function useNarrow() {
  const [n, setN] = useState(() => typeof window !== 'undefined' && window.innerWidth < 720);
  useEffect(() => { const on = () => setN(window.innerWidth < 720); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return n;
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const fmt = useMemo(() => makeFmt(T), [lang]);
  const init = useMemo(parseHash, []);
  const [view, setView] = useState(init.view || 'story');
  const [sel, setSel] = useState(init.c ?? UKR);
  const [statVar, setStatVar] = useState(init.v || 'LE');
  const [pair, setPair] = useState(init.pair || ['GDP', 'LE']);
  const [method, setMethod] = useState('r');
  const [onlySig, setOnlySig] = useState(false);
  const [thr, setThr] = useState(0.7);
  const [k, setK] = useState(init.k || '5');
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const narrow = useNarrow();

  useEffect(() => {
    const parts = [view];
    if (view === 'stats') parts.push('v=' + statVar);
    if (view === 'corr') parts.push('a=' + pair[0], 'b=' + pair[1]);
    if (view === 'clusters' && k !== '5') parts.push('k=' + k);
    if ((view === 'country' || view === 'regression' || view === 'story') && sel != null && sel !== UKR) parts.push('c=' + D.countries[sel].id);
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, statVar, pair, k, sel]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); if (h.v) setStatVar(h.v); if (h.pair) setPair(h.pair); if (h.k) setK(h.k); if (h.c != null) setSel(h.c); };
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
  const switchLang = id => {
    if (id === lang) return;
    const cur = LANGS.find(l => l.id === lang).prefix;
    const path = cur && location.pathname.startsWith(cur + '/') ? location.pathname.slice(cur.length) : location.pathname;
    location.href = LANGS.find(l => l.id === id).prefix + path + location.search + location.hash;
  };
  const copyLink = () => { try { navigator.clipboard.writeText(location.href); notify(T.copied, 'link'); track('link'); } catch { /* немає доступу до буфера */ } };
  const openLead = where => { setLead({ where }); track('lead_open', { where }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, sel, setSel, statVar, setStatVar, pair, setPair, method, setMethod, onlySig, setOnlySig, thr, setThr, k, setK, go, params, notify, openLead, track, narrow, assetBase };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = (lang === 'uk' ? `Демо: дослідження на відкритих даних Світового банку. Переглядав(ла): ${T.nav[view]}${sel != null ? ', країна ' + cName(sel, lang) : ''}.` : `Demo: World Bank open data research. Looked at: ${T.nav[view]}${sel != null ? ', country ' + cName(sel, lang) : ''}.`) + '\n\n';

  return (
    <div className="app motion sm-app wb-app">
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
            <div className="kicker"><span className="ruby-dot" />{T.kicker}<span className="demo-badge">{T.demo}</span></div>
            <h1>{T.titles[view]}</h1>
            <p>{T.leads[view]}</p>
          </div>
          <HeroArt />
        </section>

        <div className="page" key={view}>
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

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="world-bank-research" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Мала заставка в шапці: бульбашки, що повільно дрейфують угору й праворуч, як країни на діаграмі
function HeroArt() {
  const b = [[40, 120, 16, '#FFB020'], [78, 98, 10, '#EC4899'], [112, 84, 22, '#22D3EE'], [150, 60, 13, '#3B82F6'], [188, 52, 26, '#3B82F6'], [226, 40, 11, '#10B981'], [250, 30, 8, '#D90429']];
  return (
    <div className="wb-art" aria-hidden="true">
      <svg viewBox="0 0 300 170">
        <path d="M20 150 C 90 140, 150 70, 285 28" className="wb-art-curve" />
        {b.map(([x, y, r, c], j) => <circle key={j} className="wb-art-b" cx={x} cy={y} r={r} fill={c} style={{ animationDelay: (j * 0.35) + 's' }} />)}
        <circle className="wb-art-ping" cx={250} cy={30} r={8} />
      </svg>
    </div>
  );
}
