import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { LANGS, STRINGS } from './i18n.js';
import { makeFmt } from './format.js';
import { BLOCKS, INDICATORS, PRESETS, BY_BLOCK, II } from './model/catalog.js';
import { HOSPITALS, HI } from './model/data.js';
import { compute, robustness, DEF } from './model/index.js';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Button, Segmented, Toast } from '../../dashboard/src/ui.jsx';
import { LeadModal } from '../../dashboard/src/lead.jsx';
import { track } from './track.js';
import { HeroArt } from './charts.jsx';
import { weightPct } from './common.jsx';
import Ranking from './pages/Ranking.jsx';
import Blocks from './pages/Blocks.jsx';
import Weights from './pages/Weights.jsx';
import Network from './pages/Network.jsx';
import Profile from './pages/Profile.jsx';
import Method from './pages/Method.jsx';

const VIEWS = [['rank', 'podium', Ranking], ['blocks', 'matrix', Blocks], ['weights', 'ring', Weights], ['map', 'map', Network], ['profile', 'hospital', Profile], ['method', 'book', Method]];
const PAGES = Object.fromEntries(VIEWS.map(([id, , P]) => [id, P]));
const round1 = v => Math.round(v * 10) / 10;

function parseHash() {
  const [view, ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('&');
  const q = Object.fromEntries(rest.map(p => { const i = p.indexOf('='); return i > 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; }));
  const P = {};
  const w = (q.w || '').split(',').map(Number);
  if (w.length === BLOCKS.length && w.every(v => Number.isFinite(v) && v >= 0) && w.some(v => v > 0)) P.bw = weightPct(w).map(round1);
  if (q.iw) { const iw = DEF.iw.slice(); q.iw.split(',').forEach(p => { const [id, v] = p.split(':'); if (II[id] != null && Number.isFinite(+v)) iw[II[id]] = Math.max(0, Math.min(3, +v)); }); P.iw = iw; }
  if (['minmax', 'z', 'rank'].includes(q.n)) P.norm = q.n;
  if (['arith', 'geo'].includes(q.a)) P.agg = q.a;
  if (['all', 'peer'].includes(q.p)) P.peer = q.p;
  const b = BLOCKS.findIndex(x => x.id === q.b);
  return { view: PAGES[view] ? view : null, P, h: HI[q.h] ?? null, blk: b >= 0 ? b : null, ind: II[q.i] ?? null };
}

// Нова вага блоку k, решта блоків пропорційно забирають або віддають різницю (сума завжди 100)
function setOne(bw, k, target) {
  const pct = weightPct(bw), t = Math.max(0, Math.min(100, target));
  const rest = pct.reduce((a, v, i) => (i === k ? a : a + v), 0);
  return pct.map((v, i) => (i === k ? t : rest > 1e-9 ? (v * (100 - t)) / rest : (100 - t) / (pct.length - 1))).map(round1);
}

export default function App({ initialLang, base: assetBase, onSite }) {
  const lang = initialLang, T = STRINGS[lang];
  const fmt = useMemo(() => makeFmt(T), [lang]);
  const init = useMemo(parseHash, []);
  const [view, setView] = useState(init.view || 'rank');
  const [P, setPState] = useState(() => ({ ...DEF, bw: DEF.bw.slice(), iw: DEF.iw.slice(), ...init.P }));
  const [sortBy, setSortBy] = useState('idx');
  const [typeF, setTypeF] = useState('all');
  const [showRange, setShowRange] = useState(true);
  const [sel, setSel] = useState(init.h);
  const [cmp, setCmp] = useState(null);
  const [blk, setBlk] = useState(init.blk);
  const [ind, setInd] = useState(init.ind ?? (init.blk != null ? BY_BLOCK[init.blk][0] : null));
  const [colorBy, setColorBy] = useState('idx');
  const [district, setDistrict] = useState(null);
  const [focusBlock, setFocusBlock] = useState(null);
  const [activeBlock, setActiveBlock] = useState(null);
  const [params, setParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [lead, setLead] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const base = useMemo(() => compute(DEF), []);
  const R = useMemo(() => compute(P), [P]);
  const Pd = useDeferredValue(P);
  const rob = useMemo(() => robustness(Pd), [Pd]);

  const presetId = useMemo(() => {
    const pct = weightPct(P.bw);
    if (P.iw.some(v => v !== 1)) return null;
    const p = PRESETS.find(x => x.w.every((w, k) => Math.abs(w - pct[k]) < 0.6));
    return p ? p.id : null;
  }, [P.bw, P.iw]);

  const setP = patch => setPState(p => ({ ...p, ...patch }));
  const setBw = (next, op) => {
    if (next) setP({ bw: next.map(round1) });
    else if (op && op.d != null) setPState(p => ({ ...p, bw: setOne(p.bw, op.k, weightPct(p.bw)[op.k] + op.d) }));
    else if (op && op.set != null) setPState(p => ({ ...p, bw: setOne(p.bw, op.k, op.set) }));
  };
  const commitBw = () => track('weights', { w: weightPct(P.bw).map(Math.round).join('-') });
  const setIw = (i, v) => setPState(p => { const iw = p.iw.slice(); iw[i] = v; return { ...p, iw }; });
  const commitW = () => track('ind_weight');
  const applyPreset = id => { const p = PRESETS.find(x => x.id === id); setP({ bw: p.w.slice(), iw: DEF.iw.slice() }); track('preset', { p: id }); notify(p[lang], 'check'); };
  const setPeer = v => setP({ peer: v });

  useEffect(() => {
    const parts = [view];
    const pct = weightPct(P.bw);
    if (!presetId || presetId !== 'expert') parts.push('w=' + pct.map(v => +v.toFixed(1)).join(','));
    const iw = P.iw.map((v, i) => (v !== 1 ? `${INDICATORS[i].id}:${v}` : null)).filter(Boolean);
    if (iw.length) parts.push('iw=' + iw.join(','));
    if (P.norm !== 'minmax') parts.push('n=' + P.norm);
    if (P.agg !== 'arith') parts.push('a=' + P.agg);
    if (P.peer !== 'all') parts.push('p=' + P.peer);
    if (sel != null && (view === 'profile' || view === 'map')) parts.push('h=' + HOSPITALS[sel].id);
    if (view === 'blocks' && blk != null) { parts.push('b=' + BLOCKS[blk].id); if (ind != null) parts.push('i=' + INDICATORS[ind].id); }
    const h = '#' + parts.join('&');
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  }, [view, P, sel, blk, ind, presetId]);
  useEffect(() => {
    const on = () => { const h = parseHash(); if (h.view) setView(h.view); if (h.h != null) setSel(h.h); if (h.blk != null) { setBlk(h.blk); setInd(h.ind ?? BY_BLOCK[h.blk][0]); } };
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
  const openProfile = h => { setSel(h); go('profile'); track('profile', { h: HOSPITALS[h].id }); };
  const switchLang = id => {
    if (id === lang) return;
    const cur = LANGS.find(l => l.id === lang).prefix;
    const path = cur && location.pathname.startsWith(cur + '/') ? location.pathname.slice(cur.length) : location.pathname;
    location.href = LANGS.find(l => l.id === id).prefix + path + location.search + location.hash;
  };
  const copyLink = () => { try { navigator.clipboard.writeText(location.href); notify(T.copied, 'link'); track('link'); } catch { /* немає доступу до буфера */ } };
  const openLead = where => { setLead({ where }); track('lead_open', { where }); };
  const langPrefix = LANGS.find(l => l.id === lang).prefix;
  const ctx = { T, lang, fmt, R, base, rob, P, setP, setBw, commitBw, setIw, commitW, applyPreset, presetId, setPeer, sortBy, setSortBy, typeF, setTypeF, showRange, setShowRange,
    sel, setSel, cmp, setCmp, blk, setBlk, ind, setInd, colorBy, setColorBy, district, setDistrict, focusBlock, setFocusBlock, activeBlock, setActiveBlock,
    go, params, notify, openLead, openProfile, track, assetBase };
  const Page = PAGES[view];
  const home = onSite ? (langPrefix || '') + '/' : 'https://www.belyakovconsult.com/';
  const leadMsg = sel != null ? (lang === 'uk' ? `Демо: інтегральний показник лікарень. Переглядав(ла): ${HOSPITALS[sel].uk}, налаштування ${presetId ? PRESETS.find(p => p.id === presetId).uk : 'власні ваги'}.` : `Demo: hospital composite index. Looked at: ${HOSPITALS[sel].en}, settings ${presetId ? PRESETS.find(p => p.id === presetId).en : 'custom weights'}.`) + '\n\n' : undefined;

  return (
    <div className="app motion sm-app hx-app">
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
        <div className="hx-side-w">
          <span className="sm-chips-label">{T.weights}</span>
          <div className="bar">{weightPct(P.bw).map((w, k) => <i key={k} style={{ width: w + '%', background: BLOCKS[k].color }} title={`${BLOCKS[k][lang + 'S']} ${Math.round(w)}%`} />)}</div>
          <small>{presetId ? PRESETS.find(p => p.id === presetId)[lang] : T.custom}{P.peer === 'peer' ? ' · ' + T.peerPeer.toLowerCase() : ''}</small>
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
          <p>{T.dataNote}</p>
          <div className="foot-actions">
            <Button icon="book" onClick={() => go('method')}>{T.nav.method}</Button>
            <Button kind="primary" onClick={() => openLead('footer')}>{T.ctaLong}</Button>
          </div>
        </footer>
      </main>

      {lead && <LeadModal T={T} lang={lang} where={lead.where} source="hospital-index" message={leadMsg} onClose={() => setLead(null)} onSent={() => track('lead_sent', { where: lead.where })} />}
      <Toast toast={toast} />
    </div>
  );
}
