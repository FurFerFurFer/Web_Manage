/* ── scripts/safety-copies.js — window.TrackCopies ────────────────────────
   Daily safety copies of the whole database, kept on this device (the user's
   request, 2026-11-30: "4 without a burden on my app"). There is no undo in
   Track, and a confirmation prompt is the only thing between a stray click —
   or a bad sync, or a bug in a new feature — and lost work. This keeps the
   last fourteen different versions of `track_db` so any of them can be put
   back from Home.

   What "no burden" means here, rule by rule:

   - ONE copy a day: the data as it was when Track was first opened that day,
     taken a few seconds after that page finished loading, when the browser
     is idle. It never runs during a page's mount. Every later page load that
     day reads one tiny record ("checked today") and stops.
   - NOT in localStorage. `track_db` lives there and shares its ~5 MB quota;
     the copies go to IndexedDB (`track_safety_copies`), gzipped when the
     browser can (CompressionStream), so they cost the app's own storage
     nothing.
   - NOTHING when nothing changed: a day whose data is byte-identical to the
     newest copy stores no new copy.
   - At most fourteen daily copies plus the three newest "before restore"
     copies; anything older is deleted as each new one lands. The list on
     Home reads only the small `meta` store, never the copies themselves.

   Safety rules, the same ones the rest of Track lives under:

   - It READS track_db only through TrackStorage (rawDB for the exact bytes,
     dbStatus for the verdict) and copies nothing the load boundary calls
     unreadable: a damaged database is already kept byte-identical in place,
     and copying it would push a good copy out of the fourteen.
   - It WRITES track_db in exactly one place, `restore`, through
     TrackStorage.saveDB — so a restore is refused while the stored data is
     unreadable (AGENTS: never write while dbBlocked), is refused by the
     quota like any save, and is uploaded by sync like any save.
   - `restore` asks first (window.confirm, in the handler: every path through
     it is destructive), AFTER its no-op guards, and before anything is
     written it saves what is there now as a "before restore" copy. If that
     copy cannot be saved, nothing is restored.
   - It cannot break a page. Every IndexedDB step is total and times out; a
     browser with no IndexedDB simply has no copies.
   - "Today" is the local calendar day, TrackSchema.localToday().
   ──────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var DB_NAME = 'track_safety_copies';
  var META = 'meta';      // {id, kind, day, savedAt, bytes, gz, summary} — and the one 'check' record
  var DATA = 'data';      // {id, data}: the copy itself, gzipped or plain
  var CHECK_ID = 'check'; // {id, kind: 'check', day}: the day the daily copy was settled
  var KEEP_DAILY = 14;
  var KEEP_BEFORE = 3;
  var AFTER_LOAD_MS = 4000;
  var OPEN_TIMEOUT_MS = 3000;

  var status = { last: 'not yet', at: 0 };

  // ── IndexedDB, total ──────────────────────────────────────────────────────
  var dbPromise = null;
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      var settled = false;
      function done(db) { if (!settled) { settled = true; clearTimeout(timer); resolve(db); } }
      var timer = setTimeout(function () { done(null); }, OPEN_TIMEOUT_MS);
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'id' });
          if (!db.objectStoreNames.contains(DATA)) db.createObjectStore(DATA, { keyPath: 'id' });
        };
        req.onsuccess = function () {
          var db = req.result;
          // Another tab upgrading or deleting this database waits on every open
          // connection: give ours up, and open afresh on the next call.
          db.onversionchange = function () { db.close(); dbPromise = null; };
          done(db);
        };
        req.onerror = function () { done(null); };
      } catch (e) { done(null); }
    });
    return dbPromise;
  }

  // One transaction over `stores`. fn(get) receives a store getter and may
  // return an IDBRequest whose result is resolved; a failed or aborted
  // transaction resolves null. Never rejects.
  function tx(stores, mode, fn) {
    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var t = db.transaction(stores, mode);
          var req = fn(function (name) { return t.objectStore(name); });
          t.oncomplete = function () { resolve(req && 'result' in req ? req.result : true); };
          t.onerror = t.onabort = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }

  function metaAll() {
    return tx([META], 'readonly', function (s) { return s(META).getAll(); })
      .then(function (r) { return Array.isArray(r) ? r : []; });
  }
  function copies(list) { return list.filter(function (r) { return r && (r.kind === 'daily' || r.kind === 'before-restore'); }); }

  function putCopy(meta, data) {
    return tx([META, DATA], 'readwrite', function (s) {
      s(META).put(meta);
      s(DATA).put({ id: meta.id, data: data });
    }).then(function (r) { return r === true; });
  }
  function putCheck(day) {
    return tx([META], 'readwrite', function (s) { s(META).put({ id: CHECK_ID, kind: 'check', day: day }); });
  }
  function getData(id) {
    return tx([DATA], 'readonly', function (s) { return s(DATA).get(id); });
  }
  function getMeta(id) {
    return tx([META], 'readonly', function (s) { return s(META).get(id); });
  }
  function deleteIds(ids) {
    if (!ids.length) return Promise.resolve(true);
    return tx([META, DATA], 'readwrite', function (s) {
      ids.forEach(function (id) { s(META).delete(id); s(DATA).delete(id); });
    });
  }

  // ── gzip, when the browser has it ────────────────────────────────────────
  function canGzip() { return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function'; }

  function pack(str) {
    if (!canGzip()) return Promise.resolve({ gz: false, data: str });
    try {
      var stream = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
      return new Response(stream).arrayBuffer().then(function (buf) { return { gz: true, data: buf }; },
        function () { return { gz: false, data: str }; });
    } catch (e) { return Promise.resolve({ gz: false, data: str }); }
  }

  function unpack(meta, rec) {
    if (!meta || !rec) return Promise.reject(new Error('no such copy'));
    if (!meta.gz) return Promise.resolve(String(rec.data));
    var stream = new Blob([rec.data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }

  // A copy's text, or a rejection.
  function readCopy(id) {
    return Promise.all([getMeta(id), getData(id)]).then(function (r) {
      return unpack(r[0], r[1]).then(function (raw) { return { meta: r[0], raw: raw }; });
    });
  }

  // ── what a copy says about itself, for the list on Home ──────────────────
  function summarize(db) {
    var slots = db && Array.isArray(db.slots) ? db.slots : [];
    var count = function (key) {
      return slots.reduce(function (n, s) { return n + (s && Array.isArray(s[key]) ? s[key].length : 0); }, 0);
    };
    return {
      workspaces: slots.length,
      names: slots.slice(0, 4).map(function (s) { return s && typeof s.name === 'string' && s.name ? s.name : 'Untitled'; }),
      mindMaps: count('mms'), kolbs: count('kolbs'), pages: count('docPages')
    };
  }

  function newestFirst(a, b) { return (b.savedAt || 0) - (a.savedAt || 0); }
  function byDayDesc(a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : newestFirst(a, b); }

  // Fourteen daily copies by day, three "before restore" copies by time.
  function prune() {
    return metaAll().then(function (list) {
      var daily = list.filter(function (r) { return r.kind === 'daily'; }).sort(byDayDesc);
      var before = list.filter(function (r) { return r.kind === 'before-restore'; }).sort(newestFirst);
      return deleteIds(daily.slice(KEEP_DAILY).concat(before.slice(KEEP_BEFORE)).map(function (r) { return r.id; }));
    });
  }

  function makeCopy(kind, raw, db, day) {
    return pack(raw).then(function (p) {
      var now = Date.now();
      return {
        meta: {
          id: kind === 'daily' ? 'daily:' + day : 'before:' + now,
          kind: kind, day: day, savedAt: now, bytes: raw.length, gz: p.gz, summary: summarize(db)
        },
        data: p.data
      };
    });
  }

  function readNow() {
    var S = window.TrackStorage;
    if (!S || typeof S.rawDB !== 'function' || typeof S.dbStatus !== 'function') return { why: 'no storage guard' };
    if (S.dbStatus().state === 'blocked') return { why: 'the saved data cannot be read' };
    var raw = S.rawDB();
    if (!raw) return { why: 'nothing saved yet' };
    var db;
    try { db = JSON.parse(raw); } catch (e) { return { why: 'the saved data cannot be read' }; }
    if (!db || typeof db !== 'object' || !Array.isArray(db.slots)) return { why: 'no workspaces yet' };
    return { raw: raw, db: db };
  }

  function today() {
    var T = window.TrackSchema;
    return T && typeof T.localToday === 'function' ? T.localToday() : null;
  }

  function note(result) { status.last = result; status.at = Date.now(); return result; }

  // ── the daily copy ───────────────────────────────────────────────────────
  // Resolves to what happened: 'checked' (settled earlier today), 'taken',
  // 'unchanged' (identical to the newest copy), or 'skipped: <why>'.
  // Never rejects.
  function takeDaily() {
    var day = today();
    if (!day) return Promise.resolve(note('skipped: no local day'));
    return openDb().then(function (idb) {
      if (!idb) return note('skipped: no IndexedDB');
      return getMeta(CHECK_ID).then(function (check) {
        if (check && check.day === day) return note('checked');
        // Read the data only now, so a load that stops above costs nothing.
        var now = readNow();
        if (!now.raw) return note('skipped: ' + now.why);
        return metaAll().then(function (list) {
          var daily = list.filter(function (r) { return r.kind === 'daily'; }).sort(byDayDesc);
          if (daily.some(function (r) { return r.day === day; })) return putCheck(day).then(function () { return note('checked'); });
          var newest = daily[0];
          var same = newest && newest.bytes === now.raw.length
            ? readCopy(newest.id).then(function (c) { return c.raw === now.raw; }, function () { return false; })
            : Promise.resolve(false);
          return same.then(function (isSame) {
            if (isSame) return putCheck(day).then(function () { return note('unchanged'); });
            return makeCopy('daily', now.raw, now.db, day).then(function (c) {
              return putCopy(c.meta, c.data);
            }).then(function (ok) {
              if (!ok) return note('skipped: the copy could not be stored');
              return prune().then(function () { return putCheck(day); }).then(function () { return note('taken'); });
            });
          });
        });
      });
    }).catch(function (e) { return note('skipped: ' + (e && e.message || e)); });
  }

  // ── the list Home draws ──────────────────────────────────────────────────
  // Newest first: a day's "before restore" copies above that day's daily copy.
  function list() {
    return metaAll().then(function (recs) {
      return copies(recs).sort(function (a, b) {
        if (a.day !== b.day) return a.day < b.day ? 1 : -1;
        if (a.kind !== b.kind) return a.kind === 'before-restore' ? -1 : 1;
        return newestFirst(a, b);
      }).map(function (r) {
        return { id: r.id, kind: r.kind, day: r.day, savedAt: r.savedAt, bytes: r.bytes, gz: !!r.gz, summary: r.summary || null };
      });
    });
  }

  // ── download: the copy's exact bytes, as a file ──────────────────────────
  function download(id) {
    return readCopy(id).then(function (c) {
      var url = URL.createObjectURL(new Blob([c.raw], { type: 'application/json' }));
      var a = document.createElement('a');
      a.href = url;
      a.download = 'track-safety-copy-' + c.meta.day + (c.meta.kind === 'daily' ? '' : '-before-restore') + '.json';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    }).catch(function () { return false; });
  }

  // ── restore: the one writer of track_db in this file ─────────────────────
  // Resolves to {ok: true} or {ok: false, why, cancelled?}. `name` names the
  // copy in the prompt. The caller reloads on success.
  function restore(id, name) {
    var S = window.TrackStorage, T = window.TrackSchema;
    if (!S || !T) return Promise.resolve({ ok: false, why: 'Track did not load fully.' });
    // No-op guards first, the prompt after them (AGENTS: prompt after a no-op guard).
    if (S.dbBlocked()) {
      return Promise.resolve({ ok: false, why: 'The data saved now cannot be read, and Track never writes over it. ' +
        'Download it from the warning on this page first.' });
    }
    return readCopy(id).then(function (c) {
      var db;
      try { db = JSON.parse(c.raw); } catch (e) { return { ok: false, why: 'That copy cannot be read.' }; }
      if (!db || typeof db !== 'object' || !Array.isArray(db.slots) || T.hasFatalErrors(T.validateDatabase(db))) {
        return { ok: false, why: 'That copy is damaged, so it was not restored.' };
      }
      if (!window.confirm('Restore the safety copy from ' + (name || c.meta.day) + '?\n\n' +
          'Every workspace on this device is replaced by that copy. What is here now is kept first, ' +
          'as a "before restore" copy, so you can undo this.\n\n' +
          'If you are signed in, the restored data is then saved to the cloud like any other change.')) {
        return { ok: false, why: 'cancelled', cancelled: true };
      }
      // What is here now, kept BEFORE anything is written. No copy, no restore.
      var now = readNow();
      var keep = now.raw
        ? makeCopy('before-restore', now.raw, now.db, today() || c.meta.day).then(function (k) { return putCopy(k.meta, k.data); })
        : Promise.resolve(true);
      return keep.then(function (kept) {
        if (!kept) return { ok: false, why: 'What is here now could not be kept first, so nothing was restored.' };
        if (!S.saveDB(db)) return { ok: false, why: 'The browser refused to save it. Nothing was changed.' };
        return prune().then(function () { return { ok: true }; });
      });
    }, function () {
      return { ok: false, why: 'That copy is no longer on this device.' };
    }).catch(function (e) { return { ok: false, why: 'Restoring failed: ' + (e && e.message || e) + '.' }; });
  }

  window.TrackCopies = {
    DB_NAME: DB_NAME, KEEP_DAILY: KEEP_DAILY, KEEP_BEFORE: KEEP_BEFORE,
    status: status, takeDaily: takeDaily, list: list, download: download, restore: restore,
    summarize: summarize
  };

  // A few seconds after the page has loaded, when the browser is idle.
  function later() {
    setTimeout(function () {
      var go = function () { takeDaily(); };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 10000 });
      else go();
    }, AFTER_LOAD_MS);
  }
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
})();
