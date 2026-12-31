# Track — Verification Log

The **evidence record** for completed work: what was run, on what, what failed first, and
what was explicitly not covered. This file was split out of `AGENTS.md` on 2026-09-12,
verbatim and without deletion, because it had grown to 174KB — two thirds of a file that is
loaded into every agent session, including sessions that never touch the code it describes.

Read this file when you need it, not by default:

- auditing a claim about what was verified, or when, or against which baseline
- picking up work in an area whose entry records a defect, a lesson, or a known gap
- checking whether something is genuinely covered by a test or only by code reading

**The durable lessons are not here.** The rules these entries taught — about fail-first
evidence, doctored baselines, reading a failure message, and this machine's test
environment — live in `docs/TESTING-LESSONS.md` (in `AGENTS.md` under "Testing Lessons"
until 2026-11-10, which now keeps only the five that must stay in context). What remains
here is the evidence behind them.

Entries are **append-only**; never rewrite or delete one, because the point of an entry is
that it recorded what was true when the work was done. Order is broadly chronological
(2026-08-05 → 2026-09-07); the final three entries sit out of order because they were
appended after the ones above them. Add a new entry at the end.

A new entry belongs here. It belongs in `AGENTS.md` **only** if it changed a durable
operating rule, an invariant, or a required command — in which case the rule goes there and
the evidence still comes here.

---

## Current Verification Baseline

As of 2026-08-05:

- `theme.js`, `storage-guard.js`, `firebase-sync.js`, and `notes-widget.js` passed `node --check`.
- The `localStorage` quota guard passed 43 headless assertions against a synthetic slot: all five pages mount with `window.TrackStorage` present; with the real quota exhausted, `TrackStorage.saveDB` returns `false`, the banner appears, the stored `track_db` stays byte-identical and still parses, no false `track_db_pending` is written, no React root is torn down, and the workspace survives freeing the quota and reloading. The banner is hidden under print media. A further 9 assertions confirmed the guard composes with `firebase-sync.js`'s `Storage.prototype.setItem` patch rather than replacing or bypassing it, and that a non-quota error is rethrown.
- Not verified for the quota guard: the signed-in Firebase write path, which needs a live account. The reasoning there is structural — `firebase-sync.js` calls `_origSet` before its dirty-tracking lines, so a quota throw cannot arm an upload.
- Home, Progress, KS02, Documentations, and Notifications loaded in headless Chrome with a seeded synthetic slot; every React root non-empty, no white screen, no page errors beyond the expected Tailwind/Babel CDN warnings.
- Firebase reached the authentication overlay and the offline "Skip" path left the sync code inert (`TrackSync.getStatus().state === 'signed-out'`, no banner, no Firestore requests).
- `window.TrackSync.selfTest()` passed in-browser across four configurations (auto/gzip, forced raw, and both at a 64-byte chunk size to force multi-chunk).
- The codec round-tripped synthetic ASCII, Thai combining marks, CJK, astral-plane emoji, a 300 KB base64 data-URI, and empty input, in gzip and raw mode, at 700,000-byte and 64-byte chunk sizes. Flipped bytes, truncation, empty chunks, extra bytes, wrong length, wrong checksum, and unknown encodings were all refused rather than partially applied.
- The sync write/read paths were driven against an in-memory Firestore double: legacy→v2 migration with a one-time `backup/v1`, fresh-account first write, local-newer push, a 2.67 MB payload splitting into 4 chunks and round-tripping exactly, stale chunk deletion on shrink, a wrong-generation chunk refused without touching `localStorage`, a rejected write leaving `track_db_ts` unchanged with a visible error banner, a genuine remote change applied with the reload banner, and a remote change arriving during unsent local edits raising the conflict banner without clobbering the local copy and without auto-pushing past the debounce (verified by commit count, including further edits made while the banner was up).

- Permanent-vs-transient sync failure passed 33 headless assertions against the same double, with the `blob` and `backup` subcollections rejecting `permission-denied`: the banner names the code and `firestore.rules` and never claims a retry, no retry timer is armed and no further attempt occurs after 7 seconds, `track_db` stays byte-identical, `track_db_ts` is not written, `track_db_pending` stays set, and the cloud keeps only the legacy document. "Retry now" makes exactly one further attempt; once the double stops rejecting, the same button completes the legacy→v2 migration with `backup/v1` holding the pre-migration payload. An `unavailable` rejection still says "Retrying…", still arms the 5-second timer, and still retries on its own.

Not verified: behavior against the live Firebase project, which needs `firestore.rules` published in the console and explicit user authorization. Real multi-device and touch interaction were not exercised.

This is a render-plus-sync-logic baseline, not proof of full behavioral correctness.

### Repeatable from 2026-08-06

Everything in this section that is not `node tests/run.js` was run once and cannot be re-run. The committed suite is the reproducible part:

```bash
node tests/run.js
```

132 offline cases per timezone (80 calendar and 52 schema) under five timezones (UTC,
UTC+14, UTC-11, America/Los_Angeles, Asia/Kathmandu), plus 131 headless-Chrome
subtests, across 13 suites. On 2026-08-22 a full run on an idle machine passed all
13 suites, the TOUCH sidebar cases (browser 125-131) included — they were the test
half of a feature written before its implementation, and both halves are now in the
working tree. A run overlapping another session's suite on the same machine lost
cases 123-131 to `CDP connection closed`; they passed on the idle re-run, so treat
a browser-layer failure as a resource symptom until the machine is confirmed quiet.
The original two
`sir-ks02.html` regression cases were confirmed to **fail** against the pre-fix page
served through `TRACK_TEST_ROOT`. The cross-tab active-slot, ambiguous-slot-identity,
malformed recursive-goal, and dangling-writer cases added on 2026-08-10 were also
recorded failing first.

### Hardened `track_db` readers (2026-08-08, extended 2026-08-10)

- Repeatable browser cases cover every reader surface. Invalid JSON, unsafe root/slot
  kinds, missing or duplicate slot ids, wrong canonical kinds/items, and malformed
  recursive goal shapes block while the original bytes remain untouched. A dangling
  `activeSlotId` and semantic date/time flaws warn and stay editable.
- The banner offers the exact raw bytes, a missing key and healthy database remain quiet,
  and the notes widget cannot bootstrap over damaged data.
- Repeatable cases also cover nonempty legacy-slot normalization, cross-tab active-slot
  switches in Progress and KS02, Progress realigning a dangling pointer to the slot it
  displays, legacy global notes surviving a refused adoption, and Documentations reporting
  a refused empty-slot bootstrap rather than claiming a phantom workspace.
- Not covered: a **real** legacy `{progress, ks02}` install. That shape is classified `ok`
  and passed through untouched so its migration IIFE still sees it; legacy paths use
  synthetic keys.

### Canonical slot schema (2026-08-08, extended 2026-08-10)

- `schema.js` passes `node --check`; `tests/schema.test.js` contributes 48 offline cases, identical under all five swept timezones.
- Six browser cases were seen failing against the pre-change pages before the fix: the four `window.TrackSchema` smoke assertions, canonical shape from every entry point (`index.html` built 13 of 21 fields), local-day `createdAt` and a collision-free id (with `Date.now` frozen, both workspaces got the identical id `slot-1786180119615`), unknown-key survival through import, refusal of a wrong-typed field (`{"goals":"hello"}` imported silently and would break the calendar on the next load), and a synthetic legacy install migrating into a complete slot (10 of 21 fields).
- The `index.html` cases were re-confirmed through a `TRACK_TEST_ROOT` scratch directory of symlinks plus the single pre-change `index.html`, with the other 20 browser cases still passing.
- Not covered: real touch hardware, the live Firebase project, and a **real** legacy install. The legacy rescue path is exercised only against synthetic pre-`track_db` localStorage keys — it runs once per user and can never run again, so that residual risk is real and is not claimed as covered.

### Choosable deadline caution period (2026-08-10)

- Eight new browser cases. The regression case — **the timeline must not mark a deadline as caution on its own due day** — was seen **failing first** against the untouched working tree: `1 !== 0` on the amber `!` count for a deadline due today with a two-day run-up, while the red due line rendered as expected. Its guard case (a run-up day still carries exactly one `!`) passed both before and after, so the fix narrows the set rather than emptying it.
- The cause was triplication: `d.date !== ds` was spelled out at two of the three call sites and forgotten at the third. It now lives once, inside `deadlinesCautionOn`, matching `deadlinesCaution` in `calendar-core.js`. `inCaution` has exactly one caller.
- The popup's inline caution picker: present in the **read** view rather than behind `Edit`, seeded to the due day, `max` capped at the due day. A pick writes `startDate` and leaves `docPageId`, `createdAt`, `date` and `time` untouched; the span readout updates in the same render. `''`, a date after the due day, and `'nonsense'` are each **refused** with `track_db` staying byte-identical, so `startDate` is never blank and never inverted. A quick-set writes the date named in its own tooltip, and `reset` returns the start to the due day.
- `progress.html?date=…&dl=<id>#schedule` opens that deadline's popup; `&dl=` naming no stored deadline opens nothing and raises no error.
- Home's `⏰` and `!` chips are `<a>` elements pointing at `progress.html?date=<due day>&dl=<id>#schedule` — the **due** day from a caution day, not the day the chip sits on.
- A Documentations caution row's text is a button that moves the block to the due day, where a page-owned deadline shows its `✎`/`✕` and the due day is not also listed as a caution.
- All eight pass both against a fresh browser and in the complete 2026-08-10 suite.
- Not covered: real touch hardware, the live Firebase project, and print output of the picker.

### Tickable deadlines (2026-08-10)

- Four new offline cases and six new browser cases. All six browser cases were seen **failing first** against the untouched working tree, and three of the four offline ones failed there too; the other offline case is a guard — it asserts `dlStart`, `dlDayCount` and `dlInCaution` are *unchanged* by a tick, so it must pass on both sides.
- The load-bearing check was run separately and is worth repeating for any future change here. A scratch `TRACK_TEST_ROOT` was built from symlinks to the repository plus **one** doctored `progress.html` with `!dlDone(d)` removed from `deadlinesCautionOn` and nothing else altered. Against it, the timeline case and the month-grid/day-panel case **failed** while the Home and Documentations cases **passed** — which is the proof that `progress.html` genuinely needs its own copy of the predicate (it does not load `calendar-core.js`) and that the per-surface assertions catch a forgotten one instead of letting it hide behind a passing sibling. Never place such a baseline copy in the repository.
- What the browser cases assert: the popup tick reaches `track_db` as `done: true` while `docPageId`, `createdAt`, `startDate`, `time` and `title` all survive, and untick leaves the span untouched; ticking clears the timeline `!` and unticking restores exactly one; ticking clears the month-grid and day-panel `!` **asserted separately**, leaving the deadline drawn on its due day with a `✓`; the day-panel checkbox writes the same field as the popup; Home shows no `.cal-sched-dl.caution` on a run-up and a `.cal-sched-dl.due.done` `<a>` with an unchanged `href` on the due day; a Documentations block shows no caution row and no `cal-doc-caution-day` cell bar, and its owning page's `Untick` button clears the flag with the record intact.
- `done` round-trips through export → import without either side naming it: the existing export case now seeds a ticked deadline, and it reached the other side on `normalizeSlot`'s unknown-key path.
- Not covered: real touch hardware, the live Firebase project, and print output.

### Movable deadline due date (2026-08-10)

- Five new browser cases and one new offline guard. **All five browser cases were seen failing first** against the untouched working tree, each timing out on `waitFor` for a `Due date` row that did not exist, while the other 68 subtests passed — including `assert.equal(saved.date, due, 'the due day itself did not move')`, which guards the read-view caution picker and must keep passing on both sides. Because the pre-change file *was* the working tree at that moment, this needed no `TRACK_TEST_ROOT` scratch directory.
- The offline case is a **guard**, and passes on both sides by design: it pins what an inverted span (`startDate > date`) actually does — `dlDayCount` returns `-1` rather than `NaN`, `dlInCaution` is false for every day so `deadlinesCaution` empties entirely, `daysBetween` returns `[]` instead of spinning, and `dlValid` is the single check standing between a draft and that state. It exists so the cost of dropping the ordering check stays visible rather than being rediscovered.
- What the browser cases assert: the row is seeded from the stored due day with `min` at the caution start; a move writes `date` while `startDate` stays put and `id`, `createdAt`, `docPageId`, `done`, `time` and `title` all survive the spread; a due day before the caution start disables Save, shows the reason, and leaves `track_db` byte-identical; a cleared due day does the same under its own message and does **not** also claim the caution start is out of order; the `!` run-up re-homes so the old due day becomes a run-up day and the deadline is drawn once on its new day; and a cross-month move re-anchors both the timeline day label and the month grid.
- The blank-date case earned its place immediately — it caught a real defect. The first implementation gated the ordering warning on `startDate > date` alone, on the reasoning that a blank date makes the comparison false. It does not: every non-empty string sorts above `''`, so both messages rendered at once. The ordering line is now gated on there being a due day at all.
- 50 further assertions were run once from a task-owned script and cannot be re-run: all five pages mount with a non-empty root, `TrackStorage.loadDB`, the notes widget (`#nw-btn`), a `signed-out` sync state and no page errors; a **year**-boundary move (2026-12-20 → 2027-01-05) keeps `startDate` on 2026-12-14 and moves the timeline to "Tuesday, January 5, 2027" and the grid to "Jan 2027"; an open day panel follows to `Jan 5` while a closed one stays closed; a `?date=` link built before the move still opens the popup on the current due day; and the moved record still passes `TC.dlValid` against the draft `documentations.html` seeds from it, with `dlDayCount` reading a positive 23 — the direct check that no inverted span reached storage.
- Not covered: real touch hardware, the live Firebase project, and print output of the new row.

### True Storage and per-pair source-dump tagging (2026-08-15)

- One new offline suite (`tests/true-storage-core.test.js`, 17 cases, run **once** rather than swept — the module holds no date code) and ten new browser cases. `schema.js` grew two rows, so the slot went from 21 to 23 fields; `tests/schema.test.js`'s hand-written CONTRACT, `tests/browser.test.js`'s copy of it, and `tests/lib/fixture.js` all had to follow, which is exactly what those hand-written lists are for.
- The **fail-first proof** is the important part, and it was run against two doctored baselines rather than one, because the failure this design prevents has two symmetrical halves. Each scratch `TRACK_TEST_ROOT` held symlinks to the repository plus **one** doctored `sir-ks02.html` whose `StorageTags` re-spelled the match at the call site instead of calling `TrackTrueStorage.storagesForLink`:
  - **Forgetting the MM half** (`t.dumpId===dump.id` alone): three cases failed — "a tag lands on its own pair and on no other" (`['ts-1']` became `['ts-1','ts-2']`), "the chip is drawn on the non-leaf S&C branch and inside a descendant node", and "a tag added from KS02 is a fresh read-modify-write" — while "the chip is drawn in the MM detail S&C tab, per pair" **passed**, because that case's seed has only one tagged storage and no second storage to bleed through. 80 of 84 subtests passed.
  - **Forgetting the dump half** (`t.mmId===link.mmId` alone): a different three failed — "a tag lands on its own pair and on no other", "the chip is drawn in the MM detail S&C tab, per pair" (`d-2:10` returned `['ts-1']` instead of `[]`), and "the chip is drawn on the non-leaf S&C branch and inside a descendant node". 81 of 84 passed.
  - The two sets **overlap but neither contains the other**, which is the whole argument for asserting negatively at each surface instead of once: the leaf S&C case catches only the dump half, the KS02 read-modify-write case catches only the MM half.
- Never place either doctored copy in the repository.
- What the browser cases assert: a storage created from `+Storage` is stored with a string id, `parentIds: []`, `tags: []` and a **local**-day `createdAt`, and survives a reload as the same record; the tree reorders siblings and **refuses** a drag onto a non-sibling; a tag written from True Storage appears in KS02 under its own MM and nowhere else, across two dumps and two MMs; the same chip appears in the leaf card, the leaf S&C tab, the non-leaf S&C branch and `DescendantSCNode`, each asserted separately; a tag added from the KS02 picker preserves a storage written by another writer between mount and click, which is the read-modify-write proof; a tag row expands, collapses, and links to `sir-ks02.html?dump=…&mm=…#ks03`; the single link is set, replaced, and cleared back to **no key at all**; the explanation is written on SAVE and not by typing; and `?storage=` / `?dump=` naming nothing open nothing and raise no error.
- `trueStorages` and `trueStoragePos` were added to the sentinel set in "KS02 writes no key it does not own", so an ordinary KS02 edit is asserted to leave both byte-identical.
- Export → import carries both fields, including a tag's `(dumpId, mmId)` pair and a storage's `parentIds`.
- Not covered: real touch hardware (the storage canvas's drag/pinch path and the tree's `⇅` handle were exercised only through synthetic events or not at all), the live Firebase project, and print output.

### Parent-cycle guards and the shared canvas layout (2026-08-15)

- One new offline suite (`tests/graph-layout.test.js`, 21 cases, run **once** — no date code)
  and eight new browser cases. The suite went from 13 to 14 registered suites; all 14 pass.
- The **fail-first proof for A1 is the extraction order**, and it is worth repeating for any
  future change here. `graph-layout.js` was created as a **verbatim** move of
  `sir-ks02.html:333-485` with the bug still in it, both pages were reduced to one-line
  delegates, and only then was the suite written and run. Result at that moment: **19 cases, 12
  passed, 7 failed**, and the split was exactly the predicted one — every acyclic case (single
  root, tree, diamond, disconnected components, dangling parent, custom radii) passed, which is
  what proves the extraction was faithful, while all **6** root-reachable cycle cases died with
  `RangeError: Maximum call stack size exceeded` inside `leafCount`. (The 7th failure was a
  defect in the test, not the product — see the test-authoring note below.) The guards were added
  afterwards; the suite is 21 cases now and all pass. Extracting first and guarding second is
  what made one run prove both things at once.
- One case passed on **both** sides and was expected to: a *pure* cycle with no root. Such a
  component has `roots.length === 0`, so the walk never starts and the crash never happens. Only
  a cycle **reachable from a root** enters the recursion. A test seeded with a rootless cycle
  proves nothing about this bug.
- The A1 **page-level** cases were proven separately, against a `TRACK_TEST_ROOT` scratch
  directory of symlinks to the repository plus **one** doctored `graph-layout.js` with
  `inProgress` and the `path.has(id)` guard removed and nothing else altered. Never place such a
  baseline copy in the repository.
- A2 was seen failing against the untouched working tree: `a cycle does not hang a non-leaf MM's
  S&C tab` timed out after 15s on the cyclic descendant walk, independently of the canvas.
- A3 was seen failing the same way, but only after a **test** defect was fixed first: the case
  looked for the create-title input without clicking `+ title`, so it timed out on the wrong
  step and would have "proved" the bug for the wrong reason. Its sibling guard case — a
  sub-title under an *untagged* dump leaves `trueStorages` byte-identical — passed on both
  sides by design, and is what pins `repointDump`'s same-reference short-circuit.
- Three test-authoring defects were caught in this task's own cases, all of the C-class kind
  worth naming: `applyRepulsion` was asserted to separate exactly coincident nodes (it cannot —
  identical coordinates give the push no direction, which is why the rootless-cycle catch-all
  now fans its leftovers instead of stacking them); the `+ title` interaction above; and a
  child asserted to inherit one mmLink when the fixture seeds two. In each case the product
  finding held and the assertion about it did not.
- Behaviour changed deliberately, beyond "does not crash": `getDescendants` gaining a `visited`
  set also **de-duplicates** a diamond descendant, which was previously pushed once per path and
  rendered duplicate S&C blocks. DFS pre-order is preserved, so S&C block ordering does not
  shift.
- Scope correction worth carrying forward: `TagPicker.renderEntry` and the downward dump walks
  were guarded for consistency, **not** against a reachable crash. `parentId` is singular, so a
  dump in a cycle is nobody's descendant and no root reaches it. Only the upward walk
  (`dumpPathTo`) is genuinely exposed, and nothing in the current UI creates such a cycle at
  all. The browser case asserts the unreachability explicitly, so a future re-parenting feature
  trips it instead of shipping a hang.
- Not covered: real touch hardware, the live Firebase project, and print output. Cycle
  *prevention* is deliberately not implemented — see NOTES Proposal 14.

### Day-note and deadline schedule blocks (2026-08-19)

- 16 new offline cases (`tests/calendar-core.test.js` and `tests/schema.test.js` go from 104
  to 120, swept under all five timezones) and 12 new browser cases. No `SLOT_FIELDS` row was
  added — the slot stays at **23** fields — so the hand-written CONTRACT lists and
  `tests/lib/fixture.js` needed no change, which is itself asserted.
- **Two of the offline cases are guards and pass on both sides by design.** One pins that a
  timed note with no `blockDuration` still yields the pre-field shape (`duration` 30 and a
  `metaLabel`, claiming no duration the user never entered); the other pins that adding a
  block changes neither the due list, nor the caution run-up, nor the `done` suppression, on
  any of the three days of a span. If either ever fails, the feature has stopped being
  additive.
- The **fail-first proof** was run against two doctored `TRACK_TEST_ROOT` roots, each holding
  symlinks to the repository plus **one** doctored file, because the failure this design
  prevents has two asymmetric halves:
  - `calendar-core.js` with the deadline span **re-spelled at the call site**
    (`{ time: d.time, duration: d.blockDuration }`, i.e. anchored to the wrong end) — the Home
    and Documentations cases fail while the Progress one passes, because Progress reads its
    own copy.
  - `progress.html` with the `noteTimed` guard **dropped from its copy** of
    `noteBlockDuration` — only `an untimed note carrying a stray blockDuration is still not on
    the grid` fails, while Home and Documentations pass.
  The two failure sets are disjoint, which is the whole argument for asserting each surface
  separately rather than once. Never place either doctored copy in the repository.
- **That second case exists because the first attempt at the proof failed to prove anything:**
  the doctored `progress.html` passed all 113 cases. The panel test seeds an untimed note with
  *no* `blockDuration`, so the doctored line is never reached — dropping the guard only shows
  up when a stray `blockDuration` is stored alongside a missing `time`, which is exactly what
  `documentations.html` can leave behind when it clears a note's time. A case was added for
  that and seen failing. The lesson generalises: a guard-clause test has to seed the state the
  guard is guarding *against*, or it passes on both sides and proves nothing.
- Behaviour deliberately **differs** between the two copies and is asserted that way: an
  unscheduled *timed* note is a point marker on Progress and a block on the read-only
  surfaces. Each keeps its own pre-existing behaviour; that is the invariant, not sameness.
- Drag and resize were verified from a **task-owned script**, not the suite — the committed
  suite has never simulated a drag, and adding one here would have been a new and fragile
  precedent. Confirmed by that script: a deadline block's vertical drag writes `blockTime`
  and leaves `date`, `time` and `startDate` byte-identical; its horizontal drag changes
  nothing; a note block's drag writes `time`. These cannot be re-run from `node tests/run.js`.
- Not covered: real touch hardware (the long-press-to-resize path on the new blocks was
  written to match the existing three kinds but exercised only through synthetic events),
  the live Firebase project, and print output of the new blocks and panel.

**Superseded on 2026-08-21** — blocks became automatic, the popup became one flat list, and
work became schedulable on any day. The entry above is kept because its *method* still
applies; its behavioural claims do not. See the next section.

### Blocks by default, on any day, from a flat popup (2026-08-22)

- The slot stays at **23** fields — `blockOff`, `blockDate` and a part's `date` are item-level
  keys inside two existing list fields — so the hand-written CONTRACT lists in
  `tests/schema.test.js`, `tests/browser.test.js` and `tests/lib/fixture.js` needed no change,
  which the normalize case asserts. Offline cases go from 120 to **131** (swept under all five
  timezones, identical results); the browser cases this task owns go from 113 to **119**, all
  passing. (The file also gained seven TOUCH sidebar cases from separate, in-flight work while
  this task was running; they fail because their feature is not built yet — see the repeatable
  baseline above.)
- **Fail-first evidence, part one: the eight reversed cases.** The working tree *was* the
  pre-change file, so no scratch directory was needed. The new offline semantics were written
  first and run against the untouched implementation: `tests/calendar-core.test.js` reported
  **13 of 79 failing** and `tests/schema.test.js` **1 of 52**, and the browser suite **8 of
  113**. Every guard case passed on both sides, as it must — the blockTime anchor, the midnight
  clip, `itemParts` tolerance, overlap layout, origin filtering, and the due-list/caution-run-up
  invariance case (extended here to cover `blockDate` and `blockOff` as well).
- **Fail-first evidence, part two: two doctored baselines, and their failure sets are
  DISJOINT.** Each `TRACK_TEST_ROOT` scratch directory held symlinks to the repository plus
  **one** doctored file whose `blockDay` ignored `blockDate` (`item => item.date`):
  - doctored **`calendar-core.js`** → `HOME: a block moved to another day` and
    `DOCUMENTATIONS refuses the same edit` failed; both PROGRESS cases passed.
  - doctored **`progress.html`** → `PROGRESS: blockDate draws the run-up on a caution day` and
    `PROGRESS refuses a caution period that would strand placed prep` failed; both read-only
    surfaces passed.

  Neither set contains the other, which is the whole argument for asserting each surface
  separately rather than once. Never place either doctored copy in the repository.
- **A defect in this task's own test, caught by that second baseline and worth carrying
  forward.** `PROGRESS: blockDate draws the run-up on a caution day` first asserted only the
  block **ids**, times and heights — and it **passed against the doctored file**. The week view
  has all seven columns in the DOM at once, so a block drawn on the wrong day is still in the
  list with the right id and the right hour; only the *column* distinguishes a moved block from
  an unmoved one. `data-block-day` was added to the rendered block and the case now asserts it.
  The lesson generalises and is the same one the 2026-08-19 entry records in a different shape:
  a case that cannot fail against the bug it names proves nothing, and the only reliable way to
  find that out is to run it against the bug.
- What the new browser cases assert, beyond the reversals: an item with **no block keys at all**
  is on the grid at 60 minutes on each of the three surfaces, with nothing written to storage;
  an untimed note blocks at **08:00** and never gains a `time` key; a timed note keeps its
  marker **and** its block, and a `blockOff` item keeps its marker and its due line while
  leaving the grid; `remove from schedule` writes `blockOff: true` and **deletes nothing**, so
  `＋ add block back` restores the stored length and anchor; the popup has **no**
  `data-dln-group` and lists rows flat in date-then-time order with each row showing its own
  date; a task added with a chosen day lands on that day, and a day outside a deadline's caution
  window disables `Add`, shows the reason and writes nothing when clicked anyway; and both
  refuse-to-strand cases assert the **Cancel path** — Save disabled, the offending day named,
  `track_db` byte-identical after clicking Save regardless.
- Export → import carries `blockOff`, `blockDate` and a part's own `date` on `normalizeSlot`'s
  unknown-key path, with neither side naming them.
- **Not covered, and weaker than the rest.** Drag was *not* re-verified for this change: the
  committed suite still simulates no drag, and the 2026-08-19 task-owned script that did cannot
  be re-run. So the new drag behaviour — a note block writing `blockDate`/`blockTime` instead of
  `date`/`time`, a part writing its own `date`, and a deadline ghost **clamped** to the caution
  window rather than pinned to its column — rests on code reading alone. That is the largest
  gap in this entry and it is a real one. Also not covered: real touch hardware, the live
  Firebase project, and print output.

### A full-screen sidebar, and tree drag by finger (2026-08-22)

- **No data-contract change at all.** The touch path calls the same three mutators the mouse
  path does — `nestPage`, `arrangePage`, `promotePageToRoot` — so the `docDescendantIds` cycle
  refusal and the splice logic keep one definition and cannot drift between pointer kinds. The
  slot stays at **23** fields, nothing was added to `SLOT_FIELDS`, and the new state
  (`sidebarFull`, the drag ref) is ephemeral and never reaches `track_db`. This adds **7**
  browser subtests; the offline suites are untouched and pass identically under all five
  timezones. All 13 suites passed on 2026-08-22.
- `styles.css` changed, so its `?v=4` went to `?v=5` in **all five** pages.
- **The fail-first evidence took two runs, and the first one was worthless — that is the part
  worth carrying forward.** All seven new cases were written against the untouched tree and all
  seven failed, which looked like proof and was not: every one died on the *same* message,
  `waitFor timed out — the sidebar page tree (with data-doc-row hooks)`. They were failing
  because a test hook did not exist yet, not because of the behaviour each names. The fix was to
  land the **hooks alone** as their own step — `data-doc-row`, `data-doc-handle`,
  `data-doc-root-drop`, and nothing else — and re-run. Only then did the failures become real:
  - `TOUCH: the nest handle …` → `the touch nest being saved`
  - `TOUCH: the arrange handle …` → `the touch arrange being saved`
  - `the handles are reachable …` → `a @media (hover: none) rule shows the row action cluster`
  - `the sidebar expands to full screen …` → `Cannot read properties of null (reading 'click')`

  This is the same lesson as the 2026-08-18 Supporting Actions case and the 2026-08-19
  guard-clause case, in a third shape: **read the failure message, never the pass/fail.** Seven
  identical messages are a signal that the cases are all blocked on one missing thing upstream
  of what they test.
- **Two of the seven are guards, not evidence, and they passed on both sides by design.**
  `a drag into the page's own subtree is refused` and `touchcancel abandons the drag` both
  assert `track_db` is byte-identical — which is trivially true when touch does nothing at all.
  They only became meaningful once the drag worked. `GUARD: the desktop mouse drag still nests
  and arranges` is the genuine both-sides guard: it **passed** the moment the hooks landed,
  which is what proved the hooks were right and the HTML5 path intact.
- **A defect in this task's own test, caught by the suite and not by the smoke script.** The
  full-screen case ended by asserting the picked page was open via
  `/Bravo/.test(editor.textContent)`. The editor renders a page title as an `<input>`, and an
  input's value is not part of `textContent`, so the assertion read `''` and failed against a
  page that had opened correctly. It reads `input[placeholder="Untitled"].value` now. The
  task-owned smoke script missed this because it never made that assertion — a narrower check
  passing is not evidence that a broader one will.
- **Two product defects were found by code reading before any test ran, and both would have
  shipped silently.** (1) `.docs-sidebar-full` is a single class, which *ties* the Tailwind
  utilities it has to beat on the same element (`w-60`, `p-2`, `bg-gray-900/60`, `border-r`) —
  and Tailwind's CDN injects its `<style>` into `<head>` **after** this file's `<link>`, so a tie
  goes to Tailwind and the "full screen" panel would have stayed 240px wide. The selector is
  `.docs-sidebar.docs-sidebar-full`. Any future rule in this file that overrides a Tailwind
  utility on the same element needs the same doubling. (2) React 18 registers `touchstart` at its
  root as **passive**, so a `preventDefault()` in `onTouchStart` is ignored and only logs an
  intervention. Stopping the browser's pan is `touch-action: none` on `.doc-row-handle`, which is
  declarative and applies before the first event; the `touchmove` listener is registered by hand
  with `{ passive: false }`, so `preventDefault` genuinely works there.
- Listeners are attached **imperatively inside the touchstart handler**, not from a `useEffect`
  on the drag state. An effect does not run until React has re-rendered, so a fast flick — and
  any synchronous test — would lose every `touchmove` that arrived first.
- Near-edge auto-scroll is stepped by `requestAnimationFrame`, not by `touchmove`: a finger held
  still at the edge fires no further move events, so scrolling from the move handler alone stalls
  after one nudge. The drop target is recomputed on each frame because rows slide under a
  stationary finger.
- **Reverted on request, and deliberately not to be "fixed" back.** The narrow sidebar's row
  cluster was first given 44px targets under `@media (hover: none)`, which forced the row to
  `flex-wrap` and put the buttons on a second line — five 44px targets need 220px in a 240px
  column. That doubled the height of every page row on a phone, and the user asked for the
  original one-line layout back. The cluster is therefore **visible but not enlarged** there;
  `⛶` and the "Pages" `＋` keep 44px because each is alone on its row. The 44px row targets live
  only in `.docs-sidebar-full`, whose rule is a separate block *outside* the media query — check
  that separation before touching either, since they look like one concern and are not.
- **Not covered, and weaker than the rest.** The cases synthesise `TouchEvent`s from inside the
  page, exactly as the true-storage case synthesises a `DataTransfer`. That exercises the handler
  logic and **not** real hardware: browser gesture arbitration, scroll interception, momentum,
  and iOS/iPadOS Safari's own behaviour are all still unverified, as is the near-edge auto-scroll
  and the `@media (hover: none)` layout (headless Chrome reports `hover: hover`, so only the
  *existence* of that rule is asserted, never its effect). A real iPhone and iPad pass is still
  owed and is the point of the change, so it is the largest gap here. Also not covered: the live
  Firebase project, and print output.
- **Environment note, again.** A full run reported one failure in the malformed-`track_db`
  section (`progress.html mounting` timeout) — the contention symptom the 2026-08-18 entry
  already describes. Confirm on an idle machine before believing any browser-layer failure, and
  kill leftover Chrome by explicit PID: a `pkill -f "user-data-dir=/tmp/track-cdp-"` matches its
  own shell's command line and kills the caller.

Not covered by the suite, and still requiring manual checks: touch and drag interaction on real
hardware, the signed-in Firebase path, real multi-device behaviour, print output, and most of the
UI.

### A typed due date on both compose forms (2026-08-22)

- The slot stays at **23** fields — nothing here is a new key, only a new authoring path for
  `date` — so the hand-written CONTRACT lists in `tests/schema.test.js`, `tests/browser.test.js`
  and `tests/lib/fixture.js` needed no change. Offline cases go from 131 to **132** (calendar-core
  79 → 80, swept under all five timezones with identical results); browser subtests go from 126 to
  **131**. `node tests/run.js`: all 13 suites pass.
- **Fail-first, offline.** `TC.dlDraftValid` is new, so the case was run against a scratch
  directory holding a pre-change `calendar-core.js` and a REAL copy of `tests/` — a symlinked
  `tests/` is useless here, because `require`/`__dirname` resolve through the realpath and quietly
  load the repository's own module instead. That cost one wasted run reporting a false pass, and
  `--preserve-symlinks` did not fix it. Against the true baseline: **2 of 80 failed** — the new
  case (`TC.dlDraftValid is not a function`) and `module surface`, which is what the hand-written
  export list is for.
- **Fail-first, browser: two doctored baselines, and their failure sets are DISJOINT.** Each
  `TRACK_TEST_ROOT` held symlinks to the repository plus **one** file with the feature reversed:
  - doctored **`progress.html`** → cases 36 and 37 (`the Schedule composer files a deadline on a
    TYPED due day`, `… refuses a due day before the caution start`) failed; **129 passed**,
    including both Documentations cases.
  - doctored **`documentations.html`** → cases 38 and 39 failed, the mirror pair; **129 passed**,
    including both Progress cases.

  Neither set contains the other. `progress.html` does not load `calendar-core.js` and carries its
  own `dlDraftValid`, so one assertion per surface is the only thing that catches a forgotten copy.
  Never place either doctored file in the repository.
- Case 40, `editing an existing deadline still takes its day from the record`, is a **scope guard**
  and passed against both baselines by design: it pins that the Documentations edit form shows one
  date field, not two, so a later change that adds a due date there without the stranding refusal
  trips this case instead of shipping.
- What the cases assert beyond that: the composer's due field is seeded from the cell it was
  launched from and `min`-capped at the caution start; a typed day reaches `track_db` while
  `startDate` stays where it was; and an inverted span disables the button, shows the reason, and
  leaves `track_db` **byte-identical** after clicking it anyway — the Cancel path, which is the one
  that matters.
- **Environment note, and it repeated the 2026-08-18 lesson exactly.** One full run reported nine
  failures — cases 123 to 131, all `CDP connection closed` or a 30s `waitFor` timeout — while
  another Claude session was running the whole suite on the same machine. Every one passed on an
  idle re-run. Before trusting a browser-layer failure, check
  `ps -eo cmd | grep browser.test.js` and `pgrep -fc "user-data-dir=/tmp/track-cdp-"`.
- Not covered, as ever: real touch hardware, the live Firebase project, and print output. The
  composer's date field was not exercised by hand.

### Hand-picked caution days (2026-08-22)

- The slot stays at **23** fields — `cautionDates` is an item-level key inside the existing
  `deadlines` list — so the hand-written CONTRACT lists in `tests/schema.test.js`,
  `tests/browser.test.js` and `tests/lib/fixture.js` needed no change, which the normalize case
  asserts. Offline cases go 132 → **140** (calendar-core 80 → 86, schema 52 → 54) under all five
  timezones with identical results; browser subtests go 131 → **136**. All 13 suites pass.
- **Fail-first: two doctored baselines, and their failure sets are exactly DISJOINT — zero
  overlap.** Each `TRACK_TEST_ROOT` directory held symlinks to the repository, a REAL copy of
  `tests/`, and **one** doctored file whose `dlCautionDays` ignored `cautionDates` and read only
  the legacy span:
  - doctored **`calendar-core.js`** → **5** failures, all on read-only surfaces (Documentations
    cell bars, Home chips, the Documentations caution row, and both the HOME and DOCUMENTATIONS
    gap cases). All eleven Progress caution cases passed.
  - doctored **`progress.html`** → **11** failures, all on Progress (timeline run-up, picker,
    quick-set, `clear all`, un-pick refusal, migration, both tick cases, both due-day-move cases,
    the Progress gap case). All five Home/Documentations cases passed.

  This is the cleanest instance of the per-surface argument this repository has produced, and it
  is the direct proof that `progress.html` needs its own copy. Never place either doctored file
  in the repository.
- **A real product defect the browser cases caught and code reading missed.**
  `dlStrandedBlockDays` read block days off the **stored** record. A deadline with no `blockDate`
  has its block on its own `date`, so the block MOVES WITH a due-day change and cannot be
  stranded by one — but the check compared the old block day against the new window, reported it
  orphaned, and refused every due-day move of an un-anchored deadline. That is the default shape
  of every deadline. Both copies now build a probe carrying the proposed `date` before reading
  `blockDay`/`partDay`, and an offline case pins it. **Generalise this:** when a helper takes a
  PROPOSED change, everything it derives has to be derived from the proposal, not half from the
  proposal and half from the stored record.
- **Three test defects, each found by reading the failure MESSAGE rather than the pass/fail.**
  (1) The migration case seeded its second load with `db:` instead of `raw:`; the value was
  already a serialised `track_db` string, so it was stringified twice and the byte comparison
  failed on encoding rather than on the migration. (2) The new due-day cell was titled
  `Due day — …`, and three existing cases count `!` marks with `[title^="Due "]`; the popup cell
  was counted as a second mark on the day underneath. The PRODUCT tooltip was changed, not the
  selectors, because the picker is what arrived. (3) The picker is also a `.grid.grid-cols-7` and
  renders BEFORE the month grid, so every bare month-grid selector read the picker's header;
  they now carry `:not([data-dl-caution-cal])`. **Any new UI that reuses a generic class or a
  tooltip prefix an existing case selects on will silently break that case — check both before
  adding a surface to a page the suite already reads.**
- **Not covered, and weaker than the rest.** The drag path was **not** re-verified — the
  committed suite still simulates no drag, so the nearest-allowed-day snap rests on code reading
  alone, and that is the largest gap here. Also not covered: real touch hardware, the live
  Firebase project, print output of the picker, and the multi-device window where one device has
  migrated and another has not (reasoned through the resolver's legacy branch, not tested).

### Caution days chosen from Documentations (2026-08-22)

- The slot stays at **23** fields — nothing here is a new key, only a second authoring path for
  `cautionDates` — so the hand-written CONTRACT lists in `tests/schema.test.js`,
  `tests/browser.test.js` and `tests/lib/fixture.js` needed no change. Offline cases go 140 →
  **142** (calendar-core 86 → 88), identical under all five timezones, and all 13 suites pass
  offline, with `tests/browser.test.js` reporting **149 subtests, all passing** in 11 minutes.
  `node tests/run.js` end to end: **all 14 suites pass**, against a tree unmodified for the
  duration of the run. This task
  contributes **six** of them and rewrites one existing scope guard (`SCOPE GUARD: the
  Documentations edit form still moves no due DAY` — its date half stands, its caution half was
  superseded); the rest of the growth since the last entry is separate in-flight work that was
  landing in the same file, so only this task's delta is claimed here. No JS module changed, so
  no `?v=` was bumped and `styles.css` was not touched at all.
- **Both new offline cases are GUARDS and pass on both sides by design.** One pins that
  `dlStrandedBlockDays` short-circuits on a falsy record — that is what lets ONE picker serve the
  compose and the edit form with no branch, since a deadline being composed has no prep. The
  other pins `dlWithCautionDays({date}, days)` used as a draft sanitiser. If either fails, the
  picker has stopped being able to share its code between the two forms.
- **Fail-first: two doctored baselines, and their failure sets are exactly DISJOINT — zero
  overlap.** Each `TRACK_TEST_ROOT` scratch directory held symlinks to the repository, a REAL
  copy of `tests/`, and **one** doctored file with the `dlStrandedBlockDays` gate deleted:
  - doctored **`documentations.html`** → the Documentations un-pick refusal failed; every
    Progress caution check passed.
  - doctored **`progress.html`** → two Progress checks failed (the refused un-pick, and the
    follow-on that un-picking a harmless day narrows the set rather than emptying it); every
    Documentations check passed, in both themes.

  Never place either doctored copy in the repository.
- **A false pass caught before it was believed, and worth carrying forward.** The first run
  against the doctored tree reported all-green. The `sed` that was supposed to make the harness
  read `TRACK_TEST_ROOT` had failed on an unescaped `|` in its replacement, so the script served
  the *repository* and the doctored file was never loaded. The fix was not just to repair the
  substitution but to make the script **print the root it is serving** on every run, so a
  mis-set environment variable can never again read as evidence. Generalise it: when a check is
  supposed to run against a doctored tree, have it *state which tree*, because "all passed" looks
  identical whether the bug was absent or the bug was never loaded.
- Behaviour deliberately **differs** from `progress.html` and is asserted that way: this picker
  holds its picks in the DRAFT and writes on Save, because this form has a Cancel to honour.
  A browser case asserts the Cancel path leaves `track_db` byte-identical, and that is the only
  thing making its unconfirmed `clear all` safe — a draft-level clear destroys nothing. The
  Progress picker still writes per click and still asks before clearing. Do not "make it
  uniform" without re-deciding both on purpose.
- The picker is styled with inline `var(--color-*)` theme tokens rather than Tailwind's palette,
  because this page has a light theme and `progress.html` does not. Verified from a task-owned
  script in both themes: a picked day reads at luminance contrast 179 (dark, amber on near-black)
  and 164 (light, brown on near-white), and the due day is coloured distinctly from a picked day
  in both. That script cannot be re-run from `node tests/run.js`.
- No new print rule was needed: the picker sits inside `.cal-doc-form`, which
  `body.docs-page .cal-doc-form { display: none !important }` already hides under print.
- **Environment note, and it corrects the advice the earlier entries give.** Those entries say to
  check `pgrep -fc "user-data-dir=/tmp/track-cdp-"` and re-run on an idle machine. **The process
  COUNT is not the test.** This machine accumulates orphaned Chrome and `node --test` processes
  from runs that died without cleaning up — the same leak the 2026-08-18 entry notes when
  `Browser.close()` fails with `ENOTEMPTY`. During this task it showed 20-41 Chrome processes and
  7-14 `browser.test.js` processes, which read as heavy contention and cost roughly an hour of
  waiting; `ps -eo pid,etimes,time,pcpu` then showed **every one of them at 0% CPU and 00:00:00
  cumulative CPU time**, two of them 15 hours old, with a load average of 2.06 across 12 cores.
  They were corpses, not load. The full browser suite then ran to completion beside all of them,
  149 subtests in 11 minutes with no failure and no `CDP connection closed`. Check `time`/`pcpu`
  and `/proc/loadavg`, not the count — and do not kill them by pattern, since a `pkill -f` on the
  profile string matches the calling shell. **The leak that produced those corpses was fixed on
  2026-08-25** (see "A run that cannot leak"), so a fresh accumulation now means something new is
  wrong rather than business as usual. Everything else in this note — `time`/`pcpu` over the
  count, and never `pkill -f` — still stands.
- Also learned: `node --test --test-name-pattern=<subtest>` **silently runs nothing** unless the
  pattern also matches the parent `browser suites` test. It reports `1..0` and `# pass 1`, which
  reads as a pass. Check the plan count, never the summary line.
- **Not covered, and weaker than the rest.** Drag was not re-verified, so the interaction between
  a dragged block and a newly un-picked day rests on `dlStrandedBlockDays` plus code reading.
  Also not covered: real touch hardware, the live Firebase project, and print output.

### Merged table cells, and a table pasted as text (2026-08-22)

- The slot stays at **23** fields — `merges` is an item-level key inside a block inside the
  existing `docPages` list — so the hand-written CONTRACT lists in `tests/schema.test.js`,
  `tests/browser.test.js` and `tests/lib/fixture.js` needed no change. One new offline suite,
  `tests/doc-table-core.test.js` (**42** cases), registered in `tests/run.js` and run **once**
  rather than swept: `doc-table-core.js` holds no date code, matching `true-storage-core.test.js`
  and `graph-layout.test.js`. Suites go 13 → **14**. This task adds **five** browser cases. No
  absolute browser total is quoted on purpose: another session was adding cases to
  `tests/browser.test.js` throughout this task, the file grew by 8 subtests *between* two of the
  runs below, and the two deltas are not this task's to conflate. `styles.css` was not touched —
  `colSpan`/`rowSpan` are HTML attributes and the existing `body.docs-page .doc-table td` print
  rule applies to a spanning cell unchanged — so no `?v=` was bumped except the new
  `doc-table-core.js?v=1`.
- **Fail-first, offline: two doctored baselines, and their failure sets are exactly DISJOINT —
  zero overlap.** Each scratch directory held a REAL copy of `tests/` (never a symlink — `require`
  and `__dirname` resolve through the realpath and would quietly load the repository's own module,
  which this file already records as having cost one run a false pass) plus **one** doctored
  `doc-table-core.js`:
  - `mergeMap` ignoring `merges` → **5** failed: the `mergeMap` span case, both `canMerge`
    refusals, `mergeCells` composing, and "mergeCells NEVER touches rows". 36 passed.
  - the rectangular-grid check dropped, short rows padded instead → **2** failed: the wrong-cell-
    count refusal and the line-number case. 39 passed.
- **Fail-first, browser: two more doctored baselines, also exactly DISJOINT.** Each
  `TRACK_TEST_ROOT` root held symlinks to the repository, a REAL copy of `tests/`, and one
  doctored `doc-table-core.js`:
  - `mergeMap` ignoring `merges` → `a pasted table reaches track_db with its merges, and the grid
    draws the spans` and `merging hides the covered cell, and unmerging restores it exactly`
    failed. The other three passed, correctly: the no-merges case has nothing to span, the
    wrong-cell-count case is pure parser, and the clamp case goes through `normalizeMerges`.
  - `normalizeMerges` dropping an out-of-bounds region instead of **clamping** it → only
    `dropping a row still asks, and clamps a merge that spanned it` failed.

  Refer to these cases by **name**, not by index: the numbering shifted between the two runs
  (102/105 became 112) purely because the other session's cases landed in between. Never place
  any of the four doctored copies in the repository.
- **A real defect found by reading the diff, which no test would have caught.** `rowsOf` filtered
  non-array rows OUT. The editor writes a cell back by the index it **rendered** at, so a single
  malformed stored row would have shifted every row after it and sent the next keystroke into the
  wrong cell — silent data loss wearing defensiveness as a hat. It now maps a bad row to an empty
  one, preserving indices, and an offline case pins it. **Generalise this:** a defensive reader
  that feeds a render whose indices are used for WRITES may normalise values but must never change
  the length or order of what it returns.
- What the browser cases assert beyond the reversals: a pasted table with nothing merged is stored
  with `Object.keys` exactly `['id','type','rows']` — no `merges` key at all, which is what keeps
  the two pre-existing whole-block `deepEqual` cases passing; a markdown separator row is skipped
  rather than stored as data; a malformed paste shows the error with its **line number**, previews
  nothing, and leaves `track_db` **byte-identical** after clicking Insert anyway; merging asserts
  `page.dialogs.length === 0` in both directions, because nothing is deleted or cleared; and the
  `− row` case asserts the **Cancel path** is byte-identical before confirming.
- Every worked example in `TABLE-PASTE.md` and the in-page `TABLE_AI_BRIEF` was fed through
  `parseTableText` from a task-owned script — all 7 parse. A spec that ships an example the parser
  rejects is worse than no example. That script cannot be re-run from `node tests/run.js`; if the
  examples change, re-check them by hand.
- **Not covered, and weaker than the rest.** No image is ever read: the recognition step happens in
  whatever AI the user hands the picture to, so the accuracy of that transcription is outside this
  repository entirely and outside every test here. Print output of a merged cell was reasoned about
  and **not** looked at. Also not covered, as ever: real touch hardware and the live Firebase
  project. The merge chrome was exercised only through `.click()` from a task-owned smoke script
  and the committed cases, never by hand on a real pointer.

### The fourth day-header button, unreachable in the week view (2026-08-23)

- **No data-contract change at all.** The slot stays at **23** fields, nothing was added to
  `SLOT_FIELDS`, and the hand-written CONTRACT lists needed no change. `styles.css` was not
  touched, so no `?v=` moved — the whole fix is one constant and three Tailwind classes in
  `progress.html`'s inline JSX. The offline suites are untouched and pass identically under all
  five swept timezones. This task adds **two** browser cases.
- **The bug, and why exactly ONE of four buttons died.** In WEEK mode a day column is pinned to
  `DAY_MIN_W`, and the header spends it on three flex items: a 36px SIR strip, the centre, and a
  notes strip of 60px (up to 110px for a long title). At the old 140px the centre got 43px while
  the `+ ◎ ⊕ ☰` row needs 130px, so the row overflowed. A flex item paints as an atomic unit in
  document order, so the centre paints OVER the earlier SIR strip but UNDER the later notes strip:
  the row spilling left stayed clickable and the row spilling right went beneath the strip.
  Visible, because that strip has no background, and completely dead to a click or a tap. The left
  end is only safe while the spill is small — once a long title stretches the strip to 110px the
  row reaches the sticky time column, which is opaque and `z-index: 30`, and `+` is both hidden and
  dead. That is the second fail-first message below, and the reason widening alone is not the fix.
  Nothing
  about touch was involved — a desktop window simply never reaches the minimum, which is why the
  user saw it only on a tablet, and only in WEEK mode.
- **Fail-first evidence.** The working tree *was* the pre-change file, so no `TRACK_TEST_ROOT`
  scratch directory was needed — the same situation as "Movable deadline due date". A full pre-fix
  run: **149 subtests, 147 passed, and exactly the two new ones failed.** The messages are the
  evidence and are worth quoting:
  - `the ☰ day-notes browser takes its own tap (hit div.flex.flex-col.gap-0.5)` — the notes strip,
    named by its own class list. The three assertions **above** it (`+`, `◎`, `⊕` each hit `self`)
    **passed**, which is what proves the case can see the buttons and that the fourth one
    specifically is buried, rather than the case being broken.
  - The long-title case failed on a **different button against a different element**:
    `the + task picker still takes its own tap (hit div.flex-shrink-0.border-r.border-gray-800/50)`
    — the **sticky time column**, `z-index: 30`, at the other end of the row. That second failure
    is why the fix is not only an arithmetic widening: a 110px strip takes the width straight back.
- **A defect in this task's own test, caught by that first run.** The long-title case originally
  asserted `m.cell.width - byLabel['☰'].right >= 0` as its precondition — a *width* compared
  against a *viewport x-coordinate*, which is not a comparison of anything. It failed, so the case
  looked like it was doing its job; it was in fact failing on an incoherent assertion instead of on
  the squeeze it names. It measures the strip directly now (`strip.width > 60`). **A case that
  fails for the wrong reason is worth as little as one that passes for the wrong reason, and only
  the message tells them apart** — the same lesson the 2026-08-18 Supporting Actions case and the
  2026-08-22 TOUCH cases each record in a different shape.
- After the fix, `node tests/run.js`: **all 14 suites pass** — calendar-core (88) and schema (54)
  under all five swept timezones with identical results, true-storage-core, graph-layout,
  doc-table-core, and 150/150 in the browser suite with both new cases green.
- **Post-fix geometry, measured rather than reasoned** (task-owned script, cannot be re-run):
  a bare day gives column 228, centre 131, strip 60, **one** line, four buttons at 28px, every one
  hit-testing to itself; the long-title day gives strip 110 (its maximum), centre 81, the row
  **wraps to two** lines, still four buttons at 28px, still every one `self`. The predicted worst
  case and the measured one agree exactly. At a 1900px viewport the columns grow to 261px and the
  row is one line again, which is the direct check on the claim that nothing changes above 1652px. The buttons are deliberately **not** enlarged to 44px,
  the same call README records for the Documentations sidebar.
- The cost is stated in README and was the user's explicit choice: the week view's minimum width
  goes 1036px → 1652px, so a 1280 or 1440 laptop now scrolls it horizontally. Above 1652px nothing
  changes, since `flex-1` already grew the columns past the minimum.
- `tests/lib/cdp.js` gained `Page.setViewport(w, h)` over `Emulation.setDeviceMetricsOverride`.
  Headless Chrome's default is 800×600 and reproduces the bug unaided — but a width-dependent case
  that is only meaningful because of a default nobody chose is one harness change away from
  silently testing nothing, so it states its width.
- **`--test-name-pattern` cannot narrow this file, and knowing that is worth 14 minutes an
  iteration.** node:test runs EVERY subtest once the parent matches, and `tests/browser.test.js` is
  one parent test with ~149 children: the flag either runs nothing or runs all of it. Iterating on
  a single case needs a task-owned preload that intercepts `require('node:test')` — the file takes
  the callable module itself, so patching the module's `.test` property does nothing.
- **Not covered, and it is the entire point of the change:** a tap on real touch hardware. The
  cases prove hit-testability in headless Chrome; iPadOS gesture arbitration is still unverified,
  and a real device pass is owed. Also not covered, as ever: the live Firebase project, and print
  output.
- **Environment note.** Another session ran the full suite on this machine throughout this task and
  committed mid-task (`f29f3cf`), sweeping this task's `cdp.js` helper and the first version of
  both cases into its commit. Load average sat near 5 and a full run took 14 minutes. Check
  `pgrep -fc "user-data-dir=/tmp/track-cdp-"` before believing any browser-layer failure.

**Superseded on 2026-08-23** — the widening was reverted the same day and the reachability fixed
structurally instead. `DAY_MIN_W` is 140 again and the button row is a 2×2 block on its own
full-width row. The entry above is kept because its *diagnosis* of the paint-order bug and its
lessons about test messages still apply; its behavioural claims — 228px, 1652px, `flex-wrap`, one
line at a bare width — do not. See the next section.

### The same four buttons, stacked instead of paid for (2026-08-23)

- **No data-contract change at all.** The slot stays at **23** fields, nothing was added to
  `SLOT_FIELDS`, the hand-written CONTRACT lists needed no change, and nothing here reaches
  `track_db`. `styles.css` was not touched and no JS module changed, so **no `?v=` moved**. The
  offline suites are untouched and pass identically under all five swept timezones. This task adds
  **one** browser case and rewrites the comments on the two it inherits.
- **The change, and why the arithmetic forced its shape.** At `DAY_MIN_W = 140` the header's centre
  section gets `140 − 1 border − 36 SIR strip − 60 notes strip = 43px`, and even a 2×2 block needs
  `2 × 28 + 6 = 62px`. A stacked block *inside the centre* does not fit at 140 — so the block moved
  **out** of the three-part strip row onto its own full-width row, where it has `140 − 8 padding =
  132px` and shares horizontal space with nothing. That is the difference between the two fixes and
  the reason to prefer this one: 228px made the bug **out-budgeted**, the own row makes it
  **unreachable**. A user asking for the width back is what prompted it; the 1652px minimum meant a
  1280 or 1440 laptop scrolled the week.
- Two supporting edits keep 140 honest: the centre carries `min-w-[28px]` (a floor at the date
  circle) and the notes strip lost `flex-shrink-0`. Without them a 110px strip over-subscribes the
  row (`36 + 110 > 139`), the centre collapses to zero, and the **date** paints out under the strip
  instead. Flexbox resolves the min-violation by freezing the centre and shrinking the strip.
- **Fail-first evidence, and it took two runs to be worth anything.** The working tree *was* the
  pre-change file, so no `TRACK_TEST_ROOT` scratch directory was needed — the situation "Movable
  deadline due date" describes. The new case makes **two** claims, and the first run only proved
  one: it died on `the day column is back at its 140px minimum (228px)` because that assertion came
  first, leaving the row-count assertion — the one the case is *named* for — never executed and
  never shown able to fail. The assertions were reordered and it was re-run, giving
  `the four buttons are drawn on TWO lines, not one (+◎⊕☰)` / `1 !== 2`. **Generalise it:** a case
  asserting N independent claims has been fail-first-proven for exactly the one that fired. Order
  the assertion the case is named for first, or run it twice.
- The two inherited cases (`every day-header button is hit-testable…`, `a long note title cannot
  push a day-header button out of reach`) **passed on both sides**, which is exactly their job:
  they assert the SYMPTOM, so they outlive the mechanism and their staying green through a
  228 → 140 revert is the evidence the dead `☰` did not come back.
- **Grouping by `top` rather than counting children is the whole case.** Four buttons in one
  container is true of both layouts; only the number of lines they are drawn on tells a 2×2 block
  from a row of four. This is the `data-block-day` lesson again — the right ids at the right times
  were true on the wrong day, and only the column distinguished them.
- **A test-helper hazard that would have produced a false pass, caught by reading the code rather
  than by running it.** `HEADER_BUTTONS` found the notes strip by walking
  `row.parentElement.parentElement.lastElementChild`, which is only the strip while the button row
  is *inside the centre*. After the move it resolves to the last **day column** — always wider than
  60px, so the long-title case's `m.strip.width > 60` precondition would have passed for entirely
  the wrong reason and the case would have stopped testing the squeeze it names. `data-day-strip`
  was added to the product and landed **as its own step**, run green before anything else changed,
  so no later failure could be blamed on a missing hook (the TOUCH-sidebar lesson).
- **Post-change geometry, measured rather than reasoned** (task-owned script, cannot be re-run):
  at 820×1180 a bare day gives column 140, centre 43, strip 60; the long-title day gives centre 28
  and strip 75 — the predicted freeze-and-shrink exactly. Both draw two lines of two at 28px with
  every button hit-testing to `self`, and the block stays inside its column. At 1280×900 the week
  **does not scroll** (`scrollWidth === clientWidth === 1265`), which is the direct check on the
  reason for the change; columns grow to 173 and the strip to 108. At 1024×768 it still scrolls
  (1036 > 1009), as 1036 requires.
- Day mode gets the 2×2 too — one code path, no `timelineMode` branch. There is room to spare
  there; uniformity was preferred to a second layout.
- The task-owned preload that makes `ONLY_PATTERN` work on this file (wrapping the `t` handed to
  the parent callback, since `--test-name-pattern` cannot narrow it) turned a 14-minute iteration
  into ~25 seconds. Worth rebuilding for any future work in here.
- **Not covered, and it is still the entire point of the original report:** a tap on real touch
  hardware. iPadOS gesture arbitration is unverified and a real device pass is owed. Also not
  covered, as ever: the live Firebase project, and print output.
- **Environment note.** Another session was editing `progress.html` and `tests/browser.test.js`
  throughout this task (the Task Priority matrix touch path) and running the suite beside it. Its
  in-flight work is in the same diff and was preserved rather than reverted.

### Grit and Night — light mode replaced by a growth-ring identity (2026-08-23)

- **No data-contract change to `track_db` at all.** The slot stays at **23** fields, nothing was
  added to `SLOT_FIELDS`, and the hand-written CONTRACT lists in `tests/schema.test.js`,
  `tests/browser.test.js` and `tests/lib/fixture.js` needed no change. The only persisted key
  touched is `track_theme`, whose rules are now in the data-contract section above. The offline
  suites are untouched and pass identically under all five swept timezones. This task adds **six**
  browser cases — the first appearance coverage this repository has ever had.
- **`node tests/run.js`: all 14 suites pass**, against a tree that was byte-identical for the
  whole run (checked by `md5sum` before and after) and with `git log --oneline -1` unchanged at
  either end, so no concurrent session swept work into it. calendar-core **88** and schema **54**
  under each of the five swept timezones with identical results; true-storage-core 24;
  graph-layout 21; doc-table-core 42; browser **163 subtests, 0 failures** (157 → 163).
- **What was there before: nothing.** A grep of `tests/` for `theme`, `track_theme`, `data-theme`,
  `light`, `dark` or `contrast` returned zero hits, while the browser suite rendered every one of
  its ~157 subtests in the light theme **by accident** — headless Chrome reports no dark
  preference and nothing seeded the key. The palette was exercised constantly and asserted never.
  That is why a palette-only change is nearly free against this suite, and why 157 passing tells
  you nothing about whether an appearance is legible.
- **Fail-first, part one: three cases against the untouched tree.** The working tree *was* the
  pre-change file, so no scratch directory was needed. Three of the six failed, each on the
  assertion it is **named** for, all with the same message shape — `'light' !== 'grit'`. The
  assertion order matters and was chosen deliberately: AGENTS already records that a case
  asserting N claims is proven for exactly the one that fired, so the named claim goes first.
- **Fail-first, part two: two doctored baselines, and their failure sets are NOT disjoint — one
  strictly contains the other, which is itself the finding.** Each `TRACK_TEST_ROOT` held symlinks
  to the repository, a **REAL copy** of `tests/`, and one doctored `theme.js`:
  - `root.style.colorScheme = next` (the appearance name passed through instead of mapped) →
    **only** `THEME: color-scheme resolves to a keyword the browser understands` failed, on
    `'grit' !== 'light'`. The other five passed. A clean, isolated proof.
  - the `applyTheme` guard rejecting everything, so `data-theme` is never set → **five of six**
    failed on `null !== 'grit'`.
  The second baseline's value is not the five failures but what passed beside them: **all five
  `smoke:` cases passed against it**, on a tree where every bare `html[data-theme]` rule is dead
  and the notes widget, Firebase overlay and all four banners render unstyled. The smoke cases
  assert those elements **exist**; only `THEME: html[data-theme] chrome is STYLED, not merely
  present` asserts they are painted. That contrast is the evidence the new case covers something
  the old ones cannot. Never place either doctored copy in the repository.
- **The defect that would have shipped, found by review rather than by any test.**
  `theme.js` wrote `root.style.colorScheme = theme` — and `color-scheme`'s grammar accepts a
  custom ident, so `grit` would have parsed, stuck, and been understood by no browser, falling
  back to light. Being **inline** it beats both stylesheet declarations. The result would have
  been a correct dark palette with light native scrollbars and light `<input type="date">` pickers
  across the 19 date/time inputs in the app. **Generalise it:** when a value is both a domain name
  and a CSS keyword, map it; never let the two vocabularies be the same string by coincidence.
- **The four-way spelling was collapsed to one.** The light/dark pair was spelled at
  `theme.js`'s fallback, click handler, system-preference listener and `TrackTheme.toggle`. That is
  the same duplication shape that cost this project the deadline caution predicate, and here the
  failure mode is worse than a wrong colour: a missed spelling makes `applyTheme` return before
  setting the attribute, and every bare `html[data-theme]` rule dies at once. One `normalizeTheme`,
  reached by both the storage read and `applyTheme`.
- **Two compensations were re-derived rather than renamed.** `svg [fill="#0f172a"]` and
  `[stroke="#1f2937"]` patch hard-coded hex in the canvas JSX. They existed only under the light
  theme, because the old dark palette was navy and `#0f172a` matched it **by luck**. The Night
  ground is green-cast, so the rule is now needed under `dark` as well or every mind-map node
  reads as a navy blot. A mechanical rename would have missed this entirely.
- **Six pre-existing Tailwind mapping gaps were swept while in there**, each a dark value
  surviving onto a pale surface because a sibling shade or opacity was mapped and it was not:
  `hover:text-gray-200` (8 sites), `bg-gray-950/60`, `hover:bg-gray-900/60`,
  `placeholder-gray-700`, `group-hover:text-gray-400`, and the non-hover `bg-white/5`.
- **Contrast is measured now, not claimed.** Every text role clears 4.5:1 against app-bg, surface
  and surface-muted in **both** appearances — worst case 5.19 (Grit) and 5.21 (Night) for the
  three text tiers, 4.68 and 4.93 including the accent roles. The browser case computes this from
  the live computed tokens rather than hard-coding hex, so a future palette tweak is checked
  instead of merely re-recorded. README's long-standing "stronger text contrast" bullet had no
  measurement behind it until now.
- **No network dependency was added.** `--font-display` and `--font-data` are system stacks, and
  they are applied only through `body.home` and explicit classes — never `:root`, `html`, `body`,
  `*` or a bare element selector. This is load-bearing: `--font-ui` never reaches `progress.html`
  (it is applied at exactly three places in `styles.css`), so the geometry-sensitive week-view
  cases are insulated *by construction*, and a font that inherited into `#root` would put them
  back in play. A webfont would additionally have made text metrics change asynchronously after
  first paint and would have tripped `realErrors`, which is asserted empty 118 times in this file.
- **A known and deliberate gap: `progress.html` still paints some chrome indigo.** The remap layer
  reaches Tailwind utility classes and `styles.css`; it cannot reach a hex literal passed as an
  inline `style` value or an SVG attribute from JSX. `progress.html` holds 16 such literals. Some
  are genuinely **data** and must stay theme-invariant — `PALETTE` (line 1268) is a categorical
  goal palette, and `mm.color` is a user-chosen value. But the rest are UI accent defaults —
  the progression donut and its percentage (1547, 1584), the SIR pips (1852, 1880), the MM
  progress bar (3568), the today outline (3804), and the goal bar (9363) — and they read as
  indigo on a green page. `sir-ks02.html` (101 literals) and `true-storage.html` (37) have the
  same shape. This was left alone on purpose: the approved scope excluded editing those files'
  JSX, they are the geometry-sensitive ones, and an SVG **attribute** does not accept `var()`,
  so the fix is a real refactor rather than a substitution. It is the largest remaining visual
  inconsistency and it is a follow-up, not an oversight.
- **Not covered, and stated plainly.** Print output in the new palette was **not** looked at — the
  `@media print` block flattens to black-on-white and is theme-independent by construction, and
  the committed case that guards its split flatten rule still passes, but no one has printed a
  page. Real touch hardware and the live Firebase project are unverified as ever. The growth-ring
  section on Home was exercised through the suite's page-mount cases and by hand in a headless
  screenshot, never on a real pointer or a real long-lived workspace.

### The ☰ panel looks forward only (2026-08-23)

- **No data-contract change at all.** The slot stays at **23** fields, nothing was added to
  `SLOT_FIELDS`, no `?v=` moved, and `styles.css` was not touched — the whole change is a filter
  and an empty-state branch in `progress.html`'s inline JSX. The panel writes nothing, and the new
  case asserts `track_db` is byte-identical across the whole interaction. The offline suites are
  untouched and pass identically under all five swept timezones (13 suites). This task adds **one**
  browser case and re-seeds one existing one.
- The rule has exactly **one** definition and deliberately no second copy: `documentations.html`
  and `index.html` render day- and month-scoped calendars, not a browse-everything panel, so there
  is no sibling surface to keep in step. The gate is applied **once**, after both kinds are
  collected, rather than beside each of the two pushes — notes and deadlines are collected on
  separate lines, which is the exact shape that once lost this project the caution predicate.
- **Fail-first evidence.** The working tree *was* the pre-change file, so no `TRACK_TEST_ROOT`
  scratch directory was needed. The new case failed on its own assertion rather than on a
  `waitFor` timeout, which is what proves it could already see the panel and was failing for the
  reason it names:

  ```
  both earlier items are gone and the clicked day's own item is kept
  + actual - expected
    [
  +   'n-past',
  +   'd-past',
      'n-today',
      'd-future'
    ]
  ```

- **The case opens the panel on TWO different days on purpose, and the second is the one that
  matters.** An implementation cutting against `todayStr` instead of the day clicked passes step 1
  completely unchanged; only reopening on `today+3` and finding TODAY's own note gone tells them
  apart. It also asserts the earlier note and the earlier deadline absent **by id** and re-checks
  under the `Deadlines` tab, because a cut applied to one kind and forgotten for the other still
  yields a shorter, plausible-looking list.
- **An existing case had to be re-seeded, and that is a consequence, not a tidy-up.** `the fourth
  button lists everything in ONE flat chronological list` seeded the fixed dates `2026-01-05` and
  `2026-02-09`, both in the **past**, so under the new rule it would have asserted the ordering of
  an empty list. It moves to `dayFromToday(5)` / `dayFromToday(9)` and still spans three days and
  four rows. **Any case that seeds a fixed calendar date and opens this panel is now
  time-dependent in a way it was not before** — seed with `dayFromToday` here.
- An item whose `date` is not a well-formed day is deliberately **kept** in the list: it belongs to
  no day, so it cannot belong to an earlier one, and this panel is the only surface such a record
  appears on. Hiding it would make it unreachable, which is the one thing this project will not
  trade for a tidier rule.
- The empty state **names the cutoff** when something was actually cut, and keeps the original
  wording otherwise. Not cosmetic: a slot full of earlier items, opened from a later column, would
  otherwise read as "everything I wrote is gone".
- **What was run.** All 13 offline suites under five swept timezones, identical results. A targeted
  run of **all ten** browser cases that open this panel, plus the six page-mount smoke cases —
  plan counts checked rather than the summary line, since `node --test` reports `# pass 1` for a
  run that executed nothing. Then the full browser suite: **157 subtests, all passing**. That run
  covered this task's work *and* the other session's in-flight day-header rewrite together, so it
  is evidence of no interaction between them rather than of either one alone.
- **Not covered.** Real touch hardware, the live Firebase project, and print output, as ever. The
  panel was not clicked by hand on a real pointer; the cases drive it through `.click()`. The
  empty state's *other* branch — the original "No day notes or deadlines yet." for a slot holding
  nothing at all — is unasserted; only the new cutoff-naming branch has a case.
- **Environment note, and it is the `f29f3cf` hazard again, one commit later.** Another session was
  rewriting the *same* day-header region of `progress.html` throughout this task — moving the
  `+ ◎ ⊕ ☰` row into a 2×2 block and taking `DAY_MIN_W` back from 228 to 140 — and committed
  mid-task as `1cf7b23`, sweeping this task's filter change and its new browser case into that
  commit. Nothing was lost. **Check `git log --oneline -1` before and after any long run:** a
  `git diff` that does not show an edit you know you made usually means another session committed
  it, not that it vanished. Confirm with `git show HEAD:<file> | rg <your change>` before
  re-applying anything, or you will duplicate it.

### Tapping empty space un-arms (2026-08-24)

- **No data-contract change at all.** The slot stays at **23** fields, nothing was added to
  `SLOT_FIELDS`, the hand-written CONTRACT lists needed no edit, and nothing here reaches
  `track_db` or `trackPriorityMatrix` — both evidence cases assert those byte-identical across the
  whole interaction. `styles.css` was not touched and no JS module changed, so **no `?v=` moved**.
  The offline suites are untouched. This task adds **four** browser cases.
- **The bug, and why it was not the theme change it arrived with.** The two-stage touch model had
  exactly one way out of stage one — tap the armed thing again — so an armed block stayed ringed
  indefinitely. The outside-click handler had read `onClick={() => setSelectedForResize(null)}`
  since `ba2df13`, the repository's first commit; `selectedForDrag` arrived later with the touch
  work and was never added to it, and `matrixArmedId` never was either. It was reported straight
  after the Grit palette landed, but `git show a79cb71 -- progress.html` is four lines — a favicon,
  two `?v=` bumps and a colour — and the one overlay that commit added is `pointer-events: none`.
  **A bug reported right after a visual change is not evidence the visual change caused it**; the
  new palette just made the ring easier to see.
- The clear now sits on the wrapper holding **both** the timeline and the Task Priority panel, so it
  has one definition and also covers the 35% panel, which in day mode was outside the old handler
  entirely.
- **This makes every block's and chip's `onClick={e => e.stopPropagation()}` load-bearing for
  ARMING, not just for the resize ring.** A tap arms on `touchend` and the browser then synthesizes
  a click; anything that lets that click bubble to the wrapper un-arms itself the instant it was
  armed. The four schedule block kinds already stopped it. **The matrix chip had no `onClick` at
  all** and needed one added — that single line was the highest-risk part of the task.
- **Fail-first, part one: the untouched tree.** The working tree *was* the pre-change file, so no
  scratch directory was needed. Both evidence cases failed on the assertion they are **named** for,
  `ERR_ASSERTION` / `true !== false` against `tapping empty grid space cleared the armed ring` and
  `tapping an empty quadrant cleared the armed ring` — not a `waitFor` timeout, which would have
  meant the case had gone blind instead. Both GUARD cases passed, as they must.
- **Fail-first, part two: a doctored baseline, and the failure sets are exactly DISJOINT.** A
  `TRACK_TEST_ROOT` tree of symlinks to the repository, a **REAL copy** of `tests/`, and one
  `progress.html` with the chip's new `stopPropagation` removed and nothing else altered: the two
  **matrix** cases failed (`GUARD` on `false !== true` for its named assertion, and the evidence
  case on `waitFor … chip g-p1 showing the armed ring (last value: false)` — it arms and un-arms in
  the same gesture) while **both schedule cases passed**. That is the direct proof the per-surface
  assertions are independent and that the one added line is necessary. Never place that doctored
  copy in the repository.
- **A synthetic `TouchEvent` produces no click, and that nearly made these cases prove nothing.**
  A real tap ends in a browser-synthesized click; a dispatched `TouchEvent` does not. The existing
  `MATRIX_TOUCH` helper therefore never exercised the bubbling path at all, and a case built on it
  would have passed just as happily against an element that had lost its `stopPropagation`. The new
  `TAP_REAL` helper fires the click by hand. **Generalise it:** when synthesizing a gesture, ask
  what the browser does *after* the events you are dispatching, or the case tests half the path.
- Both clickers go through `document.elementFromPoint` and refuse a point that lands inside a block
  or chip, rather than dispatching at the handler's own node — a direct dispatch would pass even if
  the click never bubbled out of a block, which is the entire thing these cases are about.
- **Not covered, and it is the entire point of the change:** a tap on real touch hardware. The
  cases synthesize events inside the page, which exercises the handler logic and not iPadOS gesture
  arbitration. A real device pass is owed. Drag was not re-verified either — the committed suite
  still simulates no schedule drag — so "a drag cannot cancel, because `preventDefault` suppresses
  the click" rests on code reading. Also not covered, as ever: the live Firebase project and print
  output.
- **Environment note.** `rg -rn "PATTERN" dir` is **not** `rg -n`: ripgrep reads `-r` as
  `--replace`, so `-rn` silently rewrites every match to `n` **in the output**. It made
  `TRACK_TEST_ROOT` look like it had been mangled to `process.env.n` in a file that was in fact
  untouched. Nothing was damaged, but the minute spent confirming that against `git show` is worth
  avoiding: use `rg -n`.

### A run that cannot leak (2026-08-25)

- **No data-contract change at all.** The slot stays at **23** fields, nothing was added to
  `SLOT_FIELDS`, the hand-written CONTRACT lists needed no change, `styles.css` was not touched
  and no `?v=` moved. Nothing here reaches `track_db` or any product page — this is test
  infrastructure only. One new offline suite, `tests/cdp-cleanup.test.js` (**13** cases),
  registered in `UNSWEPT_FILES`: no date code, so one run rather than five, matching
  `true-storage-core.test.js`, `graph-layout.test.js` and `doc-table-core.test.js`. Suites go
  14 → **15**.
- **This file already half-described the bug, in two separate entries, without anyone joining
  them up.** The
  2026-08-18 note records that "`Browser.close()` can fail with `ENOTEMPTY` … which is where the
  stray `/tmp/track-cdp-*` directories come from", and the 2026-08-22 note records 20-41 orphaned
  Chrome processes read as contention and costing an hour of waiting. Both were symptoms of one
  cause nobody had traced. **Two distinct leaks, and only the second one is the obvious one:**
  - **Leak A — the immortal node process.** `t.after(async () => { await browser.close(); await
    server.close(); })` is ONE statement. `fs.rmSync` had `maxRetries: 10, retryDelay: 100` —
    exactly **one second** of tolerance for Chrome flushing its profile on exit. On a loaded
    machine it threw, the throw escaped `close()`, **`server.close()` never ran**, and the still-
    listening HTTP server kept node's event loop alive forever. Nine such processes were found
    alive, aged 32-63 hours, every one having already printed `# fail 0` — the tests had PASSED
    and the process could not exit. `ss -tlnp` naming nine node PIDs each holding fd 21 is what
    turned a guess into a diagnosis; the process list alone had looked like this for days without
    anyone reading it that way.
  - **Leak B — the orphaned browser.** Nothing killed Chrome when node died first, and
    `proc.kill()` signals only the ROOT process, leaving the zygote, GPU process and one renderer
    per tab to reparent to init.
- **Fail-first, offline: 13 cases, 11 failed — and only TWO of those failures are evidence.**
  Cases 1 and 2 died on a real `ENOTEMPTY` escaping `close()`, which is the bug itself. The other
  nine died on `killTree is not a function`, `sweepStaleProfiles is not a function`, an undefined
  `_liveBrowsers`, and the module-surface list — all of which is just what a new export looks like
  and proves nothing on its own. **Read which failures are load-bearing before counting them**; a
  suite that goes 11-red to all-green is not 11 pieces of evidence. **Two cases passed on both
  sides by design and are the guards**: the `SIGTERM`→`SIGKILL` escalation, and a removal that
  succeeds. If either ever fails, the fix has broken what already worked.
- **Fail-first, browser: an A/B on the INTERRUPT path, which is the only way to see Leak B.** A
  scratch directory held symlinks to the repository, a REAL copy of `tests/` (never a symlink —
  `require`/`__dirname` resolve through the realpath, which this file already records as having
  cost one run a false pass) and **one** doctored file: `tests/lib/cdp.js` exactly as
  `git show HEAD:` returned it. Both trees were driven identically — start
  `node --test tests/browser.test.js`, wait for Chrome, `SIGINT` it with 11 Chrome processes live:

  | | pre-fix | post-fix |
  | --- | --- | --- |
  | profile directories left behind | **1** | **0** |
  | Chrome survivors | **11** | **0** |

  Never place that doctored copy in the repository.
- What changed, in the order that matters: `close()` **cannot throw** (the `rmSync` is wrapped and
  warns instead); Chrome spawns `detached` so `killTree` can signal the process **group** via a
  negative pid, falling back to the single process on `ESRCH`; a module-level registry plus
  `process.once('exit' | 'SIGINT' | 'SIGTERM' | 'SIGHUP')` reaps whatever is still live, using only
  synchronous calls because `'exit'` permits nothing else; and `launch()` sweeps `track-cdp-*`
  directories older than a day. `browser.test.js`'s teardown is now `try/finally` — belt-and-braces
  once `close()` is total, but it is the line the leak was made of.
- **The sweep is bounded by BOTH a prefix and an age, and is tested for what it must NOT delete.**
  It is the only code in this repository that removes something the current run did not create. A
  day is far past the 11-14 minutes a full suite takes, and a live Chrome keeps its own profile's
  mtime fresh — both 59-hour-old orphans showed that day's mtime — so a concurrent session is
  never swept out from under itself. Three of the 13 cases assert non-deletion: a fresh directory,
  an unrelated name, and `track-cdp` without the trailing dash.
- **A lesson about the tooling, not the product, and it cost a wrong claim.** `nohup node
  tests/run.js … &` inside a backgrounded call reports **exit code 0 the moment the wrapper shell
  exits**, while the suite is still running. The completion notification was believed, the leftover
  Chrome processes were briefly read as a failure of the fix, and they were in fact a *live* run.
  This is the same shape as the `# pass 1` lesson already in this file: **the summary you are handed
  is not the one you asked for — check the thing itself** (`ps` for the pid, the plan count for the
  suite).
- **`pgrep -fc` counts your own shell.** `pgrep -fc browser.test.js` returned 2 against a genuinely
  clean machine, because the invoking command line contained the string. This is the same
  self-match that makes `pkill -f "user-data-dir=/tmp/track-cdp-"` kill its caller. List and read
  the matches; never trust the count.
- **One-time cleanup performed.** 21 processes (13 node, 6 shell wrappers, 2 Chrome roots) killed
  by explicit PID after re-verifying each against `/proc/<pid>/cmdline` and `pcpu`, and 31 profile
  directories totalling **1.8 GB** removed via `sweepStaleProfiles` itself, which dogfooded the new
  code against the exact mess it exists to prevent.
- **What was run: `node tests/run.js` end to end TWICE, and the second one is the one that
  counts.** Run 1 passed all 15 suites in 9.5 minutes on a machine made quiet by this task's own
  cleanup — but `cdp.js` was edited *while it was running*, so it had tested a module that no
  longer existed on disk. The two edits were provably inert for that path (a moved comment, and an
  early return that only fires when Chrome has already exited, which it has not at teardown), and
  it would have been easy to reason the second run away. It was run anyway: **all 15 suites pass
  on the final tree** — calendar-core (88) and schema (54) under all five swept timezones with
  identical results, true-storage-core (24), graph-layout (21), doc-table-core (42), cdp-cleanup
  (13), and **168 browser subtests, all passing** in 13.6 minutes under a load average of 2.5.
  Immediately after it: **0** `track-cdp-*` directories, **0** Chrome survivors, **0** node
  survivors, **0** stray listeners, and **0** of this suite's own scratch directories — the first
  time this repository can claim that. **A run against code you have since edited is not a run**,
  however small the edit and however sound the argument; the argument is what you write down when
  re-running is genuinely impossible, not instead of a re-run that costs ten background minutes.
- The browser file has grown from the 157 the previous entry records; that growth is other
  sessions' work, not this task's, which adds **no** browser case and changes only the teardown
  line.
- **Timing, since two entries above quote 11-14 minutes as if it were a constant:** the same suite
  took **9.5** minutes idle and **13.6** minutes at load 2.5, on the same machine, the same day.
  Treat the range as a load measurement, not a property of the suite.
- **Not covered.** A `SIGKILL` of node itself, which no handler can intercept — the day-old sweep
  is the backstop and is why it earns its place. Windows and macOS process-group semantics are
  unexercised; this ran on Linux only. And the suite still simulates no drag and touches no real
  hardware, unchanged by this work.

### Draggable table columns, and cells that wrap (2026-08-25)

- **No `track_db` slot change at all.** The slot stays at **23** fields — `colWidths` is an
  item-level key inside a block inside the existing `docPages` list — so the hand-written
  CONTRACT lists in `tests/schema.test.js`, `tests/browser.test.js` and `tests/lib/fixture.js`
  needed no change. `styles.css` was **not touched**: `table-fixed`, `relative`, `absolute`,
  `cursor-col-resize`, `touch-none` and `break-words` are all Tailwind utilities and the width
  itself is an inline `<col>` style, so no `?v=` moved except `doc-table-core.js?v=1` → `?v=2`
  in `documentations.html`, the only page that loads it. Offline cases in
  `tests/doc-table-core.test.js` go 42 → **57** (still run once, not swept — no date code).
  This task adds **three** browser cases and rewrites the cell selector in one it inherits.
- **The inherited case is a consequence, not a tidy-up.** `merging hides the covered cell, and
  unmerging restores it exactly` selected cells through `.doc-table td input`; the cell is a
  textarea now, so it reads `.doc-table td textarea`. It must go on passing, and it does — it
  is the guard that the wrapping change did not disturb merge geometry. The other inherited
  guard needed no edit at all and is the load-bearing one: *a pasted table with nothing merged
  is stored with NO merges key* asserts `Object.keys` is exactly `['id','type','rows']`, which
  is what proves `colWidths` is genuinely absent by default.
- **Fail-first, offline: 57 cases, 15 failed — and only ONE of those failures is evidence.**
  Fourteen died on `colWidthsOf is not a function` and the like, which is just what a new export
  looks like. The one that counts is `withRows leaves a table that was never resized with NO
  colWidths key`, which **passed on both sides** by design — the absence guard. Read which
  failures are load-bearing before counting them; a suite that goes 15-red to all-green is not
  15 pieces of evidence. This is the `cdp-cleanup` lesson in a second shape.
- **Fail-first, browser: the whole-feature baseline proved almost nothing, and that is the
  lesson.** A `TRACK_TEST_ROOT` tree of symlinks to the repository plus the two pre-change files
  (`documentations.html`, `doc-table-core.js`, both real copies) failed all three new cases —
  every one on a `waitFor` timeout for a selector that did not exist yet. That is
  "the control is absent" evidence, not behavioural evidence, and it is exactly the shape the
  TOUCH-sidebar entry warns about. Three **doctored** baselines were built instead, each
  symlinks plus **one** file with a single rule reversed, and their failure sets are
  informative:
  - `withColWidths` never DELETING the key → **only** `⇔ auto width asks first, and Cancel
    keeps the widths` failed, on `the reset reaching track_db` — the case's own named claim.
    The drag case and the wrap case passed.
  - `resizeColumn` not making the NEIGHBOUR pay → **only** the drag case failed, and on a hard
    assertion rather than a timeout: `while the column beyond the boundary did not move`,
    `26.05 !== 33.33`. Without the neighbour absorbing the change, normalisation spreads the
    cost across every column, which is the whole reason the total has to be conserved at the
    pair.
  - the cell reverted to an `<input>` → the wrap case **and** the inherited merge case failed,
    which is not a defect in the pairing but the visible cost of the selector change.

  The first two sets are disjoint and each fails on its named assertion. Never place any of the
  five baseline copies in the repository.
- **Two real defects were found by the browser cases and would both have shipped as a white
  screen, not a cosmetic bug.** Both are `Maximum update depth exceeded`, from different causes,
  and both are now written into the data-contract section:
  1. `AutoTextarea`'s new `ResizeObserver` fired on **height** as well as width. `fit()` sets
     the element's height, which changes the parent's height, which is a resize — an infinite
     re-fit. Gating on `clientWidth` changing is the fix; observing the textarea instead of its
     parent has the identical loop, so there is no "observe the other element" escape.
  2. The drag's `end` called the parent's `onChange` from **inside a functional `setState`
     updater**. React runs updaters during the render phase, so that is a side effect during
     render. The drag state lives in a ref beside the state now and the handler reads it
     synchronously. **Generalise it:** a functional updater is for computing the next state and
     nothing else — never read the in-flight value out of one to act on, and never call another
     component's setter from inside one.
- **A defect in this task's own test, of the kind that reads as a product bug.** The auto-width
  case passed `['auto width']` to `CLICK_SOON_TEXT`, which matches `textContent.trim()`
  **exactly**, so the button was never found and the failure said `the control exists` — which
  looks exactly like a missing control. The label is `⇔ auto width`, glyph included. Check the
  helper's matching rule before believing a "control not found".
- Percentages rather than pixels was chosen against the user's stated preference to have widths
  survive printing — it is the way to *honour* it. A pixel width prints at 96-per-inch and
  overflows A4 the moment a table gets wide; a ratio prints at whatever the page turns out to be
  and cannot overflow at all, because widening a column narrows its neighbour.
- **What was run: `node tests/run.js` end to end THREE times, and only the third one counts.**
  `node --check` passes on all nine shared modules. The final run: **all 15 suites pass** —
  calendar-core (88) and schema (54) under all five swept timezones with identical results,
  true-storage-core (24), graph-layout (21), doc-table-core (**57**), cdp-cleanup (13), and
  **170 browser subtests, 0 failures** in 13.4 minutes, with `md5sum -c` confirming the tree
  **byte-identical across the whole run**. No absolute browser total is claimed as this task's:
  another session was adding to `tests/browser.test.js` and `documentations.html` throughout,
  and only the delta of three is this task's.
- **Why the first two runs did not count, and both reasons are worth carrying forward.**
  - Run 1 reported all 15 suites passing — and the `md5sum -c` taken across it showed
    `documentations.html` had **changed while it ran**, because the other session landed its
    `TABLE_AI_BRIEF` edit mid-run. That is the `f29f3cf` / `1cf7b23` hazard in a third shape:
    the result was a run against a file that no longer existed on disk. The edit was provably
    inert here (a string array), and it would have been easy to reason it away; it was re-run
    instead. **Take an `md5sum` of the tree before a long run and check it after** — on this
    machine the tree can change without you touching it.
  - Run 2 was against a byte-identical tree and reported **2 of 170 failing**: cases 96 and 97,
    `malformed track_db (a goal has invalid children)` and `a malformed database survives a
    reload`, on `CDP connection closed` and a `progress.html mounting` timeout. That is the
    contention symptom the 2026-08-18 entry already names, in the section it already names as
    the suite's heaviest. Both passed in isolation immediately afterwards, and both passed in
    run 3.
- **The contention was not another test run, and the process list said so only if read
  properly.** There was exactly ONE `tests/run.js` alive — mine. `ps -eo pcpu --sort=-pcpu`
  showed the real cause: GNOME's `tracker-extract-3` pinned at 78% for over twenty minutes,
  indexing, with `tracker-miner-fs-3` behind it. **Look at what is actually burning CPU, not at
  how many test processes exist.** Two further traps hit in the same five minutes: `pgrep -f
  "tests/run.js"` matched the wait-loop shells that contained that string in their own command
  line and reported a run in progress when none existed — the self-match this file already warns
  about — and a quiet-check written as `ps --sort=-pcpu | head -1` always reads **`ps` itself**
  at ~100%, so it never fires. Skip the first row, or watch `/proc/loadavg`.
- **A trailing `grep` for failures makes a passing run exit 1.** The final run's wrapper
  reported exit code 1 while the log said `all 15 suites passed`, because `grep -E "^ *not ok"`
  exits 1 when it matches nothing and it was the last command in the chain. `node tests/run.js`
  itself had already printed `EXIT=0`. The `# pass 1` lesson again: **check the thing itself,
  not the summary you were handed.**
- **Not covered, and stated plainly.** Real touch hardware: the drag is synthesised from
  `PointerEvent`s inside the page, which exercises the handler and not iPadOS gesture
  arbitration, momentum, or scroll interception — and the handle is a 6px target, so a real
  finger pass is genuinely owed. Print output of a resized table was **reasoned about and not
  looked at**: no `@media print` rule sets `table-layout` or touches a `<col>`, and the blanket
  flatten rule forces colour and border but never width, so the colgroup survives by
  construction — but nobody has printed one. Also not covered, as ever: the live Firebase
  project.

### A merged cell you can type into, and movable rows and columns (2026-08-26)

- **No data-contract change at all.** The slot stays at **23** fields, nothing was added to
  `SLOT_FIELDS`, and the hand-written CONTRACT lists in `tests/schema.test.js`,
  `tests/browser.test.js` and `tests/lib/fixture.js` needed no edit. Nothing here is a new
  stored key: a move is a **permutation** of `rows`, `merges` and `colWidths`, and the fill
  is geometry. That mattered concretely — three browser cases pin a table block's whole
  shape (two `assert.deepEqual` of the block, one `Object.keys === ['id','type','rows']`),
  and an offline GUARD case asserts a move on an unmerged table gains no `merges` key, so a
  writer that stored `merges: []` would break all four for nothing. `styles.css` was **not**
  touched and no `?v=` moved except `doc-table-core.js?v=2` → `?v=3`, its only loader being
  `documentations.html`. Offline cases in `doc-table-core.test.js` go 57 → **73**; browser
  subtests go 170 → **176**.
- **The CSS this was planned around does not work, and only measuring found that.** The plan
  was `min-height: 100%` on the cell's textarea, on the widely-repeated belief that
  percentage heights resolve against a table cell. A standalone probe says otherwise in this
  Chrome: in a 165px `rowspan` cell, `min-height:100%` left the box at **32px** and
  `height:100%` at **36px** — neither resolved. The fix is a computed floor instead
  (`Math.max(scrollHeight, parentElement.clientHeight)`), and `styles.css` went back to
  untouched along with the five `?v=` bumps that had already been made for it. **Generalise
  it: a layout belief that degrades SILENTLY to the current behaviour cannot be confirmed by
  the page looking unchanged** — the case has to assert the number, and the number has to be
  looked at before the mechanism is chosen.
- Two things about `AutoTextarea.fit()` are load-bearing and are written into the data
  contract above. It sets `height:auto` **before** reading either number, so the cell height
  it reads is what the OTHER rows demand rather than what its own last write imposed — which
  is what makes it idempotent. And the ResizeObserver's new height gate is restricted to
  **filled** cells, because a rowSpan cell grows when a neighbouring row does (changing no
  width) while an unfilled cell never reads the floor at all, so admitting height there would
  be pure loop risk against a file whose own comment records an ungated observer killing the
  page with "Maximum update depth exceeded".
- **Fail-first, part one: the working tree WAS the pre-change file**, so the fill case needed
  no scratch directory. It failed on the assertion it is named for —
  `the text box FILLS the merged cell rather than sitting one line tall at its top (28 of 102px)`
  — with both preconditions passing, which is what proves it could see the cell. It was then
  **run a second time with its two claims reordered**, because AGENTS.md already records that
  a case asserting N claims is proven for exactly the one that fired: the hit-test claim then
  failed on its own, naming the dead space by its own class list —
  `hit td.relative.border.border-gray-700.p-0.align-top`, the bare `<td>` with no click
  handler.
- **Fail-first, part two: five doctored baselines, and the failure sets separate cleanly.**
  Each was a `TRACK_TEST_ROOT` of symlinks to the repository plus **one** doctored file, and
  the builder **prints the root it serves** on every run — the 2026-08-22 entry records a
  false all-green from a mis-set variable, and that is cheap insurance against repeating it.

  | doctored | fails | on |
  | --- | --- | --- |
  | `moveLine` skips the merge remap (the `withRows` trap) | the band case, alone | `r: 1` where `r: 2` was expected |
  | `lineBands` ignores merges — a plain adjacent swap | the band case, alone | `last` landed INSIDE the band |
  | `moveLine` does not permute `colWidths` | the width case, alone | `[20,30,50]` where `[30,20,50]` |
  | the button's `disabled` gating removed | the edge case | `the top row cannot go up` |
  | the selection does not follow the moved line | the repeat-press case, alone | `last` back at the bottom |

  A sixth, on the fill half: removing the observer's height gate fails the
  neighbour-grows case **alone** while the fill case passes. Never place any of these six in
  the repository.
- **And one whole-file baseline, which the environment chase produced as a by-product.** A
  complete run against a served tree holding the committed `doc-table-core.js` and
  `documentations.html` and nothing else changed failed **exactly** the six cases this task
  adds — 116 through 121 — and passed all 170 others. That is the cleanest statement of
  fail-first available: not six separate arguments, one run in which precisely this task's
  cases are red and nothing else is. It is also why the per-mechanism baselines above still
  earn their place — this one proves the cases need the feature, those prove each case needs
  its own half of it.
- **A limitation found by reasoning, not by a failure, and worth the paragraph it cost.**
  Bands mean a merge gluing a whole axis freezes that axis — and a full-width
  `| Total | << | << |` footer, which is in this repository's own paste examples, does
  exactly that to every column. The first implementation reported it as "This is already
  the first column", which is true of a one-column table and unactionable here, so
  `canMoveLine` now names the single-band case specifically. Reordering INSIDE a region
  was considered and rejected: the rectangle would survive it, but the owner cell would
  start drawing text that had been covered, which reads as loss. **The general point is
  that a refusal inherited from a general rule still has to be phrased for the case that
  actually triggers it** — the user cannot act on a reason that describes a different
  situation.
- **A real usability defect the tests surfaced rather than the code reading.** With the
  selection left pointing at the coordinate a move had emptied, a second press of the same
  button moved whatever slid into it — the first click did what was asked and the second
  undid half of it, which is worse than a button that does nothing. `canMoveLine` now returns
  `to`, computed where the band arithmetic lives rather than at the call site, and a browser
  case presses the same button twice.
- **Two defects in this task's own tests, both caught by reading the message.** (1) The
  "never changes cell text" case compared rows joined into strings — but a COLUMN move
  legitimately reorders the cells inside a row, so it failed on exactly the permutation it
  had asked for. It compares the multiset of cells now. (2) The band case first waited for
  the *right answer* to appear in `track_db`, so a wrong move timed out instead of reporting
  itself; against the `lineBands` baseline it produced a bare `waitFor timed out` and proved
  nothing. It waits for the write to LAND and then asserts, and the same baseline now fails
  with the actual rows. **A case that dies on its own `waitFor` says the control is
  unreachable, not that it is wrong** — that lesson is now in this file four times, in four
  shapes.
- **Environment note, and the wrong turn taken chasing it is the part worth keeping.** Two
  consecutive `node tests/run.js` runs failed the SAME single subtest — `a soft flaw (a
  dangling activeSlotId) still loads and stays editable`, on `waitFor timed out after
  15000ms — progress.html mounting`. Twice is not a flake you may wave away, and this task's
  first three attempts to clear it all proved nothing:
  - It passes run ALONE, and the whole 33-case malformed-`track_db` section passes together.
    Neither is evidence: the failure needs the cumulative state of a full run to appear.
  - Capped at the first 98 cases it passes on BOTH trees — but the cap changes the harness
    (direct `node file.js` rather than `node --test` after fourteen offline suites), so that
    comparison answers a different question than the one asked.
  - A full run against a pristine served tree passed case 98 — but it was run DIRECTLY, not
    through `run.js`, so it too was unmatched. **A control that differs from the failing run
    in two ways isolates neither.** On that single unmatched pass this task briefly concluded
    the regression was its own; it was not.
  The matched control — `TRACK_TEST_ROOT=<pristine> node tests/run.js`, same harness, same
  machine, only the two product files reverted — settled it by failing case **101** (`a
  healthy database is untouched by the load boundary`, which mounts all five pages in a loop)
  while passing 98. **Both trees drop a heavy page-mount case; which one falls over varies
  per run.** The cause is structural: every one of those mounts pulls React, ReactDOM, Babel,
  Tailwind and three Firebase scripts from `unpkg` and `gstatic`, and this session hit three
  outright CDN failures. `progress.html` loads *nothing* this task changed — checked, not
  assumed — so no causal path existed in the first place.
  **Generalise it: when a browser-layer failure reproduces, build the control that differs in
  exactly ONE variable before believing either verdict.** A reproducible failure is not proof
  of causation, and a single green control is not proof of innocence.
- **Environment note, and it is a new one.** Three separate browser runs failed on
  `realErrors` being non-empty with `ERR_CERT_VERIFIER_CHANGED` / `ERR_SOCKET_NOT_CONNECTED`
  fetching Firebase and Tailwind from their CDNs, plus the `ReferenceError: firebase is not
  defined` that follows. Every one passed on an immediate re-run. These pages load four
  scripts from `gstatic.com` and `unpkg.com` at mount, so **any** case in this suite can fail
  on a network blip in a way that looks like a product regression and even lands on a
  plausible-looking assertion. Read the actual `realErrors` payload before believing one.
- **Not covered, and stated plainly.** The four buttons live in the editor-body `.doc-chrome`
  strip, which has **no** `@media (hover: none)` fallback — only `.docs-sidebar
  .doc-row-acts` gets one — so on a touch device the whole table chrome stays at `opacity-0`
  and this feature is **unreachable**. That is pre-existing and not introduced here, but it
  is the largest gap in this entry and it is a real one: the complaint that prompted the work
  may well have come from such a device. Print output of a filled merged cell was reasoned
  about and looked at only through the existing print rules, never printed. Real touch
  hardware and the live Firebase project are unverified as ever.

### Creating work from a calendar day (2026-08-31)

- **No data-contract change at all.** The slot stays at **23** fields, nothing was added to
  `SLOT_FIELDS`, and the hand-written CONTRACT lists in `tests/schema.test.js`,
  `tests/browser.test.js` and `tests/lib/fixture.js` needed no edit — a Task or Routine is an
  ordinary node in the existing `goals` tree and an Action is an `saActions` record plus its
  `saEntries` row. `styles.css` was **not** touched (Tailwind utilities only) and no shared JS
  module changed, so **no `?v=` moved**. The offline suites are untouched and pass identically
  under all five swept timezones. This task adds **five** browser cases and one prop
  (`setSaActions`) to `SchedulePanel`.
- **No new date code, which is the cheapest part of the change.** The picker is opened per-day and
  already holds `ds`, a local calendar day string, so nothing here constructs a `Date` and the
  `toISOString().split('T')[0]` hazard is not in play at all.
- **Reuse rather than a second definition.** The goal branch is one `setGoals` updater composing
  `addChildAndTransferNotes` (so the first-child note transfer behaves as it does from the Goals
  panel) with `updateSchedule` (which already forks on `taskType`). The action branch mirrors
  `assignSAToDate`. `taskParentOptions` is the only new function, and it is deliberately NOT
  `getAllParentNodeIds`: that one answers "which nodes already have visible children", which is
  the wrong question — a leaf is a perfectly good parent for a new task, it simply stops being a
  leaf, and excluding leaves would hide most of the tree from the control that needs it.
- **Fail-first: three doctored baselines, and their failure sets are exactly DISJOINT.** Each was a
  `TRACK_TEST_ROOT` of symlinks to the repository plus **one** `progress.html` with a single rule
  reversed, and the builder **prints the root it serves** on every run — an earlier task in this
  file records a false all-green from a mis-set variable:

  | doctored | fails, alone | on |
  | --- | --- | --- |
  | the `updateSchedule` step dropped (created, never dated) | the task case and the routine case | `expected '<today>', actual undefined` |
  | the `setSaEntries` push dropped (action created, no entry) | the supporting-action case | `0 !== 1` on the entry count |
  | the parent refusal removed **entirely** | the refusal guard | `false !== true` on Create being disabled |

  Every one failed on the assertion its case is **named** for, which is why the named claim is
  written first in each. `GUARD: creating from the picker writes no key progress.html does not own`
  passed against all three, as a guard must. Never place any of the three doctored copies in the
  repository.
- **The third baseline passed on its first build, and that was the finding.** It deleted the two
  refusal lines the case was written against — and all five cases went green, because the
  cross-tab membership check added later *also* refuses an empty `parentId`, so the behaviour was
  still there. The doctoring had removed part of a refusal rather than the refusal. Rebuilt to
  delete the whole block, it fails the guard alone. **Generalise it: when a refusal has grown a
  second path, a baseline that reverses only the first proves nothing — and it reads as
  all-green, which is indistinguishable from the case being wrong.** It is also the evidence that
  the three checks are not redundant: they fire in order so the message names the user's actual
  situation ("create a goal first" / "choose what this sits under" / "that goal is no longer
  there") rather than the last one to match.
- **One of this task's own cases failed for the wrong reason first, and fixing it is the point.**
  The supporting-action case originally waited for BOTH `saActions` and `saEntries` to be non-empty
  and then read them. Against the dropped-`setSaEntries` baseline it died on
  `waitFor timed out after 15000ms — the action and its entry reaching track_db`, which says the
  control is unreachable and says nothing about the entry. It waits for the **write to land**
  (`saActions` non-empty) and asserts afterwards, and the same baseline now fails on `0 !== 1`.
  This is the same lesson this file already records in four other shapes: **never wait for the
  right answer to appear.**
- **A defect found by reading the diff, which no test would have caught.** `addChildAndTransferNotes`
  and `updateSchedule` both walk for an id and return the tree **untouched** when they do not find
  it. A `parentId` pointing at a goal another tab had deleted would therefore have closed the modal
  having written nothing at all — the typed task simply gone, with no error anywhere. The refusal
  now checks the chosen parent is still in the options list. It is covered by code reading only:
  exercising it needs a genuine cross-tab `storage` refresh landing between the modal opening and
  Create being pressed, and the committed suite does not drive that here.
- What the cases assert beyond the reversals: the new node is a leaf with `completed: false` and a
  string id from `TrackStorage.newId()`; a routine occupies the day through `routineDates[day]` and
  leaves `scheduledDate` alone, which is the arm the plain-task case never reaches; an action's
  entry points at the action it was created with; and the refusal asserts the **Cancel path** —
  `track_db` byte-identical after clicking the disabled button anyway.
- Nothing here deletes or clears, so nothing asks for confirmation. That is deliberate and sits
  beside merge/unmerge and line-move in the destructive-control rule's exemptions.
- **Not covered.** Real touch hardware — the bar is ordinary form controls, but it is reached
  through a 28px day-header button this repository has already had reachability trouble with, and
  a real device pass is owed. The cross-tab parent refusal above. The live Firebase project and
  print output, as ever; the picker is a modal and prints nothing.

### The Home legend became the filter (2026-09-05)

- **No data-contract change at all.** Nothing was added to `SLOT_FIELDS`, the hand-written
  CONTRACT lists in `tests/schema.test.js`, `tests/browser.test.js` and `tests/lib/fixture.js`
  needed no edit, and nothing here reaches `track_db` — the GUARD case asserts it byte-identical
  across the whole interaction. The filtering machinery already existed: all three collectors in
  `calendar-core.js` take `opts.hidden` and `documentations.html` was already a caller; Home
  simply passed nothing, which its own comment said in as many words. `styles.css` changed, so
  `?v=7 → ?v=8` in **all five** pages. This task adds **five** browser cases and no offline ones.
- The new browser key is `track_home_cal_hidden`; its rules are in the data-contract section
  above. The `home` segment is load-bearing rather than decorative — NOTES keeps a Progress
  schedule filter as a live idea, and that surface must not inherit Home's choices.
- **Only five of the thirteen categories are switchable here, and that is the user's decision,
  not an oversight.** The legend has always drawn exactly these five, and the ask was to make the
  legend clickable. The other eight stay unfiltered on Home.
- **Fail-first: four doctored baselines, and their failure sets are NOT disjoint — which is worth
  stating plainly, because every previous entry in this file got to claim disjointness and this
  one cannot.** Each was a scratch tree of symlinks to the repository plus **one** `index.html`
  with a single rule reversed. The runner executes the REPOSITORY's `tests/browser.test.js` and
  points only the HTTP server at the doctored tree via `TRACK_TEST_ROOT`, which sidesteps the
  realpath trap this file records (a symlinked `tests/` resolves through to the repo's own modules
  and gives a false pass) by not copying `tests/` at all. It prints the served root and its md5
  beside the repository's on every run, and **refuses to run a tree that is byte-identical to the
  repository** — an earlier task here lost a run to a mis-set variable reading as all-green.

  | tree | reversal | fails | passes |
  | --- | --- | --- | --- |
  | **A** | the three collector calls reverted to no-opts | dots, milestones, reload, corrupt | GUARD |
  | **B** | `calReadHidden` replaced by a module cache initialised `[]` | reload, corrupt | dots, milestones, GUARD |
  | **C** | the hidden set narrowed to the CATS keys on its way out | milestones, reload | dots, corrupt, GUARD |
  | **D** | the read unhardened to `JSON.parse(getItem(k) \|\| '[]')` | corrupt | dots, milestones, reload, GUARD |

  Every failure landed on the assertion its case is **named** for — no `waitFor` timeouts — which
  is the property that matters more than disjointness. `D ⊂ B ⊂ A` and `C ⊂ A`, but **B and C
  contain each other's complement**: B fails the corrupt case and passes milestones, C does the
  reverse. So each of the three narrow cases is individually load-bearing — the dot case is the
  only thing separating A from the rest, the milestone case the only thing separating C from B
  and D, and the corrupt case the only thing separating D from C. The reload case alone would
  catch A, B and C but never D. Never place any of the four doctored copies in the repository.
- **The absence baseline was run first and deliberately not counted as evidence.** Against the
  untouched tree all five cases died on the same `waitFor timed out — the Home legend toggles`,
  which says the control does not exist and nothing about the behaviour each names. That is the
  weak outcome this file already records from the TOUCH-sidebar work; the four trees above are
  the actual evidence.
- **A `waitFor` timeout was turned into a named assertion, and the case is materially better for
  it.** The corrupt-value case first failed against tree D with a bare timeout — because a stored
  `'42'` makes `new Set(42)` throw out of `buildBuckets` → `renderCalendar` → `renderSlots`, so
  the legend is never built. True, but indistinguishable from "the control was never written".
  `renderSlots` fills `#slot-list` **before** calling `renderCalendar`, so the case now waits on
  the slot list — proving the page script ran — and then asserts the five toggles exist. Tree D
  now fails with `the calendar survived the stored value 42 (it did not throw out of
  renderCalendar)`, which names the mechanism. **Generalise it: when the symptom under test IS a
  dead render, find the thing that renders BEFORE it and wait on that instead**, or the evidence
  is a timeout that reads the same as a missing selector.
- **A defect in this task's own test, found by reading the design rather than by running it.**
  The corrupt-value case asserted all four dots present for every seeded value — including
  `'["note",7,{}]'`, where the clamp correctly keeps `note` and the right answer is three dots.
  Worse than a wrong number: a uniform "everything is shown" expectation would also have passed
  against a reader that bailed to `[]` on the first bad member, silently discarding a real stored
  preference. Each value now carries its own expectation, and `'["note",7,{}]'` is the one that
  still hides something. It was independently confirmed by a concurrent full-suite run that
  caught the old assertion at `3 !== 4` before the fix landed.
- The clamp is the load-bearing half of the reader and is why the hidden set can be handed to
  **all three** collectors rather than only the two that read these five keys. Without it a stray
  or hand-edited `"task"` would reach `buildDaySchedule` and hide the Home day preview's goal
  tasks with no control on screen to bring them back; with it, every key that can hide something
  has a visible toggle. The corrupt-value case seeds exactly that and asserts the day preview
  still draws its block.
- The growth rings keep their explicit `buildBuckets(slot, y, m, null)` and gained a comment
  saying why: they are the workspace's record, not a view of it. A future "make this consistent"
  pass is the thing that comment exists to stop.
- Keyboard focus is restored by hand after each toggle. `renderCalendar` does
  `legend.innerHTML = ''`, so the button just pressed no longer exists — a regression this design
  introduces rather than inherits, since the legend had no focusable children before.
- **Not covered, and stated plainly.** Real touch hardware: the rows gained vertical padding for
  a tap target and the legend wraps to two lines on a phone, but nothing was tapped on a real
  device. Print output was not looked at — there are no `@media print` rules for `body.home` at
  all, so the legend prints as it always has, now with buttons in place of spans. The live
  Firebase project, as ever. The cross-tab branch is covered by code reading only: the committed
  suite drives no second Home tab, so the claim that another tab's toggle re-renders this one
  rests on the `storage` listener being the same one `track_db` already uses.
- **Environment note.** Another session was landing a large "schedule paste" feature in this
  repository throughout this task — `calendar-core.js`, `schema.js`, `progress.html`,
  `documentations.html` and `tests/` all changed under it, and `tests/browser.test.js` changed on
  disk mid-edit. Its work was preserved, and the dependencies this task relies on were re-checked
  against the moved files rather than assumed: `CATS` is still the same four entries, and the
  `ref` entry that feature added to `FILTERS` is deliberately not in `CATS`, so this legend is
  unaffected. That session's own run reported `export → import preserves docPageId and every
  canonical field` failing at `24 !== 23` — a 24th `SLOT_FIELDS` row landed without the
  hand-written CONTRACT lists following it. That failure is that feature's to resolve and was
  left alone.

### JSX accents routed through the theme (2026-09-05)

- **No `track_db` change at all.** The slot stays at **24** fields, nothing was added to
  `SLOT_FIELDS`, and the hand-written CONTRACT lists in `tests/schema.test.js`,
  `tests/browser.test.js` and `tests/lib/fixture.js` needed no edit — nothing here is
  persisted, and every case asserts `track_db` untouched by construction (they only read).
  `styles.css` changed, so `?v=8 → ?v=9` in **all five** pages. The offline suites are
  untouched and pass identically under all five swept timezones. This task adds **8** browser
  cases and **10** `data-accent` hooks (9 literal, plus `today-cell` written conditionally);
  scope was `progress.html` only, by the user's choice.
- **The defect was measurable, not merely aesthetic, and measuring it first is what shaped the
  fix.** On the three Grit surfaces the JSX literals ran from **1.43:1** (cyan `#22d3ee`)
  through amber 1.60, emerald 1.89, violet 3.16 to indigo 3.34 — every one under the 4.5:1 bar
  this repository already asserts for text. The sharpest single instance: the donut's `0%`
  label rendered `rgb(226,232,240)` on a `#f1f3ee` surface, which is invisible rather than
  merely wrong. **Measure before choosing a mechanism** — the numbers are what turned "route
  these through the theme" into a per-role token table with a test that can fail.
- **A correction that changed the plan mid-task, and it is the lesson worth carrying.** The
  approved plan claimed Night needed no fix and would be byte-identical. That was checked
  against the wrong surface set; re-measuring showed indigo at **3.43:1** and violet at
  **3.62:1** on the *Night* surfaces too. Three hues genuinely passed and stayed byte-identical;
  two did not and moved one Tailwind shade lighter. **A claim of "no change here" is a
  measurement, not a default** — and it was the second measurement, not the first, that was
  right.
- **Fail-first, and the hooks landed as their own step.** The `data-accent` hooks went in
  alone and `node tests/run.js` was run to **all 16 suites green** before one colour moved, so
  no later failure could be blamed on a missing hook (the TOUCH-sidebar lesson). Then the cases
  were run against the untouched tree: **6 of the 7 failed**, each on its own named assertion or
  on `--color-accent-live is undefined` — never on a `waitFor`. The one that passed was the DATA
  guard, which is what a guard is for.
- **That first run also caught a defect in this task's own tests, and it is the reason to read
  the message rather than the count.** A case written as `GUARD: under Night the donut arc
  renders the indigo it always has` failed with `rgb(79, 70, 229)` where it expected
  `rgb(99, 102, 241)` — because `DonutChart` picked `#4f46e5` below 50% and `#6366f1` above, and
  the seed sat at one of three tasks done. A guard that fails against the tree it is supposed to
  describe is not evidence of a bug; it is a wrong assertion. Combined with the Night contrast
  correction above, the case was rewritten into `ACCENT: under Night the donut arc brightens to
  the tuned indigo` and now names both discarded shades explicitly.
- **Six doctored baselines, each a tree of symlinks plus ONE file.** The runner **prints the
  served root and the doctored file's md5 beside the repository's, and REFUSES to run if they
  are byte-identical** — it caught a mis-anchored doctoring attempt on its first use, which is
  exactly the false all-green this file already records losing a run to. It also verifies the
  symlink count, after a failed glob served a half-empty tree and every case failed for a
  reason unrelated to the bug.

  | doctored | fails, alone | on |
  | --- | --- | --- |
  | `progress.html` — `DonutChart`'s colour const reverted to the indigo literals | the donut case **and** the Night-arc case | `the donut arc strokes the accent token, not indigo` / `Night: the arc is the tuned indigo-400` |
  | `progress.html` — **only** the donut ring track back to `stroke=` | the donut case | `the track ring is the surface-strong token` |
  | `progress.html` — **only** the hero ring track back to `stroke=` | the hero-track case | `the hero track is the surface-strong token` |
  | `styles/styles.css` — the **Grit** `--color-accent-study` deleted | the contrast case | `worst accent pair is --color-accent-study on --color-surface-muted at 2.03:1` |
  | `styles/styles.css` — the Grit `.text-cyan-*` rule un-repointed to a stale hex | the class-sibling case | `rgb(31, 85, 96)` vs `rgb(42, 98, 112)` |
  | `progress.html` — **only** the today outline back to `'1px solid #6366f1'` | the today-outline case | `the today outline is the accent token, not indigo (rgb(99, 102, 241))` |

  The two ring-track baselines are the point: each fails its own copy's case while the other
  passes, which is the direct proof that two copies of one literal are asserted **separately**
  and neither can hide behind a passing sibling. Never place any of the six in the repository.
- **Two cases separate value from relationship, and the Grit-token baseline proves it.** With
  the Grit `--color-accent-study` deleted the token falls through to its Night value — so the
  class rule, which now points *at the token*, moves with it and the **class-sibling case still
  passes** while the contrast case fails. That is not luck; it is the single-definition property
  working, and it is why both cases exist.
- **One GUARD case passes on both sides by design.** `GUARD: the hero ring ARC keeps its goal
  colour in BOTH themes` pins that `heroColor` is `PALETTE[activeIdx]` — a goal's identity, not
  chrome — and it survived every baseline. It is the thing standing between this work and a
  later "finish the job" sweep flattening the goal palette. Note the trap it exists to guard:
  the hero arc is SUPPOSED to be indigo, because `PALETTE[0]` is `#6366f1`. Never write a
  sweeping "nothing in this panel computes to indigo" assertion — assert `[data-accent]`
  elements only.
- Deliberately **not** converted, and the reason is one silent failure mode: the
  `mm.color || '#6366f1'` fallbacks at six sites feed `color + '22'` / `col + '99'`
  concatenations downstream, and `'var(--x)' + '22'` is an invalid declaration that renders
  transparent with nothing in `realErrors`. They stay literal until their consumers are
  audited. The `${tint}12` day-cell tint and the `#4f46e530` block tint are the same shape.
- Also **not** converted, and this one is a judgement call rather than a hazard: the two SIR
  session badges in the day-header strip are three-part triples
  (`{backgroundColor:'#713f12', color:'#fde047', border:'1px solid #a16207'}` and its emerald
  twin). Each is internally self-consistent and legible in both appearances because both halves
  are specified — but a chip needs a `-soft` fill and a border token, and neither
  `--color-warning-soft` nor a border partner exists. Converting them means widening the token
  vocabulary, so it belongs with the two canvas pages, not bolted onto this pass.
- **The completeness check that closed the pass** was a grep of `progress.html` for every
  accent-family literal. All that remain are the DATA arrays, the six deferred
  fallback-into-concatenation sites, the two alpha-concat literals and the SIR badges above —
  i.e. exactly the "do NOT touch" list and nothing that was simply missed. Repeat that grep
  before claiming this kind of sweep is finished; a converted site is easy to see and a
  forgotten one is not.
- **Environment note, and it is the 2026-08-26 diagnosis repeating exactly.** A full run
  crawled — 146 browser subtests in 12 minutes where the whole suite normally takes 9.5 idle.
  There was exactly ONE `tests/run.js` alive (mine) and the process count proved nothing;
  `ps -eo pid,etimes,time,pcpu --sort=-pcpu` named the cause immediately: GNOME's
  `tracker-extract` at **53.8%** with `tracker-miner-fs` behind it at 16.4%, indexing for
  twelve minutes. **Read what is burning CPU, not how many test processes exist** — and skip
  `ps`'s own row, which always reports ~100%.
- **The repository was restructured by a concurrent session in the middle of this task** —
  every module moved to `scripts/`, the stylesheet to `styles/`, the format docs to `docs/`.
  All of this task's edits survived because `git mv` preserves content, and the `?v=9` bump
  composed with the path change rather than colliding. But the baseline harness broke silently:
  its `*.js` glob stopped matching at the top level and served a tree with no scripts, which
  presented as *every case failing*. **A baseline that fails everything is a broken harness
  until proven otherwise** — a real regression fails a subset.
- **What was run.** `node tests/run.js` end to end **twice**, and only the second counts. The
  first passed all 16 suites at 216 browser subtests — but the `md5sum -c` taken across it
  showed `tests/browser.test.js` had changed while it ran, because this task edited a comment
  and added its eighth case mid-run. The change was provably inert there (node had already
  parsed the file), and it would have been easy to reason it away; it was re-run instead. The
  final run: **all 16 suites pass** — calendar-core and schema under all five swept timezones
  with identical results, true-storage-core, graph-layout, doc-table-core, schedule-paste-core,
  cdp-cleanup, and **217 browser subtests, 0 failures**, with `md5sum -c` confirming the tree
  **byte-identical across the whole run** and `git log --oneline -1` unchanged at both ends.
  `node --check` passes on all ten modules in `scripts/`.
- **Not covered, and stated plainly.** `sir-ks02.html` (101 literals) and `true-storage.html`
  (37) are untouched and still paint their chrome from JSX — see NOTES. Four `[data-accent]`
  hooks are in place but only some are asserted: `today-cell` is reached through
  `progress.html#milestones` and covered, while `leaf-pip`, `ms-seg` and `mm-bar` need a view
  or a seed this task did not build — `toLearn` + `mmTargets` was tried and still left
  `mmProg.total` at 0 — so those three surfaces rest on code reading plus the shared `ACCENT`
  map. Print output of the recoloured chrome was **not looked
  at**. Real touch hardware and the live Firebase project are unverified as ever.

### A pasted timetable, drawn as a read-only backdrop (2026-09-05)

- The slot went from **23 to 24 fields** — `refSchedules` is a real `SLOT_FIELDS` row, the
  first added since `trueStorages`/`trueStoragePos`. That made the seven hand-written
  contract lists earn their keep, and **one of them was found only by running the suite**:
  `tests/browser.test.js`'s `assert.equal(Object.keys(imported).length, 23)` in the
  export→import case, which the plan had not counted. The other six failed immediately and
  by name. One new offline suite, `tests/schedule-paste-core.test.js` (**26** cases),
  registered in `UNSWEPT_FILES`; suites go 15 → **16**. Offline cases go 142 → **168**
  (calendar-core 88 → 106, schema 54 → 62), identical under all five swept timezones. This
  task adds **13** browser cases.
- **`node tests/run.js`: all 16 suites pass** — 206 browser subtests, 0 failures, in 17
  minutes. `node --check` passes on all ten shared modules.
- **The sweep decision is asserted, not merely claimed.** `schedule-paste-core.js` is in
  `UNSWEPT_FILES` because it holds no date code, and its suite carries a **structural case**
  that greps the module (comments stripped first) for `new Date` / `Date.now` / `getDay(` /
  `toISOString`. If that ever fires, the suite has moved to the wrong list. All
  weekday-to-calendar-day resolution lives in `calendar-core.js`, which is swept. That first
  attempt failed on the file's own PROSE explaining why it constructs no Date — strip
  comments before grepping source for a construct you also write about.
- **Fail-first, browser: two doctored baselines, and their failure sets are exactly DISJOINT
  — zero overlap.** Each `TRACK_TEST_ROOT` held symlinks to the repository, a REAL copy of
  `tests/`, and **one** file whose `refOccupies` dropped the weekly arm:
  - doctored **`calendar-core.js`** → **2** failed, `HOME draws the same class` and
    `DOCUMENTATIONS draws the same class`. Every Progress case passed.
  - doctored **`progress.html`** → **1** failed, `PROGRESS draws a weekly class`. Both
    read-only surfaces passed.

  Each failed on its own `deepEqual` — `rs-w` absent while `rs-o` remained — not on a
  timeout. This is the direct proof `progress.html` needs its own copy of the predicate.
  Never place either doctored file in the repository.
- **Getting to that cleanliness took a restructure, and it is the lesson worth carrying.**
  The first version of every case opened with `waitFor(REF_IDS_ON, …)` — waiting for the
  RIGHT ANSWER. Against the doctored trees six cases died on that `waitFor`, which says the
  control is unreachable and says nothing about the claim each case is named for. They now
  wait on a landmark true on BOTH trees (the ONE-OFF entry, which no doctoring of the weekly
  arm can remove) and then assert. Three further cases — the untickable/undraggable one, the
  overlap GUARD, and the popover — were re-seeded with a one-off entry outright, because
  their claims are about element shape, geometry and the popover and have nothing to do with
  weekday resolution. That is what turned a 4-and-2 overlap into a clean 1-and-2 split.
- **Fail-first, offline:** a doctored `schema.js` with `refScheduleErrors` unwired failed
  exactly **3** of the 8 new schema cases — the three that assert the checker RUNS. The other
  five are guards covering defaults and `normalizeSlot`, which come free from `SLOT_FIELDS`
  and pass on both sides by design.
- **Three defects in this task's own tests, all found by reading the failure message.** (1)
  `2031-09-08` was asserted not to be a Monday; it is one — check a weekday, never assume it.
  (2) `refSpan('25:00')` was expected to return `null`; `minsOf`/`hhmmOf` CLAMP, which is what
  every other stored time in `calendar-core.js` already does, so the case now pins the clamp
  and names the validate-on-write / tolerate-on-read split. (3) A malformed range bound was
  expected to make an entry occupy nothing; see below.
- **One design question the tests forced into the open, and the answer is written into the
  data contract.** A MALFORMED `from`/`until` reads as ABSENT — open in that direction —
  matching `blockDay`'s treatment of a malformed `blockDate`. Occupying nothing was tempting
  because the blast radius is larger here (an unbounded weekly entry draws on every matching
  weekday the user scrolls to), and it was rejected anyway: a backdrop drawn too often is
  noisy, visible and deleted in one click, while an entry that occupies nothing is INVISIBLE.
  `schema.js` warns about the value so the user is told which record is wrong. An offline
  case pins the decision rather than leaving it to whichever branch runs first.
- **The mechanism for "untickable, undraggable" is an ABSENCE, deliberately.** The Progress
  block carries no `onMouseDown`, no `onTouchStart`, no resize handle, no checkbox and no `✕`;
  the two read-only layers carry `pointer-events: none`. A guard inside the shared drag
  handler would have been one more rule to remember at one more call site. The case asserts
  both the absence and the consequence — a synthetic drag across the grid leaves `track_db`
  byte-identical on the raw string.
- **`refBlocks` is a SEPARATE array on `buildDaySchedule`**, never mixed into `blocks`. A
  browser case measures a real block's width and height with and without a timetable behind
  it and asserts they are identical, which is the overlap-layout half of "show both, always".
  The empty-state branch on all three surfaces had to learn about it too — without that, a
  day holding only classes says "Nothing scheduled" over a full timetable.
- **Every documented example was fed through the parser** — 3 fenced blocks in
  `SCHEDULE-PASTE.md` plus the example inside the in-page `SCHEDULE_AI_BRIEF`, extracted from
  `documentations.html` itself. All 4 parse. A spec that ships an example the parser rejects
  is worse than no example. That check was a task-owned script and cannot be re-run from
  `node tests/run.js`; re-check by hand if the examples change.
- **Environment note, and it is the `f29f3cf` hazard twice in one task.** Another session was
  building the Home calendar legend-as-filter in `index.html` throughout, and edited
  `AGENTS.md`, `README.md`, `NOTES.md` and `tests/browser.test.js` mid-run — twice, caught
  both times by an `md5sum` taken before and checked after. Its in-flight work is in the same
  diff and was preserved, not reverted. My 13 cases were re-run against the final file
  afterwards and all pass.
- **A one-variable control saved a wrong accusation, and this is the sharpest instance of
  that rule this file records.** A full run reported
  `HOME: a corrupt or out-of-scope legend preference…` failing. Running that case against a
  tree with `calendar-core.js` reverted to HEAD made it PASS, which looked like proof my new
  `FILTERS` entry had broken it. It was not: that comparison changed TWO variables — the
  module version AND isolation (1 case vs 206). Running the same case in isolation against
  the UNMODIFIED working tree also passed. The real cause was that the other session had
  corrected its own in-flight expectation (a uniform `dots: 4` became per-value, `dots: 3`
  for `'["note",7,{}]'`) while the run was in flight. **Build the control that differs in
  exactly ONE variable before believing either verdict** — a green control is not proof of
  causation any more than a red one is.
- **Not covered, and stated plainly.** No image is ever read: the transcription happens in
  whatever AI the user hands the picture to, so its accuracy is outside this repository
  entirely — the same boundary `TABLE-PASTE.md` draws. Real touch hardware is unverified; the
  Progress backdrop takes a click to open its popover and has not been tapped on a real
  device. Print output of a backdrop block was reasoned about from the existing `@media print`
  rules and **not looked at** — no page has been printed. The Home calendar's legend has no
  Timetable row (the backdrop is switchable only from a Documentations calendar block), which
  follows from keeping `ref` out of `CATS` and is a real inconsistency between surfaces. The
  live Firebase project, as ever.

### Aligned cells, and headers by declaration (2026-09-05)

- **No `track_db` slot change at all.** The slot stays at **24** fields — `align`, `head`
  and `headCol` are item-level keys inside a block inside the existing `docPages` list —
  so the hand-written CONTRACT lists in `tests/schema.test.js`, `tests/browser.test.js`
  and `tests/lib/fixture.js` needed no change. `styles.css` was **not** touched:
  `text-left/center/right` and `align-top/middle/bottom` are Tailwind core utilities and
  the header styling reuses the exact class string row 0 always had, so the only `?v=`
  moved is `doc-table-core.js?v=3` → `?v=4` in `documentations.html`, its only loader
  (the file has since moved to `scripts/` under the separate repository-layout work).
  Offline cases in `tests/doc-table-core.test.js` go 73 → **103** (still run once, not
  swept — no date code); this task adds **three** browser cases. Both halves of NOTES
  Proposal 16 landed in ONE change, which was the proposal's own condition — the paste
  spec migrated once, and `TABLE-PASTE.md`, the in-page `TABLE_AI_BRIEF` and the token
  table were rewritten in the same edit.
- **Fail-first, offline: 30 cases against the untouched tree — 28 failed, and the two
  that passed are the point.** `GUARD: a table that was never aligned gains no align key
  from withRows` and `GUARD: a table with no alignment gains no align key from a move`
  assert an ABSENCE, which is trivially true before the feature exists — they became
  meaningful only after it. Of the 28, most died on `T.alignAt is not a function`, which
  is just what a new export looks like; the load-bearing failures were the ones landing on
  real assertions against functions that already existed — `withRows` (the BOUNDS case),
  `moveLine` (both INDICES cases), and the parse/format/round-trip cases. The
  module-surface case caught the seven new exports, exactly as it is for.
- **Fail-first: four doctored baselines, and both pairs of failure sets are exactly
  DISJOINT.** Each was a scratch tree of symlinks plus ONE doctored `doc-table-core.js`;
  offline baselines carried a REAL copy of `tests/` (the realpath trap), browser baselines
  ran the repository's suite with only the HTTP server pointed at the tree; every runner
  prints the root it serves and REFUSES a tree byte-identical to the repository:

  | doctored | fails, alone | on |
  | --- | --- | --- |
  | `moveLine` skips the align remap (the `withRows` trap) | the INDICES case and the COLUMN-move case | `r: 0` where `r: 1` was expected |
  | `withRows` never re-normalises align | the BOUNDS case | a dropped row's entry surviving |
  | `isHeaderCell` reverted to the old `r === 0` literal | the header case and the paste case | `'110000' !== '111100'`, and the preview's `data-head` map |
  | `withAlign` always writes, never deletes | the align case AND the PRE-EXISTING `a pasted table with nothing merged is stored with NO merges key` | `Object.keys` gaining `align` |

  That last row is the finding worth keeping: the existing whole-shape guard
  (`Object.keys === ['id','type','rows']`) failed against a doctored NEW field with no
  edit to itself — the old case genuinely covers the new fields, rather than merely
  coexisting with them.
- **A defect in this task's own test, the padding-vs-meaning shape.** The separator-row
  case asserted `/---:/` where the product emits `--:` for a narrow column — the dash
  count is padding to the column's width, so the case pinned the RENDERING of a statement
  rather than the statement. It asserts a re-parse of the emitted text now. Generalise:
  when an output is padded for legibility, assert what it parses back to, never its
  spelling.
- **A tooling defect that reproduced the leak shape this file already records.** The
  ONLY_PATTERN preload (rebuilt per the 2026-08-23 note; it turned a ~14-minute iteration
  into ~30 seconds) first wrapped the TestContext in `Object.create(t)` — and
  `t.after` reads a private field, so it threw `Cannot read private member #test`,
  AFTER `Browser.launch()` and BEFORE the after-hook registration. Result: a node process
  alive forever on a live CDP connection, killed by explicit PID. The fix is a Proxy that
  binds every method to the REAL context. A wrapper around an object with private fields
  must delegate `this`, not inherit.
- **Every documented example still parses — 9 of them, 0 rejected** (8 in `TABLE-PASTE.md`
  including the new two-row-header worked example, plus the block inside
  `TABLE_AI_BRIEF`), fed through `parseTableText` from a task-owned script that cannot be
  re-run from `node tests/run.js`. Its first run rejected example 1 — the checker had kept
  the blockquote `> ` prefixes no rendered chat ever shows. The checker was wrong, not the
  example; strip the quoting a reader never sees before feeding a parser.
- What the browser cases assert beyond the reversals: an alignment write leaves `rows`,
  `merges` and `colWidths` byte-identical in the same block (the seed carries all three);
  toggling the last alignment off DELETES the key; the header cycle stores `head: 2` and
  `head: 0` as real values and stores `head: 1` / `headCol: 0` as ABSENCE; `head: 0`
  draws no header at all; a pasted `head: 2` plus a colon-carrying separator row reach
  `track_db` expanded per drawn cell, with the PREVIEW asserted first — it renders the
  same `blockFromParse` block Insert stores; and none of the six alignment buttons nor
  either header cycler raises a dialog, pinning their place beside merge, unmerge and a
  line move in the destructive-control rule's exemptions.
- All **19** pre-existing table-section browser cases pass against the change (run
  narrowed, then again in the full suite), which covers the two whole-block `deepEqual`
  cases and the merge/move/width machinery the new fields ride beside.
- **Environment note — the `f29f3cf` hazard, live again.** Another session was landing
  the theme-accent work (`data-accent` hooks in `progress.html`, ACCENT browser cases)
  throughout this task, and this task's first full-suite run was killed on purpose:
  `formatTableText` was reworked to a single `normalizeAlign` pass WHILE the run was in
  flight, and a run against code since edited is not a run. The md5-before/after
  discipline is what made that visible rather than believed.
- **Not covered, and stated plainly.** Real touch hardware: the alignment and header
  buttons live in the same editor-body `.doc-chrome` strip as every other table control,
  which has no `@media (hover: none)` fallback — so on a touch device they are unreachable
  exactly as the merge and move buttons already were; that gap is pre-existing and this
  change widens what it hides. Print output was reasoned, not printed: the blanket flatten
  forces `color` and `background` only, so bold headers, `text-align` and
  `vertical-align` all survive by construction — but nobody has printed an aligned or
  two-row-header table. The live Firebase project, as ever. And `formatTableText` still
  has no page call site, so the round trip is pinned offline and exercised by no UI.

### Quest — a curated side list off the goal tree (2026-09-07)

- **No `SLOT_FIELDS` row, and that is the design rather than a saving.** `quest`, `star`,
  `questLearn` and `starLearn` are item-level keys on a goal node inside the existing
  `goals` list, so the slot stays at **24** fields, the hand-written CONTRACT lists in
  `tests/schema.test.js`, `tests/browser.test.js` and `tests/lib/fixture.js` needed no edit,
  and **nothing was migrated** — absence is already correct for every stored node. Export
  and import carry them on `normalizeSlot`'s unknown-key path with neither side naming them.
  A new offline guard in `tests/schema.test.js` asserts exactly that and is the direct proof.
  One new offline suite, `tests/quest-core.test.js` (**44** cases), registered in
  `UNSWEPT_FILES`: suites 16 → **17**. Final run: **all 17 suites pass** — calendar-core
  (107) and schema (65) under all five swept timezones with identical results,
  true-storage-core (24), graph-layout (21), doc-table-core (103),
  schedule-paste-core (35), quest-core (54), cdp-cleanup (13), and **251 browser
  subtests, 0 failures**, with `md5sum -c` confirming the tree byte-identical across
  the whole run and `git log --oneline -1` unchanged at both ends. `styles.css` changed, so `?v=9 → ?v=10` in all five
  pages; `quest-core.js?v=1` is loaded by `progress.html` and `index.html` only.
- **A real defect the fixtures nearly hid, and the most useful thing in this entry.** Ids in
  this application come from **two** counters and are not the same type: a goal node's id is
  a string from `TrackStorage.newId()`, a mind map's is a **NUMBER** from `sir-ks02.html`'s
  `nid()`. The module's first draft filtered every id list with a string-only test, which
  drops every real `toLearn` entry — the whole feature reading as "no quests" with nothing in
  `realErrors`. The 42 offline cases all passed, because they seeded `'mm1'`. It was found by
  checking `tests/lib/fixture.js` against the product before writing browser cases, not by
  running anything. **Generalise it: when a suite invents its own ids, check their TYPE
  against the code that mints them** — a convenient fixture can make an entire class of bug
  invisible. `isId` accepts both now and two numeric-id cases pin it.
- **Fail-first, offline: six doctored `quest-core.js` baselines, each one rule reversed.**
  Failure sets, in case order: the star gate → {5, 13}; delete-instead-of-`false` → {12};
  lists never deleting → {9, 16, 21}; `starRollup` descending past a starred ancestor →
  {32, 35}; the `toLearn` membership gate → {6, 9, 10}; `routineTicks` ignoring the stored
  day → {37, 41}. Every failure landed on the assertion its case is named for. Five of the
  six are pairwise disjoint; the two learn-list baselines share case 9 — the broad numeric-id
  regression case — but **neither set contains the other**, which is the property that
  matters. The builder copies `tests/` for real rather than symlinking it (`require` and
  `__dirname` resolve through the realpath and would load the repository's own module), and
  it prints both md5s and refuses a tree byte-identical to the repository.
- **Fail-first, browser: three transfer baselines that are EXACTLY DISJOINT SINGLETONS.**
  Each served a tree of symlinks plus one `progress.html` with the whole transfer deleted
  from one site — `addSubGoalAndMigrateTasks`, `nestGoalIntoGoal`, `nestSubGoalIntoSubGoal`.
  Each failed exactly one case and passed the other two, on a real assertion
  (`the QUEST moved down with it`, `undefined` vs `[10]`) rather than a timeout. That is the
  direct proof the three sites need three separate cases: the failure has three independent
  doors, and one case would let two stay open behind a passing sibling.
- **Fail-first, browser: three SURFACE baselines, all pairwise disjoint.** The
  `refSchedules` evidence shape does not apply here and saying so matters — it proves
  `progress.html` needs a *twin* because it cannot load `calendar-core.js`, whereas
  `progress.html` **can** load `quest-core.js`, so there is no twin and doctoring the module
  fails both surfaces by design. Disjointness therefore had to come from doctoring the
  surfaces: a `progress.html` whose tab stops pruning failed the Progress prune case **alone**;
  one whose starred list re-spells the walk at the call site failed the rollup case **alone**;
  an `index.html` whose panel stops pruning failed **only** Home cases. Never place any of the
  twelve doctored copies in the repository.
- **Two defects in this task's own tests, both caught by reading the message.** An
  incoherent `assert.equal(x, y ? undefined : undefined, 'sanity')` line, which failed
  against correct code; and `validateSlot` asserted to return a bare array when it returns
  `{ok, errors}`. Neither was a product finding.
- **TWO REAL BUGS found by a review pass AFTER the suite was already green, which is the
  part of this entry worth carrying forward.** All 17 suites passed, and both of these
  were still there. Neither was reachable by any case that existed at the time.
  - **A duplicated local-day helper.** `index.html` grew a private `questLocalDay()` even
    though the page already loads `calendar-core.js`, which exports `toDateStr` and has it
    pinned by a module-surface case. Two rules at once — no duplicate helpers, and one
    definition of a local day. Found by grepping the file for `getFullYear()` and asking
    what else was already there, not by running anything.
  - **A midnight rollover.** `today` was computed at render and closed over by the tick
    handler, so a tab left open past midnight filed the tick under YESTERDAY. The doctored
    baseline shows it is worse than a wrong label: the stored day stayed `2026-09-08` and
    the ids became `["r1","r2"]` — **yesterday's ticks carried forward into the new day**,
    which is the exact opposite of the reset the feature promises. The day is read inside
    the writer now.
  Each was pinned by a check, and each check was run against a tree with only that fix
  reverted: the failure sets are disjoint singletons. **Generalise it: a green suite means
  the cases you wrote pass, not that the feature is right** — the second read of the code,
  against the file's existing helpers, is a different instrument from the test run.
- A third check earned nothing and is worth naming as a trap rather than a finding: an
  assertion that `index.html` holds no `toISOString` anywhere failed on the file's own
  PROSE (a comment explaining why not to use one) and on the pre-existing export-filename
  date recorded in NOTES Proposal 3. Comments are stripped first now and the scan is
  scoped to `renderQuests`. That is the same trap `schedule-paste-core.test.js` already
  documents, hit again — **strip comments before grepping source for a construct you also
  write about, and scope the scan to the code you actually control.**
- Adversarial and scale passes found nothing further: a script payload and an
  entity-bearing title in a goal name are escaped on Home (the one surface that builds an
  `innerHTML` string rather than letting React escape) and pinned by a case; four malformed
  goal shapes white-screen neither page; 2040 nodes and a 900-level chain both render
  without a stack overflow. `taskType` was checked for the reverse hazard — a quested task
  becoming an omitted milestone node — and only ever converts milestone→task, so a stored
  quest cannot be made unreachable through the UI.
- **A test that failed for the right reason only after a fix this file already documents.**
  The nest-goal case first timed out: `onDragOver` sets React state and `onDrop` READS it, so
  a drop fired in the same synchronous block sees the pre-render value and bails. The
  dragover needs its own `evaluate` and a settle — the same lesson the priority-matrix case
  records, in a second shape. It also has to aim at the **centre** of the tab, since the
  handler nests between 30% and 70% of the width and reorders outside it; a careless
  coordinate would have silently tested reordering.
- **A near-miss worth recording because the discipline is what caught it.** The Home panel's
  smoke check reported horizontal overflow. Measuring `.cal-panel` the same way showed
  byte-identical geometry (`left: -7, width: 780` for both) — the 8px delta is the
  pre-existing scrollbar artifact `.cal-panel`'s own comment describes, absorbed by
  `body { overflow-x: hidden }`. The check was measuring `documentElement` rather than
  `body`. **Build the control that differs in one variable before believing a regression.**
- `body.home` was **not** given bottom padding. The quest panel repeats `.cal-panel`'s
  full-bleed trick instead, so the page still ends flush and the four other pages are
  untouched; the only edit to `body.home` is its comment, whose subject changed.
- **Not covered, and stated plainly.** Real touch hardware: the tab is a 7th button in a row
  that has cost this repository reachability trouble twice, and the picker's `+`/`✓` targets
  are small; nothing was tapped on a real device. Print output of the Home panel was **not
  looked at** — `body.home` has no `@media print` rules at all, so it prints as the rest of
  Home does. The cross-tab branch rests on code reading: the suite drives no second Home tab,
  so the claim that another tab's routine tick re-renders this one follows from the `storage`
  listener being the one `track_db` already uses. The live Firebase project, as ever. And
  `buildToLearnTree`'s missing cycle guard was found during this work and deliberately **not**
  fixed — it is recorded in NOTES, and `quest-core.js` sidesteps it by hanging to-learn rows
  flat rather than walking mind-map parents.
- **Two follow-up behaviours the user asked for after the first review**, both landing in the
  same shape as the rest: a per-node `questOrder` (drag to arrange WITHIN a goal, never
  across one, and never touching the goal tree) and a count on the collapsed starred row.
  Still no `SLOT_FIELDS` row — the slot stays at **24** and the offline schema guard was
  widened to five keys. Offline cases 44 → **54**; browser subtests 244 → **251**; `quest-core.js?v=1 → ?v=2` and
  `styles.css?v=10 → ?v=11` in all five pages.
- **The order baselines fail on DIFFERENT named assertions inside ONE case, which is why the
  case makes two claims rather than one.** Doctoring `questTree` to ignore `questOrder`
  trips *the quest view reads in the chosen order*; doctoring `withQuestOrder` to permute
  `children` as well trips *the GOAL TREE did not move — dragging a quest is not a
  structural edit*. The second is the direct guard on the user's decision that quest order
  is a view and not a restructuring, and nothing else in the suite would have caught it.
  A third baseline pinning the count to 1 fails the count case and the Home mirror.
- **The contention signature is that a DIFFERENT pair fails each run**, and that is worth
  more than any single re-run. Two consecutive full runs failed two cases each and the sets
  were disjoint: `malformed track_db (json string)`/`(json array)` the first time, then
  `GUARD: the desktop mouse drag still files a priority chip`/`TOUCH: tapping empty grid
  space un-arms a schedule block`. This file already warns that twice is not a flake you
  may wave away — but that rule is about the SAME case failing twice, which is the opposite
  signature. What settles it here is that **every one of the four died before reaching its
  own assertion**, on `CDP connection closed` during navigation or a `progress.html
  mounting` timeout, and all passed in isolation. The second pair deserved the extra look
  because a drag handler had just been added — and the causal check is decisive: that
  handler lives in the QUEST tab, which does not render while the SCHEDULE tab is shown, and
  neither case ever got as far as a drag.
- **Environment note, and it is the documented contention symptom again.** A full run
  failed exactly two cases — `malformed track_db (json string)` and `(json array)` — on
  `CDP connection closed` and a `progress.html mounting` timeout, with load average 3.0,
  51 live Chrome processes and GNOME's `tracker-extract` holding **10.5 hours** of
  cumulative CPU. All 17 cases in that section passed on an isolated re-run, and the
  causal check is what settles it: both failures are `progress.html` mounting, while the
  edits under suspicion were an `index.html` render path and a handler that only runs on a
  click inside the Quest tab. Read `pcpu`/`time`, never the process count, and skip
  `ps`'s own row, which always reports ~100%.

### Confirmation on every destructive control (2026-08-18)

- 19 controls that deleted or cleared stored data on one unguarded click now ask
  first. One new browser case brings the file to **100 subtests, all passing**;
  13 suites pass.
- The **fail-first evidence is the point of this entry**, and it was recorded
  against the untouched product pages before a single confirm was added. The test
  half went in first as its own commit (`63055c1`), so the working tree *was* the
  pre-change file and no `TRACK_TEST_ROOT` scratch directory was needed — the same
  situation as "Movable deadline due date". Result: **99 subtests, 7 failed**, and
  every one of the seven carried the identical assertion message,
  `the control asked before writing (no dialog was raised)`:
  the documentation block delete, `− row`/`− col`, the True Storage tag remove and
  link clear, the KS02 untag, the scheduled-action day delete, and the caution
  reset. The eighth case — a detach `⊗` chip is deliberately left unconfirmed —
  **passed**, as a scope guard must on both sides.
- One case failing for the *wrong* reason was caught before it could be believed.
  The Supporting Actions case first timed out looking for a day chip that was not
  in the DOM: `expanded` initialises to `{}`, so the action row starts collapsed.
  It clicks the row's `▼` first now, and only then failed on
  `no dialog was raised`. A case that times out on its own selector proves the
  control is unreachable, not that it is unguarded — always read the message, not
  the pass/fail.
- The 9th case, added with the fix, is a **guard** and passes on both sides by
  design: the milestone-checkpoint chip must raise **exactly one** dialog. Moving
  the prompt into `removeMilestoneEntry` while leaving the call-site `confirm` at
  its chip would prompt twice for one click, and nothing else in the suite would
  have noticed. It asserts `page.dialogs.length === before + 1` after an 800 ms
  settle, so a second prompt is counted rather than missed.
- The chip's `×` is behind hover state, which React delegates from `mouseover`;
  the case re-dispatches until the button exists rather than sleeping. Two
  elements carry the milestone title — the MILESTONES row and the chip — and only
  the chip is `inline-flex`.
- Coverage is honest rather than complete: **8 of the 19 controls** are exercised
  by an automated Cancel-path case, chosen one per mechanism. The other 11 are
  **not** covered by the suite and were **not** clicked by hand either — they rest
  on code reading alone, which is weaker evidence and is recorded as such. They
  are: the two MilestoneBar tooltips, the four unlink buttons, the clear-date
  button, `clearMilestonePeriod`, the MG bullet `×`, the dissect `×`, and KS02
  `removeLink`. Of these, the tooltips and the unlink buttons at least share a
  handler with something covered (`removeMilestoneEntry` via case 100,
  `confirmUnlinkTask` via neither) — the remaining five have no automated
  evidence at all. A manual confirm-and-cancel pass over those is still owed.
- Not covered, as ever: real touch hardware, the live Firebase project, and print
  output.
- **Environment note worth carrying forward.** The first full-suite run after the
  edits reported 4 failures in the malformed-`track_db` cases, with
  `CDP connection closed` and `progress.html mounting` timeouts. All four passed
  on a re-run once the machine was quiet. Those cases load all five pages six
  times over and are the suite's heaviest section, so they are the first to break
  under contention — two other `node --test` runs and ~19 headless Chrome
  processes were live at the time. Before trusting any browser-layer failure,
  check `pgrep -fc "user-data-dir=/tmp/track-cdp-"` and re-run on an idle
  machine; a `CDP connection closed` is a resource symptom, not a regression.
  Note also that `Browser.close()` can fail with `ENOTEMPTY` while removing its
  profile directory, which is where the stray `/tmp/track-cdp-*` directories come
  from. **Fixed on 2026-08-25** — `close()` can no longer throw and the browser is
  reaped on interrupt; see "A run that cannot leak" below. The `pkill -f` warning
  still stands.

### Documentations calendar blocks (2026-08-06)

- `calendar-core.js` passes `node --check`, and 80 offline assertions against a synthetic slot — re-run under `Pacific/Kiritimati` (UTC+14), `Pacific/Midway` (UTC-11), `America/Los_Angeles`, `Asia/Kathmandu` and `UTC` with identical results, which is what rules out a UTC-day regression in the new date code.
- 71 headless assertions covering the block end to end: all four pages mount with the notes widget and no page errors, the `?page=` deep link, block creation and persistence, authoring notes and deadlines into the shared arrays with a `docPageId` and a local calendar date, ownership highlighting and exclusive edit controls, all three filter behaviours (Documentation covering both kinds, Day notes and Deadlines covering only schedule-authored ones), scope toggling across sub-pages, the origin chip and the Schedule's link back, an export→import allow-list replay preserving `docPageId`, a concurrent cross-tab write surviving a `docPages` write, and page deletion keeping every item the page authored.
- 10 further assertions on styling and chrome: the print flatten rule parses with its `:not(.doc-cal)` exemption, the calendar print rules are live, day cells are 52px, the block causes no horizontal overflow, and both the block's move/delete chrome and the sidebar drag-to-nest still work with a calendar on the page. That flatten rule has since been split in two so a parse failure can only cost the exemption; the committed suite asserts the split.
- Not verified: real touch hardware, and the live Firebase project.

### Re-verified after the 2026-08-05 revert and restore

The chunked format was reverted (`98995dd`, `f81a513`) and restored the same day. The assertions above were recorded against the same code before the revert and still describe it; the following were re-run after the restore, against a synthetic slot, signed out, with no Firestore contact:

- `theme.js`, `storage-guard.js`, `firebase-sync.js`, `notes-widget.js` pass `node --check`; `git diff --check` clean.
- 40 headless assertions across all five pages: containers render, no white screen, the offline "Skip" path dismisses the overlay, `window.TrackStorage` present everywhere, `window.TrackSync` present on the four Firebase pages with `state === 'signed-out'` and `limits` reading `chunkBytes=700000 maxChunks=24 debounceMs=1200`, and no page errors beyond the expected Tailwind/Babel CDN warnings.
- 27 `TrackSync.selfTest()` cases across three configurations (auto/gzip, 64-byte chunks, forced raw), all passing. Multibyte input split into 2 chunks and the 300 KB base64 fixture into 14 at the 64-byte size, so byte-level chunking does not tear UTF-8; flipped-byte, truncated, and empty-chunk payloads were all refused.
- 12 assertions that the quota guard still composes with the restored `Storage.prototype.setItem` patch: `saveDB` round-trips, every seeded slot field survives a write, a quota rejection returns `false` and raises the banner while `track_db` stays byte-identical and still parses, a non-quota error is rethrown, and the React root survives all of it.

The `selfTest` compression ratios are not predictive of real workspaces: the `base64-300k` fixture is a repeating string and compresses ~330×. Real documentation images are base64-wrapped JPEG, which is already compressed and high-entropy, so gzip mostly just recovers base64's 33% inflation.

On 2026-08-05, after `firestore.rules` was published in the console, the user confirmed the live signed-in path reaching `✓ synced` and continuing to sync normally on the real project. That closes the gap the pre-revert baseline could only reason about structurally: the legacy → v2 migration succeeds against real Firestore under the published rules.

Still unverified, and out of reach from this environment: the exact chunk count and cloud byte size of the real workspace, `backup/v1` contents, multi-device conflict behavior, and the `permission-denied` banner against the live project rather than the in-memory double.

### "Coming up" under a Documentations calendar block (2026-09-20)

The defect closed here was **reachability**, not rendering. A day note and a deadline are not
`TC.CATS` categories, so neither draws a month-cell dot; the only mark either leaves on a
calendar block's grid is the ownership edge bar, which `ownedDates` builds from the block's
own scope alone. An item authored on another documentation page, or filed in the Progress
Schedule, therefore left **no trace whatsoever** on the grid and could be found only by
clicking the day it happened to sit on. The new list at the foot of the block shows every day
note and deadline dated on or after the local today, from every origin, with no click.

- Changed: `documentations.html`, `styles/styles.css`, and `?v=11 → ?v=12` for
  `styles/styles.css` in all five pages. **No shared script changed**, so `calendar-core.js`
  stayed at `?v=8` and Home was untouched. Exporting its `shownFn` was considered and
  rejected: it would have pulled a two-page shared script and a version bump on Home into a
  change with no behaviour there, to remove a one-line `!hidden.includes(k)` this component
  already spells twice. The half that carries the risk — *which* key an item answers to — is
  `TC.originKey`, called rather than re-spelled.
- The block's stored shape is unchanged, `{id, type:'calendar', hidden, scope}`: the list is
  always on and its expansion is ephemeral, so **nothing was migrated and nothing needed to be**.
- `node tests/run.js`, final tree: **all 17 suites passed, 258 browser subtests, zero
  failures** (~26.5 min under load; `md5sum` of `documentations.html`, `styles/styles.css`
  and `tests/browser.test.js` identical at both ends of the run). The suites: `calendar-core` and `schema` swept under UTC,
  Pacific/Kiritimati (UTC+14), Pacific/Midway (UTC-11), America/Los_Angeles and
  Asia/Kathmandu with identical results; `true-storage-core`, `graph-layout`,
  `doc-table-core`, `schedule-paste-core`, `quest-core` and `cdp-cleanup` once each; then the
  browser suite. Browser subtests went **250 → 258** (`await t.test` declarations 226 → 234).
- Eight new browser cases: the list renders with no day clicked and carries all three origins
  with only the owned rows marked; a past note *and* a past deadline are both omitted and the
  empty state names the cutoff; clicking a row 40 days out moves the grid's month as well as
  the selection; the category filter empties list and grid together; a ticked deadline stays
  listed and struck; the list caps at eight and expands in place, storing nothing; the list
  writes nothing; and a guard that the new rows are not `.cal-doc-row`.

**Fail-first — four doctored baselines, disjoint singletons.** Each is one file with one
rule reversed, served through `TRACK_TEST_ROOT` from a scratch tree of symlinks to the repo
plus the doctored `documentations.html`; each was refused if byte-identical to the
repository. No doctored copy was placed in the repository.

| Rule reversed | Plan | Failed | The message |
| --- | --- | --- | --- |
| the `>= todayDs` cut dropped | 1..7 | `omits a past item and names the cutoff`, alone | `expected: 1, actual: 3` |
| `show(TC.originKey(...))` dropped | 1..7 | `honours the category filter`, alone | `expected: 1, actual: 4` |
| the row calls `setSelDs`, not `goToDay` | 1..7 | `opens that day, month included`, alone | `notStrictEqual 'September 2026'` |
| the eight-row cap removed | 1..8 | `caps at eight rows and expands in place`, alone | `expected: 8, actual: 10` |

The control run against the real repository was `1..8` with no failures. The cap baseline is a
singleton for a structural reason worth recording: every other case's fixture holds fewer
than `UP_CAP` items, so none of them *can* notice the cap — which is what makes its own case
load-bearing rather than incidental.

The cap case was written last, after a review found the cap and its `+ N more` expander were
the one user-visible branch in the feature that no case touched. The first full run of the
final tree was stopped ~15 subtests in to add it, rather than shipping the branch untested and
reporting it as a gap.

Two things about that evidence had to be *fixed* before it was worth anything, and both are
the existing lessons biting:

- **The first cutoff baseline was not a singleton.** The shared fixture held the past item,
  so dropping the cut moved the row count in every count-asserting case — the cutoff
  baseline would have failed four cases and the other two baselines' failure sets would have
  sat *inside* it. Each case now owns the data it needs: the shared db holds only items that
  are ahead, and the cutoff case carries its own past note and past deadline.
- **The filter case waited for the right answer.** Its first form waited for the row count to
  reach 1, so the filter baseline died on a 15-second `waitFor` timeout — which says the
  control was unreachable and says nothing about the claim. It now waits for the write to
  land (`"hidden":["doc"]` in `track_db`) and then asserts, which is why that baseline reports
  `expected: 1, actual: 4` instead.

**Narrowing.** The baselines were run through a task-owned `--require` preload that wraps the
parent's `TestContext` in a Proxy binding every method to the real context, so non-matching
children are never declared while the parent still launches the browser and registers its
after-hook. `--test-name-pattern` cannot narrow this file at all. Reading the **plan count**
(`1..8`) rather than the summary line mattered: an early run's summary read `# pass 7` for six declared
children plus the parent. The preload is not in the repository, and it left no stray process.

**The guard case will not fail today, and that is its job.** Seven existing Documentations
cases select `.cal-doc-row` / `.cal-cell` broadly across `.doc-cal` and take the first match
or a raw count (`browser.test.js` 511, 589, 1119, 1137, 1382, 1391, 5955), and four Progress
cases count `!` marks by a `"Due "` tooltip prefix (687, 1234, 1295, 1615). Rows in the new
list would have been silently counted as day-panel rows had they borrowed the class. They use
a `doc-cal-up-*` namespace, carry no `.cal-doc-row-acts`, and tooltip `Go to <date>`. The
guard passes on both sides of every baseline **by design** — it exists to fail when a later
pass "unifies" the two row classes.

**Contention, and what it cost.** The first full run of the final code failed exactly two
subtests — `TOUCH: an armed chip dropped on a row lands before it` and the `GUARD` beside it
— both on `waitFor timed out … (last value: "threw: CDP connection closed")`, the documented
contention signature, during navigation rather than on any assertion. Subtests 184-186
passed immediately after, so the browser died and the harness recovered. **The re-run
passed both**, which is the one-variable control the rule asks for: a different pair failing
each run is contention, the same case failing twice is not. The mechanism was also ruled out
rather than assumed: `rg` confirms no `doc-cal-up*` class name appears outside
`documentations.html`, and `body.docs-page` is never set on `progress.html`, so the shared
stylesheet cannot reach that page. Concurrent load at the time: GNOME `tracker-extract` at
~15%, and **another agent session actively editing `World/`** (4 modified files at preflight,
15 by mid-run, mtimes minutes old). A 14-day-old orphaned headless Chrome (PID 61936) was
found idle at 0.1% CPU — listed, not killed, and not the cause.

A malformed stored date is now load-bearing rather than cosmetic. `schema.js` only *warns* on
one, and `'tomorrow' >= '2026-09-20'` is **true** under the string compare these lists are
built on, so junk would have reached `new Date(ds + 'T12:00:00')` and thrown a `RangeError`
out of a React render — emptying the whole page, not just the block. `CAL_DAY_RE` is that
guard, and the one inline copy of the same regex already in the file (`dueOk`) now points at
it rather than spelling it a second time.

Not verified, as always in this environment: print output on paper, real touch hardware, the
live Firebase project, and real multi-device behaviour. The new list's print rules were
asserted as CSS and read, never rendered to PDF.

**Styling was measured, not assumed.** A task-owned smoke asserted computed styles in both
appearances rather than trusting that the rules parsed: the list's top border resolves to
`1px` (so the stylesheet is applied at all), an owned row is tinted and carries its inset bar
(`rgb(221,231,223)` on Grit, `rgba(127,185,143,0.15)` on Night), a ticked row computes
`line-through`, the date column is `88px`, and `.doc-cal` causes no horizontal overflow on
either. A separate structural check confirmed the screen rules sit at nesting depth 0 and the
print additions inside `@media print` — a rule that parses but never applies looks identical
to a working one in every other check.

**The commit is not this work's alone.** At 10:23, mid-run, a concurrent session committed
`79fed86 "DOC calen show"`, sweeping this feature in beside unrelated `World/` changes: 27
files, of which 11 are this work and 16 are `World/`. Nothing was lost — `git diff HEAD` is
empty for every file here, all eight new cases are in the commit including the cap case added
last, and `?v=12` went in with them. A commit rewrites no working-tree bytes, which is why
the run straddling it still saw one tree. Recorded because the history now attributes this
change to a message about something else, and because a later session reading `git log` will
not find it where it would expect.

### A phone interface on the four React pages (2026-09-20)

Reported as "the phone interface looked TERRIBLE, it's just a left cropped version of full
screen", naming `documentations.html` and its left tab specifically.

**The diagnosis was not what the symptom suggested, and measuring is what caught it.** The
viewport meta is correct on all five pages. The cause is that four of the five have no
responsive rules at all — there is not one `sm:`/`md:`/`lg:` prefix in the repository, and
`styles.css`'s only width queries (720px, 460px, 640px) serve the Home hub and the Universal
calendar. So `w-60 shrink-0`, `w-[65%]`, `grid-cols-7` and the schedule's
`TOTAL_W = 56 + 7 × 140 = 1036px` resolve to desktop values at every width, and
`body.app-page { overflow-x: hidden }` **clips** the result. On documentations the sidebar was
240px of a 390px screen — 62%, with `shrink-0` forbidding it to give any back — leaving the
editor about 70px of text once `px-10` came off.

**The overflow on documentations was NOT the sidebar.** Hiding the sidebar left the page still
441px wide at a 390px viewport. A sweep for elements outside the viewport found the fixed tab
bar at `[0…441]`, which looked like the culprit; removing it from the DOM left `scrollWidth`
at 441 unchanged, so it was *reporting* the inflation, not causing it. Measuring the header's
children found it: `← TRACK` 36 + `DOCUMENTATIONS` 118 + workspace chip 66 + sync chip 72 +
theme toggle 76, with gaps and padding, came to 440px inside a 390px box. `progress.html` and
`sir-ks02.html` never showed this because their headers already scroll unconditionally
(styles.css, `.progress-page` and `.ks02-page`); this header never got that treatment. Fixed
by scrolling it and dropping the redundant title word, which the other three pages do not have
either. Recorded because the obvious suspect was wrong twice in a row and only the
one-variable removal test settled it.

**Fail-first: three doctored baselines, each ONE reversed rule, in scratch trees under
`TRACK_TEST_ROOT`, never in the repository.** Each tree symlinked the pages and copied
`tests/` for real (`require` and `__dirname` resolve through the realpath and would have
loaded the repository's own suite), printed the root it served, and refused to run if the
tree was byte-identical to the repository.

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| B1 | the shell's `padding-bottom: var(--phone-tabbar-h)` removed | **only** the four `PHONE/<page>` cases |
| B2 | `:not(.docs-sidebar-full)` dropped from the sidebar hide rule | **only** `PHONE/DOCUMENTATIONS`'s drawer case |
| B3 | the schedule split reverted to desktop-only 65/35 | **only** `PHONE/PROGRESS`'s day-mode split case |

The three failure sets are **pairwise disjoint**, which is the evidence that each per-surface
case is load-bearing and that a forgotten copy cannot hide behind a passing sibling. A fourth
baseline, in `tests/viewport.test.js` alone, moved every `max-width: 720px` in `styles.css` to
719 and failed exactly one case — the breakpoint twin — leaving the other eight green.

**Two cases were added because reviewing the coverage showed a gap the suite could not see.**
Neither the crop assertion nor the tab-reachability assertion can detect a reverted 65/35
switcher: 65% + 35% still sums to 100%, so the result is a 253px timeline beside a 136px
matrix — unusable, and not an overflow. The two splits now have a case each, and they assert
**opposite** things on purpose. The schedule's hidden pane must stay **in the DOM**, because
two `useEffect(…, [])` bind to `containerRef` (the scroll-to-08:00 and the non-passive
Shift+wheel listener) and unmounting it once would leave that listener on a dead node for the
rest of the session with no error anywhere. The goal detail's panes **are** unmounted, because
`GoalProgressPanel` has no `useEffect` at all. A later pass that "made the two splits uniform"
has to break one case or the other; it cannot satisfy both.

**What the crop assertion actually measures, and why it is two assertions.**
`overflow-x: hidden` on `body.app-page` propagates to the viewport, making it a clipping
scroll container — still a scroll container, so content overflowing RIGHT does enter its
scrollable overflow region and `documentElement.scrollWidth` still grows. It is blind to the
LEFT, where the scrollable overflow region is clamped at the padding-box origin: a page pushed
off the left reports a tidy 390 while being unreadable, which is the exact shape the user
reported. The second assertion sweeps `#root *` for any painted element outside
`[0, clientWidth]` whose nearest non-`visible` ancestor is the viewport itself — so an element
a container scrolls, or one deliberately clipped, does not count. `document.body` is skipped
when finding an element's clipper: `getComputedStyle` reports its *computed* `hidden`, but its
*used* value is `visible` because the value was propagated, and counting body as a deliberate
clipper would make every escapee "intentional" and the assertion vacuous. The sweep is scoped
to `#root *` because `index.html`'s `.cal-panel` and `.quest-panel` are full-bleed by design
(`margin-inline: calc(50% - 50vw)`) and escape the viewport on purpose — they measured
`[-7…1273]` at 1280px and are not a defect.

**One rule was corrected by reading, not by a test.** The shell's `padding-bottom` was
commented as unconditional but written inside the media query. Making it match the comment
would have been wrong: `.app-page #root > div` is (1,1,1) and therefore also beats a Tailwind
utility, so an unconditional `padding-bottom: 0px` would have stripped the bottom padding from
`true-storage.html`'s no-workspace screen (`min-h-screen … p-6`) on every desktop. Reading a
0px var is only free where nothing else declares that property. The comment and the AGENTS
rule now record the exception and its reason.

**A run's exit code was reported wrongly here and is worth recording.** The baseline script
ended with `( cd "$REPO" && node tests/run.js | tail -30 )` and then read `$?` — which is
`tail`'s, not node's. It printed `REAL EXIT=0` over a run whose own summary said
`1 of 18 suites failed`. This is the lesson already in AGENTS ("a trailing grep makes a
passing run exit 1"), met from the other direction: a pipe can also make a *failing* run look
clean. Re-running the same bytes with no pipe was fully green (267/267), and the tree md5 was
identical before and after both runs, so the earlier pair of failures did not survive a second
run — consistent with the measured contention (`tracker-extract` at 49.7%, load 3.50, and the
run taking 22.9 min against the ~13.6 min this file records for load ~2.5). The failing cases
cannot be named, because `tail -30` discarded the messages before they were read. That is the
cost of the mistake, and it is why the run was repeated rather than explained away.

**Also corrected mid-task:** 40 Chrome processes were present and initially read as
contention. They are 15 days old and at 0.0% CPU — orphans from a previous session, not this
task's, and not a CPU source. The real load was GNOME's `tracker-extract`. This is the lesson
in AGENTS ("read pcpu, time and /proc/loadavg, never the process count") failing to be applied
on first reading of the list; the `etime` column said `15-05:38:06` and was read as hours.

**Not covered, and not claimable from here:** real touch hardware, which is the whole point of
this change and is permanently unverifiable in this environment — 390x844 with
`Emulation.setTouchEmulationEnabled` is the closest it gets. Also not covered: notched
safe-area insets (`viewport-fit=cover` is deliberately not set, so every `env()` resolves to 0;
see NOTES Proposal 16), printed output, the live Firebase project, and real multi-device
behaviour. Within the app, the phone layout has had no pass over the KS03 and True Storage
pan/zoom canvases, the MG levels accordion, the Kolb editor, or the several `w-[528px]`-class
popups in `progress.html` that carry no viewport cap — all named in NOTES Proposal 16.

### Phone interface, round 2: Milestones, the Schedule nav, and tap-to-arm (2026-09-20)

Three fixes from using round 1 on a real device: Milestones was still a side-by-side split
on a phone (missed — the goal detail and Schedule got switchers, it did not), `CALENDAR` in
the Schedule could not be clicked, and the Documentations rows showed all five controls all
the time on touch.

**The Schedule clipping was partly self-inflicted, and is recorded as such.** That control
row has no wrap and no scroll, and in day mode its children come to ~546px in a 390px box:
`‹ › today`, the date, `WEEK|DAY`, the `GRID|TASKS` switcher and `TIMELINE|CALENDAR` last.
It already overflowed at ~428px before round 1, but the `GRID|TASKS` switcher added in round
1 put another ~118px into that row, and `CALENDAR`, being last, is what fell off. Fixed by
wrapping rather than scrolling — the complaint was that the control could not be *clicked*,
and a row you must swipe to reach is still one you cannot see.

**Two measurement mistakes, both caught before they became conclusions.**

The nav appeared to wrap into FIVE lines. It was three. `align-items: center` gives
differently-sized children on the same line different `top` values, so counting distinct
tops overcounts; grouping by overlapping vertical bands reports it correctly. The corrected
counter went into the browser case with a comment saying why, because the naive version is
the one anybody writes first. A real fix did come out of investigating it: `margin-left:
auto` on a wrapped flex line consumes all free space on whatever line the item lands on, so
nothing can pack beside it — `ml-auto` is now neutralised at this breakpoint.

Forty Chrome processes were read as contention. Their `etime` column said `15-05:38:06` —
fifteen days, not two hours — and `lstart` confirmed `Sat Sep 5`. All at 0.0% CPU, orphans
from an earlier session. The real load was GNOME `tracker-extract` at ~50%. Exactly the
lesson already in AGENTS, failed on first reading of the column.

**The arm model silently did nothing, and one assertion caught it.** TWO rules revealed the
cluster: the `@media (hover: none)` block, and `.docs-sidebar-full .doc-row-acts`, which
governs the drawer at every width. Moving only the first to `.doc-row-armed` left the
cluster permanently visible and looked implemented. Measured, unarmed, before and after:
the cluster took **228px of a 390px row and left the title 42px**; with both rules moved,
the title gets **278px**. That is the whole of "the freed space is filled by the page name" —
no second mechanism was needed, because `display: none` already returns the width to the
existing `flex-1 truncate` span. AGENTS gained the general rule: when a control's visibility
moves behind a new condition, grep every rule that sets its `display` before believing it.

**THE GATE CHANGED DURING IMPLEMENTATION, from `(hover: none)` to `(pointer: coarse)`, and
the reason is measured.** `(hover: none)` is the semantically obvious query and was tried
first. Headless Chrome reports it **at every viewport, with or without touch emulation** —
so every existing desktop case silently took the new two-tap path, which is how
`the sidebar expands to full screen and closes on picking a page` broke. An
`Emulation.setEmulatedMedia` helper was added to pin `hover` and **measured doing nothing**:
that domain does not override `hover` or `pointer`. The helper was removed again rather than
shipped with a comment that was false. `(hover: none)` was therefore untestable in BOTH
directions — neither path could be asserted deliberately.

`(pointer: coarse)` is both semantically better and observable. Coarse means the PRIMARY
input is a finger, so a touchscreen laptop reports `pointer: fine` and correctly keeps
one-click; and it reads false on a desktop, true under touch emulation. Both paths were then
verified directly, one variable apart:

```
A  desktop 1280x900, no touch   coarse:false  ->  one click opens the page
B  390x844 + touch emulation    coarse:true   ->  tap 1 arms (editor unchanged,
                                                  cluster 228px), tap 2 opens
```

`styles.css`'s docs-row block asks the same query for the same reason; two spellings of "a
finger" in one codebase is how they drift apart.

**A second self-inflicted test failure, worth recording because the fixture caused it.** The
new arm case asserted "the first tap did NOT open the page" against a single-page fixture —
but this page auto-selects a page on mount, so it was already open and the assertion could
never mean what it said. Re-seeded with two pages so the editor starts on the *other* one
and the tap has somewhere to move it from. A fixture that makes an assertion unprovable
fails for a reason that has nothing to do with the claim.

**Fail-first: three doctored baselines**, scratch trees under `TRACK_TEST_ROOT`, `tests/`
copied not symlinked, each printing the root it served and refusing a tree byte-identical to
the repository:

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| B1 | Milestones panes rendered unconditionally | `PHONE/PROGRESS: Milestones shows ONE pane at a time, full width`, alone |
| B2 | `flex-wrap` dropped from the Schedule nav | `PHONE/PROGRESS: the Schedule nav wraps so CALENDAR stays TAPPABLE`, alone |
| B3 | `.docs-sidebar-full` reveals the cluster unarmed again | `PHONE/DOCUMENTATIONS: a row ARMS on the first tap and opens on the second`, alone |

**Exactly disjoint singletons**, and each fired on the assertion its case is NAMED for rather
than on some later one it also happens to touch — which is what makes each case fail-first
evidence for its own claim:

```
B1  it opens on the list              {list:true, calendar:true} != {list:true, calendar:false}
B2  CALENDAR takes its own tap        got null at 428-501 in a 390px viewport
B3  unarmed, the controls not drawn   'flex' !== 'none'
```

B2's message is the reported symptom in numbers: the button is drawn from 428px to 501px in
a 390px viewport, so `elementFromPoint` at its own centre returns `null`. It is in the DOM,
it has a sane width, and no finger can land on it — which is why presence and rect were both
rejected as the assertion and hit-testing was used instead. B3 is deliberately the mistake
that actually happened rather than an invented one.

Each baseline passed the other **17 of 18 suites**, including the whole five-timezone sweep
and `viewport` itself. That is what says the reversal reached the phone layer and nothing
else.

**One false failure, kept in the record because how it was read is the point.** B2's first
run also failed `malformed track_db (a slot is null)` on a 15s `true-storage.html mounting`
timeout — the contention signature this log has recorded before, in the suite's heaviest
section, which mounts five pages six times over. Its four siblings passed at ~13.4s each
while it burned 33.5s, and load had risen from 1.54 to 4.11 (chrome 52%, `tracker-extract`
43%, `tracker-miner-f` 21%). A `flex-wrap` on `.progress-page [data-sched-nav]` also has no
mechanism by which it could stop `true-storage.html` mounting. None of that is a
measurement, so the b2 tree was re-run **unchanged, the only variable being the run itself**:
case 104 passed and the Schedule-nav case failed again, with the identical message. The set
recorded above is the control's, not the first run's.

`node tests/run.js`: **18 suites, 270/270 browser subtests, zero failures**, exit code read
from node itself and not through a pipe — the previous entry records that trap from the
other direction. `md5sum` of the tree identical at both ends of the run.

**Committed by another session, and the baselines postdate it.** These edits were swept into
`5cf2a19 "New system for codex"` (2026-09-23) alongside that session's World work; the
runtime half of that commit is this change — the `styles.css?v=14` and `viewport.js?v=2`
bumps across all five pages, plus the round-2 page and test edits. Nothing here was altered,
only committed. The three baselines above were built and run *after* that commit, from a tree
whose Track runtime and test files still carry their 2026-09-20 mtimes and are unmodified
against it, so they exercise the same bytes the green run did. The recorded tree `md5sum`
could not be reproduced in the later session — the formulation that generated it was lost
with the scratchpad — so the mtimes and a clean `git status` are the evidence for that, and
are stated as such rather than as a hash match.

**Not covered, and the point of the whole change:** real touch hardware. 390x844 with
`Emulation.setTouchEmulationEnabled` is the closest this environment gets, and whether two
taps to open a documentation page feels right rather than merely correct is a judgement no
test here can make. Also unchanged from round 1: `viewport-fit=cover` is still unset, the
sync banners still land on the tab bar, and the pan/zoom canvases, MG accordion and
uncapped `w-[528px]` popups still have no phone pass — all in NOTES Proposal 16.

### Notes, two kinds: Sorted and Date, side by side, and Send (2026-09-27)

The floating notes widget now holds two kinds of note — the existing **Sorted** list and a new
**Date** draft per local day (`dateNotes`, the 25th slot field) — with a full-screen
side-by-side view of up to four notes and a **Send** that appends a highlighted selection to
another open note. The rules live in a new pure module, `notes-core.js`, with its own offline
suite swept under all five zones.

**Three pre-existing save bugs, all one cause, each seen failing first against the unchanged
widget** (`git show HEAD:scripts/notes-widget.js`, served from a scratch root). The 300ms
content debounce read `state.activeId` when it FIRED, not when it was armed:

```
× within 300ms of typing           'A body' !== 'typed then closed'        — the typing was dropped
← then open B within 300ms         B's content became 'A edited'           — A's text written INTO B
← then reopen A within 300ms       editor showed 'A body', not the new text — the next keystroke saves stale over new
```

The first two cases were written against ids the widget has always had (`#nw-content`,
`.nw-note-row`, `#nw-back-btn`) and landed and run **before** any widget change, so they failed
on their assertion rather than on a missing control. The third was found while planning the
baselines, not by a user: once the saver captured its note, the first two passed even with
`render()`'s flush removed, which meant nothing pinned the flush. Reopening within the window
is the case where the flush is load-bearing, and the pre-fix widget fails it too.

**A real defect found by screenshot, not by the suite.** The first visual pass showed "Open
another → Kolb" leaving two panes with Guitar theory gone. The hidden floating panel still held
its picker DOM under `display: none`; `document.querySelector` reached that stale row first and
its handler rebuilt the panes as `[origin, pick]`. No user can click a hidden row, but a
selector can, and so can assistive tech — the panel now empties itself whenever it is hidden.
A second one, from the viewport case's first run: the split measured **1265px of 1280**, because
the page behind kept its scrollbar (and a wheel over the view scrolled the hidden page). The
page now stops scrolling while the view is open, released on close; the case asserts both.

**Doctored baselines**, one rule reversed per scratch root, `tests/` copied for real, each
printing its served root and refusing a doctored file byte-identical to the repository's. Run
over the 18 notes cases (plan count `1..18`) through a task-owned `--require` preload that
Proxy-binds the parent `TestContext`:

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| capture | the saver persists to `state.active` when it fires | side-open saves, close-pane flush, both Send cases, deleted-note refusal |
| no-render-flush | `render()` discards savers without flushing | reopen-at-once, **alone** |
| store-blank | `withDateNote` stores blank text instead of deleting the day | emptying deletes the key; accepted clear deletes the day — plus offline `blank text DELETES the key` and `identity when unchanged` |
| active-slot | the writer targets the active slot, not the captured one | workspace identity, **alone** — slot B gained `dateNotes["2026-09-27"]` |
| send-replaces | Send sets the target's text instead of appending | both Send cases |
| send-first | the menu ignores the choice and sends to the first target | the two-target Send case, **alone** |
| utc-label | `noonOf(day)` → `new Date(day)` | offline `dayLabel` ×4 under **UTC-11 only**; passes in UTC and UTC+14 |

`no-render-flush`, `store-blank` and `active-slot` are disjoint from every other set.
`capture` is not disjoint and cannot be: every pane write passes through it, so its set
necessarily contains the Send cases, and `send-first ⊂ send-replaces` for the same reason. The
Send doctors still earn their place — each fires on the assertion its case is named for
(`'send this idea\nand this' !== 'A body\nsend this idea\nand this'`, `'B body' !== 'B
body\nfor beta only'`), which `capture` reaches by a different path. `utc-label` is the direct
proof the new suite belongs in the swept list: UTC alone is blind to it.

**A test arithmetic slip, caught by the failure message.** The first Send run failed with
`'…and thi' !== '…and this'` — the case selected 15..37 for a 23-character span starting at
15. The widget had sent exactly the selection it was given. The range is now computed with
`.length` rather than counted by hand.

**`node tests/run.js`: 22 of 23 suites passed; browser 285/287** (plan count `1..287`, read
from the run, not the summary line), exit code 1 read from node directly. The offline sweep —
now 15 swept runs, `notes-core` (19) beside `calendar-core` and `schema` in all five zones — and
the seven unswept suites were all green. `md5sum` of the runtime tree identical at both ends of
the run, HEAD unchanged (`b88495e`). Neither failure is this change, and each was settled by a
control rather than by reading:

- **`the due day and every day after it are not pickable` — a pre-existing, date-dependent test
  bug, failing on HEAD too.** Control: `git archive HEAD` into a scratch root, the untouched
  pre-change code AND tests, same day — it fails identically there. The case seeds the due day
  at today+3 and probes today+4 as "a day after"; today (2026-09-27) makes the due day
  **2026-09-30**, so the probe is 2026-10-01, a cell the popup — drawing the due day's month —
  does not render, and `!!two` reads `false`. It fails whenever today+3 is a month's last day,
  about twelve days a year. Left unfixed on purpose — it is another feature's test — and
  recorded in NOTES.
- **`a legacy caution span is migrated once, on load, and never again` — contention.** It timed
  out waiting 15s for a migration that runs synchronously before React mounts. Load during the
  run reached **7.95**, with `unattended-upgrades` at 62% CPU. Control: the same case against
  HEAD passed, and against **this working tree it passed twice** at load ~2.3 — the one
  variable being the run.

The side-by-side view was also screenshot on `index.html` (Grit and Night, 1280x820 and
390x844), `progress.html` and `documentations.html` (Night, both sizes) through the whole flow —
Date list, detail, picker, split, add overlay, send menu, sent — with no page error on any.

**Not covered:** real touch hardware (the divider and Send's selection-preserving press are
exercised by mouse and by emulated touch only), the live Firebase project, and two devices
editing notes at once. Also not asserted: that a textarea selection made with real touch
handles survives the press on Send — the case sets the selection programmatically.

### The month-end caution-picker case, made date-independent (2026-09-27)

`the due day and every day after it are not pickable` failed on HEAD and on the notes work
alike (see the entry above): it put the due day at today+3 and probed today+4, and the picker
draws only the due day's month, so on any day where today+3 is a month's last day the probe
cell does not exist. Fixed in the test alone (the user's choice, option A): the due day is the
**15th** of the current month and the probe the **16th**, so both are drawn every day of the
year. A control assertion was added, the **14th is still pickable**, because a picker that
locked every day would pass the other two.

Fail-first is the record above: failing 2026-09-27 in the full run, twice against the working
tree and once against a `git archive HEAD` control. Passing the same day after the change. Two
doctored `progress.html` copies (the doctored page written as a real file, never through a
symlink, repository md5 identical before and after) show each assertion is load-bearing:

| Doctor | Rule reversed | Failed on |
| --- | --- | --- |
| after-pickable | `locked = ds === d.date` | `and a day after the deadline is not a run-up` |
| lock-all | `locked = true` | `while the day before the deadline is still pickable` |

`node tests/run.js` afterwards: **all 23 suites passed, browser 287/287** (plan count `1..287`,
exit 0 read from node), at load ~2 — the first fully green run since the notes work landed.

### Date-note tags and the calendar pop-up (2026-10-03)

A written Date note now carries one tag: red **unclear**, green **cleared** or orchid
**Eternal**. The user asked for red to be the default for every note, past and future, and for
unwritten days to stay the default grey. That is delivered by **absence**: a written day with
no `tag` reads as unclear, so no stored record was rewritten. The native `Go to day` date input
is replaced, in both places, by a calendar pop-up that fills every written day with its tag's
colour. The rules are in `notes-core.js` (`dateNoteTag`, `withDateTag`, the month grid).

**Doctored baselines**, one rule reversed per scratch root:
- The repository is symlinked, the doctored file is a real copy, and `tests/` is a real copy.
- A builder refused any swap that matched other than exactly once.
- The offline suite ran in all five zones.
- Browser runs went through a task-owned `--require` preload that Proxy-binds the parent
  `TestContext` and filters `t.test` by name.

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| unclear-stored | `withDateTag` stores `unclear` instead of deleting the key | offline `choosing unclear DELETES the key` in every zone; the browser radio case on `choosing unclear DELETES the key — the default is never stored`, **alone** |
| istag-truthy | `isTag` tests `TAG_BY_ID[v]` by truthiness | offline `"constructor" is not a tag` (read back as `'constructor'`), and the refusal case, which stored a `constructor` tag |
| grid-utc | `monthGrid` seeded from `new Date(ym + '-01')` | offline monthGrid case under **UTC-11 and Los Angeles only**: February 2026's grid started `2026-01-25`. Passes in UTC, UTC+14 and Kathmandu |
| tag-before-content | `persist` applies the tag before the content | the debounce case, **alone**, on `the tag landed — content is applied first` |
| daterow-shrink | `#nw-panel .nw-date-row` without `flex-shrink: 0` | the long-list case, **alone** |
| class-collision | the opener button styled as `.nw-cal-open` again | the calendar case on `the page behind is not moved by the pop-up`, and the phone case (day cells shrank to 36px) |
| cal-unfilled | the calendar day's tag fill removed | the calendar case on `an untagged written day is filled red` |

`grid-utc` is the direct proof the month grid belongs in the swept suite: UTC alone is blind to
it. The structural "no UTC day" grep is blind to it too, because `new Date(ym + '-01')` names a
variable rather than a literal. `class-collision` and `cal-unfilled` share a case but fire on
different assertions, which is the evidence each assertion is load-bearing.

**Two defects found by screenshot, not by the suite.**
- **The pop-up reflowed every page behind it.** The scroll-lock class on `<html>` and the
  opener button were both named `nw-cal-open`, so the button's dashed border, margins and flex
  landed on `<html>`. A probe isolated it: the existing `nw-split-open` class moved a Home card
  only by the scrollbar's width, while `nw-cal-open` shrank it from 362px to 294px. The button
  is now `nw-cal-opener`. The calendar case asserts the root stays at `[0, 0]`, and the
  `class-collision` baseline fails it.
- **Two-line Date rows lost the bottom half of their preview in any list longer than the
  panel.** This was pre-existing: HEAD's three files, served from a scratch root, show the
  same clipping. Each row has `min-height: 2.75rem` inside a scrolling flex column, so it
  shrank to 44px before the column scrolled. The fix is `flex-shrink: 0` on the Date row.
  Picker rows were measured too and left alone: they are a ROW flex, and their 37px of words
  fit inside a squeezed 44px row, so nothing there was ever cut.

**A case that passed for the wrong reason.** The first long-list assertion compared the
preview's bottom edge with the row's, and it passed against the doctored tree. A probe showed
why: a squeezed row does not push its preview out. The preview shrinks itself, because
`overflow: hidden` lets a flex item go below its content height, leaving a 5px box holding
17px of text inside the row. The case now measures the preview against its own content, and
the doctored tree fails it.

Measured contrast for each tag colour, against the three surfaces and as a fill under surface
text:
- **Night** (`#f87171`, `#4ade80`, `#da70d6`): from 5.30:1 to 9.83:1.
- **Grit** (`#b91c1c`, `#166534`, `#86288f`): from 4.74:1 (red on its own chip) to 6.93:1.
- `#15803d`, the usual green-700, was rejected for Grit at 3.75:1.

**First full run: `node tests/run.js`, 22 of 23 suites passed, browser 290/297.**
- The plan count was `1..297`. The exit code was 1, read from the log: the background
  wrapper's own exit 0 was the `echo` that followed the suite.
- The offline sweep was green: `notes-core` (30 cases), `calendar-core` and `schema` in all
  five zones, and the seven unswept suites.
- `md5sum` of `scripts/`, `styles/`, the five pages and `tests/` was identical at both ends,
  except `tests/browser.test.js`, which gained the keyboard case after the run had loaded it.
  HEAD was unchanged (`51968a0`).
- The run crossed local midnight.

All seven failures were page-mount timeouts, the contention signature AGENTS.md names, and
none reached the notes widget:
- `switching the active slot refreshes Progress…` and malformed `json number`, `json string`
  and `json array`: navigation died on `CDP connection closed`.
- `a Documentations calendar block authors a day note…`: `documentations editor` never
  mounted within 15s.
- `a legacy caution span is migrated once…` and malformed `json true`: `progress.html` never
  mounted within 15s.

The control changed one variable: the same seven against the same working tree, run alongside
every notes case. All passed (37/37, load 2.3–2.9).

**Second full run, with the keyboard case included: all 23 suites passed, browser 298/298.**
The plan count was `1..298`, exit 0 was read from the log, and it took 21 minutes.
`md5sum` of the code tree was identical at both ends, and HEAD was unchanged (`51968a0`).

**Not covered:**
- real touch hardware, beyond emulated touch at 390x844;
- print;
- the live Firebase project, and two devices tagging the same day at once;
- the calendar's Tab trap. The arrow keys, PageUp/PageDown, Escape, `✕` and a click outside
  are covered by a case.

### Cleared and Eternal lock a Date note's text (2026-10-03)

The user asked that a green (cleared) or purple (Eternal) Date note can no longer be edited,
while it can still be selected and copied and opened beside another note. What is locked and
what still works:
- **The text box is `readOnly`, never `disabled`.** Disabled would also stop selection, which
  is the copying the user asked to keep.
- **Still available on a locked day:** `⧉`, and `Send` from it, since sending copies.
- **Refused on a locked day:** `🗑` and being a Send target.
- **The tag buttons stay live.** Choosing unclear is the unlock.
- **The rule is in the writer too.**
  - `withDateNote` refuses any change to a locked day's text, emptying included.
  - `persist` checks the lock against its fresh read and answers `'locked'`.
  - The open editor follows another tab's tag on the `storage` event.

Nothing was migrated: `TAGS[i].locked` is new, and no stored record changed shape.

The earlier "emptying a tagged day deletes it, tag and all — and 🗑 names the tag" case is
gone. Both of its behaviours are now impossible:
- a tagged day cannot be emptied;
- the `🗑` prompt can no longer meet a non-default tag, because an unlocked day always shows
  unclear.

The spread rule it also covered moved to an offline case. That case uses a tag this version
does not know, which reads as unclear, so it stays editable.

**Doctored baselines**, one rule reversed per scratch root:
- The builder and the preload are the ones from the entry above.
- Offline runs covered all five zones.
- Browser runs used `^NOTES LOCK|^NOTES TAGS|^PHONE: the calendar`: ten cases.

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| lock-core-off | `withDateNote` without the lock check | offline `a cleared or Eternal day refuses ANY change…` on its first assertion (`an edit is refused`), in every zone, **alone** |
| lock-core-off (browser) | the same file | **nothing**: 10/10 green, because `persist` checks first |
| lock-persist-off | `persist` without its `'locked'` check | the cross-tab case, **alone**, on `the editor reported the refused save` (`'saved' !== 'locked'`) |
| readonly-off | the bar never sets `readOnly` | the Eternal case (`typing and Backspace changed nothing`), the unlock case (`cleared locks as Eternal does`), the cross-tab case (`froze at once`) and the phone case (`readOnly: false`) |
| send-into-locked | `paneLocked` always false | the side-by-side case, **alone**, on `one target left, so it sends without asking` |
| trash-asks | `🗑` without its fresh lock guard | the Eternal case, **alone**, on `pressing it anyway asked nothing` |
| storage-nosync | the `storage` listener no longer syncs live bars | the cross-tab case, **alone**, on `the open editor froze at once` |

The two `lock-core-off` rows are the evidence for the two separate doors that AGENTS.md
describes:
- The core refusal is visible only offline, because the widget's own check stands in front of
  it.
- `persist`'s check is visible only in the browser.

`lock-persist-off` first failed on its own `waitFor` timeout, waiting for a `'locked'` status
that never came. That was the right claim, but it failed by timing out rather than by a wrong
value. The case now sleeps past the 300ms debounce and asserts the status, so it reports
itself as `'saved' !== 'locked'`.

**Real keystrokes, not values set from script.** The read-only case types through
`Input.insertText` and a CDP Backspace. A `ta.value =` assignment ignores `readOnly` on both
sides, so a case built on one cannot tell a locked box from an unlocked one.

**Screenshots** were taken in Grit and Night at 1100×760 and in Grit at 390×844, with no page
errors:
- the lock line sits under the tag buttons;
- the stripe is in the tag's colour;
- 🗑 is faded and ⧉ stays live;
- in the side-by-side view, a selection inside the locked pane and its Send are active.

**Narrowed run on the repository, `^NOTES|^PHONE`: 43/43.**

**Full run: `node tests/run.js`, all 23 suites passed, browser 301/301.** That is the earlier
298, minus the retired emptying case, plus the four lock cases.
- The plan count was `1..301`, and exit 0 was read from the log.
- `notes-core` had 33 cases in every zone.
- The run took about 22 minutes at load 2.3–5.9; other sessions' browsers were running too.
- `md5sum` of `scripts/`, `styles/`, `tests/` and the five pages was identical at both ends,
  and HEAD was unchanged (`51968a0`).

**Not covered:**
- real touch hardware: in particular, a long-press selection in a read-only box on a real
  phone;
- the system clipboard itself. Selection is asserted, but Ctrl+C into the OS clipboard is the
  browser's own and is not driven;
- two real tabs. The cross-tab case writes storage and dispatches the `storage` event in one
  page, the pattern this suite already uses for the theme.

### True Storage's SOURCE DUMP tab: a synced copy of KS02's page (2026-10-05)

The user asked for True Storage's second tab to be an exact, synced copy of KS02's Source
Dump page (KS03 → SOURCE DUMP), with MM names that lead to the MM in KS02. They chose:
- **Insert, don't replace.** The tabs are now MULTIVERSE · SOURCE DUMP · SRCH.
- **Fully editable.** The tab edits the same `sourceDumps` KS02 does.
- **A copy plus a drift test.** The UI is a documented twin, and nothing in KS02's UI was
  rewritten.

What changed:
- **`scripts/source-dump-core.js`** (`window.TrackSourceDump`, new) holds every source-dump
  writer both pages share, plus the readers they had each spelled: `pathTo`,
  `textBlocksOf`, `isLegacyBlock`, `isLeafMM`, `canLinkMM` and `inheritsLinks`.
- **`sir-ks02.html`:**
  - the 11 writers and three helpers are one-line delegates to the core, so their names and
    call sites are unchanged;
  - the two picker filters and both `_m` checks call the core;
  - the view carries test hooks (`data-source-dump-view`, `data-dump-row`,
    `data-dump-navigate`, `data-dump-delete`, `data-dump-mm-name`, `data-dump-crumb`);
  - `?mm=<id>` (with no `?dump=`) opens that MM's S&C tab;
  - `mmLinks` reads in the view are guarded with `||[]`, in both copies.
- **`true-storage.html`:**
  - the twin (`TransferPicker`, `StorageTags`, `SourceDumpView`);
  - `_mutateSourceDumps`, a fresh single-key read-modify-write of the RAW stored list;
  - the eleven handlers, which mint `genId()` strings and stamp `localToday()`;
  - `?dump=&mm=`, and the history-entry rewrite that makes Back return to the same title;
  - a breadcrumb reset when the workspace is switched in another tab;
  - `VIEWS` hoisted to one table that the header, the bar and the hash reader all use;
  - the tag rows' hint now names the SOURCE DUMP tab.
- **`true-storage-core.js`:** a comment only (a dump id may now be a string). Its `?v`
  went 2→3 on both pages.

**Behaviour changes on KS02**, which come with the shared writers:
- A title added under a parent deleted in another tab is refused rather than orphaned.
- A transfer onto its own section is a no-op. The old handler removed the block and never
  re-added it.
- Only the first record of a duplicated parent id gives up its sections.
- A writer that changes nothing hands back the same list, so React bails out and KS02's
  autosave no longer fires for a no-op.

**Baseline before any change.** A full `node tests/run.js` on a frozen copy of
`48f8b41`: all 23 suites passed, and the browser layer went 302/302 in about 21 minutes.
Every later failure is therefore attributable.

**Offline: `tests/source-dump-core.test.js`, 33 cases, run once.** It failed first with the
module absent. Doctored core baselines, one rule per scratch tree, `tests/` copied for real:

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| D1 | `withEntry` without the missing-parent refusal | `withEntry REFUSES a parent that no longer exists`, **alone**, on reference equality |
| D2 | the transfer without its self-target guard | the self-transfer case and `transferURLLink …`, on reference equality and `onto its own section: no change` |
| D3 | `withEntry` empties every record with the parent id | the duplicate-id case, **alone**, on `no MM section was lost` |
| D4 | `withTitle` rebuilds the dump from a field list | the spread case, **alone**, on the unknown key |
| D5 | `textBlocksOf` without the legacy `text` fallback | the `textBlocksOf` and `isLegacyBlock` cases |

**Browser: section 2h (new), three prompt cases and a phone case.**
- A narrowed run on the repository (the new cases plus every existing tag, chip, cycle, KS02
  and True Storage case) went 58/58.
- Doctored browser baselines ran **one at a time**, behind an undoctored CONTROL copy.
- The filter was `SOURCE DUMP|PARITY|LIVE:|string id|\?mm=|re-points the tag`: 17 cases.

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | nothing — an undoctored copy | nothing: 17/17, in four separate runs (50–56s each) |
| B1 | edits computed from the tab's React copy and written through `_writeSlotKeys` | the fresh read-modify-write case, **alone**, on `the title written elsewhere survived …` |
| B9 | `_mutateSourceDumps` handed the RENDERED (filtered) list | the same case, **alone**, on its other assertion: `the record this page does not draw survived …` |
| B2 | `addDumpEntry` without the tag repoint | the True Storage repoint case, **alone**, on `the tag followed its sections to the new child` |
| B3 | KS02's `?mm=` effect does nothing | the MM → KS02 → Back case and the KS02 `?mm=` case, both on their wait for MM 10's S&C tab (the behaviour is absent, so no wrong value exists to report) |
| B4 | the `?mm=` effect ignores `?dump=` | the KS02 `?mm=` case, **alone**, on `?dump= wins: the dump opened, not the MM detail` |
| B5 | `+ add MM` removed from the copy only | PARITY, **alone**, on `the leaf: the two copies of the SOURCE DUMP page differ` |
| B6 | `untagPair` without its confirm | the untag prompt case, **alone**, on `no dialog was raised` |
| B7 | `leaveForMM` does not rewrite the history entry | the MM → KS02 → Back case, **alone**, on `the history entry says where the user stood` |
| B8 | the slot-switch reset removed | the workspace-switch case, **alone**, on `slot B's titles, at Home` |

How to read the table:
- B1 and B9 share a case but fail different assertions. B3 and B7 share a case but fail
  different waits or values. Every other failure set is a singleton.
- B2, B4 and B8 first failed by **timing out** rather than on a wrong value. Each case now
  waits for something that lands whether the code is right or wrong, then asserts the value.
  The rows above are runs against the restructured cases.

**Runs discarded, and why:**
- **A first doctored set.** It spanned a machine sleep. Its CONTROL reported 77,696s for a
  ~2-minute run and failed 9 cases on `CDP connection closed` and mounting timeouts, and a
  parallel doctor failed cases its change could not touch. The lesson is now in AGENTS.md
  ("This machine").
- **One B8 run.** All 17 failed on mount timeouts, including the KS02-only repoint case: a
  CDN outage.
- **Another B8 run.** The KS02 repoint case failed `realErrors` on
  `net::ERR_SOCKET_NOT_CONNECTED` for the gstatic Firebase SDK, and that failure cascaded. It
  stopped before `page.close()`, so its KS02 tab stayed open. That tab adopted the next
  case's seeded write on the `storage` event, and its autosave wrote KS02's FILTERED list back
  over it. That case then failed on the raw-list assertion. **After any failure in section
  2h, read later failures as possibly cascaded:** an open KS02 tab rewrites `sourceDumps`.

**Smoke, on `python3 -m http.server 8765`.**
- All five pages mounted, the notes widget was present, Firebase was skipped to offline, and
  no page errors were raised.
- The SOURCE DUMP leaf was screenshotted at 1280×860 and 390×844 (Grit). The header reads
  MULTIVERSE · SOURCE DUMP · SRCH, the phone bar carries the same tab, and nothing is
  cropped.

**Full runs.**
- **The first full run on the working tree is not counted as clean.** Another session was
  editing this same working tree while it ran. It edited `sir-ks02.html` and
  `tests/browser.test.js` to add +MM parent pre-selection, built on the new `?mm=` link, so
  that run's pages were served from a tree that changed underneath it. The fingerprint of
  `scripts/`, `styles/`, `tests/` and the five pages differed at the two ends; HEAD stayed
  `48f8b41`. For the record it went 23/23 offline and browser 317/318. The one failure,
  `DOCUMENTATIONS draws the same class in a calendar block`, was a mount timeout on a page
  this change does not touch.
- **The counted run used a frozen snapshot of this change alone.** It was rebuilt from the
  last CONTROL copy plus the one later edit, and checked file for file against the pre-run
  fingerprint. `node tests/run.js` in the snapshot passed 23 of 24 suites:
  - every offline suite, in every zone: calendar-core 107, schema 68 and notes-core 33,
    then true-storage-core 24, source-dump-core 33, graph-layout 21, doc-table-core 103,
    schedule-paste-core 35, quest-core 54, viewport 10 and cdp-cleanup 13;
  - browser **316/318**, in about 26.5 minutes at load ~2. The two failures were consecutive
    Quest cases on `progress.html`, which this change does not touch: `CDP connection
    closed` on navigation, then a mount timeout. That is the contention signature, and
    another session was busy on this machine at the time.
- **Those two, and the Documentations case from the first run, were rerun narrowed on the same
  snapshot: 3/3.** All three also passed in the clean baseline. So every one of the 318
  browser cases has passed on this change set, but **not in one uninterrupted run**. A fully
  green single run on a quiet machine is the one result this entry does not have.
- **The other session's +MM work is not part of this entry, and this entry did not verify
  it.** It sits in the same files (`sir-ks02.html`, `tests/browser.test.js`, a README bullet)
  and was left untouched.

**Not covered:**
- Real touch hardware.
- The live Firebase project.
- Two real devices.
- **Back.** Chrome may restore True Storage from its back/forward cache (nothing registers
  `unload`). The Back case therefore asserts the rewritten address, which a restore keeps
  too. The reload road, a real load of that address, is covered separately by the
  `?dump=&mm=` case.
- **The two copies are compared by their CONTROLS** (text and placeholders), not their
  layout or classes. A drift in styling alone would not trip the parity case.
- **The ms window.** A KS02 tab that saves between a True Storage write and its own
  `storage` event can still write its stale list. That window is the same for every page
  writing a key it does not own, and it is not driven.

### `+MM` from inside an MM pre-chooses that MM as the parent (2026-10-05)

The user asked that pressing `+MM` while inside an MM pick that MM as the new MM's one parent.
`openAddMM` (`sir-ks02.html`) sets the draft's `parentIds` on **every** open, by two rules:
- inside an MM — `currentMM`, the object the detail panel draws in KS02, MG, KS03 and SRCH —
  it becomes `[currentMM.id]`, replacing any parents left in the draft;
- anywhere else it becomes `[]`.

The second rule exists because CANCEL keeps the draft. Without it, a parent chosen inside an MM
would still be selected the next time `+MM` is pressed from the canvas. Only the parent is
reset; name, type and explanation still survive CANCEL, and a case pins that split. The form
also names the chosen parent above the list, because the list scrolls and the pre-chosen row
can sit out of view.

Nothing stored changed shape: `parentIds` is an existing field and `addMM` is untouched. No
migration, importer, exporter or sync path is involved. The change shipped in `3289d84`, which
the user committed together with the SOURCE DUMP work above.

**Hooks**: `data-add-mm`, `data-new-mm-modal`, `data-new-mm-parent` with `aria-pressed`,
`data-new-mm-parents` and `data-mm-detail`. `aria-pressed` is styled nowhere outside
`.cal-legend-item`. Every doctored tree carries all of them, because each swap touches only the
opener, so no baseline could fail on a missing hook.

**Another session shared the working tree.** This change's first edits landed while the SOURCE
DUMP session's first full run was in flight. Nobody saw that until afterwards, and it is why the
entry above does not count that run. From then on:
- the pre-feature baseline was a scratch tree, never a repository state, so the repository was
  never red for a run built from it;
- nothing the suite reads was edited while another session's run was in flight.

**Doctored baselines**, one swap per scratch root:
- The repository is symlinked except dot-entries, `tests/` is a real copy, and `sir-ks02.html`
  is a real copy. That holds for CONTROL too, so CONTROL differs from each baseline only by the
  swap.
- The builder refused a swap matching other than exactly once, and a doctored file
  byte-identical to the repository's.
- Runs went through a task-owned `--require` preload that never declares a non-matching child,
  so the plan count is what ran: `1..2` for `^KS02 \+MM `.

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL (before and after) | none | nothing — 2/2 |
| A-pre-feature | the button back to `onClick={()=>setAddMMModal(true)}` | both cases. The inside case got `['root']` where it expected `['10']`; the outside case got `['10']` where it expected `['root']`, because the old form carried a cancelled parent out of the MM |
| B-no-outside-reset | the outside rule: the draft is left alone unless inside an MM | the outside case, **alone**, on `the cancelled parent did not follow`: it got `['10']` where it expected `['root']` |
| C-no-inside-choice | the inside rule: every open starts at root | the inside case, **alone**, on `the MM the user is in is chosen`: it got `['root']` where it expected `['10']` |

B and C fail disjoint single cases, so each case guards exactly one half of the opener. The
outside case picks its parent BY HAND (root first, then MM 10), so it stands whether or not the
inside rule ran. That is what keeps C from failing it too.

**A void first set.** The first closing CONTROL failed the inside case on
`waitFor timed out after 30000ms — navigation to …/sir-ks02.html?mm=10#ks03`, in 35s rather
than 7s. Another session's full run had launched its Chrome at the same moment. That is a
mounting timeout, the contention signature, not an assertion. By rule the set was void, so all
five runs were repeated after that run finished:
- CONTROL, A, B, C and CONTROL again, one at a time;
- 6–7s each, every one with plan count `1..2`;
- both controls passed;
- A, B and C failed on exactly the assertions and values in the table, matching the first set.

One of the other session's narrowed runs overlapped the start of the repeat. The steady wall
times and the two passing controls are what make the repeat usable anyway.

**Two void full runs: the laptop suspended both times.**
- **The first** ran from 16:57 to 21:57: 17,981s of wall time against 1,420s measured by the
  browser suite. The journal has `Lid closed. Suspending...` at 17:08:56. All 7 failures were
  the sleep signature:
  - three were `CDP connection closed` during navigation;
  - four were first-`waitFor` timeouts;
  - case 151 reported "timed out after 30000ms" after 1,597ms measured, because the wall clock
    jumped on resume.
- **The second**, on `3289d84`, spanned a 5-second suspend: the lid closed at 22:19:07 and
  reopened at 22:19:12. That was exactly while case 265 ran, and only that case failed:
  `QUEST: an unarranged group stores no order at all` died loading `progress.html#quest` on
  `CDP connection closed`. Wall time moved only about 7s against measured time, so **wall time
  alone would have missed this suspend**; the journal caught it. The case passed when re-run
  alone: plan `1..1`, exit 0, 7s.
- Both `+MM` cases passed in both runs. Neither run is counted.

**Full run on `3289d84`: `node tests/run.js`, all 24 suites passed, browser 320/320.**
- The plan count was `1..320`, and exit 0 was read from the log.
- It ran from 07:49:52 to 08:12:04: 1,332s of wall time against 1,328.5s measured. The journal
  shows no lid close or suspend in that window.
- `md5sum` of `scripts/`, `styles/`, `tests/` and the five pages was identical at both ends, and
  HEAD was unchanged.
- It covers the whole of `3289d84`: the SOURCE DUMP entry's 318 cases plus the two `+MM` cases.
  It is therefore also the single uninterrupted green run that the entry above says it lacks.

**Not covered:**
- `currentMM` over the bare `selectedMM` holds by construction and has no case of its own. It is
  what keeps a parent id from naming an MM another tab deleted. Such an id would make the new MM
  a canvas root (`graph-layout.js` treats a missing parent as absent), not unreachable.
- Real touch hardware. The button is a plain `onClick`.

### Where ADD leaves you: SRCH on the new MM, or stay inside the MM (2026-10-07)

The user asked that adding an MM on `sir-ks02.html` land on the new MM in SRCH, except when
`+MM` was pressed from inside an MM, where it should stay in that MM. Before this change, ADD
stayed on SRCH when started there and otherwise jumped to the KS03 canvas centred on the new MM.
Either way it closed any open MM detail.

The rule is decided at ADD from `currentMM`, the same value `openAddMM` reads for the parent:
- **inside an MM**, nothing navigates. The view, `selectedMM` and the detail's own tab are left
  alone;
- **anywhere else**, `goToView("srch")`, the function the header tabs use, then
  `setSrchFocusId(id)`, which reuses SRCH's existing scroll-into-view and 1.5s highlight.

It follows where the user **is**, not the parent picked in the form. `focusMM`, the KS03
canvas's focus state, had this line as its only setter and was removed with its prop.
`MultiverseCanvas` is untouched; its `if(!focusId)return;` covers the absent prop. Nothing
stored changed shape, and no migration, importer, exporter or sync path is involved.

**Hooks**, landed before any baseline, in every tree: `data-srch-view` on `SrchView`,
`data-srch-mm` on each SRCH row, and `data-srch-focused="true"` on the focused row only.

**Cases**: `KS02 +MM outside an MM opens SRCH on the new MM` (from `#ks02`) and
`KS02 +MM inside an MM stays in that MM` (from `?mm=10#ks03`). Both wait for the new MM to
land in `track_db`, never for the view. The SRCH highlight clears itself after 1.5s, so the
outside case records focused rows with a `MutationObserver` installed before ADD, rather than
polling a state that can expire under load.

**Doctored baselines**, one swap per scratch root, one at a time, using the same harness as the
2026-10-05 `+MM` entry:
- The repo is symlinked except dot-entries; `tests/` and `sir-ks02.html` are real copies, for
  CONTROL too.
- The builder refuses a swap that matches other than exactly once, or a doctored page that is
  byte-identical to the repo's.
- A task-owned `--require` preload declares only the matching children, so the plan count is
  what ran: `1..4` for `^KS02 \+MM `.
- The runner prints the root it serves and the served page's md5.

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL (before and after) | none | nothing — 4/4 |
| A-pre-feature | the old line, minus `setFocusMM` (that state is gone; it never affected the view) | both new cases: outside on `SRCH is open after ADD`, inside on `the user is still inside MM 10 after ADD` |
| B-no-stay | always `goToView("srch")` | the inside case **alone**, on `the user is still inside MM 10 after ADD` |
| C-no-SRCH | outside goes to `goToView("ks03")` | the outside case **alone**, on `SRCH is open after ADD` |
| D-no-focus | outside opens SRCH but focuses nothing | the outside case **alone**, on `the new MM is the row SRCH focused` |

- B and C fail disjoint single cases, so each case guards exactly one half of the rule.
- D exists because in A and C the outside case dies on its first assertion, so the
  focus check had never been seen failing. D shows the observer's record is not vacuously true.
- The two pre-existing `+MM` cases passed in every tree.
- Each run took 13–14s at load 2.5–4.5, and the journal shows no lid close or suspend between
  21:11 and 21:14.

**Full run: `node tests/run.js`, all 24 suites passed, browser 322/322.**
- The plan count was `1..322`: the 320 of `3289d84` plus the two new cases. Exit 0 was read
  from the log.
- It ran from 21:14:04 to 21:37:12: 1,388s of wall time against 1,385s measured. The journal
  shows no lid close or suspend in that window.
- `md5sum` of `scripts/`, `styles/`, `tests/` and the five pages was identical at both ends, and
  HEAD was unchanged. Only README and this log were edited during the run, and the suite reads
  neither.

**Not covered:**
- Two consequences of reading `currentMM` hold by construction and have no case of their own:
  - staying in the MM even after the user changes the parent in the form;
  - landing on SRCH when another tab deletes the MM while the form is open.
- On SRCH, a new MM placed under a parent the user had already collapsed stays hidden, so it
  is not scrolled to. Collapse is `SrchMMNode`'s own local state, and this change does not
  touch it.
- Real touch hardware. ADD is a plain `onClick`.

### Knowledge Record: the KS02 Tracker's displayed name (2026-10-08)

The user renamed `sir-ks02.html` from "KS02 Tracker" to **Knowledge Record**, because the page
holds each mind map and everything on it: Kolb, MG, SIR and sources. Only the displayed name
changed. Nothing stored changed shape, and no script or stylesheet changed, so no `?v=` bump.

**Changed**: 16 places that name the page, plus the Home subtitle.
- `index.html`: the Home button. Its subtitle now reads "Each mind map with its Kolb cycles,
  marginal gains, SIR and sources".
- `sir-ks02.html`: `<title>` was `SIR × KS02 × MG`. It now matches the Home button, as the other
  four pages' titles already did.
- `progress.html`, four: the Mind Maps empty state and header, the MG empty state, and the SIR
  popover's `Open … →` button.
- `documentations.html`, three: the source-dump picker's two empty states and the no-workspace
  notice's link.
- `true-storage.html`, seven: the tag picker's two empty states, the tag row's *source removed*
  and *read-only* lines, the no-workspace notice (prose and link), and the header link.
- README (Home nav, the page section, the file table) and the AGENTS.md architecture row record
  the name and what keeps the old spelling.

**Kept, on purpose:**
- The file name, every `href` and `?mm=` / `?dump=` link, `ks02`, `ks02_slots`,
  `ks02_activeSlotId`, `.ks02-page`, `data-tabbar="ks02"`, the `ks02` view key, and comments.
- The inner KS02 tab ("KS02 — ENCODING WHEEL"), the `KS02 STAGE` label and Progress's `KS02`
  milestone bar. They name the encoding stage, not the page.

**Evidence:**
- `rg` for `KS02 Tracker|SIR × KS02|in KS02|>KS02<|KS02 →|Progress/KS02` over the five pages,
  comments excluded: no match.
- A scratch CDP script (scratchpad, not committed) seeded `populatedSlot` and read
  `document.body.innerText`. Five of the sixteen were seen rendered: Home, the
  `Knowledge Record` title, `progress.html#mindmaps`'s header, `progress.html#mg`'s empty
  state with no MMs, and True Storage's header link. The inner `KS02` tab was still present,
  no page showed `KS02 Tracker`, and `realErrors` was empty on all six loads, including
  `documentations.html`.
- Measured, not assumed. At 390px, True Storage's header was already `scrollWidth` 511 in a
  390px box. The old `KS02 →` sat at 374–418 and `+Storage` at 426–499, both already behind
  the header's horizontal scroll. After: 598, with `Knowledge Record →` at 374–504 and
  `+Storage` at 512–586. Nothing visible at load moved off-screen. The header was and is a
  scroller, so the PHONE/TRUE-STORAGE `NOT_CROPPED` sweep counts it as reachable.

**Full run: `node tests/run.js`, all 24 suites passed, browser 322/322.**
- Plan `1..322`; exit 0 read from the log.
- It ran from 09:11:18 to 09:33:27: 1,329s of wall time against 1,325.5s measured. The
  journal is readable for that window (148 lines) and shows no lid close or suspend.
- `md5sum` over every tracked file was identical at both ends, and HEAD (`bed1d20`) was
  unchanged.

**No fail-first case.** This is a label change, not a fix in a covered area, and no case
asserts the page's name. The AGENTS.md row is the only guard against a later edit calling the
page "KS02" in visible text again.

**Not covered:**
- The other eleven strings render only in empty, dangling, popover or no-workspace states.
  They were checked by `rg`, and by the suite mounting every page, which proves the JSX still
  parses. They were not seen rendered.
- Real phones.

### Declarative / Procedural, the Journal, and docs/CONCEPTS.md (2026-10-08)

The user explained the Knowledge Record's model and answered five questions about it. The
confirmed model is in the new `docs/CONCEPTS.md`. The behaviour it implies but that is not
built yet is NOTES Proposal 17. The two renames the user decided were built, and both change
visible words only.

**Changed:**
- **MM types** show as **Declarative** / **Procedural** instead of T1 / T2. The stored `type`
  stays `"1"` / `"2"`.
  - There is one helper per page: `mmTypeLabel` in `sir-ks02.html` and its twin in
    `true-storage.html` (the Source Dump copy's three labels), and `typeLabel` in
    `progress.html`.
  - The other strings: the multiverse legend, the `+MM` type buttons, the type-change buttons
    and their confirm line, the Kolb form's link label and both "Search … MMs" placeholders,
    "Declarative — no MG.", and the MG empty state on the Knowledge Record page.
  - Progress: its two MG empty states and the MG tab header.
  - SIR's T1–T5 review numbers are unchanged and no longer collide with the type names.
- The MM detail's header row gained `flex-wrap`. Without it the longer words push its buttons
  off a phone.
- **The notes widget's `Date` tab and chip read Journal**, so a `dateNotes` day is never
  mistaken for a calendar day note (`calendarNotes`). The `DATE` constant, the `dateNotes` key
  and the `data-nw-tab="date"` hooks are unchanged. `notes-widget.js` went from `?v=5` to
  `?v=6` on all five pages and in AGENTS.md.
- **Docs:** the new `docs/CONCEPTS.md`, listed in README's Documentation Map and in AGENTS'
  documentation table; NOTES Proposal 17; README and AGENTS wording for both renames.

**A shared working tree.** Another session (`track-website-95`, the overdue-milestones
feature) edited `index.html`, `progress.html` and `documentations.html` in the same tree
throughout, so this change was verified on a **scratch snapshot**, never on the shared tree:
- The snapshot is `git archive HEAD` plus `sir-ks02.html`, `true-storage.html` and
  `notes-widget.js` copied from the tree. Only this session had touched those three files.
- For the three shared pages, a script applied this session's 14 replacements to HEAD's text.
  It refuses any replacement that does not match exactly once.
- Cross-check: on those three pages, the snapshot differed from the shared tree only by the
  other session's `data-*` hook lines.

**Evidence:**
- `node --check scripts/notes-widget.js` and `git diff --check` on this session's files:
  clean.
- A scratch CDP check on the snapshot, at 1280 and at 390×844 with touch. `realErrors` was
  empty on every load.
  - Both MM detail headers (`?mm=10`, `?mm=11`) read `Declarative → Anchor → Procedural` and
    `Procedural → Anchor → Declarative`. They wrap, and end at 374px of 390.
  - The KS03 legend reads `Anchor Declarative Procedural` and sits inside the canvas's
    `overflow: hidden`.
  - The `+MM` type buttons end at 353px.
  - The widget's `[data-nw-tab="date"]` reads `Journal`, loaded as `?v=6`.
  - Progress `#mindmaps` shows both words and no `T1` / `T2` type label. `#mg` shows
    `MG — MARGINAL GAINS · PROCEDURAL MIND MAPS`, and with no MMs it shows
    `No procedural mind maps yet. Add MGs in Knowledge Record.`
- **The first full run is void.** It ran 15:26:56–16:01:18 (2,016s of wall time). Three
  malformed-`track_db` cases failed on `CDP connection closed`, `firebase overlay removal` and
  `progress.html mounting`, which is the contention signature. The journal shows the machine
  suspended from 15:35:36 to 15:46:06, inside the window, so the run was discarded rather than
  read.
- **Full run: `node tests/run.js` on the snapshot, all 24 suites passed, browser 322/322.**
  - Plan `1..322`; exit 0 read from the log.
  - It ran from 19:31:15 to 19:56:31: 1,516s. The window's 81 journal lines show no suspend
    or lid close, and the snapshot's md5 was identical at both ends.
  - The other session's narrowed runs overlapped the first ~3 minutes, then it paused on
    request. Contention only produces false failures, and there were none.

**No fail-first case.** These are label changes, not a fix in a covered area, and no case
asserts these words. The hooks such a case would use (`data-nw-tab`) are deliberately
unchanged.

**Not covered:**
- The Source Dump copy's three type labels in `true-storage.html` were not seen rendered. The
  suite's PARITY case mounts both copies.
- The suite ran against HEAD plus this session's changes, not against the shared tree with
  the other session's feature in it. That combination is the other session's run to make.
- Real phones.

### Overdue milestones: the calendar tail, the Schedule's ⚑ and pickers, and the slip record (2026-10-08)

The user said they had been ignoring the milestone feature and asked Track to hold them to it:
when a milestone's end has passed while its tasks or to-learn are not all done, warn them and
make it visible in the calendar or the schedule. They chose from a menu: the Milestones-tab row
(always), the calendar overrun tail, the Schedule's today ⚑ and picker pin, a slip record, and
"an empty milestone never warns". They declined a Home alert card, a tab count and an early
"behind pace" warning. README "Milestone accountability" describes the behaviour.

**The rule, and where it lives.** `scripts/milestone-core.js` (`window.TrackMilestone`) is new,
pure, and holds no `Date`: "today" is a parameter and day differences are days-from-civil
integer arithmetic. It owns membership, leaf counting and mind-map targets, so
`progress.html`'s `countProgress`, `isMMTargetMet`, `buildSirDoneMap`, `STAGE_ORDER`,
`collectMilestoneOwners` and `collectMilestoneBlocks` became one-line delegates — Home cannot
read the page. `ToLearnRow`'s inline waypoint test now calls `isMMTargetMet` with one waypoint.
`TrackCalendar.buildMilestoneLanes` gained an opt-in `opts.today`. No slot field was added and
nothing was migrated; `slips` is an item-level key on a milestone definition.

**Two hazards found and designed around**, both by reading the code before writing any:
- A link cycle is reachable through ordinary use (the "link existing task" picker offers a
  task's ancestors), and the new status walk follows links on Home and Documentations, which
  never followed them before. Every walker in the module is cycle-guarded; `countProgress`
  gained the guard by delegating. The Progress walkers still unguarded are listed in NOTES.
- The milestone date inputs wrote every value Chrome's year segment passes through (`0002`,
  `0020`, `0202`), collapsing the period on each keystroke. With slips, that would have written
  permanent false records. `MilestoneDateInput` commits only a complete in-range day, the slip
  baseline is captured on focus, and `withSlip` keeps one record per `(on, from)`.

**Hooks**, landed first as their own step: `data-ms-row`/`aria-current`/`data-ms-date`/
`data-ms-clear`/`data-ms-day`/`data-ms-chip`, `data-sched-month-day`, `data-day-add-mm`,
`data-picker-tab`/`-node`/`-ms`/`-ms-task`, `data-mm-pick`, `data-mm-picker-group="due"`, and
`data-cal-day` on Home and Documentations cells. The feature added `data-ms-state`,
`data-ms-badge`, `data-ms-learn`, `data-ms-slips`, `data-ms-chip-overrun`, `data-ms-late`,
`data-cal-late-flag`, `data-ms-late-flag`, `data-picker-late`/`-late-ms`/`-late-task`,
`data-picker-node-late`, `data-picker-ms-late`, `data-mm-picker-group="late"` and
`data-mm-pick-late`. The full run meant to prove the hooks alone changed nothing (13:12) spanned
a two-hour lid-close suspend and another session's mid-run edits; it was stopped and is void.

**Offline.**
- `tests/milestone-core.test.js` (new, unswept): 44 cases. The parity baseline is a set of
  verbatim copies of the five pre-extraction functions kept inside the test; the two
  deliberate differences (a link cycle terminates, a block reached twice counts once) have
  cases of their own. Same 44/44 under UTC, UTC+14 and UTC-11 as a spot check.
- `tests/calendar-core.test.js`: 9 overrun cases, 116 in all, identical under all five swept
  zones. The file now loads `schema.js` and `milestone-core.js` into its realm.
- The 9 new calendar-core cases against the ORIGINAL `calendar-core.js`: the four tail cases
  fail; the five guards pass, which is their job.

| Doctored module (offline) | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | none | nothing — 44/44 |
| B1 | empty milestones not exempt | the empty case only |
| B2 | `end <= today` is late | the end-day case only |
| B3 | to-learn ignored | the four to-learn cases |
| B11 | upsert → always append | the one-day-edits case only |
| B12 | no cycle guard in `countLeaves` | the three cycle cases |
| B13 | a not-late baseline still slips | the planning case only |

| Doctored core (offline) | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | none | nothing — 116/116 |
| D1 | tails take a palette slot | on-time bars keep keys and colours |
| D2 | `id` on every segment | the same case, on its keys assertion |
| D3 | lanes pack on `endDate` | the tail-holds-its-lane case |
| D4 | the tail is not drawn | the four tail cases |

**Browser** — 22 new cases in section 18, plus `slips` in the export → import round trip.
Every date is relative to today and every calendar assertion is on today's cell, which the
tail always reaches (the `51968a0` trap). A first narrowed run passed 23/23 (19:30–19:33; it
overlapped the first 2½ minutes of another session's full run, which can only cause false
failures, and there were none).

**Doctored browser baselines**, one rule per tree, one at a time, narrowed to the 23 cases
(`1..23` each): the repo symlinked except dot-entries, with `tests/`, `scripts/` and `styles/`
copied for real; a builder that refuses a swap matching other than exactly once or a tree
byte-identical to the repository; a task-owned `--require` preload declaring only the matching
children.

The FIRST full set taught something: B-badge, B-panel, B1, B2, B3 and B11 each also failed a
SLIP case their rule cannot reach. Every such failure came after an earlier failed Milestones
case in the same run, and the values were stale (`to` stuck at an intermediate day). It was the
documented live-writer hazard: a case failing before its `page.close()` leaves its tab open, and
that tab adopts the next seed and races the next case's writes. Every case in section 18 now
opens through `openHere(tc, …)`, which closes the page in the case's own `after` hook. The set
was re-run in full:

| Baseline | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL (before and after) | none | nothing — 23/23 |
| B-cc-today-ignored | `calendar-core.js` ignores `opts.today` | Home tail, Home cycle guard, Home visibility, Docs tail |
| B-panel-raw-end | the Milestones calendar draws to the raw end | Milestones calendar only |
| B-home-no-overrun-class | Home draws a tail day as period | Home tail only |
| B-docs-no-today | Documentations passes no `today` | Docs tail only |
| B-home-no-visibility | no `visibilitychange` redraw | Home visibility only |
| B-badge-omitted | no badge on the row | late row, to-learn row, empty guard |
| B-strip-flag-removed | no ⚑ on today's strip | the strip case only |
| B-month-flag-removed | no ⚑ in today's month cell | the month case only |
| B-picker-pin-removed | no OVERDUE block in the task picker | the pin case only |
| B-picker-gate-dropped | late work pinned on past days too | the past-day guard only |
| B-mm-pin-removed | no OVERDUE group in the MM picker | the MM picker case only |
| B-gesture-dropped | no baseline captured on focus | one-focus, typed-through guard |
| B-baseline-ignored | every baseline treated as late | on-time guard, typed-through guard |
| B-draft-removed | the date input commits any value | the half-typed-year case only |
| B-confirm-ignored | the clear confirm's answer ignored | the Cancel case only |
| B1-empty-not-exempt | (module) empty is late | Home empty guard, Milestones empty guard |
| B2-end-day-late | (module) the end day is late | the ending-today guard only |
| B3-learn-ignored | (module) to-learn not counted | to-learn row, MM picker |
| B11-always-append | (module) no upsert | one-focus only |

- The twin pairs are disjoint: core vs the Milestones calendar, and the Home renderer vs the
  Documentations renderer.
- Three containments are inherent, not accidental: the visibility case observes a tail, so it
  sits inside B-cc's set; the MM pin depends on to-learn being counted, so it sits inside B3's;
  and the one-focus case guards the gesture and the upsert together (the offline suite pins the
  upsert alone). B-gesture and B-baseline share only the typed-through guard.
- The re-run took 20:48:46–21:37:40 (2,934s). The journal shows no lid close or suspend in that
  window; `md5sum` of `scripts/`, `styles/`, `tests/` and the five pages was identical at both
  ends; HEAD (`bed1d20`) was unchanged.

**Phone, measured.** At 390×844 a late row carrying the badge, the to-learn count and two slips
fits: row 33–357px, badge 70–345, the count and the slip line wrapped to a second line (to 336);
`scrollWidth` 390, `realErrors` empty.

**Full run: `node tests/run.js`, all 25 suites passed, browser 344/344.**
- The plan was `1..344`: the 322 of the 2026-10-07 entry plus the 22 new cases. Exit 0 was
  read from the log.
- Offline: `calendar-core` 116, `schema` 68 and `notes-core` 33 in all five zones; then
  `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
  `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 44, `viewport` 10 and
  `cdp-cleanup` 13.
- It ran from 21:38:22 to 22:04:18: 1,556s of wall time against 1,552.5s measured for the
  browser suite. The journal shows no lid close or suspend in that window.
- `md5sum` of `scripts/`, `styles/`, `tests/` and the five pages was identical at both ends
  and to the baseline re-run's, and HEAD (`bed1d20`) was unchanged. Nothing in the repository
  was edited during the run.

**Not covered:**
- Midnight rollover: the suite fakes no clock. The Home listener is tested; the Schedule's
  minute timer and the Milestones tab's lack of one are by reading.
- Real keyboard typing into the date segments. The cases set values through the native setter
  and dispatch `focusin`/`focusout`, which is what React listens to; a real device was not used.
- Real touch hardware and phones; print output of a tail.
- The other session's features (Journal, Declarative/Procedural) are in the shared tree this
  full run used — so that run is also the combination their entry left open.

### A Procedural mind map has no SIR — Proposal 17, item 1 (2026-10-11)

The user asked to start Proposal 17 and settled its open decisions from a menu: a Procedural MM
already stored in SIR or FINISHED **reads as S4** with nothing stored changed; the Kolb reset
(item 2) is logged as its own LIN change that does not count toward the streak, and only `+Kolb`
triggers it; a Procedural MM's phase-only target counts as **no target** (item 3). Item 1 was
built first. README "Spaced Interval Review" describes the behaviour.

**The rule, and where it lives.** `TrackMilestone.isProcedural`, `stageOf` and `liveSessions`
were added to `scripts/milestone-core.js` (now `?v=2`; `calendar-core.js` `?v=10`), beside
`STAGE_ORDER` and `targetMet`, which already held the phase rules. `sir-ks02.html` now loads it.
Four pages read it: KS02 (two drawing memos and a `stageOf` delegate), Progress (one filter where
`sessions` enters the page, and a `stageOf` delegate), Home and Documentations through
`calendar-core.js`. No slot field was added and nothing was migrated.

**A design point the decisions implied.** Leaving SIR has always deleted an MM's sessions. A
Procedural MM drawn as S4 but stored in SIR, moved with `+LIN`, would otherwise keep sessions that
come back stale on an S1–S3 MM the day it is switched to Declarative. So that one move deletes
them — and because they cannot be seen, `saveLinSession` asks first, deciding by the **stored**
stage. The pre-existing silent delete for a Declarative MM leaving SIR is listed in NOTES, not
changed.

**Hooks**, added with the change (the doctored baselines below are the current tree with one rule
reversed, so the hooks exist on both sides): `data-mm-stage-pill`/`aria-current`,
`data-mm-stage-badge`, `data-mm-mode`, `data-mm-open-lin`, `data-mm-type-to`,
`data-mm-type-confirm`, `data-lin-option`, `data-lin-save`, `data-ks02-stage`/`data-count`,
`data-ks02-finished-mm`, `data-ks02-cal-day`/`-dot`/`-session` (KS02); `data-mm-badge-stage`,
`data-mm-tree-sir`, `data-sched-sir-badge`/`-dot`/`-row`, `data-sched-view` (Progress).

**Offline.** `tests/milestone-core.test.js` 50 (6 new `KIND:` cases; the exports case updated);
`tests/calendar-core.test.js` 118 (2 new `SIR:` cases). The first run caught a real defect:
`String(['2']) === '2'`, so a junk array type read as Procedural — `isProcedural` now accepts
exactly `'2'` or `2`.

**Browser.** 13 new `P17` cases; all 13 passed on the first run, and the 7 smoke cases passed
before them. Narrowed through the task-owned `--require` preload; plan count `1..13` read each time.

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL (×2) | none | nothing — 13/13, offline 50 + 118 |
| cc-live | `calendar-core.js` draws `slot.sessions` | HOME, DOCUMENTATIONS; offline `SIR: … not on its day` |
| pg-live | Progress passes raw `sessions` down | PROGRESS timeline strip, PROGRESS month view |
| pg-stage | Progress `stageOf` returns `mm.ksStage` | PROGRESS Mind Maps tab |
| ks-live2 | KS02 drawing memos use raw `sessions` | KNOWLEDGE RECORD calendar |
| ks-stage2 | KS02 `stageOf` returns `mm.ksStage` | KS02 wheel, phase row, `+LIN` options, accept-path (history reads `sir`, not `4`) |
| ks-option | `Advance → SIR` offered to Procedural | `+LIN` options (Epsilon offered `stageAdvance:sir`) |
| ks-prompt | the confirm skipped | Cancel case (`0 !== 1` prompts), accept case |
| ks-from | writer keys deletion on `change.oldValue` | accept case (Beta's sessions survive) |
| mc-stage (offline) | `stageOf` returns `s` | the two `stageOf` cases |
| mc-live (offline) | `liveSessions` returns its input | the two filtering cases; calendar-core `SIR: … not on its day` |

The four calendar-family failure sets are pairwise disjoint: Home/Documentations share one door
(`calendar-core.js`), and Progress's three session surfaces share another (one prop) — the
month-view case fails on its dot assertion first, so its day-panel half is not independently
proven. Every failure was read: each fired on its named assertion.

**A run that spanned a suspend, voided and re-run.** The machine suspended 17:37:57–18:37:48
(`journalctl`), inside the first `ks-live` run. That run lost RESTORE to `CDP connection closed`,
and `ks-stage`, started the second it woke, lost HOME and DOCUMENTATIONS to
`net::ERR_INTERNET_DISCONNECTED`. Both were re-run behind a fresh CONTROL with no suspend and gave
the rows above. `md5sum` of the seven code and test files matched before and after.

**Not covered.** `duplicateMM` and `addMM` refusing sessions for a Procedural MM, and
`saveLinSession` refusing a Procedural `stageAdvance` at the writer, are by code reading only: the
UI cannot reach the first (needs the canvas context menu) or produce the last two. The full
`node tests/run.js` is recorded with item 3 below.

### A Procedural mind map is judged by its level alone — Proposal 17, item 3 (2026-10-11)

Built straight after item 1, on the decision recorded there: a Procedural MM's phase-only target
is **no target**, and a stored phase target is kept, unread. README "Goals, tasks, and
milestones" describes the behaviour, including that goal percentages changed.

**The rule, and where it lives.** `TrackMilestone.targetFor(mm, target)` in
`scripts/milestone-core.js` strips the phase from a Procedural MM's target and every waypoint and
drops a waypoint left with no level; anything else comes back itself. `targetMet` and `statusOf`
apply it, and `targetMet` now reads the phase through `stageOf`. `progress.html` gained a
`targetOf` delegate, called at its eight "does this MM have a target?" readers. The to-learn row
keeps its raw `tgt` for the four writers and reads `readTgt` for display; its stage selector and
`KS02` bar are gated off for a Procedural MM, and `addMilestoneAtDefault` no longer writes a phase
into a Procedural waypoint.

**Hooks**: `data-learn-row`, `data-learn-stage`, `data-learn-bar`, `data-learn-indicator`,
`data-goal-hero-pct`, `data-node-learn`, `data-panel-learn-count`, `data-panel-learn`/`data-state`,
`data-app-pct`, `data-quest-learn-state`, `data-subgoal-learn`.

**Offline.** `tests/milestone-core.test.js` 54 (4 new `TARGET:` cases; the exports case updated).
The parity cases against the verbatim pre-extraction copies still pass, which is the evidence
that Declarative behaviour did not move.

**Browser.** 6 new `P17 ITEM 3` cases on one synthetic goal learning three MMs (numeric `toLearn`,
string `mmTargets` keys): Procedural Beta S2 / rating 3 / target `{S4, level 3}`, Procedural Zeta
target `{S3}` only, Declarative Alpha S2 / target `{S4}`, plus one done task. The hero ring reads
**88%**; with the phase counted it read 76%. The first version of the case expected 75% and was
wrong — the ring averages task progress with MM progress, and a goal with no tasks is its own
undone leaf, so it read 38%. The done task was added to make the task half exact rather than to
assert around that.

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL (×2) | none | nothing — 6/6, offline 54 |
| target | `targetFor` returns its input | hero `'76%'`, row, the node/panel/header case, Quest, subgoal; offline the three non-guard `TARGET:` cases |
| ui | `KS02` bar not gated | the row case (`bars: ['KS02','MG']`) |
| writer | `setTarget` spreads the read target | the writer case (`stage` lost) |
| gate | panel `mmProg` reads raw | hero `'76%'`; node/panel/header case on its **panel count** line |
| node | goal node TO LEARN reads raw | node/panel/header case on its **node** line (`'2/3'`) |
| list | panel list reads raw | node/panel/header case on its **list** line |
| header | header totals read raw | node/panel/header case on its **header** line (`'76%'`) |
| quest | Quest learn row reads raw | Quest case (`'g-p17:15': 'met'`) |
| sub | `subGoalMmProg` reads raw | subgoal case (`'1.6/3 learned'`) |

The node/panel/header case asserts four sites in a fixed order; each of its doctored trees failed
on that site's own line with the others passing, which is what makes one case evidence for four.

**A redundant door, found by a baseline and removed.** `mmProgressFraction` first applied
`targetFor` itself as well. A tree with that line reversed failed **nothing**: every caller
already passes a stripped target, because each needs it for its own presence gate. An
unobservable second copy is how a rule drifts, so it was removed; the `gate` tree is the proof the
call site is load-bearing.

**Not covered.** `computeMMAutoComplete` and the goal-node ring read targets by `mmTargets` keys,
which are strings, against numeric mind-map ids, so they never find the mind map (NOTES). They
call `targetOf` too, but the read is inert there and no case covers them. No machine suspend
during these runs; `md5sum` of the code and test files matched before and after each set.

### A new Kolb sends a Procedural mind map back to S1 — Proposal 17, item 2 (2026-10-11)

Built last, on the decisions recorded with item 1: logged as its own LIN change that the streak
does not count; only saving a new Kolb resets. README "Kolb learning records" describes it.

**Where it lives.** `saveKolb` in `sir-ks02.html` — the one handler both Kolb save paths reach
(SAVE, and the timer running out). For a Procedural MM whose phase (`stageOf`) is set and past
S1, it writes `ksStage: '1'` and appends a LIN record whose one item is
`{type: 'kolbReset', oldValue: <the phase shown>, newValue: '1', kolbId}`. A Procedural MM still
stored in SIR holds hidden sessions (item 1), so for that MM the handler `window.confirm`s
**before any write** and returns `false` on Cancel, which leaves the form open; on OK it deletes
them. `changeLabel` reads it as `S3 → S1 (new Kolb)`; `progress.html`'s `computeLinActiveDays`
excludes it beside `stageRevert`. Home's calendar draws LIN records by count and still lists a
reset day, as history.

**A wrong claim caught before it shipped.** NOTES (written while settling the decisions) said
there was no Kolb edit path. There is one — `KolbEditView` on the KOLB tab, which can re-link a
Kolb to another MM. Editing does not reset, per the 2026-10-08 rule, and the re-link case is now
an open question in NOTES rather than a silent assumption.

**Hooks**: `data-mm-new-kolb`, `data-kolb-next`, `data-kolb-save`, `data-kolb-close`.

**Browser.** 6 new `P17 KOLB` cases; all passed on the first run (plan `1..6`).

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | none | nothing — 6/6 |
| reset | `resets` always false | reset case (`'3' !== '1'`), Cancel case (no prompt), accept case |
| s1 | the "already at S1" guard dropped | the S1 guard case (a LIN record written) |
| prompt | the confirm skipped | Cancel case (`0 !== 1` prompts) |
| sessions | hidden sessions not deleted | accept case |
| old | `oldValue` from the stored stage | accept case (`'sir' !== '4'`) |
| streak | streak counts `kolbReset` | streak case (`'1' !== null`) |

"Closing the form resets nothing" passes on every tree: it is a guard, and nothing on its path
reaches `saveKolb`. The streak case builds its LIN day with `toISOString()`, matching the UTC day
KS02's `today()` stamps and `calcStreak` reads — the known Proposal 3 defect, not a choice made
here. No suspend; `md5sum` of the code and test files matched before and after.

**The full suite, after all three items.** `node tests/run.js` at 19:12–19:42: **all 25 suites
passed**, exit 0. `calendar-core` 118, `schema` 68 and `notes-core` 33 under all five zones;
`true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
`schedule-paste-core` 35, `quest-core` 54, `milestone-core` 54, `viewport` 10, `cdp-cleanup` 13;
browser plan `1..369` (344 before, plus 13 + 6 + 6), 29.5 minutes at load ~4.5. `md5sum` of every
page, script, stylesheet and test file matched before and after, `git log -1` was `bed1d20` at
both ends, and `journalctl` shows no suspend in the window. Not exercised, as everywhere: real
touch hardware, the live Firebase project, and multi-device sync.

### An old Kolb moved onto a Procedural mind map counts as new — Proposal 17, item 2 (2026-10-13)

The user answered the open question: "Yes makes the old kolbs count". README "Kolb learning
records" describes the result. Naming and level criteria were put off ("later").

**Where it lives.** The reset rule moved out of `saveKolb` into `kolbResetPlan(mmId, lead)` —
decide, and ask for a Procedural MM still stored in SIR, returning `null` on Cancel — and
`applyKolbReset(plan, kid)`. `saveKolb` and the KOLB tab's edit `onSave` both call them; the edit
handler only when `updated.mmId` is set and differs from the Kolb's current MM, and it asks
**before** its first write. `KolbEditView`'s SAVE CHANGES now keeps the view marked unsaved when
`onSave` returns `false`. `dupe` and an edit that keeps the Kolb's MM still do not reset.

**Hooks**: `data-kolb-row`, `data-kolb-link`, `data-kolb-edit-save`, `data-kolb-unsaved`.

**Browser.** 4 new `P17 KOLB MOVE` cases (a move from another MM; a free Kolb linked; an edit
that keeps its MM, as a guard; the hidden-session prompt, Cancel then OK in one case). All 10
`P17 KOLB` cases passed after the refactor, the 6 from 2026-10-11 included.

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | none | nothing — 4/4 |
| arrive | a move is never an arrival | move, free-link (`'3' !== '1'`), prompt case (`0` prompts) |
| apply | the edit path never applies the plan | move, free-link, prompt case on its accept half (`'sir' !== '1'`) |
| samemm | any save with an MM is an arrival | the keep-its-MM guard (`'1' !== '3'`) |
| early | no early return on Cancel | prompt case: Cancel moved the Kolb |
| dirty | SAVE CHANGES clears "unsaved" regardless | prompt case: `false !== true` |

**A run voided by a lid close, then re-run.** The first full run started 11:59:13; the lid
closed at 11:59:45 and the machine slept until 13:14:09 (`journalctl`). It reported 3 of 373
browser failures — case 7 on `CDP connection closed`, case 8 on a `KS02 kolb list` timeout, and
case 85's source-dump read-modify-write assertion, the leftover-KS02-tab shape AGENTS records.
Those three, run alone twice on the same tree, passed 3/3 both times. The run was void
regardless, and was repeated: `node tests/run.js` 13:44–14:14, **all 25 suites passed**,
`calendar-core` 118 and `milestone-core` 54, browser plan `1..373`, no suspend in the window,
`md5sum` of every page, script, stylesheet and test file matched before and after, `git log -1`
`bed1d20` at both ends.

### The four add buttons: ★ Forced, ● Learn, ▲ Chosen, ■ Core Routine (2026-10-14 / 15)

The user replaced the Schedule's `+ ◎ ⊕ ☰` with one button per kind of work, and asked Learn to
put a Procedural mind map's MG on top while its level is below its milestone's. Decided with the
user before building:

- ■ is Core Routine's glyph (both were "circle").
- Forced browses only, as `☰` did.
- The milestone is the one covering the day, worked through an example (Oct 14 → Chapter one's 5).
- The strip also pins unreached Declarative mind maps and due SIR.
- The highlight shows in Learn and on the MG tab, not under each day's buttons.

README "Schedule and supporting actions" and "Marginal Gains" describe the result, and
docs/CONCEPTS.md records the four kinds.

**Where it lives.**
- `TrackMilestone.unreachedOn(rep, mms, day, today)` in `milestone-core.js` (`?v=3` on four
  pages), read by the Learn strip and `MGPanel`.
- One opener, `openAddPanel`, for the four buttons; the action create branch moved to
  `createActionAndSchedule`.
- Learn's SIR DUE now goes through `liveSessions`. The `◎` picker read storage raw, so a
  Procedural mind map's hidden session was listed as due. Folded in because the group was rebuilt,
  with its own case.

**Hooks**: `data-day-add-learn`, `data-day-add-core`, `data-learn-panel`, `data-learn-pin`,
`data-learn-pin-mg|mm|sir`, `data-learn-tab`, `data-mg-pick`, `data-core-panel`,
`data-core-action`, `data-core-add`, `data-core-add-all`, `data-core-create-*`,
`data-picker-panel`, `data-mg-card`, `data-mg-below`, `data-mg-date`. `data-dln-open` and
`data-day-add-task` kept their buttons (★ and ▲).

**Offline.** `milestone-core` 54 → 63: nine `UNREACHED` cases.

**Browser.**
- Updated: the three day-header cases (new glyphs, four separate `hit === 'self'` assertions,
  each at least 24px), the late-pin case (opened from Learn), and the action create case (now
  `CORE ROUTINE`).
- New: 11 cases — `PROGRESS: a past day keeps all four`, four `LEARN`, two `MG TAB`,
  `CHOSEN GUARD`, two `CORE ROUTINE` list cases, `PHONE: all four add panels fit a 390px screen`.

**Baselines.** A frozen snapshot of `progress.html`, `milestone-core.js` and `tests/`. Each tree
symlinks the repository, with real copies of those three. The builder refused a swap that matched
other than once, or a doctored tree identical to the snapshot. Runs went through a task-owned
`--require` preload declaring only the 22 cases, and the plan count was `1..22` every time. The
trees and logs were under `/tmp` and were lost when the machine restarted; the results below were
read from them at the time, failure message by failure message.

| Tree | Rule reversed | Failed (of 22 browser; offline of 63) |
| --- | --- | --- |
| CONTROL (before) | none | nothing — 22/22, offline 63/63 |
| B1 core | the covering bound dropped (any dated milestone counts on any day) | offline: the covering, first/last-day and overdue cases; browser: LEARN MG pin (`['21','23']` — Piano, short only of next month's milestone) and MG TAB (`23:below` highlighted too). One door, two surfaces: said so, not claimed disjoint |
| B2 core | the from-today gate dropped | offline: the past-day case; browser: LEARN GUARD (`['21']` pinned on yesterday) and MG TAB GUARD (`21:below` on yesterday) |
| B3 page | every record pinned as a mind map | LEARN MG pin (`[]`) and LEARN Declarative pin (`['21','31']`) — nothing else |
| B4 page | SIR DUE read from storage raw, as `◎` did | LEARN SIR alone (`['40','41']`: Swimming's hidden session listed as due — the old bug, reproduced) |
| B5 page | the MG tab not sorting below-level first | MG TAB alone (`23 21:below 24 22 41` — highlighted, but second) |
| B6 page | a step's `+` adds the whole routine | CORE ROUTINE step case alone (two entries where one was asked for) |
| B7 page | root actions listed in Chosen again | CHOSEN GUARD alone, on its first claim (`['Cold shower','Morning routine']`) |
| B7b page | the Action kind offered in Chosen again | CHOSEN GUARD alone, on its second claim (`['task','routine','action']`) |
| B8 page | ● Learn left off a past day, as `⊕` was | PROGRESS past day (`●` missing) on its claim; LEARN GUARD failed too, but only by timing out on the missing button — blocked, not evidence for its own claim |
| B9 page | the Learn panel without its `max-w-[94vw]` | PHONE alone, at the Learn panel (`left -69, right 459` on a 390px screen) after Forced had passed |
| CONTROL (after) | none | nothing — 22/22, offline 63/63 |

**Concurrency.** Another session (fixing four NOTES bugs) edited `progress.html`, README, NOTES,
AGENTS and `tests/browser.test.js` in the same working tree throughout. The regions were agreed
by message, both sessions gated every browser run on no other suite running, and the full run
waited for that session's narrowed CONTROL. After the restart, the 22 cases were re-run on the
combined tree: `1..22`, all passed, tree unchanged during the run.

**Full run.** `node tests/run.js` 2026-10-15 16:30:56–17:06:48: **all 25 suites passed**.
`calendar-core` 118, `schema` 68 and `notes-core` 33 identical under all five timezones;
`milestone-core` 63; browser plan `1..404` (373, plus these 11, plus the other session's 20), 0
failed. `git log -1` `6f54caa` at both ends, the `md5sum` of every page, script, stylesheet and
test file identical before and after, and no suspend in the window. Load ~5.5–6.4, which is why it
took 36 minutes.

**Not covered.** Real touch hardware (the four buttons and panels were only measured at an iPad
and a phone viewport in headless Chrome) and print. The day column's MG lines were deliberately
left unchanged (the user's choice).

### Four found bugs: MM auto-complete, link loops, leaving SIR, a linked owner listed twice (2026-10-14 / 15)

The user asked what was left and chose to fix the bugs NOTES listed as "found along the way, and
left out". Three decisions were theirs, settled from a menu:
- a goal with mind-map targets is done only when its tasks are done too;
- loops are prevented at both link pickers as well as tolerated;
- a subgoal linked under two goals is listed under each — it is the same subgoal, so its
  milestones belong in both — and counted once.

README "Spaced Interval Review", "Goals, tasks, and milestones", "Milestone accountability" and
"Parent cycles" describe the results.

**What changed.** All inline, in `progress.html` and `sir-ks02.html`. No slot field, no
migration, no shared script, no `?v` bump.

- `mmTargetEntries` is the one reading of a goal's targets. It walks `toLearn`, never the string
  keys of `mmTargets`, and `computeMMAutoComplete` and the GoalNode ring both read it. The ring
  now passes `sirDoneMap`, and done requires `tasksDone`.
- `linkWouldLoop` is the one loop test. Both pickers filter through it (a `parentId` prop), and
  `addLinkedTask` / `addLinkedSubGoal` refuse through it.
- Per-path guards on `getLeaves`, `isComplete`, `GoalProgressViz`'s `collectLeaves`,
  `GoalProgressPanel`'s `collectUniqueLeaves`, `buildToLearnTree` and `buildMMTree`. The last two
  also draw a rootless cycle from its first member.
- GoalNode draws `LinkLoopRow` through an `ancestry` prop at its three link sites, and
  `renderMilestoneTask` does the same through a `path` parameter.
- MilestonesPanel marks a later listing `linkedFrom`, builds items, calendar and totals from first
  listings only, and selects by `goalId`.
- `sir-ks02.html`: `endingSirSessions`, so every +LIN move out of SIR that deletes sessions asks.
- `buildMMTree` was not in the plan. It turned up while writing the cycle case: the Progress →
  Mind Maps tab had the same unguarded walk of mind-map parents.

**Hooks**: `data-mm-auto`, `data-goal-done`, `data-link-loop`, `data-link-task-open`,
`data-link-goal-open`, `data-link-pick`, `data-ms-totals`, `data-ms-linked-from`,
`data-ms-row-linked-from`.

**Browser.** 20 new cases, section 19: AUTO 4, LOOP 10, SIR EXIT 3, LINKED OWNER 3. They were run
narrowed through a task-owned preload against real copies of the tree under the scratchpad, with
`tests/` copied rather than symlinked and the served root printed.

The first CONTROL failed one case, a test defect. `LOOP MIND MAPS` waited on
`data-mm-badge-stage`, which the Mind Maps tab draws only for a mind map that has a phase, and the
fixture gave its mind maps none. The no-error assertion passed and the element was simply absent.
The fixture now sets `ksStage: '1'`.

Each doctored tree is that fixed tree with one rule reversed in one file:

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL (×3: before, after the resume, last) | none | nothing — 26/26 (6 smoke + 20) |
| a-keys | both auto-complete readers back to the original `Object.entries(mmTargets)` code | all four AUTO: `sg-met` `{done:'0', ring:'0/1'}`; the open-task case on its second claim; the SIR case; header `'50%'` |
| a-tasks | done ignores open tasks | AUTO open tasks alone (`sg-open` done `'1'`) |
| a-ringsir | ring without `sirDoneMap` | AUTO SIR alone (ring `'0/1'` beside done `'1'`) |
| b-site-sub | GoalNode's subgoal link site unguarded | LOOP GOALS subgoal alone — tab hung |
| b-site-task | GoalNode's nested-task link site unguarded | the two LOOP GOALS task cases — tab hung |
| b-hero | `collectUniqueLeaves` unguarded | all three LOOP GOALS cases — RangeError |
| b-getleaves | `getLeaves` unguarded | LOOP SCHEDULE alone — RangeError |
| b-renderms | `renderMilestoneTask` unguarded | LOOP MILESTONES alone — RangeError |
| b-tolearn | `buildToLearnTree`'s per-path filter dropped | both LOOP TO LEARN — RangeError (the rootless one too: its fallback root recurses through the same walk) |
| b-rootless | the rootless fallback dropped | LOOP TO LEARN rootless alone — rows `[]`, not `['30','31']` |
| b-mmtree | `buildMMTree`'s per-path filter dropped | LOOP MIND MAPS alone — RangeError |
| b-pick-task | task picker's filter dropped | LOOP PICKER task alone (`pk-a` offered) |
| b-pick-goal | goal picker's filter dropped | LOOP PICKER subgoal alone (`g-pks` offered) |
| c-prompt | prompt condition back to the original `hiddenSirSessions` | both SIR EXIT prompt cases (`0 !== 1` prompts) |
| c-noop | asks even with no sessions | SIR EXIT no-sessions alone (`1 !== 0`) |
| d-totals | totals over every listing | LINKED OWNER counted-once alone (`'3 milestones · 3 leaf subgoals'`) |
| d-items | items from every listing | LINKED OWNER calendar alone (2 chips) |
| d-select | selection by key only | LINKED OWNER one-click alone |

Every failure was read and fired on its own claim.

**Two failure modes, measured.** The plain recursive walkers throw `RangeError: Maximum call stack
size exceeded`, which blanks the page. GoalNode's recursion does not throw: React builds a
component tree in a loop, so the nesting never overflows, and the tab **hangs**. Those cases died
because `Runtime.evaluate` timed out after 20s inside `open()`'s Firebase-skip wait. That finding
corrected `LinkLoopRow`'s comment and one README sentence, which had both said "blank".

`b-renderms`' stack tops out in `milestone-core.js`'s guarded `countLeaves`. That is only where the
stack ran out: `renderMilestoneTask`'s own recursion calls `countLeaves` at every level.

**Doors shared, said rather than hidden.**
- The Goals tab mounts the tree and the goal panel together, so `b-hero` fails all three Goals-tab
  loop cases. Its door is still told apart by its RangeError against the GoalNode trees' hang.
- The unlink case needs the loop row, so it fails with the task site.
- `a-keys` fails all four AUTO cases because the one lookup feeds all four.

**A run voided by a lid close.** The first `c-prompt` run started at 17:46:31. The lid closed at
17:48:33 and the machine slept until 19:16:32 (`journalctl`). The run took 5,445s and failed both
LOOP PICKER cases on `CDP connection closed`, so it is void. It was re-run at 19:30:19 with no
suspend, behind and before a passing CONTROL, and gave the row above. Every run before it finished
before the lid closed; every run after it ran behind the post-resume CONTROL.

**Full suite.** The other session ran it on the combined tree, 2026-10-15 16:30:56–17:06:48 (the
entry above): all 25 suites passed, browser plan `1..404`, 0 failed — 373, that work's 11 and
these 20. The only change since is `LinkLoopRow`'s comment, and a `diff` against the snapshot that
run saw shows comment lines only. Every other page, script and test is byte-identical; the other
session also re-ran smoke `progress.html` and two Schedule cases on the edited file, `1..3`, all
passed.

**Not covered**, by code reading only:
- `GoalProgressViz` — only `GoalTree` renders it, and `GoalTree` is mounted nowhere.
- GoalNode's first link site (a link directly in a goal's TO ACTION) and `isComplete` following a
  link to a link — both reachable only through hand-edited data.
- The two writers' refusals — the pickers no longer offer a looping target, so the UI cannot reach
  them.
- `buildMMTree`'s rootless fallback, which has no case of its own.
- The Schedule's `⚑` opening the first listing of a linked owner.
- As everywhere: real touch hardware, the live Firebase project, multi-device sync, and print.

### Timetable classes become editable blocks: ★ Forced → Timetable, notes of their own, removal per day (2026-10-15 / 16)

The user asked for three things at once:

1. Every detail of a timetable on ★ Forced, as a list sorted by date, latest first, from which
   any block can be added.
2. Every class — pasted or added by hand — changeable in every way, Documentations following, and
   deletable in both places, Documentations being the permanent delete.
3. `＋ day note here` was a misunderstanding: each class should carry the notes a task block
   carries, and one click should arm it like a task block rather than open a card.

Decided with the user before building:
- ✕ in the Schedule removes **that day only**; Documentations' ✕ is the permanent delete.
- Notes belong to the **block**, not to the day (one day holds many lectures).
- The Timetable tab copies **KS02's +LIN LOG**, plus one button that opens or closes everything.
- Asked whether editing one week of a weekly class should change every week or only that day, the
  user answered "why would that even matter": their timetables are dated lectures, where one block
  is one record. A weekly class is therefore one class — an edit changes every week and its notes
  show on every week — recorded in NOTES as decided, with the detach shape if a week ever needs its
  own.

This reverses AGENTS' "reference data, never work" rule on purpose. README "A pasted timetable"
and "★ Forced" describe the result; docs/CONCEPTS.md records that ★ Forced holds the timetable.

**Where it lives.**
- `TrackCalendar.refSkips` / `refSkipped` (`calendar-core.js`, now `?v=11` on Home and
  Documentations) is the removal test, kept APART from `refOccupies`: a removed day is still
  occupied, just not drawn, which is what lets the tab offer `＋ add back`. `refOn` drops a removed
  day.
- `progress.html` holds the twin and the pure writers beside `refBlocksFor`: `refMoved`,
  `refResized`, `refWithEdit`, `refWithDate`, `refWithSkip(s)` / `refWithoutSkip`, `refWithNote` /
  `refWithNoteEdit` / `refWithoutNote`, `refNewBlock` and `refDraftError`, plus `refGhostFor`, the
  one ghost for the mouse and touch paths. `refSchedules` joins the `_writeP` autosave; the refresh
  already adopted it.
- The class block takes the day-note block's machinery — mouse drag, touch arm / swipe /
  long-press, right-click resize, double-click overlap cycling, ✎ / 📌 / ⓘ / ✕ — and joins the
  overlap order LAST. The read-only popover, `data-ref-make-note` and the note composer's
  `duration` path are gone.
- `touchKey`: the touch block key was spelled twice (touchmove, touchend); now once, with the
  class's `entryId@day` case added once.
- ★ Forced gains a fourth tab and `renderTimetableTab`. `All` stays notes and deadlines.
- `documentations.html`: rows say which days a class was removed from; an *added in the Schedule*
  section lists classes with no `docPageId`; all three of its delete prompts now say "for good".

**Hooks**: `data-block-kind="ref"` (with `data-block-id` / `data-block-day`), `data-ref-notes-btn`,
`data-ref-notes`, `data-ref-note`, `data-ref-note-chip`, `data-ref-note-title|detail|save|del`,
`data-ref-info`, `data-ref-remove`, `data-ref-ghost`, `data-ref-toolbar`, `data-ref-add`,
`data-ref-add-open|title|detail|date|start|end|save|error`, `data-ref-toggle-all`, `data-ref-list`,
`data-ref-group`, `data-ref-group-toggle`, `data-ref-card`, `data-ref-card-toggle|detail|note`,
`data-ref-edit`, `data-ref-editor`,
`data-ref-edit-title|detail|date|dow|start|end|from|until|save|cancel|error`, `data-ref-skip`,
`data-ref-unskip`, `data-ref-goto`, `data-sched-skips`, `data-sched-hand`, `data-sched-remove`.
`data-ref-day` / `data-ref-id` are kept. `data-ref-popup`, `data-ref-detail` and
`data-ref-make-note` went with the popover.

**Offline.** `calendar-core` 118 → 121, swept under the five timezones: a removal drops only that
day; a removed one-off is not drawn while its sibling is; both readers are total. Fail-first: a
copy with `refOn`'s skip test removed failed exactly the two `refOn` cases, and the totality case
passed on both sides, as a guard should.

**Browser.**
- Removed, as their premise is gone: `a class is UNTICKABLE and UNDRAGGABLE, and a drag writes
  nothing`, `the popover is read-only, and makes a real note at the class hour`, `PROGRESS shows
  the detail in the read-only popover`.
- Updated: `GUARD: a class never squeezes or removes a real block` now also asserts the real block
  is in front (z-order); the export → import round trip carries `skips` and `notes` as whole
  entries; the quest guard's foreign-key list lost `refSchedules`, which Progress now owns; the
  KS02 ownership seed's comment.
- New, 16: mouse drag of a one-off (spread kept), weekly drag + resize, `WEEK view` weekday change
  and range refusal, `TOUCH` arm / swipe / long-press, `✕` removes one day (Cancel first), `PROGRESS`
  / `HOME` / `DOCUMENTATIONS does not draw a day a class was removed from`, `✎` notes of its own,
  `★ Timetable` list + open/close all, rename reaching an open Documentations tab, add back,
  `＋ Add a block` through to Documentations' permanent delete (Cancel first), two tabs with no
  resurrection, the detail on the ⓘ card, `PHONE: the Timetable tab fits a 390px screen`.

**Found by the new cases while building.** The fourth tab pushed ★ Forced's filter input 65px past
the panel's clipped edge at 390px, on every tab. HEAD's three-tab row fit, so it was introduced
here; the row now wraps with `min-w-[8rem]` on the input. The existing `all four add panels fit`
case measures only the panel's outer box, so it could not see it; the new phone case measures the
inside.

**Baselines.** One frozen snapshot of `progress.html`, `documentations.html`, `calendar-core.js`
and `tests/`. Each tree symlinks the repository, with real copies of those four. The builder
refused any swap that matched other than once, and any doctored file identical to the snapshot.
Every run went through a task-owned `--require` preload declaring the 18 new or changed cases,
which ran 18 subtests every time. Runs were sequential, with a passing CONTROL before and after.

| Tree | Rule reversed | Failed (of 18) |
| --- | --- | --- |
| CONTROL (before) | none | nothing |
| D01 core | `refOn` ignores `skips` | HOME and DOCUMENTATIONS "does not draw" only (`['rs-w','rs-o']` against `['rs-o']`); PROGRESS passed |
| D02 page | `refBlocksFor` ignores `skips` | PROGRESS "does not draw" (its claim), plus `✕` on "the removed class leaving its column" and add-back on "removed from this day" — the same drawing door, said rather than hidden. HOME and DOCUMENTATIONS passed: **disjoint from D01** |
| D03 page | no drag commit | the five cases that drag: one-off, weekly, week view, the touch swipe, the two-tab edit (each "… reaching track_db") |
| D04 page | ✕ writes before it asks | `✕` alone, on "Cancel left track_db byte-identical" |
| D05 page | `refWithEdit` rebuilds from a field list | the rename case alone, on "and the class still belongs to its page" |
| D06 page | the refresh does not adopt `refSchedules` | add-block on "gone from the open Progress grid", then three more — see below |
| D07 page | the last note leaves `notes: []` | `✎` alone, on "the last note deleted the key" |
| D08 page | days sorted earliest first | the list case alone, on its group order |
| D09 page | close all shuts cards, not groups | the list case alone, on "every group folded" |
| D10 page | classes FIRST in the overlap order | GUARD alone, on z-order (`{"real":10,"cls":15}`) |
| D11b page | the filter row no longer wraps | PHONE alone (`"overflow":65`) |
| D12 page | the touch key loses its day | TOUCH alone, on "the tap arming the class" |
| D13 page | no weekly landing rule | week view alone, on "outside its range the column is refused" |
| D15 docs | no *added in the Schedule* section | add-block alone, on "Documentations listing it" |
| CONTROL (after) | none | nothing |

**D06, and a harness lesson.** D06 first failed four cases: add-block on its own claim, then the
two-tab case, the ⓘ card and the round trip. The two-tab case died at its START — "the class block
rs-w" never appeared on a freshly seeded page — so none of the last three was evidence.
add-block had failed before closing its tabs, and its leaked Progress tab, which under D06 could not
refresh its timetable, wrote its stale array into each later case's fresh seed the moment
`loadedSlotId` flipped from null back to the slot. The three two-tab cases now close both tabs in
`finally`, and the corrected trees were re-run with one variable changed:

| Tree (corrected tests) | Rule reversed | Failed (of 18) |
| --- | --- | --- |
| CONTROL | none | the week-view case — see below |
| D06b page | the refresh does not adopt `refSchedules` | exactly add-block and the two-tab case, the latter on its own claim: "the deleted class was not written back", `['rs-w','rs-o']` against `['rs-w']` |

**A flaky control.** That CONTROL failed the week-view case on "the sideways drag reaching
track_db". The case was byte-identical to the version that passed in every other tree. It then
passed 8/8 in an isolated probe and 5/5 in the suite's order, so it was intermittent: about one in
thirty. The cause was not proven. One mechanism is certain to produce that exact message: the press
sat 20px inside Monday's column and the drop exactly one column-width further, so the drop landed
only ~20px past the column boundary, and a drop back in the class's own column is a no-op commit
that writes the identical value. The case now presses at the block's centre, so the drop lands
mid-column with ~80px either side. It also lets the mount-time scroll settle, and asserts the press
point hits the class — so a missed press fails on its own message rather than reading as no write.
Re-run with the shipped tests: the case passed 3/3 alone; a fresh CONTROL passed all 18; and
D13b (no weekly landing rule) failed it alone, on "outside its range the column is refused"
(`2 !== 1`).

**Full runs.** `node tests/run.js` 2026-10-16 11:02:59–11:42:14 on the final tree: **all 25 suites
passed**. `calendar-core` 121, `schema` 68 and `notes-core` 33 identical under all five timezones;
the other offline suites unchanged; browser plan `1..1` with **417** subtests (404 − 3 + 16), 0
failed. `git log -1` `a7e6bde` at both ends, the `md5sum` of every page, script, stylesheet and test
file identical before and after, no suspend in the window, load ~3.3–4, 39 minutes. An earlier full
run (09:15–09:55, 416 subtests, all passed) predates the week-view case, the `finally` closes and the
prompt wording, so it is not the evidence for the shipped tree.

**Not covered.**
- Real touch hardware (synthesised TouchEvents only), the live Firebase project, multi-device
  sync, and print.
- A class running past midnight cannot be authored in the editor — the paste format refuses one
  too; a stored one is drawn clipped.
- The `ⓘ` / ✕ buttons' hover-only visibility on touch is the existing block model, not new.
- Weekly per-week exceptions were deliberately not built (NOTES).

### ★ Forced adds a block, like the other three add buttons (2026-10-21)

The user found ★ Forced's row controls meaningless — `＋` (a task composer that defaulted to the
item's own day, not the day the panel was opened on), `remove from schedule` and `＋ add block back`
— and asked only that day notes and deadlines "be able to become a normal task block". Two
questions settled the shape before building:

- **Only when added.** No note or deadline gets a block by itself any more; each pick adds a new
  block on the opened day, as ● Learn and ■ Core Routine add theirs, so a deadline can be given
  several prep sessions.
- **A deadline picked on a day it does not occupy makes that day a caution day**, in the same
  write. The rule "a deadline's block sits on a caution day or its due day" stays.

Chosen without asking, and named in the hand-off so they can be vetoed: a solid border on these
blocks; no `✎` notes panel on them; the Timetable tab's controls unchanged.

**Where it lives.**
- A block is a `parts` record — the shape the old `＋` composer already stored, drawn on all three
  grids, draggable, resizable and tickable — so no field, key or migration was added. An item with
  no parts has no block: the parent-block branch is gone from `itemBlocksOn` (`progress.html`) and
  from `buildDaySchedule` (`calendar-core.js`, now `?v=12` on Home and Documentations).
- `blockDays` is new, in `calendar-core.js` with the twin in `progress.html`: the one definition of
  which days an item's blocks sit on. It replaced the same rule spelled at four sites — both
  `dlStrandedBlockDays` copies and both caution pickers' "holds prep" sets — each of which read "no
  parts → the item's own day".
- `withForcedBlock` is the one writer (pure, in `progress.html`): `{id, createdAt, done: false}`
  plus a `date` only when it differs from `blockDay(item)`, the caution-day union through
  `dlWithCautionDays`, and `blockOff: false` over a legacy `true`. It is also the one guard
  (`forcedPickRefusal`); the row's `pick()` deliberately does not re-check.
- The ★ Forced row is one button plus `ⓘ`. `unscheduleBlock`, `restoreBlock`,
  `resetDlBlockAnchor`, `addPart` and the `dlnDissect` / `dlnPartDraft` state are gone, and so are
  the parent-block branches of the renderer, the drag and resize commits and both drag starts.
- The block's `✕` prompt moved into `removePart`, its only handler.
- **A bug fixed on the way, because the new flow walked straight into it** (NOTES listed it on
  2026-10-16): the Schedule's mount-only pointer effect read the `deadlines` prop for its snap, so a
  caution day a pick added was unknown to the drag, and the block just put there snapped onto the
  due day. The allowed days now ride in the ghost (`dlDragDays`), stashed at both drag starts.

**Hooks**: `data-dln-add`, `data-dln-info`, `data-dln-on`, `data-dln-hidden`,
`data-dln-caution-hint`, `data-dln-refused` on the row; `data-block-done`, `data-block-open`,
`data-block-remove` on the block. Gone: `data-dln-dissect`, `data-dln-part-input|date|time|add|warn`,
`data-dln-unschedule`, `data-dln-schedule`, `data-dln-reset`.

**Offline.** `calendar-core` stays at 121 cases, swept under the five timezones: 17 cases that
assumed the automatic block now seed a part; three cases the file held twice keep one copy; new:
no parts → no block, an untitled block labelled by its item, `blockDays`, a block's tick is never
the deadline's; the GUARD gained a legacy-span variant. Fail-first: the new file against the
pre-change module failed 8 — the two named claims on their own messages (`nothing reaches the hour
grid by itself`, `a legacy blockDate alone is not a block`), the label (`'Part'` for `'Lab coat'`),
the kind wording, and two that are only the missing export (weak, said so).

**Browser.**
- Removed, as their premise is gone, and replaced by the cases below: `remove from schedule writes
  blockOff and keeps everything else`, `dissecting replaces the parent block with its parts, and
  emptying restores it`, `a task is added on a chosen day, capped to a deadline's caution period`.
- Inverted rather than deleted: `PROGRESS: an item with no block keys is on the grid automatically`
  is now `… an item with no parts has no block, and nothing is written for it`, with an added item
  beside it as the control.
- Re-seeded with a part, claims unchanged: the due-time / note-time geometry, the midnight clip, the
  overlap layout, the stray-`blockDuration` 08:00 case, the column case, HOME's moved block, the
  strand refusals on Progress and in Documentations (four cases seeded a bare `blockDate` as
  prep), and the cases that borrowed an automatic note block — the two touch-arming cases and the
  class GUARD (`n-arm`, `n-1` now `…:b`).
- Rewritten for the new rule: the Documentations case that composed a timed note expected it on
  that page's hour grid (`a day note with a time moves to the hour grid…`); it is now listed with its
  time and on no grid until added. Home and Documentations each gained "none for an item never
  added" beside their existing block.
- Rewritten in place for the pick: the legacy-`blockOff` case (still hidden, and a pick shows it),
  the untimed note (now picked, still no `time` key), and the foreign-key guard (a pick, not
  `remove from schedule`).
- New, 10: a pick's exact stored shape and a second pick; a pick on a non-caution day (with every
  write recorded, none holding one half without the other); a deadline with no real due day; the
  block `✕` (Cancel first, then one prompt, then the last block deleting the key); a block's own
  tick; a deadline with no blocks refusing no un-pick, on Progress and in Documentations
  separately; and three drags — a mouse drag within the new caution day, and a mouse drag and a
  touch swipe onto it from the due day. 417 − 3 + 10 = **424** browser subtests.
- The shared `mouseDrag` helper now waits two frames — or 250ms, since a background tab runs no
  frames — before releasing. In the void run below, one new vertical drag landed on its third move
  (16:45 for 17:00) while its date, the claim it is named for, held; neither the edge auto-scroll
  (the press sat 176px and 227px from the 80px zones, `scrollTop` unchanged) nor the smooth viewport
  scroll (the document does not scroll) was the cause, and 6× CPU throttling did not reproduce it.
  The wait is a precaution, not a proven fix, and that case now asserts "later than 16:00" rather
  than the incidental minute. A frames-only first version hung the two-tab timetable case, which
  drags in a background tab — caught by running every `mouseDrag` case.

**Baselines.** Each tree is a real copy of the scratch working tree, `tests/` included, with ONE
rule reversed by a builder that refuses any swap matching other than once and checks with `diff -rq`
that exactly one file differs. Every run went through a task-owned `--require` preload declaring
the 32 block cases, and printed `32 case(s) matched` every time. Runs were sequential, the journal
was checked over each run's window, and two of them were void (below).

| Tree | Rule reversed | Failed (of 32) |
| --- | --- | --- |
| CONTROL | none | nothing |
| D1 core | an item with no parts gets its automatic block back | the HOME and DOCUMENTATIONS "none for an item never added" cases, each on its own claim (`got [… "Unadded note 11:00 · 1h" …]`), and the Documentations timed-note case ("not on the hour grid"). Every PROGRESS case passed |
| D2 page | the same, in `progress.html`'s copy | PROGRESS "no parts has no block" alone, on "only the item that was added is on the grid": **disjoint from D1** |
| D3 page | the drag snap reads the mount-time `deadlines` again | the three drag cases, each on its date ("snapped … to 2026-10-23", the due day) |
| D4 page | the MOUSE ghost carries no allowed days | the mouse carrying case alone — the vertical one passes BY DESIGN, an empty set pinning the ghost to its own column |
| D5 page | the TOUCH ghost carries no allowed days | the touch case alone: **disjoint from D4** |
| D6 page | a pick no longer makes its day a caution day | the caution case on its claim, plus the three drag cases on their SETUP precondition ("the pick made today a caution day") — not evidence about dragging; D3 ⊂ D6 by construction, said rather than claimed away |
| D7 page | the block `✕` no longer asks | the `✕` case alone, on "the control asked before writing" |
| D8 page | the writer no longer refuses a deadline whose due day is not a real day | first run **void** (suspend). It also showed the case could not fail: the row was `disabled`, and React drops a click on a button whose `disabled` prop is set, so the click "past the row" never reached the writer. The row is now `aria-disabled`; re-run on the final code: the malformed-due-day case alone, on "a click on it writes nothing — the writer refused" |
| D9 page | `progress.html`'s `dlStrandedBlockDays` reads a partless item's own day again | first run **void** (network); re-run on the final code: the PROGRESS "no blocks never refuses an un-pick" case alone |
| D10 core | the same, in `calendar-core.js` | the DOCUMENTATIONS "no blocks never refuses an un-pick" case alone: **disjoint from D9** |
| CONTROL | none | one case, on a Firebase script `net::ERR_SOCKET_NOT_CONNECTED` in `realErrors` — the hotspot dropping; the case's own assertions had passed |

The final-code set was CONTROL, D8, D9, CONTROL: both controls passed all 32. D1–D7 and D10 ran on
the tree before the row's `disabled` → `aria-disabled` change, which touches none of their cases.

**Two void runs, and why.** The machine slept twice: a lid close 13:21–14:13 (during the first full
run), and an automatic suspend at 14:57 — on battery, GNOME suspends after 15 idle minutes, with no
`Lid closed` line in the journal to give it away. The charger went in at about 15:10, after which
nothing slept. Separately, the laptop is on a phone hotspot that dropped at 15:03, taking the CDN
scripts every page mounts from with it; that is the D9 void and the last control's one failure.

**Full runs.**
- 12:48–14:20, on the scratch tree before the last fixes: **void**. The lid closed 13:21–14:13
  mid-run; cases 386–395 died on `CDP connection closed` and the panel timeouts after it. Before
  the suspend it found the real stragglers: the Documentations timed-note case (now rewritten),
  one new vertical drag landing at 16:45 (the `mouseDrag` wait and the relaxed minute, above), and
  the known ~1-in-30 week-view class drag, which then passed in every narrowed run.
- 15:27, on the repository with the final tree: **void**. All 24 offline suite runs passed, then
  the lid closed 15:37:00–16:36:44 and cases 125–126 died on `CDP connection closed`. Stopped by
  explicit PID.
- **16:41:06–17:16:14, on the repository** — HEAD `c6e986c` plus this change, uncommitted — run by
  the peer session `track-website-a1` at the user's request, and checked here from its log:
  **all 25 suites passed**, exit 0. `calendar-core` 121, `schema` 68 and `notes-core` 33 identical
  under all five timezones; `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21,
  `doc-table-core` 103, `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `viewport`
  10, `cdp-cleanup` 13; browser plan `1..1` with **424** subtests ok and 0 not ok. The md5 of every
  page, script, stylesheet and test file was identical before and after, HEAD `c6e986c` at both
  ends, the journal clean over 16:40–17:18, the laptop on mains, 35 minutes. Every code and test
  file was confirmed byte-identical to the tree the baselines were built from. The week-view flake
  did not fire.

**Not covered.**
- Real touch hardware (synthesised TouchEvents only), the live Firebase project, multi-device
  sync, and print.
- What existing data looks like after the change was checked against synthetic fixtures only:
  every note and deadline without parts leaves all three grids, and no real export was opened.

### Per-page tab icons, and iPhone/iPad home-screen icons (2026-10-21)

The user asked for a separate icon per page, then for Progress to be "a dart on the circle board
representing reaching a goal", in red. Two commits, both pushed and live on GitHub Pages:
- `7ace023`: each page's inline `data:image/svg+xml` tab icon (line 7) is its own. Home keeps the
  rings; Progress is a dart in a dartboard's bullseye on `#b91c1c`, the Grit tag red (white on it is
  6.5:1; the brick `--color-danger` read too close to True Storage's brown).
- `c6e986c`: line 8 of each page links `assets/icons/<page>-180.png?v=1` as `apple-touch-icon`,
  because iOS ignores SVG for Add to Home Screen. Each PNG is rendered FROM that page's line-7 icon —
  the rounded rect swapped for a full 180×180 square, glyph in `translate(18 18) scale(4.5)` — and
  screenshotted through `tests/lib/cdp.js`. The square is full-bleed because iOS masks the corners
  and turns transparency black.

**Targeted check** (a task-owned script, not committed): served the repository, opened all five
pages through `cdp.js`, and asserted for each one: exactly one `link[rel="icon"]`; its URI decodes,
and the pixel at (2,16) is the page's own background; no request matching `favicon.ico`; no page
errors other than Firebase/googleapis/gstatic ones; exactly one `apple-touch-icon`, served as
`200 image/png 180x180`, with the pixel at (4,90) on the page's background and alpha 255 in the
corner. It passed 5/5 after the final `7ace023` icons, and again after `c6e986c`. A fetch of the live
GitHub Pages copy then showed 5/5 for both: tab colours by 09:34 and touch PNGs by 09:46.

**Fail-first: not shown.** The check asserts a different colour per page, which the old shared
icon could not satisfy. But it was never run against the pre-change tree, so that is reasoning,
not evidence. No case was added to `tests/browser.test.js`. The only committed coverage is the
existing "no page errors" assertions, which catch a page that stops declaring an icon (the
`/favicon.ico` 404). Nothing in the suite pins a page's icon or its touch PNG.

**Full run.** `node tests/run.js` 16:41:06–17:16:14, on the REPOSITORY: HEAD `c6e986c` plus the
★ Forced change above, uncommitted. This is the run that entry still owed. Exit 0, "all 25 suites
passed". `calendar-core` 121, `schema` 68 and `notes-core` 33 under all five timezones;
`true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
`schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `viewport` 10, `cdp-cleanup` 13;
browser plan `1..1` with **424** subtests ok and 0 not ok. The `md5sum` of every page, script,
stylesheet and test file was identical before and after (`de1ef2a1…`), HEAD was the same at both
ends, the laptop was on mains power, and journalctl over 16:40–17:17 shows no lid, suspend or resume
events. Four earlier full runs are not evidence: two of this session's, stopped by hand because an
icon edit superseded the tree under them, and the ★ Forced session's two, each spanning a suspend.

**Not covered.**
- A real Add to Home Screen on the user's iPhone and iPad was not observed. Neither was iOS's
  "Open as Web App" storage split, which the user was warned about.
- The GNOME dock launchers (five `.desktop` files and their icons under `~/.local/share/`) are
  outside the repository. They pass `desktop-file-validate`, but their look in the dock and their
  window grouping were not observed on screen.
- Android home-screen icons: no manifest was added.

### `✂` splits a note's or deadline's block into named sub-tasks, as a task block splits (2026-10-21 / 22)

**Superseded the same evening, and removed (2026-10-24).** The user rejected this build: the split
belongs in ★ Forced, and the original must not be hidden. Kept here as the record of what was built
and proven; see "Sub-tasks in ★ Forced" below for what replaced it.

After the ★ Forced change above, the user asked where the old `＋` composer's "dissect" had gone.
Offered a rename on the block, they answered: "make the original one the parent and make the ones
that I name all as child (the same as the feature that split task block)". Built to that; nothing
else was asked.

**Where it lives.**
- No new field, key or migration. A sub-task is one more `parts` record, carrying `parentId` (the id
  of the block it was split from) and a `title`; `schema.js` already accepts it (a part only has to
  be an object). It copies the block's own `date`, `time` and `blockDuration`, so it starts where the
  block was — `addDissectChild`'s rule for a task.
- `calendar-core.js` (`?v=13` on Home and Documentations) gained `partIsTop`, `partChildren`,
  `drawnParts` and `partDone`, with the private `partParent`; `progress.html` has the documented
  twins. `drawnParts` is the one definition of which parts are drawn: a split block is hidden only on
  a day one of its sub-tasks sits on — the goal rule `buildDaySchedule` already applies to a task
  with sub-tasks — and `blockDays` reads it. `partDone`: a split block is done when every sub-task is.
- One level, enforced in `partParent` ALONE. The first draft also checked it in `drawnParts` and
  `partChildren`; that is two doors, so the doctored one-level baseline (OB below) could not have
  failed, and the extra checks were removed before any evidence was taken.
- `progress.html`: `withPartChild` (pure, id minted outside), `addPartChild`, a `✂` on each block
  (`data-block-dissect`) and a Dissect box modelled on the task one (`data-part-dissect`,
  `-input`, `-add`, `-child`, `-remove`, `-close`). A split block draws no checkbox; the block gained
  `data-block-split` (its sub-task count) and `data-block-state` (`done` / `open`). `removePart`'s
  one prompt now says whether it removes a sub-task, a split block (its sub-tasks stay) or a plain
  block. The ★ Forced row's hidden-block count reads `drawnParts`.
- **Found by writing the second case, and fixed before evidence:** with the block hidden behind its
  sub-tasks, its `✂` — the only way into its box — was hidden too, so nothing more could be added.
  A sub-task's `✂` now opens its block's box (`dissectOf` in `itemBlocksOn`), and a name added
  there is a sibling, never a grandchild.

**Offline.** `calendar-core` 121 → **126**, swept under the five timezones on the repository with
identical results (126/126 each). New: a split block giving way to its sub-tasks, and back on its
day once none share it; `partDone`; one level; a removed block's sub-task being a block of its own,
plus every hand-edited shape (cycle, self-parent, duplicate id, orphan) staying drawn; and a GUARD
that a split never leaves a day unheld. Against the PRE-split module the file failed 5: the export
list, and the three SPLIT cases each on its own message ("the sub-tasks are drawn, and the block they
came from is not", "every one done", "a sub-task is never split again"), plus the orphan case
("…so it can be split in turn"). The GUARD passed there, by design — its first draft did not (an
exact `deepEqual` on `blockDays` caught a duplicate day, not the claim) and now compares a set. Four
doctored copies of the module, one rule each:

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| OA | a `parentId` naming no other part no longer reads as top-level | the orphan case alone, on "it is top-level now, so it can be split in turn" |
| OB | a parent need not be top-level (any depth) | the one-level case on its claim, and the orphan case on "a cycle hides nothing" — the one-level rule is what keeps a cycle drawn |
| OC | a split block is done by its own tick | the done case alone, on "every one done" |
| OD | a split block is hidden on EVERY day | the split case on "the block is back on its own day", and the GUARD on "the block on its day, the sub-task on its own" — the stranding the GUARD exists for; the done case died on a missing block, collateral |

**Browser.** 424 → **428** subtests: PROGRESS `✂ splits a block into named sub-tasks — drawn instead
of it, each starting where it was` (the second name added from the first sub-task's `✂`, landing as
its sibling) and `a split block comes back on its own day once no sub-task shares it — untickable,
done only when they are` (box `×` with Cancel first, byte-identical; then the block's `✕`, keeping
its sub-task, which then opens its own box); and HOME and DOCUMENTATIONS `a split block's day draws
its sub-tasks, not the block`, each asserted separately beside an unsplit control. Against the
pre-split tree (the repository copy with only the new test file): HOME, DOCUMENTATIONS and the
PROGRESS comes-back case failed on their claims ("the split block gives way…" with the parent in
the list; "while a sub-task shares its day, the block is not drawn"); the PROGRESS `✂` case died on
its missing `✂` hook — weak, and said so.

**Baselines.** Each tree is a real copy of the scratch tree (`tests/` included) with ONE rule
reversed by a builder that refuses a swap matching other than once; `diff -rq` showed exactly one
file different in each, and the CONTROL's `progress.html`, `calendar-core.js` and `browser.test.js`
have the md5s of the files then landed in the repository. Runs were sequential through the
`--require` preload (9 cases: the four above plus the pick, `✕`, tick and Home/Documentations block
cases), each printing `9 case(s) matched`, the journal checked over each window.

| Tree | Rule reversed | Failed (of 9) |
| --- | --- | --- |
| CONTROL | none | nothing (08:53) |
| B1 core | `drawnParts` hides nothing | HOME and DOCUMENTATIONS, each on "the split block gives way to its sub-tasks" with the parent in the list; every PROGRESS case passed |
| B2 page | the same, in `progress.html`'s copy | both PROGRESS split cases on their claims: **disjoint from B1** |
| B3 page | a sub-task copies no position | the `✂` case alone, on "the sub-task starts where the block was, at its length" |
| B4 page | `removePart` no longer asks | the existing `✕` case and the comes-back case, both on "the control asked before writing" — the box's `×` reaches the same prompt |
| B5 page | a split block keeps its checkbox | the comes-back case alone, on "with no checkbox of its own" |
| B6 page | `partDone` reads the block's own tick | the comes-back case alone, on "and done, because its one remaining sub-task is" — the same case as B5, a different assertion |
| B7 page | an orphan's `parentId` keeps it from being top-level | the comes-back case alone, on "its block gone, the sub-task is a block of its own — a tick and a ✂" |
| B8 page | a sub-task's `✂` opens its own box | both PROGRESS split cases, on `the Dissect box of d-s:p, opened from d-s:…` — the claim is that box's reachability, so the timeout is the claim |
| B9 page | removing a block takes its sub-tasks too | first run **void** (below); re-run: the comes-back case alone, on "the sub-task is kept exactly as it was" |
| CONTROL | none | nothing (13:59–14:00, after the resume), and again at 14:02 beside the B9 re-run |

A first set (`sbl2`, 08:43–08:52, both controls green) is what tightened three cases before the set
above: B3 fired on a later symptom, B5 and B6 on one shared `deepEqual`, and B9 only as a timeout on
a wait for the right answer. The position claim now comes first, the tick and done claims are
separate assertions, and the removal waits for the write to land and then asserts.

**Void run.** The laptop was on battery and suspended at 09:00:45 — idle, no lid line — until the lid
opened at 13:58:58, inside B9. Its first two cases died on `CDP connection closed` and a mounting
timeout after the resume; that run is not evidence. B1–B8 had finished by 09:00:32 with no suspend
in their windows.

**Full run.** `node tests/run.js` 21:05:32–21:42:14 (2,202s, load ~1.3 at the start), on the
REPOSITORY with the final tree — HEAD `c6e986c` plus this change and the ★ Forced one, uncommitted —
once the charger was in (the 14:00 attempt was put off at 22% battery). Exit 0, "all 25 suites
passed": `calendar-core` **126**, `schema` 68 and `notes-core` 33 identical under all five timezones;
`true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
`schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `viewport` 10, `cdp-cleanup` 13;
browser plan `1..428`, **428** subtests ok and 0 not ok, the four new cases among them (#179, #180,
#187, #188). The `md5sum` of all 38 pages, scripts, stylesheets and test files was identical before
and after, HEAD was the same at both ends, the laptop was on mains, and journalctl over the window
shows no lid, suspend or network-drop events.

**Not covered.**
- Real touch hardware: the `✂` shows on hover, or once a block is long-press-selected, like `✕`.
- `withPartChild`'s own refusal of a sub-task as a parent: no control can hand it one.
- Multi-device sync and the live Firebase project.

### Sub-tasks in ★ Forced: the original stays, each sub-task on one day (2026-10-22 / 24)

The user rejected the `✂`-on-the-block build above ("completely wrong"): the first version — the
committed `＋` composer in ★ Forced — "got the concept right but not the UI". Asked three questions
and one follow-up, they chose:
- sub-tasks listed under their original's row, a `✂` there opening a name box;
- a sub-task made **off the schedule**, put on a day by clicking it in that day's ★ Forced, and moved by
  clicking it from another — "the newly created block will have a date on it only depending on WHICH
  DATE I put that block into";
- each sub-task **unique** — "it can't be on more than 1 day";
- the original **not gone**; its blocks have no tick once it has sub-tasks and are done when they all are.
Chosen without asking, and named in the hand-off: a sub-task block's `✕` unschedules it (as a task
block's `×` does) while its row `×` deletes it; a placed sub-task starts at its own time, else the
original's; ticks on the grid only; one level.

**Where it lives.** The `✂` build's code was removed whole: the code files went back to the verified
★ Forced versions (the scratch copies matched the repository byte for byte before the swap, so only
`✂` work was discarded), and this was built on top.
- No new field or migration. A sub-task is a `parts` record WITH a `title`; `unscheduled: true`
  while off the schedule, deleted when placed, `date` then always written. Stored data reads as it
  did: ★ picks are untitled, the old composer's titled parts are scheduled sub-tasks, and the
  rejected build's `parentId` is ignored, so the originals it hid come back.
- `calendar-core.js` (`?v=14` on Home and Documentations): `partIsSub`, `partScheduled`,
  `drawnParts`, `itemSubtasks`, `partDone`, twinned in `progress.html`; `blockDays` and
  `buildDaySchedule` read `drawnParts`, blocks carry `done: partDone(…)`.
- `progress.html`: `withSubtask`, `withSubtaskOn` (refusal and caution day through the pick's own
  `forcedPickRefusal` / `forcedPickAddsCaution`; the one guard behind an `aria-disabled` row),
  `withSubtaskOff`; handlers `addSubtask`, `placeSubtask`, `unschedulePart` (asks); `removePart`'s
  prompt names a sub-task. The ★ row gained `✂` (`data-dln-split`), the name box
  (`data-dln-sub-input` / `-add`) and one line per sub-task (`data-dln-sub`, `-when`, `-remove`);
  the grid block gained `data-block-sub` and `data-block-state`, lost its tick on an original with
  sub-tasks, and its `✕` unschedules a sub-task.

**Offline.** `calendar-core` 121 → **126**: SUB cases for drawing (a scheduled sub-task beside its
original, none for one off the schedule), stored data reading as it did, the done rule, held days
and stranding, and totality. Against the PRE-✂ module and the ✂ module the file failed 6 each: the
export list; "a sub-task off the schedule draws nothing"; "every sub-task done: the original is
done"; "only the scheduled sub-task's day"; and the stored-data case — on the ✂ module on "a
parentId hides nothing", on the pre-✂ module only on the missing export (weak); plus totality on the
missing exports (weak). Five doctored copies of the module:

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | none | nothing (126/126) |
| O1 | `drawnParts` draws sub-tasks off the schedule | the drawing case on "a sub-task off the schedule draws nothing", and the held-day case |
| O2 | the original hidden on a day a sub-task shares (the rejected rule) | the drawing case on "the original's block is NOT gone…", the stored-data case on "a parentId hides nothing"; the done case collateral (no block to read) |
| O3 | `partDone` reads the original's own tick | the done case alone |
| O4 | every part is a sub-task | four cases, among them "an untitled part is a block of the original" |
| O5 | `blockDays` reads every part | the held-day case alone |

**Browser.** 424 → **432**: PROGRESS `✂ in ★ Forced adds a named sub-task OFF the schedule…`, `a
sub-task's row puts it on THAT day — its date always written — and from another day MOVES it: one
block, never two`, `a sub-task put on a day its deadline does not occupy makes that day a caution day,
in the same write`, `a sub-task of a deadline with no real due day is listed but refused, writing
nothing`, `once it has sub-tasks the original's block has no tick, and is done only when every
sub-task is`, `a sub-task block's ✕ takes it off the schedule and keeps it; its ★ row × deletes it —
both ask`; HOME and DOCUMENTATIONS `a sub-task on the schedule is drawn beside its original, and one
off it is not`. Each closes its page in `finally`: a failing Progress case otherwise leaves a live
tab whose autosave rewrote the next case's seed — seen once, on the ✂ build, as a missing block.
Against the ✂ build and the pre-✂ build: HOME and DOCUMENTATIONS on "a sub-task off the schedule is
not drawn", the done case on "the original's block has no tick of its own", the removal case on the
pre-✂ build on "and says it is kept"; the other Progress cases on the missing `✂` hooks (weak).

**Baselines.** Each tree is a real copy of the scratch tree (`tests/` included) with ONE
rule reversed by a builder that refuses a swap matching other than once; `diff -rq` showed exactly
one file different in each, and the CONTROL's `progress.html` and `browser.test.js` had the md5s of
the scratch tree. Sequential runs, 06:45–07:07, through the task-owned preload (11 cases: the eight
above plus the pick, `✕` and tick cases), each printing `11 case(s) matched`; journalctl showed no
suspend in any window, and the charger went in during the set.

| Tree | Rule reversed | Failed (of 11) |
| --- | --- | --- |
| CONTROL | none | nothing |
| B1 core | `drawnParts` draws sub-tasks off the schedule | HOME and DOCUMENTATIONS, each on "a sub-task off the schedule is not drawn" |
| B2 page | the same, in `progress.html`'s copy | the `✂` case on "no block for a sub-task off the schedule", and the removal case waiting for its block to leave: **disjoint from B1** |
| B3 page | the original hidden on a day a sub-task shares (the rejected rule) | the placing case on "and the original's block is NOT gone — it is beside it"; the done case collateral (two blocks of three) |
| B4 core | the same, in `calendar-core.js` | first run: HOME and DOCUMENTATIONS as TIMEOUTS — both waited for two blocks, and one was drawn. The waits now look for the sub-task every reading draws, and the re-run failed each on "the original is not gone": **disjoint from B3** |
| B5 page | `partDone` reads the original's own tick | the done case alone, on "done only when every sub-task is" |
| B6 page | the original keeps its checkbox | the done case alone, on "the original's block has no tick of its own" |
| B7 page | no caution day added with the sub-task | the caution case alone, on "today joined the chosen days, the old one kept" |
| B8 page | `unscheduled` kept when placed | the placing case alone, on "unscheduled is deleted, nothing else added" |
| B9 page | `date` written only when it differs from the item's day | the placing case alone, on "its date is written even on the item's own day" |
| B10 page | a placed sub-task placed again from another day is COPIED, not moved | the placing case alone, on "one sub-task, one record — moved, never copied" — the user's "can't be on more than 1 day" |
| B11 page | `withSubtaskOn` no longer refuses | the malformed case alone, on "a click on it writes nothing — the writer refused" |
| B12 page | a sub-task block's `✕` deletes it | the removal case alone, on "the sub-task is KEPT" |
| B13 page | `unschedulePart` no longer asks | the removal case alone, on "the control asked before writing" |
| B14 page | `removePart` no longer asks | the existing `✕` case and the removal case at its row `×`, both on "the control asked before writing" |
| CONTROL | none | nothing (07:07), and again at 07:12 with the final test file (8/8) |


**Full run.** `node tests/run.js` 07:13:30–07:51:44 (2,294s, load ~2 at the start), run from the
SCRATCH tree (`TRACK_TEST_ROOT` set to it) rather than the repository: the code there is the
repository's HEAD `c6e986c` plus the ★ Forced change and this one — exactly the eleven files then
landed — WITHOUT another session's Journey work, which was in progress in the repository at the same
time (journey-*.js, notes-core.js, run.js and more). Exit 0, "all 25 suites passed": `calendar-core`
**126**, `schema` 68 and `notes-core` 33 identical under all five timezones; `true-storage-core` 24,
`source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103, `schedule-paste-core` 35,
`quest-core` 54, `milestone-core` 63, `viewport` 10, `cdp-cleanup` 13; browser plan `1..432`,
**432** subtests ok and 0 not ok, the eight new cases among them. The md5 of every page, script,
stylesheet and test file in that tree was identical before and after, the laptop was on mains, and
journalctl shows no suspend in the window. **Still owed:** the joint `node tests/run.js` on the
repository once Journey has landed. The Journey session (`track-website-81`) agreed to run it, and
to set AGENTS.md's "What a passing run looks like" from it, since that is the run with both changes
in; that paragraph still quotes the superseded `✂` run until then.

**Not covered.**
- Real touch hardware; the `✂` and the sub-task rows are plain buttons, synthesised clicks only.
- A sub-task cannot be ticked off the schedule (NOTES), so an original whose sub-task was never
  placed never reads done — by the rule, but unseen by the user so far.
- Multi-device sync and the live Firebase project.

### Journey: the read-only book of Eternal days (2026-10-22 / 24)

The user asked for **Journey**: a mode of the Journal, opened full screen from a button, that
mirrors every **Eternal** day as an old fantasy-journal book. Each day starts a fresh page headed
`Tuesday dd/mm/yyyy` and runs on as long as it needs. The book opens on a title page reading *To
myself, For myself, The Finest of FIn*, and it moves only by page flipping, "like the ones in
reading apps". The phone design was left to me.

**What the user chose.** Asked four questions in plan mode, they chose:
- the fonts **embedded in the repository** — an exception to `styles.css`'s no-font-fetch rule;
- **quill handwriting**: Fondamento, IM Fell English SC and Cinzel Decorative;
- **Thai too**: Charm's Thai subset, under the body's family name;
- the title **exactly as typed**, capital I included — they turned down my "Fin" correction.

**What I chose.** Chosen without asking, and named in the hand-off:
- Eternal days only, oldest first;
- one page or two decided by fit, not by "phone";
- a phone page full screen, hinged on the left;
- a hand-built fold curl, with no library;
- paper drawn procedurally;
- no remembered page and no contents page.

**Where it lives.** Nothing is stored: no field, no key, no migration.
- `notes-core.js` (`?v=4`): `eternalDays` and `journeyDayLabel`.
- `journey-core.js` (new, `?v=1`, `window.TrackJourney`), pure and holding no `Date`: the title,
  `breakPoints` / `clusterEnds` / `cutText`, `buildPages` / `sidesFor` / the anchors,
  `chooseLayout` / `typeFor`, and `clampCorner` / `fold` / `flipPath` / `settlePath` /
  `dragPoint` / `releaseCompletes` / `tapIntent` / `gradientFrame` / `marks`.
- `journey-book.js` (new, `?v=1`): the overlay, the measuring cut, the turn, input and the
  refresh.
- `journey-fonts.js` (generated) and its generator, `tools/build-journey-fonts.js`.
- `notes-widget.js` (`?v=7`): the `Journey` button.
- `styles.css` (`?v=19`): the `#nw-journey` block, the scroll lock, a print-hide line and the
  font-rule comment.
- The five pages: the two new tags and three bumps.
- `tests/run.js`: the new suite, in the unswept list.

**The fonts are not embedded yet.** The one-time download was refused by this session's
permission layer: the session cannot prompt, so it did not ask the user again or route around
the refusal. The committed `journey-fonts.js` is therefore the empty placeholder, and everything
below ran on the serif fallback. The generator's stylesheet parser was checked offline against a
synthetic Google-shaped sheet; the generator itself has never run.

**Offline.** `notes-core` 33 → **37**, identical under all five zones:
- `eternalDays` binding only written real days that show Eternal, oldest first, and total;
- `journeyDayLabel` in the user's format, and total.

`journey-core` is a new suite of **34** cases, run once. The last asserts the module holds no
`Date`, document or storage, comments stripped. A shape case passes on the placeholder, and on a
generated file checks for woff2 bytes, the three private family names, Thai coverage and the
licence. One harness trap: that case first failed on `deepStrictEqual([], [])`, because the list
came from a `vm` context with its own `Array` prototype; it now compares `.length`.

**Browser.** Ten JOURNEY cases:
1. the title page, full screen, with the title verbatim and nothing written — `track_db`
   byte-identical AND the key set unchanged;
2. Eternal days only, oldest first, each starting a fresh page under its heading;
3. a long day rejoining to its words, no page overflowing, the next day fresh;
4. read only and flip only — no field, nothing that scrolls; a key turn seen mid-turn, one wheel
   gesture making one turn, a mouse drag turning, a short slow drag falling back;
5. PHONE: one full-screen page, a real CDP swipe and tap, `✕` at 44px;
6. Escape and `✕` returning focus with the Journal still open;
7. a day made Eternal in another tab bound into the open book;
8. the empty book's how-to page;
9. a desktop-to-phone switch keeping the passage, no page overflowing;
10. PHONE Thai: pages rejoining exactly, each starting on a word boundary from Chrome's own
    segmenter, never on a mark.

Most cases emulate reduced motion; case 4 runs the full animation.

**Two failures on the way, and what they were.**
- **Case 7, first run.** It timed out mid-turn. Opening the second tab hid the first, and a
  hidden tab runs no animation frames. Test fix: `Page.bringToFront` plus a `visibilityState`
  check.
- **Case 9, against the code as it then stood.** The day and the passage were kept, but the new
  page overflowed by **364px**: a real bug. The cut had put 1,380 characters on a page that holds
  about 925. A `cutText` wrapper logged the moment of the cut: the root's `--jr-pw` was already
  372px, the measuring host's `--jr-pw` too, yet its computed width was 520px. The book's rect
  was 1040px under an inline `width: 372px`, and the fixed root had already resized to 390.
  Controls, one variable each:
  - removing `contain: strict` from the host: still 364;
  - an inline pixel size on it: still 364;
  - one `requestAnimationFrame` before the re-cut: still 364;
  - a plain desktop resize, 1280×900 to 600×900: clean;
  - a phone rotation, 844×390 to 390×844 (mobile both): clean.

  So layout lagged style for that subtree through the emulated device switch. Fix: the re-cut
  takes its anchor once, checks the measuring page's laid-out size (`laidOut`) and retries a
  frame at a time, up to 45 frames. Turning is held meanwhile, a storage refresh defers to the
  pending re-cut, and `data-jr-ready` waits for the first cut. Two new baselines below pin it.

**Baselines.** Each tree is a real copy of the five pages, `scripts/`, `styles/`, `assets/` and
`tests/`, with ONE rule reversed in ONE file. The builder refuses an edit that does not match
exactly once, and refuses a tree that differs from the repository in any file but that one.
Runs went one at a time through a task-owned `--require` preload (ONLY_PATTERN `^JOURNEY`; plan
`1..10` read off each run), behind an undoctored CONTROL. The whole set ran twice: once during
development, and once against the final code, with the code's md5 identical before and after.
Results are from the final pass, at UTC+7, the machine's zone.

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | none | nothing (offline and 10/10) |
| ETERNAL_ADMITS_CLEARED | `eternalDays` admits cleared | offline `eternalDays`; browser 1 (the count), 2, 3 (the next day), 7, 8 |
| NEWEST_FIRST | no `.reverse()` | offline `eternalDays`; browser 2, 3, 5 (the swipe lands on the newest day), 7 |
| DAYS_FLOW_TOGETHER | all days cut as one flow under the first heading | browser 2, 3 ("the long day runs over 0 pages"), 7, 9 |
| LABEL_FROM_UTC_PARSE | the weekday from `new Date(day)` | offline only, under Pacific/Midway and Los Angeles, not UTC; every browser case passes at UTC+7 — the sweep is what catches it |
| THAI_BY_CODE_UNIT | no Thai word breaks, clusters by code unit | offline 5 Thai/cluster cases; browser 10 ("page 1 starts between two words, at 898: ดตอนเช") |
| REMEMBERS_PAGE | a `track_journey_page` key per turn | browser 1 alone, on "it left no key of its own" |
| WRITES_DB_ON_OPEN | a `saveDB` with an extra key on open | browser 1 on "byte-identical", and 4 on "nothing was written" |
| NO_STORAGE_LISTENER | the `storage` listener not added | browser 7 alone |
| PHONE_OPENS_FLAT | `chooseLayout` always spread | offline `chooseLayout` on 390x844; browser 5, and 9 waiting for a single page |
| RELEASE_ALWAYS_TURNS | `releaseCompletes` always true | offline release case; browser 4 on "it fell back" |
| WHEEL_UNLOCKED | no lock after a wheel turn | browser 4 alone, on "one gesture, one page" |
| TITLE_TIDIED | "FIn" corrected to "Fin" | offline title case; browser 1 on "the user's title, verbatim" |
| FOCUS_NOT_RETURNED | no focus back on close | browser 6 alone |
| CUTS_ON_STALE_LAYOUT | the `laidOut` wait skipped | browser 9 alone, overflow 364 — the original bug |
| ANCHOR_LOST_ON_RECUT | view 0 after a re-cut | browser 9 alone, on "a day page lies open after the re-cut" |

Case 1 is reversed by four trees and fails at four different assertions. Each assertion is
therefore proven separately: the count, the title, the byte-identical database, and the key set.

**Visual pass.** CDP screenshots at 1440×900 and 390×844, at rest, mid-turn and mid-drag, with a
task-owned script. They found and fixed three things:
- **Rectangular seams across every page.** The SVG noise tiles' filter region defaults to 120%
  of the tile, so `stitchTiles` wrapped at the wrong period. Each filter region is now the tile.
- **An endpaper that read as a lava lamp.** Four candidates were compared side by side and the
  combed marble kept. Two of them first rendered washed out in the filters' default linearRGB,
  and were redone in sRGB before judging.
- **A steep upward drag folding the whole sheet over.** Vertical drag now counts 0.6.

The book's look is the user's to judge, on the embedded fonts once generated.

**Speed.** A synthetic 300-day book (120–500 words a day) opened, cut and rendered in 0.8–1.0s on
a 1440×900 desktop (594 spreads) and 0.6–0.7s on a phone (725 pages), at load 3.7–4.6, fallback
fonts.

**One tooling trap.** The editing tools turned the `\u` escapes in a written file into the
characters themselves; a U+2028 inside a regex literal then failed `node --check`. The character
classes are now numeric code points; the durable rule is in AGENTS' Testing Lessons.

**Full run.** `node tests/run.js` on the REPOSITORY, 08:27:01–09:05:00 (≈2,279s, load 3.2 at the
start). This is the joint run with both changes in — the one the Sub-tasks entry above records as
**still owed**. That session (`track-website-44`) held its edits for the window. Exit 0, "all 26
suites passed":
- swept, identical under all five timezones: `calendar-core` 126, `schema` 68, `notes-core` **37**;
- once: `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
  `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `viewport` 10, `journey-core`
  **34**, `cdp-cleanup` 13;
- browser: plan `1..442`, **442** ok and 0 not ok — that session's 432 and these 10.

Every page, script, stylesheet, test and `tests/lib` file had the same md5 before and after, and
HEAD was `c6e986c` at both ends. The laptop was on mains, and journalctl shows no suspend in the
window: the first, a lid close, came at 10:22, and the other session checked the journal
independently. AGENTS.md's "What a passing run looks like" now quotes this run.

**Not covered.**
- The embedded fonts. Nothing here ran on them: not a generated file's metrics, not Thai in Charm,
  not Cinzel Decorative's drop initial.
- Real touch hardware and real iOS/Android browsers: Pointer Events, safe areas, and the curl's
  speed on a phone GPU.
- Print. The book is hidden there by rule.

### Journey: the lettering embedded, and the writing inked into the paper (2026-10-24, second pass)

The user looked at the book and found the lettering "too solid or perfect for the old book
style": they wanted the font to be ink that fits the paper.

**What they had seen.** The fallback serif, not the chosen hand. On this laptop that is P052,
URW's Palatino. `scripts/journey-fonts.js` was still the placeholder, because the download had
been refused in the first pass. Asked at the point of action, they said yes, and
`node tools/build-journey-fonts.js` ran for the first time, writing five faces:

| Face | Bytes |
| --- | --- |
| Fondamento, latin | 23,536 |
| Fondamento, latin-ext | 10,848 |
| Charm, thai | 16,840 |
| IM Fell English SC | 56,956 |
| Cinzel Decorative | 14,416 |

That is 120 KB of fonts and 180 KB on disk, with all four licences in the header. The file
holds one `*/`, its own. `node --check` is clean, and the fonts-shape case in `journey-core`
passed on a generated file for the first time. `FONTS_V` went 1 → 2, because a browser that
had opened the book cached the placeholder under `?v=1`.

**The ink, chosen on screenshots.** A task-owned lab in the scratchpad opened the book on
synthetic days and injected each candidate's CSS and SVG. It screenshotted the whole view and
a close crop at 1440×900 (DPR 1 and 2) and at 390×844 (DPR 3). Six rounds:
- **Displacement alone:** jagged at DPR 1, like a low-resolution scan.
- **A blurred-alpha noise cut alone:** organic edges; the best single step.
- **The cut, plus thin strokes lightened, grain and sway:** convincing, but it thinned strokes
  and broke hairlines at DPR 1. The cut sat at 0.47 and eroded.
- **The cut lowered to 0.36:** weight kept. A halo pass added nothing visible, for one more
  blur. Grain pooled at a low frequency read better than a fine one.
- **Quill dips:** carried in colour, not alpha, which the cut would throw away.
- **The title page's frame and flourishes** broke into dashes under the cut, because their
  faint strokes sit below it. That is why there is a second filter, `#jr-ink-line` (sway and
  pooling, no cut), and why the frame moved to `::before`.
- **Fewer noise octaves** (fibre 2 → 1, pool 3 → 2) looked the same at every size, and were
  kept.

**Speed, measured on the GPU.** The test Chrome runs `--disable-gpu`. There, the ink halved a
drag's frame rate (median frame 17 → 33 ms at desktop DPR 1), and compositing the shades
changed nothing.

A second headless Chrome used this laptop's AMD Radeon instead: RADV RENOIR, via
`--use-angle=vulkan --enable-features=Vulkan`. `SystemInfo.getInfo` on the browser target
reported rasterization `enabled_force`. It told a different story. Before any ink, the book
dragged at a median 50 ms a frame (20 fps) on the desktop. Every frame of a turn repainted
the slot page under a shade that was not its own layer. `will-change: transform` on
`.jr-shade` brought the drag to 17 ms (60 fps), with the ink or without it. The first frame
of a turn took 50–100 ms at desktop sizes and 33 ms in the phone emulation. Each figure comes
from a drag of 60 moves at 16 ms, timed with `requestAnimationFrame` in the page.

**Where it lives.** Nothing is stored.
- `journey-core.js` (`?v=2`): `inkRuns` and `inkSlice`. A run begins only at a break point and
  is seeded by the day. A dip lasts 28–72 visible characters and is full strength for its first
  30%. It then fades by at most 0.8, in steps of 0.05.
- `journey-book.js` (`?v=2`):
  - the two filters, in the overlay (`.jr-inkwell`);
  - each day's runs, computed once per read;
  - `inkInto`, which draws a page as text nodes plus `.jr-dip` spans carrying `--jr-wet`;
  - `FONTS_V` 2.
- `styles.css` (`?v=20`):
  - `--jr-ink` #2f1d10 → #26170b, and a new `--jr-ink-dry`;
  - `isolation` on the page, and the two filter rules, each with multiply;
  - `.jr-dip`'s `color-mix`;
  - the title frame on `::before`, and `will-change` on the shades;
  - the body's text-shadow removed, since the filter is its bleed now.
- The five pages: three bumps each.

**Offline.** `journey-core` 34 → **39**. The five new cases:
- every character in exactly one stretch, each beginning at a break point, in whole steps;
- every day starting fresh, fading, and dipped again;
- the same day always in the same ink, and another day in another rhythm;
- no Thai word or grapheme split, with or without the segmenter;
- a page carrying exactly its own part of its day's ink.

**Browser.** JOURNEY went from 10 to **11** cases:
- **Case 9** now also asserts that the same words keep the same ink after the desktop-to-phone
  re-cut.
- **Case 10** asserts that the Thai ink changes only between Chrome's own word boundaries.
- **Case 11 is new.** It checks:
  - both filters are SVG filters inside the book;
  - the hand's filter, with multiply, sits on the title, date, body and folio;
  - the line's filter sits on the rule, the flourish and the frame's `::before`;
  - each shade of a sheet held mid-drag has `will-change: transform`;
  - every stretch of the long day is drawn in `TrackJourney.inkRuns(day)`'s ink, and is a span
    exactly when that ink is below full;
  - each change of ink falls on whitespace, and the day begins fresh;
  - every thinning span is lighter than the full ink.

Narrowed run: plan `1..11`, all ok, 29 s.

**Baselines.** Each is a real copy of the five pages, `scripts/`, `styles/`, `assets/` and
`tests/`, with ONE rule reversed in ONE file. Each tree is proven to differ from the repository
in that file alone, and the runs went one at a time behind an undoctored CONTROL. The code's
md5 was the same before and after.

| Tree | Rule reversed | Failed |
| --- | --- | --- |
| CONTROL | none | nothing (offline, and 11/11) |
| INK_BY_PAGE | the runs keyed by `day#part` over the page's own text | case 9, "the same words in the same ink after the re-cut, at 1820"; case 11, "drawn in that run's ink, at 92" |
| DIPS_SPLIT_WORDS | stretches cut every 7 code units | offline, the ink-contract and Thai cases; case 10, "a change of ink falls between two words, at 28: ดตอนเช"; case 11, "between words, at 28" |
| NO_INKWELL | the filters never added to the overlay | case 11 alone, "both inks are SVG filters inside the book" |
| SHADES_FLAT | no `will-change` on `.jr-shade` | case 11 alone, "each shade is a layer of its own" |
| LINES_CUT | the ruled lines given `#jr-ink` | case 11 alone, "its frame is ruled in the line's ink" |
| DIP_NOT_LIGHTER | no `.jr-dip` colour | case 11 alone, "lighter than the full ink: 0.0993 > 0.0993" |

Case 11 is reversed by five trees and fails at five different assertions, so each assertion is
proven on its own. The two core rules fail different case sets.

**Full run.** `node tests/run.js` on the REPOSITORY, 13:24:37–14:03:30 (≈2,333 s), load 1.65
at the start and about 3 during the run, on mains. Exit 0, "all 26 suites passed":
- swept, identical under all five timezones: `calendar-core` 126, `schema` 68, `notes-core` 37;
- once: `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
  `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `viewport` 10, `journey-core`
  **39**, `cdp-cleanup` 13;
- browser: plan `1..443`, **443** ok and 0 not ok. That is the joint run's 442 plus case 11, and
  every Journey case now runs on the embedded fonts.

Every page, script, stylesheet, test and `tests/lib` file had the same md5 before and after.
HEAD was `c6e986c` at both ends, and the journal shows no suspend in the window. The four other
sessions on this machine were idle throughout.

**Not covered.**
- **Safari on a real iPhone.** It may draw the filters' noise on the CPU, which would delay
  the first frame of each turn. Unmeasured, and noted in NOTES.
- **Firefox's rendering of the filters.**
- **The look itself.** That is the user's judgement, on their own screens.

### A tap on a control inside a Schedule block is the control's, not the block's (2026-10-25)

**The report.** On a touchscreen, a tap on a day-view block arms it, which is intended. A tap on
that block's ✎ *add note* or one of its 📌 notes then re-armed or un-armed the block as well.

**The cause.** Every control inside a block stops its own `mousedown` and `click`, but none stopped
`touchstart`. The touch therefore bubbled to the block's `onTouchStart`, which filled `touchRef` and
started the 600 ms long-press timer. The document `touchend` then saw an unmoved touch on the block
and toggled its armed state. The control's click still fired after that, so the user got both. The
same gap had two more effects: a hold on a control opened the resize handles, and a swipe from a
control dragged an armed block. It covered every control (✎, 📌/📎 chips, the tick, ✂, ⓘ, ×) on all
five block kinds.

**The change** (`progress.html`):
- `touchOnBlockControl(e)` sits beside `startResize`. It is true when the touch began on a
  `button, input, select, textarea, a, [data-block-control]` strictly inside the block.
- It is the first statement of each of the five block `onTouchStart` handlers: goal task, SA entry,
  MM entry, class, note/deadline part.
- `data-block-control` is on the four 📌/📎 chip containers. Those chips are clickable `div`s.
- Resize handles are untouched, because `startResize` already stops propagation.
- Test hooks were landed first, with no behaviour change. They are `data-task-*`, `data-sa-*` and
  `data-mm-*` (block, ✎ button, notes panel), `data-task-note-chip`, `data-task-note-view` and
  `data-ref-note-view`. They are deliberately **not** `data-block-kind`/`data-block-id`: three
  existing helpers select `[data-block-kind]` generically.

**Browser cases** (5 new, one per block kind, beside the class touch case). Each case does the
following:
1. Arms the block with `TAP_REAL`.
2. Taps the control with `TAP_REAL`.
3. Waits for the control's own effect to land (a notes panel, a note view, or the tick written to
   `track_db`).
4. Plain-asserts the block is still armed.

The task case also taps a 📌, checks that ✎ on an *unarmed* block does not arm it, and checks that
`track_db` is byte-identical. The class case also taps a 📌.

**Fail-first**, narrowed to the five through a task-owned `--require` Proxy preload. Each run read
plan `1..5`. Every tree was a symlinked repository with `tests/` copied for real and one
`progress.html` variant, refused if byte-identical to the repository. The runs went one at a time,
38–39 s each:

| Tree | Variant | Failed |
| --- | --- | --- |
| CONTROL | the repository | nothing (5/5) |
| PRE-FIX | hooks only, no guard anywhere | all 5, each at "a tap on ✎ / the tick left the block armed — false !== true" |
| no-goal | guard removed from the task block only | task case alone |
| no-entry | … SA entry only | SA case alone |
| no-mmEntry | … MM entry only | MM case alone |
| no-ref | … class only | class case alone |
| no-kind | … note/deadline part only | note case alone |
| no-ctlattr | guards kept, `data-block-control` removed from the 4 chip containers | task and class cases, both at "a tap on a 📌 left the block armed" |

The single-site failure sets are disjoint singletons. The 📌 claim, which the ✎ assertion shadows
in the PRE-FIX tree, is proven by its own tree. The task case's "✎ does not arm an unarmed block"
step has no doctored tree of its own; it rides the same guard.

**Full run.** `node tests/run.js` on the REPOSITORY, 09:35:52–10:12:46 (≈2,214 s), on mains, load
~1 at the start and ~1.8 at the end. Exit 0, "all 26 suites passed":
- swept, identical under all five timezones: `calendar-core` 126, `schema` 68, `notes-core` 37;
- once: `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
  `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `viewport` 10, `journey-core`
  39, `cdp-cleanup` 13;
- browser: plan `1..448`, **448** ok and 0 not ok. That is 443 plus the five new cases.

Every page, script, stylesheet, test and `tests/lib` file had the same md5 before and after. HEAD
was `2ca116d` at both ends, and the journal shows no suspend in the window.

**Not covered.**
- **Real touch hardware.** The cases dispatch synthesised TouchEvents plus the click a real tap
  ends in, so iPadOS gesture arbitration is unverified. A device pass by the user is owed.
- **The swipe and hold variants.** That a swipe or a hold starting on a control no longer drags or
  resizes follows from the same early return, and has no case of its own.

### Knowledge Record: the mind map's UNCLEAR switch reads IN PRO (2026-10-25)

The user's request: the word on the mind-map switch changes from UNCLEAR to **IN PRO** (in
progress). Display only. `sir-ks02.html` spells it at three sites — the switch beside the comment
box in an anchor's INFO tab and in a mind map's KS03 tab, and the red badge on a SRCH row — and all
three changed; the switch's tooltip now reads `IN PROGRESS: ON` / `OFF`. The stored flag keeps its
name, `mm.unclear`: renaming it would be a data contract change with no `schemaVersion` behind it,
and every mind map switched on before would silently read as off. No other page reads the flag
(`rg -i unclear` across the persistence boundaries), and no test selected on the old word.

**Check.** A task-owned scratch script (outside the repository) drove `sir-ks02.html` in headless
Chrome through `tests/lib/cdp.js`, seeded with `F.populatedSlot()` and Mind Map A switched on: SRCH
drew exactly one badge, `IN PRO`, on Mind Map A; its KS03 tab drew the switch titled
`IN PROGRESS: ON` and labelled `IN PRO`, with no `UNCLEAR` anywhere on the page; a click wrote
`unclear: false` to `track_db` and the title became `IN PROGRESS: OFF`; `realErrors` empty. PASS.

**Not run.** The full `node tests/run.js`. The laptop was on battery (`ACAD/online` = 0), where it
suspends after 15 idle minutes, and a ~37-minute run spanning a suspend is void. The change is
three string literals in JSX that no case reads, and the page mounted and compiled clean above, so
the risk the suite would add coverage for is a syntax error the smoke already rules out — but the
suite was not run, and that is the gap.

### STRAT: a mind map's strategy, shown on every mind map under it (2026-10-25)

**The request.** A second feature beside a mind map's COMMENTS box, called **STRAT** (strategy),
with the same add interface: a box and `+`. In the user's words:

- "One MM can only have one ORIGINAL block", so the added STRAT is edited, not added again.
- "Whatever registered in a parent will be shown in all the children no matter how deep the
  lineage goes — similarly to how source dump works". A mind map can therefore show several
  STRATs, but only one is its own.
- "The STRAT block will appear on any MM task block that has at least one."

From two questions the user chose:

- An inherited STRAT is **read-only** inside a child. It is edited only in the mind map it
  belongs to.
- On the Schedule it is a **button plus a panel**, like `comment`, not text chips on the block.

**The change.**

- `scripts/strat-core.js` (`window.TrackStrat`), new:
  - `stratText` reads a mind map's own STRAT, and reads anything as text or as nothing.
  - `stratsFor` walks breadth-first over `parentIds`, marking each mind map when it is queued,
    with ids in a `Map`. It returns ancestors farthest first, then the mind map's own.
  - `withStrat` refuses blank text, returns its input when nothing changes, and keeps `createdAt`
    and unknown keys.
  - `withoutStrat` deletes the key.
  - Pure, and no `Date`: the page passes `now`.
- `sir-ks02.html`:
  - `StratSection` sits under COMMENTS on the KS03 tab and on an anchor's INFO tab, keyed by mind
    map.
  - `saveStrat` / `removeStrat` back it. `removeStrat`'s `window.confirm` is in the handler,
    before the `setMms` the autosave writes from.
- `progress.html`:
  - On each ◎ block, `TrackStrat.stratsFor(entry.mmId, mms)` gates a violet `STRAT` button and
    feeds a read-only panel.
  - `openMMStrats` holds the panel open. The comment, ⊕ and ✎ handlers close it, and it closes
    theirs.
  - New hooks: `data-mm-strat-btn`, `-panel` and `-item`, plus `data-mm-comment-btn` and
    `data-mm-comments-panel` on the existing comment UI, for the exclusivity case.
- Data:
  - `mm.strat = {text, createdAt, updatedAt}` is an item-level key in `mms`: no slot field, no
    migration, not validated.
  - Export, import and sync move whole slots. A task-owned scratch check ran an exported slot
    through `JSON.parse`, then `validateSlot` (`ok`, no errors), then `normalizeSlot`. `strat` came
    back byte-identical, with an unknown key inside it intact, and a mind map without one still had
    none.

**Cases.**

- `tests/strat-core.test.js`: 33, run once (no date code).
- `tests/browser.test.js`, section 20: 15 new — 9 on the Knowledge Record, 5 on the Schedule, and
  a TOUCH guard that passes on both sides by design.

**Fail-first.** Every run was narrowed through a task-owned `--require` preload that wraps the
parent `TestContext` in a Proxy. Every browser run read plan `1..15` and every offline run
`1..33`, about 80 s per tree. Each tree was set up the same way:

- a REAL copy of the repository, `tests/` included and `.git` and `World/` left out;
- exactly one rule reversed, with the runner refusing a doctored file byte-identical to the
  repository's and printing the root it served;
- run one at a time, in two sets, each behind its own undoctored CONTROL.

Every code file had the same md5 before and after each set.

| Tree | One rule reversed | Browser cases failed | Offline |
| --- | --- | --- | --- |
| CONTROL (set 1) | none | none (15/15) | 33/33 |
| OWN_ONLY | `stratsFor` never walks: own STRAT only | KS02 lineage (2), inherited-only (3), delete reaching descendants (7), cycle (8); Progress inherited-only button (10), cycle panel (11), panel order (12) | 15 fail |
| EMPTY_STRING | `withoutStrat` leaves `''` | delete (7) only, at `the key is gone — it read ""` | `withoutStrat` (31) only |
| NO_CONFIRM | `×` never asks | Cancel (6) and OK (7), both at "asked … 0 !== 1" | 33/33 |
| OWN_GATE | Schedule button gated on the mind map's OWN STRAT | inherited-only button (10) only, at "false !== true" | 33/33 |
| ADD_BOX_STAYS | the add box stays beside an original | add (1), lineage (2), anchor (9), all at `input: true` | 33/33 |
| INHERITED_EDITABLE | an inherited STRAT gets a `✎` | lineage (2) only, at `controls [1, 1]` | 33/33 |
| CONTROL (set 2) | none | none (15/15) | 33/33 |
| UNGUARDED2 | the walk without its visited set | the two cycle cases, KS02 (8) and Progress (11), as dead renders | diamond (13), two depths (14), the three cycles (16–18) |
| CONFIRM_IGNORED | `×` asks, then deletes whatever the answer | Cancel (6) only, at "Cancel left track_db byte-identical" | 33/33 |

How to read the table:

- **OWN_ONLY is one door seen on two surfaces, not seven.** The Knowledge Record and the Schedule
  read the same `stratsFor`, so there is no disjointness to claim.
- **The singletons each prove a separate rule.** EMPTY_STRING, OWN_GATE, INHERITED_EDITABLE and
  CONFIRM_IGNORED each failed a different single browser case.
- **CONFIRM_IGNORED exists because of NO_CONFIRM.** NO_CONFIRM fires case 6's dialog assertion
  first, so it proves nothing about case 6's Cancel half. CONFIRM_IGNORED is a prompt that displays
  and deletes anyway, and it fails on that half.
- **UNGUARDED2's failures were confirmed by a probe.** A task-owned probe against that tree found
  `#root` empty on BOTH pages after `RangeError: Maximum call stack size exceeded` out of
  `strat-core.js`. That is the failure the visited set prevents.
- **The first UNGUARDED tree was discarded.** It added the recursion but kept the breadth-first
  loop, so it re-walked every queued node and blew up exponentially on the 60-level chain. That is
  two changes, not one: it crashed the offline file outright and failed non-cycle cases.

**A flake.** The first CONTROL failed case 1 alone, at `waitFor … MM 35's panel (last value:
false)` after 21 s. That case is the run's first page load, from a fresh profile with every CDN
cold. Both later CONTROLs passed 15/15 with the same case first.

**Visual check** (task-owned screenshots, not in the repository):

- the Knowledge Record section in Night and Grit, with the editor open and in the inherited-only
  state with the add box;
- the Schedule panel at 1280 px in both appearances and at a 390 px phone, with 0 px of
  horizontal overflow;
- the ◎ toolbar at both widths: `STRAT` sits in front of `comment` on a block whose only STRAT is
  inherited, and is absent on a block with none in its lineage.

`realErrors` was empty throughout.

**The first full run is VOID.** It ran 17:46:37–18:53:20 and started on mains.

- `history-charge-Primary-31-SerialNumber.dat` flips from `charging` (17:58:14) to `discharging`
  (18:03:00): the charger came out.
- After the 15 idle minutes allowed on battery, `The system will suspend now!` at 18:16:59, then
  `PM: suspend exit` at 18:44:04. There was no `Lid closed` line.
- The Wi-Fi reconnected 18:44:05–18:44:09.

In that run 26 of 27 suites passed. The browser suite went `1..463` with 460 ok, every STRAT case
among them. The three failures were all Milestones cases in the resume window:

- `navigation … CDP connection closed`;
- a mount timeout;
- `SLIP GUARD: an on-time milestone typed through an earlier day …` at "it was on time when the
  edit began". That is the documented shape of a leaked live tab rewriting a later case's seed.

The Milestones/SLIP section, re-run narrowed on the unchanged tree, passed 12/12 (plan `1..12`).

**Full run.** `node tests/run.js` on the REPOSITORY, 18:57:08–19:35:35 (≈2,307 s):

- On mains at both ends, load ~1.4 at the start and ~2.1 at the end.
- No `suspend entry`, `will suspend` or `Lid closed` line in the journal over the window.

Exit 0, "all 27 suites passed":

- swept, identical under all five timezones: `calendar-core` 126, `schema` 68, `notes-core` 37;
- once: `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
  `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `viewport` 10, `journey-core`
  39, `strat-core` 33, `cdp-cleanup` 13;
- browser: plan `1..463`, **463** ok and 0 not ok. That is 448 plus the 15 new cases.

Every page, script, stylesheet and test file had the same md5 before and after, HEAD was
`c8f949a` at both ends, and no test Chrome or `/tmp/track-cdp-*` profile was left behind.

**Not covered.**

- **Real touch hardware.** The TOUCH guard uses synthesised touches.
- **A STRAT edited in two KS02 tabs on the same mind map at once.** The two autosaves race over
  the whole `mms` array, exactly as they already do for comments. Nothing new is exposed, and
  nothing is pinned.
- **The live Firebase project.**

### Documentations: Events and Projects — the goal tree as pages (2026-10-29)

**The request.** A new Documentations tab, **Projects**, with the existing pages renamed
**Events**. In the user's words:

- Projects "is synced with PROGRESS: the page is goals or sub goals and the rest is the content in
  the page which mirrors all the task and to learn in directory form".
- "I can edit anything in the page including the tasks and under each tasks (but not MM)". A task
  is its own block, and clicking it opens it "on the middle of the screen to clearly see I'm
  editing".
- "Milestones will be visualized as a highlighted area not a task block".
- "The whole sub goal directory" can be added to and edited in Projects.
- A page can be added under a sub-goal, linked from the sub-goal, "and from sub goal to goals
  too".
- "Make this usable in all situations eg when I nest or mess with the sub goal I don't need any
  bugs".

From one question the user chose **B**: the goal → page link also appears in Progress, as a `📄`
link on the goal's row. Astra (GPT-6 Astra in Codex) built step 1, the goal-core extraction, from
a hand-off prompt. Claude reviewed it and built the rest.

**The change.**

- `scripts/goal-core.js` (`window.TrackGoals`), new, by Astra:
  - 47 goal-tree functions moved out of `progress.html`. Five creating writers take `creations`
    (`[{id, now}]`) instead of calling `uid()` / `Date.now()`, so the module mints no ids and holds
    no date code.
  - Claude added `isMilestoneDay` and `periodWithDay`, the two rules both pages' milestone date
    fields now commit by. They were inline in `MilestoneDateInput` and `handleDateInput`.
- `progress.html`:
  - The 47 functions became one-line delegates (−619 lines).
  - `goalCreations` mints one `{id, now}` per node carrying the target id.
  - The `📄` link reads `TrackProject.pagesForGoal` and is drawn at both goal-title sites.
  - Loads `goal-core.js?v=1` and `project-core.js?v=1`.
- `scripts/project-core.js` (`window.TrackProject`), new:
  - Only the TOP page's `goalId` is read; absence is Events.
  - The Events tab's three sidebar moves, rewritten to keep that rule, plus `attachToGoal` and
    `detachToEvents`.
- `documentations.html`:
  - The Events / Projects tabs. The goal sidebar has mouse and touch drag (nest, reorder, promote,
    attach a page) and `＋ goal`.
  - The goal page: sub-goal cards, the task directory with link loops as `↻` rows, milestone
    areas, and read-only to-learn.
  - `TaskModal`, the task window.
  - Milestone editing: `MsDateInput` (the twin of Progress's input), rename, `clear`, `✕` and
    `＋ milestone`.
  - Attached pages, *Detached — goal deleted*, and `?goal=`.
  - Every goal edit goes through `_mutateGoals`, a fresh read-modify-write.
- `styles/styles.css` (`?v=21` on all five pages): goal rows take the full-screen sidebar's row
  sizing.
- Data:
  - `docPages[].goalId` is optional and item-level. There is no slot field, no migration and no
    validation.
  - The import/export round-trip case now seeds an attached page and asserts that its `goalId`
    comes back.

**Two product bugs found by the new cases, fixed before the fail-first runs:**

- **The task window lost a typed title on Escape or a click outside.** The title committed only
  on `blur`, and neither close path blurs. `close` now runs the pending drafts first, on every way
  out.
- **A goal row could never be armed on a touch device.** The sidebar's own click handler cleared
  the arm on the same tap because it excluded only `[data-doc-row]`. It now excludes
  `[data-goal-row]` too.

**A test-harness finding.** In a background headless tab, `el.focus()` / `el.blur()` dispatch no
`focusin` / `focusout`, so React's `onFocus` / `onBlur` never ran. A probe showed the milestone
slip baseline, captured on focus, was never captured. The case was therefore exercising the
no-baseline path, not the one it names. The helpers now dispatch the events (AGENTS, Testing
Lessons).

**Cases.**

- `tests/goal-core.test.js`, run once: 89.
  - Astra's 87 pin every function against a verbatim copy of the original from `1c111c5`. Astra
    reports all 50 copies (three dependencies included) byte-identical to that commit.
  - Six `EXISTING EDGE` cases pin pre-existing behaviour rather than fix it (NOTES, "Projects").
  - Claude added two: `isMilestoneDay` and `periodWithDay` against their inline originals.
- `tests/project-core.test.js`, run once: 25.
- `tests/browser.test.js`: a new PROJECTS section of 19 cases, and one extended round-trip case.
- `node tests/run.js --offline`: all 28 suites passed.

**Fail-first, offline.** Each doctor was a fresh scratch tree with a REAL copy of the module and
its test file, one rule reversed, behind an undoctored control:

| Tree | One rule reversed | Failed |
| --- | --- | --- |
| project-core CONTROL | none | 0 of 25 |
| child keeps its goalId | `placed` keeps a sub-page's own `goalId` | 4: nest under Events (10), arrange beside Events (13) and beside a sub-page (14), `detachToEvents` (20) |
| promote sends to Events | promote drops the page's goal | 1: promoting inside a goal (16) |
| pagesForGoal skips isTop | a sub-page's own `goalId` counts | 2: sub-page ignored (7), parent cycle (23) |
| arrange ignores target goal | arrange never takes the target's goal | 2: beside a goal's top page (12), dangling parent (15) |
| placed reorders keys | key order changes | 3: the three EVENTS parity cases (1–3) |
| goal-core CONTROL | none | 0 of 89 |
| day-no-realness | `isMilestoneDay` is format-only | 1: its parity case (88) |
| period-no-drag | `periodWithDay` never moves the end | 1: its parity case (89) |

"placed reorders keys" fails only the three parity cases. That is the proof that they compare
whole records, key order included, against the Events-only originals.

**Fail-first, browser.** These runs were narrowed through the task-owned `--require` preload, and
every run read plan `1..19`. Each tree was a REAL copy of `tests/` and the doctored page, with the
rest of the repository symlinked. The doctors ran one at a time, in two sets.

| Tree | One rule reversed | Failed, at |
| --- | --- | --- |
| CONTROL (set 1) | none | none (19/19) |
| snapshot-write | `_mutateGoals` handed the page's snapshot | 5 only, at "the task another tab added survived this page's write" |
| no-flush-on-close | `close` skips the drafts | 6 only, at "the title write on close" |
| nest-into-own-parent | `goalDropValid` allows any nest | 10 only, at the byte-identical assertion |
| lax-ms-day | `MsDateInput` commits any `NNNN-NN-NN` | 14 only, at "a partial year is never written" |
| no-focus-baseline | the end field captures no baseline | 14 only, at "ONE slip, from the late end the edit started at" |
| chip-any-goalId | Progress draws the link if any page has a `goalId` | 17 only, at "a sub-page does not count; goals without pages have no chip" |
| deep-link-ignored | `?goal=` ignored | 16, and 19, which uses `?goal=` as its setup |
| aside-disarms-goal-rows | the aside's old selector | 19 only, at "the first tap arming the row" |
| events-roots-unfiltered | Events lists every root page | 1 only, at "an attached page, its sub-page and a detached page are not Events pages" |
| goal-delete-no-confirm | deleting a goal skips its prompt | 7 only, at "three prompts answered Cancel, nothing written" |

How to read the table:

- **Two cases pass on both sides by design.** Case 11 (into the goal's own sub-goal): the writer
  refuses it as well as the page, so reversing one door proves nothing — the AGENTS "second path"
  lesson. Case 18 (two tabs) has no baseline.
- **lax-ms-day and no-focus-baseline both fail case 14, at different assertions.** That case
  carries two claims, and each doctor fires a different one.
- **Set 2 had no control of its own.** Set 1's CONTROL was 19/19 at 16:35, set 2 ran 16:38–16:47
  with no code edit between, and the full run below re-runs all 19 on the repository. The journal
  shows no suspend over the window, and the laptop was on mains.

`realErrors` was empty in every passing run.

**Full run.** `node tests/run.js` on the REPOSITORY, 16:47:47–17:31:43 (≈2,636 s), on mains
throughout (upower: charging), load ~2.4–3.2, no suspend line in the journal over the window.
Every page, script, stylesheet and test file had the same md5 before and after (`84006f45…`), and
HEAD was `1c111c5` at both ends.

- 28 of 29 suites passed:
  - swept, identical under all five timezones: `calendar-core` 126, `schema` 68, `notes-core` 37;
  - once: `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
    `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, **`goal-core` 89**,
    **`project-core` 25**, `viewport` 10, `journey-core` 39, `strat-core` 33, `cdp-cleanup` 13.
- Browser: plan `1..482`, **476 ok, 6 not ok**. 482 is 463, plus the 19 PROJECTS cases. All 19
  PROJECTS cases passed, and so did the extended import/export round trip.
- The six failures are the Home and Documentations twins of three timetable cases:
  - `draws the same class` (242, 243);
  - `does not draw a day a class was removed from` (258, 259);
  - `carries the detail in the block tooltip` (272, 273).

  Each timed out on its own `waitFor` for the class layer. Their Progress twins passed.

**The six are a date bug in the suite, not a regression.**

- Why they fail: the section seeds its classes on `MONDAY = nextDow(1)`, the next Monday from
  today. On Thursday 2026-10-29 that is **2026-11-02**. Home and a Documentations calendar block
  open on the current month, and `CLICK_CAL_DAY` matches a cell by its day number alone. So it
  clicks **October 2**, and no class is drawn there.
- Why Progress passes: its week view reaches next Monday.
- When it bites: any day whose next Monday falls in the next month — the last one to six days of
  a month. The STRAT run on Sunday 2026-10-25 (next Monday 10-26) could not see it.
- A CONTROL proves it. The pristine HEAD tree (`git archive HEAD`, a real copy, served through
  `TRACK_TEST_ROOT`) was run narrowed to the nine cases of those three families, with plan `1..9`:
  - the same six failed, at the same six messages;
  - the three Progress twins passed.

The fix belongs in the test, not the product: open the calendar on `MONDAY`'s month, or match the
cell by its full date. It was **not** made here, because it is outside this feature (NOTES,
Proposal 7).

No test Chrome process and no `/tmp/track-cdp-*` profile was left behind.

**Not covered.**

- **Real touch hardware.** The touch drags and the phone arm case use synthesised touches.
- **The live Firebase project.** Projects writes only `goals` and `docPages`, which sync as part
  of the whole database like every other key.
- **Print output** of a goal page.
- **Real multi-device behaviour.** The two-tab case is the only concurrency evidence: same browser,
  same `localStorage`.

### Projects, second request: the goal page rearranged, page links placed anywhere, no date fields (2026-10-29)

**The request.** The same day as the entry above, in the user's words: "make a button linkin from
progress to projects, in the project page make rearrange and nest feature and I don't need the
mm/dd/yyyy detail AND the most important thing is that I have to be able to move the page's
hyperlink all across the goal/subgoal's page even in between tasks".

How each part was read — the third is an interpretation the user has not confirmed (NOTES, "Projects"):

- **The button:** `↗ Projects` in the active goal's header on Progress's Goals tab, and a hover
  `↗` on every sub-goal row, both to `documentations.html?goal=<id>`.
- **Rearrange and nest:** `⠿` (onto a row: into it) and `⇅` (beside a row: before or after it)
  on every row of the goal page's directory — tasks, milestone areas, sub-goal rows, link nodes,
  page links — through the same `goal-core.js` writers Progress uses.
- **"mm/dd/yyyy detail":** the milestone area's two date fields and `clear` are gone from the goal
  page; its period is a tooltip. The task window's own date field was **kept**, because it sets
  the day the Schedule draws a task on.
- **The page hyperlink:** a new optional `docPages[].goalPlace = {parentId, afterId}`.

**The change.**

- `scripts/project-core.js`:
  - `placed()` deletes `goalPlace` whenever a move changes the page's goal or makes it a
    sub-page; `arrangePage`'s dangling-parent branch keeps it when the goal does not change.
  - New: `findGoal`, `directoryOf`, `placeOf`, `placesFor`, `interleave`, `movePageTo` (the one
    link writer) and `healPlaces`, with the helpers they share.
- `documentations.html`:
  - The goal page draws one **Directory** — sub-goal rows, task blocks, milestone areas and the
    goal's page links, interleaved — in place of the old Pages chips and sub-goal cards.
  - `DragHandles`, `PageLinkRow`, `SubGoalRow`, `TaskDirectory`, `DirNode`, `TaskBlock`.
  - `projDropValid` / `projNestValid` / `projArrangeValid`: one rule for the indicator and the
    commit, by mouse and by finger. `commitProjDrop`, `movePageLink` and the `projDrag` object.
  - `mutateGoals(fn, moved)` heals page links after every goal write, and every moving writer —
    the sidebar's nest, arrange and promote, the goal page's drops, and the task window's `↑`,
    `↓` and `move` — names what it moved.
  - `MsDateInput` removed.
- `progress.html`: the two `↗` links (`data-goal-projects-link`).
- `styles/styles.css`: `.proj-dir .proj-handles` shown outright under `(pointer: coarse)`.
  `?v=21` was already bumped by the uncommitted first request, so this round needs no bump.
- Data: `goalPlace` is item-level, with no slot field, no migration and no validation. The
  import/export round-trip case now also seeds a nested place and asserts it comes back.

**Astra's review.** Astra (GPT-6 Astra in Codex) reviewed the round read-only, with the files'
md5 checked unchanged afterwards, and reported seven defects. Claude confirmed each one against
the code before fixing it:

| # | Defect | Fix |
| --- | --- | --- |
| 1 | The task window's **Move under…** dropped the task when its destination had been deleted in another tab: `nestTaskIntoTask` drops a node whose target is gone | it asks `projNestValid` of the fresh read, and says so when it refuses |
| 2 | The heal ran over this tab's React `docPages`, which the autosave writes whole: a page another tab had just edited or added was written back over | the heal reads `docPages` fresh, writes that one key, and adopts the stored list |
| 3 | Links that came to share one spot after a heal were drawn in `docPages` order, which could reverse the order they stood in | `healPlaces` re-deals each shared spot in the order the links were drawn (`drawnOrder`) |
| 4 | A row dropped where it already stood (`reorderSibling` returns new arrays) counted as moved, so the link after it jumped past it | `healPlaces` ignores a "moved" node whose parent and previous sibling are unchanged (`positionOf`) |
| 5 | Two nodes sharing an id each drew the links placed in that id | only the directory's own node of an id draws them (`placedIn`, by identity) |
| 6 | A link's `⠿` dropped on the sidebar worked by mouse but not by finger | the touch path falls through to a goal row (attach) or a page row (nest) for that drag |
| 7 | A drop that changed nothing on screen could still reorder `docPages` and stamp `updatedAt` | `movePageTo` judges a no-op by the place and the order among the links there |

**Cases.**

- `tests/project-core.test.js`, run once: 25 → **42**. Eleven PLACE cases (the directory, a place
  resolving or read as the top, `interleave`, `movePageTo` landing exactly among other links,
  refusing a no-op, and writing nothing for a drop in place) and six HEAL cases (a moved anchor, a
  vanished one, a list that left the directory, links travelling inside a moved node, a node
  dropped where it stood, links converging in drawn order).
- `tests/browser.test.js`, PROJECTS: 19 → **29**. The milestone date-field case was replaced by
  "a milestone area has no date fields — its dates are a tooltip, edited in Progress", and ten
  are new: a page link moved anywhere (mouse, then a reload); by finger on a phone, with the
  handles shown outright and a task dropped on a link refused byte-identical; tasks moved by `⇅`
  and `⠿` with the link beside them staying put, and a nest into the row's own parent refused
  byte-identical; a link between sub-goals, and `⠿` onto a sub-goal row moving the page there;
  a link landing exactly where `⇅` drew its line when other links already sit at that spot;
  and, from the review, the task window's move refusing a destination deleted in another tab, a
  heal made from what is stored, a link drawn once under a duplicated id, and a link's `⠿` onto
  a sidebar goal row by finger; Progress's `↗ Projects` links. The import/export round trip now
  carries a `goalPlace`; it is a guard, passing on both sides by design, because no import or
  export code changed.

**Fail-first, offline.** Each doctor was a scratch tree with a REAL copy of `project-core.js` and
the test file, one rule reversed, behind an undoctored control (39/39):

| Tree | One rule reversed | Failed |
| --- | --- | --- |
| heal-ignores-moved | `healPlaces` treats a moved anchor as still in place | 1: HEAL, a moved anchor |
| no-splice-among-peers | `movePageTo` appends instead of splicing beside its peers | 1: PLACE, landing exactly among other links |
| place-survives-goal-change | `placed()` keeps `goalPlace` | 1: PLACE, a place belongs to its goal |
| resolve-skips-directory | `resolvePlace` accepts any parent | 1: PLACE, a place that no longer resolves |
| heal-no-climb | a link in a list that left the directory stays put | 1: HEAL, inside a list that left / climbing |
| interleave-drops-unknown-anchor | an unknown anchor draws nothing | 1: the `interleave` junk case |

Six doctors, six singleton failure sets, all disjoint. The review fixes had three more, behind a
second control (42/42):

| Tree | One rule reversed | Failed |
| --- | --- | --- |
| noop-by-index | the no-op test compares array indices again | 1: PLACE, a drop that leaves the drawing as it was |
| moved-unfiltered | every id in `moved` counts as moved | 1: HEAL, a node named as moved that still stands where it stood |
| no-drawn-order | shared spots are not re-dealt | 1: HEAL, links converging keep their drawn order |

Three more singletons, disjoint from each other and from the six.

**Fail-first, browser.** Narrowed through the task-owned `--require` preload (`ONLY_PATTERN:
'^PROJECTS'`); each root a REAL copy of `tests/` and the doctored file, the rest symlinked; one at
a time behind a CONTROL. The md5 of the five files under test was the same before and after.

| Tree | One rule reversed | Failed, at |
| --- | --- | --- |
| CONTROL (set 1) | none | none (24/24) |
| heal-ignores-moved | `healPlaces` ignores `moved` | 17 only, at "the link was after the milestone, which MOVED: it now follows the row that stood before it" |
| no-heal | `mutateGoals` never heals | 17 only, at the same assertion |
| nest-into-own-parent | `projNestValid` allows a nest into the current parent | 17 only, at `'ok' !== 'refused'` |
| place-survives-goal-change | `placed()` keeps `goalPlace` | 18 only, at "a place on pg-1 means nothing on ps-b: deleted" |
| no-coarse-handles | the `(pointer: coarse)` rule removed | 16 only, at "a finger raises no hover: ⠿ ⇅ are shown without it" |
| CONTROL (set 2) | none | none (25/25) |
| after-lands-first | ⇅ "after a row" lands FIRST among the links there | 19 only, at "it lands under the last row the line was drawn under" |
| before-lands-first | ⇅ "before a row" lands FIRST among the links there | 19 only, at "it lands directly above the row the line was drawn over" |
| CONTROL (set 3) | none | none (29/29) |
| move-unguarded | the task window's move skips `projNestValid` | 20 only, at "pt-2 is still in the goals — a move to a destination that is gone never drops it" |
| heal-from-state | the heal runs over this tab's React `docPages` again | 21 only, at "the page another tab added is still stored" |
| places-by-id | links are drawn under every node carrying the id | 22 only, at "one page, one link" |
| touch-proj-rows-only | the touch path tests only the goal page's rows | 23 only, timing out on "the attach by finger" — no write, which is the claim |

How to read the table:

- **heal-ignores-moved and no-heal fail at the same assertion.** They are not independent rules:
  `no-heal` removes the heal outright, and `heal-ignores-moved` keeps it for vanished anchors.
  The offline HEAL cases separate them, where `heal-ignores-moved` fails only the moved-anchor
  case.
- **The two landing doctors fail the same case at different assertions.** It carries one claim
  per side of a row, and each doctor fires its own.
- **Set 1 is numbered before the landing case was added**, set 2 after it, and set 3 after the
  four review cases as well.
- **Each review doctor fails the case written for its finding, and nothing else.** The second
  finding's case puts the claim it is named for first, so a heal that never ran would still be
  caught by its third assertion, "the link WAS re-placed".

`realErrors` was empty in every passing run.

**Full run.** `node tests/run.js` on the REPOSITORY, 20:59:35–21:44:37 (≈2,702 s), on mains
throughout, load ~2.4–3.4, no suspend line in the journal over the window. All 83 page, script,
stylesheet and test files had the same md5 before and after, and HEAD was `1c111c5` at both ends.

- 28 of 29 suites passed:
  - swept, identical under all five timezones: `calendar-core` 126, `schema` 68, `notes-core` 37;
  - once: `true-storage-core` 24, `source-dump-core` 33, `graph-layout` 21, `doc-table-core` 103,
    `schedule-paste-core` 35, `quest-core` 54, `milestone-core` 63, `goal-core` 89,
    **`project-core` 42**, `viewport` 10, `journey-core` 39, `strat-core` 33, `cdp-cleanup` 13.
- Browser: plan `1..492`, **486 ok, 6 not ok**. 492 is 482 plus the ten new PROJECTS cases. All
  29 PROJECTS cases passed, and so did the extended import/export round trip.
- The six failures are the same six as the entry above — the Home and Documentations twins of
  three timetable cases (242, 243, 258, 259, 272, 273), each timing out on its own class or
  backdrop layer — the month-end date bug in the suite (NOTES, Proposal 7), not a regression.

No test Chrome process and no `/tmp/track-cdp-*` profile was left behind.

**Not covered.**

- **Real touch hardware.** The finger cases use synthesised touches.
- **A link's `⠿` onto a sidebar PAGE row by finger** (nest). It is implemented beside the goal-row
  drop, but only the goal-row drop has a case.
- **A link healed after an edit made in Progress.** By design it is not (NOTES): the link is drawn
  at the top of its list, which the offline resolve cases pin.
- **The `⇅` line's pixels.** The landing case reads which rows the line is drawn on, not where it
  is painted.
- **Print output** of a goal page with links among its tasks.

**The task window's date field, removed on the user's answer.** Asked whether "mm/dd/yyyy" also
meant the task window, the user answered "remove it". `TaskModal` lost its date input, its draft,
`commitDate` and the page's `committableDay` helper; its time and length stay, shown once the task
has a day, and the window says the day is set on the Schedule. New case: "the task window has no
date field — a task's day is set on the Schedule; its time and length stay". Fail-first, narrowed
to it and its task-window sibling: the REPOSITORY passed 2/2; a scratch root serving the page as
it was before the removal (a real copy, the rest symlinked, `tests/` copied) failed the new case
only, at "no date field in the window" (`true !== false`), its sibling passing. The full run above
predates this edit by one case; it was not re-run.

## 2026-11-01 — Projects: a page link can sit in the To learn list

The user's ask: on a goal's page, a page's link could be moved anywhere in the directory but not
into the To learn list; it should move there too. A link's place gained a second kind,
`goalPlace: {area: 'learn', afterId?}` (`scripts/project-core.js`, now `?v=2` on both pages that
load it), and the To learn rows became `⇅` drop targets in `documentations.html`.

The user asked for a light check, so the full suite was **not** run.

- `node --test tests/project-core.test.js`: 46/46 (42 before, plus four `LEARN:` cases). Against
  `project-core.js` from HEAD (a real copy in a scratch tree, `tests/` copied), three of the four
  failed. The fourth, a refused move returning the same list, is a guard and passed on both.
- `tests/browser.test.js`, narrowed with a scratch preload (a Proxy over the TestContext) to the
  three `PROJECTS: a page link…` cases: 3/3. One is new: the link moved after a mind map, refused
  by `⠿` on a mind map's row and by a sub-goal's `⇅`, moved to the top of the list by finger, and
  back to the directory. That case was not seen failing first.

**Not covered.** The full suite; the `⇅` line's pixels on a to-learn row; a mind map drawn under
two parents (the drop steps back to that mind map's first row, which nothing pins); real touch
hardware; print.

## 2026-11-03 — Knowledge Record: SRCH → DIRECTORY

The user's ask, sketched over a Notability screenshot and shown in a screen recording of its
lift: a sub-tab inside SRCH with every mind map in a fold-open tree "like in DOC", a page per mind
map (its panel, then its children), children moved by a held drag — a reorder, or a nest onto a
tree row — and several at once. New: `scripts/mm-tree-core.js` (`?v=1`, loaded by `sir-ks02.html`
only) and `tests/mm-tree-core.test.js`; `MMDirectoryView` in `sir-ks02.html`, with SRCH → LIST's
reorder now a delegate to `TrackMMTree.withArranged`; a DIRECTORY section in `styles/styles.css`,
now `?v=22` on all five pages.

- `node --test tests/mm-tree-core.test.js`: 33/33. Four doctored copies of the module, each with
  one rule reversed in a scratch tree, `tests/` copied for real:
  - `withNested` dropping every parent, not only `fromId`: offline 20, 22, 23; browser 4 and 7
    ("Practice stays": `[3]` against `[3, 5]`).
  - `withNested` never refusing: offline 24; browser 5, on its first assertion, "nothing was
    written".
  - `withArranged` ignoring `listId`: offline 30; browser 6, "no line where a drop would change
    nothing" (1 !== 0).
  - `roots` dropping each loop's entry: offline 10–12; browser 1.
- The 11 `DIRECTORY` browser cases — numbered 1–11 here in file order, as the narrowed run
  prints them — narrowed with a scratch preload (a Proxy over the TestContext): 11/11 twice,
  67–68s each. An undoctored control tree: 11/11, and 33/33 offline.
  Six doctored copies of `sir-ks02.html`, each failing only the case named for its rule:
  - a hold of 0ms: 3 (mouse) and 9 (touch), "moved first lifted nothing";
  - a ticked group ignored: 7, "both lift as one stack of two";
  - no spring at the drawer's edge: 10, timing out on the drawer springing open;
  - no click suppression after a drag: 6, "release over its own block opened nothing";
  - no unfold under a held drag: 8, timing out on "Practice unfolding";
  - the refusal not lit: 5, `'nest' !== 'refused'`.
- Not doctored: case 2 (navigation — trail, crumbs, `← back`) and case 11 (a rename another tab
  wrote mid-drag). Case 11 is a guard: breaking it takes two edits, because App's `onNest` is a
  functional `setMms`. The touch path's click suppression has two overlapping doors (`touchend`'s
  `preventDefault` and `suppressClickUntil`), so reversing one alone proves nothing, and it was
  not tried.
- The no-confirm exemption. The no-dialog assertion was in cases 3, 5 and 9 only — a nest by
  mouse, a refusal, a nest by finger — so a confirm added to a reorder or a Top level move would
  have tripped nothing. Found while writing AGENTS.md, and added to 4, 6 and 7. A second set, run
  one at a time after the full run below was stopped, at 17:10–17:14 with no sleep in the
  journal: an undoctored control, 11/11 and 33/33, which is also the narrowed run of the final
  files; then two doctored copies of `sir-ks02.html`, each adding a `window.confirm` to one
  commit. Prompting on a reorder failed exactly 6 and 7; prompting on a nest failed exactly 3,
  4, 7 and 9 — 4 counting two dialogs, its nest and its Top level move. Every failure was the
  no-dialog assertion itself (`1 !== 0`, `2 !== 0`). The two sets share only 7, which both
  reorders and nests a group.
- Screenshots of scripted drags at 1280×1000, in both appearances, found three problems the
  passing cases had not:
  1. Top level, inserted above the tree's rows when a drag began, pushed every row about 30px
     down under the pointer. It now takes the filter's place at the same height; case 4 asserts
     the filter is gone during the drag and back after.
  2. The ghost, scaled down over the tree, still covered the row it was over. Over the tree it is
     now a chip below and right of the pointer.
  3. Ticked blocks under Grit were a heavy indigo. The tick and ticked colours are now tokens.
  Reading Grit's remaps while fixing the third found a fourth, by reading rather than on screen:
  their `:hover` forms weigh (0,3,1) and would outrank a (0,3,0) drop highlight under the very
  pointer that is dropping. The state rules are (0,4,0).
- `node tests/run.js`, started at 16:38 on battery, is **void**. All 29 offline runs passed
  (`mm-tree-core` 33, every other count as before this change), and browser cases 1–284 passed. The
  laptop then suspended from 17:04:49 to 17:07:57 (logind `Suspending...`, then `Lid opened.` on
  resume), and case 285 died on `CDP connection closed` while case 286 timed out on its first
  `waitFor`: the suspend signature (AGENTS, "This machine"). 287–294 passed, and the run was
  stopped during case 295 to keep the battery for the second set above, since a run that spans a
  sleep proves nothing whatever it reports after. Every narrowed run and baseline in this entry
  ran outside both sleeps the journal records that afternoon, 16:18:41–16:18:49 and this one.
  Before it was stopped, two files it uses changed under it: a comment in `styles/styles.css`
  (Grit, not "the theme", owns the hover remaps — no rule changed) and the no-dialog assertions
  added to cases 4, 6 and 7 of `tests/browser.test.js`, which the running process had already
  loaded.
- `node tests/run.js` again on 2026-11-04, after a reboot, on mains power: **exit 0 in 2549s**
  (42.5 minutes) at load ~1.7–1.8. 30 suites — the 29 offline runs as above, then 505 of 505
  browser subtests (`1..505`). No suspend in the journal for the window; the tree's checksums
  (every page, script, stylesheet and test file) matched before and after, and HEAD stayed
  `bb3bc2f`. This is the run the stopped one owed, and it covers every case after 284.

**Not covered.** Real touch hardware, including iOS Safari's long-press callout and text
selection (switched off in CSS, never tried on a device); the hold's feel against the reference
video, compared only frame by frame; print; the live Firebase project; two devices.

## 2026-11-05 — Notes widget: the Kolbs tab, with drafts

The user's ask: a third tab in the notes widget that is "literally from the list of kolbs", newest
first, each opened to be edited; `+ New Kolb` keeping a draft "without saving it until I click
done", shown "almost a normal tab but with grey color"; and side by side working with all of it.
New: `scripts/kolb-core.js` (`?v=1`, loaded on all five pages) and `tests/kolb-core.test.js`; the
slot field `kolbDrafts` in `schema.js` (now `?v=10`); the Kolbs tab, drafts, `Done` and Kolb panes
in `notes-widget.js` (`?v=8`); a Kolbs section in `styles/styles.css` (`?v=23`). `sir-ks02.html`'s
`saveKolb`, edit `onSave`, `kolbResetPlan`, `stageLabel`, `EMPTY_KOLB`, latest-experiment line and
id ceiling are now delegates to `TrackKolb`.

- `node --test tests/kolb-core.test.js`: 32/32. SAVE and `SAVE CHANGES` are pinned against
  verbatim copies of the KS02 code they replaced, run through a React-state harness. Six doctored
  copies of the module in a scratch tree, behind an undoctored control (32/32):
  - a move recomputing the wrong mind map (the one it reaches, not the one it leaves): case 6;
  - the MG change's `oldMG` read after the write: 1, 2, 3;
  - no reset to S1: 1, 5, 11;
  - an older Kolb's MG taken as current: 5;
  - a draft recreated by a save (`create` ignored): 21;
  - an emptied field stored as `''`: 22, 24.
  A first pass missed the "mind map it leaves" rule; the level-only Kolb case was added for it and
  then caught it.
- `schema.test.js`: 68/68 with the 26th field. The hand-written field lists the suite keeps were
  each extended — `schema.test.js`'s CONTRACT and its counts, the browser CONTRACT, the import
  round trip (which now carries a draft with a numeric `mmId` and an unknown key), the two FOREIGN
  lists, `fixture.js`'s `emptySlot`, and the two legacy shapes, which predate the field.
- The 12 `KOLBS` browser cases, numbered 1–12 in file order, run on their own: a scratch runner
  built from the suite's own header plus the section's bytes, `tests/` copied for real, printing
  the root it serves. Against the repository, 11/11 at first, then 12/12 with case 12 added.
  Eleven doctored copies, one rule each, between two undoctored controls (12/12, 17s and 16s):
  - `tellThisTab` raising nothing: 8, on "the Knowledge Record drawing the new Kolb — it heard
    the write";
  - `Done` keeping the draft: 3, 4 and 9, each on its `kolbDrafts` assertion;
  - `Done` asking nothing: 4, "Done asked, once";
  - discard asking nothing: 5, "discarding asked";
  - Send writing `content`: 9, timing out on "the Send landing" — a draft has no `content`, so
    nothing was written, which is the claim but reads as a timeout;
  - the draft row not grey: 1, "only the draft is grey";
  - a move asking nothing: 7, "the move asked";
  - an edit writing `kolbs` only: 6, "its MG change follows";
  - Kolbs in stored order: 1 and 10, the list and the picker;
  - no narrow tab padding: 11, "320px: the tabs end at 254, before Close at 247";
  - a draft recreated by a save: 12, "the save was refused and said so".
  Every run was 15–32s; none spanned a sleep.
- `node tests/run.js` on 2026-11-06, on mains power: **exit 0 in 2534s** (42 minutes), 12:40–13:22,
  at load ~1.3–1.7. **31 suites** — the 29 offline runs as before plus `kolb-core` (32), with
  `schema` 68 in every zone — then 517 of 517 browser subtests (`1..517`: the 505 before, plus the
  12 `KOLBS` cases). No suspend or lid event in the journal for the window; the checksums of
  every changed and new file matched before and after, and HEAD stayed `25a5cc9`.

**Not covered.** Real touch hardware; the same-tab adoption on Progress, Documentations and True
Storage, which read the Knowledge Record's keys but were not driven (each re-reads on `storage`,
as for another tab's write); a Kolb edited in the widget while the KOLB tab's edit view holds an
unsaved form (NOTES Proposal 19 — last write wins); print; the live Firebase project; two devices.

## 2026-11-08 — Note to self: the line across the top of every page

The user's ask: a "Note to self" pop-up as "a long line on the top of every track screen like
`---------------v---------------`", clicking the `v` to open it downward, holding "everything in
Quest" and every ★ day note and deadline "that is in caution or due". Their choices on the plan:
D1 today's items **plus** overdue deadlines nobody ticked, D2 read-only with every row a
hyperlink into Progress, D3 floating over the page. New: `scripts/note-to-self-core.js` and
`scripts/note-to-self.js` (`?v=1`, on all five pages), `tests/note-to-self-core.test.js` (swept),
a Note to self block and a print rule in `styles/styles.css` (`?v=24`). `index.html`'s
`renderQuests` now draws through `TrackNoteToSelf.questHtml`. `progress.html` gained
`calendar-core.js`, and `sir-ks02.html` / `true-storage.html` gained `calendar-core.js` and
`quest-core.js`, for the pop-up only.

- **Measured before choosing the tab's size** (a scratch CDP script, five pages × 1280, 1024 and
  390 px): a header tab button sits under the top centre on Progress at every width (`MIND MAPS`,
  `SCHEDULE`/`ACTIONS`, `PROGRESS`) and on the Knowledge Record (`CAL`/`KS02`) and True Storage
  (`MULTIVERSE`) at 390 px, from y=0 or y=14 to past y=34. Hence 56×14 with a mouse and 72×24
  under `(pointer: coarse)`, not 44px; a 16px first try clipped the top of `MIND MAPS`, seen in a
  2× screenshot, and became 14.
- `node --test tests/note-to-self-core.test.js`: 14/14, then swept: all five zones pass.
  `questHtml` with no options is pinned byte for byte against a verbatim copy of the inline Home
  code (HEAD `a883f1d`) over six fixtures, including numeric mind-map ids, a removed mind map, a
  starred sub-goal's count and markup in titles. Six doctored copies of the module in scratch
  trees, behind an undoctored control (14/14):
  - overdue including today (`<=`): 6, 7, 9;
  - overdue ignoring the tick: 6;
  - a caution row linking to today, not its due day: 12;
  - a quest title unescaped: 3 (the byte-identity case);
  - the pop-up's rows keeping Home's `data-quest-*` hook: 4;
  - ticked due deadlines dropped from the due list: 9.
  A first pass of the `<=` doctor replaced the same text inside a comment and passed 14/14 — the
  "strip comments" lesson again, in a doctor rather than a grep. Re-aimed at the code, it failed.
- The 12 `NOTE TO SELF` browser cases plus the 17 `HOME:` cases (the moved renderer's existing
  guards), narrowed through a task-owned `--require` preload that Proxy-binds the parent
  `TestContext` and filters `t.test` by name, and prints the root it serves: 29/29 against the
  repository (plan `1..1`, `# tests 30`). Eight doctored copies, run one at a time behind an
  undoctored control (12/12), each a symlinked tree with `tests/` copied and the one file a real,
  edited copy; every run 55–86 s:
  - the same-page link without `reload()`: 7 only, timing out on the QUEST tab;
  - a closed panel keeping its DOM: 1–5, each on "the ^ shuts it and its DOM goes", and 6 on "a
    plain Escape shuts it";
  - Escape ignoring an Escape already handled: 6, on exactly that assertion;
  - no redraw on another tab's write: 8 only;
  - the print rule removed: 10, "documentations.html: neither the line, the tab nor an open panel
    is printed";
  - a 44px tab under a finger: 9 only, "a header tab button sits under it";
  - `sir-ks02.html` without the widget: 3 and 12 (12 opens on that page);
  - `true-storage.html` without the widget: 5 and 8 (8 opens on that page).
  The two page doctors' per-page failures are disjoint, which is the proof each page is asserted
  on its own. A second pass, to print the failure messages, re-ran four of them; its 44 px run
  took 3516 s because the lid was closed at 18:11 and the machine slept until 19:09 — void, and
  its extra failures (7, 8: `CDP connection closed`) are the sleep signature. The first 44 px run,
  56 s, is the evidence.
- A scratch smoke on all five pages at 1280 and 390 px: the same rows, Escape closing, `track_db`
  unchanged and no page error on every one; screenshots checked in Grit and Night.
- `node tests/run.js`, the first try (19:11–20:14, on battery): every offline suite passed and
  the browser run went 526 of 530 — `QUEST: nesting a sub-goal into a sub-goal…`, `…un-linking a
  mind map…` and `…the tab prunes…`, plus their parent. **Void**: the journal shows the machine
  suspended 19:37:45–19:55:55 mid-run, and the three failures are the sleep signature, not
  assertions — `CDP connection closed` on navigating to `progress.html`, then two pages that never
  mounted inside 15 s. A one-variable control against the same tree (checksummed before the void
  run and unchanged), narrowed to the 17 `QUEST` cases: 17/17 in 2 min 13 s.
- `node tests/run.js`, the second try (20:19:00–21:04:15, no suspend and no NetworkManager change
  in the journal for the window; on mains by its end), HEAD `a883f1d` and the checksummed tree
  identical at both ends: **all 36 suites pass** — `calendar-core` (126), `schema` (68),
  `notes-core` (37) and `note-to-self-core` (14) identical under all five zones, the fifteen
  unswept suites at their previous counts, and **529 browser subtests** (`# tests 530`
  with the parent), 45 min 15 s at load ~2.3–2.6.

**Not covered.** Real touch hardware (the 72×24 tab and the header button beside it were
hit-tested in headless Chrome only); a real Escape from the notes calendar or the Journey book
with the panel open (the case stands in an earlier `preventDefault`); the open panel across local
midnight; print output on paper; the live Firebase project; two devices.

## 2026-11-10 — AGENTS.md split: feature contracts moved to `docs/contracts/`

Documentation only; no source, test or stored-data change. `AGENTS.md` (which `CLAUDE.md`
symlinks to) had reached 173,132 characters against Claude Code's 40,000-character warning,
and Codex truncates far below that. 115,616 of it was "Current Data Contract": every feature
since 2026-09-19 had appended its own "N rules follow" block there (96,768 → 171,628 in the
commits between 4d04ed7 and c6125eb).

**What moved, word for word.** The per-feature blocks into nine files under
`docs/contracts/` (`calendar-items`, `documentations`, `timetable`, `quests`,
`milestones-mindmaps`, `notes-journal`, `storages-source-dumps`, `appearance`,
`destructive-controls`); the full file table and the `?v=` paragraph into
`docs/ARCHITECTURE.md`; "Testing Lessons", workflow step 8's checklists and the baseline
paragraph with its run-time history into `docs/TESTING-LESSONS.md`. `AGENTS.md` keeps the
core storage rules, a "Feature contracts" index saying which file to read before touching
what, and a rule that a new feature rule goes in its contract file. Result: 39,000
characters (`wc -m`).

**How "nothing deleted" was checked.** The split was scripted on line anchors, and the
script compared every non-blank line of the original with the union of the twelve output
files. 61 lines are in none of them, all reworded on purpose: the 25-file `rg` list (now
"the five pages and every file in `scripts/`", a superset), the 25 `node --check` lines (now
one loop over `scripts/*.js`), the sentence listing which suites are swept (now points at
`tests/run.js`), six lines of the "verification evidence" bullet's history (the log's own
header tells it), and the two "Update `AGENTS.md`…" lines, which now name the contract files.

**Not covered.** No test run: nothing executable changed. Another session had uncommitted
STRAT work in the tree, including an edit to the STRAT block of `AGENTS.md`; that edit was
carried into `docs/contracts/milestones-mindmaps.md` as it stood. Whether agents reliably
open a contract file before touching its area is a behaviour only later sessions can show.

## 2026-11-10 — Knowledge Record: a STRAT can spread from a mind map above it

The user's proposal: a STRAT written in a child ("ICS strategy") can be linked to any mind map
above it ("ICS"), and then spreads from that parent alone; the parent can add none of its own;
wherever it shows it names the child, with a link. Their three choices: a moved child keeps
spreading from the parent (1a), every STRAT name is a link (2a), unlinking asks (3b). Stored as
`originId` on the writer's `strat` — no slot field, nothing migrated. `scripts/strat-core.js`
(`?v=2` on both pages) gains `stratLink`, `linkRefusal`, `linkChoices`, `withStratOrigin` and
`withoutStratOrigin`; `stratsFor` now lists every STRAT whose origin is at or above the mind map,
one hop. `sir-ks02.html`: the `↑ spread from…` picker, `unlink`, the `FROM` card, name links,
`linkStrat` / `unlinkStrat`, the delete prompt naming the origin, and every `<MMDetail>` keyed by
mind map (the two fixed `initialMode`s now read `selectedMMMode`, which is what every opener of
those two views already set). `progress.html`: the Schedule's STRAT panel names the origin and
links both names.

- `tests/strat-core.test.js`: **63** cases (33 → 63), all passing.
- Offline doctored baselines, one rule each in a scratch root, behind an undoctored CONTROL
  (63/63): `originId` ignored — 14 fail; `withStratOrigin` skipping `linkRefusal` — only
  "REFUSES every refusal"; unlink writing `null` — the two delete-the-key cases; a moved writer
  no longer spreading (not 1a) — the two moved-writer cases; `withStrat` creating on a mind map
  one spreads from — only that case. The last four sets are pairwise disjoint. The writer listed
  twice fails 16 — nine of them pre-existing cases, which is the proof the `w === self` skip is
  what keeps an UNLINKED STRAT from being drawn twice as well.
- `tests/browser.test.js`: 13 new `STRAT SPREAD` cases (KS02 ×11, DIRECTORY, PROGRESS); the
  existing `STRAT_VIEW` helper now reads the name from `[data-strat-name]` and leaves the new
  name links out of its control count. Narrowed to `STRAT` (a task-owned preload): **28/28** in
  2 min 40 s.
- Browser doctored baselines, narrowed the same way, one at a time behind a CONTROL (28/28,
  155 s):
  - `originId` ignored: 9 fail (17, 19–21, 23, 24, 26–28), each on its own claim;
  - `withStratOrigin` skipping `linkRefusal`: only 18, "a greyed row writes NOTHING" — the row
    calls the writer and never re-checks, so this case is the writer's guard;
  - unlink writing `null`: only 22, which read `"originId":null`;
  - the writer listed twice: 10, seven of them pre-existing STRAT cases;
  - a moved writer no longer spreading: only 24;
  - unlink not asking (`sir-ks02.html`): only 21;
  - the origin keeping its add box: only 19;
  - the ks03-view `<MMDetail>` unkeyed: only 26, timing out on "ICS, an anchor, opened on INFO
    with its STRAT section" — the reason the name used to be a label.
  The six single-case sets are pairwise disjoint.
- Screenshots at 1280 and 390 px (Grit): the picker with a greyed row, the linked ORIGINAL, the
  origin's `FROM` card with no add box, a card under ICS saying where it spreads from, and the
  Schedule panel. Nothing clipped at 390.

**A second session was editing this tree during the runs.** It split `AGENTS.md` (21:25) and
then changed SRCH → DIRECTORY (`mm-tree-core.js`, its tests, `styles.css`, the tree rows in
`sir-ks02.html` and cases in `tests/browser.test.js`, 21:31–21:37). The baselines' checksum check
caught `sir-ks02.html` changing; the doctored roots for CONTROL–D5 served it through a symlink, so
those runs saw some of that DIRECTORY work. Every CONTROL passed and every failure is on the
claim its rule names, so the evidence stands, but it is evidence against a tree that also held
uncommitted work that is not this entry's.

- `node tests/run.js`, run at the user's word while the other session was still at work
  (21:44:53–22:36:34, 51 min 41 s at load ~3.8–4.2, on mains, no suspend in the journal, HEAD
  `c6125eb` at both ends): **all 36 suites pass** — `calendar-core` (126), `schema` (68),
  `notes-core` (37) and `note-to-self-core` (14) under all five zones, `strat-core` **63**,
  `mm-tree-core` 51 (the other session's), the rest at their previous counts, and **569 browser
  subtests** (`# tests 570` with the parent), the 13 `STRAT SPREAD` cases among them. The
  checksum of every `.html`, `.js` and `.css` file, taken before the run, matched at its end
  except `tests/browser.test.js`, which the other session rewrote at 21:44:55 — two seconds in,
  while the swept offline suites were still running and before the browser suite loaded it — so
  the browser run used that one version throughout. `index.html`, `documentations.html` and
  `true-storage.html` changed after the run ended; they are not this entry's.

**Not covered.** Real touch hardware; the live Firebase project; two devices; the Schedule's
STRAT links opening a mind map on S&C rather than where its STRAT is (NOTES, Proposal 21).

## 2026-11-10 — SRCH → DIRECTORY: held tree rows reorder and renest

Implemented in the existing `MMDirectoryView` engine, with one new pure writer,
`TrackMMTree.withPlaced`. It composes `withNested` and `withArranged`; the source parent is the
row's path, and an insertion uses a sibling anchor against current state. `withArranged` now
accepts null as the drawn root list, including cycle entry rows. No schema, import/export,
cloud path or new stored key. The existing ownership/autosave path is unchanged.

**Choices.** CHILDREN blocks remain nest-only over the tree, keeping their existing hit model.
Tree rows lift one occurrence, not a selected group; filtered rows (any text) and `↻` repeats
cannot lift. The edge band is `min(10px, row height / 4)` at either end; the remaining middle
nests. Immediately below an open parent, the line means its first child. At a branch end,
horizontal x chooses the nearest 14px indent from row-left + 4px, clamped between the following
and preceding rows' depths. The line and dot are absolute paint, and share the established
theme tokens and state-selector specificity. The hold remains 400ms, unfold 700ms, and the
existing 40px edge-scroll band and ghost positioning are reused.

**Checks actually run.**

- `node --check` on every `scripts/*.js` and `tests/browser.test.js`; all passed.
- All four inline JSX blocks parsed without diagnostics using the already-installed VS Code
  TypeScript parser in JSX mode. This checks syntax, not React execution or Babel equivalence.
- `node tests/run.js --offline` returned success, but each file reported only `1..1` under this
  sandbox's subprocess runner. A probe returned `spawnSync /usr/bin/node EPERM` with empty
  output. That output was NOT used as per-case evidence. Invoked each offline file directly
  instead (`node tests/<name>.test.js`), preserving the runner's five timezone sweep and fifteen
  unswept files: **35 runs, 1,901 assertions, all passing**. Tree suite: **51/51**, up from 33;
  the other session's STRAT suite is 63/63. Calendar 126, schema 68, notes 37, note-to-self 14
  were identical in all five zones. No test runner or dependency was changed for the sandbox.
- `git diff --check`; reviewed task changes against an initial copy as well as Git, so the
  other session's uncommitted changes were not mistaken for this task's diff. Cache versions:
  `mm-tree-core.js?v=2` in KS02, `styles.css?v=25` on all five pages and in ARCHITECTURE.

**Offline fail-first evidence.** Scratch roots were `/tmp/track-directory-piuy0ktk/offline-*`;
`tests/` was copied, never symlinked, and each doctored root changed one rule in
`scripts/mm-tree-core.js`. The harness rejected a byte-identical doctor. The first attempted
Node subprocess harness produced empty output because of `spawnSync EPERM`; it supplied no
evidence. The real runs were direct shell invocations with `TRACK_TEST_ROOT` set, each with
plan `1..51`; the unchanged CONTROL passed 51/51. Case numbers below refer to that suite.

| Doctor | New cases seen failing | Assertion message / observed wrong value |
| --- | --- | --- |
| `no-arrangement`: placement skips `withArranged` | 34–39, 41, 48–50 | 34: `Expected values to be strictly deep-equal`, children `[6,7,10,8]` instead of `[7,10,8,6]`; 35–37: `the destination draws the chosen position`, first/middle/last all wrong; 38: roots `[1,6,9]` instead of `[1,9,6]`; 39: root moved into the parent at the end instead of before 7 |
| `no-move`: placement skips `withNested` | 35–42, 49 | `the destination draws the chosen position`: moving id 3 is absent; 41 keeps `[4,5]` instead of replacing the drawn parent with `[4,1]` |
| `stored-noop`: placement omits the named drawn list | 47, 48, 50 | `Expected "actual" to be reference-equal to "expected"`: a visually unchanged placement shifts unrelated stored records; 50's synthetic-root arrangement is refused |
| `drop-other-parents`: nest discards all old parents | 41, 42 | `Expected values to be strictly deep-equal`: `[1]` instead of `[4,1]`; Top level writes `[]` instead of `[5]` |
| `self-allowed`: shared self-refusal removed | 43 | `Expected "actual" to be reference-equal to "expected"`: parent `[2]` is written instead of keeping `[1]` |
| `branch-allowed`: shared descendant-refusal removed | 44, 50 | Same reference-identity failure; cycle case also fails `own cyclic branch refused` |
| `missing-allowed`: shared missing-target refusal removed | 45 | Same reference-identity failure, parent `[999]` written instead of keeping `[1]` |
| `stale-anchor`: placement's sibling-anchor guard removed | 46 only | Same reference-identity failure, parent `[4]` written despite a missing anchor |
| `coerced-parent`: parent id converted with `Number()` | 49 | `Expected values to be strictly deep-equal`: `[10]` instead of `['10']`; the existing structural no-coercion case fails too |
| `no-root-order`: null list reads children instead of roots | 38, 48, 50 | Wrong root order; 50: `a synthetic root is a drawn root for arrangement`, `[1,21]` instead of `[21,1]` |
| `empty-rejected`: null sibling anchor rejected | 37, 40 | `the destination draws the chosen position`: id 3 absent; childless destination keeps parent `[4]` instead of `[9]` |
| `lost-unknown-key`: nest rebuilds rather than spreads | 40 | `Expected values to be strictly deep-equal`: `future: {keep: true}` disappears |

Shared move writers deliberately make some failure sets overlap existing tests. These are
assertion failures, not missing-export or missing-selector failures. The total-function case
is a guard. This evidence does not claim that the unrun browser cases are fail-first-proven.

**Browser work authored but NOT verified here.** 27 new `DIRECTORY ROW` cases beside the
existing DIRECTORY cases use numeric fixtures and real CDP mouse/touch input: reorder,
renest at a position, first child below an unfolded parent, top-level line, childless middle,
refusal bytes, no-op line/bytes, click versus hold, separate parent occurrences and horizontal
depth selection (each mouse and touch); filtering/cycle rows, phone scroll before hold, phone
hold reorder, hover-unfold, edge scrolling, another tab's mid-drag edit, theme-token line paint
with no layout shift, and reload. They assert drawn order and stored parents, not just a line.

**Full-suite result and the blocker.** Ran `node tests/run.js` once at the end: it reported
**1 of 36 suites failed**, the browser layer, before any browser subtests. Running its browser
file directly to expose the hidden diagnostic failed at setup with
`listen EPERM: operation not permitted 127.0.0.1`. An earlier isolated Chrome launch probe
also failed with `setsockopt: Operation not permitted (1)` in crashpad and timed out waiting
for `DevToolsActivePort`. No workaround was attempted. Mains power read `1`; runtime/test
MD5 checksums and HEAD `c6125eb` were identical before and after the final run.

The launching session must run `node tests/run.js` outside this sandbox. Browser fail-first
doctors and the five-page smoke/visual checks are also outstanding; **no browser suite,
screenshots, Grit/Night paint, phone layout, or real gesture was verified by this session**.
Real touch hardware, live Firebase and two devices remain uncovered.

**Full suite, run by the launching session outside the sandbox (2026-11-10).** `node tests/run.js`:
**all 36 suites passed**, 569 of 569 browser subtests, 38 of them `DIRECTORY` cases (the 11
earlier ones and this entry's 27), 51.6 minutes at load ~2.2. No suspend in the journal for the
window; the MD5 of `sir-ks02.html`, `scripts/mm-tree-core.js`, `styles/styles.css` and
`tests/browser.test.js` was the same before and after. Still owed: the browser fail-first
doctors for the 27 new cases (they have only been seen passing), and any look at the lift,
ghost and insertion line by eye.

**Other-session work.** Pre-existing STRAT edits in KS02, Progress, tests and docs were kept.
No source edit region collided. That session appended its STRAT verification entry while this
task ran; this entry follows it. AGENTS, CONCEPTS, STRAT source/tests and the other session's
test cases were not edited by this task. No staging, commit, dependency install or deployment.

## 2026-11-11 — Note to self: the IN PRO block on top

**Request.** "add the 'in progress MM' block but only that as 1 block on top, only clicking on
it will show the list of IN PRO MM". Planned first; the user answered "go" to the plan as
written: the block first inside the panel, rows as links, read-only, stored order, a muted line
when there is none, shut every time the panel opens.

**What changed.** `scripts/note-to-self-core.js` gained `inProMms` (any truthy `unclear` on a
mind map, stored order, total), `inProHtml` (one button with the count; rows only while open; a
muted line and no button when empty), `mmHref` and `mmKindLabel`. `scripts/note-to-self.js`
draws the block first, holds whether it is open in a variable that is never stored, and resets
it whenever the panel opens or shuts. `styles/styles.css` styles the block from the existing
danger tokens. No slot field, no browser key, no writer. `?v=`: `note-to-self-core.js` and
`note-to-self.js` 1 → 2, `styles.css` 25 → 26, on all five pages and in ARCHITECTURE.

**Offline.** `tests/note-to-self-core.test.js` 14 → 21 cases, swept under the five timezones by
`run.js`: the predicate and its order, totality, the shut block holding no row and no name, the
open rows and their links, the empty line, escaping of name, kind and id, and `mmKindLabel`
compared with the `mmTypeLabel` line read out of `sir-ks02.html` and evaluated.

**Browser.** Three new cases (the block itself, on Home; a row followed from the Knowledge
Record itself into `?mm=11` and that mind map's detail; an open list following another tab's
switch and staying open), and five existing ones extended: each of the five per-page cases
asserts the section order `inpro, forced, quest`, the count and no rows; the phone case the
44px block and rows; the empty-workspace case the muted line and no button; the escaping case a
mind-map name. Fixture mind-map ids are numbers.

**Fail-first**, narrowed to the 15 `NOTE TO SELF` cases with a task-owned preload, each root a
scratch tree of symlinks plus ONE doctored file, run one at a time between two undoctored
controls (both 15 of 15):

| Doctor (one rule reversed) | Cases that failed | Message that fired |
| --- | --- | --- |
| widget always draws the list open | the 5 per-page cases, the block case | `listing none until clicked`; `shut: no mind map is drawn until the block is clicked` |
| widget does not reset on open/shut | the block case only | `it is shut again every time the panel opens` |
| widget does not refocus after the redraw | the block case only | `focus stays on the block through the redraw` |
| core keeps the rows, `hidden`, while shut | the 5 per-page cases, the block case, the phone case | as the first row; phone: `every row is a 44px target (smallest 0)` |
| core predicate reversed (`!m.unclear`) | the block, link, other-tab and escaping cases | `a click lists the mind maps whose IN PRO switch is on`; `the row for mind map 11` |
| core link without `?mm=<id>` | the block and link cases | `each a link to its mind map`; the link case timed out waiting for the detail |
| stylesheet without the block's 44px | the phone case only | `the IN PRO block is a 44px target (got 36.84375)` |

Every failure is an assertion except the one timeout, which is the symptom itself (the link
went nowhere). The block case asserts several claims and four doctors each fired a different
one of them. The always-open and hidden-rows sets overlap by design — both put rows in a shut
block — and differ only in the phone case. The three offline behaviours with no browser doctor
(singular count, kind label twin, totality) have only been seen passing.

**Full suite.** `node tests/run.js`: **all 36 suites passed**, 572 browser subtests (569 + 3),
46.9 minutes at load ~1.4–2.3, mains `1` at both ends, no suspend in the journal for the window,
HEAD `3cfa7ba` and the MD5 of every page, script, stylesheet and test file identical before and
after.

**By eye.** Screenshots of the panel with the block shut and open: Home in Night and Grit and
the Knowledge Record in Night at 1280×800, Progress in Grit and the Knowledge Record in Night at
390×844. A long name wraps inside the panel on a phone.

**Not covered.** Real touch hardware, print beyond the existing `#nts` rule, and contrast of
the red label was read by eye and not measured. A row opens the mind map's S&C tab, which does
not hold the IN PRO switch (NOTES, Proposal 20).

## 2026-11-13 — Storages → FILES: folders, notes and files, kept in Google Drive; highlights and page pins in the viewer

**What changed.** A FILES tab on `true-storage.html` (README, "The FILES tab"; rules in the new
`docs/contracts/files.md`): a fold-open tree and folder pages, `+` New note / New folder /
Upload, rename keeping the extension, delete prompts, hold-to-lift drags ported from SRCH →
DIRECTORY, image / PDF.js / Markdown / text viewers, Download and Share. A new slot field
`files` (27 fields; `schema.js` 10 → 11 on all five pages). Three new scripts, loaded only when
the tab opens: `files-core.js` (records and writers, pure), `file-store.js` (IndexedDB
`track_files_v1` and the Google Drive adapter), `files-view.js` (the UI, plain JS). New CDN
dependencies, approved in the plan and lazy: pdf.js 3.11.174 + worker, marked 12.0.2, DOMPurify
3.1.6 (cdnjs), Google Identity Services. Drive is **not switched on**: `CONFIG.clientId` is
empty until the user pastes the OAuth client id.

Then, the same day, the viewer's **highlights and named page pins** (a second approved plan):
a freehand highlighter on PDFs and images (`🖍`, four data colours, `⌫` with Undo; an Apple
Pencil always draws, a finger or mouse only with `🖍` on) and `📌 Pin page` / `Pins (n)` on a
PDF. They are optional item keys on the file's record (`highlights`, `pins`), so no new field,
schema change or migration; the file's bytes are never touched. `files-core.js` and
`files-view.js` went to `?v=2` (`FILES_SCRIPTS`). A new deliberate exclusion from "confirm
before deleting" — the eraser, with Undo in place of a prompt — makes nine
(`destructive-controls.md`, AGENTS.md). An uploaded `.md` that cannot be read is now reported
with the batch instead of rejecting it.

**Offline.** `tests/files-core.test.js`, 27 cases, run once: a structural case (no date code,
no id minting, no storage), types, names, the note cap, constructors, every writer (spread,
unknown keys kept, the very list for a no-op), a folder's children moving up (cycle-guarded),
refusals, moves and reorders; and 10 marks cases — appending a stroke and every refusal
(malformed, off a file, a repeated id, past the budget), the readers' totality, erase + Undo
restoring the list exactly and the last erase deleting the key, pins, marks riding through
rename / move / delete, `simplifyStroke` and `hitStroke`. `tests/file-store.test.js`, 13 cases,
run once, against a stubbed Drive `fetch`: chunking byte-exact, retry/backoff, cancel and
resume, an expired session, 308 without Range, 401, no token, an empty file, trash/rename/gone,
query quoting, download progress. `tests/schema.test.js` 68 → 71: the count 27, a pre-FILES slot
gaining `[]`, `files` riding through `normalizeSlot` with unknown keys and a file's
`highlights` / `pins`, and item validation.

**Browser.** 30 new cases. 21 `FILES …`: lazy loading (nothing on the other three tabs, the
other four pages referencing none of it, exactly four scripts on first open); tree and page;
New note writing only `files` with autosave and a sanitised Preview; rename; PNG/JPEG/PDF/.md
upload through the real file input, bytes in IndexedDB and not in `track_db`, every viewer,
after a reload too; every delete prompt's Cancel byte-identical; five drags by mouse and the
same five by touch on an 820×1180 iPad; refusals by both; the phone drawer and its edge
spring; another tab's write; and a stubbed Drive round trip (Connect, upload, Drive id written
back, Free up, download again, rename and trash as `PATCH`, no token stored). 9 `FILES marks …`
/ `FILES pins …`: a mouse stroke only with `🖍` on (a tap is none) writing only the record's
`highlights` key, the device copy's SHA-256 unchanged and no request at all; a pen
(`pointerType: 'pen'`) drawing with no tool, and on the iPad a finger scrolling with `🖍` off
(every touchmove left to the browser, `scrollTop` moved) and drawing without scrolling with it
on; a stroke's place on the page equal within 0.003 at 100 %, 200 % and after a reload; the
eraser asking nothing, Undo leaving `track_db` byte-identical, the last erase deleting the key;
a pin on page 2, the list's jump ("Page 2 of 2", the page at the pane's top), rename, a delete
whose Cancel is byte-identical and whose OK deletes the key; a PNG's frame, picture and layer
one 400×300 box with the stroke inside it; the delete prompt naming highlights and pins; another
tab's stroke and pin appearing without redrawing the page; and the phone toolbar wrapping with
the pins as a bottom sheet. Five existing field lists and the export → import round trip gained
`files` (with a marked file record); the Storages tab assertions gained FILES.

**Fail-first**, narrowed with a task-owned preload, in scratch trees of symlinks plus doctored
copies:

| Doctor | Case that failed | Message that fired |
| --- | --- | --- |
| `true-storage.html` loads `mm-tree-core.js` in `<head>` | the lazy-loading case | `multiverse fetched none of the FILES code` (actual: the script) |
| `remove()` writes before it asks | the delete case | `Cancel on a note: nothing written` |
| `withHighlight` stamps the file's `updatedAt` | the mouse-stroke case | `only \`highlights\` changed: not updatedAt, not the unknown key` |
| Undo re-adds erased strokes at the end | the eraser case | `Undo put back the very record: ids, points, order` |
| `deletePin` writes before it asks | the pins case | `Cancel leaves track_db byte-identical` |

The other cases are new-feature cases and have only been seen passing. Failures on first runs
that were the tests' own: a tap within the half second after a lift (swallowed by design, as
in DIRECTORY); the 404 of the sanitiser case's own `<img src=x>`; and a marks wait selector
that repeated the page selector, so it asked for page 1 inside page 1.

**Full suite.** `node tests/run.js` under `systemd-inhibit --what=sleep:idle`, on mains, 12:33:56 → 13:22:07 (48 minutes): **all 38 suites passed** — the four date suites identical under five timezones, seventeen offline suites once (`files-core` 27, `file-store` 13), then **602 of 602 browser subtests** (572 + the 30 FILES cases). The MD5 of every file in the tree (145) identical before and after; `/sys/power/suspend_stats/success` 8 before and after. Four cases that had timed out on CDP in an earlier, abandoned run on battery (the contention signature) passed. Also: `node --check` over every script, and `git diff --check` clean.

**Not covered.** The real Google sign-in and a real Drive (stubbed throughout); a real Apple
Pencil, palm rejection and the stylus touch cancel (CDP cannot send `touchType: 'stylus'`;
only the pen pointer path is driven); real iPad touch, Safari, the share sheet and
`navigator.storage.persist()`; a 100 MB file (the chunking is proven offline on 20 MiB); print.

## 2026-11-13 — FILES: the Google Drive client id filled in; no test may reach Google

**What changed.** `CONFIG.clientId` in `scripts/file-store.js` is now the Firebase project's
public OAuth Web client id ("Web client (auto created by Google Service)" of
`track-sync-2ee32`), supplied by the user, who set up the console side by hand: the Drive API
enabled, `https://furferfurfer.github.io` and `http://127.0.0.1:8765` as authorized JavaScript
origins, and the `drive.file` scope; the consent screen is External and In production, so no
test-user list applies. `file-store.js` went to `?v=2` (`FILES_SCRIPTS`). No secret was asked
for or stored.

With a real id, FILES preloads Google's sign-in the moment it opens, so the browser suite
would have called Google from every FILES case. `tests/browser.test.js`'s `open()` now installs
`NO_DRIVE` on every page: a setter on `window.TrackFileStore` that configures `clientId: ''` the
instant the script defines it, before the tab can mount. The stubbed-Drive case still sets its
own synthetic id. Product code carries no test switch.

**Fail-first.** The lazy-loading case was run with the real id and no guard, and **passed** —
it read `performance` entries the instant FILES mounted, before the preload's request finished
(TESTING-LESSONS). It gained a check after 1.5 s that counts `<script>` elements to
`accounts.google.com` as well as finished requests to Google; with no guard that check failed,
`no request to Google from a test page` (2 vs 0). With `NO_DRIVE` it passes, as do all 30
FILES cases (narrowed run) and `file-store.test.js` (13 of 13).

**Full suite.** Started 13:41 under `systemd-inhibit`, on mains, and **still running when this was committed** (the user had to leave; 48 of 602 browser subtests had passed, none failed). Its result is the next line of this entry once it ends; until that line exists, this change has been verified only by the narrowed runs above.

**That run is void.** The laptop suspended during it (`suspend_stats/success` 8 → 9); it ended
at 21:14 instead of about 14:30, with two cases red right after the sleep — `DOCUMENTATIONS: a
blank due day disables Save in the EDIT form too` on `CDP connection closed` and `SCOPE GUARD:
Progress still REFUSES the move Documentations drops` on a timeout. Re-run alone at once, both
passed. **A fresh full run** then went 21:15:22 → 22:05:01 (50 minutes, load ~2.5): **all 38
suites passed, 602 of 602 browser subtests**; no suspend (9 → 9), and the MD5 of every file in
the tree identical before and after.

**Not covered.** A real Google sign-in, upload, download, rename and trash: none has been run
from here, and whether the console changes took effect is unseen. The first real use on the
iPad and the laptop is the check.

## 2026-11-14 — A text block's file: Source Dump texts ↔ FILES, both ways; MULTIVERSE and SRCH hidden

**What changed.** A Source Dump text block may name ONE file or note from FILES in its
`fileId` (inside `sourceDumps`); one file may serve many blocks. New in `source-dump-core.js`
(`?v=2`): `fileIdOf`, `withBlockFile` (refuses a second file), `withoutBlockFile` (deletes the
key), `blocksForFile` (the read behind "Used in"). New in `files-core.js` (`?v=3`): `recordOf`,
`linkables`. `files-core.js` and `mm-tree-core.js` now load with the page in `sir-ks02.html` and
`true-storage.html` (rule 10 of the FILES contract changed on purpose); `FILES_SCRIPTS` is
`file-store.js?v=2` and `files-view.js?v=3`. `BlockFile` (a twin on both pages) draws `+ file`,
the chip and `×` under every text block — KS02's SOURCE DUMP leaf, S&C → SOURCE, S&C → BLOCKS
(chip only) and True Storage's SOURCE DUMP leaf. True Storage: the chip opens the file in place
(twin difference 4), `?file=<id>` opens one, FILES shows "Used in N text blocks" and a row
returns to SOURCE DUMP on that title with the card ringed. KS02 holds `files` read-only. True
Storage opens on SOURCE DUMP; MULTIVERSE and SRCH are hidden (`HIDDEN_VIEWS`), still opened by
`#multiverse` / `#tree`. The user's choices (2026-11-14): one file per text, many texts per
file, open "just the file", hide the two tabs.

**Offline.** `source-dump-core.test.js` gained 8 cases (41), `files-core.test.js` 3 (30), all
passing.

**Fail-first.** The five new browser cases could not exist before the feature, so each was
also run against a doctored scratch tree (`TRACK_TEST_ROOT`, symlinks plus two edited pages,
nothing doctored in the repository) with three planted mistakes. Each failed on its own
message: True Storage's link written from the React copy — `the title written elsewhere
survived: the write read the stored list`; KS02's unlink writing before it asks — `Cancel:
track_db byte-identical`; a tab tap keeping the old file request — `FILES at the top` timed
out. The other two new cases passed there, as they should (nothing they check was doctored).

**Changed cases.** The tabs case now asserts the header `SOURCE DUMP, FILES`, the phone bar
`sourcedump, files, home`, the page opening on SOURCE DUMP, and `#multiverse` / `#tree` still
opening theirs; three canvas cases open `#multiverse`; the PHONE bar list; the lazy-loading case
expects two injected scripts, `TrackFiles` present, KS02 loading `files-core.js` and the other
three pages none of it; PARITY seeds a linked, an unlinked and a dangling block. A narrowed run
(task-owned preload in the scratchpad) of the ten new and changed cases: 10 of 10.

**Full suite.** `node tests/run.js`, 09:26:20 → 10:16:17 (50 minutes, load ~2.2–2.6): **all 38
suites passed, 607 of 607 browser subtests** (602 + 5). Started on battery at 70% at the
user's choice and ended on mains; `suspend_stats/success` 10 → 10, so no sleep; the MD5 of
every script, page and test identical before and after; HEAD `1f05f33` at both ends.

**Not covered.** Real iPad touch on the chip and picker; a PDF opened from a chip with its bytes
only in Drive (the in-place case opens a note); two tabs linking at once (the refusal is proven
offline, not across tabs); the Storage editor's tag rows, which draw no chip.

## 2026-11-15 — The Schedule page: five tabs, a goal overview, a flat mind-map list; the goal tree hidden

**What changed.** `progress.html` is shown as **Schedule** and opens on the timeline (the user's
2026-11-15 request: "I want schedule to be the main character"). ONE table, `TABS`, draws the
header, a sub-tab strip and the phone bar: SCHEDULE · ★ CALENDAR · ● LEARN (MIND MAPS · MG) ·
▲ PROJECT (PROGRESSION · MILESTONES · QUEST) · ■ ACTIONS. `resolveView` reads the address once
(`DEFAULT_VIEW` `schedule`, `VIEW_ALIASES` `#goals` → `progress`, `HIDDEN_VIEWS` the goal tree);
the seven older view keys are unchanged. SCHEDULE and ★ CALENDAR are one `SchedulePanel` (`view`
prop) whose timeline is hidden, not replaced. New readers: `ProgressionOverview` (every goal, only
its sub-goals, each a link to Projects; `SubGoalProgress` is the goal panel's BY SUBGOAL drawing,
extracted) and `MindMapsPanel` over `learnLists`, the Schedule's ● Learn order and pins moved into
one function that the picker now calls too (`buildMMTree` and `MMTreeNode` are gone).
`GoalTabsPanel` takes `?goal=<id>`. `documentations.html`: `↗ Goal tree` and `edit ↗` on a goal's
page, both `progress.html?goal=<id>#progress`. Wording only: `index.html`, `true-storage.html`,
`scripts/note-to-self.js` (`?v=3`). `styles/styles.css` (`?v=27`): a rule that matched nothing
since the `TIMELINE | CALENDAR` group left the nav row, removed.

**Stored data.** None of it. No key was added, renamed, migrated or re-read differently; the two
new views and both new links write nothing, and a case asserts `track_db` byte-identical across
MIND MAPS. Nothing here needed a schema, import/export or sync check.

**A bug this fixed.** The old `TIMELINE | CALENDAR` switch REPLACED the timeline node, and the
mount-only Shift+wheel listener stayed on the dead one: after one look at the calendar the gesture
did nothing until a reload. `docs/contracts/appearance.md` already described this failure for the
phone pane; the desktop switch had it. The baseline `unmount` below is that bug, reintroduced.

**Code that was written and then deleted.** A hand-written restore of the timeline's `scrollTop`
after ★ CALENDAR. Its baseline (`no-restore`: the restore removed, nothing else) failed NOTHING —
headless Chrome keeps a hidden node's `scrollTop` — so the restore was unproven and came out. What
remains is the once-only scroll to 08:00 the first time the timeline is shown, which
`no-first-0800` does fail. The claim is Chrome's only (NOTES, Proposal 23); the page's older
comment beside `phoneScrollRef` says the opposite and was left alone.

**Fail-first.** Thirteen baselines, each ONE file with ONE rule reversed, in a scratch tree
(`TRACK_TEST_ROOT`; symlinks, `tests/` copied for real, nothing doctored in the repository; the
harness prints its root and refuses a byte-identical file). Each ran only its own group of cases
through a task-owned preload, and every failure below is the case's own assertion, not a timeout:

| Baseline (the rule reversed) | Failed | Message |
| --- | --- | --- |
| `unmount` — `key={schedView}` on the timeline wrapper | 2 of 3 ★ CALENDAR | `Shift+wheel still moves the week after the calendar — a listener left on an unmounted node moves nothing`; `the same hour is in view, not the top of the day` |
| `no-first-0800` — the first-shown scroll removed | 1 of 3 | `the same 08:00 a page opened on the Schedule shows` |
| `lastsub` — `lastSub` starts empty | 1 of 15 TABS | `back on QUEST, where ▲ PROJECT was left` |
| `default-view` — `DEFAULT_VIEW = 'progress'` | 2 of 15 | `no address at all opens the Schedule, which has no sub-tabs`; `#no-such-view`: `what schedule draws` |
| `no-alias` — `VIEW_ALIASES = []` | 1 of 15 | `#goals`: `what progress draws` |
| `all-children` — every child listed, not only sub-goals | 2 of 4 PROGRESSION | `a goal with no sub-goals says so`; `each sub-goal is a link to ITS page — a linked one to its original's` |
| `no-goal-href` — every link opens the top of Documentations | 1 of 4 | `each sub-goal is a link to ITS page — a linked one to its original's` |
| `raw-sessions` — MIND MAPS handed the stored sessions | 2 of 5 MIND MAPS | `Swimming is not under SIR DUE TODAY`; the order case |
| `stored-order` — the rest in stored order | 1 of 5 | `owed to Chapter one, then the review due today, then S4 before S2 before S1` |
| `late-amber` — a late milestone's row amber | 1 of 5 | `its gap is drawn in var(--color-danger), not amber` |
| `goal-ignored` — the tree ignores `?goal=` | 1 of 1 | `the tree opens on Pass the exam, which holds Practice — not on the first goal` |
| `old-tree-link` — `documentations.html` links `#goals` | 1 of 1 | `↗ Goal tree, and To learn's edit ↗, both name this goal` |
| `thin-subtabs` — no 44px minimum | 2 of 2 PHONE | `sub-tab "mindmaps" is 34px tall, under the 44px target`; the same for `progression` |

Twelve ran 17:40 → 17:52 and `late-amber` at 22:02 (its first `from` text occurred three times in
the page and the harness refused it). Every other case in each group passed its baseline, so no
failure set contains another's except `default-view`, whose two cases are the two ways of naming
no view. Not disjoint by design: `all-children` and `no-goal-href` share the links case, because a
task drawn as a sub-goal is also a wrong link.

**After the baselines, before the green run**, three served files changed: a comment in
`progress.html`, the dead rule and a comment in `styles.css`, and `?v=27` on the five pages. None
touches a reversed rule; the green run below is on the final tree.

**Changed cases.** Seven cases that clicked the `CALENDAR` button by its text now click
`[data-tab="calendar"]`; the phone nav case asserts the row's own last control (TASKS) is hit-tested
on screen in two rows, and that ★ CALENDAR is on the bar; twenty-odd goal-tree cases open
`#progress`, since no address no longer opens the tree; the phone Milestones case goes through
▲ PROJECT; the LOOP MIND MAPS case asserts every mind map of a parent loop is in the flat list.

**New cases: 30** (607 → 637): the page's name and tabs; thirteen addresses; a tab's remembered
sub-tab; three for ★ CALENDAR; four for PROGRESSION; five for MIND MAPS; the Projects ↔ tree link;
two phone sub-tab cases.

**Smoke.** Fourteen addresses (none, the eight views, `#learn`, `#project`, `#progress`, `#goals`,
`#nonsense`) at 1280px and at 390×844 with touch: 28 mounts, title `Schedule`, the right tab lit,
no page error. The suite's own `smoke:` cases for the five pages are in the green run.

**Green, on the final tree.** A narrowed run (the same task-owned preload) of the 30 new cases, the
six `smoke:` cases — all five pages mount with no page error, and an empty install — the eight
PHONE/PROGRESS cases and LOOP MIND MAPS, 22:09 → 22:15: **43 of 43**, plan `ran 43, skipped 594`.
The MD5 of every page, script, stylesheet and test was identical before and after, and
`suspend_stats/success` read 15 at both ends.

**Offline.** `node tests/run.js --offline`, 22:15: **all 37 offline suites passed** — the four date
suites under five timezones, seventeen once. No core module changed.

**Full suite, the next day (2026-11-16).** It could not run on 2026-11-15: the machine was on
battery, 55% at 22:02 and 42% at 22:15, the 13 minutes the checks above took. (It had also slept,
lid closed, 18:02 → 20:06 — after the first twelve baselines finished at 17:52 and before anything
else here ran.) `node tests/run.js`, 12:17:59 → 13:19:21 (61 minutes, load 2.9 at the start and
6.8 at the end): **all 38 suites passed, 637 of 637 browser subtests** (607 + 30), no case
failing or retried. On mains throughout; `suspend_stats/success` 16 → 16, so no sleep; HEAD
`98bf43a` at both ends.

**What that run was run against, which is not the working tree.** Another session was editing
the FILES scripts in the same working tree while this ran — `scripts/files-view.js` changed in the
minute the run was about to start — and a run against code that changes during it is not a run.
So the suite ran from a FROZEN COPY in a scratch directory: every tracked file from HEAD
`98bf43a`, then this change's 19 files from the working tree, real files and no symlinks, with
`tests/` in the copy and `TRACK_TEST_ROOT` naming it. A task-owned script proved the copy is
exactly "HEAD + this change" — the tracked files that differ from HEAD in it are those 19 and no
others, each byte-identical to the working tree's at the start — and the copy's manifest MD5 was
the same before and after. The run therefore says NOTHING about the other session's work, which
was left out (`scripts/files-core.js`, `scripts/files-view.js`, and by the end
`tests/files-core.test.js` and two contract files). By the end that session had also edited six
of the 19 files — `NOTES.md`, `README.md`, `docs/ARCHITECTURE.md`, `sir-ks02.html`,
`tests/browser.test.js`, `true-storage.html` — in FILES lines only (a diff of each against the
copy shows no Schedule line removed). The working tree as it now stands, both changes together,
has NOT been run by this entry: whoever lands second runs the suite again.

**Not covered.** Real touch hardware on the sub-tab strip; any browser but headless Chrome — in
particular the hour in view after ★ CALENDAR in Firefox or on an iPad; print; the live Firebase
project (nothing in this change reaches sync). Whether the goal tree holds a fifth edit Projects
lacks was not proven exhaustively (NOTES, Proposal 23).

## 2026-11-16 — FILES viewer: page rail and pad, the Pages panel, bookmarks, pin ranges, Find, text selection, a pen, ink on notes

**What changed.** The user asked for what two Notability screen recordings show (a 22-second
one of the side panel, a 7-second one of the full-screen grid), plus pin ranges typed as page
numbers, a finder limited to the list on screen, selectable typed text ("select is select then
i choose to copy or highlight"), writing on `.md` notes ("Pencil + highlighter on notes") and
an eraser for all of it. `scripts/files-view.js` (`?v=4`): `PdfView` rewritten around
`PageRail`, `PagesPanel`, `PdfThumb`, `PdfPage` (canvas + pdf.js text layer + finder boxes),
`PinDialog`; `useMarks` / `markTools` shared by PDFs, images and notes; `MarkLayer` listens on
the surface under it; `NotePaper`. `scripts/files-core.js` (`?v=4`), all additive: `PEN_COLORS`,
`RECTS_MAX`, `NOTE_PAGE_RATIO`, `markKind`, `pinEnd`, `bookmarksOf`, `markedPages`, `scopePages`,
`pageFromText`, `searchNorm`, `searchHits`, `lineRects`, `withPinEdited`, `withBookmark`,
`withoutBookmark`; `withHighlight` takes pen and text marks and acts on notes; `withPin` takes
`pageEnd`. Removed from the viewer: the `Pins (n)` dropdown and its phone bottom sheet — pins
are the panel's Outline.

**Stored data.** Three additions on a `files` record, each absent when empty, none migrated:
`highlights[].tool` (`'pen'` or `'text'`, with `rects` for text), `pins[].pageEnd`, `bookmarks`.
A record written before today reads exactly as it did. A cached copy of the older viewer
skips a mark whose `tool` it does not know (it was already total over malformed items) and its
writers keep it; it reads a ranged pin as its first page. Notes now carry `highlights`; no mark
writer touches a note's `text` or `updatedAt`.

**Changed cases** (`tests/browser.test.js`). `FILES pins: pin page 2 as "Results" …` reaches
the pin through ▦ Pages → Outline, expects the side panel to stay open after a jump, and reads
`1 pin` / `0 pins` from the panel. `FILES marks (phone): …` expects the full-screen panel
(covering the screen down to the tab bar, no expand button, closed by a jump and by Close) in
place of the bottom sheet. Before either was edited, a narrowed run of the 35 existing `FILES`
and `TEXT ↔ FILE` cases against the new viewer failed exactly these two and passed 33: the
marks, drag, upload, Drive-stub and link cases needed no change. The loader case expects
`files-view.js?v=4`; the KS02 source case `files-core.js?v=4`. `tests/files-core.test.js`:
the assertion that a note refuses a highlight now asserts that it takes one.

**New cases.** Twelve browser cases, over a six-page synthetic PDF with real text
(`FILES_PDF_TEXT`, built in the test; no personal file): the rail and pad (keys, typed digits,
Enter, Escape, a page the PDF lacks refused, nothing written); the pad on an iPad viewport
(read-only field, no focus) and a finger that starts on a line of text still scrolling;
bookmarks (only `bookmarks` written, one tap off with no prompt, last one deletes the key, the
Bookmarks list); a pin range (auto name, both refusals before any write, `pageEnd` stored,
the flag, ▤, the delete prompt naming the range, an edit to one page deleting `pageEnd`); Find
in All pages / Bookmarks / every pin / one pin's range with the per-page counts and the boxes
on the page; the scan message on a PDF with no text; text selection (Copy through a stubbed
clipboard, Highlight storing one `tool: 'text'` mark whose box is where the drag was, the
PDF's SHA-256 unchanged, the eraser and Undo); the pen (stroke, dot, pen swatches, the Notes
list, erase); thumbnails with marks and ribbons, the side panel staying open, the full-screen
grid closing on a jump; ink on a note (only `highlights` written, text and `updatedAt`
untouched, Edit shows none, eraser + Undo, the delete prompt); a note on a phone (flowing text
until a tool is on, then the sheet scaled to fit); the delete prompt counting pen strokes and
bookmarks. Eleven new `files-core` cases (41 in the suite) cover every new function, total
over junk input.

**Fail-first.** One defect was found by looking at a phone screenshot, not by a test: in the
full-screen panel the page's own top-centre handle (`#nts-toggle`, fixed, `z-index: 49`)
covered the middle of the Find box. Fixed by the header row's top padding; the phone case
gained "nothing covers the Find box" (`elementFromPoint` 3px inside the box's top centre). Against
a scratch tree of symlinks holding the one pre-fix `files-view.js` (`TRACK_TEST_ROOT`, never
in the repository) that case **failed** on exactly that assertion (`false !== true`); against
the repository it passes. The other new cases are for new behaviour and had no earlier code
to fail on; the two changed cases failed on the new viewer before they were edited (above).

**Full suite.** `node tests/run.js` on a frozen copy of the working tree (rsync without
`.git`; MD5 of all 95 pages, scripts, stylesheets and tests identical before and after),
12:33 → 13:36 on 2026-11-16, mains power, `suspend_stats/success` 16 at both ends: **all 38
suites passed, 649 of 649 browser subtests** (637 + 12). This is the first run of this change
together with the uncommitted Schedule-page change of 2026-11-15, whose own entry above was
waiting on a full run: the tree held both. 63 minutes, with another session's full run
overlapping for part of it. Two things changed after that copy was taken — the Find-box
padding and its assertion. On the final tree a narrowed run (a task-owned preload matching
`^FILES|TEXT ↔ FILE|^smoke`) passed **53 of 53**, 13:36 → 13:39, plan `ran 53, skipped 596`;
`node --check` passes on every script; `node tests/run.js --offline` passed all 37 offline
suites at 12:31, before the copy.

**A second full run, on the final tree, by another session.** `node tests/run.js` in the
repository itself, 12:55 → 13:56 on 2026-11-16 (60 min 51 s), mains power at both ends, no
suspend line in the journal for the window, HEAD `98bf43a` at both ends: **all 38 suites
passed, 649 of 649 browser subtests**, no `not ok` line in the log. So the Find-box padding and
its assertion, which the frozen copy above did not hold, have now been through a full run too.
MD5 of the 90 tracked and untracked files outside `World/`, before and after: every page,
script, stylesheet and test identical; three files differed — `AGENTS.md`,
`docs/TESTING-LESSONS.md` and this log, which the session above was writing during the run.
Load 3.7 at the start (its run overlapping) and 1.7 at the end.

**Looked at, not asserted.** Headless Chrome screenshots at 1280×900 (Grit and Night),
820×1180 and 390×844 with touch: the rail and pad, the side panel, the menu of lists, the
full-screen grid, the pin dialog, find boxes, a text highlight, pen marks, the note's sheet.
The rail and pad were moved to the middle of the right edge, and the panel's footer buttons
to the left, because the floating notes button covered them in the bottom-right corner.

**Not covered.** A real iPad, Safari and a real Apple Pencil (CDP has no stylus touch type):
Safari's selection handles and callout beside the Copy / Highlight bar, press-and-hold
selection, palm rejection on a note's sheet. A long real PDF (thumbnails and Find were run on
six pages). Thai text in Find and in selection. PDFs with rotated pages under the text layer
(the CSS for pdf.js's rotation attribute is in place and unexercised). `execCommand('copy')`
as the fallback when the Clipboard API refuses. The live Firebase project and Google Drive
(nothing here reaches either; the suite stubs Drive).

## 2026-11-17 — Note to self: milestone blocks; a text ↔ file link started from the file; Drive connecting by itself

**What was asked** (2026-11-16): "In files make the link of source also starts from the file
side, make the drive autoconnect when loading in, Extra feature I want is the hidden tab above
the screen: also show all active milestone each as one block to click to and it'll link to the
DOC PAGE". Then, to the plan: "no also late milestones" — read as *no late ones*, and said so;
the opposite reading is one line (NOTES, Proposal 20).

**Who built what.** GPT-6 Astra (Codex, no network in its sandbox) built the four core
modules and their offline cases from a written hand-off; Claude reviewed them, built the page
side, the browser cases, one further store rule (the expiry notice, below) and the documents.

- `scripts/milestone-core.js` (`?v=4`): `coversDay` (now the one date test, shared with
  `unreachedOn`), `coveringOn`, `workLabel`; `label` builds on `workLabel`.
- `scripts/note-to-self-core.js` (`?v=3`): `activeMilestones`, `milestonesHtml`,
  `milestoneHref`. `scripts/note-to-self.js` (`?v=4`): the Milestones section, between IN PRO
  and ★ Forced. `styles/styles.css` (`?v=28`): `.nts-ms`.
- `scripts/source-dump-core.js` (`?v=3`): `linkTargets`; `blocksForFile` derived from it.
  `true-storage.html`: `blockWords`, `linkTargets`, `linkFileToBlock`.
  `scripts/files-view.js` (`?v=5`): `UsedIn` gains `+ link to a text block` and its picker.
- `scripts/file-store.js` (`?v=3`): the token kept in `sessionStorage`
  (`track_drive_token_v1`), `autoConnect`, `overview().autoTap`, `disconnect`, per-request
  callbacks, `watchExpiry`. `files-view.js`: the mount-time `autoConnect`, the first-tap
  fallback, the sign-in fetched when not connected, Disconnect.

**Stored data.** No slot field added or changed and no migration. The link is the existing
`fileId` on a text block, written by the existing `withBlockFile` through `editDumps`. One
new browser key, `sessionStorage.track_drive_token_v1` — the first time the Drive token is
kept anywhere, a reversal of "the access token is never stored" that the request made
necessary; `docs/contracts/files.md` says how far it goes. Firebase's `setItem` patch acts
only on `track_db` in `localStorage`, so this key marks nothing pending and arms no upload.

**What Google's documentation says** (read 2026-11-16, token model of Google Identity
Services): the token flow is a popup; a user gesture is expected; there is no silent renewal;
`error_callback` reports `popup_failed_to_open`, `popup_closed` and `unknown`; nothing says
a blocked no-gesture popup always reports, and the callback may never come. Hence one
load-time attempt nobody waits on, a one-tap fallback, and no loop.

**Changed cases** (`tests/browser.test.js`). The two Note to self section-order assertions
expect `inpro, milestones, forced, quest`; the empty-workspace case also expects the *No
active milestone* line; the markup case adds a milestone whose title is the payload. The
loader case expects `file-store.js?v=3` and `files-view.js?v=5`.

**New cases.** Thirteen browser cases (662 in the suite): the milestone blocks on each of the
five pages (which four of six are drawn and in what order, the links, the wording, no button,
the stored bytes untouched); a block followed into Documentations → Projects from each page;
the blocks on a phone; `+ link` from a file (the list, the write over a fresh read with a
title another writer added surviving, `files` never written); the two refusals (a grey block,
and a block another writer linked meanwhile); and, against a stubbed Google sign-in that no
request leaves the machine for, Drive connecting on open with a reload asking nothing, the
blocked window and the one tap, Disconnect, and a kept pass running out with FILES open.
Offline: `milestone-core` 68 (+5), `note-to-self-core` 26 (+5), `source-dump-core` 44 (+3),
`file-store` 31 (+18).

**A defect the last case found.** Written to show that Google's sign-in is fetched when a kept
pass runs out, it timed out one step earlier: with FILES open and nobody tapping, the Drive
line went on reading *connected* after the pass had expired, because nothing redraws at that
moment. `watchExpiry` (one timer, cancelled when the pass is forgotten) now tells the store's
listeners; the case asserts the line changes with no tap.

**Fail-first.** All in scratch trees outside the repository (`TRACK_TEST_ROOT`, `tests/`
copied for real, and — new this time — the doctored file's own folder copied for real, since
a write through a symlinked `scripts/` would have doctored the repository). A control tree
with nothing reversed passed all 15 narrowed cases. Then, one rule each, 08:06 → 08:14:

| Reversed | Failed, and on what |
| --- | --- |
| late milestones listed too | the five per-page cases (the list of keys) and the phone case (six blocks, not four) |
| the link without its goal | the five per-page cases (the hrefs) and the follow case (Projects never opens the goal) |
| the empty line dropped | the empty-workspace case alone (`/No active milestone/`) |
| the link written from React's copy | both from-the-file cases (the other writer's title lost; the second link overwritten) |
| a taken block drawn as free | both (the list; the grey row) |
| the bar only when already used | both (no `+ link` on an unused file; no picker) |
| a new link not shown in Used in | the first alone |
| no `autoConnect` at mount | connect-on-open, the blocked window, Disconnect; the kept-pass case still passes |
| the first tap ignored | the blocked-window case alone |
| no Connect Drive exclusion | the blocked-window case alone (two requests for one tap) |
| no sign-in fetched after expiry | the kept-pass case alone |
| the pass not kept | connect-on-open and Disconnect |
| Disconnect leaving the kept copy | the Disconnect case alone |
| no expiry notice | the kept-pass case alone |

No baseline failed everything, and each message was the assertion that names the rule. The
offline expiry case failed four ways against four reversals (no watch on a new pass, none on
a kept one, no cancel on forget, no notice) behind a 31-of-31 control. Astra reported 38
doctored copies of its four modules failing as intended behind passing controls; those were
run in its sandbox and not repeated here. One rule was withdrawn for want of a baseline: a
`min-height: 44px` on a milestone block under `(pointer: coarse)` could not be made to fail,
since a block is three lines and 76px tall, so the rule was deleted rather than left unproven.

**Full suite.** `node tests/run.js` in the repository, 08:19:59 → 09:15:41 on 2026-11-17
(55 min 42 s): **all 38 suites passed, 662 of 662 browser subtests** (plan `1..662`, no
`not ok` line in the log). One MD5 over every page, script, stylesheet and test file was
identical before and after; HEAD `40233b3` at both ends; `suspend_stats/success` 18 at both
ends and no suspend or lid line in the journal for the window. It began on battery (59%) —
the user said to go ahead and charge later — and the charger went in near 08:30. Load 0.9 at
the start, 2.6 at the end. `node --check` passes on every script and `git diff --check` is
clean. Documents (this log, `AGENTS.md`, `docs/TESTING-LESSONS.md`) were written during and
after the run; no test reads them.

**Looked at, not asserted, and one change after the full run.** Headless Chrome screenshots
taken as the new cases closed their pages: the panel on Home at 390×844 with four milestone
blocks (the finished one struck through), the picker with its two grey rows and the refusal
message, and FILES connected. The last showed the ✓ of *connected ✓* wrapped onto a line of its
own beside the Disconnect link in the narrow sidebar; Disconnect now sits under the line
(`files-view.js`, markup only). That edit came after the full run above, so on the final tree
a narrowed run (a task-owned preload matching `^FILES|TEXT ↔ FILE|^smoke|^NOTE TO SELF`)
passed **81 of 81**, 13:31 → 13:36, plan `ran 81, skipped 581`. The machine slept 11:38 →
13:26, between the two runs and inside neither.

**Not covered.** The real Google window, on any device: whether Chrome on the laptop lets the
load-time window open, whether Safari on the iPad reports the blocked one, how it looks. A
real hour's expiry (the case uses a four-second pass). Two Google accounts. Real touch
hardware for the picker and the first-tap path. The live Firebase project. NOTES, Proposals
20 and 22, list what was left out on purpose.

## 2026-11-19 — FILES: the page you chose stays put; pins turned on in the Outline; full screen with a movable tool strip

**What the user asked (2026-11-18).** "when I chooses the page by outline and click x - it
came back to a random page which shouldn't happen. It should always be on the same page";
the Outline's pins on and off — "I click on the block of the pin the block will glow as on
and unglow as off … when I choose zero i show all but when I choose any pin to be on it only
shows them"; and "full screen view the file with tools on the side(movable)". The details
the user left open were Claude's to settle (the user: "that is not my decision"), stated in
the plan, which the user approved with "go". Astra (GPT-6 Astra, Codex CLI) reviewed the
plan read-only, built the five pure `files-core.js` helpers and their offline cases, and
reviewed the finished diff read-only (below); Claude built the viewer, the browser cases and
the docs.

**The cause, measured first.** On the pre-change viewer, a thumbnail chosen in `▦ Pages`
(page 10) and then `✕`: the pane widened, every page grew, `scrollTop` stayed, and page 10
ended **2,982 px below the pane's top** while the rail still read 10 (no scroll event fired
to correct it). The "random" page was whichever page that old `scrollTop` now landed in.

**Fail-first and doctored baselines** (all in scratch trees under the session scratchpad,
`scripts/` and `tests/` copied for real, the rest symlinked; nothing doctored in the
repository). The jump case failed on the pre-change `files-view.js` with that 2,982 px gap,
then passed on the fix. On the finished tree, an undoctored control ran the 11 new and
changed FILES cases: **11 of 11** passed. Seven doctored copies, one at a time, each failed
the claim it targets:

| Doctoring | Failed |
| --- | --- |
| the anchor restore removed | 5 cases, each on its own "still the page at the top" (gap 2,982; −553; −282; 6,837; 1,308) |
| a page's own shape left out of `geom` | the mixed-size case only (gap −553) |
| pins turned on filter nothing | the 6 cases that turn a pin on |
| Escape's two guards removed | "…and only the pad" |
| full screen above the toast (z 51) | "Undo is on top, where a finger can reach it" |
| the note's scale hold removed | the note keeps its place (sheet y 1,200 → 900) |
| the strip's save removed | "its place is kept on this device (null)" |

**One case that Chrome hid.** The mixed-page-size case (page 9 landscape, drawn after the
jump to 10) passed on the pre-change code: Chrome's own scroll anchoring corrected it. Other
engines need not, so the PDF scroller now sets `overflow-anchor: none` and the viewer's own
restore carries it; the `geom` doctoring above is what proves the case.

**Astra's final review, cut short.** Codex hit its usage limit before writing its answer
(161k tokens in); its progress notes named three defects, each confirmed in the code, fixed,
and given a case seen failing on a doctored copy of the FIXED file behind a 5-of-5 control:

| Defect | Doctoring | Failed |
| --- | --- | --- |
| At the very end of a PDF the rail names the last page but the anchor held the page at the top, so `✕` left page 12 half out of view with the rail on 11 — the user's own bug, on the last page | no end-of-scroll anchor | `{"rail":"11","whole":false}` |
| Escape with Note to self open over full screen closed both: the viewer listened on `document`, which hears a key before Note to self's `window` listener | listener back on `document` | "Escape closed Note to self" timed out |
| A browser full screen granted after `✕`, or after the file closed, stayed on | the late grant kept | `"browserFull":true` after `✕` |

A fourth note — a chosen pin wholly outside the PDF's pages — was checked and left: the
viewer then shows every page, and no writer can make such a pin today (the pin dialog
refuses a page the PDF does not have, and no writer replaces a file's bytes).

The first full run (11:22) was stopped at 11:33 for these fixes and counts for nothing. A
narrowed run of every FILES case after them caught one more thing a full run would have:
the loading case pins `files-core.js?v=4` in `sir-ks02.html`, bumped to 5 with the file.

**Offline.** `tests/files-core.test.js` 41 → 55 cases (Astra's), all passing.

**Full suite.** `node tests/run.js` in the repository, 11:34:56 → 12:31:08 on 2026-11-19
(56 min 12 s), started after Astra's three fixes and the `?v=5` pin: **all 38 suites passed,
671 of 671 browser subtests** (plan `1..671`, no `not ok` line in the log, no timeout or
`CDP connection closed` line). One MD5 over every page, script, stylesheet and test file
was `1c90df76…` before and after; HEAD `aa5d140` at both ends; `suspend_stats/success` 0 and
the charger in (`ACAD/online` 1) at both ends. The 15-minute load was ~1.8 at its end. The
19th is outside the month-end window, so the six timetable cases of NOTES Proposal 7 were
expected to pass and did. `node --check` passes on every script and `git diff --check` is
clean. This entry, `docs/TESTING-LESSONS.md` and the `AGENTS.md` totals were written after
the run; no test reads them.

**Looked at, not asserted.** Headless Chrome screenshots: two pins glowing with the counter
`Page 3 · 4 of 12 shown`; full screen at 1280×900 with `▦ Pages` open beside the page and
the strip on the left; the strip dragged to the right edge over a highlighted page; an image
full screen on the iPad viewport. They showed the panel's own footer button also read
`⤢ Full screen` (it opens the thumbnail grid), the same words as the new viewer button; it
now reads `⤢ Grid`. No case reads that label.

**Not covered.** A real iPad: iPadOS Safari's own full screen, the grip under a real finger
and Pencil (CDP sends a pen as a mouse event), the glow on its screen. A real long PDF. The
pin-edit budget bypass Astra found is recorded in NOTES, Proposal 22, not fixed.

## 2026-11-23 — The Schedule: ✎ notes on day-note and deadline blocks; ★ Forced's ＋ Add a block

**What the user asked (2026-11-22).** "in calendar type add block in schedule - also enable note
feature for all blocks", then "finish then commit and push then test run after that, if
something change then also push them". Claude's readings, stated in the reply: the "calendar
type" is the ★ kind (its tab is ★ CALENDAR), whose panel could only pick an existing note or
deadline while its Timetable tab could already add a block; "all blocks" is every block KIND,
in day view where the others have `✎` — the note and deadline blocks were the one kind
without it (a browser case's own comment said so). Week view still has `✎` on no block; NOTES
says so.

**Fail-first and doctored baselines** (scratch trees under the session scratchpad, `tests/`
copied for real, the rest symlinked; nothing doctored in the repository). Five new browser
cases. Against HEAD `edbc32c`'s `progress.html` all five failed, each on its own missing
control (`no element [data-block-notes-btn="n-ctl:b"]`, "the ✎ on the note block", "the add
form", "All has the bar") — the weak "control absent" kind, so two doctored copies of the
finished page followed, one at a time:

| Doctoring | Failed |
| --- | --- |
| `noteNewBlock` always writes `blockDuration` | "…with only the keys it has" only, on "an hour-long block inherits its length too" |
| `addPartNote` writes the note onto the ITEM | the NOTE-block and DEADLINE-block cases only, each on "the note is on the block's part", the message showing `notes` on the item |

The two failure sets are disjoint. The first run of the second doctoring timed out on a wait
for the right answer ("the note landing on the part"); both cases were rewritten to wait for
the write to land (`track_db` changing) and then assert, re-run against the doctored copy (both
failed on the assertion) and against the finished tree (6 of 6 passed, with the existing NOTE
tick case). Before the commit, a narrowed run of every `✎`, `＋ Add a block` and `TOUCH:` case —
25 subtests, plan `1..25` — passed.

**Commit and push.** `65597a2`. The first `git push` hung on SSH and then failed ("Please make
sure you have the correct access rights") although the user answered that it was done; a
second push went through (`edbc32c..65597a2`).

**Full suite.** `node tests/run.js` in the repository, 19:03:53 → 20:01:25 on 2026-11-23
(57 min 32 s): **all 38 suites passed, 676 of 676 browser subtests** (plan `1..676`, no
`not ok`, no timeout or `CDP connection closed` line). One MD5 over every tracked file was
`2d256fba…` (of the list) before and after; HEAD `65597a2` at both ends;
`suspend_stats/success` 4 at both ends. The charger was OUT when the run started and went in
at about 19:21 (`ACAD/online` 1 at 19:21 and at the end) — the run spans no suspend. The
15-minute load was ~2.3 at its end. The 23rd is outside the month-end window, so the six
timetable cases of NOTES Proposal 7 were expected to pass and did. `node --check` passes on
every script and `git diff --check` was clean. This entry, `docs/TESTING-LESSONS.md` and the
`AGENTS.md` totals were written after the run; no test reads them.

**Not covered.** A real finger on the new `✎` and its chips (synthesised touches only, the
standing gap); the look of the `＋ Add a block` form on a phone-width panel (not
screenshotted); week view, which has no `✎` by design.

## 2026-11-26 — Universal Search: 🔍 on all five pages, a directory of the five pages and their tabs, only Go → leaves

**What the user asked (2026-11-26).** After the council, "UNIVERSAL SEARCH - make sure it
doesn't make the website even slower and make me able to search in directory type way", "its
own interface of choosing (may be like directory folder) and also with a search bar", "make
sure I can choose the specifics before it transfer me to the page… a seperate '->'", "the
bigger parents always come first on top", and "search and click to go in that directory and
search again… until i hit the search button". Claude's readings: only `scripts/search.js`
loads with a page and the rest is fetched on the first open; a folder click goes IN, and only
Go → changes the page; "bigger parents" is depth in the directory. Then, the same evening: "put
the tabs and subtabs into the search too", "divided to 5 parts", the mind-map tree "completely
expanded to the last leaf" whose clicks move "THE SEARCH (which is not '->')", "these also
include DOC, source dump etc.", "if it's just sub tab I don't want to click just to show it".
Claude began coding mid-request; the user said "YO PLAN DON'T ACT ON IMPULSE"; Claude stopped,
posted a drafted tree with five decisions, and the user answered "approve do it". The decisions
are rules 16–18 of `docs/contracts/search.md`; the open follow-ups are NOTES Proposal 24.

**"No slower."** A scratch timing script (`perf.js`, the repository's CDP driver read-only, a
synthetic workspace) loaded each page and took the moment it was drawn (the Note to self tab
exists and `#root` has children). Median of 7 runs before (the repository) and 3 after (the
first build, frozen):

| Page | Before | After | Scripts |
| --- | --- | --- | --- |
| `index.html` | 94 ms | 62 ms | 18 → 19 |
| `progress.html` | 7790 ms | 7383 ms | 28 → 29 |
| `sir-ks02.html` | 2560 ms | 2470 ms | 30 → 31 |
| `documentations.html` | 1662 ms | 1542 ms | 29 → 30 |
| `true-storage.html` | 1037 ms | 936 ms | 30 → 31 |

Every "after" is lower: that is load noise between the two runs, not a speed-up. The claim is
no measurable cost: one more script per page (`search.js`, 4.6 KB), nothing else of search
until 🔍 opens. The redesign changed `search.js` only in its `PARTS` versions. The index
itself: 9,000+ synthetic entries build in 98.6–120.8 ms and one search takes 8.8–11.6 ms (three runs)
(the `search-core` large-workspace case, bounds 4000 / 400 ms against an accidental
quadratic).

**Fail-first, the first build** (doctored copies of the frozen tree in scratch folders, served
by `TRACK_TEST_ROOT`; nothing doctored in the repository; the browser search suite had 14
cases then):

| Doctoring | Failed, on |
| --- | --- |
| m1: `ensure()` at page load; no loop guard; no same-page reload | the five per-page cases ("the page loads search.js and nothing else of search"; `progress.html` on a CDP close during that eager load), the loop case, the same-page Go → case |
| m2: writes `track_search_last`; Escape ignores `defaultPrevented`; the notes button stays over the panel | the five per-page cases ("a READER: track_db byte-identical and no browser key added"), the keys case ("an Escape something else already handled leaves it open"), the phone case ("the notes button does not float over the open panel") |
| m3: closing hides the panel instead of removing it | the five per-page cases ("a closed panel keeps no DOM"), the keys case, the phone case |
| m4: a leaf click navigates | the flow case ("choosing a leaf does not move the page" — its first version failed only on a missing element, so it was strengthened and re-run), the loop case ("clicking it shows its details and does not go round again"), the phone case and the five per-page cases (on a missing element once the page had moved) |

**Fail-first, the approved redesign.** `tests/search-core.test.js`, 22 cases, each doctoring
against a copy of the test (scratch `mutc-*`):

| Doctoring | Failed, on |
| --- | --- |
| `progress.html`'s ■ ACTIONS renamed ■ TASKS | the drift guard only: "Schedule tabs — change PAGES…" |
| `link()` keeps a sub-tab as a level | 5 cases, among them "each heading, then what it shows, in the bar's order" |
| `walk()` follows "also" links like primary ones | 4 cases, among them "one below its mind map, not at KOLB's level" and "shown where it lives" |

`tests/search-browser.test.js`, 18 cases (scratch `mutv-*`):

| Doctoring | Failed, on |
| --- | --- |
| everything with something inside opens on a click | 6 cases: "a mind map is not drawn as a folder to go into", "Loop B's tree…" |
| no sub-tab headings | 2 cases: "what TIMELINE shows sits under its heading…" |
| a tree click navigates the page | 7 cases: "a leaf in the tree: the search moves to the folder it is in", "a sub-goal is gone into" |
| a crumb found again is not shown | 1 case: "clicking the found crumb shows it" |
| entering a hit appends its path to the crumbs | 1 case: "Loop A is climbed back to, not repeated" |

**Screenshots** (headless Chrome, synthetic data, desktop and phone width): the top level, the
MG tab's headings, a mind map's opened-out tree, and the tree on a phone, each compared with
the approved draft. The phone shot showed a tree row's date breaking mid-word; the name and
note now wrap as a pair (`.tsr-t-text`), re-shot.

**Full suite, three runs.** Another session was editing the repository all evening (a KS02
no-op-write fix, a Firebase banner suite, FILES pin budgets, injected clocks), so every run
was from a frozen copy, MD5 of the copy before and after.

1. The first build plus the other session's work as it then stood, 21:43:20 → 22:42:44:
   **all 40 suites passed, 677 of 677 browser subtests, 14 of 14 search subtests**; tree
   unchanged; `suspend_stats/success` 10 at both ends; charger in.
2. The finished work plus the whole shared tree as it stood at 23:03, 23:03:17 → 00:03:29:
   **3 of 41 suites failed** — `files-core` (2), the new Firebase banner suite (5) and
   `browser` (13 of 686) — while `search-core` (22) and Universal Search (18 of 18) passed.
   Every red case is one the other session added or rewrote in its uncommitted test files,
   waiting on code not yet in the tree (one expects `files-view.js?v=7` while the page loads
   `?v=6`). Not a result about search; recorded so it is not read as one.
3. HEAD `a84797f` plus only the search changes (the two search hunks of `sir-ks02.html` and
   of `tests/run.js`, nothing of the other session): 13:20:36 → 14:18:39 on 2026-11-27 (58 min 3 s): **all 40 suites passed, 676 of 676 browser
   subtests and 18 of 18 Universal Search subtests** (plans `1..676` and `1..18`, no `not ok`,
   no timeout or `CDP connection closed` line); `search-core` 22 of 22. One MD5 over every
   file of the copy was the same before and after; HEAD `a84797f` at both ends. An earlier
   start of this run, at 00:05, is void: the machine suspended at 00:38 on battery and the run
   hung; it was stopped and not counted. This time `suspend_stats/success` was 12 at both ends
   and no suspend is in the journal; the charger was out at the start and went in at 13:25
   (`upower`). The 15-minute load was ~1.9 at the start and ~1.7 at the end. The 27th is
   inside the month-end window, yet the six timetable cases of NOTES Proposal 7 passed.

`node --check` passes on every script; `git diff --check` is clean. This entry,
`docs/TESTING-LESSONS.md` and the `AGENTS.md` totals were written after the runs; no test
reads them.

**Not covered.** A real finger (synthesised touches only, the standing gap); the first open on
a real iPad, which fetches up to six files; the user's real workspace (synthetic data only);
a tab table that is not a literal in its page, which the drift guard cannot read, and the
count of KS02's inline tab tables, which it cannot tell from its other inline tables (NOTES
Proposal 24).

## 2026-11-27 — Local dates, FILES pins, Knowledge Record autosave and cloud conflicts

- Five Chrome cases reproduced the previous local-day errors in Kolb saves, SIR
  dates across a daylight-saving change, the MG week at New Year, the Schedule streak
  and both export filenames. All five passed on the changed pages. The calendar,
  schema and Note to self suites passed in all five test timezones.
- The pre-fix FILES writers accepted an edit and a rename one UTF-8 byte over the
  per-file marks limit. All 57 FILES core tests passed with the replacement pin
  counted once. Three Chrome cases reproduced the lost draft or missing inline error
  on the old viewer. The fixed viewer retained the name and page range after an
  over-budget edit, a missing pin and a quota refusal, and the retry cases saved.
- With an existing workspace, Chrome counted two writes on Knowledge Record mount
  and one on refresh before the fix. A real Kolb edit also lost a hidden source
  dump. The fixed page passed all three cases, including preserving a missing map
  and a newer value saved by another writer. The first edit fixture had an unlinked
  Kolb, so its Duplicate action did nothing. The reported pre-fix and fixed runs
  both used a Kolb linked to its mind map.
- Four synthetic cases with duplicate source-dump IDs failed before the shared
  writers excluded hidden self-parent records. All 48 source-dump core tests passed
  after the fix, covering inheritance, rename, section editing and descendant deletion.
- All four conflict tests failed against the old Firebase script and passed in Chrome
  with an in-memory cloud fixture. Previously Cancel could replace the cloud bytes.
  With the confirmation, Cancel preserves both copies, pending state and the upload
  hold. Confirm uploads the latest local edits. The device time is its last confirmed
  sync. Actual Firebase accounts and multi-device sync were outside this run.
- A separate smoke check on `127.0.0.1:8765` used a synthetic workspace and a
  temporary Chrome profile. Home listed the workspace, the other four pages
  rendered, and all five mounted the notes button and dismissed the signed-out
  Firebase overlay with Skip. The check saw no uncaught page errors and verified
  that its server stopped and its Chrome profile was removed.
- The first combined run caught a load-order regression on Schedule with legacy
  `startDate` deadlines. The startup migration called the shared day formatter
  before the page initialized its alias. The migration case failed at mount.
  With the alias initialized at the start of the page, the same case passed its
  first-load conversion and second-load byte equality checks in Chrome.
- The final `node tests/run.js` passed all 41 suites, including 685 main Chrome
  cases, four synthetic Firebase conflict cases and 18 search cases. There were
  zero failures, skips or cancellations. It ran 21:58–22:59 Bangkok time on
  November 27. The first subsequent kernel suspend was at 23:50. The SHA-256
  over the runnable files in the frozen copy was
  `2feb8365aa6f750a007e9de4b67f09e4c7ff43bb6bb20079d5ef7b54530425de`
  before and after, and each file matched the working tree at final review.
  All shared scripts passed syntax checks and `git diff --check` passed.

## 2026-11-30 — Compiled-page cache, pinned CDNs, the month-end test fix, safety copies, SIR in Note to self, the level chart, This week

All of it was built from the user's "do 1,2,3, 4 without a burden on my app,8" and "6 7 are very
good do it!". Every doctored baseline below was a scratch tree outside the repository
(`TRACK_TEST_ROOT`, or a copy of `scripts/` and `tests/` for an offline suite), run one at a
time behind an undoctored control.

- **Speed (`jsx-cache.js`).** The four speed and pins cases failed against the pre-change
  pages (`no loader`), and passed on an undoctored control. Five doctored loaders each failed
  the case written for them: no stored copy used (case 1), no source hash and no recipe check
  (case 2; a poisoned record of other source then ran, and the pins case after it timed out
  mounting for the same reason), and no `catch` and no open timeout (case 3, a broken
  `indexedDB.open`). Measured on repeat opens, headless: compile Schedule ~7.5–8.6 s → ~0.2 s,
  Knowledge Record ~2.5 → ~0.2 s, Documentations ~1.4 → ~0.15 s, Storages ~0.85 → ~0.15 s. The
  first open after a page changes still compiles.
- **Month-end timetable cases.** With the clock on 30 November, the six Home and Documentations
  twins (`HOME`/`DOCUMENTATIONS draws the same class…`, `…does not draw a day a class was
  removed from`, `…carries the detail in the block tooltip`) failed with the old
  `CLICK_CAL_DAY`, which matched a day number and so clicked this month's cell for a Monday in
  the next; 7 of 13 passed. With the helper finding `data-cal-day` and stepping one month
  forward when needed, 13 of 13 passed on the same day.
- **Safety copies.** Doctored: a copy taken on every load, not once a day (`actual: false` on
  the unchanged-day check); the prompt asked after the write; no *before restore* copy kept.
  Each failed its case; the real script passed both. The Cancel path was asserted byte-identical
  for `track_db` and the `localStorage` key set.
- **SIR in Note to self.** Offline, against doctored `note-to-self-core.js` copies: done
  reviews counted as open, every open review listed rather than the earliest, future reviews
  listed, and `liveSessions` bypassed — each failed one or more of the six `sirReviews` /
  `sirHtml` cases — and the committed module (HEAD), which failed all six and the module
  surface. In those partial trees `mmKindLabel` also failed, only because it reads
  `sir-ks02.html`, which the tree did not hold. The browser case failed against the committed
  `note-to-self.js`, which has no SIR section.
- **review-core.** Offline, doctored: a revert counted as an active day (2 cases failed),
  a missing level joined across rather than breaking the line (1), a skipped review counted as
  missed (1). Removing `targetFor` from `levelWaypoints` failed nothing: for every stored shape
  the suite holds it is equivalent, which the case header now says.
- **This week.** A doctored Home starting the week on Sunday failed (`actual: 'Sun'`).
- **Level chart colour — NOT enforced.** A doctored chart painting `fill="var(…)"` as an
  attribute passed: Chrome 157 resolves `var()` in SVG presentation attributes. The rule stays
  in `appearance.md`; the gap is NOTES Proposal 25 and `TESTING-LESSONS.md`.
- **Looked at, not only asserted.** Screenshots at 1280 and 390 px of This week, the Safety
  copies list and an MG card's chart. Two defects found and fixed that the cases did not
  catch: the chart sat beside `+ schedule` and its 8 px labels were unreadable on a phone (it
  now runs under the row at the card's width, capped at 480 px, with 11 px labels), and a copy
  with one page read "1 pages". Home at 1280 px scrolls 8 px sideways; that is the existing
  full-bleed calendar and Quest panels (`calc(50% - 50vw)` counts the scrollbar), copied by
  This week, not new.
- **Before the full run**, on the final code: all 39 offline suites (four of them swept over
  five timezones), 74 existing browser cases on the ground this work touched (smoke, every
  Note to self case, MG tab, every Home case, import/export, theme contrast, accent), and the
  five new browser cases plus the MG tab pair after the chart moved.
- **The full run.** `node tests/run.js` from a frozen copy passed **all 42 suites**: the four
  swept suites in five timezones, nineteen offline suites once, 4 Firebase conflict cases,
  **694 of 694 main browser cases** (685 before, plus the four speed and pins cases and the five
  new ones) and 18 of 18 search cases — 0 failed, skipped, cancelled or todo. It ran
  00:00:33–00:16:45 Bangkok time on 1 December, started after midnight on purpose because
  `TODAY` is fixed at load. The laptop was on battery; the journal shows no suspend in that
  window. The frozen copy's runnable files matched the working tree before and after. All
  shared scripts passed `node --check`, and `git diff --check` was clean.
- **Not verified:** real touch hardware, a real phone's IndexedDB eviction under storage
  pressure, a second browser engine (Safari's `CompressionStream` and IndexedDB were not run),
  the live Firebase project syncing a restored copy, and print output.

## 2026-12-04 — Search shows Kolbs and MG only for the mind map clicked; same-page links followed in place

Two user requests. 2026-12-01, an annotated screenshot of the search panel: "Don't need this on
overall of MM — I need it only appear on clicking a MM". 2026-12-04: "in both upper tab and search
when I'm already on the page of web and click on things in the same page can you just take me
there not reload again" — the "upper tab" read as Note to self's `⌄` (stated in the plan, which
the user approved with "yes go").

- **What changed.** `search-view.js` `treeHtml` draws a Kolb or MG change only under the mind map
  the tree is OF (`OWN_ONLY`). New `scripts/page-nav.js` (`TrackPageNav.go` / `handle`), loaded in
  the `<head>` of all five pages: a same-path link replaces the address and hands it to the
  page's handler; no handler, `false` or a throw reloads as before. Note to self and search's
  Go → both call it. Handlers: the Schedule (`openView` + a `scheduleLink` state with a counter
  SchedulePanel's `linkSeq` effect applies; says no to `?goal=`), the Knowledge Record
  (`goToView` + `openDumpLink` / `openMmLink`, now the ONE reading its load effects use too),
  Documentations (`_deepLink*` + `openGoal` / `openPage`), Storages (`goToView` +
  `openAddressLinks`, shared with its mount effect), Home (ids `home-workspaces`,
  `home-calendar`, `home-quest` on its sections, which search's section rows now link to).
  `?v=`: `search.js` 5, `search-core.js` 4, `search-view.js` 4, `note-to-self.js` 6,
  `page-nav.js` 1. Nothing writes; no slot field or key.
- **Fail-first, search.** The changed tree case (`tests/search-browser.test.js`, Chemistry's tree
  without Alkanes' Kolb and MG, then a click on Alkanes listing them) run against HEAD's
  `search-view.js` in a scratch tree (`TRACK_TEST_ROOT`): failed with exactly the two extra rows
  `'      Kolb · 2026-03-05'`, `'      MG · slow down at the start'`. The phone case's
  `tree.rows.length >= 9` then failed on the fixed code (8 rows, every one 44 px): the floor was
  lowered to 8 with a comment, not a regression.
- **Fail-first, same-page links.** `tests/page-nav-browser.test.js` (9 cases) run against a
  snapshot of the five pages and four scripts taken just before the change: all 9 failed. Cases
  1–7 with "… — WITHOUT a reload" (the `window` marker gone), case 8 (Home) on the missing
  `#home-quest`, case 9 (the safety net) because `TrackPageNav` did not exist — that case pins the
  new fallback and cannot fail for an old-behaviour reason. Three of the first run's failures on
  the NEW code were the test's own signals, found by a debug script and fixed in the test:
  Documentations sets `document.title` only for printing (now the editor's title input), Storages
  marks no tab while a storage is open (`!current && view===v`, as on a fresh load), and Home's
  `scroll-behavior: smooth` was still travelling when read (now `waitFor`). A Note to self
  caution row is `data-nts-caution`, not `data-nts-due`.
- **Existing cases flipped**: search's "a Go → to the page it is on reloads there" and the browser
  suite's Note to self same-page case now assert the marker survives. `search-core.test.js`'s
  drift guard checks each Home section's link and that its id is on the page.
- **The full run.** `node tests/run.js` in the working tree passed **all 43 suites**: four swept
  in five timezones, twenty offline once (`search-core` 22), 4 of 4 Firebase conflict cases,
  **694 of 694 main browser cases**, 18 of 18 search and 9 of 9 same-page — 0 failed, cancelled,
  skipped or todo (plan counts read: `1..4`, `1..694`, `1..18`, `1..9`). 16:32:38–16:48:47
  Bangkok time, on the charger; the journal shows no suspend in that window; the md5 of every
  `.html`, `.js` and `.css` outside `World/` and `.git` was identical before and after. No other
  session had edited the tree since 2026-12-01 00:17. All scripts and tests passed
  `node --check`; `git diff --check` was clean.
- **Not verified:** a real iPad or phone (the touch path of a Note to self tap), Safari, the Back
  button after an in-place link beyond reading the code (the address is replaced, so Back leaves
  the page — NOTES Proposal 24), and a jump while a Documentations page has an unsaved edit in
  flight (each page's own setters are used, the same as its sidebar click, but no case types and
  then jumps).

## 2026-12-12 — Kolb step 4: "Experiment" becomes Prediction, the latest prediction under the MG focus

The user's request: "in ALL kolb or any thing that is based on kolb change "experiment" to
"Prediction" including all the past and previous kolb and future ones and the format too AND
rearrange Prediction to go UNDER MG focus". A plan was shown first and approved with "go". Two
readings were stated in it: the stored keys keep their names (the word is drawn, so every past
Kolb shows the new one), and "under MG focus" means the step-4 box labelled MG FOCUS comes first
with LATEST PREDICTION under it.

- **What changed.** Every on-screen "Experiment" on a Kolb surface now says Prediction:
  `kolb-core.js` `STEPS[3].title` and the `experiments` field's `label` / `short` (so the notes
  widget's Kolbs tab and search's Kolb fields follow); `search-core.js`'s MG-change field;
  `sir-ks02.html`'s Kolb form (step title, 4.1 label, the hint now "List your predictions —
  solutions / actions to test..."), its MM panel's MG history and KOLB HISTORY cards, MG →
  TIMELINE's pinned card, and the KOLB tab's edit view. Step 4's two boxes swapped in KS02 and
  in the widget, with hooks `data-kolb-context` and `data-nw-kolb-context` (`mg`, `prediction`).
  No stored key, writer or id changed (`experiments`, an MG change's `experiment`,
  `latestExperiment` all keep their names). `?v=`: `kolb-core.js` 2, `notes-widget.js` 9,
  `search.js` 6, `search-core.js` 5.
- **New cases.** Browser: `KOLBS: step 4 says Prediction, and shows the MG focus with the latest
  prediction under it`; `PREDICTION: the Kolb form puts the latest prediction under the MG focus,
  and a saved Kolb and its MG change say Prediction`; `PREDICTION: editing a saved Kolb on the
  KOLB tab says Prediction`. Offline: `search-core`'s `a Kolb's step-4 answer and its MG change's
  copy are both found as Prediction`.
- **Fail-first**, five scratch trees (`TRACK_TEST_ROOT`, `tests/` copied, the doctored file's
  folder copied, each byte-different from the repository in that one file), the three browser
  cases run alone through a task-owned preload that proxies the `TestContext`:
  D1 KS02's boxes back in the old order — only the KS02 form case failed, on "the MG focus
  first, the latest prediction under it". D2 the widget's order reversed — only the widget case,
  same message. D3 `kolb-core.js`'s words back to Experiment — the widget case (on the step
  title) and the offline search case; both KS02 cases passed (KS02 spells its own labels). D4
  KS02's own labels back to EXPERIMENT, order kept — both KS02 cases (the box tuple's label, and
  `/STEP 4 — PREDICTION & MG/`); the widget case passed. D5 `search-core.js`'s MG-change label
  back — only the offline search case. The real tree passed all four.
- **The full run.** `node tests/run.js` in the working tree passed **all 43 suites**: four swept
  in five timezones, nineteen offline once (`search-core` 23), 4 of 4 Firebase conflict cases,
  **697 of 697 main browser cases**, 18 of 18 search and 9 of 9 same-page — 0 failed, cancelled,
  skipped or todo (plan counts read: `1..4`, `1..697`, `1..18`, `1..9`, `search-core` `1..23`).
  17:28–17:44 Bangkok time, on the charger (watched throughout), no suspend in the journal; the
  md5 of every `.html`, script, style and test file was identical before and after, HEAD
  `60024ef` at both ends. All scripts passed `node --check`; `git diff --check` was clean.
- **Not verified:** a real iPad or phone, Safari, MG → TIMELINE's pinned card in a browser (it
  needs a hover or pin on the timeline; changed by code and checked by reading only).

## 2026-12-15 — Duplicated sub-goals: one sub-goal under several goals, with a head

The user's request: "link subgoals in ultimate goals allowing subgoal to be duplicated for the
organization's sake but those duplicates are linked with a clear head, all duplicates are still
equally editable". A duplicate is the linked sub-goal Progress already stored; nothing migrated.
Rules in `docs/contracts/documentations.md`; the record in README and NOTES, Proposal 26.

- **Offline.** `goal-core.test.js` 96 of 96: seven new cases for `copiesOf`, `copyTargets`,
  `makeHead` (swap, undo, five refusals), `deleteGoalPlacement` (hand-over, an ultimate goal
  handed to a sub-goal place, and equal to `deleteNode` with no duplicate). The first run failed
  three cases on the test fixture itself (links built without the preserved unknown keys, and an
  `isSubGoal: undefined` compared with an absent key); fixed in the test, not the module.
- **Browser, six `DUPLICATES:` cases**, each run against a doctored copy in a scratch tree
  (top-level symlinks plus the one copied file; `scripts/` copied for real when the file was in
  it; the tree's repository files md5-identical afterwards). A `remove this duplicate` that
  deletes the record — only the remove case failed. The picker without its fresh re-check — only
  the other-tab case. `deleteGoalPlacement` as a plain delete — only the hand-over case.
  `openGoal` dropping the place — the three cases that open a duplicate (duplicate-to, make-head,
  remove), as designed: they share the place. PROGRESSION never seeing a duplicate — only its case.
  `makeHead` a no-op — only the make-head case. The directory row dropping its place — only the
  make-head case, where that row is clicked. The real tree passed all six.
- **Screens, inspected by eye** (scratch harness, synthetic seed, headless Chrome): before — a
  linked sub-goal drawn as a `↗` box in the sidebar, opening its head's path, and PROGRESSION
  listing it under both goals unmarked; after — `head` / `duplicate` labels, the places panel, the
  picker, and the delete line's wording, at 1440×900 and 390×844, Grit and Night, no page errors.
  One fix from the first look: PROGRESSION's label first sat at the row's end and shortened that
  row's bar; it now sits beside the title.
- **The full run.** `node tests/run.js` passed **all 43 suites**, 703 of 703 main browser cases,
  0 failed, cancelled, skipped or todo; 16:42–16:58 Bangkok time on the charger, no suspend in the
  journal, every `.html`, `.js` and `.css` outside `World/` md5-identical before and after, HEAD
  `a59de9b` at both ends. All scripts passed `node --check`; `git diff --check` was clean.
- **Not verified:** real touch hardware, Safari, the live Firebase project; the hidden goal
  tree's own delete of a head (unchanged, still `deleteNode` — NOTES, Proposal 26).

## 2026-12-15 (evening) — Duplicated sub-goals: `＋ link` replaces `⧉ duplicate to…`

The user, on seeing the feature: "just use link as a plus button". A duplicate is now made from
the place it goes — `＋ link` beside `＋ sub-goal` on every goal's page — instead of pushed from
the sub-goal's own page. New `goal-core.js` reader `linkSources` (`copyTargets` asked from the
place); `goal-core.js?v=3`. The earlier entry above stays as it was recorded.

- **Offline.** `goal-core.test.js` 97 of 97. The new case first failed on its own expectation:
  it offered gym under Theory, but gym holds a duplicate of Theory, so that link would loop;
  the module was right and the expectation was corrected. The case also asserts that
  `linkSources` and `copyTargets` agree for every place × sub-goal pair of its fixture. Against
  a doctored `linkSources` offering every sub-goal (scratch tree, `scripts/` and `tests/`
  copied for real), only that case failed.
- **Browser.** The two cases that drove `⧉ duplicate to…` now drive `＋ link`; the other four
  are unchanged. Doctored copies: the pick without its fresh re-check, and `linkSources`
  offering every sub-goal — each failed only the `＋ link … refuses a pick linked here in another
  tab` case (one fails its byte-identical step, the other its offered list; read from the code,
  not from the failure messages). All 32 `PROJECTS:` and 6 `DUPLICATES:` cases passed on the
  real tree.
- **Screens, inspected by eye:** the plus row with `＋ link` and its open list, at 1440×900 and
  390×844, no page errors. One fix: the long "remove from here — …" line was centred on a phone;
  it is left-aligned now.
- **The full run.** `node tests/run.js` passed **all 43 suites**, 703 of 703 main browser cases,
  0 failed, cancelled, skipped or todo; 21:06–21:23 Bangkok time on the charger, no suspend in the
  journal, every `.html`, `.js` and `.css` outside `World/` md5-identical before and after, HEAD
  `a59de9b` at both ends. All scripts passed `node --check`; `git diff --check` was clean.
- **Not verified:** real touch hardware, Safari, the live Firebase project.

## 2026-12-18 — Integrated mind maps, protected root and leaf subgoal links

- **Before implementation**, the tree cases allowed the proposed parent of the heading
  and the forbidden subtree, returning no refusal where the tests expected `root` and
  `kind`. The new helpers were absent. Note to self printed lowercase `integrated`.
  After the change all 55 tree cases and 32 Note to self cases passed. A separate
  deterministic check tried 40,000 graph edits on synthetic maps and checked the
  resulting paths, types, root, input immutability and unknown fields after each edit.
- **Browser checks.** The focused run passed all 14 selected cases after the canvas case
  switched tabs with KS03 on the reloaded page. A further smoke check with a real CDP
  right-click found that releasing the mouse opened the map and dismissed Duplicate.
  The new case failed on a pre-fix copy at “right-click must leave the map on the canvas”.
  It then passed with a direct child copy that retained its link and an unknown field,
  the original still nested and a left-click opening that original. The export/import
  case compared the complete map list and matched the link to the imported leaf id.
- **Two tabs.** Home switched between two synthetic workspaces while the Knowledge
  Record stayed open. Viewing either inserted no MM. Each new map used its own heading
  and leaf, skipping a stale position and dangling parent id. A return and reload
  retained the links. Note to self showed the IN PRO map as Integrated on Home.
  A separate refresh check turned a leaf into a parent and back. The unavailable
  link kept its id and reopened when the subgoal became a leaf again.
- **Screens and smoke.** On loopback port 8766 (8765 occupied), Home and all four React
  pages rendered, Firebase reached signed-out Skip, the notes widget mounted and the
  console had no page errors. Schedule listed the study maps and omitted the heading.
  Checked keyboard opening and mouse and emulated touch in Chrome. Inspected the
  creation form, SRCH, Multiverse and details on desktop and phone. A bilingual title
  clipped in a closed select, so the saved choice now wraps as a Projects link. Checked
  the final link at 1440, 390 and 320 CSS pixels and layout on tablet and in landscape.
- **Run history.** The first full run overlapped the right-click fix and failed the FILES
  strip position assertion. That failure reproduced on the pre-Integrated tree with
  `y: 1`. The same isolated test passed with the separate Canvas updates. An interrupted
  run stopped at main browser case 218. Neither run is counted as the final suite.
- **Final run.** `node tests/run.js` passed all 44 suites on a frozen copy of the
  workspace, 10:24–10:42 Bangkok time. The browser plans were 4 synthetic Firebase
  conflict cases, 718 main cases (including all 7 Integrated cases and the FILES
  grip), 18 Universal Search and 9 same-page cases. Zero failed, skipped, cancelled
  or todo. All 85 checked files matched the workspace before and after the run.
  HEAD stayed at `a59de9b` and the journal showed no suspend. `node --check` passed
  for every shared script and the changed tests. `git diff --check` was clean.
- **Not covered.** Physical touch hardware, Safari and live Firebase sync.

## 2026-12-19 — FILES Canvas, shared notebook tools and exports

- **Round trips.** Five Canvas core cases covered the 64 combinations of the six
  visibility switches, native and PDF byte offsets, invalid packages, partial erasure,
  locked items and stale revision checks. Eight browser cases exercised a new notebook,
  page order, text and pictures, the fixed-width pen, Undo and Redo, cancellation,
  a refused save followed by Retry, PDF and native reimport with further editing,
  PNG and JPEG decoding and overlays on a PDF, an image and a note. Original PDF
  and image hashes stayed equal. The note kept its text.
- **Reproduced and fixed.** Initially six buttons fell outside the full-screen PDF
  window. With two columns the 777 px strip left too little vertical travel and the
  grip test saved `y: 1`. A compact three-column layout measured 468 px in the same
  1280 × 900 window and retained the dragged position on reopening. Separate failing
  cases caught a locked stroke that could not be tapped to unlock, a thumbnail label
  outside its button with controls under the floating notes button, and an empty
  Markdown preview that blocked ink export. All eight Canvas and all four full-screen
  cases passed together after the fixes.
- **Inspected outputs.** A synthetic timetable on lined paper had a locked picture,
  one highlighted row, a red arrow drawn with varying stylus force and English and
  Thai text. The pen stored a constant width. A second tab reopened both sheets and
  read a later edit. Poppler reported A4 at 595.276 × 841.89 points. Extracting the
  filtered PDF's attachment found only the picture and highlight. Its flattened
  counterpart had no attachment and rendered pixel-identically. PDF.js also rendered
  a two-page export at the source dimensions and read its attachment.
- **Smoke and layouts.** A loopback check on port 8765 opened Home and the four
  React pages with synthetic records and Drive disabled. All five rendered, the notes
  widget mounted, Firebase was signed out and no page errors appeared. Inspected the
  toolbox, pages, export, Grit and Night on desktop and emulated mobile. The page
  controls cleared the floating buttons at 320, 390, 820, 1024 and 1340 CSS pixels.
- **Suite evidence.** The initial full run failed the grip assertion. The December 18
  full run recorded above included the corrected FILES code and Canvas cases. All
  44 suites passed, with browser plans of 4, 718, 18 and 9. After recovery on December
  19, no page, runtime script, style or test file had a modification time after that
  run began. A fresh `node tests/run.js --offline` passed all 40 suites. Direct
  execution of `node tests/canvas-core.test.js` passed all five cases. Shared scripts
  and changed tests passed syntax checks. `git diff --check` was clean.
- **Not exercised.** Real Apple Pencil and palm rejection, Safari, the camera and
  system share sheet, print quality, live Drive and Firebase, and sustained editing
  of large photo-heavy notebooks across devices.

## 2026-12-26 — Duplicated sub-goals, tested again on the live version

The feature of 2026-12-15 was finished but never published. The pushes of 2026-12-18 and 2026-12-19 left
it out on purpose, so it had never run together with Integrated mind maps and the FILES Canvas.

- **What ran.** A copy of `207cfe9`, the live version, plus only this feature's five files:
  `documentations.html`, `progress.html`, `scripts/goal-core.js`, `tests/browser.test.js` and
  `tests/goal-core.test.js`. No other chat's work and nothing from `World/`.
- **Result.** `node tests/run.js` passed all 44 suites, 11:04–11:21 Bangkok time on the charger, with
  browser plans of 4, 718, 18 and 9. Nothing failed, was cancelled or skipped. Every file in
  the copy was md5-identical before and after. All scripts passed `node --check`.
- **Screens, inspected by eye** at 1440×900, 820×1180 and 390×844 with made-up goals, the last two as touch
  screens: `＋ link` with its list, then the linked sub-goal's page with its places. No page errors. On touch
  a goal in the sidebar opens on the second tap, as before this feature.
- **Going back is safe.** In a scratch script with made-up goals, `207cfe9` alone opened goals that this feature had
  linked and whose head it had swapped. Both pages drew them with no page errors and nothing was lost.
  `progress.html#progress` added only empty `children`, `toLearn`, `milestones` and `mmTargets`, which it already
  does to any node without them. After that, the duplicate was still marked and swapping the head back worked.
- **Not verified.** Real touch hardware, Safari and the live Firebase project.

## 2026-12-26 — Editing an old Kolb no longer changes its mind map's level

Found on 2026-12-25 during research for World and approved by the user on 2026-12-26 (“approved the
solution to the two problems”). `withKolbEdit` put any edited Kolb's level on its mind map, as the page's
original code did, so fixing a typo in an old Kolb took the `LV` badge back to that day. It also undid a level
chosen by hand, and could reopen a milestone that asks for a level. The notes widget saves while you type,
so there one letter was enough.

- **The rule now** is `leadsLevel` in `kolb-core.js` (`docs/contracts/milestones-mindmaps.md`). An edit that
  leaves a Kolb on its mind map moves the level only when it changed that Kolb's level and no newer Kolb
  there has one. A Kolb **moved** onto a mind map still brings its level, the user's answer of 2026-10-13.
- **Seen failing first.** With `ba975b9`'s `kolb-core.js`, five of the 38 offline cases failed on the wrong level
  itself (2 for 3, 7 for 3, 3 for 9, 4 for 6, and the case list pinned against the original). Both new browser
  cases failed on 3 for 6, the widget's and the KOLB tab's, beside a passing control.
- **Every part of the rule is needed.** Five doctored copies, one condition reversed in each: “the level changed”
  failed the hand-chosen level, “no newer Kolb” failed the corrected old level and the two Kolbs of one day,
  “has a level” and “on this mind map” each failed the newest-with-a-level case, and asking the rule for moves
  too failed the move and two older cases. The first version of the move case did not catch that last one, because
  it changed the level in the same edit. It now moves a Kolb that already has its level.
- **What ran.** A copy of `ba975b9`, the live version, plus this change only: no other chat's work and nothing
  from `World/`. All 44 suites passed: the 40 offline ones, 720 main browser cases (two
  new) run as two halves at the same time, 4 Firebase conflict cases, 18 search and 9 same-page. Every file in the
  copy was md5-identical before and after. In the halves one case failed first, `JOURNEY: read only, and only a
  turned sheet moves it`: one wheel gesture turned two pages while another chat's job kept the laptop's load at
  12 to 16. This change doesn't touch that part. Alone it passed three times out of three, and on `ba975b9` too.
- **Going back is safe.** In a scratch script with made-up records, the KOLB tab's edit view fixed a typo in the older
  of two Kolbs. On `ba975b9` the mind map's `rating` also went from 6 to 3. With the fix the Kolb's text was the only
  difference in `track_db`, and a screenshot showed `LV 6`. `ba975b9` then opened that data on all five pages, in
  seven views, with no page errors and nothing lost. `progress.html` added only an empty `toLearn` and `mmTargets`,
  which it already does to any node without them.
- **Nothing stored is repaired.** A level that an earlier edit got wrong stays until the user clicks the right one
  under `MG RATING — CHOOSE MYSELF` or saves a new Kolb.
- **Found beside it and left alone** (NOTES, Proposal 19): the MG focus on a day with two Kolbs, and what
  deleting a Kolb leaves on its mind map.
- **Not verified.** Real touch hardware, Safari and the live Firebase project.

## 2026-12-28 · Integrated MM conversion and Connections

- Used a separate copy of `7e7c35e` with the feature, excluding unrelated World edits.
  Before the change, mouse and touch drops of an Anchor with a regular child were
  refused. The old core accepted a second outside parent. A stale child selection
  that also named a missing former parent threw before the guard was added.
  All 59 tree cases pass, including typed ids, multiple parents and row placement.
- Inspected Chrome screenshots of the tree, new dialog, MM detail and canvas at
  laptop, tablet and phone widths as applicable. Verified mixed selection, Cancel,
  Escape, linked Kolbs, optional subgoal, zero and one Connection, opening an outside
  map, removal with Cancel, reload, export/import and unchanged node and arrow geometry.
- First full run on 27 December passed 724 of 725 main browser cases and all other
  suites. Journey advanced two sheets on one scroll. That case passed three consecutive
  times alone and once on the previous version. No changes to Journey.
- Going back: converted a sample branch and saved two Connections, then opened the
  result on all five pages of `7e7c35e`. No page errors or lost data. Schedule added
  only its usual empty `toLearn` and `mmTargets` defaults. Four pages kept identical bytes.
- Touch was emulated. No real iOS hardware, Safari, personal database or live sync tested.
- Final test on 28 December, 12:51–13:09 Bangkok time, passed all 44 suites in
  `node tests/run.js`. All 726 main browser cases passed, including a change
  received from another tab during confirmation, as did 4 synthetic Firebase,
  18 search and 9 same-page cases. No suspend. The source and tests matched before
  and after and matched the working site. Script syntax and `git diff --check` passed.

## 2026-12-29 to 30 · Two sides in Multiverse and red IN PRO maps

Owner: “the key is to make them clearly seperate”, “Make sure for any MM none
of them overlap each other” and “Entire MM block in srch highlighted clearly red
and highlight the inside of circle in Multiverse red”.

- On `4c86a06`, eight new browser cases failed. Saved circles stacked, Arrange
  mixed the two groups, mouse and touch could overlap maps, and red was missing
  from LIST, DIRECTORY, CHILDREN and the circle interior.
- The first revision moved the original away from the pointer on Duplicate.
  Keeping that circle in place when fitting the copy restored the next click.
  For Arrange the comparison now starts after the usual KS02 startup defaults.
  All 23 focused browser cases passed, including the phone's side zoom and Fit,
  outside links, shared children, conversion, reload and switching IN PRO off.
- All 25 geometry cases passed, including 360 siblings and a chain of 240 pairs
  with shared parents. In 225 more graphs with loops and overlapping saved
  points, 1,120,350 pair checks found no collisions. Inputs stayed intact.
- Looked at Chrome screenshots before and after with 18 sample maps at 1366×800,
  820×1180, 390×844 and 320×700, covering Grit and Night. All 18 circles fit
  on opening. Also inspected 4 and 90 maps. Circle and badge text contrast was
  5.79:1 in Grit and 6.19:1 in Night.
- The first two full runs, 29 and 30 December, each passed 734 of 735 main browser
  cases and all other suites. Journey turned two sheets on one wheel gesture, as
  on 27 December. That case passed alone once on `4c86a06` and twice on this
  version. The first four Journey cases also passed together on both versions.
  In those runs the longest gaps between wheel ticks were 169 and 243 ms,
  close to the 260 ms cutoff. No changes to Journey or its tests.
- All five pages mounted at `127.0.0.1:8765` with the notes widget and Firebase
  skipped. Used Enter on the Integrated heading and a map, switched IN PRO on,
  checked SRCH, chose Arrange and reloaded. At maximum fit scale the heading
  centres the branch. The temporary check needed the Enter character and
  subpixel tolerance. Only `unclear` and the chosen layout changed.
- Opened that saved sample on all five pages of `4c86a06`. Four kept all
  fields unchanged. Schedule added its usual empty `toLearn` and `mmTargets`.
  No page errors or lost data. No real iOS hardware, Safari, private workspace
  or live Firebase sync tested. Touch was emulated.
- The final `node tests/run.js` on 30 December, 17:21–17:40 Bangkok time, passed
  all 44 suites with no skips. Chrome ran 735 main cases, 4 synthetic Firebase
  conflicts, 18 search and 9 same-page cases. No suspend. Source and test files
  matched before and after. Script syntax and `git diff --check` passed.
