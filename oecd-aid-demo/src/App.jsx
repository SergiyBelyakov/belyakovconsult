import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from './format.js';
import { D, DON, DIX, PERIODS, LAST, dName } from './common.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { track } from './track.js';
import Story from './pages/Story.jsx';
import Trends from './pages/Trends.jsx';
import Donors from './pages/Donors.jsx';
import Forms from './pages/Forms.jsx';
import Sectors from './pages/Sectors.jsx';
import Compare from './pages/Compare.jsx';
import Donor from './pages/Donor.jsx';
import Method from './pages/Method.jsx';

const VIEWS = [['story', 'globe', Story], ['trends', 'pulse', Trends], ['donors', 'users', Donors], ['forms', 'flow', Forms], ['sectors', 'grid', Sectors], ['compare', 'layers', Compare], ['donor', 'flag', Donor], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));

function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  return { view: PAGES[view] ? view : null, d: DIX[q.d] != null ? DIX[q.d] : null, p: PERIODS.includes(q.p) ? q.p : null };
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
  const [sel, setSel] = useState(init.d ?? DIX['4EU001']);
  const [period, setPeriod] = useState(init.p || '2022-2025');
  const [real, setReal] = useState(true);       // ціни базового року (true) чи поточні
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const narrow = useNarrow();

  useEffect(() => {
    const parts = [view];
    if (view === 'donor' && sel != null) parts.push('d=' + DON[sel].id);
    if ((view === 'donors' || view === 'forms' || view === 'sectors') && period !== '2022-2025') parts.push('p=' + period);
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, sel, period]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); if (h.d != null) setSel(h.d); if (h.p) setPeriod(h.p); };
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
  const openDonor = i => { setSel(i); track('donor', { d: DON[i].id }); go('donor'); };
  const switchLang = id => {
    if (id === lang) return;
    const cur = LANGS.find(l => l.id === lang).prefix;
    const path = cur && location.pathname.startsWith(cur + '/') ? location.pathname.slice(cur.length) : location.pathname;
    location.href = LANGS.find(l => l.id === id).prefix + path + location.search + location.hash;
  };
  const copyLink = () => { try { navigator.clipboard.writeText(location.href); notify(T.copied, 'link'); track('link'); } catch { /* немає доступу до буфера */ } };
  const openLead = where => { setLead({ where }); track('lead_open', { where }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, sel, setSel, openDonor, period, setPeriod, real, setReal, go, params, notify, openLead, track, narrow, assetBase };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = T.leadMsg(T.nav[view], view === 'donor' && sel != null ? dName(sel, lang) : null) + '\n\n';

  return (
    <div className="app motion sm-app oa-app">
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
        <div className="oa-side-src">
          <small><b>{T.dataLabel}</b> · {T.dataSide(LAST)}</small>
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
          <p>{T.dataNote(D.meta.fetched)}</p>
          <div className="foot-actions">
            <Button icon="book" onClick={() => go('method')}>{T.nav.method}</Button>
            <Button kind="primary" onClick={() => openLead('footer')}>{T.ctaLong}</Button>
          </div>
        </footer>
      </main>

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="oecd-aid-ukraine" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Заставка в шапці: дуги з різних боків сходяться в одну точку, як потоки допомоги до Києва
function HeroArt() {
  const src = [[22, 128, '#3B82F6'], [40, 46, '#10B981'], [96, 150, '#FFB020'], [70, 92, '#A855F7'], [128, 26, '#3B82F6'], [150, 140, '#10B981']];
  const K = [252, 74];
  return (
    <div className="oa-art" aria-hidden="true">
      <svg viewBox="0 0 300 170">
        {src.map(([x, y, c], j) => {
          const mx = (x + K[0]) / 2, my = Math.min(y, K[1]) - 34;
          const d = `M${x} ${y}Q${mx} ${my} ${K[0]} ${K[1]}`;
          return (
            <g key={j}>
              <path d={d} className="oa-art-l" stroke={c} />
              <path d={d} className="oa-art-p" style={{ animationDelay: j * 0.4 + 's' }} />
              <circle cx={x} cy={y} r={3.2} fill={c} />
            </g>
          );
        })}
        <circle className="oa-art-ping" cx={K[0]} cy={K[1]} r={7} />
        <circle cx={K[0]} cy={K[1]} r={5.5} fill="#D90429" />
      </svg>
    </div>
  );
}
