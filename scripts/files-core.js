/* ── files-core.js ──────────────────────────────────────────────────────────
   The one definition of a FILES record (`window.TrackFiles`): what the
   Storages page's FILES tab stores in the slot field `files`, what each kind
   of record is, how a name is cleaned and renamed, and every writer of the
   list — add, rename, a note's text, a Drive id arriving, delete, move and
   reorder. The user's 2026-11-13 request: a Notability-style library of
   folders, `.md` notes and uploaded files (PNG, JPEG, PDF, anything), laid out
   like SRCH → DIRECTORY.

   The list is a TREE drawn by `TrackMMTree` (mm-tree-core.js), which this
   module reuses rather than re-spelling: a record's parent is `parentIds`,
   holding at most ONE folder id here, and a record with no `parentIds` key is
   at the top level. The ORDER of `files` is the order siblings are drawn in,
   as it is for `mms`; only `withArranged` changes it.

   Four kinds, stored as `kind`:

   - 'canvas' — a paginated notebook with a notebook revision reference.
   - 'folder' — {id, kind, name, createdAt, updatedAt, parentIds?}
   - 'note'   — a `.md` note whose TEXT lives in the record (`text`), so it
                syncs, exports and works offline with the rest of the slot.
                Capped at NOTE_MAX_BYTES; a bigger upload is a 'file'.
   - 'file'   — {…, mime, size, driveId?}. The BYTES are never in track_db:
                they live in Google Drive (driveId, once uploaded) and in
                each device's own IndexedDB copy (file-store.js). This is the
                whole reason the tab cannot slow Track down — the slot only
                ever grows by a few hundred bytes per file.

   A record of a kind this version does not know is kept and drawn as a file
   with no viewer, so a later version's records survive every write here.

   Contract, shared with the other *-core.js modules:

   - Pure. Nothing here reads or writes storage, constructs a Date or mints an
     id: `now` and every new `id` are parameters, which is why its suite runs
     once rather than swept across timezones.
   - Never mutates its input, and SPREADS every record it changes, so a key
     this version has not heard of survives.
   - Total. schema.js checks only that `files` is a list of objects, so every
     nested value is read through a helper that cannot throw.
   - A writer returns the ORIGINAL list when nothing changed — refused, not
     found, or already so — which lets the page skip the write and the sync
     upload it would arm.
   - Clearing deletes the key: a record moved to the top level loses
     `parentIds` rather than storing `[]`.

   Loaded lazily by true-storage.html (the FILES tab), after mm-tree-core.js.
*/
(function (global) {
  'use strict';

  var NOTE_MAX_BYTES = 256 * 1024;
  var NAME_MAX = 120;
  var KINDS = ['folder', 'note', 'file', 'canvas'];

  function isList(v) { return Array.isArray(v); }
  function isMap(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isId(v) {
    return (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v !== '');
  }
  function tree() {
    var T = global.TrackMMTree;
    if (!T) throw new Error('files-core.js needs mm-tree-core.js loaded first');
    return T;
  }

  // The records the tab can draw: objects with an id. Anything else in the
  // list is kept by every writer (they map over the raw list) but never drawn.
  function records(list) {
    return isList(list) ? list.filter(function (r) { return isMap(r) && isId(r.id); }) : [];
  }

  function byIdOf(list) {
    var m = new Map();
    records(list).forEach(function (r) { if (!m.has(r.id)) m.set(r.id, r); });
    return m;
  }

  function kindOf(rec) {
    if (!isMap(rec)) return null;
    return KINDS.indexOf(rec.kind) >= 0 ? rec.kind : 'file';
  }
  function isFolder(rec) { return kindOf(rec) === 'folder'; }

  // ── names ────────────────────────────────────────────────────────────────

  // The extension, lower-cased with its dot, or '' — a leading dot alone
  // (".env") is a name, not an extension.
  function extOf(name) {
    var s = typeof name === 'string' ? name : '';
    var i = s.lastIndexOf('.');
    return i > 0 && i < s.length - 1 ? s.slice(i).toLowerCase() : '';
  }

  function splitName(name) {
    var s = typeof name === 'string' ? name : '';
    var ext = extOf(s);
    return { base: ext ? s.slice(0, s.length - ext.length) : s, ext: ext ? s.slice(s.length - ext.length) : '' };
  }

  // What a typed name is stored as: control characters dropped (by code
  // point, never a written escape), runs of whitespace made one space, ends
  // trimmed, cut to NAME_MAX. '' means nothing usable was typed.
  function cleanName(text) {
    var s = typeof text === 'string' ? text : '';
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      out += (c < 32 || c === 127) ? ' ' : s.charAt(i);
    }
    out = out.replace(/\s+/g, ' ').trim();
    return out.length > NAME_MAX ? out.slice(0, NAME_MAX).trim() : out;
  }

  // The full name a rename stores, or null when it must be refused (blank).
  // A note or file KEEPS its extension: the user edits the part before it,
  // and typing the same extension again does not double it.
  function renamedName(rec, text) {
    var clean = cleanName(text);
    if (!clean) return null;
    if (isFolder(rec)) return clean;
    var ext = splitName(rec && rec.name).ext;
    if (!ext) return clean;
    if (clean.toLowerCase().slice(-ext.length) === ext.toLowerCase()) clean = clean.slice(0, clean.length - ext.length).trim();
    return clean ? clean + ext : null;
  }

  // "New folder", then "New folder 2", 3 … among the siblings it will join,
  // keeping an extension at the end ("Untitled 2.md").
  function uniqueName(list, parentId, wanted) {
    var taken = new Set(childrenOf(list, parentId === undefined ? null : parentId)
      .map(function (r) { return String(r.name || '').toLowerCase(); }));
    if (!taken.has(String(wanted).toLowerCase())) return wanted;
    var parts = splitName(wanted);
    for (var n = 2; n < 10000; n++) {
      var name = parts.base + ' ' + n + parts.ext;
      if (!taken.has(name.toLowerCase())) return name;
    }
    return wanted;
  }

  // ── types: which viewer opens a record ───────────────────────────────────

  var IMAGE_EXT = ['.gif', '.webp', '.bmp', '.avif', '.heic', '.heif', '.svg'];
  var TEXT_EXT = ['.txt', '.csv', '.tsv', '.json', '.log', '.xml', '.yml', '.yaml'];

  // 'png' | 'jpeg' | 'pdf' | 'md' | 'image' | 'text' | 'other'. The name
  // decides first, because an iPad hands some files over with no MIME type.
  function typeOf(name, mime) {
    var ext = extOf(name);
    var m = typeof mime === 'string' ? mime.toLowerCase() : '';
    if (ext === '.png') return 'png';
    if (ext === '.jpg' || ext === '.jpeg') return 'jpeg';
    if (ext === '.pdf') return 'pdf';
    if (ext === '.md' || ext === '.markdown') return 'md';
    if (IMAGE_EXT.indexOf(ext) >= 0) return 'image';
    if (TEXT_EXT.indexOf(ext) >= 0) return 'text';
    if (m === 'image/png') return 'png';
    if (m === 'image/jpeg') return 'jpeg';
    if (m === 'application/pdf') return 'pdf';
    if (m === 'text/markdown' || m === 'text/x-markdown') return 'md';
    if (m.indexOf('image/') === 0) return 'image';
    if (m.indexOf('text/') === 0) return 'text';
    return 'other';
  }

  function typeOfRecord(rec) {
    if (kindOf(rec) === 'canvas' || (rec && rec.trackPDF === true)) return 'canvas';
    if (kindOf(rec) === 'note') return 'md';
    if (kindOf(rec) === 'folder') return 'folder';
    return typeOf(rec && rec.name, rec && rec.mime);
  }

  // An upload is kept as a NOTE (text in the slot, editable) when it is
  // Markdown and small enough; anything else is a file.
  function isNoteUpload(name, mime, size) {
    return typeOf(name, mime) === 'md' && typeof size === 'number' && size >= 0 && size <= NOTE_MAX_BYTES;
  }

  // UTF-8 length without TextEncoder, so this stays total everywhere.
  function textBytes(text) {
    var s = typeof text === 'string' ? text : '';
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }
  function textFits(text) { return textBytes(text) <= NOTE_MAX_BYTES; }

  function formatSize(bytes) {
    var b = typeof bytes === 'number' && isFinite(bytes) && bytes >= 0 ? bytes : 0;
    if (b < 1024) return b + ' B';
    var units = ['KB', 'MB', 'GB', 'TB'];
    var v = b, u = -1;
    do { v /= 1024; u++; } while (v >= 1024 && u < units.length - 1);
    return (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + ' ' + units[u];
  }

  // ── the tree (TrackMMTree's, never re-spelled) ───────────────────────────

  function parentOf(rec) {
    var p = isMap(rec) && isList(rec.parentIds) ? rec.parentIds.filter(isId) : [];
    return p.length ? p[0] : null;
  }

  // The folder a record is drawn in: its stored parent when that is a
  // folder that exists, else the top level (null).
  function folderOf(list, id) {
    var byId = byIdOf(list);
    var rec = byId.get(id);
    var p = parentOf(rec);
    return p !== null && isFolder(byId.get(p)) ? p : null;
  }

  // A folder's contents, or the top level's (null), in stored order.
  function childrenOf(list, id) {
    var recs = records(list);
    return id === null || id === undefined ? tree().roots(recs) : tree().childrenOf(recs, id);
  }

  function pathTo(list, id) { return tree().pathTo(records(list), id); }

  // ── for a Source Dump text block's file link ──
  // Loaded EAGERLY by sir-ks02.html and true-storage.html for this (rule 10 of
  // docs/contracts/files.md); the rest of FILES still loads only with its tab.

  // The record with this id, or null — the first, as the tab draws it.
  function recordOf(list, id) { return byIdOf(list).get(id) || null; }

  // What a text block may link to: every file and note (never a folder), in
  // stored order, each with the names of the folders above it, top first.
  function linkables(list) {
    var byId = byIdOf(list);
    return records(list).filter(function (r) { return !isFolder(r); }).map(function (r) {
      var up = pathTo(list, r.id).slice(0, -1);
      return { rec: r, folders: up.map(function (fid) { var f = byId.get(fid); return f && typeof f.name === 'string' ? f.name : '?'; }) };
    });
  }
  function descendantIds(list, id) { return tree().descendantIds(records(list), id); }

  // ── constructors (the caller passes id and now) ──────────────────────────

  function placed(rec, parentId) {
    if (parentId !== null && parentId !== undefined) rec.parentIds = [parentId];
    return rec;
  }

  function newFolder(o) {
    return placed({ id: o.id, kind: 'folder', name: cleanName(o.name) || 'New folder',
      createdAt: o.now, updatedAt: o.now }, o.parentId);
  }

  function newNote(o) {
    var name = cleanName(o.name) || 'Untitled.md';
    if (typeOf(name, '') !== 'md') name += '.md';
    return placed({ id: o.id, kind: 'note', name: name, text: typeof o.text === 'string' ? o.text : '',
      createdAt: o.now, updatedAt: o.now }, o.parentId);
  }

  // Immutable notebook versions have their own blob identity. A source file's
  // bytes and Drive id always refer to the original, even after annotation.
  function notebookOf(rec) {
    var n = rec && rec.notebook;
    return isMap(n) && typeof n.id === 'string' && /^canvas-[a-z0-9-]+$/i.test(n.id) &&
      Number.isSafeInteger(n.size) && n.size > 0 ? n : null;
  }
  function newCanvas(o) {
    var name = cleanName(o.name) || 'Untitled';
    if (extOf(name) !== '.trackcanvas') name += '.trackcanvas';
    return placed({id:o.id, kind:'canvas', name:name, createdAt:o.now, updatedAt:o.now, notebook:o.notebook}, o.parentId);
  }
  function withNotebook(list,id,previous,revision,now) {
    var r=recordOf(list,id), n=notebookOf(r);
    if (!r || isFolder(r) || (r.notebook !== undefined && !n) ||
        (n ? n.id : null) !== previous || !notebookOf({notebook:revision})) return list;
    return withPatched(list,id,{notebook:revision},typeOfRecord(r)==='canvas'?now:undefined);
  }
  function notebookOwner(list,version) {
    return records(list).find(function (r) { var n=notebookOf(r); return n && n.id===version; });
  }
  function withNotebookUpload(list,id,driveId) {
    var r=notebookOwner(list,id);
    if (!r || r.notebook.driveId || !driveId || typeof driveId!=='string') return list;
    return withPatched(list,r.id,{notebook:Object.assign({},r.notebook,{driveId:driveId})});
  }
  function withInkSnapshot(list,id,expected,next) {
    var r=markable(list,id);
    if (!r || JSON.stringify(r.highlights)!==JSON.stringify(expected)) return list;
    return withPatched(list,id,{highlights:next});
  }
  function newFile(o) {
    var rec = { id: o.id, kind: 'file', name: cleanName(o.name) || 'Untitled',
      size: typeof o.size === 'number' && o.size >= 0 ? o.size : 0, createdAt: o.now, updatedAt: o.now };
    if (typeof o.mime === 'string' && o.mime) rec.mime = o.mime;
    return placed(rec, o.parentId);
  }

  // ── writers ──────────────────────────────────────────────────────────────

  function withAdded(list, recs) {
    var base = isList(list) ? list : [];
    var add = (isList(recs) ? recs : [recs]).filter(function (r) { return isMap(r) && isId(r.id); });
    if (!add.length) return list;
    var have = byIdOf(base);
    add = add.filter(function (r) { return !have.has(r.id); });
    return add.length ? base.concat(add) : list;
  }

  // Spread the one record `id` with `patch` (a key set to undefined is
  // DELETED); the original list when it is missing or nothing differs.
  function withPatched(list, id, patch, now) {
    if (!isList(list)) return list;
    var done = false, changed = false;
    var next = list.map(function (r) {
      if (done || !isMap(r) || r.id !== id) return r;
      done = true;
      var keys = Object.keys(patch);
      var differs = keys.some(function (k) {
        return patch[k] === undefined ? Object.prototype.hasOwnProperty.call(r, k) : r[k] !== patch[k];
      });
      if (!differs) return r;
      changed = true;
      var out = Object.assign({}, r);
      keys.forEach(function (k) { if (patch[k] === undefined) delete out[k]; else out[k] = patch[k]; });
      if (now !== undefined) out.updatedAt = now;
      return out;
    });
    return changed ? next : list;
  }

  function withRenamed(list, id, text, now) {
    var rec = byIdOf(list).get(id);
    if (!rec) return list;
    var name = renamedName(rec, text);
    return name === null ? list : withPatched(list, id, { name: name }, now);
  }

  // A note's text. Refused (input returned) for a non-note or text over the
  // cap — the editor keeps the draft and says why.
  function withText(list, id, text, now) {
    var rec = byIdOf(list).get(id);
    if (!rec || kindOf(rec) !== 'note' || typeof text !== 'string' || !textFits(text)) return list;
    return withPatched(list, id, { text: text }, now);
  }

  // Written once an upload finishes. No updatedAt: nothing the user made
  // changed, and the record must not look edited on the other device.
  function withDriveId(list, id, driveId) {
    var rec = byIdOf(list).get(id);
    if (!rec || kindOf(rec) !== 'file' || typeof driveId !== 'string' || !driveId) return list;
    return withPatched(list, id, { driveId: driveId });
  }

  // ── highlights and pins: the viewer's marks on a file ────────────────────
  //
  // The user's 2026-11-13 request: highlight while reading, and pin a page
  // under a name, both existing ONLY in the viewer. Two optional keys on a
  // 'file' record, kept in the slot so both devices see them:
  //
  //   highlights: [{id, page, color, w, pts: [x0, y0, x1, y1, …], createdAt}]
  //   pins:       [{id, page, pageEnd?, name, createdAt, updatedAt}]
  //   bookmarks:  [page, page, …]
  //
  // Since 2026-11-15 (the user's request to copy Notability's page panel)
  // `highlights` holds three kinds of mark, told apart by `tool`:
  //
  //   absent  — a freehand highlighter stroke, as above (colour from COLORS)
  //   'pen'   — a freehand pen stroke: the same shape, thinner, PEN_COLORS
  //   'text'  — a highlight made by selecting a PDF's typed text:
  //             {id, page, color, tool: 'text', rects: [x, y, w, h, …], createdAt}
  //
  // and a pin may cover a RANGE of pages (`pageEnd`, absent for one page),
  // and a note ('.md') takes `highlights` too — over its Preview, which is cut
  // into virtual pages of NOTE_PAGE_RATIO so a mark is stored the same way.
  // `bookmarks` is the pages the user flagged, with no name.
  //
  // - The file's BYTES are never touched, and nothing but the viewer draws
  //   these: not a tile, not the tree, not Drive.
  // - `page` is 1-based (an image is page 1). `pts` and `w` are fractions
  //   (0–1) of the page's rendered box, so a stroke lands in the same place at
  //   any zoom, on any screen; geometry that measures distance takes the
  //   page's `ratio` (height / width) so x and y count alike.
  // - Absent means none; removing the last one DELETES the key.
  // - No writer stamps the file's `updatedAt`: the file did not change (the
  //   rule withDriveId follows). A pin's own `updatedAt` is its rename's.

  var COLORS = ['yellow', 'green', 'blue', 'pink'];
  var PEN_COLORS = ['black', 'red', 'blue', 'green'];
  var MARKS_MAX_BYTES = 256 * 1024;
  var STROKE_MAX_POINTS = 200;
  var RECTS_MAX = 400;            // boxes in one text highlight
  var NOTE_PAGE_RATIO = 1.4142;   // a note's virtual ink page: height / width

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isFrac(v) { return isNum(v) && v >= 0 && v <= 1; }
  function isPage(v) { return isNum(v) && v >= 1 && Math.floor(v) === v; }

  function isStrokeShape(h) {
    return isFrac(h.w) && h.w > 0 && isList(h.pts) && h.pts.length >= 4 && h.pts.length % 2 === 0 && h.pts.every(isFrac);
  }
  function isRectsShape(h) {
    if (!isList(h.rects) || h.rects.length < 4 || h.rects.length % 4 !== 0 || !h.rects.every(isFrac)) return false;
    for (var i = 0; i < h.rects.length; i += 4) if (!(h.rects[i + 2] > 0 && h.rects[i + 3] > 0)) return false;
    return true;
  }
  // Any mark the viewer can draw. A `tool` this version does not know is not
  // one: it is skipped by the readers and kept by every writer.
  function isHighlight(h) {
    if (!isMap(h) || !isId(h.id) || !isPage(h.page)) return false;
    if (h.tool === undefined) return COLORS.indexOf(h.color) >= 0 && isStrokeShape(h);
    if (h.tool === 'pen') return PEN_COLORS.indexOf(h.color) >= 0 && isStrokeShape(h);
    if (h.tool === 'text') return COLORS.indexOf(h.color) >= 0 && isRectsShape(h);
    return false;
  }
  // 'highlight' | 'pen' | 'text', or null for something the viewer cannot draw.
  function markKind(h) {
    if (!isHighlight(h)) return null;
    return h.tool === undefined ? 'highlight' : h.tool;
  }
  function isPin(p) {
    return isMap(p) && isId(p.id) && isPage(p.page) && typeof p.name === 'string' && p.name !== '';
  }

  // The strokes the viewer can draw, in stored order (later ones on top);
  // one page's when `page` is given. A malformed item is skipped, never
  // thrown on — and never dropped by a writer.
  function highlightsOf(rec, page) {
    var all = isMap(rec) && isList(rec.highlights) ? rec.highlights.filter(isHighlight) : [];
    return page === undefined ? all : all.filter(function (h) { return h.page === page; });
  }

  // The pins, by page, then in the order they were made.
  function pinsOf(rec) {
    var all = isMap(rec) && isList(rec.pins) ? rec.pins : [];
    return all.map(function (p, i) { return { p: p, i: i }; })
      .filter(function (x) { return isPin(x.p); })
      .sort(function (a, b) { return a.p.page - b.p.page || a.i - b.i; })
      .map(function (x) { return x.p; });
  }

  // A pin's pages: `page` alone, or `page`…`pageEnd`. A `pageEnd` that is not
  // a page at or after `page` reads as one page (total, never thrown on).
  function pinEnd(pin) {
    return isPin(pin) && isPage(pin.pageEnd) && pin.pageEnd >= pin.page ? pin.pageEnd : (isPin(pin) ? pin.page : 0);
  }

  // A viewer's chosen pins, still in pinsOf order. Stale ids (a pin deleted
  // elsewhere) and unreadable pins do not count as chosen. Nothing is stored.
  function chosenPins(rec, ids) {
    if (!isList(ids) || !ids.length) return [];
    var want = new Set(ids.filter(isId));
    return pinsOf(rec).filter(function (pin) { return want.has(pin.id); });
  }

  // Zero stored pins chosen means every page. Otherwise the union of their
  // ranges, clipped to this PDF, ascending and each once.
  function shownPages(rec, ids, total) {
    if (!isPage(total)) return [];
    var pins = chosenPins(rec, ids), out = [], seen = {};
    if (!pins.length) {
      for (var k = 1; k <= total; k++) out.push(k);
      return out;
    }
    pins.forEach(function (pin) {
      for (var pg = pin.page, end = Math.min(pinEnd(pin), total); pg <= end; pg++) {
        if (!seen[pg]) { seen[pg] = true; out.push(pg); }
      }
    });
    return out.sort(function (a, b) { return a - b; });
  }

  // The bookmarked pages, ascending, each once.
  function bookmarksOf(rec) {
    var all = isMap(rec) && isList(rec.bookmarks) ? rec.bookmarks.filter(isPage) : [];
    return all.filter(function (n, i) { return all.indexOf(n) === i; }).sort(function (a, b) { return a - b; });
  }

  // The pages that carry a mark of any kind, ascending, each once — the
  // panel's "Notes" list.
  function markedPages(rec, layers) {
    var seen = {}, out = [];
    var covered = new Map();
    (layers || []).forEach(function (p) {
      var n = Number(p.id.slice(7));
      if (!isPage(n) || p.id !== 'source-' + n) return;
      covered.set(n, new Set(p.covered || []));
      if (p.items.length) { seen[n] = true; out.push(n); }
    });
    highlightsOf(rec).forEach(function (h) {
      if (covered.has(h.page) && covered.get(h.page).has(String(h.id))) return;
      if (!seen[h.page]) { seen[h.page] = true; out.push(h.page); }
    });
    return out.sort(function (a, b) { return a - b; });
  }

  // The pages a panel list — and the finder — covers, ascending, each once,
  // inside 1…total. `scope` is {kind, pinId?}: 'bookmarks', 'notes' (marked
  // pages), 'outline' (every pin's range, or the one pin `pinId` names), and
  // anything else is every page. Optional chosen pin ids restrict each list
  // to the viewer's shown pages; zero stored pins chosen leaves it unchanged.
  function scopePages(rec, scope, total, ids, layers) {
    var n = isPage(total) ? total : 0, kind = isMap(scope) ? scope.kind : scope, out = [], seen = {};
    function add(pg) { if (pg >= 1 && pg <= n && !seen[pg]) { seen[pg] = true; out.push(pg); } }
    if (kind === 'bookmarks') bookmarksOf(rec).forEach(add);
    else if (kind === 'notes') markedPages(rec, layers).forEach(add);
    else if (kind === 'outline') {
      pinsOf(rec).forEach(function (pin) {
        if (isMap(scope) && scope.pinId !== undefined && scope.pinId !== null && pin.id !== scope.pinId) return;
        for (var pg = pin.page, end = Math.min(pinEnd(pin), n); pg <= end; pg++) add(pg);
      });
    } else return shownPages(rec, ids, total);
    if (chosenPins(rec, ids).length) {
      var shown = new Set(shownPages(rec, ids, total));
      out = out.filter(function (pg) { return shown.has(pg); });
    }
    return out.sort(function (a, b) { return a - b; });
  }

  // Strictly next / previous in an ascending page list, even from a gap.
  // Unreadable entries are skipped; no page or numeric direction means none.
  function stepPage(list, page, dir) {
    if (!isList(list) || !isPage(page) || typeof dir !== 'number') return null;
    if (dir > 0) {
      for (var i = 0; i < list.length; i++) if (isPage(list[i]) && list[i] > page) return list[i];
    } else if (dir < 0) {
      for (var j = list.length - 1; j >= 0; j--) if (isPage(list[j]) && list[j] < page) return list[j];
    }
    return null;
  }

  // Keep the page when shown; otherwise prefer the first after it, falling
  // back to the last before it. This is not a distance comparison.
  function nearestPage(list, page) {
    if (!isList(list) || !isPage(page)) return null;
    if (list.indexOf(page) >= 0) return page;
    var next = stepPage(list, page, 1);
    return next === null ? stepPage(list, page, -1) : next;
  }

  // A typed page number: the page it names inside 1…total, or null. Digits
  // only — "12", " 12 " — never "1e1", "12.5" or "-3".
  function pageFromText(text, total) {
    var s = typeof text === 'string' ? text.trim() : (isNum(text) ? String(text) : '');
    if (!/^[0-9]{1,7}$/.test(s)) return null;
    var v = parseInt(s, 10);
    return v >= 1 && (!isPage(total) || v <= total) ? v : null;
  }

  // ── the finder ──
  // Text made comparable: compatibility-DEcomposed (NFKD, so normalising one
  // character at a time — which the viewer does to map a hit back onto the
  // page — gives what normalising the whole text gives), lower-cased, every
  // run of whitespace one space. Used on a page's text and the query alike.
  function searchNorm(text) {
    var s = typeof text === 'string' ? text : '';
    try { s = s.normalize('NFKD'); } catch (e) { /* an engine without normalize */ }
    return s.toLowerCase().replace(/\s+/g, ' ');
  }
  // Every place `needle` starts in `hay` (both already searchNorm'd), not
  // overlapping. A blank needle finds nothing.
  function searchHits(hay, needle) {
    var out = [];
    if (typeof hay !== 'string' || typeof needle !== 'string' || !needle.trim()) return out;
    for (var i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) out.push(i);
    return out;
  }

  // What a file's marks weigh in the slot, and whether one more still fits
  // the budget (the same 256 KB a note may hold). Bookmarks count once there
  // are any, so a record without them weighs what it always did.
  function marksBytes(rec) {
    if (!isMap(rec)) return 0;
    return textBytes(JSON.stringify([isList(rec.highlights) ? rec.highlights : [], isList(rec.pins) ? rec.pins : []])) +
      (isList(rec.bookmarks) ? textBytes(JSON.stringify(rec.bookmarks)) : 0);
  }
  function marksFit(rec, extra) {
    return marksBytes(rec) + (extra === undefined ? 0 : textBytes(JSON.stringify(extra)) + 1) <= MARKS_MAX_BYTES;
  }

  // Highlights go on a file or on a note; pins and bookmarks name PAGES of a
  // file, so only a file takes them.
  function markable(list, fileId) {
    var rec = byIdOf(list).get(fileId);
    return rec && (kindOf(rec) === 'file' || kindOf(rec) === 'note') ? rec : null;
  }
  function pageMarkable(list, fileId) {
    var rec = byIdOf(list).get(fileId);
    return rec && kindOf(rec) === 'file' ? rec : null;
  }
  function hasItem(items, id) { return isList(items) && items.some(function (x) { return isMap(x) && x.id === id; }); }

  // One mark appended, SPREAD so a key a later version wrote survives.
  // Refused (input returned): not a file or a note, a malformed mark, too
  // many points or boxes, an id already stored, or past the budget — which
  // the viewer tells apart with marksFit.
  function withHighlight(list, fileId, h) {
    var rec = markable(list, fileId);
    if (!rec || !isHighlight(h) || hasItem(rec.highlights, h.id)) return list;
    var text = h.tool === 'text';
    if (text ? h.rects.length > RECTS_MAX * 4 : h.pts.length > STROKE_MAX_POINTS * 2) return list;
    if (!marksFit(rec, h)) return list;
    var cur = isList(rec.highlights) ? rec.highlights : [];
    var item = Object.assign({}, h, text ? { rects: h.rects.slice() } : { pts: h.pts.slice() });
    return withPatched(list, fileId, { highlights: cur.concat([item]) });
  }

  // Where each of `ids` sits in the stored list — what Undo needs to put an
  // erased stroke back exactly where it was.
  function highlightEntries(rec, ids) {
    var want = new Set((isList(ids) ? ids : [ids]).filter(isId));
    var out = [];
    (isMap(rec) && isList(rec.highlights) ? rec.highlights : []).forEach(function (h, index) {
      if (isMap(h) && want.has(h.id)) out.push({ index: index, item: h });
    });
    return out;
  }

  function withoutHighlights(list, fileId, ids) {
    var rec = markable(list, fileId);
    if (!rec || !isList(rec.highlights)) return list;
    var gone = new Set((isList(ids) ? ids : [ids]).filter(isId));
    var next = rec.highlights.filter(function (h) { return !(isMap(h) && gone.has(h.id)); });
    if (next.length === rec.highlights.length) return list;
    return withPatched(list, fileId, { highlights: next.length ? next : undefined });
  }

  // Undo: the entries highlightEntries gave, back at their stored places. A
  // stroke already there again is skipped. Not held to the budget — it only
  // returns what was stored.
  function withHighlightsRestored(list, fileId, entries) {
    var rec = markable(list, fileId);
    if (!rec || !isList(entries)) return list;
    var cur = isList(rec.highlights) ? rec.highlights.slice() : [];
    var put = entries.filter(function (e) { return isMap(e) && isHighlight(e.item) && !hasItem(cur, e.item.id); })
      .sort(function (a, b) { return (isNum(a.index) ? a.index : 0) - (isNum(b.index) ? b.index : 0); });
    if (!put.length) return list;
    put.forEach(function (e) {
      var at = isNum(e.index) && e.index >= 0 ? Math.min(e.index, cur.length) : cur.length;
      cur.splice(at, 0, e.item);
    });
    return withPatched(list, fileId, { highlights: cur });
  }

  // A pin: `{id, page, pageEnd?, name, createdAt, updatedAt}` from the caller,
  // its name cleaned like any name. Refused for a blank name, a bad page, a
  // `pageEnd` that is not a page at or after `page`, a repeated id, a
  // non-file, or past the budget. A `pageEnd` equal to `page` is one page,
  // and is not stored.
  function addPinResult(list, fileId, pin) {
    var rec = pageMarkable(list, fileId);
    if (!rec) return { list: list, refusal: 'file-missing' };
    var name = isMap(pin) ? cleanName(pin.name) : '';
    if (!name || !isId(pin.id) || !isPage(pin.page) || hasItem(rec.pins, pin.id) ||
        (pin.pageEnd !== undefined && !(isPage(pin.pageEnd) && pin.pageEnd >= pin.page))) {
      return { list: list, refusal: 'invalid' };
    }
    var item = Object.assign({}, pin, { name: name });
    if (item.pageEnd === undefined || item.pageEnd === item.page) delete item.pageEnd;
    var next = (isList(rec.pins) ? rec.pins : []).concat([item]);
    return pinWriteResult(list, rec, next);
  }

  function withPin(list, fileId, pin) {
    return addPinResult(list, fileId, pin).list;
  }

  // Weigh the entire marks payload with the final pins.
  function pinWriteResult(list, rec, pins) {
    var patch = { pins: pins };
    if (!marksFit(Object.assign({}, rec, patch))) return { list: list, refusal: 'full' };
    return { list: withPatched(list, rec.id, patch) };
  }

  // A pin's name and pages changed together (the Edit pin dialog). `change`
  // is {name, page, pageEnd}; each key left out keeps what is stored, except
  // that a `page` given with no `pageEnd` makes it one page. Refused for a
  // blank name or a range that is not page ≤ pageEnd; a change that changes
  // nothing returns the input without a refusal, and only a real change
  // stamps `updatedAt`.
  function editPinResult(list, fileId, pinId, change, now) {
    var rec = pageMarkable(list, fileId);
    if (!rec) return { list: list, refusal: 'file-missing' };
    var at = isList(rec.pins) ? rec.pins.findIndex(function (p) { return isMap(p) && p.id === pinId; }) : -1;
    if (at < 0 || !isPin(rec.pins[at])) return { list: list, refusal: 'pin-missing' };
    if (!isMap(change)) return { list: list, refusal: 'invalid' };
    var p = rec.pins[at];
    var name = change.name === undefined ? p.name : cleanName(change.name);
    var page = change.page === undefined ? p.page : change.page;
    var end = change.page === undefined && change.pageEnd === undefined ? pinEnd(p)
      : (change.pageEnd === undefined ? page : change.pageEnd);
    if (!name || !isPage(page) || !isPage(end) || end < page) return { list: list, refusal: 'invalid' };
    if (name === p.name && page === p.page && end === pinEnd(p)) return { list: list };
    var next = rec.pins.slice(), out = Object.assign({}, p, { name: name, page: page });
    if (end > page) out.pageEnd = end; else delete out.pageEnd;
    if (now !== undefined) out.updatedAt = now;
    next[at] = out;
    return pinWriteResult(list, rec, next);
  }

  function withPinEdited(list, fileId, pinId, change, now) {
    return editPinResult(list, fileId, pinId, change, now).list;
  }

  function withPinRenamed(list, fileId, pinId, text, now) {
    var rec = pageMarkable(list, fileId);
    var name = cleanName(text);
    if (!rec || !isList(rec.pins) || !name) return list;
    var found = false, changed = false;
    var next = rec.pins.map(function (p) {
      if (found || !isMap(p) || p.id !== pinId) return p;
      found = true;
      if (p.name === name) return p;
      changed = true;
      var out = Object.assign({}, p, { name: name });
      if (now !== undefined) out.updatedAt = now;
      return out;
    });
    return changed ? pinWriteResult(list, rec, next).list : list;
  }

  function withoutPin(list, fileId, pinId) {
    var rec = pageMarkable(list, fileId);
    if (!rec || !isList(rec.pins)) return list;
    var next = rec.pins.filter(function (p) { return !(isMap(p) && p.id === pinId); });
    if (next.length === rec.pins.length) return list;
    return withPatched(list, fileId, { pins: next.length ? next : undefined });
  }

  // A page bookmarked: its number appended. Refused for a non-file, a bad
  // page, one already bookmarked, or past the budget. A stored item this
  // version cannot read is kept.
  function withBookmark(list, fileId, page) {
    var rec = pageMarkable(list, fileId);
    if (!rec || !isPage(page) || bookmarksOf(rec).indexOf(page) >= 0) return list;
    if (!marksFit(rec, page)) return list;
    return withPatched(list, fileId, { bookmarks: (isList(rec.bookmarks) ? rec.bookmarks : []).concat([page]) });
  }

  // …and un-bookmarked: every copy of the number goes; the last one DELETES
  // the key.
  function withoutBookmark(list, fileId, page) {
    var rec = pageMarkable(list, fileId);
    if (!rec || !isList(rec.bookmarks)) return list;
    var next = rec.bookmarks.filter(function (n) { return n !== page; });
    if (next.length === rec.bookmarks.length) return list;
    return withPatched(list, fileId, { bookmarks: next.length ? next : undefined });
  }

  // ── stroke geometry ──

  // Distance from point i to the segment a–b of a flat point list, in units
  // of the page's WIDTH (y scaled by `ratio`).
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    var t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var x = ax + t * dx - px, y = ay + t * dy - py;
    return Math.sqrt(x * x + y * y);
  }
  function round4(v) { return Math.round((v < 0 ? 0 : v > 1 ? 1 : v) * 10000) / 10000; }

  // A drawn stroke made storable: Ramer–Douglas–Peucker (both ends kept,
  // every point within `eps` of the simplified line dropped; iterative, so a
  // long stroke cannot overflow the stack), clamped to the page, rounded to 4
  // decimals, then thinned evenly to STROKE_MAX_POINTS. [] for fewer than two
  // points or anything not a number.
  function simplifyStroke(pts, eps, ratio) {
    if (!isList(pts) || pts.length < 4 || pts.length % 2 || !pts.every(isNum)) return [];
    var r = isNum(ratio) && ratio > 0 ? ratio : 1, e = isNum(eps) && eps > 0 ? eps : 0;
    var n = pts.length / 2, keep = [];
    keep[0] = true; keep[n - 1] = true;
    var stack = [[0, n - 1]];
    while (stack.length) {
      var seg = stack.pop(), a = seg[0], b = seg[1], best = -1, bestD = e;
      for (var i = a + 1; i < b; i++) {
        var d = segDist(pts[2 * i], pts[2 * i + 1] * r, pts[2 * a], pts[2 * a + 1] * r, pts[2 * b], pts[2 * b + 1] * r);
        if (d > bestD) { bestD = d; best = i; }
      }
      if (best >= 0) { keep[best] = true; stack.push([a, best], [best, b]); }
    }
    var idx = [];
    for (var k = 0; k < n; k++) if (keep[k]) idx.push(k);
    if (idx.length > STROKE_MAX_POINTS) {
      var thin = [];
      for (var j = 0; j < STROKE_MAX_POINTS; j++) thin.push(idx[Math.round(j * (idx.length - 1) / (STROKE_MAX_POINTS - 1))]);
      idx = thin;
    }
    var out = [];
    idx.forEach(function (m) { out.push(round4(pts[2 * m]), round4(pts[2 * m + 1])); });
    return out;
  }

  // A text selection's boxes made storable: `rects` is a flat [x, y, w, h, …]
  // in fractions of the page (a browser gives one box per run of text, often
  // several to a line and some overlapping). Boxes on one LINE — sharing more
  // than half the shorter one's height — that touch or nearly touch are
  // joined; each is clamped to the page, rounded to 4 decimals, and a
  // sliver is dropped. At most RECTS_MAX boxes; [] for anything malformed.
  function lineRects(rects) {
    if (!isList(rects) || rects.length % 4 || !rects.every(isNum)) return [];
    var boxes = [];
    for (var i = 0; i < rects.length; i += 4) {
      var x0 = Math.max(0, rects[i]), y0 = Math.max(0, rects[i + 1]);
      var x1 = Math.min(1, rects[i] + rects[i + 2]), y1 = Math.min(1, rects[i + 1] + rects[i + 3]);
      if (x1 - x0 > 0.0005 && y1 - y0 > 0.0005) boxes.push([x0, y0, x1, y1]);
    }
    boxes.sort(function (a, b) { return (a[1] + a[3]) - (b[1] + b[3]) || a[0] - b[0]; });
    var lines = [];
    boxes.forEach(function (b) {
      for (var k = lines.length - 1; k >= 0 && k >= lines.length - 8; k--) {
        var l = lines[k];
        var over = Math.min(l[3], b[3]) - Math.max(l[1], b[1]);
        var gap = Math.max(l[0], b[0]) - Math.min(l[2], b[2]);
        if (over > 0.5 * Math.min(l[3] - l[1], b[3] - b[1]) && gap <= 0.012) {
          l[0] = Math.min(l[0], b[0]); l[1] = Math.min(l[1], b[1]); l[2] = Math.max(l[2], b[2]); l[3] = Math.max(l[3], b[3]);
          return;
        }
      }
      lines.push(b.slice());
    });
    var out = [];
    lines.slice(0, RECTS_MAX).forEach(function (l) {
      var x = round4(l[0]), y = round4(l[1]), w = round4(l[2] - l[0]), hh = round4(l[3] - l[1]);
      if (w > 0 && hh > 0 && x + w <= 1.0001 && y + hh <= 1.0001) out.push(x, y, Math.min(w, round4(1 - x)), Math.min(hh, round4(1 - y)));
    });
    return out;
  }

  // Whether the point (x, y) touches a mark: for a stroke, within half its
  // width plus `tol`; for a text highlight, inside one of its boxes grown by
  // `tol` — all in page widths. The eraser's test.
  function hitStroke(h, x, y, tol, ratio) {
    if (!isHighlight(h) || !isNum(x) || !isNum(y)) return false;
    var r = isNum(ratio) && ratio > 0 ? ratio : 1, t = isNum(tol) && tol > 0 ? tol : 0;
    if (h.tool === 'text') {
      for (var k = 0; k < h.rects.length; k += 4) {
        if (x >= h.rects[k] - t && x <= h.rects[k] + h.rects[k + 2] + t &&
          y * r >= h.rects[k + 1] * r - t && y * r <= (h.rects[k + 1] + h.rects[k + 3]) * r + t) return true;
      }
      return false;
    }
    var reach = h.w / 2 + t, p = h.pts;
    for (var i = 0; i + 3 < p.length; i += 2) {
      if (segDist(x, y * r, p[i], p[i + 1] * r, p[i + 2], p[i + 3] * r) <= reach) return true;
    }
    return false;
  }

  // Delete `ids`. Deleting a folder never deletes what is in it: each
  // surviving child moves up to the nearest surviving ancestor (the top
  // level when there is none), keeping its place in the stored order.
  // The walk up is cycle-guarded.
  function withRemoved(list, ids) {
    if (!isList(list)) return list;
    var gone = new Set((isList(ids) ? ids : [ids]).filter(isId));
    var byId = byIdOf(list);
    var any = false;
    gone.forEach(function (id) { if (byId.has(id)) any = true; });
    if (!any) return list;
    function survivor(start) {
      var seen = new Set(), cur = start;
      while (cur !== null && gone.has(cur) && !seen.has(cur)) {
        seen.add(cur);
        cur = parentOf(byId.get(cur));
        if (cur !== null && !byId.has(cur)) cur = null;
      }
      return cur !== null && gone.has(cur) ? null : cur;
    }
    var next = [];
    list.forEach(function (r) {
      if (isMap(r) && isId(r.id) && gone.has(r.id)) return;
      var p = parentOf(r);
      if (p !== null && gone.has(p)) {
        var up = survivor(p);
        var out = Object.assign({}, r);
        if (up === null) delete out.parentIds; else out.parentIds = [up];
        next.push(out);
      } else next.push(r);
    });
    return next;
  }

  // Why `ids` cannot go from `fromId` into `targetId` (null: the top level),
  // or null when they can. TrackMMTree's reasons ('missing', 'same', 'self',
  // 'inside') plus 'not-folder': only a folder holds anything.
  function moveRefusal(list, ids, fromId, targetId) {
    var to = targetId === undefined ? null : targetId;
    if (to !== null) {
      var target = byIdOf(list).get(to);
      if (target && !isFolder(target)) return 'not-folder';
    }
    return tree().moveRefusal(records(list), ids, fromId === undefined ? null : fromId, to);
  }

  // Move `ids` into `targetId` (null: the top level). A record has one
  // parent here, so the move REPLACES it. Refused or no-op moves return the
  // input; the stored order is never touched.
  function withMoved(list, ids, fromId, targetId) {
    if (!isList(list)) return list;
    var to = targetId === undefined ? null : targetId;
    if (moveRefusal(list, ids, fromId, to) !== null) return list;
    var moving = new Set((isList(ids) ? ids : [ids]).filter(isId));
    var changed = false;
    var next = list.map(function (r) {
      if (!isMap(r) || !moving.has(r.id)) return r;
      var cur = isList(r.parentIds) && r.parentIds.length ? r.parentIds : null;
      if (to === null ? cur === null : (cur && cur.length === 1 && cur[0] === to)) return r;
      changed = true;
      var out = Object.assign({}, r);
      if (to === null) delete out.parentIds; else out.parentIds = [to];
      return out;
    });
    return changed ? next : list;
  }

  // Reorder among siblings: TrackMMTree's writer, judged by the drawn list
  // of `listId` (null: the top level), so a drop that changes nothing the
  // folder draws writes nothing.
  function withArranged(list, ids, targetId, before, listId) {
    if (!isList(list)) return list;
    return tree().withArranged(list, isList(ids) ? ids : [ids], targetId, !!before,
      listId === undefined ? null : listId);
  }

  global.TrackFiles = {
    NOTE_MAX_BYTES: NOTE_MAX_BYTES,
    NAME_MAX: NAME_MAX,
    records: records,
    kindOf: kindOf,
    isFolder: isFolder,
    extOf: extOf,
    splitName: splitName,
    cleanName: cleanName,
    renamedName: renamedName,
    uniqueName: uniqueName,
    typeOf: typeOf,
    typeOfRecord: typeOfRecord,
    isNoteUpload: isNoteUpload,
    textBytes: textBytes,
    textFits: textFits,
    formatSize: formatSize,
    parentOf: parentOf,
    folderOf: folderOf,
    childrenOf: childrenOf,
    pathTo: pathTo,
    descendantIds: descendantIds,
    recordOf: recordOf,
    linkables: linkables,
    newFolder: newFolder,
    newNote: newNote,
    newCanvas: newCanvas, notebookOf: notebookOf, notebookOwner: notebookOwner,
    withNotebook: withNotebook, withNotebookUpload: withNotebookUpload, withInkSnapshot: withInkSnapshot,
    newFile: newFile,
    withAdded: withAdded,
    withRenamed: withRenamed,
    withText: withText,
    withDriveId: withDriveId,
    COLORS: COLORS,
    PEN_COLORS: PEN_COLORS,
    MARKS_MAX_BYTES: MARKS_MAX_BYTES,
    STROKE_MAX_POINTS: STROKE_MAX_POINTS,
    RECTS_MAX: RECTS_MAX,
    NOTE_PAGE_RATIO: NOTE_PAGE_RATIO,
    highlightsOf: highlightsOf,
    markKind: markKind,
    pinsOf: pinsOf,
    pinEnd: pinEnd,
    chosenPins: chosenPins,
    shownPages: shownPages,
    bookmarksOf: bookmarksOf,
    markedPages: markedPages,
    scopePages: scopePages,
    stepPage: stepPage,
    nearestPage: nearestPage,
    pageFromText: pageFromText,
    searchNorm: searchNorm,
    searchHits: searchHits,
    lineRects: lineRects,
    marksBytes: marksBytes,
    marksFit: marksFit,
    withHighlight: withHighlight,
    highlightEntries: highlightEntries,
    withoutHighlights: withoutHighlights,
    withHighlightsRestored: withHighlightsRestored,
    addPinResult: addPinResult,
    editPinResult: editPinResult,
    withPin: withPin,
    withPinEdited: withPinEdited,
    withPinRenamed: withPinRenamed,
    withoutPin: withoutPin,
    withBookmark: withBookmark,
    withoutBookmark: withoutBookmark,
    simplifyStroke: simplifyStroke,
    hitStroke: hitStroke,
    withRemoved: withRemoved,
    moveRefusal: moveRefusal,
    withMoved: withMoved,
    withArranged: withArranged
  };
})(window);
