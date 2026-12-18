# SQLite WASM (vendored)

Official build from https://github.com/sqlite/sqlite-wasm (package 3.55.0-build1, commit 9b0bc77, SQLite 3.55.0, 2026-12-07).
Files: `sqlite3.mjs` and `sqlite3.wasm` from `src/bin/`, unchanged.
SQLite itself is public domain; the wrapper code is Apache 2.0 (LICENSE.md).
Used by the SQL trainer worker (sql-lab/src/engine/worker.js); the build copies `sqlite3.wasm` next to the worker.
