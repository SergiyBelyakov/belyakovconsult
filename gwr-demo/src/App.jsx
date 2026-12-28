import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from '../../fires-demo/src/format.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { useCells } from './common.jsx';
import { track } from './track.js';
import Overview from './pages/Overview.jsx';
import Global from './pages/Global.jsx';
import Local from './pages/Local.jsx';
import Scenario from './pages/Scenario.jsx';
import Method from './pages/Method.jsx';

// [id, іконка, сторінка]
const VIEWS = [['overview', 'thermo', Overview], ['global', 'globe2', Global], ['local', 'target', Local], ['scenario', 'sliders', Scenario], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
export const ORDER = VIEWS.map(v => v[0]);

function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  return { view: PAGES[view] ? view : null, cell: q.cell != null && /^\d+$/.test(q.cell) ? +q.cell : null };
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const fmt = useMemo(() => makeFmt(T), [lang]);
  const init = useMemo(parseHash, []);
  const [view, setView] = useState(init.view || 'overview');
  const [sel, setSel] = useState(init.cell);       // обрана клітинка 500 м (індекс у cells.json) або null
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [cells, cErr] = useCells(assetBase);

  useEffect(() => {
    const parts = [view];
    if (sel != null) parts.push('cell=' + sel);
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, sel]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); if (h.cell != null) setSel(h.cell); };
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
  const pick = i => { setSel(i); if (i != null) track('pick', { view }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, sel, setSel: pick, go, next, params, notify, openLead, track, cells, cErr, assetBase };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = T.leadMsg(T.nav[view]) + '\n\n';

  return (
    <div className="app motion sm-app oe-app gw-app">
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
            <p>{T.leads[view](fmt)}</p>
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

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="geo-regression" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Мала заставка в шапці: сітка клітинок від холодних до гарячих і ядро GWR над однією з них
function HeroArt() {
  const cols = 9, rows = 5, heat = ['#2563EB', '#22D3EE', '#FAF0C8', '#FFB020', '#F2541B', '#A60324'];
  const v = (c, r) => { const d = Math.hypot(c - 5.2, (r - 2.2) * 1.4); return Math.max(0, Math.min(5, Math.round(5.4 - d * 1.05 + ((c * 7 + r * 3) % 3) * 0.3))); };
  return (
    <div className="gw-art" aria-hidden="true">
      <svg viewBox="0 0 300 170">
        <g transform="translate(24 24)">
          {Array.from({ length: cols * rows }, (_, k) => {
            const c = k % cols, r = Math.floor(k / cols);
            return <rect key={k} x={c * 28} y={r * 26} width={25} height={23} rx={3} fill={heat[v(c, r)]} className="gw-art-cell" style={{ animationDelay: ((c + r) % 6) * 0.35 + 's' }} />;
          })}
          <circle cx={5 * 28 + 12.5} cy={2 * 26 + 11.5} r={62} className="gw-art-kernel" />
          <circle cx={5 * 28 + 12.5} cy={2 * 26 + 11.5} r={36} className="gw-art-kernel k2" />
          <circle cx={5 * 28 + 12.5} cy={2 * 26 + 11.5} r={4} fill="#fff" />
        </g>
      </svg>
    </div>
  );
}
