import { createRoot } from 'react-dom/client';
import '../../exec-demo/src/icons.js';
import '../../sales-demo/src/icons.js';
import './icons.js';
import App from './App.jsx';
import './styles.css';

// Ресурси лежать поруч зі скриптом (assets/): воркер SQLite і sqlite3.wasm, тож сторінки обома мовами беруть ті самі файли.
const script = document.currentScript || document.querySelector('script[data-sql-trainer]');
const BASE = new URL('./', script ? script.src : location.href).href;
// eslint-disable-next-line no-undef
const WORKER = new URL('sql-worker.js?v=' + (typeof __WORKERS_V__ !== 'undefined' ? __WORKERS_V__ : '0'), BASE).href;
const root = document.getElementById('root');
const lang = ['uk', 'en'].includes(document.documentElement.lang) ? document.documentElement.lang : 'uk';

createRoot(root).render(<App initialLang={lang} base={BASE} workerUrl={WORKER} onSite={root.dataset.site === '1'} />);
