import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { buildExercises, loadProgress, saveProgress, statusOf, GROUP_IDS, TOTAL } from './model.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { track } from './track.js';
import Practice from './pages/Practice.jsx';
import Catalog from './pages/Catalog.jsx';
import Traps from './pages/Traps.jsx';
import Progress from './pages/Progress.jsx';
import Method from './pages/Method.jsx';

const VIEWS = [['practice', 'target', Practice], ['cases', 'grid', Catalog], ['traps', 'warning', Traps], ['progress', 'chart', Progress], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
const NO_FILTERS = { q: '', topic: '', status: '', level: '', trap: '' };

function readRoute(byId) {
  const q = new URLSearchParams(location.search);
  const id = q.get('case');
  const view = q.get('view');
  if (id && byId.has(id)) return { view: 'practice', id };
  if (PAGES[view] && view !== 'practice') {
    const f = { ...NO_FILTERS };
    for (const k of ['topic', 'trap']) if (q.get(k)) f[k] = q.get(k);
    return { view, id: null, filters: f };
  }
  return { view: 'practice', id: null };
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const L = LANGS.find((l) => l.id === lang);
  const { list, byId, format } = useMemo(() => buildExercises(T, L.locale), [lang]);
  const init = useMemo(() => readRoute(byId), []);
  const [view, setView] = useState(init.view);
  const [prog, setProg] = useState(() => loadProgress(byId));
  const firstOpen = useMemo(() => (list.find((x) => statusOf(prog[x.id]) === 'new') || list[0]).id, []);
  const [caseId, setCaseId] = useState(init.id || firstOpen);
  const [filters, setFilters] = useState(init.filters || NO_FILTERS);
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const x = byId.get(caseId);

  const solvedCount = useMemo(() => list.filter((e) => prog[e.id]?.s).length, [prog]);

  // адреса сторінки: ?case=<id> для кейсу, ?view=<сторінка> для решти
  const urlFor = useCallback((v, id = caseId) => (v === 'practice' ? `?case=${id}` : `?view=${v}`), [caseId]);
  const navigate = (v, id = caseId, replace = false) => {
    const url = location.pathname + urlFor(v, id);
    if (location.pathname + location.search !== url) history[replace ? 'replaceState' : 'pushState'](null, '', url);
    setView(v); setCaseId(id); setMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  useEffect(() => { if (view === 'practice' && !new URLSearchParams(location.search).get('case')) history.replaceState(null, '', location.pathname + urlFor('practice')); }, []);
  useEffect(() => {
    const on = () => { const r = readRoute(byId); setView(r.view); if (r.id) setCaseId(r.id); if (r.filters) setFilters(r.filters); };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  useEffect(() => {
    const head = view === 'practice' ? x.title[lang] : T.nav[view];
    document.title = `${head} · ${T.demoName} | Belyakov Consult`;
    track('view', { view, case: view === 'practice' ? caseId : undefined });
  }, [view, caseId]);

  const notify = (text, icon = 'check') => {
    setToast({ text, icon });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  };
  const record = (id, fn) => setProg((p) => { const n = { ...p, [id]: fn(p[id] || {}) }; saveProgress(n); return n; });
  const resetProgress = () => { setProg({}); saveProgress({}); notify(T.resetDone, 'reset'); track('reset'); };

  const goCase = (id) => navigate('practice', id);
  const randomCase = () => {
    const pool = list.filter((e) => !prog[e.id]?.s && e.id !== caseId);
    const from = pool.length ? pool : list.filter((e) => e.id !== caseId);
    goCase(from[Math.floor(Math.random() * from.length)].id);
    track('random');
  };
  const nextUnsolved = () => {
    const i = x.index;
    const next = [...list.slice(i + 1), ...list.slice(0, i)].find((e) => !prog[e.id]?.s);
    if (next) goCase(next.id); else notify(T.allDone, 'medal');
  };
  const train = (f) => { setFilters({ ...NO_FILTERS, ...f }); navigate('cases'); };
  const switchLang = (id) => {
    if (id === lang) return;
    const path = L.prefix && location.pathname.startsWith(L.prefix + '/') ? location.pathname.slice(L.prefix.length) : location.pathname;
    location.href = LANGS.find((l) => l.id === id).prefix + path + location.search;
  };
  const openLead = (where) => { setLead({ where }); track('lead_open', { where }); };
  const home = onSite ? (L.prefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const labUrl = (onSite ? '' : 'https://www.belyakovconsult.com') + (L.prefix || '') + '/cases/#demos';

  const ctx = { T, lang, format, list, byId, x, prog, record, solvedCount, filters, setFilters, NO_FILTERS, goCase, randomCase, nextUnsolved, train, navigate, notify, openLead, resetProgress, labUrl, track };
  const Page = PAGES[view];

  return (
    <div className="app motion sm-app kp-app">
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
            <a key={id} href={urlFor(id)} className={'nav-item' + (view === id ? ' active' : '')} aria-current={view === id ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); navigate(id); }}>
              <Icon name={icon} size={18} /><span>{T.nav[id]}</span>
            </a>
          ))}
        </nav>
        <div className="kp-side-progress" aria-label={`${T.progressShort} ${solvedCount} ${T.of} ${TOTAL}`}>
          <div><span>{T.progressShort}</span><b>{solvedCount}<small> / {TOTAL}</small></b></div>
          <i><em style={{ width: (100 * solvedCount) / TOTAL + '%' }} /></i>
        </div>
        <div className="side-cta">
          <span className="signal-line" />
          <strong>{T.ctaSide}</strong>
          <p>{T.ctaSideText}</p>
          <Button kind="primary" onClick={() => openLead('sidebar')}>{T.ctaSideButton}</Button>
        </div>
        <a className="side-back" href={labUrl}><Icon name="back" size={14} />belyakovconsult.com</a>
      </aside>
      {menu && <button type="button" className="scrim" aria-label={T.close} onClick={() => setMenu(false)} />}

      <main className="main">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setMenu(!menu)} aria-label={T.menu} aria-expanded={menu}><Icon name="menu" size={20} /></button>
          <div className="topbar-right">
            <Segmented value={lang} onChange={switchLang} label={T.language} options={LANGS.map((l) => ({ value: l.id, label: l.short }))} />
            <Button icon="shuffle" className="hide-sm" onClick={randomCase}>{T.random}</Button>
            <Button kind="primary" icon="mail" className="cta-top" onClick={() => openLead('topbar')}>{T.cta}</Button>
          </div>
        </header>

        <section className={'hero kp-hero' + (view === 'practice' ? ' compact' : '')}>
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
            <Button icon="book" onClick={() => navigate('method')}>{T.nav.method}</Button>
            <Button kind="primary" onClick={() => openLead('footer')}>{T.ctaLong}</Button>
          </div>
        </footer>
      </main>

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="kpi-practice" onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Hero: три скляні картки з різними цифрами; правильна світиться рубіновим
function HeroArt() {
  return (
    <div className="hero-art kp-art" aria-hidden="true">
      {[['A', '1 240'], ['B', '1 108'], ['C', '987']].map(([l, v], i) => (
        <span key={l} className={'kp-art-card c' + i}><small>{l}</small><b>{v}</b><em /></span>
      ))}
    </div>
  );
}
