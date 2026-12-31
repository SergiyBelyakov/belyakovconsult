import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from './format.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { useData, F0, DIVS, BTYPES } from './common.jsx';
import { track } from './track.js';
import Overview from './pages/Overview.jsx';
import Competition from './pages/Competition.jsx';
import Money from './pages/Money.jsx';
import Signals from './pages/Signals.jsx';
import Method from './pages/Method.jsx';

// [id, іконка, сторінка]
const VIEWS = [['overview', 'graph', Overview], ['competition', 'handshake', Competition], ['money', 'coins', Money], ['signals', 'flag', Signals], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
export const ORDER = VIEWS.map(v => v[0]);

// стан у хеші: #overview&cm=2&n=s123&d=09&g=comp&t=health&c=1&m=3-6
function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  const F = { ...F0 };
  if (q.cm != null && /^\d+$/.test(q.cm)) F.cm = +q.cm;
  if (q.n && /^[bs]\d+$/.test(q.n)) F.node = { t: q.n[0] === 'b' ? 0 : 1, code: +q.n.slice(1) };
  if (q.d && DIVS.includes(q.d)) F.d = DIVS.indexOf(q.d);
  if (q.g === 'comp' || q.g === 'direct') F.g = q.g;
  if (q.t && BTYPES.includes(q.t)) F.t = BTYPES.indexOf(q.t);
  if (q.c && /^[0-2]$/.test(q.c)) F.c = +q.c;
  if (q.top === 'sup' || q.top === 'buy') F.top = q.top;
  if (q.m && /^\d{1,2}-\d{1,2}$/.test(q.m)) { const [a, b] = q.m.split('-').map(Number); if (a >= 1 && b <= 12 && a <= b) { F.m0 = a; F.m1 = b; } }
  return { view: PAGES[view] ? view : null, F };
}
function hashOf(view, F) {
  const p = [view];
  if (view === 'overview') {
    if (F.cm >= 0) p.push('cm=' + F.cm);
    if (F.node) p.push('n=' + (F.node.t ? 's' : 'b') + F.node.code);
    if (F.d >= 0) p.push('d=' + DIVS[F.d]);
    if (F.g !== 'all') p.push('g=' + F.g);
    if (F.t >= 0) p.push('t=' + BTYPES[F.t]);
    if (F.c >= 0) p.push('c=' + F.c);
    if (F.m0 !== 1 || F.m1 !== 12) p.push(`m=${F.m0}-${F.m1}`);
    if (F.top) p.push('top=' + F.top);
  }
  return '#' + p.join('&');
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const fmt = useMemo(() => makeFmt(T), [lang]);
  const init = useMemo(parseHash, []);
  const [view, setView] = useState(init.view || 'overview');
  const [F, setF] = useState(init.F);
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const data = useData(assetBase);

  useEffect(() => {
    const h = hashOf(view, F);
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, F]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); setF(h.F); };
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
  const go = (id, p = {}) => { setParams(p); if (p.F) setF(p.F); setView(id); setMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const next = () => { const i = ORDER.indexOf(view); return i < ORDER.length - 1 ? ORDER[i + 1] : null; };
  const switchLang = id => {
    if (id === lang) return;
    const cur = LANGS.find(l => l.id === lang).prefix;
    const path = cur && location.pathname.startsWith(cur + '/') ? location.pathname.slice(cur.length) : location.pathname;
    location.href = LANGS.find(l => l.id === id).prefix + path + location.search + location.hash;
  };
  const copyLink = () => { try { navigator.clipboard.writeText(location.href); notify(T.copied, 'link'); track('link'); } catch { /* немає доступу до буфера */ } };
  const openLead = where => { setLead({ where }); track('lead_open', { where }); };
  // відкрити сторону чи спільноту в графі огляду (з сигналів, конкуренції, концентрації)
  const openNode = (t, code) => { go('overview', { F: { ...F0, node: { t, code } } }); track('open_node', { t }); };
  const openComm = cm => { go('overview', { F: { ...F0, cm } }); track('open_comm', { cm }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, go, next, params, notify, openLead, track, assetBase, data, F, setF, openNode, openComm };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = T.leadMsg(T.nav[view]) + '\n\n';

  return (
    <div className="app motion sm-app oe-app pz-app">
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
          {data.err ? <p className="oe-note">{T.loadErr}</p> : <Page ctx={ctx} />}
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

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="procurement-graph" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Мала заставка в шапці: мережа замовників і постачальників, по ребрах біжать імпульси договорів
function HeroArt() {
  const N = [[38, 52, 0], [84, 30, 1], [70, 104, 1], [128, 70, 0], [176, 34, 1], [196, 112, 1], [236, 66, 0], [268, 118, 1], [258, 26, 1], [150, 140, 1]];
  const E = [[0, 1], [0, 2], [3, 1], [3, 2], [3, 4], [3, 5], [3, 9], [6, 4], [6, 5], [6, 7], [6, 8], [0, 9]];
  return (
    <div className="pz-art" aria-hidden="true">
      <svg viewBox="0 0 300 170">
        {E.map(([a, b], k) => <path key={k} d={`M${N[a][0]} ${N[a][1]}L${N[b][0]} ${N[b][1]}`} className={'pz-art-e' + (k % 4 === 1 ? ' hot' : '')} style={{ animationDelay: (k * 0.37) + 's' }} />)}
        {N.map(([x, y, t], k) => (t === 0
          ? <circle key={k} cx={x} cy={y} r={k === 3 ? 9 : 7} className={'pz-art-b' + (k === 3 ? ' main' : '')} />
          : <path key={k} d={`M${x} ${y - 5.5}L${x + 5.5} ${y}L${x} ${y + 5.5}L${x - 5.5} ${y}Z`} className="pz-art-s" style={{ animationDelay: (k * 0.29) + 's' }} />))}
      </svg>
    </div>
  );
}
