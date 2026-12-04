/* ── scripts/jsx-cache.js — window.TrackJsx ───────────────────────────────
   Runs a page's inline JSX without compiling it on every load.

   Each React page used to load @babel/standalone in <head> and let it compile
   the page's <script type="text/babel"> at DOMContentLoaded — every single
   load. Measured on 2026-11-27 that was ~7.5 s of the Schedule page's ~15.6 s
   mount (docs/VERIFICATION-LOG.md). Now the page's script is
   <script type="text/x-track-jsx">, which nothing compiles by itself, and this
   loader — in <head>, where the Babel tag was — does it:

   1. At load, it starts reading the page's compiled copy from IndexedDB.
   2. At DOMContentLoaded (the moment Babel ran, and from the same listener
      position, so the order against every other script is unchanged) it hashes
      the page's source. A stored copy made from exactly that source, by this
      Babel version and these options, runs straight away. Babel is never
      fetched.
   3. Otherwise Babel is fetched now, compiles the source with the very options
      @babel/standalone 7.25.6 uses for an inline text/babel script (read from
      its source: presets react + env; the three plugins below), the result
      runs, and it is stored for next time — one record per page, overwritten,
      so the cache never grows past the four pages.

   It touches NO localStorage: track_db lives there and shares its ~5 MB quota.
   Any IndexedDB failure — none at all, private mode, a quota refusal, an open
   that never answers — falls back to compiling, which is what every load did
   before. The compiled code is identical either way; only source maps are
   left out, and `//# sourceURL=<page>.jsx` names the script in DevTools.
   ──────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var BABEL_VERSION = '7.25.6';
  var BABEL_URL = 'https://unpkg.com/@babel/standalone@' + BABEL_VERSION + '/babel.min.js';
  var PRESETS = ['react', 'env'];
  var PLUGINS = ['transform-class-properties', 'transform-object-rest-spread', 'transform-flow-strip-types'];
  // Changing PRESETS, PLUGINS or how the code is wrapped must change this, so
  // no copy made the old way is ever run.
  var RECIPE = 'babel-' + BABEL_VERSION + '|' + PRESETS.join('+') + '|' + PLUGINS.join('+') + '|1';
  var DB_NAME = 'track_jsx_cache';
  var STORE = 'pages';
  var OPEN_TIMEOUT_MS = 1500;
  var SCRIPT_TYPE = 'text/x-track-jsx';

  var me = document.currentScript;
  var name = (me && me.getAttribute('data-jsx')) || location.pathname.split('/').pop().replace(/\.html?$/, '') || 'index';

  // What happened, for a person in DevTools and for the browser suite.
  var status = { page: name, source: 'pending', ms: 0, stored: false, error: '' };
  window.TrackJsx = { status: status, recipe: RECIPE, hash: hash };

  // cyrb53: a 53-bit string hash, plus the length beside it. Enough to tell an
  // edited page from its stored copy; this is not a security boundary (only
  // this origin can write the store).
  function hash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + ':' + str.length;
  }

  // ── the store ───────────────────────────────────────────────────────────
  // Resolves to the database or null, never rejects, and gives up after
  // OPEN_TIMEOUT_MS: an open that never answers must not leave a white screen.
  function openDb() {
    return new Promise(function (resolve) {
      var settled = false;
      function done(db) { if (!settled) { settled = true; clearTimeout(timer); resolve(db); } else if (db) { try { db.close(); } catch (e) { /* ignore */ } } }
      var timer = setTimeout(function () { done(null); }, OPEN_TIMEOUT_MS);
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
        };
        req.onsuccess = function () { done(req.result); };
        req.onerror = function () { done(null); };
      } catch (e) { done(null); }
    });
  }

  var dbReady = openDb();
  var stored;            // undefined until the read settles, then a record or null
  var storedReady = dbReady.then(function (db) {
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        var req = db.transaction(STORE, 'readonly').objectStore(STORE).get(name);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }).then(function (rec) { stored = rec; return rec; });

  function save(rec) {
    return dbReady.then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(rec, name);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = tx.onabort = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).then(function (ok) { status.stored = ok; return ok; });
  }

  // ── compile and run ─────────────────────────────────────────────────────
  function loadBabel() {
    if (window.Babel && typeof window.Babel.transform === 'function') return Promise.resolve(window.Babel);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BABEL_URL;
      s.onload = function () { window.Babel ? resolve(window.Babel) : reject(new Error('Babel did not load')); };
      s.onerror = function () { reject(new Error('could not load ' + BABEL_URL)); };
      document.head.appendChild(s);
    });
  }

  function compile(src) {
    return loadBabel().then(function (Babel) {
      return Babel.transform(src, {
        filename: 'Inline Babel script',
        presets: PRESETS,
        plugins: PLUGINS,
        sourceMaps: false
      }).code;
    });
  }

  // Exactly what @babel/standalone does with its output: a classic script
  // appended to <head>, so top-level declarations land in the global scope and
  // an error is an ordinary uncaught page error.
  function execute(code) {
    var s = document.createElement('script');
    s.text = code + '\n//# sourceURL=' + name + '.jsx';
    document.head.appendChild(s);
  }

  function rethrow(err) { setTimeout(function () { throw err; }, 0); }

  function run() {
    var el = document.querySelector('script[type="' + SCRIPT_TYPE + '"]');
    if (!el) { status.source = 'none'; return; }
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var src = el.textContent;
    var key = hash(src);
    function finish(how) {
      status.source = how;
      status.ms = Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - t0);
    }
    function decide(rec) {
      if (rec && rec.hash === key && rec.recipe === RECIPE && typeof rec.code === 'string') {
        finish('cache');
        execute(rec.code);
        return;
      }
      compile(src).then(function (code) {
        finish('compiled');
        execute(code);
        save({ hash: key, recipe: RECIPE, code: code, savedAt: Date.now() });
      }, function (err) {
        status.source = 'failed';
        status.error = String(err && err.message || err);
        rethrow(err);
      });
    }
    // The read is almost always done by now — the CDN scripts above it take far
    // longer — and then the page runs right here, in Babel's old slot.
    if (stored !== undefined) decide(stored);
    else storedReady.then(decide);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, false);
  else run();
})();
