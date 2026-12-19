#!/usr/bin/env node
/* ── tests/run.js ──────────────────────────────────────────────────────────
   The one command:

       node tests/run.js

   Runs each offline suite once per timezone, then the browser suite once.
   Exits non-zero if anything fails.

   Why the timezone sweep is the default and not an extra: calendar-core.js
   exists to turn instants into LOCAL calendar days, and schema.js stamps a new
   slot with one. The usual way to get that wrong — toISOString().split('T')[0]
   — is completely invisible when the machine runs in UTC. UTC+14 and UTC-11 are
   the two ends that catch it; the others are ordinary zones and a half-hour
   offset.

   Options:
     --offline     skip the browser suite
     --tz=A,B      run the offline suite under these zones instead
     --help

   No dependencies, no package.json, no runner config — node:test and
   node:child_process only. See AGENTS.md, "Current Architecture".
*/
'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { Browser } = require('./lib/cdp.js');

const HERE = __dirname;

// UTC+14 and UTC-11 are the extremes a local-day bug shows up at; Los Angeles
// adds DST transitions and Kathmandu a :45 offset.
const DEFAULT_ZONES = ['UTC', 'Pacific/Kiritimati', 'Pacific/Midway', 'America/Los_Angeles', 'Asia/Kathmandu'];

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(require('node:fs').readFileSync(__filename, 'utf8').split('*/')[0].replace(/^\/\* ?/, ''));
  process.exit(0);
}
const offlineOnly = args.includes('--offline');
const tzArg = args.find(a => a.startsWith('--tz='));
const zones = tzArg ? tzArg.slice('--tz='.length).split(',').filter(Boolean) : DEFAULT_ZONES;

const results = [];

function run(label, file, env) {
  process.stdout.write('\n── ' + label + ' ' + '─'.repeat(Math.max(0, 60 - label.length)) + '\n');
  const r = spawnSync(process.execPath, ['--test', path.join(HERE, file)], {
    stdio: 'inherit',
    env: Object.assign({}, process.env, env || {})
  });
  const ok = r.status === 0;
  results.push({ label, ok });
  return ok;
}

// These sweep every zone: calendar-core.js turns instants into local days,
// schema.js stamps createdAt with one, and notes-core.js names a stored day's
// weekday. Any of them can regress to a UTC day invisibly on a machine running
// in UTC. note-to-self-core.js holds no date code itself (its suite says so
// structurally), but three of its four lists are calendar-core.js's
// buildDaySchedule, run for real there — so it sweeps with the calendar.
const OFFLINE_FILES = ['calendar-core.test.js', 'schema.test.js', 'notes-core.test.js',
  'note-to-self-core.test.js'];

// Swept once, not per zone: true-storage-core.js, source-dump-core.js,
// graph-layout.js, doc-table-core.js, schedule-paste-core.js, quest-core.js,
// milestone-core.js, viewport.js, journey-core.js, strat-core.js and the cdp
// cleanup path hold no date code at all, so five runs would cost five times as long and prove
// exactly the same thing. (journey-core.js's one date-shaped job, the heading a
// Journey day starts with, is notes-core.js's journeyDayLabel, which IS swept;
// its suite asserts the module constructs no Date.) Four of them have to earn their place here rather than merely claiming
// it — schedule-paste-core.js reads DAYS, quest-core.js expires a routine tick
// at the end of one, source-dump-core.js stamps a new entry's createdAt, and
// milestone-core.js decides whether a milestone is late — so each suite carries
// a structural case asserting its file constructs no Date. All four take the
// day as a PARAMETER: all weekday-to-calendar-day resolution lives in
// calendar-core.js, which is swept, and the local day for a routine tick, a new
// entry or a lateness check is computed by the page. milestone-core.js counts
// the days between two of them with integer arithmetic, never a Date.
// strat-core.js stamps a STRAT's createdAt and updatedAt, so it carries the
// same structural case: the page passes `now` in.
// goal-core.js likewise receives every new id and timestamp from the caller;
// its structural case rejects both date code and id minting. project-core.js
// is handed a move's `updatedAt` as `now` for the same reason. mm-tree-core.js
// needs no time at all — a move stamps nothing — and its structural case says
// so.
// kolb-core.js is handed a Kolb's `day` and a draft's `now`, and receives
// every new id through `mint`; its structural case rejects date code and id
// minting both.
// files-core.js (the FILES tab's records) is handed every id and `now`; its
// structural case rejects date code, id minting and storage alike.
// file-store.js reads the clock only as milliseconds (Google's access expiry,
// retry backoff) and never forms a calendar day, so a zone changes nothing.
// search-core.js (Universal Search's index) only copies the day strings it is
// given into a label or a month folder — "2026-03" is the stored day's first
// seven characters, never a Date — and its structural case rejects date code,
// id minting and storage.
// review-core.js (the level chart and Home's "This week") is given the week's
// seven days and today; a day's distance is milestone-core.js's dayDiff,
// integer arithmetic on the string. Its structural case rejects date code.
const UNSWEPT_FILES = ['true-storage-core.test.js', 'source-dump-core.test.js', 'graph-layout.test.js',
  'doc-table-core.test.js', 'schedule-paste-core.test.js', 'quest-core.test.js', 'milestone-core.test.js',
  'goal-core.test.js', 'project-core.test.js', 'viewport.test.js', 'journey-core.test.js', 'strat-core.test.js',
  'mm-tree-core.test.js', 'kolb-core.test.js', 'files-core.test.js', 'canvas-core.test.js', 'file-store.test.js', 'cdp-cleanup.test.js',
  'search-core.test.js', 'review-core.test.js'];

for (const tz of zones)
  for (const file of OFFLINE_FILES)
    run(file.replace(/\.test\.js$/, '') + '  TZ=' + tz, file, { TZ: tz });

for (const file of UNSWEPT_FILES)
  run(file.replace(/\.test\.js$/, '') + '  (no date code — one run)', file);

if (offlineOnly) {
  console.log('\n(browser suite skipped: --offline)');
} else if (!Browser.available()) {
  // A skip is not a pass. Say so loudly and fail, so a green run always means
  // the browser layer actually ran.
  console.error('\n!! No Chrome found — the browser suite did NOT run.');
  console.error('   Install Google Chrome or Chromium, set CHROME_PATH, or pass --offline');
  results.push({ label: 'browser (not run)', ok: false });
} else {
  run('Firebase conflict banner (headless Chrome, synthetic cloud)', 'firebase-sync.test.js');
  run('browser (headless Chrome via CDP)', 'browser.test.js');
  run('Universal Search (headless Chrome via CDP)', 'search-browser.test.js');
  run('Same-page links in place (headless Chrome via CDP)', 'page-nav-browser.test.js');
}

const failed = results.filter(r => !r.ok);
console.log('\n' + '='.repeat(64));
results.forEach(r => console.log((r.ok ? '  pass  ' : '  FAIL  ') + r.label));
console.log('='.repeat(64));
console.log(failed.length ? failed.length + ' of ' + results.length + ' suites failed'
  : 'all ' + results.length + ' suites passed');
process.exit(failed.length ? 1 : 0);
