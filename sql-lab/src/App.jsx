import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { createClient } from './engine/client.js';
import { SCHEMA_INFO, SCHEMA_IDS } from './data/index.js';
import { LESSONS, TOTAL_TASKS } from './lessons/curriculum.js';
import { track } from './track.js';
import Learn from './pages/Learn.jsx';
import Play from './pages/Play.jsx';
import Schemas from './pages/Schemas.jsx';
import Reference from './pages/Reference.jsx';
import Safety from './pages/Safety.jsx';

const VIEWS = [['learn', 'book', Learn], ['play', 'terminal', Play], ['schemas', 'database', Schemas], ['reference', 'file', Reference], ['safety', 'shield', Safety]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
const KEY = 'belyakov-sql-trainer-v1';
const HKEY = 'belyakov-sql-trainer-history';
const LESSON_IDS = new Set(LESSONS.map((l) => l.id));

function readRoute() {
  const q = new URLSearchParams(location.search);
  const view = PAGES[q.get('view')] ? q.get('view') : 'learn';
  const lesson = LESSON_IDS.has(q.get('lesson')) ? q.get('lesson') : null;
  const schema = SCHEMA_IDS.includes(q.get('schema')) ? q.get('schema') : null;
  return { view, lesson, schema };
}
const urlOf = ({ view, lesson, schema }) => {
  const q = new URLSearchParams();
  if (view !== 'learn' || !lesson) q.set('view', view);
  if (view === 'learn' && lesson) q.set('lesson', lesson);
  if ((view === 'play' || view === 'schemas') && schema) q.set('schema', schema);
  const s = q.toString();
  return location.pathname + (s ? '?' + s : '');
};
const loadJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const saveJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* приватний режим */ } };

export default function App({ initialLang, base: assetBase, workerUrl, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const L = LANGS.find((l) => l.id === lang);
  const fmt = useMemo(() => { const nf = new Intl.NumberFormat(L.locale, { maximumFractionDigits: 6, useGrouping: false }); return (v) => nf.format(v); }, [lang]);
  const [route, setRoute] = useState(readRoute);
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(0);
  const [eng, setEng] = useState({ ready: false, failed: false, version: '' });
  const [metas, setMetas] = useState({});
  const [prog, setProg] = useState(() => loadJson(KEY, { solved: {}, lesson: null }));
  const [history, setHistory] = useState(() => loadJson(HKEY, []));
  const client = useRef(null);

  const notify = (text, icon = 'check') => {
    setToast({ text, icon });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  };

  // рушій SQLite у Web Worker
  useEffect(() => {
    try {
      client.current = createClient(workerUrl, () => { setMetas({}); notify(T.err.killed(), 'warning'); });
      client.current.hello().then((r) => {
        if (r && r.version) setEng({ ready: true, failed: false, version: r.version });
        else setEng({ ready: false, failed: true, version: '' });
      });
    } catch { setEng({ ready: false, failed: true, version: '' }); }
  }, []);

  const loadMeta = async (schema, force) => {
    if (!client.current || (!force && metas[schema])) return metas[schema];
    const m = await client.current.meta(schema, lang);
    if (Array.isArray(m)) setMetas((x) => ({ ...x, [schema]: m }));
    return m;
  };
  const db = {
    ready: eng.ready,
    exec: (a) => client.current.exec(a),
    check: (a) => client.current.check(a),
    reset: async (schema) => { await client.current.reset(schema, lang); await loadMeta(schema, true); notify(T.resetDone, 'reset'); },
  };

  useEffect(() => {
    const on = () => setRoute(readRoute());
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const navigate = (next) => {
    const r = { ...route, ...next };
    if (next.view && next.view !== 'learn' && !('lesson' in next)) r.lesson = route.lesson;
    const url = urlOf(r);
    if (location.pathname + location.search !== url) history_push(url);
    setRoute(r); setMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const history_push = (url) => window.history.pushState(null, '', url);

  useEffect(() => {
    const lesson = route.view === 'learn' && route.lesson && LESSONS.find((l) => l.id === route.lesson);
    const head = lesson ? lesson.title[lang === 'uk' ? 0 : 1] : T.nav[route.view];
    document.title = `${head} · ${T.demoName} | Belyakov Consult`;
    track('view', { view: route.view, lesson: route.lesson || undefined });
  }, [route.view, route.lesson]);

  const solve = (taskId) => {
    setProg((p) => {
      if (p.solved[taskId]) return p;
      const n = { ...p, solved: { ...p.solved, [taskId]: 1 } };
      saveJson(KEY, n); return n;
    });
  };
  const setLesson = (id) => setProg((p) => { const n = { ...p, lesson: id }; saveJson(KEY, n); return n; });
  const resetProgress = () => { const n = { solved: {}, lesson: null }; setProg(n); saveJson(KEY, n); notify(T.progressReset, 'reset'); };
  const onRun = ({ schema, sql, ok, mode }) => setHistory((h) => {
    const n = [{ schema, sql: sql.slice(0, 4000), ok, mode, at: Date.now() }, ...h.filter((x) => x.sql !== sql)].slice(0, 30);
    saveJson(HKEY, n); return n;
  });

  const switchLang = (id) => {
    if (id === lang) return;
    const path = L.prefix && location.pathname.startsWith(L.prefix + '/') ? location.pathname.slice(L.prefix.length) : location.pathname;
    location.href = LANGS.find((l) => l.id === id).prefix + path + location.search;
  };
  const openLead = (where) => { setLead({ where }); track('lead_open', { where }); };
  const home = onSite ? (L.prefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const labUrl = (onSite ? '' : 'https://www.belyakovconsult.com') + (L.prefix || '') + '/cases/#demos';
  const solvedCount = Object.keys(prog.solved).length;
  const schemaTitle = (id) => SCHEMA_INFO[id].title[lang === 'uk' ? 0 : 1];

  const ctx = { T, lang, fmt, db, metas, loadMeta, route, navigate, prog, solve, setLesson, resetProgress, history, onRun, notify, openLead, track, schemaTitle, labUrl };
  const Page = PAGES[route.view];

  return (
    <div className="app motion sm-app sq-app">
      <div className="bg" aria-hidden="true">
        <div className="bg-wave" />
        <div className="bg-grid" />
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
            <a key={id} href={urlOf({ view: id, lesson: id === 'learn' ? null : route.lesson, schema: route.schema })} className={'nav-item' + (route.view === id ? ' active' : '')}
              aria-current={route.view === id ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); navigate(id === 'learn' ? { view: 'learn', lesson: null } : { view: id }); }}>
              <Icon name={icon} size={18} /><span>{T.nav[id]}</span>
            </a>
          ))}
        </nav>
        <div className="kp-side-progress" aria-label={`${T.progressShort} ${solvedCount} ${T.of} ${TOTAL_TASKS}`}>
          <div><span>{T.progressShort}</span><b>{solvedCount}<small> / {TOTAL_TASKS}</small></b></div>
          <i><em style={{ width: (100 * solvedCount) / TOTAL_TASKS + '%' }} /></i>
        </div>
        <p className="sq-engine">{eng.ready ? <><Icon name="database" size={13} />{T.engine(eng.version)}</> : eng.failed ? T.loadFail : T.loading}</p>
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
            <Button kind="primary" icon="mail" className="cta-top" onClick={() => openLead('topbar')}>{T.cta}</Button>
          </div>
        </header>

        <section className={'hero sq-hero' + (route.view === 'learn' && route.lesson ? ' compact' : '')}>
          <div className="hero-text">
            <div className="kicker"><span className="ruby-dot" />{T.kicker}<span className="demo-badge">{T.demo}</span></div>
            <h1>{T.titles[route.view]}</h1>
            <p>{T.leads[route.view]}</p>
          </div>
          <HeroArt />
        </section>

        {eng.failed && <div className="sq-error page-note" role="alert"><Icon name="warning" size={16} /><p>{T.loadFail}</p></div>}

        <div className="page" key={route.view}>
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
            <Button icon="shield" onClick={() => navigate({ view: 'safety' })}>{T.nav.safety}</Button>
            <Button kind="primary" onClick={() => openLead('footer')}>{T.ctaLong}</Button>
          </div>
        </footer>
      </main>

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="sql-trainer" onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}

// Hero: три таблиці зі зв’язками, одна лінія рубінова (запит, що їх з’єднує)
function HeroArt() {
  const box = (x, y, w, rows, hl) => (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={22 + rows * 14} rx="8" className={'sq-art-box' + (hl ? ' hl' : '')} />
      <rect width={w} height="20" rx="8" className="sq-art-head" />
      {Array.from({ length: rows }, (_, i) => <rect key={i} x="10" y={28 + i * 14} width={w - 20 - (i % 2) * 18} height="5" rx="2.5" className="sq-art-line" />)}
    </g>
  );
  return (
    <div className="hero-art sq-art" aria-hidden="true">
      <svg viewBox="0 0 300 190">
        <path d="M108 52 C140 52 140 100 172 100" className="sq-art-link" />
        <path d="M108 140 C140 140 140 112 172 112" className="sq-art-link hl" />
        {box(18, 22, 90, 3)}
        {box(18, 112, 90, 3)}
        {box(172, 70, 110, 5, true)}
      </svg>
    </div>
  );
}
