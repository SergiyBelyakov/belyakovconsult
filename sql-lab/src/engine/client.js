// Клієнт воркера в головному потоці: черга запитів і сторож. Якщо воркер не відповідає довше за WATCHDOG_MS
// (наприклад, величезне сортування між перевірками прогресу), його знищують і створюють новий: бази повертаються до початкових даних.
import { LIMITS } from './guard.js';

const WATCHDOG_MS = LIMITS.timeMs + 4000;

export function createClient(workerUrl, onRestart) {
  let worker = null, seq = 0;
  const pending = new Map();

  function spawn() {
    worker = new Worker(workerUrl);
    worker.onmessage = (e) => {
      const { id, ok, out, error } = e.data;
      const p = pending.get(id);
      if (!p) return;
      clearTimeout(p.timer); pending.delete(id);
      ok ? p.resolve(out) : p.resolve({ ok: false, error, results: [] });
    };
    worker.onerror = (e) => {
      for (const [id, p] of pending) { clearTimeout(p.timer); p.resolve({ ok: false, error: { code: 'internal', detail: e.message || 'worker error' }, results: [] }); pending.delete(id); }
    };
  }
  spawn();

  function call(type, args = {}, { watchdog = true } = {}) {
    return new Promise((resolve) => {
      const id = ++seq;
      const timer = watchdog ? setTimeout(() => {
        // сторож: воркер завис, зупиняємо його й починаємо заново
        pending.delete(id);
        worker.terminate();
        for (const [, p] of pending) { clearTimeout(p.timer); p.resolve({ ok: false, error: { code: 'killed' }, results: [] }); }
        pending.clear();
        spawn();
        onRestart && onRestart();
        resolve({ ok: false, error: { code: 'killed', n: Math.round(WATCHDOG_MS / 1000) }, results: [] });
      }, type === 'hello' || type === 'meta' || type === 'reset' ? 30000 : WATCHDOG_MS) : null;
      pending.set(id, { resolve, timer });
      worker.postMessage({ id, type, args });
    });
  }

  return {
    hello: () => call('hello'),
    meta: (schema, lang) => call('meta', { schema, lang }),
    exec: (args) => call('exec', args),
    check: (args) => call('check', args),
    reset: (schema, lang) => call('reset', { schema, lang }),
  };
}
