/* ── tests/page-nav-browser.test.js ────────────────────────────────────────
   A link to the page you are ON is followed IN PLACE — no reload — from both
   places that make one: Note to self's panel (the "upper tab") and Universal
   Search's Go →. The user's 2026-12-04 request: "in both upper tab and search
   when I'm already on the page of web and click on things in the same page
   can you just take me there not reload again". scripts/page-nav.js is the
   mechanism; each page registers what it does with its own address.

   Every case sets a marker on `window` before the click and asserts it is
   still there after: a reload, however fast, clears it. And every case checks
   the page actually SHOWS what the link names — a link that changed the
   address and nothing else would pass a marker check alone.

   1. Schedule: a Note to self quest row → QUEST; a ★ Forced row → its day
      and its deadline's popup; a search Go → a deadline from another tab.
   2. Knowledge Record: Go → one mind map, then another; Note to self's
      IN PRO row → a mind map; Go → the KOLB tab; Go → a source dump.
   3. Documentations: Go → a page, then a goal in Projects.
   4. Storages: Go → the FILES tab, then a storage.
   5. Home: Go → a section scrolls to it.
   6. The safety net: a link a page cannot apply in place (the Schedule's
      ?goal=, read once at load) reloads at that address, as every same-page
      link did before; and a link to ANOTHER page still loads it.
   7. A READER: track_db and the key set are byte-identical throughout.

   Its own file, like search-browser.test.js, so a change here never edits
   browser.test.js's single scope. Fixtures are synthetic.
*/
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { Browser, sleep } = require('./lib/cdp.js');
const { startServer } = require('./lib/server.js');
const F = require('./lib/fixture.js');

const EXPECTED_NOISE = /cdn\.tailwindcss\.com|babel|in-browser Babel transformer|Download the React DevTools/i;
const realErrors = page => page.errors.filter(e => !EXPECTED_NOISE.test(e));
const skipUnlessChrome = { skip: Browser.available() ? false : 'no Chrome found (set CHROME_PATH)' };

const TODAY = (() => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
})();
const dayFrom = n => {
  const d = new Date(TODAY + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
const longDay = ds => new Date(ds + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

/* The populated slot, plus: a quest under the root goal (Note to self's Quest
   list), a deadline four days out with TODAY as a caution day (its ★ Forced
   list), Mind Map B IN PRO (its IN PRO block), and a second Events page. */
function navSlot() {
  return F.populatedSlot({
    mms: [F.mm(10, 'Mind Map A'), F.mm(11, 'Mind Map B', { type: '2', unclear: true })],
    goals: [F.task('g-1', { title: 'Root goal', children: [F.task('t1', { title: 'Travis picking', quest: true })] })],
    deadlines: [
      F.deadline('dl-sched', '2026-03-10', { cautionDates: ['2026-03-08', '2026-03-09'] }),
      F.deadline('nts-cau', dayFrom(4), { title: 'Lab report', cautionDates: [TODAY] })
    ],
    docPages: [F.docPage('p-1'), F.docPage('p-2', { title: 'Second page' })]
  });
}
const navDb = () => { const s = navSlot(); return { slots: [s], activeSlotId: s.id }; };

const NO_DRIVE = '(' + function () {
  var held;
  Object.defineProperty(window, 'TrackFileStore', {
    configurable: true,
    get: function () { return held; },
    set: function (v) { if (v && typeof v.configure === 'function') v.configure({ clientId: '' }); held = v; }
  });
} + ')();';

// ── in-page helpers ──
const STORE = function () { return { db: localStorage.getItem('track_db'), keys: Object.keys(localStorage).sort() }; };
const MARK = function () { window.__noReload = 1; return true; };
const MARKED = function () { return window.__noReload === 1; };
const SEARCH_OPEN = function () { document.getElementById('tsr-btn').click(); return true; };
const TYPE = function (v) {
  var i = document.getElementById('tsr-q'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return true;
};
const PICK = function (title) {
  var b = Array.prototype.find.call(document.querySelectorAll('#tsr .tsr-pick'), function (x) {
    return x.querySelector('.tsr-title').textContent === title;
  });
  if (!b) return false;
  b.click();
  return true;
};
// The Go → on the row titled `title`. Clicked on the next task, so this
// evaluate returns before a reload (the failure) can tear its context down.
const GO_ON = function (title) {
  var row = Array.prototype.find.call(document.querySelectorAll('#tsr .tsr-row'), function (r) {
    return r.querySelector('.tsr-title').textContent === title;
  });
  var go = row && row.querySelector('.tsr-go');
  if (!go) return 'no Go → on "' + title + '"';
  setTimeout(function () { go.click(); }, 0);
  return true;
};
const NTS_OPEN = function () {
  var b = document.getElementById('nts-toggle');
  if (!b) return false;
  if (b.getAttribute('aria-expanded') !== 'true') b.click();
  return true;
};
const NTS_CLICK = function (sel) {
  var a = document.querySelector('#nts-panel ' + sel);
  if (!a) return 'no ' + sel;
  setTimeout(function () { a.click(); }, 0);
  return true;
};
const TABBAR_CURRENT = function () {
  var b = document.querySelector('.track-tabbar [aria-current="page"]');
  return b ? b.getAttribute('data-tabbar-tab') : null;
};

test('a link to the page you are on, followed in place', skipUnlessChrome, async t => {
  const server = await startServer(process.env.TRACK_TEST_ROOT || undefined);
  const browser = await Browser.launch();
  t.after(async () => {
    try { await browser.close(); } finally { await server.close(); }
  });

  const open = async (file, { db = navDb() } = {}) => {
    const page = await browser.newPage();
    await page.addInitScript(NO_DRIVE);
    await page.clearStorage(server.origin);
    await page.seed(db, {});
    await page.goto(server.url(file));
    await page.skipFirebase();
    await page.waitFor(function () { return !!document.getElementById('tsr-btn') && !!document.getElementById('nts-toggle'); },
      { timeout: 60000, message: 'the search button and Note to self on ' + file });
    return page;
  };
  const searchOpened = page => page.waitFor(function () { return !!document.querySelector('#tsr .tsr-row, #tsr .tsr-empty'); },
    { timeout: 20000, message: 'the search panel drawn' });
  const ntsOpened = page => page.waitFor(function () {
    return !!document.querySelector('#nts-panel [data-nts-section], #nts-panel .nts-empty');
  }, { message: 'the Note to self panel drawn' });
  const settle = () => sleep(250);
  // Search for `q`, then press Go → on the row titled `title`.
  const searchGo = async (page, q, title) => {
    await page.evaluate(SEARCH_OPEN); await searchOpened(page);
    await page.evaluate(TYPE, q); await settle();
    assert.equal(await page.evaluate(GO_ON, title), true);
  };
  const stillHere = async (page, what) => {
    await sleep(300); // a reload the click began would have cleared the marker by now
    assert.equal(await page.evaluate(MARKED), true, what + ' — WITHOUT a reload');
  };

  await t.test('SAME PAGE: the Schedule — Note to self\'s quest row opens QUEST in place', async () => {
    const page = await open('progress.html');
    try {
      await page.waitFor(function () { return !!document.querySelector('#root .track-tabbar'); }, { timeout: 60000, message: 'the Schedule mounted' });
      const before = await page.evaluate(STORE);
      await page.evaluate(MARK);
      await page.evaluate(NTS_OPEN); await ntsOpened(page);
      assert.equal(await page.evaluate(NTS_CLICK, '[data-nts-quest-row="t1"]'), true);
      await page.waitFor(function () { return !!document.querySelector('[data-quest-tab]'); },
        { timeout: 30000, message: 'the QUEST tab' });
      await stillHere(page, 'QUEST');
      assert.deepEqual(await page.evaluate(function () {
        return { hash: location.hash, shut: document.getElementById('nts-toggle').getAttribute('aria-expanded') };
      }), { hash: '#quest', shut: 'false' }, 'the address says where you are, and the panel shut');
      assert.deepEqual(await page.evaluate(STORE), before, 'nothing written');
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: the Schedule — a ★ Forced row opens its day and its deadline in place, from another tab', async () => {
    const page = await open('progress.html#quest');
    try {
      await page.waitFor(function () { return !!document.querySelector('[data-quest-tab]'); }, { timeout: 60000, message: 'QUEST first' });
      await page.evaluate(MARK);
      await page.evaluate(NTS_OPEN); await ntsOpened(page);
      assert.equal(await page.evaluate(NTS_CLICK, '[data-nts-caution="nts-cau"]'), true);
      await page.waitFor(function () { return !!document.querySelector('[data-dl-caution-cal]'); },
        { timeout: 30000, message: 'the deadline\'s popup' });
      await stillHere(page, 'the deadline');
      assert.equal(await page.evaluate(function (want) { return document.getElementById('root').innerText.indexOf(want) >= 0; }, longDay(dayFrom(4))),
        true, 'on its day, in DAY mode');
      assert.equal(await page.evaluate(function () { return location.search; }), '?date=' + dayFrom(4) + '&dl=nts-cau');
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: the Schedule — search\'s Go → a deadline in March, then the ■ ACTIONS tab', async () => {
    const page = await open('progress.html');
    try {
      await page.waitFor(function () { return !!document.querySelector('#root .track-tabbar'); }, { timeout: 60000, message: 'the Schedule mounted' });
      await page.evaluate(MARK);
      await searchGo(page, 'dl-sched', 'Deadline dl-sched');
      await page.waitFor(function () { return !!document.querySelector('[data-dl-caution-cal]'); },
        { timeout: 30000, message: 'the deadline\'s popup' });
      await stillHere(page, 'a deadline');
      assert.equal(await page.evaluate(function () { return document.getElementById('root').innerText.indexOf('Tuesday, March 10, 2026') >= 0; }),
        true, 'on its day');
      assert.equal(await page.evaluate(function () { return document.getElementById('tsr'); }), null, 'and search is shut');

      await page.evaluate(SEARCH_OPEN); await searchOpened(page);
      await page.evaluate(PICK, 'Schedule'); await settle();
      assert.equal(await page.evaluate(GO_ON, '■ ACTIONS'), true);
      await page.waitFor(function () { return !!document.querySelector('[data-actions-tab]'); },
        { timeout: 30000, message: 'the ■ ACTIONS tab' });
      await stillHere(page, '■ ACTIONS');
      assert.equal(await page.evaluate(function () { return location.href.split('/').pop(); }), 'progress.html#actions');
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: the Knowledge Record — Go → a mind map, then another, then KOLB, then a source dump', async () => {
    const page = await open('sir-ks02.html');
    try {
      await page.waitFor(function () { return !!document.querySelector('#root .track-tabbar'); }, { timeout: 60000, message: 'the Knowledge Record mounted' });
      const before = await page.evaluate(STORE);
      await page.evaluate(MARK);
      await searchGo(page, 'mind map a', 'Mind Map A');
      await page.waitFor(function () { return !!document.querySelector('[data-mm-detail="10"]'); }, { timeout: 30000, message: 'Mind Map A open' });
      await stillHere(page, 'Mind Map A');

      await searchGo(page, 'mind map b', 'Mind Map B');
      await page.waitFor(function () { return !!document.querySelector('[data-mm-detail="11"]') && !document.querySelector('[data-mm-detail="10"]'); },
        { timeout: 30000, message: 'Mind Map B open instead' });
      await stillHere(page, 'Mind Map B');

      await page.evaluate(SEARCH_OPEN); await searchOpened(page);
      await page.evaluate(PICK, 'Knowledge Record'); await settle();
      assert.equal(await page.evaluate(GO_ON, 'KOLB'), true);
      await page.waitFor(function () {
        var b = document.querySelector('.track-tabbar [aria-current="page"]');
        return !!b && b.getAttribute('data-tabbar-tab') === 'kolb';
      }, { timeout: 30000, message: 'the KOLB tab' });
      await stillHere(page, 'KOLB');
      assert.equal(await page.evaluate(function () { return document.querySelector('[data-mm-detail]'); }), null,
        'the mind map is put down, as the tab bar\'s own click does');

      await searchGo(page, 'dump d-1', 'Dump d-1');
      await page.waitFor(function () { return !!document.querySelector('[data-source-dump-view]'); },
        { timeout: 30000, message: 'SOURCE DUMP on Dump d-1' });
      await stillHere(page, 'a source dump');
      assert.equal(await page.evaluate(TABBAR_CURRENT), 'ks03');
      assert.deepEqual(await page.evaluate(STORE), before, 'nothing written');
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: the Knowledge Record — Note to self\'s IN PRO row opens the mind map in place', async () => {
    const page = await open('sir-ks02.html');
    try {
      await page.waitFor(function () { return !!document.querySelector('#root .track-tabbar'); }, { timeout: 60000, message: 'the Knowledge Record mounted' });
      await page.evaluate(MARK);
      await page.evaluate(NTS_OPEN); await ntsOpened(page);
      await page.evaluate(function () { document.querySelector('#nts-panel [data-nts-inpro-toggle]').click(); return true; });
      assert.equal(await page.evaluate(NTS_CLICK, '[data-nts-inpro="11"]'), true);
      await page.waitFor(function () { return !!document.querySelector('[data-mm-detail="11"]'); }, { timeout: 30000, message: 'Mind Map B open' });
      await stillHere(page, 'Mind Map B from Note to self');
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: Documentations — Go → a page, then a goal in Projects', async () => {
    const page = await open('documentations.html');
    try {
      await page.waitFor(function () { return !!document.querySelector('.docs-editor'); }, { timeout: 60000, message: 'Documentations mounted' });
      const before = await page.evaluate(STORE);
      await page.evaluate(MARK);
      await searchGo(page, 'second page', 'Second page');
      await page.waitFor(function () {
        var t = document.querySelector('.docs-editor input[placeholder="Untitled"]');
        return !!t && t.value === 'Second page';
      }, { timeout: 30000, message: 'Second page open' });
      await stillHere(page, 'a page');

      await searchGo(page, 'root goal', 'Root goal');
      await page.waitFor(function () { return !!document.querySelector('[data-proj-goal="g-1"]'); }, { timeout: 30000, message: 'Root goal in Projects' });
      await stillHere(page, 'a goal');
      assert.equal(await page.evaluate(function () { return location.search; }), '?goal=g-1');
      assert.deepEqual(await page.evaluate(STORE), before, 'nothing written');
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: Storages — Go → the FILES tab, then a storage', async () => {
    const page = await open('true-storage.html');
    try {
      await page.waitFor(function () { return !!document.querySelector('#root .track-tabbar'); }, { timeout: 60000, message: 'Storages mounted' });
      await page.evaluate(MARK);
      await page.evaluate(SEARCH_OPEN); await searchOpened(page);
      await page.evaluate(PICK, 'Storages'); await settle();
      assert.equal(await page.evaluate(GO_ON, 'FILES'), true);
      await page.waitFor(function () {
        var b = document.querySelector('.track-tabbar [aria-current="page"]');
        return !!b && b.getAttribute('data-tabbar-tab') === 'files';
      }, { timeout: 30000, message: 'the FILES tab' });
      await stillHere(page, 'FILES');

      await searchGo(page, 'storage b', 'Storage B');
      // An open storage marks no tab (`!current && view===v`), as on a fresh load.
      await page.waitFor(function () {
        return !!document.querySelector('textarea[placeholder="What is this storage, and why does it matter?"]') &&
          !document.querySelector('[data-files-bar]');
      }, { timeout: 30000, message: 'Storage B open, FILES gone' });
      await stillHere(page, 'a storage');
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: Home — Go → a section scrolls to it', async () => {
    const page = await open('index.html');
    try {
      await page.evaluate(MARK);
      await page.evaluate(SEARCH_OPEN); await searchOpened(page);
      await page.evaluate(PICK, 'Home'); await settle();
      assert.equal(await page.evaluate(GO_ON, 'Quest'), true);
      await page.waitFor(function () { return location.hash === '#home-quest'; }, { timeout: 10000, message: 'the address names Quest' });
      await stillHere(page, 'Quest');
      // `html { scroll-behavior: smooth }`: wait for the scroll to arrive.
      await page.waitFor(function () {
        var r = document.getElementById('home-quest').getBoundingClientRect();
        return window.scrollY > 0 && r.top >= -2 && r.top < window.innerHeight;
      }, { timeout: 10000, message: 'scrolled to the Quest section' });
      assert.deepEqual(realErrors(page), []);
    } finally { await page.close(); }
  });

  await t.test('SAME PAGE: the safety net — a link the page reads only at load reloads there; another page still loads', async () => {
    const page = await open('progress.html');
    try {
      await page.waitFor(function () { return !!document.querySelector('#root .track-tabbar'); }, { timeout: 60000, message: 'the Schedule mounted' });
      await page.evaluate(MARK);
      await page.evaluate(function () { setTimeout(function () { window.TrackPageNav.go('progress.html?goal=g-1#progress'); }, 0); return true; });
      await page.waitFor(function () { return window.__noReload === undefined && location.search === '?goal=g-1' && location.hash === '#progress'; },
        { timeout: 30000, message: 'reloaded at ?goal=g-1#progress' });
      await page.waitFor(function () { return !!document.getElementById('tsr-btn'); }, { timeout: 60000, message: 'remounted' });

      await page.evaluate(MARK);
      await page.evaluate(function () { setTimeout(function () { window.TrackPageNav.go('documentations.html?page=p-2'); }, 0); return true; });
      await page.waitFor(function () { return window.__noReload === undefined && /\/documentations\.html$/.test(location.pathname); },
        { timeout: 30000, message: 'Documentations loaded' });
    } finally { await page.close(); }
  });
});
