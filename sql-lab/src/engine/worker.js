// Web Worker тренажера: завантажує SQLite WASM і виконує запити поза головним потоком,
// тож довгий запит не підвішує сторінку, а головний потік може зупинити воркер повністю.
import sqlite3InitModule from '../../vendor/sqlite-wasm/sqlite3.mjs';
import { createEngine } from './core.js';

let engine = null;
const ready = sqlite3InitModule().then((sqlite3) => { engine = createEngine(sqlite3); return engine; });

self.onmessage = async (e) => {
  const { id, type, args } = e.data || {};
  try {
    await ready;
    let out;
    if (type === 'hello') out = { version: engine.version };
    else if (type === 'meta') out = engine.meta(args.schema, args.lang);
    else if (type === 'exec') out = engine.exec(args);
    else if (type === 'check') out = engine.check(args);
    else if (type === 'reset') out = engine.reset(args);
    else throw new Error('unknown message ' + type);
    self.postMessage({ id, ok: true, out });
  } catch (err) {
    self.postMessage({ id, ok: false, error: { code: 'internal', detail: String(err && err.message || err) } });
  }
};
