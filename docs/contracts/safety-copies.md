# Contract: safety copies and the compiled-page cache

**Mandatory rules, with the same authority as `AGENTS.md`.** Read this file before changing
`scripts/safety-copies.js`, `scripts/jsx-cache.js`, either IndexedDB database
(`track_safety_copies`, `track_jsx_cache`), Home's *Safety copies* list, or
`TrackStorage.rawDB`. Both were built on 2026-11-30 from the user's "do 1 … 4 without a burden
on my app". The prompt on Restore is also listed in `destructive-controls.md`.

---

## Safety copies (`window.TrackCopies`)

Once a day the whole of `track_db` is copied into IndexedDB, and Home lists the copies with
Download and Restore. Eight rules follow, and the first three are the load-bearing ones:

- **No burden is the requirement, not a nicety.** The daily copy runs a few seconds after the
  page's `load` event, inside `requestIdleCallback`, never during a mount. After the day's copy
  is settled, every later load reads ONE small record (`meta`/`check`) and stops: it reads no
  copy and parses no data. Home's list reads only the `meta` store. A change that reads the
  `data` store, or parses `track_db`, on an ordinary page load breaks this rule.
- **Never in `localStorage`.** `track_db` shares the origin's ~5 MB `localStorage` quota with
  nothing else of size; a copy there would eat the room the data itself needs. The copies live
  in IndexedDB (`track_safety_copies`: `meta` holds `{id, kind, day, savedAt, bytes, gz,
  summary}` per copy plus `{id: 'check', day}`; `data` holds `{id, data}`), gzipped through
  `CompressionStream` when the browser has it. The browser case asserts the `localStorage` key
  set and `track_db` byte-identical across a copy.
- **One writer of `track_db`, through `saveDB`.** `restore` is the only write, and it goes
  through `TrackStorage.saveDB` — so it is refused while `dbBlocked()`, refused by the quota like
  any save, and uploaded by sync like any save. It reads the stored bytes through
  `TrackStorage.rawDB` (the guard's own `readRaw`) and the verdict through `dbStatus`, never a
  bare `localStorage.getItem`.
- **A copy is the stored bytes exactly**, never a re-serialisation: Download hands back what was
  stored, and `bytes` is the string's length. Data the load boundary calls `blocked` is never
  copied, so a damaged database cannot push a good copy out of the fourteen.
- **One daily copy per local day, id `daily:<day>`**, the day from `TrackSchema.localToday()`. A
  day whose bytes equal the newest daily copy's stores nothing new (the length is compared first,
  the text only when it matches). Two tabs taking the same day's copy write the same id; that is
  harmless, not a race to guard.
- **Fourteen daily copies, three *before restore* copies** (`before:<ms>`), pruned after every
  new copy. Pruning deletes copies only.
- **Restore: no-op guards, then the prompt, then keep, then write.** See
  `destructive-controls.md`. A copy that does not parse, is not `{slots: [...]}`, or has fatal
  `validateDatabase` errors is refused before asking. After OK, what is there now is stored as a
  *before restore* copy BEFORE `saveDB`; if that store fails, nothing is restored. Home reloads
  on success so every open part of the page (the notes widget included) starts from the
  restored data.
- **Total.** Every IndexedDB step resolves, never rejects, and opening times out after 3 s; a
  browser with no IndexedDB has no copies and a working page. `onversionchange` closes the
  connection, so another tab can upgrade or delete the database.

## The compiled-page cache (`window.TrackJsx`)

Each React page keeps its JSX inline as `<script type="text/x-track-jsx">` and loads
`scripts/jsx-cache.js?v=N` with `data-jsx="<page>"` in place of Babel. Six rules:

- **A stored copy runs only if it was made from THIS source by THIS recipe.** The record is
  `{hash, recipe, code, savedAt}` under the page's name; `hash` is cyrb53 plus the length of the
  source text, and `RECIPE` names the Babel version, presets, plugins and a revision number.
  Changing a Babel option, preset, plugin or the Babel version means changing `RECIPE`, or old
  compiled code keeps running. A browser case stores a poisoned record of other source and one by
  another recipe and asserts neither runs.
- **The compile is the one `@babel/standalone` 7.25.6 did itself**: `presets: ['react', 'env']`,
  the three plugins it adds, `filename: 'Inline Babel script'`. The code runs as a classic
  script appended to `<head>`, as Babel's own runner did, so the page's code still defines no
  `window` globals and still runs after every `<head>` script.
- **Babel is fetched only on a miss**, from the same pinned URL, and never on a hit; the browser
  case asserts no Babel resource on a second open.
- **Total.** IndexedDB that throws, refuses or never answers (1.5 s) means compile every time,
  and the page still mounts; the browser case breaks `indexedDB.open` for this database only,
  because Firebase uses IndexedDB too.
- **Code only.** No user data goes into this database, and it is never synced or exported.
- **Every CDN script names an exact version**, and React is 18.3.1's production build; a browser
  case asserts both on all five pages. A version bump is a deliberate edit, tested, never a
  floating tag.
