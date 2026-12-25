import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from '../../wb-demo/src/format.js';
import { D, OECD, cName } from './common.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { track } from './track.js';
import Overview from './pages/Overview.jsx';
import Q1 from './pages/Q1.jsx';
import Q2 from './pages/Q2.jsx';
import Q3 from './pages/Q3.jsx';
import Q4 from './pages/Q4.jsx';
import Q5 from './pages/Q5.jsx';
import Q6 from './pages/Q6.jsx';
import Q7 from './pages/Q7.jsx';
import Q8 from './pages/Q8.jsx';
import Q9 from './pages/Q9.jsx';
import Method from './pages/Method.jsx';

// [id, іконка, сторінка, група]
const VIEWS = [['overview', 'grid', Overview, 0], ['q1', 'coins', Q1, 1], ['q2', 'fan', Q2, 1], ['q3', 'clock', Q3, 1], ['q4', 'houseUp', Q4, 1], ['q5', 'gap', Q5, 1],
  ['q6', 'wheat', Q6, 2], ['q7', 'crack', Q7, 2], ['q8', 'price', Q8, 2], ['q9', 'ship', Q9, 2], ['method', 'book', Method, 3]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
export const ORDER = VIEWS.map(v => v[0]);
const ENTS = new Set(D.q6.ent);

function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  return { view: PAGES[view] ? view : null, c: OECD.includes(q.c) ? q.c : null, e: ENTS.has(q.e) ? q.e : null };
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
  const [view, setView] = useState(init.view || 'overview');
  const [sel, setSel] = useState(init.c || 'POL');           // країна ОЕСР для частини про працю
  const [ent, setEnt] = useState(init.e || 'EU');            // з ким порівнювати Україну в частині про їжу
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const narrow = useNarrow();
  const group = VIEWS.find(v => v[0] === view)[3];

  useEffect(() => {
    const parts = [view];
    if (group === 1 && sel !== 'POL') parts.push('c=' + sel);
    if (group === 2 && ent !== 'EU') parts.push('e=' + ent);
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, sel, ent]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); if (h.c) setSel(h.c); if (h.e) setEnt(h.e); };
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
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, sel, setSel, ent, setEnt, go, next, params, notify, openLead, track, narrow, assetBase };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = (lang === 'uk' ? `Демо: дані ОЕСР, 9 питань. Переглядав(ла): ${T.nav[view]}${group === 1 ? ', країна ' + cName(sel, lang) : ''}.` : `Demo: OECD data, 9 questions. Looked at: ${T.nav[view]}${group === 1 ? ', country ' + cName(sel, lang) : ''}.`) + '\n\n';

  return (
    <div className="app motion sm-app oe-app">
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
          {VIEWS.map(([id, icon, , g], j) => (
            <div key={id} className="oe-navwrap">
              {(j === 0 || VIEWS[j - 1][3] !== g) && g > 0 && g < 3 && <p className="nav-caption oe-navcap">{T.groups[g]}</p>}
              <a href={'#' + id} className={'nav-item' + (view === id ? ' active' : '')} aria-current={view === id ? 'page' : undefined}
                onClick={e => { e.preventDefault(); go(id); }}>
                <Icon name={icon} size={18} /><span>{g === 1 || g === 2 ? <em className="oe-qn">{id.toUpperCase()}</em> : null}{T.nav[id]}</span>
              </a>
            </div>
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
            <div className="kicker"><span className="ruby-dot" />{T.kickers[group]}<span className="demo-badge">{T.demo}</span></div>
            <h1>{T.titles[view]}</h1>
            <p>{T.leads[view]}</p>
          </div>
          <HeroArt />
        </section>

        <div className="page" key={view}>
          <Page ctx={ctx} />
          {next() && (
            <button type="button" className="oe-next glass" onClick={() => { go(next()); track('next', { from: view }); }}>
              <span><small>{T.nextQ}</small><b>{T.titles[next()]}</b></span><Icon name="arrowRight" size={20} />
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

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="oecd-research" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Мала заставка в шапці: стовпчики зарплат переходять у колосся
function HeroArt() {
  const bars = [[26, 58], [52, 82], [78, 70], [104, 104], [130, 92]];
  return (
    <div className="oe-art" aria-hidden="true">
      <svg viewBox="0 0 300 170">
        {bars.map(([x, h], j) => <rect key={j} x={x} y={150 - h} width={16} height={h} rx={2} className="oe-art-bar" style={{ animationDelay: j * 0.18 + 's' }} />)}
        <path d="M18 150 H 290" className="oe-art-base" />
        {[0, 1, 2].map(j => (
          <g key={j} className="oe-art-ear" transform={`translate(${190 + j * 34} ${40 + (j % 2) * 10})`} style={{ animationDelay: j * 0.4 + 's' }}>
            <path d="M0 110 V 10" />
            {[0, 1, 2, 3, 4].map(k => <g key={k}><ellipse cx={-6} cy={22 + k * 16} rx={5} ry={9} transform={`rotate(-28 -6 ${22 + k * 16})`} /><ellipse cx={6} cy={22 + k * 16} rx={5} ry={9} transform={`rotate(28 6 ${22 + k * 16})`} /></g>)}
          </g>
        ))}
        <circle className="oe-art-ping" cx={138} cy={46} r={7} />
      </svg>
    </div>
  );
}
