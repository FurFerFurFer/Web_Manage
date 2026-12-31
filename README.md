# Track

Track is a personal learning-progress system built around three connected frameworks:

- **Marginal Gains (MG):** record and review small improvements.
- **Kolb's Learning Cycle:** capture experience, reflection, concepts, and predictions.
- **Spaced Interval Review (SIR):** schedule repeated reviews to retain learned material.

The application also combines hierarchical goals, milestones, routines, supporting actions, source material, calendar scheduling, streaks, notes, and multiple isolated workspaces.

This README is the source of truth for what the project currently contains and how work is currently performed. Proposed improvements and unimplemented architecture belong in [NOTES.md](NOTES.md). Agent-specific operating rules belong in [AGENTS.md](AGENTS.md).

## Current Status

Status reviewed: 2026-08-06

- The application renders successfully in a local Chrome smoke test.
- `index.html`, `progress.html`, `sir-ks02.html` and `documentations.html` are the active pages.
- Development currently happens on `master`; the inspected history contains no merge commits.
- There is still no build step and no package manifest, but there **is** now a committed test suite: `node tests/run.js`. It uses Node's built-in `node:test` and a hand-rolled DevTools-protocol driver, so it adds no dependencies. See "Running the tests".
- The standalone scripts in `scripts/` pass `node --check`.
- React pages ship their JSX inline. `scripts/jsx-cache.js` runs a stored compiled copy from IndexedDB and fetches Babel only when the page changed since that copy was made (see "Current Technology Stack").
- Data is stored locally first and can optionally be synchronized through Firebase.
- Every page provides two persistent appearances — **Grit** and **Night** — with a shared accessible switch.

The code is operational. Verification is syntax checking, the committed suite, and manual interaction checks for touch and drag behaviour the suite does not reach.

## Documentation Map

| File | Responsibility |
| --- | --- |
| `README.md` | Current product behavior, architecture, data layout, project progress, and active workflow |
| `NOTES.md` | Ideas, risks to address, possible changes, target architecture, and roadmap |
| `AGENTS.md` | Mandatory project rules and verification procedure for coding agents |
| [`docs/CONCEPTS.md`](docs/CONCEPTS.md) | The ideas Track is built on, in the user's terms — Marginal Gains, declarative and procedural mind maps, phases, Kolb → MG, sources — and the words not to mix up |
| [`docs/TABLE-PASTE.md`](docs/TABLE-PASTE.md) | The user-facing spec for `::: track-table` — what to ask an AI shown a picture of a table |
| [`docs/SCHEDULE-PASTE.md`](docs/SCHEDULE-PASTE.md) | The user-facing spec for `::: track-schedule` — what to ask an AI shown a picture of a timetable |
| [`docs/VERIFICATION-LOG.md`](docs/VERIFICATION-LOG.md) | The evidence record for completed work — what was run, what failed first, and what is not covered |
| [`docs/contracts/`](docs/contracts/) | The rules for each feature's stored keys, one file per area; `AGENTS.md` indexes them |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | The full file table: every file's exact responsibility and its `?v=` value |
| [`docs/TESTING-LESSONS.md`](docs/TESTING-LESSONS.md) | The durable testing rules and the suite's run-time history |
| [`docs/PUBLISHING.md`](docs/PUBLISHING.md) | When Claude and Codex publish the site without asking, and the steps |
| [`World/AGENTS.md`](World/AGENTS.md) | Mandatory rules for the Track World game project, which lives entirely in `World/` |
| [`World/README.md`](World/README.md) | The separate synthetic Track World demo, local run/test commands and evidence limits |
| [`World/NOTES.md`](World/NOTES.md) | Unfinished game proof gates and future work |
| [`World/TRACK-WORLD-CONCEPT-DRAFT.md`](World/TRACK-WORLD-CONCEPT-DRAFT.md) | Visual/spatial concept and phased workflow for Track World; the first Babylon.js browser demo is implemented |

When a proposed change is implemented:

1. Update this README to describe the new current behavior.
2. Remove, revise, or mark the corresponding proposal in `NOTES.md`.
3. Update `AGENTS.md` only if the operating rules or required checks changed.
4. Append the verification evidence to `docs/VERIFICATION-LOG.md`.

## Current Features

### Home and workspace management

`index.html` is the project hub. It currently provides:

- Navigation to Knowledge Record, Schedule, Documentations, and True Storage.
- Creation of named workspace slots.
- Active-slot selection.
- Slot renaming and deletion.
- Per-slot JSON export.
- Per-slot JSON import.
- Source-dump-only export and import.
- Basic workspace metadata counts.
- A read-only **growth-ring section** in the hero, drawn from the active workspace's
  own history: one ring per month since the slot was created, innermost first, thick
  and bright where days were recorded and thin and faint where they were not. The
  pith is the slot's `createdAt`. It reads `track_db` through the same
  `TrackStorage.loadDB()` delegate as everything else on the page, writes nothing,
  and hides itself entirely rather than throwing — on a damaged or write-blocked
  database, on a slot with no history, and when there is no slot at all. Ring
  density comes from `TrackCalendar.buildBuckets`, which is month-scoped, so it is
  called once per month of the workspace's life on each render.
- A read-only **Universal calendar** aggregating the active slot's dated data by day.
- A read-only **This week** band: one Monday-to-Sunday week in numbers (see below).
- **Safety copies**: one copy of all the data a day, kept on this device, with Download and Restore (see below).

Each slot is intended to isolate a different subject, course, project, or learning area.

The Universal calendar is a month grid with a clickable legend that filters it, a today highlight, milestone period bars, per-category colored dots, and a click-to-open day detail panel. It never writes slot data, re-renders on slot activation and on cross-tab `storage` events, and uses local calendar dates throughout.

**The calendar always fills the screen.** It is the last section of Home, but breaks out of the page's `46rem` column to span the full viewport width and is pinned to exactly one viewport height (`100dvh`), so scrolling down to it gives the month the whole device screen on phone, tablet, and desktop. Grid rows share the remaining height (`1fr`), so cells grow with the display instead of sitting at a fixed pixel height, and day numbers, dots, and milestone bars scale with them. On viewports under 600px tall (landscape phones) the panel keeps a `min-height` and grows past one screen rather than crushing the cells, with a `2rem` row floor. Cell padding and the grid gap come from `--cal-cell-pad-x` and `--cal-gap` on `.cal-panel`, which the milestone bridge margins are derived from — change padding through those variables so the bars stay aligned.

**Milestone periods** render as thin horizontal bars rather than repeated dots. Milestones are deduplicated by id (definitions are cloned across linked goal nodes), packed greedily into lanes so each keeps one row for its whole `startDate`–`endDate` span, and coloured from the same palette the Progress Milestones tab uses. A bar bridges the gap into the next day cell so a period reads as one continuous line, with rounded caps on its real start and end days and no bridge across a week wrap. Hovering a bar shows its title, owning goal, and dates. Days carrying more than three concurrent milestones show a `+N` badge. A milestone whose end has passed with its work unfinished keeps going as a dashed red tail up to today, with a `!` on today's cell — see "Milestone accountability".

**Clicking a day** opens a read-only preview of that day's schedule, mirroring the Progress Schedule day view: a 00:00–24:00 timeline at 28px/hour with blocks positioned by time and duration, overlapping blocks split side by side using the same connected-component algorithm as `SchedulePanel`, plus a strip above it for MG focus (with the same 30-day carry-forward and `↑ carried` hint as Progress), SIR sessions due that day (shown on `finishDate` when done, skipped sessions excluded), calendar notes, and deadlines. The preview has no handlers or inputs and never writes to `track_db`. A `→` button beside the date opens `progress.html?date=YYYY-MM-DD#schedule`, which loads the Schedule tab in day mode focused on that date; the date rides in the query string so the existing `#hash` tab routing is untouched. A `×` button beside it closes the day again.

**Deadlines** appear in that strip as red `⏰ HH:MM Title` chips on their due day, followed by amber `! Title` chips on each day the user chose as a caution day (the due day itself is never also a caution day, and a ticked deadline contributes no `!` at all — its due chip turns green, struck through, with a `✓`). Both kinds are links to `progress.html?date=<due day>&dl=<id>#schedule`, which opens that deadline's popup in the Schedule — always the **due** day, so a `!` three weeks out still leads to the thing it is warning about rather than to the day it sits on. Hovering a note or deadline shows where it came from — "Added in the Schedule", or the documentation page that added it. The Home calendar stays read-only: it links out to where a deadline is edited rather than editing one itself, so provenance is a tooltip here while Progress and Documentations render it as a link.

The aggregation behind this calendar lives in `calendar-core.js`, shared with the calendar blocks in Documentations. Home passes it a filter set built from the legend.

**The legend rows are the filter toggles.** Each of the five — Milestone period, Kolb / MG change, LIN record, Floating note, Source dump — is a button that switches its category off and on in place. A switched-off row dims, strikes through, and hollows its swatch, keeping the colour as a ring so the legend still teaches what it names; `aria-pressed` carries the state, and a "Show all" chip beside them clears the set and is disabled when nothing is hidden. Switching a category off removes its dots from the month grid and its group from the open day detail; switching milestones off removes the period bars and the day tint together.

These are five of the thirteen categories `calendar-core.js` can filter — the ones this legend has always drawn. **The legend controls what the month grid draws (dots and milestone bars); the day preview's strip and timeline — goal tasks, routines, SIR sessions, supporting actions, MM sessions, MG focus, day notes, deadlines, and a pasted timetable — are not among these five and are unaffected.** The growth rings above the calendar stay unfiltered too: they are the workspace's record, not a view of it.

The switched-**off** keys are stored in the browser key `track_home_cal_hidden`, so a category added to `calendar-core.js` later is on by default. The stored set is clamped on read to the rows the legend actually renders, so a key with no visible control can never hide anything. This is a per-browser view preference, not slot data: it is not part of `track_db`, not exported, not imported, and never synced, and a browser that refuses to store it leaves the calendar working. A change in one Home tab re-renders the calendar in the others through the same `storage` listener.

The detail appears **beside the grid above 720px** as a scrollable column, so the whole month stays visible while a day is open, and **as a fixed bottom sheet at 720px and below**, capped at `62dvh` and padded clear of the notes-widget button. Because the panel's height is definite, a long timeline scrolls inside the column instead of pushing the calendar past one screen. When no workspace exists, the "create a workspace" message renders in the empty month area rather than in the detail.

**Dots** below the day number cover only what the day schedule does not already show: Kolb records and MG changes fused into one category, LIN records (titled from `linDayTitles` when present), floating notes (by local day of `createdAt`), and source-dump creations. These are listed under the timeline in the day detail, with Kolb and MG-change rows distinguished by a meta label. Scheduled goal tasks, routine occurrences, SIR sessions, supporting-action entries, MM study entries, MG focus, and calendar notes are shown in the day timeline instead of as dots — a day note carrying a `time` sits on the hour grid, and one without stays a chip in the strip above it. MM creations, MM comments, and Documentation-page creations are not surfaced on the calendar.

**This week** (the user's 2026-11-30 request) is a band between the calendar and Quest: one
Monday-to-Sunday week of the active workspace, in numbers only, with ‹ › to move a week at a time
and *↺ Back to this week* once you have moved. It shows:

- the seven days, each with ● when it was an **active day** (the streak's rule, see "Progress and
  streaks") and ✎ when its Journal entry has text;
- counts: active days, Journal days, Kolbs, MGs changed, level moves, SIR reviews done (and how many
  of those were late), SIR reviews missed, phase moves;
- then, as lists: each **Kolb** written that week with its mind map, its level and the MG change it
  made (`MG: old → new`); **level moves**, from the last Kolb level before the week to the last one in
  it; **SIR reviews** done that week (counted on the day they were done, and *late* when that is after
  the day they were due) and **missed** (still open, not skipped, due in the week and before today; a
  Procedural mind map has no reviews); **phase moves** forward (S1 → S2, SIR → FINISHED; a revert or a
  new Kolb's reset to S1 is not one); and every **milestone** whose dates touch the week, with when
  it ends and what is left of it today.

There is no writing box: reflection prompts would come from the user's own theory. It is read-only:
it writes nothing, not `track_db` and no browser key, and which week is shown is not stored, so
every load starts on this week. It redraws on another tab's edit and when the tab comes back into
view. What is counted is `TrackReview.week` in `scripts/review-core.js`; Home only draws it.

**Safety copies** (the user's 2026-11-30 request: "without a burden on my app"). Once a day Track
keeps a copy of all your data on this device, and any of the last fourteen can be put back from
Home.

- **When.** A few seconds after the first page you open that day has loaded, once the browser is
  idle; never during a page's start-up. Every later page that day reads one small record and stops.
  A day whose data is byte-identical to the newest copy adds no copy, so the fourteen are fourteen
  different versions. Each copy is the data as it was when Track was first opened that day.
- **Where.** In the browser's IndexedDB (`track_safety_copies`), gzipped. They are **not** in
  `localStorage`, so they take nothing from the ~5 MB your data lives in. A copy holds the stored
  bytes exactly. Data the load boundary calls unreadable is never copied, so it cannot push a good
  copy out.
- **The list** is *Safety copies*, under Import in the Workspaces panel. It stays closed until you
  open it, and while closed it reads nothing. Each row gives the day, the number of workspaces, mind
  maps, Kolbs and pages, the size, and the first workspace names. **Download** saves that copy as a
  `.json` file and changes nothing. **Restore** asks first. On OK it keeps what is here now as a
  *before restore* copy (the three newest are kept), replaces every workspace with the copy through
  the normal save, and reloads the page. If what is here now cannot be kept first, nothing is
  restored. While the stored data cannot be read, a restore is refused without asking, because Track
  never writes over unreadable data. A copy that fails validation is not restored. If you are signed
  in, the restored data is uploaded like any other change.
- **Limits.** The copies live in this browser on this device only. They are not synced and not
  exported, and the browser may clear them when the device runs out of space (Safari does this more
  readily). Export is still the copy you control.

The rules are in `docs/contracts/safety-copies.md`.

### Appearance and accessibility

The interface has two appearances, and they are two views of one place rather than
two skins. **Grit** is the day section of a wood — weathered stone, pale sapwood, and
a deep evergreen that carries every primary action. **Night** is the same forest after
dark: a bark-black ground with a green cast, moss, lichen and ember. Grit replaced the
previous light theme; Night is the previous dark theme retuned to match it.

The organising image is the growth ring, because it is the same idea this app is
built on. A tree records every season it survived — thin bands for the hard years,
and it keeps them. Structural devices follow from that rather than decorating it:
rings, grain and bark, never leaves.

The shared interface currently provides:

- Coordinated Grit and Night palettes across Home, Progress, KS02, Documentations,
  True Storage, Firebase states, and floating notes.
- An accessible switch that follows the operating-system appearance until the user
  makes a choice.
- Persistence of the selected appearance across pages and browser tabs through `track_theme`.
- A growth-ring texture on Home and a fine vertical grain on every application page,
  both pure CSS. The concept artwork in `World/assets/images/` belongs to the Track
  World game project, is documentation-only, and is not loaded by the application.
- A browser-tab icon per page, so the five tabs tell apart at 16px by colour and
  glyph: Home keeps the concentric rings on the Grit evergreen (`#2e6349`), Progress
  & Schedule a dart in a dartboard's bullseye — a goal reached — on the Grit tag red
  (`#b91c1c`), the Knowledge Record a mind map on violet (`#4a3f6b`), Documentations
  a page on teal (`#1f5560`), and True Storage an archive box on bark brown
  (`#6b4a2e`). Each is an inline `data:image/svg+xml` URI on line 7 of its own page,
  so one changes without touching the others. Every page declaring one is what stops
  the browser probing `/favicon.ico` — which is why the suite's ~165 "no page errors"
  assertions stay clean, and why removing a page's icon rather than replacing it
  breaks them.
- A home-screen icon per page for iPhone and iPad, which ignore SVG icons for Add to
  Home Screen: line 8 of each page links `assets/icons/<page>-180.png?v=1` as its
  `apple-touch-icon`. Each PNG is that page's tab icon rendered at 180×180 as a full
  square, because iOS rounds the corners itself and turns transparency black. They
  are rendered from the tab icon rather than drawn separately, so changing a page's
  tab icon means re-rendering its PNG and bumping that page's `?v=`.
- A slower motion curve (`--motion-slow`, `--ease-growth`) reserved for signature
  moments. Anything a user is waiting on stays on `--motion-fast`.
- Measured contrast: every text role **and** every accent role clears 4.5:1
  against the app background, surface and muted surface **in both appearances**,
  and `tests/browser.test.js` asserts it per appearance, computed from the live
  tokens rather than left as a claim.
- Five accent tokens — `--color-accent` (in progress), `--color-accent-done`,
  `--color-accent-pending`, `--color-accent-study` (mind maps and "to learn") and
  `--color-accent-live` (the active marker). `progress.html` paints its donut,
  ring tracks, pips, bars and markers through them via its one `ACCENT` map, so a
  hex literal in JSX — which the Tailwind remap layer cannot reach — no longer
  disagrees with the class beside it. The Grit utility rules point at the same
  tokens, giving one definition per role and appearance. Goal, action and
  mind-map colours are **data** and stay theme-invariant.
- Visible keyboard focus, reduced-motion handling, and 44px primary touch targets.
- Responsive Home cards and horizontally scrollable app navigation on narrow screens.
- A full-screen Universal calendar on every device, with its day detail as a side column above 720px and a bottom sheet at or below it.
- A phone interface on all four React pages at 720px and below — see below.

### The phone interface

At `max-width: 720px` the four React pages lay themselves out for a phone. Above
that width nothing changes: every rule that reserves room for the phone chrome
reads `--phone-tabbar-h`, which is `0px` outside the breakpoint, so the desktop
result is unchanged by arithmetic rather than by a second set of rules.

- **A bottom tab bar** on `progress.html`, `sir-ks02.html`, `documentations.html`
  and `true-storage.html`, carrying that page's sections plus a `⌂` home slot.
  Each page renders its header tabs and its bar from one tab table, so the two
  cannot list different sections. The bar scrolls sideways rather than shrinking
  a target below 44px.
- **The Schedule opens in DAY mode** on a phone. Week mode applies
  `TOTAL_W` (56 + 7 × 140 = 1036px), which a 390px screen could only show four
  columns of. Week is still one tap away, and a mode chosen by hand survives
  rotation — the phone check is a one-shot read at mount, not a live binding.
- **The three side-by-side splits become one pane plus a switcher**: the goal
  detail's TASKS / PROGRESSION, Milestones' MILESTONES / CALENDAR, and the
  Schedule's day-mode GRID / TASKS. The goal and Milestones panes are
  unmounted; the schedule panes are *hidden*, because the timeline binds two
  mount-only effects to a ref and unmounting it would strand them.
- **The Schedule's control row wraps** into two lines. Unwrapped, its children
  are wider than a 390px box and the last control was drawn past the right edge
  and clipped away entirely. Wrapping rather than scrolling, because a control
  you must swipe to find is still not one you can see. `★ CALENDAR`, which was
  the last control of that row, is a tab on the bar since 2026-11-15.
- **A tab's sub-tabs are a strip under the header** — `MIND MAPS · MG` under
  ● LEARN, `PROGRESSION · MILESTONES · QUEST` under ▲ PROJECT — and each is a
  44px target on a phone. The bar carries the five tabs, never the sub-tabs.
- **The Documentations sidebar becomes a drawer.** Its 240px column was 62% of a
  390px screen and `shrink-0` forbade it giving any back, leaving the editor
  about 70px of text. It is now hidden, opened full-screen from the bar's
  `☰ PAGES`, and closed by picking a page, by `✕`, or by Escape. Its header also
  scrolls and drops the redundant `DOCUMENTATIONS` word, which was the page's
  only remaining source of horizontal overflow.
- **A page row's `⠿ ⇅ ＋ ☆ ✕` cluster is revealed by ARMING, not permanently.**
  On a machine with a fine pointer it reveals on hover, as it always did. Where
  the primary pointer is coarse — a finger — the first tap on a row arms it and reveals the cluster, and a
  second tap — anywhere on the row that is not one of those controls — opens the
  page. Arming clears when another row is armed, when a page is opened, when the
  drawer closes, and when you tap empty sidebar space. This replaced a rule that
  showed all five controls on every row on any touch device: they cost 228px of
  a 390px row and left the title 42px, which is why page names were the thing
  you could not read. Unarmed, the title now gets 278px of that row.
- **The notes widget floats above the bar**, by CSS alone — `notes-widget.js` is
  unchanged.

`scripts/viewport.js` (`window.TrackViewport`) is the one definition of the
breakpoint in JavaScript: `PHONE_PX`, `PHONE_QUERY`, `isPhone()` and a
`subscribe()` that returns its own disposer. It also owns
`COARSE_POINTER_QUERY` / `isTouchPrimary()`, which is a question about the
**input** rather than the screen — the documentation row's arm model is gated on
that and never on `isPhone()`, because an iPad at 820px is not a phone yet is
finger-driven, while a 1280px laptop with a touchscreen reports `pointer: fine`
and rightly keeps one-click navigation. `(pointer: coarse)` rather than the more
obvious `(hover: none)`: headless Chrome reports `(hover: none)` at every
viewport and `Emulation.setEmulatedMedia` cannot override it, so a hover gate
would be untestable in both directions and would silently put every desktop
test case on the touch path. It reads `window.matchMedia` and
nothing else — no `document`, no storage, no dates — which is what lets
`tests/viewport.test.js` run offline. The 720 is necessarily spelled in both
that file and `styles.css`; that suite pins the stylesheet's whole set of
breakpoints so the two cannot drift apart silently.

### Mind maps and knowledge structure

`sir-ks02.html` is the **Knowledge Record** — the name Home, the browser tab and every link
into it show; it was the *KS02 Tracker*. It holds each mind map and everything on it: its
structure, Kolb cycles, marginal gains, SIR and sources. Only the displayed name changed: the
file name, the `ks02` legacy storage keys, the `.ks02-page` class and `data-tabbar="ks02"`
keep the old spelling, and the page's own **KS02** tab (the encoding wheel) is a different
thing from the page and keeps its name. It currently supports:

- **Anchor**, **Declarative**, **Procedural** and **Integrated** mind maps. Their stored types
  are `anchor`, `1`, `2` and `integrated`. See [Mind maps](docs/CONCEPTS.md#mind-maps).
- Each workspace has one **Integrated** root. Look for the highlighted **ROOT** row in both
  SRCH views or the large double circle in KS03 → Multiverse. Open it to read or edit its
  description. Its name is fixed. It always stays at the top level and cannot be deleted,
  duplicated or counted as a map to study.
- Choose **+MM → Integrated** to start a map directly under that root, wherever you opened
  the form. **Duplicate** in Multiverse also starts a copy there and keeps the subgoal link.
  Use **Parents & Children** or **SRCH → DIRECTORY** to organize the branch. Only Integrated maps
  and Anchors can sit anywhere inside it. A map can have multiple parents, provided every
  Integrated map keeps at least one path to the root. If deleting a parent would break that
  last path, the affected branch reconnects to the root.
- Choose **Parents & Children** within Integrated. Use **Connections** on an Integrated
  MM or during creation to find the outside MMs it combines. Choose as many as you want,
  including none. Tap a saved name to open it. Multiverse draws these as dashed lines
  without changing positions or arrows. A missing target or one moved inside reads as
  unavailable. Its link can still be removed. Existing outside parents stay until detached.
- In **SRCH → DIRECTORY**, drag an MM, group or branch into Integrated. If types would
  change, review the list and choose **Convert & Move** or **Cancel**. Anchors keep their
  type. Procedural Kolbs are unlinked and kept. Extra outside parents of converted maps
  become Connections. The parent you dragged away from is left behind.
- **Leaf subgoal** is optional during creation and in the Integrated MM's detail.
  Choose a subgoal with no further subgoals. It can still contain tasks. The link opens the
  subgoal in **Projects**. Use **Change** to pick another one or **Unlink subgoal** to remove
  the link. A deleted subgoal or one that gains subgoals shows as unavailable. The link works
  again if the same subgoal becomes a leaf. This choice leaves the goal's **TO LEARN** list
  and milestone targets alone.
- For other types, **+MM** preselects the open map as parent when allowed. Otherwise the form
  starts at **No parent (root)**. You can change eligible parents before **ADD**. **CANCEL**
  keeps the draft and resets the parent choice the next time you open the form.
- **ADD** keeps you in the map and tab you started from. If you started outside a map,
  **SRCH** opens and briefly highlights the new map.
- **SRCH**, with two sub-tabs: **LIST**, the nested list with its search and sibling reordering,
  unchanged, and **DIRECTORY** (since 2026-11-03), the mind-map browser described under
  "SRCH → DIRECTORY" below.
- **KS03 → Multiverse** opens with both groups in view. The Integrated root, its Anchors
  and its maps sit on the right. All other maps sit on the left. Dashed Connections
  can cross the gap. A shared child has one circle and keeps every parent arrow.
  Tap a side's heading to zoom in, **Fit** to see both, or **+** and **−** to zoom.
  Drag the background to pan or a circle to move it within its side. Circles leave
  room for each other's rings. Opening the view keeps saved positions intact and
  finds free space for any that clash. **Arrange** saves a fresh layout for both sides.
- Custom colors.
- Source-content links and text blocks. A text block can be linked to **one file** from the
  Storages page's FILES tab (since 2026-11-14): `+ file` under the block picks it, the chip
  (`📄 name`) opens it in FILES, and `×` unlinks it (asking first). See "A text block's file"
  under True Storage.
- Source-dump trees.
- Transfer of source content between mind maps.
- Ratings and level templates.
- Mind-map stage tracking.
- The **IN PRO** switch beside a map's comment box highlights the whole row in
  **SRCH → LIST**, the **DIRECTORY** tree and its **CHILDREN** blocks. In Multiverse
  the circle fills red and reads **IN PRO**. The rim keeps its own colour. Turning
  the switch off removes both highlights. Existing marks still use the `unclear` key.
- A **STRAT** (strategy) section under COMMENTS, on a mind map's KS03 tab and an anchor's INFO
  tab (since 2026-10-25). A mind map has at most **one STRAT of its own**, its *original*: the
  comment-style box and `+` add it, and once it exists the box gives way to it — headed
  `ORIGINAL`, edited in place with `✎` or a double-click (several lines allowed; SAVE stays
  disabled on blank text), and deleted with `×`, which asks first. Above it the section shows the
  STRAT of **every mind map above this one, however deep**, farthest first, each under its mind
  map's name — the way an activated ancestor's S&C content shows in every descendant. Those are
  **read-only** here: each belongs to the mind map it names and is edited there (the user's
  choice), so an edit made inside one child cannot change the strategy of every other mind map
  under that parent. Every mind map's name in the section is a link that opens it, on the tab its
  STRAT is drawn on: INFO for an anchor, KS03 otherwise (since 2026-11-10). A copy made with
  `dupe` keeps a copy of its source's STRAT, as it keeps its comments. The Schedule's study blocks
  show the same list (see "Schedule and supporting actions"). Stored as the mind map's `strat`
  (`{text, createdAt, updatedAt, originId?}`, times in epoch ms); `scripts/strat-core.js` is the
  one definition of which STRATs a mind map shows and the one writer of the key.
- **A STRAT can spread from a mind map above it** (since 2026-11-10), for a strategy whose detail is
  written out in a mind map below the one it is meant for — ICS's strategy, kept in the mind map
  "ICS strategy" two levels under ICS. The ORIGINAL card's `↑ spread from…` lists every mind map
  above, nearest first, and choosing one makes the STRAT spread from **that mind map alone**: it
  and every mind map under it show the STRAT, under the name of the mind map it is written on, with
  `· spreads from <origin>` beside it, and both names link there. The STRAT is still written,
  edited and deleted where it was. On the origin it reads `FROM <writer>`, read-only, and the
  origin's add box goes: that STRAT is the origin's one. A mind map that already has a STRAT, or one
  another STRAT already spreads from, is greyed in the list with the reason. Linking asks nothing,
  because it deletes nothing; `unlink` asks first, then the STRAT spreads from its writer again,
  unchanged; deleting it names the origin in its prompt. A writer later moved out from under its
  origin keeps spreading from it and says so; an origin that is deleted leaves the STRAT spreading
  from its writer, and the card says so until `unlink` clears the link. Stored as `originId` on the
  writer's `strat`, the origin's id as stored; absent when there is none.
- Connections between related learning material.
- Two links in: `sir-ks02.html?dump=<dump>[&mm=<mm>]#ks03` opens KS03 → SOURCE DUMP on that dump
  (briefly ringing the MM's card), and `sir-ks02.html?mm=<mm>#ks03` — no `dump` — opens that MM's
  detail on its S&C tab, which is where an MM's name on True Storage's SOURCE DUMP tab leads. When
  both are given, `dump` wins and `mm` stays the ring.

#### SRCH → DIRECTORY

The user's 2026-11-03 request, sketched over Notability's library: every mind map in a fold-open
tree on the left, "like in DOC", and a **page** per mind map beside it — its usual panel, then the
list of its **CHILDREN**, each block opening its own page.

- **The tree.** Every mind map, in stored order. One with two parents is drawn under both. A loop
  with nothing above it is entered once, at its earliest stored member, and a mind map met again
  on its own branch is drawn once, marked `↻`, its branch ending there (see "Parent cycles"). `▸` /
  `▾` folds a branch, and the filter keeps each match and the path down to it. The tree opens
  with every branch unfolded, and folds last only until DIRECTORY is left.
- **The page.** A row opens the mind map's panel as SRCH → LIST would, but beside the tree, with
  the trail it was reached by above it — a two-parent mind map keeps the path it was opened
  through — and its CHILDREN below whichever tab is showing: name, kind, phase, `IN PRO`, and how
  many children each has. `← back` climbs the trail and, from a top mind map, closes the page.
  `+MM` on a page adds a child of that page, which appears in the list.
- **Moving blocks.** A block is **held** — a finger, or the mouse button — about 0.4s, until it rises;
  only then does it come loose, as in the user's Notability reference. A finger that moves first
  scrolls, a quick tap or click opens the child, and a block held and let go without moving does
  nothing. Then:
  - between two blocks (a green line) **reorders**. The order is the stored one every parent's
    list is drawn from, so a child with two parents moves in both lists. A drop that would change
    nothing the list draws shows no line and writes nothing;
  - onto a mind map in the tree (the row lights) **nests** it there. Nesting is a **move**: the
    child leaves the mind map whose page it was dragged from, takes the new parent in that
    parent's place, and keeps any other parent it has;
  - onto **Top level**, which takes the filter box's place while a block is dragged, moves it out
    of this page's mind map;
  - a drop that would put a mind map inside itself or its own branch is **refused**: the row turns
    red while the block is over it, nothing is written, and a note at the bottom says why;
  - holding over a folded row unfolds it after about 0.7s, holding near the top or bottom edge of
    the tree or the page scrolls it, and Escape cancels a mouse drag. Over the tree the dragged
    block shrinks to a chip beside the pointer, so the row it is over stays in sight.
- **Moving tree rows.** Hold a row for the same 0.4s, then drag: its old occurrence stays faded
  while a floating copy follows the pointer. Near a row's top or bottom edge, a line with a dot
  shows the exact insertion position; over its middle, the row lights for a nest, including a
  mind map with no children. One drop can change both parent and order. The parent it leaves is
  the one that occurrence was drawn under, even if another mind map's page is open; every other
  parent stays. Under an unfolded parent the line means its first child. At a branch end, move
  horizontally to choose among the valid depths; the line's indent shows the choice. A no-op
  has no line and writes nothing. A short click still opens; the caret still folds. `↻` repeats
  and rows while the filter contains text cannot lift, because a partial tree cannot promise a
  position. Tree drags move one row; CHILDREN blocks keep their existing nest-only tree targets.
- **Several at once.** `Select` puts a tick box on each block: tap boxes, slide down the tick
  column to tick every block it crosses, or use `All` / `None`. Holding a ticked block lifts every
  ticked block as one stack with a count, and they move together — reordering or nesting — in
  their own order. Holding an unticked block moves only that one. Ticks belong to one page:
  opening another clears them.
- **On a phone** the tree is a full-screen drawer (`☰ MIND MAPS`); tapping a row opens its page
  and closes the drawer. Holding a dragged block at the left edge for about 0.7s opens the drawer
  under it, so a drag can still reach any mind map, and the drawer closes after the drop.
- **Ordinary moves need no confirmation**, like the detach `⊗` chips (see "Destructive controls"): a move deletes
  nothing and is undone by moving back. `scripts/mm-tree-core.js` (`TrackMMTree`) is the one
  definition of the tree — `roots`, `childrenOf`, `pathTo` — and of the writers,
  `withNested`, `withArranged` and their row-placement composition `withPlaced`; a refused move
  returns the very list, and the red row asks the
  same `moveRefusal` the writer does. SRCH → LIST's sibling reorder goes through the same
  `withArranged`.
- What a move changes elsewhere, by design: a mind map's inherited STRATs and S&C content follow its
  new parents at once, and a goal in Progress whose To learn holds an **Anchor** picks up mind maps
  newly nested under that anchor the next time Progress loads or refreshes — that expansion only
  adds, so moving one out leaves it in To learn. A nest here does not switch on a Source Dump the
  way `+MM` does for a parent's first child; editing Parents & Children does not either (NOTES).

### Kolb learning records

The Knowledge Record page currently supports:

- Kolb entries connected to mind maps.
- Kolb-stage selection.
- Editing and reviewing prior entries.
- Timed learning/reflection sessions.
- Level information.
- Linked references and source material.
- Ordered Kolb records.

**A Kolb arriving on a Procedural mind map sends it back to S1.** A reflection brings new
information, and new information has to be built into the mind map again
([docs/CONCEPTS.md](docs/CONCEPTS.md)). A Kolb arrives in two ways, and both reset a Procedural
mind map that is past S1: saving a **new** Kolb on it — with SAVE, or when the Kolb timer runs
out — and **moving an old one onto it** on the KOLB tab, from another mind map or from none
(the user's answer of 2026-10-13: an old Kolb counts as new information for the mind map it
moves to). The move is logged in its `+LIN` history as `S3 → S1 (new Kolb)` (change type
`kolbReset`, carrying the Kolb's id). Like a manual revert, that record does **not** count
toward the day streak. Nothing else resets: closing the Kolb form, `dupe` (which re-logs an old
Kolb on the same mind map), saving an edit that leaves the Kolb on the mind map it was on, and a
mind map that is unassigned or already at S1. A Procedural mind map still **stored** in SIR (it
shows as S4) holds hidden review sessions that going back to S1 deletes, so either save asks
first, exactly as `+LIN` does (see "Spaced Interval Review"). Cancel writes nothing, the Kolb
included: a new Kolb's form stays open, and an edit stays marked unsaved.

**What a save, an edit and a reset store has one definition**, `scripts/kolb-core.js`
(`window.TrackKolb`): the KOLB form's SAVE, the KOLB tab's `SAVE CHANGES`, the reset plan and
its prompt, and the latest-prediction line are delegates to it, pinned offline against verbatim
copies of the code they replaced. The notes widget's **Kolbs** tab (see "Floating notes")
writes Kolbs through the same functions, so a Kolb written or edited there is the same record
the KOLB tab shows. Both use the device’s local calendar day for a new Kolb and its
associated MG and LIN changes. The MG timeline groups changes into Monday–Sunday ISO weeks.

**A mind map's level follows its newest Kolb.** Editing a Kolb where it is moves the level (the
`LV` badge) only when the edit changes that Kolb's own level and no newer Kolb on the mind map
has one. So fixing a typo in an old Kolb leaves the level alone, and a level chosen by hand under
`MG RATING — CHOOSE MYSELF` stays until a Kolb's level changes it. A Kolb **moved** onto another
mind map still brings its level, however old it is, because there it counts as new.

**Step 4 is Prediction & MG** (the user's word of 2026-12-12; it used to say "Experiment").
Its first answer, **4.1 Prediction**, is shown as Prediction everywhere a Kolb is drawn — the
Kolb form, the KOLB tab and its edit view, the MG history and MG → TIMELINE, the notes
widget's Kolbs tab and Universal Search — and so for every Kolb ever saved, because the word
is drawn, not stored: the stored keys keep their old names (`experiments` on a Kolb or draft,
`experiment` on an MG change). For a new Kolb, step 4 first shows the mind map's **MG focus**,
then the **latest prediction** under it, then 4.1 Prediction and 4.2 MG add.

### Spaced Interval Review

The current SIR implementation includes:

- Review sessions associated with mind maps.
- Review scheduling 1, 3, 7, 14 and 30 local calendar days after entering SIR.
  Completing a session early or late, or postponing one, shifts later open reviews by
  the difference in calendar days, including across a daylight-saving change.
- Calendar views.
- Completion and revert behavior.
- Per-mind-map review history.
- SIR completion information used by goal progress.
- Schedule-session details distinguish the current stage derived from completed repetitions from the stage of the selected scheduled session (for example, D7 is `SIR T3`).
- Timeline day badges show each session's stage (`T1`–`T5`). Scheduled and postponed sessions are green on their current scheduled date; completed sessions move to their actual finish date, turn yellow, and show `DONE` in their details. SIR badge state refreshes when the database changes in another tab or when Progress becomes visible again.

**Declarative and Integrated mind maps have SIR.** A Procedural one is built through S1–S4 and stops
there, because spaced review does not fit knowledge that grows in Kolb cycles
([docs/CONCEPTS.md](docs/CONCEPTS.md)). At S4, `+LIN` offers it no `Advance → SIR`, its
phase row in the KS03 panel has no SIR pill, and copying it never creates sessions.

A Procedural mind map that is **stored** in SIR or FINISHED — one that entered SIR before
this rule, or a Declarative one switched to Procedural — **reads as S4** everywhere a phase is
drawn: the KS02 wheel and its lists, the KS03 panel, `+LIN`, the canvas ring, and the Schedule page's
MIND MAPS list, timeline and pickers. Its sessions are **not drawn** on any calendar: the
Knowledge Record's own, the Progress Schedule (timeline strip, month view, day panel), the
Home calendar, and a Documentations calendar block. **Nothing stored changes**: switch it back
to Declarative and it is in SIR again, with every session where it was.

The one thing that does delete them is moving such a mind map to another phase with `+LIN`.
Leaving SIR has always ended the run and deleted its sessions, and here they would otherwise
come back, stale, on an S1–S3 mind map the day it became Declarative again. Because those
sessions cannot be seen, the save **asks first**, naming the mind map and how many sessions
would go; Cancel writes nothing and leaves `+LIN` open. The history records the move from the
phase you saw (`S4 → S3 (revert)`). A Procedural mind map with no hidden sessions moves without
a prompt.

**Every move out of SIR that deletes sessions asks first.** A Declarative or Integrated map in SIR or
FINISHED that `+LIN` moves back to a phase loses its sessions the same way: leaving SIR ends the
run, and moving it into SIR again later starts a new run from the first review. That save asks
too, naming the mind map and how many sessions it holds and how many are done; Cancel writes
nothing and leaves `+LIN` open. A mind map in SIR with no sessions moves without a prompt. The
prompt and the delete read one condition (`endingSirSessions` in `sir-ks02.html`), so they
cannot disagree.

The rule has one definition, `TrackMilestone.stageOf` and `TrackMilestone.liveSessions` in
`scripts/milestone-core.js`, which all four pages read.

### Marginal Gains

Current MG behavior includes:

- MG records connected to mind maps.
- Timelines and level views.
- Day-specific MG scheduling.
- MG visibility on the Schedule page: the ● LEARN → MG tab and the timeline.
- Current-MG updates based on Kolb entries.

**An MG below its milestone's level comes first.** A Procedural mind map's progress is its MG
level, and a goal's milestones carry a level for it (the `MG` bar's waypoints). While its level is
still below the level the milestone asks for, its MG is the one to practise, so two surfaces put it
on top: the Schedule's ● Learn panel pins it in its strip for the day it was opened on, and the
● LEARN → MG tab lists its card first — outlined amber, reading `Below Chapter one's level ·
Lv 3 → 5`, or red with `OVERDUE` when that milestone has ended. The milestone is the one whose dates
cover the day (the MG tab's chosen date), or one already overdue; only today and later count, so a
past date highlights nothing. A level equal to the waypoint is reached. Both read
`TrackMilestone.unreachedOn`; see "Schedule and supporting actions".

**Level history** (the user's 2026-11-30 request). Each card in ● LEARN → MG draws its mind map's MG
level over time, under the card's top row at the card's width (at most 480 px), so it is as legible on a phone. Each Kolb's level is a dot on its day, and the dots are joined in order. The four
stages of competence are bands behind them (level 1, then UC IC, C IC, C C, UC C). Each milestone
that asks this mind map for a level is a ◆ at that level on its end day: amber while open, red when
late, green when done. A milestone with no dates sits on the right edge. A Kolb saved without a level
is a tick on the axis that breaks the line, never a zero. It shows history only, with no forecast or
pace line (the user declined a "behind pace" warning on 2026-10-08). A mind map with no levelled Kolb
has no chart. The geometry is `TrackReview.levelChart` (`scripts/review-core.js`), the waypoints come
through `TrackMilestone.report` and `targetFor`, and nothing is written.

### The Schedule page and its tabs

`progress.html` is shown to the user as **Schedule** (it was "Progress" until 2026-11-15; a section
of this file that still says "Progress" means this page). The Schedule is the page's main
character: the page opens on it, and its other tabs are the four kinds of work a day holds, in the
order of the Schedule's four add buttons ([docs/CONCEPTS.md](docs/CONCEPTS.md), "The Schedule's
four kinds of work").

| Tab | Sub-tabs | Shows |
| --- | --- | --- |
| **SCHEDULE** | — | the hour timeline, by `WEEK` or `DAY` — see "Schedule and supporting actions" |
| **★ CALENDAR** | — | the month view and its day panel, where day notes and deadlines are written. It was a `TIMELINE \| CALENDAR` switch inside the Schedule tab |
| **● LEARN** | MIND MAPS · MG | every mind map, in ● Learn's order; the MG cards — see "Marginal Gains" |
| **▲ PROJECT** | PROGRESSION · MILESTONES · QUEST | every goal and its sub-goals; milestones; quests |
| **■ ACTIONS** | — | the supporting actions |

- **One table draws the header, the sub-tab strip and the phone bar** (`TABS`), so the three cannot
  list different sections. A tab with sub-tabs opens on the one it was last left on — the first, the
  first time; where a reader was is remembered for the visit and stored nowhere.
- **Every view has an address**, `progress.html#<view>`: `#schedule`, `#calendar`, `#mindmaps`,
  `#mg`, `#progression`, `#milestones`, `#quest`, `#actions`. The seven that existed before the tabs
  were grouped mean what they meant, so links from the other pages and old bookmarks still land. A
  tab's own key (`#learn`, `#project`) opens its first sub-tab, and no address, or one that names
  nothing, opens the Schedule — it used to open the goal tree. The address is read once, at load;
  pressing a tab does not change it.
- **★ CALENDAR and SCHEDULE are one panel.** While the calendar shows, the timeline is hidden, not
  removed — so the week or day you were on and the hour in view are still there when you come
  back, and `Shift` + wheel (one day per notch) keeps working. Until
  2026-11-15 the switch removed the timeline, and `Shift` + wheel did nothing for the rest of the
  visit after one look at the calendar. A page opened straight on ★ CALENDAR scrolls the timeline
  to 08:00 the first time SCHEDULE is pressed.

**▲ PROJECT → PROGRESSION is an overview, not the goal tree.** Every ultimate goal, one under the
other, each with its ring, its `done/total tasks` and its bar; under it **only its sub-goals** —
the first level, each with its own ring, tasks, `learned` count and bar — or `No sub-goals.` No
task, no to-learn row and no detail is listed. A goal and a sub-goal are **links**: each opens its
page in Documentations → Projects (`documentations.html?goal=<id>`), where it is read in full and
edited; a duplicated sub-goal is labelled `head` where it stands and `duplicate` under every other
goal, and each opens the head's page. The overview writes nothing and has no
control in it. Its numbers are the ones a goal's own PROGRESSION panel shows under `BY SUBGOAL`,
drawn by the same component (`SubGoalProgress`), and a goal's colour is its place in the palette,
as on the goal tree's tabs. With no goals it says so and links to Documentations.

**● LEARN → MIND MAPS is ● Learn's list, for today.** One flat list — it was a parent/child tree —
in which every mind map is drawn once, with its kind, phase badge and level, and for a mind map in
SIR its five-review strip:

| Group | Holds | Drawn |
| --- | --- | --- |
| `MILESTONE NOT REACHED YET` | a mind map still short of the milestone whose dates cover today, or of one already overdue | amber, with its gap (`S1 → S3`, `Lv 3 → 5`) and the milestone's name and end day; **red**, with the milestone's own `OVERDUE · …` wording, when the milestone is late |
| `SIR DUE TODAY` | a mind map with an SIR review due today that no milestone already listed | green |
| `EVERY OTHER MIND MAP` (captioned only when a group stands above it) | the rest, furthest along first: SIR by reviews done, then S4 down to S1, a mind map with no phase, and finished last | cyan, with the milestone's name, when a milestone covering today asks for it; otherwise plain |

The order and the groups have one definition, `learnLists` in `progress.html`, which the
Schedule's ● Learn panel reads too — so the list and the panel cannot disagree. The one difference:
the panel pins a Procedural mind map that is below its milestone's level by its **MG**, and this
list, being a list of mind maps, shows it as the mind map with its level gap; its MG is the next
sub-tab. A Procedural mind map's stored SIR sessions are due nowhere, here as everywhere. Every row
is a link to that mind map in the Knowledge Record (`sir-ks02.html?mm=<id>`); the list writes
nothing.

**The goal tree is hidden, not removed.** Goals are added and edited in Documentations → Projects.
The tree the page used to open on — goal tabs, the task tree, a goal's PROGRESSION panel — is on
neither tab bar, and is kept because four edits exist nowhere else yet (NOTES, Proposal 23): which
mind maps a goal needs, a mind map's target and milestone waypoints, a linked task, and the
order of a goal's milestone types. (A linked sub-goal — a duplicate — is made in Projects since
2026-12-15; the tree still makes one too.) It opens at `progress.html#progress` (and at
`#goals`, which Documentations linked while no view had that name), under ▲ PROJECT with none of
its sub-tabs current and `GOAL TREE` written at the end of the strip. `?goal=<id>` opens it on the
ultimate goal that holds that node. A goal's page in Projects links there twice: `↗ Goal tree` in
its header, and `edit ↗` beside its To learn heading. Everything "Goals, tasks, and milestones"
below describes still works there.

### Goals, tasks, and milestones

The goal tree is `progress.html`'s hidden view (`#progress` — see "The Schedule page and its tabs");
MILESTONES and QUEST are sub-tabs of ▲ PROJECT. `progress.html` currently supports:

- Hierarchical goals.
- Subgoals and tasks.
- Linked tasks and linked subgoals.
- Nesting and sibling reordering.
- Completion state.
- Goal notes and task notes.
- Goal-linked mind maps through `toLearn`.
- Mind-map stage and level targets.
- Automatically calculated MM completion.
- Milestone definitions and milestone periods.
- Milestone blocks and milestone progress.
- A `📄` link on any goal or sub-goal that has documentation pages attached to it in Documentations' Projects tab — one page opens that page, several open the goal there. Progress only reads `docPages`.
- A link to every goal's page in Projects: `↗ Projects` in the active goal's header, and `↗` on a sub-goal row while it is hovered (`documentations.html?goal=<id>`).
- Routine task dates.
- Task scheduling and duration.
- Quests and starred quests, curated from the goal tree and its `toLearn` mind maps.
- Overdue milestones and the slip record — see below.

**A Procedural mind map is judged by its MG level alone.** Its progress toward a goal is its
level, never its phase: every new Kolb sends it back to S1, so a phase target would be lost and
won again with each reflection ([docs/CONCEPTS.md](docs/CONCEPTS.md)). Its to-learn row has no
stage selector and no `KS02` bar — only the `MG` bar and the level box — and it counts as met
when its level is reached, whatever phase it is in. A target, or a milestone waypoint, that
names only a phase is **no target** for a Procedural mind map: it drops out of the goal's
progress until it is given a level, and a milestone whose only work is such a waypoint is empty,
never overdue. Declarative and Integrated mind maps use the phase and level targets set for them.

**Nothing stored changes.** A phase target already set on a Procedural mind map stays in
`mmTargets`, unread; setting its level keeps it; switching the mind map back to Declarative
reads it again. One consequence is said here rather than discovered: a goal's percentages
changed on 2026-10-11 wherever it learns a Procedural mind map whose phase target was unmet —
it now counts as met if its level is — or whose target named only a phase, which no longer
counts at all. The goal ring, the goal panel's TO LEARN count and list, the goal node's TO LEARN
bar, the header percentage, a subgoal's "learned" count, the Quest tab's learn rows and the
milestone overdue rule all read it the same way, through `TrackMilestone.targetFor`.

**Auto-completion from mind-map targets.** A goal or subgoal whose `toLearn` mind maps carry
targets shows an `auto` ring (`met/total`) in place of its checkbox or donut. It is **done when
every target is met and every task under it is done**; a goal with no tasks is judged by its
targets alone. The ring and the done state read one list, `mmTargetEntries`, which walks
`toLearn` — mind-map ids are numbers, `mmTargets` keys are strings — and the ring counts SIR
reviews exactly as the done state does. Until 2026-10-14 the lookup compared the two kinds of
id and found nothing, so every such ring read `0/N`, no such goal ever completed, and the header
percentage counted each one as undone; it rose that day wherever a met target had been hidden.

**Links cannot loop.** Both `^ link` pickers — link an existing task, link a goal as a subgoal —
leave out any target that would make the new link lead back to itself: a task's own ancestors,
a subgoal's own goal. The two link writers refuse one as well (`linkWouldLoop`, the one test). A
loop already stored — older data, another device, a hand-edited file — is drawn **once**: where
the goal tree or the Milestones tab would follow the link round again, it shows
`↻ "<title>" is already above — this link loops back`, and in the goal tree that row's `×`
unlinks it, asking first. Every walk over the goal tree ends a branch at a node already on it,
so a loop no longer freezes the goal tree or blanks the goal tree, Milestones or Schedule views.

### Milestone accountability

A milestone is **overdue** when its end date has passed and the work attached to it is not all
done. That work is:

- its **tasks** — everything under its milestone blocks, linked tasks resolved, counted exactly as
  the Milestones tab's `done/total`. A routine counts only through its tree checkbox, so an
  unticked routine keeps a milestone open;
- its **to-learn** — each mind map in the owning goal's `toLearn` that has a waypoint for this
  milestone, reached when the mind map meets *that* waypoint's stage and level.

The end day itself is not late; lateness starts the day after. A milestone with **no tasks and no
to-learn** is never overdue — there is nothing to chase — and its row says *no work attached*. A
milestone with missing or malformed dates is never overdue either.

`scripts/milestone-core.js` (`window.TrackMilestone`) is the one definition of all of this, read by
`progress.html`, `index.html` and `documentations.html`. It holds no date code: each page passes in
its own local "today". It also holds the phase a mind map is in (see "Spaced Interval Review"),
which is why `sir-ks02.html` loads it too.

| Surface | What a late milestone looks like |
| --- | --- |
| ▲ PROJECT → MILESTONES, the row | outlined red, reading `OVERDUE · 5 days · 3 tasks, 1 to-learn left`. A `◎ met/total to-learn` count names the unreached mind maps on hover; a finished milestone reads `✓ done` |
| ▲ PROJECT → MILESTONES, the calendar | its chip runs on past the end day to today, dashed red, with `!` on today |
| Home Universal calendar, Documentations calendar blocks | its bar runs on past the end day as a dashed red tail to today, with one `!` on today's cell. The hover says how late it is and what is left; a late lane pushed past the third shows a red `+N` |
| SCHEDULE and ★ CALENDAR | today's day column and today's month cell carry a `⚑` per late milestone, which opens it in the MILESTONES tab |
| The Schedule's add panels | for today and later, ▲ Chosen pins the leftover tasks in an OVERDUE block above the Directory tree and lists late milestones first in its Milestone tab; ● Learn pins the unreached to-learn at the top of its strip, drawn late — a Declarative or Integrated mind map to study, a Procedural one by its MG |

**A subgoal linked under a second goal** is listed in the MILESTONES tab under each goal it
appears in, the later listing marked `↗ linked from <goal>`. It is the same subgoal, not a copy,
so editing either row edits both. It is counted once in the tab's totals, drawn once on its
calendar, and one click selects one row; the Schedule's `⚑` opens the first listing.

The tail grows by a day every day the milestone stays late, and moves to the new today when a Home
tab is shown again. Switching "Milestone period" off in the Home legend hides tails along with the
bars; the Schedule and the MILESTONES tab still warn.

**The slip record.** Moving the end date of a milestone that is *already late* to a later day —
or clearing its dates — is recorded on the milestone as a slip, and the row shows
`slipped 2× · first due Oct 1`. The warning clears once the new end is today or later; the record
stays. Moving the dates of a milestone that is not late is planning and records nothing. One date
edit — from focusing a date field to leaving it — is one record however many days it passes
through on the way, and if that edit ends back on or before the missed day, it records nothing.
When the milestone is late, the `clear` confirm says that clearing will be recorded.

The milestone date fields save only a complete day inside the calendar's range (2026–2033). Typing
a year no longer writes the intermediate years Chrome passes through on the way, and emptying a
field by keyboard no longer collapses the period: the `clear` button is how dates are removed, and
it asks first.

The record is `slips: [{from, to?, on}]` on the milestone definition, inside `goals` — absent when
there are none. No slot field was added and nothing was migrated.

### Quests

A **quest** is a pointer to work that already exists: a node in the goal tree, or a mind map linked under a goal through `toLearn`. It is a side list the user changes freely — nothing is created, moved, or scheduled by adding one.

The `QUEST` tab in `progress.html` shows two sections:

- **★ Starred** — a flat list. Starring a parent includes everything beneath it but shows **one** row for the parent, because that row stands for the whole subtree, with a count of how many quests that is. A row standing only for itself shows no count, since "1 quest" is noise. `TrackQuest.starRollup` is the one definition of both the collapse and the count.
- **Quests** — the goal tree pruned to branches that contain a quest. An ancestor kept only as context is drawn muted and carries no controls at all: a tick there would complete work the user never selected.

`+ quest` opens a picker over the whole goal tree with a search box. It deliberately does **not** reuse the schedule picker's renderer: that one drops a completed node (a ticked quest must stay visible to untick or un-quest) and drops a node with no leaves (a goal whose only content is linked mind maps is exactly a quest target). Supporting actions, routines and milestone tabs are not offered — the picker is goal content only.

What can be ticked, and what cannot, is a rule rather than an omission:

| Row | Tick |
| --- | --- |
| Leaf task | writes `completed`, through the same `toggleLeaf` the goal tree uses |
| Leaf **routine** | quest-only; see below |
| A node with children | no checkbox — `toggleLeaf` refuses a non-leaf, so one would render, click and do nothing |
| A to-learn mind map | no checkbox — MM completion is computed, never stored |
| A context ancestor | no controls |

A **routine** quest ticks in the tab only. The tick never writes `routineDates`, so it does not affect the real routine completion, and it **resets at the end of the day**. It lives in its own browser key, `track_quest_routine_ticks`, holding `{slotId, day, ids}` — one stored day covers the whole set, so a day that is not today reads as empty. Expiry is structural: there is no timer and no cleanup job.

Quests can be **dragged to arrange** within their own goal, through the `⇅` handle that appears once a group has more than one. The order is a per-node `questOrder`, written across the whole group; a group nobody has dragged carries no key at all and simply follows the goal tree, and an unarranged sibling sorts after the arranged ones rather than jumping to the front. Dragging is the Quest tab's own view and **never restructures the goal tree** — the tree keeps whatever order it had. A drag from another goal is inert. Home mirrors the chosen order without re-deriving it.

Milestone nodes are omitted from Quest entirely. Their children are promoted one level, exactly as the schedule picker already flattens them, so a real task nested under a milestone stays reachable.

Un-questing or un-starring a **node** writes `false` and deletes nothing, so a star left on an un-quested node stays dormant and re-questing restores exactly what was chosen. The two **to-learn** lists follow the opposite rule and delete their key when the last id goes, because nothing sits behind them as a fallback — but the effect is the same, since `starLearn` is read through `questLearn`. Neither control asks for confirmation, for the same reason unmerging a table cell does not: nothing is destroyed, and pressing the same control undoes it. A "clear all quests" button would not be exempt.

`index.html` mirrors the list read-only below the universal calendar, with the same prune and the same rollup, and a link into `progress.html#quest`. It writes nothing — Home's write set is still the slot list alone. Its rows are drawn by `TrackNoteToSelf.questHtml`, the renderer the Note to self pop-up shares (below).

A quest whose mind map was later deleted in KS02 reads as *mind map removed* and stays removable by hand, rather than vanishing.

### Note to self

Every page — Home, Schedule, the Knowledge Record, Documentations and True Storage — carries a thin line across the very top of the screen with a small `v` tab in the middle (the user's 2026-11-08 request). Clicking the `v` drops the **Note to self** panel down over the page; the tab turns into `^`, and the `^`, Escape or a click anywhere else closes it. It is the user's reference board: they put every idea and essential task into Quest themselves, and the panel gathers it with whatever ★ Forced work is pressing.

The panel holds, under today's date:

- **IN PRO**, one block on top (the user's 2026-11-11 request): a single red-edged button reading `IN PRO · N mind maps`, counting the mind maps whose **IN PRO** switch is on in the Knowledge Record. It is **shut until clicked**. A click lists those mind maps under it, in the Knowledge Record's own order, each with its kind (Anchor, Declarative, Procedural or Integrated). A second click hides them. It is shut again every time the panel opens. With no mind map in progress it is the line *No mind map in progress* and no button.
- **⚑ Milestones — active today** (the user's 2026-11-16 request): every milestone whose dates **cover today**, each as **one block of its own**, always shown — there is nothing to click open. A block gives the milestone's name, the goal it belongs to, when it ends (`ends today`, or `ends 30/11`) and what is left (`3 tasks, 1 to-learn left`, `done`, or `no work attached`), soonest end first. The end day itself counts, and so do a finished and an empty milestone, because the rule is the dates alone — the one the Schedule highlights by. A **late** milestone (its end has passed) and one that has not started are **not** listed: the user's choice. With none it is the line *No active milestone*.
- **● SIR — due today or missed** (2026-11-30): for each mind map, its earliest open SIR review (not done, not skipped) when that is due today or earlier. A missed one reads `T2 · missed · due 28/11` with a red `!`; one due today reads `T1 · due today`. Missed ones come first, oldest first. A Procedural mind map's stored sessions are not reviews and are left out, as everywhere else. With none it is the line *No review due today*.
- **★ Forced — in caution or due**, most urgent first:
  - **overdue** — a deadline whose due day has passed and which nobody ticked, oldest first;
  - **due today** — today's deadlines, a ticked one shown green and struck through;
  - **caution** — deadlines today is a chosen caution day of (a legacy `startDate` run-up counts too; a ticked deadline warns on no day);
  - today's **day notes**, with their time when they have one.
- **Quest** — everything the Quest tab holds: ★ Starred with its collapsed counts, then the pruned quest tree, including to-learn mind maps and today's routine ticks.

**Every row is a link.** An IN PRO row opens its mind map in the Knowledge Record (`sir-ks02.html?mm=<id>`, its S&C tab); the switch itself is flipped there, never from the pop-up. A milestone block opens **its goal's page in Documentations → Projects** (`documentations.html?goal=<the goal that holds the milestone>`). An SIR row opens its mind map in the Knowledge Record (`sir-ks02.html?mm=<id>`). Every other row goes into the Schedule page: a deadline opens its own popup in the Schedule, always on its **due** day (so a caution `!` opens the deadline it warns about), a day note opens its day in the Schedule, and a quest row opens the Quest tab. A link from that page to itself differing only in its `#view` reloads the page at that address, because the page reads its view and `?date=` / `&dl=` once, at mount.

It is **read-only**: it writes nothing, not `track_db` and no browser key of its own, and every page load starts with it shut — whether the IN PRO list is open is stored nowhere either. It reads through `TrackStorage.loadDB()` each time it opens, and an open panel redraws when another tab writes (the `storage` event, which the notes widget also raises in its own tab after a Kolb write) and when the tab comes back into view. A closed panel keeps no DOM, and a shut IN PRO block keeps no rows. Which milestones are listed is `TrackMilestone.coveringOn` (the date test `unreachedOn` already used, now spelled once), and the "left" wording is `TrackMilestone.workLabel`, the phrase the overdue label has always carried. With no workspace, an empty workspace, or a database that cannot be read, it says so in a line.

It **floats** over the page and moves nothing, sitting above every header and below every modal. The tab is 56×14px with a mouse and 72×24px under a finger (`(pointer: coarse)`), short on purpose: on the Schedule page, and on the Knowledge Record and True Storage on a phone, a header tab button sits right under the top centre, and most of that button stays clickable. On a phone the panel spans the screen less a 12px margin each side and stops above the bottom tab bar; its rows are 44px targets under a finger. It is never printed.

What the panel holds has one definition, `scripts/note-to-self-core.js` (`window.TrackNoteToSelf`): the due, caution and day-note lists are the ones `TrackCalendar.buildDaySchedule` already returns for Home's day strip, so no caution or due rule is spelled twice; `overdueDeadlines` is the only definition of an overdue deadline; `questHtml` is the Quest row renderer Home's panel also uses; `inProMms` reads which mind maps are in progress (the stored `unclear` flag) for `inProHtml` to draw; `activeMilestones` is `TrackMilestone.coveringOn` over the slot's own milestone report, drawn by `milestonesHtml`; and `sirReviews` is the one definition of which reviews are listed (over `TrackMilestone.liveSessions`), drawn by `sirHtml`. `scripts/note-to-self.js` draws it. To carry it, `progress.html`, `sir-ks02.html` and `true-storage.html` now also load `calendar-core.js`, and the last two `quest-core.js`; the pages' own code does not call either.

### Universal Search

Every page has a round **🔍** button at the bottom right, just above the notes button (the user's 2026-11-26 request). It opens **Universal Search**, which is a folder browser with a search bar on top, so something can be found by where it lives when its name is forgotten. **Ctrl K** (⌘ K on a Mac) or **/** opens it too; `/` does nothing while you are typing in a field.

- **Browsing: the site's own shape.** The top level is the **five pages**, in the site's order: **Home**, **Schedule**, **Knowledge Record**, **Documentations**, **Storages**. Inside each page are its own tabs, named as its bar names them (Schedule: SCHEDULE, ★ CALENDAR, ● LEARN, ▲ PROJECT, ■ ACTIONS; Knowledge Record: CAL, KS02, MG, KS03, KOLB, SRCH; Documentations: Events, Projects; Storages: SOURCE DUMP, FILES). Home has no tabs, so its three panels stand in (Workspaces, Universal calendar, Quest), with the **✎ Notes** widget beside them (Sorted, Journal, Kolbs). Clicking a page, a tab, or a folder search makes for dated things (Day notes, Deadlines, Timetable classes, a month) **goes into it**. The crumbs at the top grow, and clicking a crumb goes back up.
- **A sub-tab is a heading, not a folder.** A tab's sub-tabs are headings inside that tab's list, each with its own Go →, and what each shows is listed under its heading. KS03 shows MULTIVERSE, then SOURCE DUMP with the dumps under it. MG shows TIMELINE with every MG change, then LEVELS. ▲ PROJECT shows PROGRESSION with the goals, MILESTONES with the milestones, then QUEST. SRCH's LIST and DIRECTORY show the same tree, and KOLB's ALL and UNLINKED the same Kolbs, so each of those tabs is one plain list. A sub-tab with no address of its own (SOURCE DUMP, LEVELS, +LIN LOG, DIRECTORY, UNLINKED) has a Go → that opens its tab and says which button to press. The arrow keys pass over headings.
- **What you made is shown, opened out, not gone into.** Clicking a mind map (from SRCH down), a Kolb or MG change, a goal or sub-goal, a task or milestone, a documentation page, a source dump or text block, a storage, a FILES folder or file, a day note, deadline, class, action, note or journal day only **selects** it. Its details show beside the list with **everything inside it opened out to the last leaf**: a mind map's sub-mind-maps, down to the bottom. **Kolbs and MG changes are shown only for the mind map you clicked** (the user's 2026-12-01 request: "Don't need this on overall of MM — I need it only appear on clicking a MM"): its own are at the top of its tree, and the ones belonging to the mind maps below it are left out. Clicking one of those lower mind maps goes into it, and its Kolbs and MG changes are listed there. Clicking a name in that tree **moves the search there**, not the page: into it if it holds something, or to the folder it is in with it chosen if it is a leaf. From there you can search again. Its own top line goes into the thing itself. A loop back to something already above it is drawn **↻** and not followed.
- **Where things live.** Everything is filed where its page shows it. Mind maps are under SRCH, nested as stored, each holding its sub-mind-maps, then its Kolbs and MG changes, newest first. A Kolb or MG change with no mind map is under KOLB or MG → TIMELINE. Source dumps are under KS03 → SOURCE DUMP, each holding its sub-dumps and text blocks. Goals are under Documentations → Projects, each holding its sub-goals and tasks, its milestones, then its project pages. Pages with no goal are under Events. The Schedule's dated things are under SCHEDULE in month folders, newest month first. Storages' tags and the FILES tree are under Storages. Something shown in two tabs is listed in both (a Kolb is also under KOLB and in the notes widget's Kolbs; a dump is also under Storages → SOURCE DUMP; a goal is also under ▲ PROJECT → PROGRESSION), but it is ranked and its path is shown by where it lives.
- **Searching.** The box searches **the folder you are in and everything under it**; at the top, everything in the workspace. A result must contain every word you typed, in its name or its text (a mind map's explanation, a Kolb's answers, a text block, a note, a page's tables). Accents and capitals are ignored. **Bigger parents come first**: results are ordered by how near the top of the folder they sit, and each shows its path and the line that matched. Clicking a result that has something inside takes you into it with an empty box, ready to search again inside it, as many times as you like. Sub-tabs are found by name too.
- **Going.** **Only a Go → button takes you to a page**. There is one on every row that has a page, one on each sub-tab heading, one in the details, and one on the bar for the folder you are in, so you can open a bigger parent itself. A mind map, Kolb or MG change opens the mind map in the Knowledge Record. A text block opens its dump there. A goal, task or milestone opens the goal's page in Documentations → Projects. A deadline opens its own popup in the Schedule on its due day, a day note opens its day, and a file opens in FILES. Sorted notes and Journal days have no page; their details say they are in the notes widget. **A Go → to the page you are on does not reload it** (the user's 2026-12-04 request): the page goes straight to what the link names. See "Same-page links" below.
- **Keys.** ↑ ↓ choose a row and show it; Enter goes into a folder or shows the row; **Ctrl Enter** goes to the page; Backspace in an empty box goes up one folder; Escape closes (on a phone, first back from the details).

A mind map under two parents is in both; one already on the crumbs is shown with **↻** and is not entered again. It searches **the workspace that is open**, not the others, and not inside PDFs or images.

It is **read-only and costs the page nothing**: a page loads only the small `scripts/search.js` with the button. The index and the panel (`scripts/search-core.js`, `scripts/search-view.js`) are fetched the first time search opens, and the index is built from `TrackStorage.loadDB()` each time it opens. It writes nothing, not `track_db` and no browser key, so every page load starts closed at the top. An edit in another tab updates an open panel. A closed panel keeps no DOM, the notes button hides while it is open, and it is never printed. The rules are in `docs/contracts/search.md`.

### Same-page links

A link to **the page you are already on** — from Note to self's panel or from a search Go → — **does not reload the page** (the user's 2026-12-04 request: "when I'm already on the page of web and click on things in the same page can you just take me there not reload again"). The panel closes and the page goes straight to what the link names, as a fresh load at that address would show it:

| Page | What a same-page link opens in place |
| --- | --- |
| Schedule | the tab; a day (`?date=`), in DAY mode; a deadline's popup (`&dl=`). A link naming no day leaves the day you were on |
| Knowledge Record | the tab; a mind map (`?mm=`); a source dump (`?dump=`, and `&mm=` rings its section) |
| Documentations | Events; a page (`?page=`), in whichever tab it belongs to; a goal in Projects (`?goal=`) |
| Storages | the tab; a storage (`?storage=`); a source dump (`?dump=`); a file in FILES (`?file=`) |
| Home | scrolls to Workspaces, the Universal calendar or Quest (`#home-workspaces`, `#home-calendar`, `#home-quest`) |

The address bar is updated, so a refresh lands in the same place. **Back** still goes to the page you came from: the address is replaced, not added to the history, as the pages' own tab clicks never were. A link a page cannot show in place — the Schedule's `?goal=` (the hidden goal tree reads it once, at load), or any link while a page is still starting — reloads at that address, which is what every same-page link did before. A link to **another** page loads it, as always. Nothing is written. The mechanism is `scripts/page-nav.js` (`window.TrackPageNav`); each page registers what it does with its own address, using the same steps as its own clicks. The rules are in `docs/contracts/search.md`, "Same-page links".

### Progress and streaks

The Schedule page currently calculates:

- Completed and total actionable work.
- Mind-map learning progress.
- Combined goal percentages.
- Streaks based on LIN activity. A day counts when it holds a LIN change other than a manual
  revert or a new Kolb's reset to S1. The streak counts consecutive stored LIN dates
  backwards from local today, or from yesterday when today has no qualifying activity.
  What counts as an active day is `TrackReview.activeDays` (`scripts/review-core.js`), which
  Home's This week reads too, so the two cannot disagree.
- Milestone and goal visualizations.

### Schedule and supporting actions

Current scheduling behavior includes:

- Four add buttons on every timeline day, one per kind of work: ★ Forced, ● Learn, ▲ Chosen and
  ■ Core Routine (see "The four add buttons" below).
- Day-oriented calendar and timeline views.
- Scheduled goals and tasks.
- Routine tasks.
- Supporting actions and their entries.
- MM schedule entries.
- MG schedule entries.
- Calendar notes.
- Deadlines with hand-picked caution days.
- Source pins connected to scheduled work.
- Drag, touch, expansion, and near-edge interaction behavior.
- A locally stored priority matrix, draggable by mouse and by finger.

The timeline grid covers the whole local day, `00:00`–`24:00`, at a default 64px per hour (day mode
zooms between 32px and 256px). Dragging or top-edge resizing snaps to five minutes and clamps a block
start to the `00:00`–`23:55` range, so every hour of the day is a valid drop target. Hour labels read
`12am` through `11pm`.

**The four add buttons.** Each timeline day header has one button per kind of work a day holds
(docs/CONCEPTS.md, "The Schedule's four kinds of work"). All four are on **every** day, past days
included:

| Button | Opens | Holds |
| --- | --- | --- |
| ★ **Forced** | the day notes, deadlines & timetable picker (it was `☰`) | the day notes and deadlines dated on or after that day — a click adds a block for one on the day, and `＋ Add a block` makes a new day note already on it — and, on its Timetable tab, every timetable class |
| ● **Learn** | every mind map and every MG (it was `◎` and `⊕`) | a pinned strip of what the day's milestone still needs, then `Mind maps` / `Marginal gains` tabs |
| ▲ **Chosen** | the task picker (it was `+`) | the to-do: the goal tree, its routines and its milestones — no supporting actions |
| ■ **Core Routine** | every supporting action (it was the end of the `+` picker) | each action, each routine and each of its steps |

Every panel opens with a slim header naming its button, its contents and the day it adds to, and
caps its width at the screen on a phone. Pressing a button again closes its panel, and opening
one closes any other.

**The day header's four buttons are a 2×2 block on their own full-width row**, below the header's
three-part strip row rather than inside it: ★ Forced and ● Learn on the first line, ▲ Chosen and
■ Core Routine on the second. That placement is what keeps a **week column never narrower than
140px**, so the week view scrolls horizontally only below `56 + 7 × 140 = 1036px` and a 1280px
laptop shows the whole week without scrolling. Day mode is unaffected — its single column is never
at the minimum.

The buttons — then `+ ◎ ⊕ ☰` — used to sit in the header's centre section, between the 36px SIR-session strip and the
notes-and-caution strip that starts at 60px and stretches to 110px for a long title. As one line
they needed `4 × 28 + 3 × 6 = 130px` and the centre had 43px, so the row overflowed — and because a
flex item paints as an atomic unit in document order, that overflow went **underneath** the notes
strip beside it. The notes strip has no background, so `☰` stayed perfectly visible and stopped
answering clicks and taps entirely. Only the ends of the row were lost, and only the right one in
the ordinary case: `◎` and `⊕` were never affected, and `+` spilling left stayed on top of the SIR
strip, an *earlier* sibling. A long title made it worse at that end too — the strip claims 110px,
the row spills far enough left to reach the sticky time column, which is opaque and `z-index: 30`,
so `+` disappeared as well as going dead. It cost nothing on a wide desktop, where columns grow
past the minimum, and made `☰` unusable on a tablet.

Widening the column to 228px fixed that by buying the room, at 88px per column and a 1652px
minimum. Giving the block its own row fixes it **structurally instead**: it spans the whole column,
shares horizontal space with nothing, and there is no width at which a strip can squeeze it. What a
long title now takes width from is the *date*, not the buttons — the centre carries a `min-w-[28px]`
floor at the date circle's own width and the notes strip is allowed to shrink, so flexbox freezes
the centre at 28px and settles the strip at 75px rather than collapsing the centre to nothing.
Measured at a pinned 140px column: bare day `centre 43 / strip 60`, long title `centre 28 /
strip 75`, both with all four buttons hit-testing to themselves on two lines of two.

**Creating work from a day.** ▲ Chosen opens the task picker for that day. Every route out of it —
the goal tree, the Routines and Milestone tabs — only ever **dates a record that already exists**,
and so does every row of ■ Core Routine, so a workspace with nothing schedulable used to leave the
day a dead end: the user had to go to Goals or Supporting Actions, create the thing, come back, and
schedule it.

A **`＋ New task on this day`** bar at the top of Chosen's Directory tab closes that. Expanded it
takes a title, a kind — **Task** or **Routine** — the thing it sits under, and an optional start time
(`09:00` if left blank). Create makes the record **and** puts it on the day the picker was opened
from, in one action. ■ Core Routine has the same bar for an action, **`＋ New action on this day`**:
a title, an optional root action to file it under as a step, and a start time.

Both bars sit outside their panel's scroll area, so a long list cannot push them out of reach — the
case they exist for most is the workspace with nothing to scroll at all. ★ Forced has its own,
`＋ Add a block`, for a day note (see "★ Forced" below). Nothing here is a new stored
field: a Task or Routine is an ordinary node in `goals`, filed with the same
`addChildAndTransferNotes` the Goals panel uses (so the first-child note transfer behaves
identically) and dated through `updateSchedule`, which already writes `routineDates[day]` for a
routine and `scheduledDate`/`scheduledTime` for a task. An action creates an `saActions` record and
the `saEntries` row that puts it on the day, exactly as `assignSAToDate` does — neither half is
useful alone, so both are one click.

**A Task or Routine must be told what it sits under, and the refusal is not repaired.** A top-level
node in `goals` is a *goal*, not a task, so there is nowhere for an unparented one to go: Create is
disabled and the bar names the reason. No "Unfiled" goal is invented to hold it. An action needs no
parent — top level is a real place for one — and may optionally be filed under an existing root
action as a step. Nothing here deletes or clears, so nothing asks for confirmation.

The same refusal covers a parent that has **stopped existing**. `addChildAndTransferNotes` and
`updateSchedule` both walk for an id and return the tree untouched when they do not find one, so a
goal deleted in another tab between this modal opening and Create being pressed would have closed
the modal having written nothing at all — the typed task simply gone, with no error anywhere. The
chosen parent is therefore checked against the live list, and Create refuses and says so.

**● Learn: every mind map and every MG, with what the day still owes on top.** Learn replaces the
two buttons `◎` (add a mind map's study block) and `⊕` (set the day's MG focus), and keeps both
actions as they were: clicking a mind map adds a 60-minute study block and closes the panel;
clicking an MG turns it on or off as that day's focus — the line under the day's buttons, carried
to the following days until changed — and the panel stays open. Turning an MG off asks nothing; it
is an ordinary scheduling toggle (see "Destructive controls").

A **pinned strip** sits above the tabs, in its own capped scroll so it can never push them off the
panel, and lists what the day still owes:

- **MILESTONE NOT REACHED YET** — for each mind map short of its waypoint on the milestone the day
  belongs to:
  - a **Procedural** mind map is pinned by its **MG**, because its progress is its MG level: the MG
    text in amber with `Guitar · Lv 3 → 5 · Chapter one` under it;
  - a **Declarative** or **Integrated** mind map is pinned as a mind map to study, with its gap (`S1 → S3`, and/or a
    level).
- **SIR DUE** — the reviews due that day.

An overdue milestone's work is pinned first and drawn in the danger colour.

The milestone a day belongs to is the one whose dates **cover** it — the Schedule's own rule — plus
any milestone already overdue. A level **equal** to the waypoint is reached, exactly as the MG bar
fills. Example: Guitar at level 3 against Chapter one's 5 is pinned on any day of Chapter one; once
a Kolb records level 5 it is not; on a day in Chapter two it is judged against Chapter two's level.
Below the strip, `Mind maps` and `Marginal gains` tabs list everything else. Strip and tabs are a
**partition** — nothing pinned is listed again — and the filter searches both, by mind-map name and
by MG text.

Milestone pins appear **from today on**. A past day is view-only, as the pickers have always treated
it: it pins no milestone work and has no MG tab — exactly what `◎` was there, since `⊕` had no button
on a past day. SIR DUE is read through `TrackMilestone.liveSessions`, as every other surface draws
sessions; the `◎` picker read storage raw, so a Procedural mind map stored in SIR used to appear
there although it has no SIR.

The rule has one definition, `TrackMilestone.unreachedOn` in `scripts/milestone-core.js`, built on the
same milestone report as the overdue warnings, and it is read in three places: this strip, the
● LEARN → MG tab (see "Marginal Gains") and, through the same `learnLists` this strip uses,
● LEARN → MIND MAPS (see "The Schedule page and its tabs").

**A study block's STRAT button.** In day view a ◎ study block carries `comment`, `⊕` (sources) and
`✎` (notes) in its top-right corner, and a violet `STRAT` in front of them whenever its mind map has
at least one STRAT — its own, or one inherited from any mind map above it (see "Mind maps and
knowledge structure"). A block whose mind map has none anywhere in its lineage has no STRAT button.
It opens a panel under the block listing them in the Knowledge Record's order, farthest ancestor
first and the mind map's own last, each under the name of the mind map it belongs to; a STRAT that
spreads from a mind map above the one it is written on says `spreads from <origin>`. Each name is
a link into the Knowledge Record (`sir-ks02.html?mm=<id>`, which opens that mind map on its S&C
tab). The panel is read-only and writes nothing: a STRAT is edited in the Knowledge Record, which owns `mms`, and a
STRAT added there reaches an open Schedule without a reload. The STRAT, comment, notes and source
panels close each other. Week view has none of these buttons.

**■ Core Routine: every supporting action.** It lists every action from the ACTIONS tab, and under a
routine (a root action with steps) each of its steps, open by default and foldable. `+ all N` on a
routine puts every step on the day in one click, each at its own time — what the old ACTIONS list in
the task picker did. A step's own `+` puts that step on the day alone, which nothing could do
before. A plain action has a `+` of its own. The panel creates actions as well (see above), and
edits or deletes nothing: that stays the ACTIONS tab's.

**Deadlines** are a separate slot field from calendar notes. A deadline is due on one date at a
required time, and carries a title, an optional description, and the list of days it warns on:

```js
{ id, date: 'YYYY-MM-DD', time: 'HH:MM', cautionDates: ['YYYY-MM-DD', …], title, detail, createdAt,
  done, blockOff, blockDuration, blockTime, blockDate, parts }  // all optional — see "Schedule blocks" below
```

**Caution days are chosen one by one, not derived from a span.** `cautionDates` holds exactly the days
the user picked; the gaps between them are ordinary days and carry no mark. Every entry must fall
strictly **before** the due day, which is drawn red on every surface and is never also drawn amber. A
deadline with no `cautionDates` warns on no day at all, which is what every creation path produces.

`TrackCalendar.dlCautionDays` is the one resolver, with the documented twin in `progress.html`, which
does not load `calendar-core.js`. It sorts, de-duplicates, and drops anything malformed or on/after the
due day, so a hand edit, an import or a sync can put nothing on screen that does not belong there.
Because it drops the due day itself, the `d.date !== ds` test that every caution filter used to repeat
is gone — the rule is now structurally impossible to forget at a call site, which is how it was
forgotten once before.

Two storage rules follow, and both are load-bearing:

- **`cautionDates: []` is a real stored value, not an absence.** Clearing every day writes the empty
  list rather than deleting the key. This is deliberately the opposite of `time` and `blockTime`, and
  the reason is the legacy branch below: a deleted key would fall through to it and resurrect the span
  the user just cleared.
- **Every write of `cautionDates` deletes `startDate` in the same spread.** `TrackCalendar.dlWithCautionDays`
  is the one writer and does both, so a record migrates by the act of being edited.

**The legacy `startDate` span.** Before this, a deadline stored one `startDate` and every day through
the due day was a caution day. `progress.html` carries a one-time migration that converts every stored
deadline and removes `startDate`; its guard is the **presence** of that key, so it is idempotent by
construction and needs no `schemaVersion`. A record it has not reached is still read correctly:
`dlCautionDays` expands the old span on the fly. That branch is **not** dead code and must not be
tidied away — an old export imported later, a second device still running the previous version, a
hand-edited file, and a migration write the quota refused all deliver a `startDate` record, and none of
them may lose its run-up. It is also what makes a refused migration write harmless rather than data
loss.

`deadlinesCautionOn(ds)` in `SchedulePanel` returns the **chosen days only**, and only while the
deadline is still outstanding. It matches `deadlinesCaution` in `calendar-core.js`. Every surface reads
them through one of those two helpers rather than filtering at each call site.

Deadlines are created in ★ CALENDAR, next to date notes: a `⏰` hover button in each month
day cell, and a `+` on the DEADLINES header of the selected-day panel. Both open an inline composer
carrying a `Due date` row of its own, seeded to the cell it was opened on, so a deadline can be filed
for any day without navigating there first. Save is blocked until the title, the due time and a
well-formed due date are all present. **This composer sets no caution days** — a new deadline filed
here has none, and they are chosen afterwards in the popup, a click away. The Documentations composer
*does* offer them, because that form holds its picks in a draft and can ask the shared refusal about
them before anything is written. Filing one on another day moves the Schedule to that day, so the new deadline is
never written out of sight. In the month grid a due day shows a red `⏰ HH:MM Title` line and every
chosen caution day shows an amber `! Title` line. The selected-day panel lists deadlines due that day
as editable rows (double-click to edit, `×` to delete) and caution-day deadlines as read-only amber
rows.

On the SCHEDULE tab's timeline, a deadline draws a **red line across its day column at its due time**, on its
own date only, with a clickable diamond and a `HH:MM Title` label. The line paints above every block
state — normal, selected, and picked-up — so a task block can never cover it; its full-width hairline
is click-through, so only the diamond and the label take pointer events and a block underneath stays
draggable and resizable. Each chosen caution day instead shows an amber `!` chip in the day header,
beside the 📌 note chips; the due day shows the red line alone, never both. The red line, the `!`
chips, the month-cell lines, and the caution rows all open the same deadline popup.

**Choosing the caution days.** The popup does it on a **calendar**, in its read view rather than
behind `Edit`. A compact month grid opens on the due day's month with `‹ ›` navigation; clicking a day
toggles it and writes immediately, and a `N caution days · due <date>` readout tracks the count. Days
on or after the due day are disabled, so the due day can never also be amber. Days already holding
this deadline's prep are underlined, and beneath the grid `+3d` / `+7d` / `+14d` **union** the last n
days into whatever is already picked — additive, so they can only add a mark and need no confirmation.
`clear all` removes every day and **asks first**, being the one destructive control here.

**Un-picking a day that holds prep is refused**, with the day named, and nothing is written. Work the
user placed by hand is never moved or dropped for them; they move the block and come back. The check
is `dlStrandedBlockDays` against the proposed set — the same single definition the Edit form uses, so
the two cannot drift.

`Edit` still exists for changing the due date, time, title and description together, and carries no
caution field of its own — the picker above it is already live, so a second copy inside the form
would be two controls writing one field.

**Moving the due day.** `Edit` carries a `Due date` row, above `Due time`. An **existing** deadline's
day also moves from the Documentations edit form, and the two surfaces answer the same move
differently on purpose — see "Authoring" under Documentations calendar blocks. Here the picks are
already committed to `track_db`, so a move that would orphan one is **refused**; there the picks are
held in a draft until Save, so the same move drops them and Cancel puts them back. Placed prep is
refused on both. The due day moves **alone** — this writer never rewrites the chosen days to make
room, because a day the user picked is not ours to drop.

Two refusals guard it, each with its own message. A due day that would land on or before a chosen day
would silently delete that day, so it is **refused** and the days are **named**. A due day that would
leave already-placed prep on a day the deadline no longer occupies is refused the same way. Either way
Save is disabled and the form says which; nothing is clamped, shifted or dropped. Saving keeps the
record itself, so `createdAt`, `docPageId`, `cautionDates`, the tick and above all the **id** survive,
and every `progress.html?date=…&dl=…` link still opens the deadline even though its `date` parameter
now names the old day. The Schedule follows the move: the timeline re-anchors and the month grid opens
on the new month, and a day panel that was already open moves to the new due day while a closed one
stays closed.

`dlDraftValid` — `TrackCalendar.dlDraftValid`, with the documented second copy in `progress.html` —
remains the format gate on a typed due day, so a blank field can never reach storage. The old
`startDate <= date` ordering rule is gone with `startDate`: there is no second stored date left to put
out of order, and with it goes the whole inverted-span hazard class that used to soft-lock the
Documentations edit form.

**Ticking a deadline.** A deadline carries an optional `done` flag, and ticking it makes every `!` it
puts on its chosen days disappear — the month grid, the timeline day headers, the selected-day panel,
the Home calendar and any Documentations calendar block — while the deadline itself stays on its due day
in green with a `✓` and a struck-through title. Nothing is deleted and the chosen days are not rewritten:
`dlDone` only suppresses their *rendering*, so unticking restores exactly the same `!` days.
Absence of the key is "not done", so no existing deadline needed a migration.

The tick is in the popup, on the selected-day panel row as a checkbox, and on a Documentations calendar
block's own rows — the same ownership gate as that block's `✎`/`✕`, because a tick is an edit. The Home
calendar stays read-only and links out to the Schedule instead. Every one of them writes `done` alone,
spreading the stored record. While a deadline is ticked, the popup's caution picker stays live and
editable but dims and reads `· hidden while ticked`, rather than promising marks that are not on screen.

The popup can also be opened straight from a link: `progress.html?date=<due day>&dl=<deadline id>#schedule`
selects the Schedule, anchors the timeline on the due day, and opens that deadline. The id has to match
a stored deadline, so a stale link opens nothing instead of erroring.

**Schedule blocks for day notes and deadlines.** A day note or a deadline is on the hour grid only
once it has been **added from ★ Forced** (below), the way a mind map is only there once ● Learn
adds it. Every pick adds **one block** on the day the panel was opened from, so a deadline can be
given several prep sessions on several days. An item nobody added has no block at all — since
2026-10-21; before that every note and deadline had one automatically, and those automatic blocks
are gone from all three grids (Progress, the Home day preview and a Documentations calendar block).
Nothing was deleted to take them away, and nothing was migrated: the readers stopped drawing them.

Each block is one record in the item's **`parts`** list. A new block carries an id, a `createdAt`
and `done: false`, plus a `date` only when the day differs from the one it would inherit. It has no
title, so it reads as its item and follows a rename, and no time or length, so it **starts where its
item does**: a **deadline's block ends at its due time** (it is the run-up to the deadline, not the
deadline itself) and a **day note's block starts at its time**, at `08:00` for a note with no time of
its own, both 60 minutes long. Dragging or resizing a block writes that block's own `date`, `time`
and `blockDuration`. A block is a first-class block, drawn with a solid border like the ■ Core
Routine and ● Learn blocks: it takes part in the side-by-side overlap layout with goal,
supporting-action and MM blocks, it drags and resizes by mouse and by touch, it has its **own tick**,
`ⓘ` opens its note or deadline, and `✕` takes it off the schedule. The tick is that block's session,
never the deadline's own `done` — that stays in the deadline's popup, where it hides the `!` days. The
`✕` asks first, because it deletes that block's record; removing the last block deletes the `parts`
key, and the item is simply off the grid again. Blocks made with the old `＋` task composer keep
their names and are drawn the same way.

**`✎` notes on every block** (since 2026-11-22, "enable note feature for all blocks"). A day note's
or deadline's block — a sub-task's too — carries the `✎` every other block has in day view: the
same panel (title, details, `Done`; double-click a note to edit it, `Save`), the same `📌` chips
down the block's right edge, each opening its note. Notes belong to **the block**, the timetable
rule: they are stored on that block's part as `notes` (`{id, title, detail, createdAt}`, a task
note's shape), so two blocks of one deadline keep separate notes, and no day note is made and the
item itself is not touched. Deleting a note asks; deleting the last one deletes the `notes` key.
`✕` on the block takes its notes with it, as the prompt already says the block goes. Week view has
no `✎` on any block, as before.

**Sub-tasks (`✂` in ★ Forced).** A note or a deadline can be dissected into named **sub-tasks** —
child tasks of the original, which **is not gone**: its own blocks stay on the grid beside them (the
user's rules, 2026-10-22). They are made in ★ Forced: a row's `✂` opens a name box under it, and each
name added becomes a sub-task **off the schedule**, listed under its original as `not on the
schedule`. Clicking a sub-task's row in a day's ★ Forced puts it on **that** day; its `date` is always
written, so it sits where it was put and never follows the item's own date. Clicking it from another
day **moves** it there: a sub-task is one record with one date, so it is never on two days. On the
grid it is a block under its own name, with its own tick, drag and resize, starting at its own time or
else where the original's block starts. Once an original has sub-tasks, its own blocks have **no
tick** and read **done when every sub-task is** — a parent task's rule. A sub-task block's `✕` takes it
**off the schedule** and keeps it under its original, as a task block's `×` unschedules a task; the `×`
on its row in ★ Forced **deletes** it. Both ask. A deadline's sub-task follows a pick's rules: put on
a day the deadline does not occupy, that day becomes a caution day in the same write, and a deadline
with no real due day refuses it. `TrackCalendar.drawnParts` and `partDone` are the one definitions of
what is drawn and what is done, with their twins in `progress.html`.

The item-level keys the automatic block used — `blockOff`, `blockDuration`, `blockTime` and
`blockDate` — are **legacy**: read, never written by anything but a ★ Forced pick's `blockOff:
false`. `blockDuration`, `blockTime` and `blockDate` are now only where a new block starts and which
day an undated one sits on. A stored `blockOff: true` (the old `remove from schedule`) still hides
every block an item has; picking the item in ★ Forced writes `false`, which shows them again.

An item's blocks and its own identity are separate. **Both surfaces are always drawn**: a note keeps
its day-strip chip and its point marker whatever its blocks are doing, and a deadline keeps its red
due-time hairline and its amber caution run-up. Scheduling something never takes away the way it was
already visible, and taking a block off the grid never makes the item disappear.

**The Task Priority matrix, by finger.** The Eisenhower panel beside the day timeline files each of
the day's tasks, supporting-action entries and MM entries into one of four quadrants, and its chips
move **by finger as well as by mouse**. The mouse path is the HTML5 drag-and-drop API, which never
fires on touch; a second, parallel touch path drives the *same* mutator (`handleMatrixDrop`), so the
insert-before ordering and the `trackPriorityMatrix` write have one definition and cannot drift
between pointer kinds.

The gesture is the **schedule timeline's two-stage model**, deliberately, and not the Documentations
sidebar's one-stage one: **tap a chip to arm it** (it takes the same cyan ring a schedule block
does), then **swipe the armed chip** to move it. The reason for
the extra stage is that the sidebar drags from a *handle*, which is an unambiguous grab affordance,
while here the whole chip is the target — so an unarmed chip has to go on letting the finger scroll
its quadrant list. Nothing declares `touch-action: none`; the touch path calls `preventDefault` only
once a drag has actually begun, from a listener it registers non-passive itself.

**There are two ways out of the armed state, and they apply to the timeline and the matrix
alike:** tap the armed thing again, or **tap any empty space in the Schedule view** — the grid
between blocks, an empty quadrant, the panel headers. The cancel handler sits on the one wrapper
holding both panels, so it has a single definition and covers the timeline and the Task Priority
list together; in day mode the timeline is only 65% of the width, and a tap on the other 35% cancels
just the same. Tapping *any* block or chip is never a cancel — each one stops its own click from
reaching that handler, which is what lets a tap arm something rather than instantly un-arming it.
A *drag* cannot cancel either, for a different reason: it calls `preventDefault`, so the browser
synthesizes no click at all.

**A tap on a control inside a block is the control's alone.** ✎, a 📌 or 📎 chip, the tick, ✂, ⓘ
and × do what they do and leave the block's armed state exactly as it was: a tap neither arms nor
un-arms the block, holding a control opens no resize handles, and a swipe that starts on one scrolls
the grid instead of moving an armed block. That is what the mouse always did, because each control
stops its own `mousedown`. On touch, each block's `onTouchStart` asks `touchOnBlockControl` first.
That one test covers every button and input inside a block plus anything marked
`data-block-control` (the chip containers), so a control added later is covered without a
`stopPropagation` of its own.

Dropping **on a chip** inserts before it and dropping anywhere else in a quadrant appends, exactly as
under a mouse; releasing a chip back on itself is not a move. A ghost label follows the finger, the
quadrant under it outlines (a finger covers the chip it is over, so an append needs a target that is
still visible), the quadrant list auto-scrolls when the finger nears its top or bottom edge, and
`touchcancel` — which iPadOS fires instead of `touchend` when the system takes a gesture over —
abandons the drag without re-filing anything. Arming and un-arming are selection, not edits: neither
writes a byte. A dropped chip stays armed, so it can be moved again straight away.

**Work can be scheduled on any day.** A block's own `date` puts it on a day that is not its item's —
so a deadline's prep can live on an earlier caution day, or be spread across several. An undated
block sits on the item's legacy `blockDate` if it has one, else on the item's own `date`. The item's
chip, marker, due line and caution run-up all stay on the item's own `date` regardless. Every block
of a deadline must sit on a day the deadline **occupies** — one of its chosen caution days, or the due
day itself. That is set membership, not a range: a day that merely falls between two chosen ones is
outside it. A ★ Forced pick on any other day makes that day a caution day in the same write (below);
a horizontal drag SNAPS to the nearest allowed day; and un-picking a caution day or moving the due day
in a way that would strand a placed block is **refused** with the offending day named. A deadline
with no blocks has nothing to strand, so no edit of it is refused, whatever legacy keys it carries.
`TrackCalendar.blockDays` is the one definition of which days an item's blocks sit on, with its twin
in `progress.html`. Nothing here moves or clamps a day the user chose; the user moves the block and
comes back. A day note's block has no such restriction and may go anywhere.

The days a deadline's block may be dragged to are read **when the drag starts**, from the deadline as
it is then, and carried with the drag. The Schedule's pointer listeners are installed once, when it
mounts; they used to read the deadlines as they were at that moment, so a caution day added since —
which every ★ Forced pick on a new day does — was unknown to the drag, and the block just put there
snapped onto the due day the first time it was dragged.

A drag therefore writes a block's own `date`/`time` and **never** the item's `date` or `time`. That is
load-bearing for a deadline: moving a *due* day remains the sole business of its edit form, which is
the one path that refuses an orphaned caution day and stranded prep. A run-up that would begin before
`00:00` is clipped at the top of the grid and shortened, so it still ends on its due time rather than
being pushed past it.

**★ Forced** (it was the `☰` button) is the first of the four in each timeline day header — what
the day imposes — and lists every
day note and deadline in the slot **dated on or after the day it was opened from** — not only that
day's, but never an earlier one — as **one flat list in chronological order** by each item's own date
and time. The panel is opened from a day in order to put work on it, so it **looks forward from that
day and never back**: an item belonging to an earlier day is not listed, and the text filter cannot
reach one either. The cut is on the item's **own date**, the date the row reads out, and never on the
day its block happens to sit on — so moving a block never moves an item in or out of the list. It is
also relative to the day **clicked**, not to today: a column further out lists strictly less than an
earlier one, and an earlier item is reached by opening the panel from a day on or before it. When
everything in the slot is behind the cutoff the panel says so and names the day, rather than
reporting an empty workspace. The rows belonging to the day the panel was opened on are tinted
and scrolled into view. `All` / `Notes` / `Deadlines` tabs and a text filter narrow it. Each row
shows its **own date and time as a read-out** (they are changed from the item and nowhere else),
the days its blocks already sit on, and `ⓘ`, which opens that item's popup.

**A row does one thing, the thing ● Learn's and ■ Core Routine's rows do: clicking it adds a block
for that item on the day the panel was opened from, and closes the panel.** Picking it again adds
another. The user replaced the row's old controls — `＋` (a task composer that defaulted to the
item's own day rather than the opened one), `remove from schedule`, `＋ add block back` and `reset
to due time` — on 2026-10-21; a block now comes off with its own `✕` on the grid.

- **A deadline picked on a day it does not occupy makes that day a caution day**, in the same write
  as the block, so the block always sits on a day the deadline occupies. The row says so before the
  click (`also makes <day> one of its caution days`). The chosen days only grow, through the one
  caution writer, so nothing can strand; removing the block later leaves the caution day as it is.
- A deadline whose due day is not a real day is still listed, since this is the only surface it
  appears on, but its row is marked refused (`aria-disabled`) and says why, and the writer refuses
  the pick, leaving the panel open on the reason.
- A legacy item whose blocks the old `remove from schedule` hid says how many; picking it shows
  them again beside the new one.

Beside `ⓘ`, a row's **`✂`** opens a name box for its **sub-tasks** (see "Sub-tasks" above), and they
are listed under the row, each with the day and time it is on or `not on the schedule`. Clicking one
puts it on the day the panel was opened from — or moves it there — under the same caution-day and
refusal rules as the row, and closes the panel; its `×` deletes it.

Adding a block, naming a sub-task and putting one on a day delete nothing, so they do not ask; a
sub-task's `×` deletes it, so it does.

**`＋ Add a block`** (since 2026-11-22) sits above the list on the `All` and `Notes` tabs, outside
its scroll area. It makes a **new day note and its block in one action**, so a block no note
exists for yet no longer means a trip to ★ CALENDAR and back. Expanded it takes a title, an
optional detail, the day (seeded to the one the panel was opened from) and a start and end. Add
writes an ordinary `calendarNotes` record — dated on that day, `time` at the start, no `docPageId`
(it was authored in the Schedule), no `detail` key when the detail is blank — carrying one part,
exactly as a pick would add one; the part stores its `blockDuration` only when the block is not
60 minutes long, and inherits its day and start from the note. The note then behaves like any
other: its chip and point marker, its row here, its popup. Add closes the panel so the block is in
view, and one filed on another day moves the Schedule there. The refusal is the Timetable tab's
`＋ Add a block`'s, word for word: a title, a start and an end, an end after the start, a real
day. The `Deadlines` tab has no bar — it would make something that tab does not list — and the
Timetable tab keeps its own, for a class. Nothing is deleted, so nothing asks.

**The Timetable tab** is the fourth, and a different list with different rules: every timetable
class — see "A pasted timetable" below — laid out like KS02's +LIN LOG. A class no longer opens a
card of its own on the grid, so this is where **every detail** lives:

- **Latest first, never cut off.** Dated lectures are grouped by their own day, latest day first,
  and by time inside a day; unlike the notes and deadlines tabs, an earlier day is listed too. A
  weekly class is **one card** in an **EVERY WEEK** group at the top, because it is one class and
  Documentations lists it as one row. A one-off whose day is malformed is listed under NO DAY rather
  than becoming unreachable. The day the panel was opened from is tinted and scrolled to.
- **Groups fold and cards open** (▶/▼, ▼/▲), and `▼ open all` / `▶ close all` flips every one at once.
  None of that is stored. The LIN log's editable day title is not copied: it is a field of its own.
- **A card** shows the time, title, detail, the day or the weekly rule and range, where the class
  came from (its page, *added in the Schedule*, or a page that no longer exists), its notes, and the
  days it was removed from. `✎ edit` opens a Save/Cancel form: title, detail, start and end, and the
  day — or, for a weekly class, the weekday and range, with a reminder that it changes every week. A
  blank detail or range end writes no key, an end before its start is refused, and so is an inverted
  range, as in the paste dialog.
- **`remove from schedule` and `＋ add back`** take a class off one day and put it back. Both write
  `skips` and delete nothing, and each undoes the other, so neither asks. A weekly class lists each
  removed day with its own `＋`.
- **`＋ Add a block`** makes a one-off class on the day the panel was opened from (the day is
  editable): title, optional detail, start and end. It belongs to no documentation page.

### Floating notes

`notes-widget.js` mounts a floating notes widget on every page, with its rules in
`notes-core.js` (`window.TrackNotes`). It holds two kinds of note, a small Kolb cycle —
draft freely under the day, then sort what survives into a note of its own — and a third
tab for the Kolbs themselves.

- **Sorted** notes, the `notes` list: the user's own notes, added with `+ Add note`,
  each with a topic and content, deleted with a confirmation.
- The **Journal**, the `dateNotes` map: exactly **one draft per local calendar day**,
  fixed by its date. Its tab was called **Date** until 2026-10-08 and was renamed so it
  is never mistaken for a calendar **day note** (`calendarNotes`, on the Schedule and
  the calendars), which is a different thing. Only the visible word changed. Nothing is
  created ahead of time. The **Journal** tab always shows
  **Today** first, then `Go to day`, which opens the calendar pop-up, then `Journey`
  (below), then every other day holding text, newest first, each with its tag. A day is written on its first
  non-blank text, and its key is **deleted** when the text is emptied, so an empty day
  and an untouched day are the same state. `🗑` clears a day after a confirmation; on a
  day holding nothing it asks nothing, and on a locked day (below) it is unavailable.
- **Tags.** Every written day carries exactly one of three, chosen in a row of buttons
  above its text: red **unclear**, green **cleared**, orchid **Eternal**. **Unclear is
  the default**: a written day with no tag chosen is unclear, so every note written
  before tags existed shows red without anything having been rewritten. A day with
  **nothing written** has no tag and no colour, and its buttons stay disabled until
  the first character is typed. Emptying an unclear day's text deletes the day;
  written again, it starts over at unclear. Changing a tag asks nothing. It is a
  choice between three, undone by pressing the previous one. The same row sits on
  every Journal pane side by side, and the picker's filter also matches tag words.
- **Cleared and Eternal lock the text.** A green or purple day is **read-only**: its
  words can still be highlighted and copied, sent from with `Send`, and opened beside
  another note with `⧉`, but they cannot be typed into or cleared, and a line under
  the tag buttons says so. Its text box carries a stripe in the tag's colour. Choosing
  **unclear** unlocks the day; choosing cleared or Eternal again locks it. `🗑` is
  unavailable on a locked day and asks nothing. Side by side, `Send` never writes into
  a locked pane, and with every other open note locked it says so instead.
- **The calendar pop-up.** `Go to day`, in the Journal tab and in the picker's Journal tab,
  opens a month calendar over the page, Sunday first like the Home and Documentations
  calendars. Every written day is **filled with its tag's colour**, with a small `?`,
  `✓` or `∞` so red and green can be told apart without colour vision; an unwritten
  day stays plain. Today is ringed. `‹`, `›` and `Today` move between months, as do
  the arrow keys and PageUp/PageDown; Escape, `✕` or a click outside closes it.
  Choosing a day opens it. In the picker, a day already open beside another is
  disabled. The pop-up itself writes nothing.
- **Journey.** The Journal tab's `Journey` button, with how many days are Eternal,
  opens every **Eternal** day as a book: full screen, **read only**, and always on its
  title page, *To myself, / For myself, / The Finest of FIn*. It reads `dateNotes` and
  writes nothing anywhere — no `track_db` change, no key of its own, so it remembers no
  page. Only Eternal days are bound, **oldest first**. Each starts a **fresh page**
  headed with its date as `Tuesday 20/10/2026`, and a long day runs on over as many
  pages as it needs.
  - **Two layouts, by fit.** Where two pages of a readable width fit side by side (a
    desktop, a landscape tablet), the book lies open like a real one: the marbled inside
    of the cover on the left, the title page on the right. On a phone, a portrait
    tablet or a narrow window, one page fills the screen.
  - **It moves only by turning a page.** Drag or swipe a page, tap or click its side,
    press the arrow keys, PageUp/PageDown or Space, or roll the wheel. Each turns
    exactly one sheet, which curls over with the next page on its back; alone, the
    back shows the page's own ink through the paper. A sheet let go before a quarter
    turn falls back. A mouse resting near a corner lifts it a little. There is no
    scrolling and no contents page.
  - `✕` or Escape closes it, back to the Journal.
  - **It stays current.** A day made Eternal, or unmade, in another tab is bound in or
    taken out while the book is open. A change of screen size cuts the pages again.
    Both keep the reader on the same passage.
  - **Thai** breaks between words, never inside one, and never parts a vowel or tone
    mark from its letter.
  - **The look.** The paper, leather and marbled endpaper are drawn, not photographed,
    and look the same in Grit and Night. The lettering is three open-licence typefaces
    embedded in `scripts/journey-fonts.js`:
    - Fondamento, with Charm for Thai;
    - IM Fell English SC, for the dates;
    - Cinzel Decorative, for the title.

    `node tools/build-journey-fonts.js` writes that file, from Google Fonts. Should it
    ever be the empty placeholder again, the book uses a serif fallback.
  - **Ink, not print.** The writing is drawn into the paper rather than laid on it. Each
    stroke wavers a little, as a hand does. Its edge spreads unevenly into the fibre,
    its thinnest strokes carry less ink, and the ink pools unevenly. The paper's grain
    shows through even the darkest stroke. The rules and the title page's frame waver
    the same way without breaking up. And each day is written in **quill dips**: dark
    from the well, thinner toward the end of a line or so, dark again after the next
    dip. The dips fall between words (Thai words included), follow the day rather than
    the page, and so stay where they were when the pages are cut again.
- **Kolbs** (the user's request of 2026-11-05). The third tab is the slot's own `kolbs`
  list — the very records the Knowledge Record's KOLB tab shows, nothing copied — **latest
  first** by date. Clicking one opens it in the panel to be **edited**: its mind map
  (Procedural only, or none), "reflecting on a previous Kolb?", every question of the four
  steps in the Knowledge Record's order, and the level, whose name and pre-written MG show
  under it, with `Use the pre-written MG` to put that MG into MG add. Text saves on the
  usual debounce; a level or a yes/no saves at once. An edit is saved exactly as the KOLB
  tab's `SAVE CHANGES` saves it: an MG edit follows into the Kolb's MG change and its mind
  map's MG, and the level into the mind map. **Moving** a Kolb to another mind map is an
  arrival and resets a Procedural mind map to S1, asking first when that deletes hidden SIR
  sessions; Cancel puts the choice back and writes nothing.
  - **`+ New Kolb` starts a draft**, the `kolbDrafts` list. A draft is **kept as it is
    written** — it survives closing the panel, a reload and another device — but it is
    **not a Kolb**: the Knowledge Record, the MG history, the level and the schedule never
    see it. It is drawn like a Kolb in **grey**, with a dashed `Draft` chip, above the
    Kolbs, the most recently edited first. A new draft is stored only once something is
    written into it, so opening `+ New Kolb` and leaving writes nothing.
  - **`Done`** makes the draft a Kolb, dated today (the local day), through the same writer
    as the Knowledge Record's SAVE — its MG change, its level, the reset to S1 and the
    question before deleting SIR sessions — and removes the draft **in the same write**.
    With nothing written, `Done` says so and does nothing. A draft whose mind map has gone
    or is no longer Procedural is not done until another is chosen (or none).
  - **`🗑` discards a draft** after a confirmation, and asks nothing for a new draft that
    was never written. Deleting or duplicating a **Kolb** stays on the Knowledge Record's
    KOLB tab.
  - Unlike the Knowledge Record's form, the widget never writes the level's pre-written MG
    into MG add by itself; the button does it when asked.
- **Side by side.** `⧉` on any note opens a picker (tabs `Sorted | Journal | Kolbs`, a filter,
  `+ New sorted note`, and `+ New Kolb` on the Kolbs tab). A Journal day opens it on Sorted,
  a Sorted note and a Kolb on Journal. A Kolb or a draft is a pane like any other: the whole
  form scrolling inside it, a draft grey with its `Done` and `🗑` under the form. `Done` in
  a pane keeps the pane, now showing the Kolb. The picker's filter finds a Kolb by any of
  its words, its mind map, or `draft`.
  Picking a note turns the widget into a **full-screen view** of both, left and right
  above 720px and stacked below it. Every pane is editable unless its day is locked;
  `＋ Open another` adds
  more, up to **four**; `⇄` swaps a pane's note; `✕` closes one. Closing down to one
  note returns to the panel's single-note view, and `⤡` does that at any time. A
  note already open is never offered again. Dividers between panes drag by mouse or
  finger (double-click evens them out). Their sizes are layout, kept in memory and
  never stored. While the view is open the page behind it does not scroll.
- **Send.** Highlight text in a pane and press `Send` to append it, on a line of its
  own, to another open note. With several other notes open it asks which, listing
  Sorted notes first, then Kolbs and drafts, then Journal days. A Kolb pane takes Send into
  **one field** — the one last clicked into, "Describe the experience" until then — which
  is marked `· Send lands here` and named in the menu; it sends from that field too. The source is left untouched, so moving rather than copying
  means deleting it yourself. With nothing highlighted the button explains that
  rather than doing nothing.
- Collapsed, list, detail and picker views, and a resizable panel.
- Migration of older global notes into the active slot.

**Saving.** Each editor saves on a 300ms debounce into the note it was **opened on**,
and every view change first lands whatever is still pending. The widget used to
decide which note to save into when the timer fired. That dropped the last
keystrokes before `×`, wrote a note's text into the next note opened within 300ms,
and let a note reopened at once show its old text. Each pane also keeps writing to
the **workspace** it was opened in, even if another tab switches the active one. If
that workspace is gone, nothing is written. A Sorted note deleted in another tab is
never recreated: its pane says **"⚠ Not saved — this note was deleted elsewhere"**,
and a refused write says so the same way. A tag is saved the moment it is pressed,
through the same saver and after any text still pending, so a tag pressed straight
after a day's first words lands with them. Every save is a fresh read-modify-write of
`notes`, `dateNotes` or `kolbDrafts` alone — except a Kolb's, which also writes the
Knowledge Record's `kolbs`, `mgChanges`, `mms`, `sessions` and `linChanges`, only those its
writer changed, merged into the same fresh read. A Knowledge Record open in the **same tab**
hears such a write (the widget raises the `storage` event every page already listens for), so
its next autosave cannot put its old list back over the Kolb just saved. A draft finished or
discarded in another tab is never brought back by words typed into it here: the pane says
**"⚠ Not saved — this draft was finished or discarded elsewhere"**. A list view refreshes when another tab edits notes; an
open editor's text does not, so two tabs typing into the *same* note still end with
the last write. An open editor's **tag** does follow another tab at once, so a day
locked elsewhere freezes here too. The lock is enforced by the writer as well, so
words typed before that lock arrived are refused rather than saved over it: the
editor says **"⚠ Not saved — this day was locked elsewhere"**, freezes, and keeps the
words on screen to copy.

Legacy `track_global_notes` adoption resolves the same slot the widget displays: the stored
`activeSlotId` when it exists, otherwise the first slot. The legacy key is removed only
after `TrackStorage.saveDB()` confirms that the merged notes landed. If there is no slot,
the write is refused (including quota or blocked-data refusal), or saving throws, the key
stays as the only recoverable copy. A valid legacy payload whose notes list is empty is
still cleaned up without requiring a slot write.

### Documentations

`documentations.html` is a Notion-style documentation workspace with two sidebar tabs. **Events** holds the pages it always held — external events and information — and everything below describes it. **Projects** is the goal tree from Progress, drawn as pages and editable in place; it is described under [Projects](#projects-the-goal-tree-as-pages). The Events tab currently supports:

- Nested pages in a sidebar tree (any depth, flat `parentId` structure like source dumps), with expand/collapse, add page, add sub-page, and cascade delete with a count confirmation.
- Drag to nest and drag to arrange, ported from the Progress goal tree: every sidebar row carries two handles — `⠿` (indigo) drags the page onto another page to nest it as that page's last child (auto-expanding a collapsed target), and `⇅` (green) drags it before/after a target row by vertical midpoint, adopting the target's parent so one drag can also move a page between parents or out to root level. Dropping the `⠿` handle on the "Pages" header promotes a page to top level. Drops onto the page itself or any of its own descendants are refused outright (a `parentId` cycle would make the whole subtree unreachable).
- **Both handles work by finger as well as by mouse.** The mouse path is the HTML5 drag-and-drop API, which never fires on touch; a second, parallel touch path drives the *same* three mutators (`nestPage`, `arrangePage`, `promotePageToRoot`), so the cycle refusal and the splice logic have one definition and cannot drift between pointer kinds. Pressing a handle starts the drag immediately — no arming step, because a handle is an unambiguous grab affordance — while a finger anywhere else in the row still scrolls the sidebar; `touch-action: none` on the handles is what separates the two. A ghost chip follows the finger, the row underneath lights up exactly as it does under a mouse, the list auto-scrolls when the finger nears the top or bottom edge, and `touchcancel` (which iPadOS fires instead of `touchend` when the system takes a gesture over) abandons the drag without moving anything.
- Where hover does not exist (`@media (hover: none)`), the row's `⠿ ⇅ ＋ ☆ ✕` cluster is permanently visible instead of hover-revealed — otherwise the drag handles would be unreachable by finger and the touch path above would be pointless. It is *not* enlarged there: it keeps its normal size inline beside the page title, exactly the one-line layout desktop shows on hover. Five 44px targets would need 220px in a 240px column and so force the row to wrap, which doubles the height of every row; the full-screen mode below is where 44px row targets live instead. Only `⛶` and the "Pages" `＋` are enlarged on touch, since each sits alone on its own row. The separate `★` badge is hidden there because the permanent `☆` button already shows `★` for a favourited page.
- **A `⛶` button at the top of the sidebar expands it to fill the viewport**, with 16px rows, 44px controls and a wider indent. Picking a page selects it *and* exits, so it is one tap in, one tap to a page, out; `✕` and `Escape` also exit. It is `position: fixed` at `z-index: 50`, which covers the page header and the theme toggle while staying under the notes widget and the storage/sync banners, and its bottom padding clears the notes-widget button so the last row stays tappable.
- A Favorites sidebar section toggled per page from either of two star buttons that share the same `favorite` field: the small one revealed on hover in the sidebar page row, and a large touch-sized one at the right end of the page's toolbar row.
- A per-page emoji icon chosen from a picker grid or typed freely.
- Block-based editing: H1/H2/H3/paragraph text, dividers, tables (editable cells, add/remove/move rows and columns, merged cells, per-cell alignment, a configurable number of header rows and columns), images, and label + url link blocks rendered exactly like source-dump links.
- **Tables can merge cells.** Click a cell, then `⇥ merge right` or `⇩ merge down` in the block's hover chrome; `⤫ unmerge` splits it back. A button is disabled with an explanatory tooltip when the operation would run off the grid or absorb a region that is already merged. Merging **hides** the covered cells and never clears them, so unmerging restores what was typed — which is why neither control asks for confirmation, while `− row` and `− col` still do. Removing a row or column a merged cell reached into **clamps** that cell to fit rather than deleting it.
- **Table columns are draggable.** Hover a table and every internal column boundary grows a handle; drag it and the column takes width from its neighbour, so the table always fills its line and can never be pushed off the page. Widths are stored per table as **percentages**, not pixels, so they hold up when the sidebar is collapsed or thrown full screen and they print at the proportions on screen. `⇔ auto width` puts every column back to an equal share and asks first, being the one control here that clears a stored field. A table nobody has resized stores no widths at all and is drawn with equal columns.
- **Table cells wrap.** A cell is a growing textarea rather than a one-line input, so a value longer than its column runs onto a second line and the row gets taller — visible on screen and in the exported PDF, where a long value used to be silently cut off at the column edge.
- **A cell merged downward fills with text.** A cell spanning several rows is as tall as all of them, and its text box is now that tall too, so a click anywhere in it puts the caret in the text and typing runs down into the space. It used to be one line pinned to the top of the cell, with everything below it unclickable — visible space that could hold nothing. The height is computed rather than declared: Chrome resolves neither `height: 100%` nor `min-height: 100%` against a table cell, so `AutoTextarea` floors its own measured content height at the cell's, and re-measures when a **neighbouring** row grows and makes the merged cell taller.
- **A whole row or column can be moved.** Click a cell, then `↑ row`, `↓ row`, `← col` or `→ col`. One press is one step, and the step is a **band**: a merged region travels as a single piece, and a plain row next to a two-row merge steps clear over the whole thing rather than into the middle of it, so a click always moves something by a whole line however the table is spanned. `merges` and `colWidths` are remapped with the cells, so a merged region keeps the text it was holding and a resized column keeps its width. The selection follows the line it moved, so pressing the same button twice moves the same row twice. At either end the button is disabled and its tooltip says which end — and when a merge glues the whole axis together, as a full-width `| Total | << | << |` footer does to every column, the tooltip says *that* instead, because "already the first column" would be true of a one-column table and useless here. Reordering **inside** a merged region is not offered: the region would keep its extent while its visible cell started showing text that had been hidden, which looks like loss even though nothing is lost. Unmerge first. Nothing is deleted and moving back undoes it exactly, so — like merge and unmerge — these ask no confirmation, while `− row` and `− col` still do. Note that the header styling is positional: a row moved into the `header rows: N` band **becomes** a bold header row.
- **Cells can be aligned, one at a time.** Click a cell, then `left` / `centre` / `right` or `top` / `middle` / `bottom` in the hover chrome. The active button shows as pressed, and pressing it again puts that axis back to the default — there is no separate "none". Alignment is stored beside the grid, keyed by coordinate like `merges`, so the cell text itself never changes shape; it survives a row or column being moved (it travels with its cell) and is dropped when its row or column is removed. An alignment on a cell hidden by a merge is kept, so unmerging restores it along with the text. Nothing here deletes anything, so none of these ask for confirmation.
- **The header is configurable.** `header rows: N` and `header cols: N` in the chrome cycle how many leading rows and columns draw bold — `0` for a table with no header, `2` for a two-row header, and a header column down the left for the first time. Absence means what tables always did (one header row), and setting a count back to its default deletes the key rather than storing it. The counts are positional on purpose: move a row to the top and it *becomes* the header, because "the first N rows are headers" is what a header row means — that used to be an undocumented consequence of the fixed row-0 styling and is now the declared rule. A count larger than the table (after `− row`) is clamped when drawn but kept in storage, so `+ row` restores it.
- **A table can be pasted in as text**, through `▦ Paste table` in the block menu. It accepts the `::: track-table` pipe-grid format, in which `<<` marks a cell merged with the one to its left and `^^` one merged with the cell above; the fence and the outer pipes are optional and a markdown separator row is skipped, so an ordinary markdown table pastes correctly too. A separator row carrying colons (`|:---|--:|`) additionally sets those columns' alignment on the way past, and a pipe-less `head: N` / `headcol: N` line inside the fence sets the header counts — both optional, and an ordinary markdown table still stores exactly the shape it always did. The dialog previews the parse — headers and alignment included — through the same renderer the page uses, Insert stores the very block the preview rendered (`blockFromParse` has one definition for both), and it **refuses** a table whose rows disagree on cell count, whose markers point off the grid, or whose merged region is not a rectangle, naming the offending line. Nothing is inserted while an error is showing. The dialog also carries a copyable, structure-first brief to hand an AI with the image: it makes the complete table authoritative for border geometry, close-up crops authoritative for small text, forbids inferring a merge from alignment or an empty cell, and asks for a clearer image instead of guessing when a border or character is ambiguous. Text beyond the table's outside border is kept out of the grid and returned as a separate `Outside text` list, so a nearby heading, caption, or note cannot become an invented merged row. `TABLE-PASTE.md` is the longer version with image-quality guidance and worked examples.
- A **Reference source dump** popup that shows the active slot's source-dump tree fully expanded — every nesting level and every leaf `{label, url}` link visible at once — and inserts a picked link as a link block carrying `dumpRef: {dumpId, linkId, urlId}` provenance. The block shows a "from: <dump title>" badge that degrades to "source removed" if the source is later deleted.
- Images chosen from disk are downscaled (max dimension 1000px) and stored as compressed JPEG data-URIs inside the page, so they export, import, and cloud-sync with the slot. There is no size gate on inserting one: cloud sync gzips and chunks the workspace, so images no longer threaten it. The header instead shows a plain workspace-size readout plus a cloud sync state (`✓ synced`, `↻ syncing…`, `⚠ sync failed`, `⚠ conflict`, or `· local only`), read from `window.TrackSync`. The size turns amber only past ~4 MB, which tracks the browser's own `localStorage` quota rather than any cloud limit.
- **Calendar blocks** — see below.
- Export/share via **Export / PDF**: a print stylesheet hides all app chrome and forces light colors; the browser print dialog then saves the page as PDF (or prints it). Calendar blocks are exempt from the colour flattening, since their dots and milestone bars carry meaning in colour; their controls, filter bar and composers are hidden instead.

Pages are stored in the per-slot `docPages` field, and day notes and deadlines authored from a page go into the shared `calendarNotes` and `deadlines` fields. Every write touches exactly one slot key and is a fresh read-modify-write of `track_db`, so nothing another page or tab owns is ever rebuilt from this page's snapshot; the page also refreshes from `storage` events so other tabs' edits appear. On a completely empty install it creates a default slot; if unmigrated legacy Progress/KS02 data is detected instead, it asks the user to open those pages (or Home) first rather than risk orphaning the legacy data.

`documentations.html?page=<docPages id>` opens straight to that page — the counterpart of `progress.html?date=`, and what the origin links in the Schedule point at. An unknown id is ignored and the usual "first favorite, else first root" selection applies. A page attached to a goal opens in the Projects tab, under its goal.

#### Projects: the goal tree as pages

The **Projects** tab shows the slot's goals as a sidebar tree. Every goal and sub-goal **is** a page here, found by its id in `goals`, and nothing about it is copied into `docPages`. That is why nesting, promoting or reordering a sub-goal — here or in Progress — can never leave anything out of step: the page follows the id.

- **A goal's page** shows its path, its progress, one **Directory**, and its **to-learn** mind maps. The directory draws the goal's children in their stored order — a sub-goal as a row that opens its own page (with a `📄` count when pages are attached to it), each task as a block with its sub-tasks indented under it — together with the **links to the documentation pages attached to the goal**, wherever they were put. A link to a task already above it is drawn as one `↻` row, never followed. A **milestone is a highlighted area** around the tasks inside it, never a task block: cyan, red while overdue (with Progress's own wording, e.g. *OVERDUE · 12 days · 1 task left*), emerald when done. Below the directory: `＋ sub-goal`, `＋ link` (an existing sub-goal, duplicated here — see below), `＋ task` and `＋ milestone` (these two only while the goal has no sub-goals, Progress's rule) and `＋ page`.
- **Every row of the directory moves, by mouse and by finger.** `⠿` dropped onto a row puts the dragged one **inside** it; `⇅` dropped on a row puts it **before or after** it, by which half of the row it lands on. Tasks and milestone areas nest into a task (a milestone also takes tasks) and reorder among their siblings, through the same `goal-core.js` writers Progress uses; a sub-goal nests into another sub-goal and reorders by the sidebar's rules. A drop that would move nothing — into the row's own parent, into its own subtree, `⇅` beside a row under a different parent — is refused while dragging: the row does not light up, and nothing is written. Nothing drops onto a page link. A task drawn through a link is the original's, elsewhere, and does not drag. On a touch-first device the handles are always shown.
- **A page's link goes anywhere on its goal's page** — the user's main ask. `⇅` puts it before or after any row: between two tasks, between sub-goal rows, under a task's sub-tasks, inside a milestone. `⠿` onto a task or a milestone puts it at the end of that list; onto a sub-goal row it **moves the page to that sub-goal** (it is then that sub-goal's page); onto another page link it makes the page that page's sub-page; onto a goal or page row in the sidebar it does what the sidebar's own `⠿` does there. `⇅` also puts it **in the To learn list**, above or below any mind map's row, and back out again the same way; the To learn section is drawn whenever it holds a link, even with no mind maps. A mind map's row takes nothing else. A drop that leaves the page looking as it did writes nothing. Clicking a link opens the page, and a `+N` says how many pages are inside it.
- **Everything in the goal tree can be edited** except mind maps: titles, ticks, adding and deleting tasks and sub-goals, and deleting the goal itself. Clicking a task opens the **task window** in the middle of the screen over a dimmed page: title, done, and — once the task is on a day — its time and length; there is no date field, because a task's day is set on the Schedule, which the window links to (as it does for a routine, whose days are set there too); notes, sub-tasks, moving it up, down or under another task, unlinking a linked task, and deleting it. A move under a task that another tab has deleted since it was picked is refused, says so, and changes nothing. Each field saves as it is left, and every way out — `✕`, Escape, a click outside, `done` — saves what was typed first. A task opened from a link edits the one original and says so.
- **Mind maps are read-only.** To-learn lists each mind map with its phase and target, linking to it in the Knowledge Record. Linking mind maps and setting targets stays in the goal tree: `edit ↗` beside the heading opens it there, on this goal (see "The Schedule page and its tabs").
- **Milestones are named on the area itself** and removed with its `✕` (asks; its tasks are kept, and the area becomes an ordinary task holding them). `＋ milestone` creates a definition and its area in one step. **Their dates are set in Schedule → ▲ Project → Milestones, not here**: the area shows its period as a tooltip on its name and its `⚑`, and has no date field. A defined milestone no block uses yet is drawn empty under the directory with `＋ place`.
- **The sidebar has the Events gestures, by mouse and by finger.** `⠿` dropped on another goal makes it a sub-goal there. A goal holding work of its own gets an automatic `original`/`default` sub-goal first, exactly as Progress does, with its quest flags travelling with its to-learn. `⇅` reorders among siblings. `⠿` dropped on the **Goals** header makes a sub-goal a goal. A drop that would move nothing is refused rather than half-done: onto the goal's own parent, into its own sub-goal, or `⇅` beside a goal under a different parent. On a touch-first device a goal row arms on the first tap and opens on the second, like a page row. `＋` beside **Goals** adds a goal.
- **Pages under a goal.** `＋ page` on a goal (on its page, or `+` on its sidebar row) adds a documentation page under it, with its link at the top of the directory. A page can be attached to any goal or sub-goal from its toolbar (`🎯 Attach to goal…`), by dropping its `⠿` on a goal row in the sidebar, or by dropping its link's `⠿` on a sub-goal row, and sent back with `→ Events`. A page's sub-pages always go with it. A sub-goal with pages shows them in the sidebar and as links on its page, and in Progress its row carries a **`📄` link**: one page opens that page, several open the goal in Projects. `documentations.html?goal=<id>` opens a goal's page, and the Schedule page links there: every goal and sub-goal in ▲ PROJECT → PROGRESSION, and in the goal tree **`↗ Projects`** in the active goal's header and a `↗` on every sub-goal row while it is hovered. The other way, a goal's page carries **`↗ Goal tree`** in its header (`progress.html?goal=<id>#progress`), which opens the tree on the ultimate goal that holds it.
- **Deleting a goal never deletes its pages.** The prompt counts them. They stay, listed under **Detached — goal deleted**, until they are attached to another goal or sent to Events.
- **A sub-goal can be duplicated under other goals — one sub-goal, several places.** `＋ link` on any goal's or sub-goal's page — beside `＋ sub-goal` — lists every sub-goal you already have that can go there (never one already there, the goal itself, or one holding it) and puts a **duplicate** of it there. The sub-goal itself is the **head**, and stays where it is: the place its record stands. Both are labelled, in the sidebar, in a directory and in ▲ PROJECT → PROGRESSION, and a page reached either way says where every place is and which one you are in. A duplicate opens in **its own place** — its own path, its own breadcrumb — and editing it there edits the one sub-goal: its title, tasks, ticks and pages are the head's, so the places cannot drift apart. Every place is equally editable; the head only marks where the record stands. `Make this the head` on a duplicate's page swaps the two places, changing nothing else. `remove this duplicate` asks, and removes only that place. Deleting the head asks too and **deletes nothing**: its first duplicate in goal order becomes the head and keeps everything in it, pages included — to delete the sub-goal itself, remove its duplicates first. A duplicate is the linked sub-goal Progress has always stored (`{id, linkedTaskId, isLink, isSubGoal}`), so nothing was migrated; sub-goals nested inside a duplicated one still open at the head's place.

A page's goal is stored as an optional `goalId` on the **top** page of a subtree only. A sub-page belongs to whatever its top page belongs to, and Events is the absence of the key. Nothing was migrated: every page stored before this existed is an Events page.

Where its link sits is an optional `goalPlace: {parentId, afterId}` on the same page: the list it is in (the goal itself, or a task or milestone area in the goal's own directory — never inside a sub-goal or a link) and the row it follows, `afterId` absent for the top of that list. A link in the To learn list stores `goalPlace: {area: 'learn', afterId}` instead, `afterId` being the mind map it follows (absent for the top of the list); a mind map no longer in the goal's to-learn reads as the top of the list, and no goal edit re-places such a link. Absence of the whole key is the top of the goal's directory, which is where every page attached before this existed is drawn; links sharing one spot keep the pages' order. A place that no longer resolves is drawn at the top of its list (or of the goal) and is never rewritten by reading it. Anything that changes the page's goal or makes it a sub-page deletes the key. When a row moves or is deleted **from Projects**, a link that followed it moves up to the row before it, and a link inside a row that left the goal's directory goes to where that row stood; links inside a row that moves go with it. A row dropped where it already stood has not moved, and links that come to share one spot stay in the order they were drawn. An edit made **in Progress** does not re-place links: a link still follows its row while the row stays in the same list, but one whose row left that list or was deleted there is drawn at the top of the list, and one whose whole list left the goal's directory at the top of the goal. `scripts/project-core.js` (`window.TrackProject`) is the one definition of that rule and of every page move. Every goal edit is `scripts/goal-core.js` (`window.TrackGoals`) — the same functions Progress calls — run over a **fresh read** of `goals`, which this page does not own. An open Progress tab picks the change up on its next `storage` refresh.

#### Calendar blocks

**🗓 Calendar** in the add-block menu drops a calendar into the page body. It behaves like any other block: several can coexist on a page, and the hover chrome moves and deletes them.

A calendar shows the same aggregation as the Universal calendar on Home — month grid, today highlight, milestone period bars (a late milestone's dashed red tail included), category dots, and a click-to-open day detail with the read-only day timeline — plus the two things a documentation page can author itself: **day notes** and **deadlines**. Both are written into the shared slot arrays, so they appear on the Progress Schedule and the Home calendar like any others.

**Authoring.** `+ note` and `+ deadline` on the selected day's panel open an inline composer. Both deadline forms — the composer and `✎` — carry a `Due on` date, seeded to the selected cell while composing and to the stored record while editing, so a deadline can be filed for or moved to any day from any page; either way the calendar follows it to that day. Save is gated on `TrackCalendar.dlDraftValid` in both modes, and a blank date is refused with the reason shown rather than repaired.

Moving an existing due day back over days already marked as caution days **drops those marks**, silently and visibly: the resolver that stores the list is the same one the picker reads, so the count falls and the cells lock as the date changes, and `Cancel` restores every one of them. This is deliberately the opposite of the Progress popup, which writes each pick straight to `track_db` and therefore has to refuse the same move; a draft with a Cancel can afford to drop what a committed list cannot. What neither will drop is **placed prep** — if a scheduled block would be left on a day the deadline no longer occupies, Save is refused and the day is named, on both surfaces.

**Choosing the caution days.** Both deadline forms carry the same month picker, below the description. A cell toggles a day; `+3d` / `+7d` / `+14d` union the last *n* days into whatever is already picked; `clear all` empties the list. The due day and every day after it are drawn locked, because the due day is red on every surface and must never also be amber.

Unlike the Progress popup's picker, this one holds its picks in the **draft** and writes them on Save, because this form has a Cancel to honour — nothing reaches `track_db` until Save, and Cancel restores every day. That is also why `clear all` here asks no confirmation while the Progress one does: it destroys nothing yet.

**Un-picking a day that holds prep is refused here too**, with the day named and underlined, through the same single `TrackCalendar.dlStrandedBlockDays` the Progress picker calls — this page holds the refusal by asking for it, not by repeating it. Save is gated on the same check, so a stranding set cannot be written even if the click path is later changed. While composing there is nothing to refuse: a deadline that does not exist yet has no prep, which is what lets one picker serve both forms. If the typed due day moves *before* a day already picked, that day simply stops counting — the readout is what `dlWithCautionDays` says it would store, so what is shown and what is saved cannot disagree.

**Filtering.** A new calendar shows everything. The filter bar switches any of thirteen categories off: Kolb / MG change, LIN record, Floating note, Source dump, Milestones, Goal tasks & routines, Supporting actions, MM sessions, SIR sessions, MG focus, Day notes, Deadlines, and **Documentation**. Everything added from Documentations — notes *and* deadlines, from any page — answers to that single Documentation key, and correspondingly the Day notes and Deadlines keys cover only items authored in the Schedule. The block stores the switched-**off** keys (`hidden: []` means show all), so a category added later is on by default for calendars that already exist. "Show all" clears the set. Filters are per block; Home keeps its own five legend toggles in a separate browser key, and the Schedule has none.

**Ownership.** Items added from Documentations carry `docPageId`, the id of the page that added them. A calendar highlights and exclusively edits the items within its scope, which the header button toggles between **this page** and **this page + sub-pages** (the default, resolved through the same descendant walk the sidebar drag uses). Items from any other documentation page stay visible but read-only, with a `📄 <page title>` chip that opens that page. Items added in the Schedule are visible and read-only with no chip.

Days carrying an owned item get an indigo edge bar on the month grid. For a deadline that means its due day; each of its chosen caution days gets the same bar in amber at reduced opacity, so a long run-up reads as one approaching deadline rather than as many due dates. Days between two chosen ones get no bar. A ticked deadline keeps its due-day bar and loses the amber ones, so the cell highlighting and the `!` rows disappear together.

Deleting a documentation page **does not** delete the notes and deadlines it authored — losing scheduled work to a page delete would be data loss. The delete confirmation says how many items will stay behind. Those items keep their `docPageId` and read as "source page removed". They are **read-only in every calendar block**, including this one: an item whose owner is gone belongs to no page, and handing it to whichever calendar happens to display it would invent an ownership the user never expressed. It stays fully editable from the Progress Schedule, which is the surface that owns these arrays.

Deadlines authored here use the same rules as the Schedule: a title and an `HH:MM` due time. They are created with no caution days, and the row shows how many have since been chosen in the popup. An owned deadline's row also carries a `✓` / `↺` tick button beside its `✎` and `✕`, which is the same `done` flag the Schedule sets; a ticked row turns green and struck through, and its caution rows vanish from the chosen days.

A chosen caution day lists the deadline as a read-only amber `!` row, and that row's text is a button leading to the deadline's **due** day — changing month if it falls in another one. Ownership is unchanged by the jump: the due day is where the page that authored the deadline gets its `✎`/`✕`, and where a stranger's deadline still shows none. The `📄` origin chip beside the row keeps its own job of opening the source page, which is why the row's text is the button rather than the whole row.

**Coming up.** Day notes and deadlines are the two things on a calendar that leave almost no mark on the month grid: neither is a category-dot category, and the edge bar above is drawn only for the items a block owns. Everything else — another page's deadline, anything filed in the Schedule — used to be reachable only by clicking the day it happened to sit on. A **Coming up** list at the foot of every calendar block closes that: every day note and deadline dated **on or after today**, in date-then-time-then-title order, with no click at all.

It is deliberately **not** tied to the month in the grid above it. Paging ‹ › re-draws the grid and leaves the list alone, because what a document's calendar is asked for is what is still ahead. Each row carries its date, a `📌` or `⏰`, the time if the item has one, the title, and — for a deadline — how many caution days it has, the count rather than one row per day, so a three-week run-up stays one line. A ticked deadline stays listed and is drawn struck through in green: the tick suppresses the `!` marks, it has never removed the deadline. The first eight rows show, with `+ N more` for the rest; the list is capped for length, never filtered. When nothing is ahead it says so and **names the cutoff** — "Nothing on or after 2026-09-20" — so an item filed yesterday does not read as lost.

The list obeys the filter bar, so it and the grid can never disagree about what the chips just switched off. It does **not** obey the `⌾` scope: like the day panel it shows every origin, with the same `📄 <page title>` chip and the same highlight on the rows this block owns — an item another page put on the calendar is exactly the item that was hardest to find. Every row is read-only and leads to its own day, moving the grid's month when it needs to; the edit controls stay in the day panel, where the ownership rule already decides who may press them. Nothing about the list is stored: it is always on, and how far it has been expanded is not something the document remembers. It prints, unlike the block's controls, so an exported PDF no longer carries a month grid with nothing saying what is on it.

Day notes take an **optional** time. Left blank — the default, and what every existing note has — the note is a chip in the day strip, as before. Given an `HH:MM`, it is positioned on the hour grid instead and disappears from the strip, so it is never shown twice. Clearing the field removes the time again. Timed notes are positioned but not yet draggable; they are edited through the same popup as any other note.

Each `docPages` entry is:

```js
{
  id,                // string id (never collides with numeric KS02 ids)
  title, icon,       // icon is an emoji or ""
  parentId,          // null = root
  favorite,          // boolean
  createdAt,         // "YYYY-MM-DD", local calendar date
  updatedAt,         // epoch ms
  blocks: [
    { id, type: 'h1'|'h2'|'h3'|'p', text },
    { id, type: 'image', src /* jpeg data-URI */, alt },
    { id, type: 'table',
      rows: [[string]],              // rectangular; a covered cell KEEPS its text
      merges: [{r, c, rs, cs}],      // OPTIONAL — absent means nothing spans
      align: [{r, c, h, v}],         // OPTIONAL — per-cell alignment, keyed like merges
      head: n, headCol: n },         // OPTIONAL — header counts; absent = 1 row, 0 cols
    { id, type: 'link', label, url, dumpRef: {dumpId, linkId, urlId}|null, addedAt },
    { id, type: 'divider' },
    { id, type: 'calendar',
      hidden: [],          // switched-OFF filter keys; [] = show all
      scope: 'subtree' }   // 'subtree' = this page + sub-pages | 'page'
  ]
}
```

A table block's `merges` is **absent** when nothing spans, and clearing the last one
deletes the key rather than storing `[]` — there is no legacy fallback behind it, so
absence is the only spelling of "none". `rows` stays rectangular and a covered cell keeps
its text, which is what makes unmerging a restore rather than a recomputed guess.
`doc-table-core.js` (`window.TrackDocTable`) holds the one definition of that geometry:
`mergeMap` decides which cells are drawn and how far they span, `withRows` re-normalises
after a row or column changes, and `parseTableText` / `formatTableText` are the paste
format in both directions.

A table block's `align` follows the `merges` shape exactly: a parallel list keyed by
coordinate, absent by default, its key deleted when the last entry clears — never a
promotion of cells to objects, which would have broken `rows: [[string]]` and every stored
table with it. `h` is `left|center|right`, `v` is `top|middle|bottom`, either may be
absent, and an entry saying neither is dropped. `alignAt` is the one reader, `withAlign`
the one writer, `setAlign` the per-axis toggle. `head` and `headCol` are the header
counts, stored only away from their defaults (`1` and `0`) and **clamped on read, never on
write** — the deliberate difference from `merges`, which makes `− row` then `+ row` a
restore; `headOf` resolves them and `isHeaderCell` is the one definition of what draws
bold, feeding the editor grid and the paste preview through the same `TableGrid`.

`moveLine` is the one **positional** writer, and it is deliberately not another caller
of `withRows`. That funnel re-normalises merges against the new *bounds*, which is right
for a row added or dropped and wrong for a move: the bounds do not change, the indices
do — sent through it, every merge would keep its old `r`/`c` and silently take over
whichever content had moved into those coordinates. `moveLine` remaps them instead — `align` under the same
permutation — and permutes `colWidths` alongside the cells on a column move.
`withRows` conversely re-normalises `align` against the new bounds (an entry whose row
went is dropped with it, since a later row at that index is a different row) while
leaving `head`/`headCol` untouched for the read-time clamp to handle.

What it moves is a **band**, defined once by `lineBands`: a merge spanning more than one
line glues the boundaries inside it, and a band is a maximal run with no unglued boundary
in it. Bands are contiguous, cover every line, and never overlap, so every merge lies
entirely inside exactly one of them — which is what makes a move a permutation no
rectangle can straddle, and why a merged region can only ever travel whole. Gluing per
*boundary* rather than per region is what makes that transitive for free: two merges
overlapping in the same rows fall out as one band with no second pass. `canMoveLine`
reports the same `{ok, reason}` refusal shape as `canMerge`, plus `span` (how many lines
would travel) and `to` (where the selected line lands, so the caller's selection can
follow it).

A table block's `colWidths` obeys the same absence rule and holds one **percentage** per
column, summing to 100:

```js
{ id, type: 'table', rows: [[string]],
  merges: [{r, c, rs, cs}],    // optional
  colWidths: [number] }        // optional — percentages, one per column
```

Percentages rather than pixels is the load-bearing choice. The table is drawn at width
100%, so a ratio is resolution-independent: it prints at whatever the page turns out to be,
it survives the sidebar changing width, and it makes horizontal overflow impossible —
widening one column narrows its neighbour instead of pushing the table off the page.
`resizeColumn` is the only thing that moves a boundary and it conserves the total;
`withColWidths` is the only writer and it deletes the key when the list empties; `withRows`
re-normalises the widths against the new column count, which is why `+ col` and `− col`
need to know nothing about the field. A table that was never resized has no key, and
`table-layout: fixed` draws its columns equally — exactly what the first drag seeds from.
`colWidths` is layout, not content, so it does **not** travel through the `::: track-table`
paste format in either direction.

A **storage** (`trueStorages`) is:

```js
{
  id,                         // TrackStorage.newId() — a string, so it can never
                              // collide with the numeric nid() counter in KS02
  name,
  createdAt,                  // local calendar day
  parentIds: [],              // the same relationship shape mms use
  link: { label, url },       // optional, and at most one — absent means none
  explanation: '',
  tags: [ { id, dumpId, mmId } ],
  customColor                 // optional, from the canvas fill picker
}
```

A tag names a **pair** — one source-dump leaf and one MM linked inside it — and both halves are
slot-local ids, so a tag only means anything inside the slot that holds it. `trueStoragePos` is a
map of storage id → `{x, y}`, the canvas counterpart of `pos`.

Neither `parentIds` nor `tags` is validated beyond "a list of objects": `mms` carries the
identical `parentIds` exposure and is not validated either, so gating one and not the other would
invent an inconsistent rule. `true-storage-core.js` pays for that choice instead — every nested
list is read through a helper that cannot throw, and the tree builder terminates on a parent cycle.

A day note or deadline authored from a documentation page carries one extra field:

```js
{ ...existing calendarNotes / deadlines fields, docPageId }
```

Its absence means the item was added in the Schedule, so existing data reads exactly as before and no migration is needed. Because it is a field on an item inside an already-registered slot array, it needs no slot-constructor default and no import allow-list entry — whole-object export, the array-level import copy, and the opaque Firebase blob all carry it, and every edit path in `progress.html` spreads the item rather than rebuilding it.

Sibling order in the sidebar is the pages' relative order inside the flat `docPages` array — there is no separate order field. Drag-to-arrange therefore persists by splicing the one moved page to a new array position (and re-parenting is just a `parentId` change), so export/import, Firebase sync, and the slot constructors need no order-specific handling.

#### A pasted timetable, edited on the Schedule

A picture of a timetable — a university term grid, a shift rota — becomes real blocks on the
hour grid through the same route a table does: show the picture to an AI, paste what it gives
back. `🕘 Timetable` adds a block; `🕘 Paste a timetable` opens the dialog. `SCHEDULE-PASTE.md`
is the user-facing spec and the in-page `<details>` carries the same brief behind
**Copy these instructions**.

The format is four cells per row — day, time, title, detail:

```
::: track-schedule
| Mon        | 09:00-10:30 | Mathematics    | Dr Ada · R204 |
| Wed        | 13:00-16:00 | Chemistry lab  | Lab 3         |
| 2026-09-14 | 09:00-10:30 | Makeup lecture |               |
:::
```

**The title is the topic alone; everything else is the detail.** The block drawn on an hour
grid is one line tall, so a title carrying `· Dr Ada · Room 305-306` loses the topic to
truncation — the part actually being scanned for. Split, the title stays readable on the grid
and the detail is reachable in the Timetable list's own column, on the class's card in the Schedule's
★ Forced → Timetable, and in the hover tooltip on all three grids. The block body itself stays
title + time, so a dense day does not become a wall of text.

The detail is **optional and its absence is the default**: a blank cell writes no key, a
three-cell paste is still legal, and every paste and every stored entry that predates the
column works untouched with nothing to migrate. What a paste may not do is **mix widths** —
every row in one paste carries the same number of cells, and a row that disagrees is refused
against its line number. Uniformity is what preserves the format's safety property now that a
cell is optional: a dropped cell is still detected, because it makes its row disagree with the
rest. `⧉ copy as text` emits the fourth column only when something carries a detail, so a
detail-less import round-trips to the exact three columns it was pasted as.

**One format carries both kinds of timetable, and that is the design.** The day cell takes
either a weekday name or a `YYYY-MM-DD` date. A weekday row repeats on every matching day
inside a range set once in the dialog; a dated row happens once. A multi-week term grid and a
one-off day therefore paste through the same parser with no mode for the user to select, and
the two can be mixed freely in one paste. A time cell is a range (`09:00-10:30`) or a bare
start, which falls back to `DEFAULT_BLOCK_MINS`.

Tolerances match the table format — the fence is optional, both ``` and `:::` are accepted,
outer pipes are optional, and markdown separator and header rows are skipped, so an ordinary
markdown table pastes with no extra work. Nothing is ever returned half-parsed.

The classes are drawn on **all three hour grids** — the Progress timeline, the Home calendar and
any Documentations calendar block — as dashed blocks in the timetable grey. **They are edited on
the Progress Schedule** (the user's call, 2026-10-16): pasted or added by hand, a class is
changeable in every way, and Documentations shows the result because it reads the same entries.
On Home and in a Documentations calendar block they stay an inert layer (`pointer-events: none`).

On the Progress timeline a class behaves like a task block:

- **Clicking it arms it; it opens nothing.** A mouse drags it straight away, a right-click shows
  its resize handles, a double-click cycles it forward through an overlap; a finger taps to arm,
  swipes the armed block to move it, and long-presses to resize. It carries no checkbox — a
  lecture is not something you complete.
- **A drag writes the class's own day and time.** A one-off moves its `date`; a weekly class moves
  its weekday and time **every week** — it is one class, and Documentations lists it as one row.
  The ghost of a weekly class only lands on a column inside its range. A resize writes `duration`
  (and `time` from the top edge).
- **✎ (day view) holds its notes** — the notes a task block has, written on the class itself, never
  as a day note. A weekly class's notes show on each of its weeks, as a routine task's do.
- **ⓘ opens its card** in ★ Forced → Timetable, where every detail lives and everything is edited
  (see "★ Forced" above).
- **✕ removes it from that day only**, after a confirmation. The day goes into `skips`, nothing is
  deleted, and the Timetable tab's `＋ add back` restores it.

In the Progress overlap order a class is appended **last**, so a real block overlapping it is in
front until a double-click cycles the class forward. That order decides z-index only, never a
width, so a class still cannot squeeze a real block; a browser case measures the real block with
and without a class behind it. On Home and in Documentations, `buildDaySchedule` still returns
classes in their own `refBlocks` array rather than in `blocks`.

**Deleting for good lives in the Timetable block**: `✕` on a row and `✕ remove all` on an import,
both behind a `window.confirm` that says so. Its rows show the days a class was removed from on the
Schedule. Deleting a documentation page does **not** delete the classes it pasted, the same rule
that keeps day notes alive — they appear in an amber *from a page that no longer exists* section
of any Timetable block. A block **added in the Schedule** belongs to no page, so every Timetable
block lists it in an *added in the Schedule* section, the one place it can be deleted for good —
nothing becomes unreachable. `⚟ Filter` in a calendar block has a **Timetable** entry that
switches the layer off.

### True Storage

`true-storage.html` is the fourth workspace page. It holds **storages**: durable records that
carry their own parent/child structure, one reference link, a free-text explanation, and tags
pointing back into the source material they came from. The relationship model and arrangement
are KS03's, and the nested list is SRCH's format — the difference is that the records are
storages rather than MMs, and that opening one gives an editor rather than a KS02 stage view.

Two tabs, **SOURCE DUMP** and **FILES**, in the header and the phone bar; the page opens on
SOURCE DUMP. **MULTIVERSE and SRCH are hidden, not removed** (since 2026-11-14, the user's
call: "for now … SRCH and Multiverse serve no purpose"): they are off both bars, but `#multiverse`
and `#tree` still open them, a storage still opens from its chip or `?storage=`, and nothing about
the storages or their positions changed. The four views, each reachable by its own hash —
`#multiverse`, `#sourcedump`, `#tree`, `#files`:

- **MULTIVERSE** (hidden) keeps the storage layout. Drag a node to place it, scroll or pinch to zoom,
  drag the background to pan, `+` / `−` / `↺` to zoom and reset, `⊞` to rearrange, a fill-colour
  picker (single click opens the palette, double click toggles it on and off), right-click for
  Duplicate, and arrows from parent to child. Storages have no mind-map types, so every node
  is drawn the same way; a faint outer ring means the storage carries at least one source-dump
  tag. Manual positions persist in `trueStoragePos`, exactly as MM positions persist in `pos`.
- **SOURCE DUMP** — KS02's KS03 → SOURCE DUMP page, here as well. See "The SOURCE DUMP tab"
  below.
- **SRCH** (hidden) — the nested-by-parent/child list, with the same filter box, indent guides, collapse
  toggles and `⇅` drag-to-arrange-among-siblings. Sibling order is the records' order inside
  `trueStorages`; there is no separate order field. A drag onto a node that is **not** a sibling
  is refused rather than applied, because it would reorder the stored array without changing
  anything the user can see.
- **FILES** — folders, Canvas notebooks, `.md` notes and uploaded files (PNG, JPEG, PDF or anything), opened
  in place and kept in Google Drive. See "The FILES tab" below.

#### The SOURCE DUMP tab

The same page as KS02's KS03 → SOURCE DUMP, editing the same data: the breadcrumb and `+ title`,
`navigate` into a title, double-click to rename, `×` to delete a title with everything under it,
and on a leaf the SOURCE & CITE cards — `+ add MM`, `remove`, `+ add text`, `+ citation link`,
`->` to transfer a text block or citation to another MM, and the `STORAGE` chips with
`+ storage`. Deletes ask through the same styled dialog KS02's page uses; untagging a chip asks
through the browser's confirm, with KS02's text.

**Synced, both ways.** An edit made here is in KS02 the moment it is saved, and an edit made in
KS02 appears here — live, in an open tab, through the same `storage` refresh every page uses.
KS02 still owns `sourceDumps` and saves it from its own state; this page writes it **only** as a
fresh read-modify-write of that one key, never from its own copy and never through its
autosave — the same rule KS02 already follows for `trueStorages` and Documentations for day notes
and deadlines. So an edit here cannot undo something KS02 saved a moment earlier. It is **not**
proof against everything: a KS02 tab that saved within the few milliseconds before the `storage`
event reached it could still write its stale list, which is the exposure every page writing a key
it does not own already has.

**One set of writers.** Every edit on either page goes through `source-dump-core.js`
(`window.TrackSourceDump`), so the same click stores the same thing on both. Records made here
take a `TrackStorage.newId()` string id and the *local* day; records made in KS02 keep its
numeric `nid()` ids. A source-dump list therefore holds both kinds, which is safe because every
reader compares stored ids with `===` and nothing converts them.

**Four differences, all because this page is not KS02:**

- An MM's name is a link **into KS02**: `sir-ks02.html?mm=<id>#ks03` opens that MM's detail on
  its S&C tab — what clicking the same name on KS02's own page does. Just before leaving, the page
  rewrites its own history entry to `true-storage.html?dump=<dump>&mm=<mm>#sourcedump`, so
  **Back** returns to the same title with that MM's card briefly ringed.
- A `STORAGE` chip opens that storage **here**, in place; `← back` returns to the same title.
- Tagging a storage from a chip writes this page's own `trueStorages` directly.
- A text block's **file chip opens that file here**, on the FILES tab, instead of loading
  `true-storage.html?file=`.

#### A text block's file

Since 2026-11-14 a **text block** under a mind map's Source & Cite section can be linked to
**one file or note** from the FILES tab, and one file can serve **any number** of text blocks —
the material behind a text is usually a file, so the two are connected both ways:

- **From the text:** `+ file` under a text block opens a picker of every file and note (never a
  folder), each with the folders it is in, and a search over names and folder names. Picking one
  shows a chip, `📄 Slides.pdf` (`📝` for a note); `+ file` then goes, since a block holds one
  file. The chip opens the file in FILES, at its start. `×` unlinks it, asking first ("The file
  itself is not deleted").
- **Where:** on both copies of the SOURCE DUMP page (the leaf card) and on a mind map's S&C tab
  in the Knowledge Record — SOURCE with `+ file` and `×`, BLOCKS with the chip alone. The
  Knowledge Record's chip is a link to `true-storage.html?file=<id>#files`; True Storage's opens
  the file in place.
- **From the file:** a file or note linked to at least one text block shows **Used in N text
  blocks** under its title in FILES. Tapping it lists each block — the title's trail, the mind
  map, then the block's title or first line — and tapping a row opens SOURCE DUMP on that title
  with the mind map's card briefly ringed. Tapping a tab afterwards starts fresh: FILES opens on
  its folders.
- **Starting the link from the file** (the user's 2026-11-16 request): beside "Used in", every
  file and note carries **+ link to a text block**, there even when nothing names the file yet.
  It opens a list of every text block in the workspace, worded like a "Used in" row, with a
  search over those words. Tapping a row links the open file to that block — the same link
  `+ file` makes, so it shows at once as a chip under the text and as a "Used in" row here. A
  block that already has a file is **grey** and says which (`already has Slides.pdf`, or
  `already has a removed file`): a block holds one file, so tapping it only says to unlink it
  there first. A block another tab linked a moment ago is refused the same way, never
  overwritten.
- **What is stored:** the link is the block's own `fileId`, inside `sourceDumps`; nothing is
  added to the file's record, and "Used in" is worked out from the text blocks each time.
  Unlinking deletes the key.
- **Deleting** the file leaves the link: the chip reads *file removed* and keeps its `×`.
  Deleting the text block takes its link with it, and moving a block to another mind map (`->`)
  takes its file along.
- A text section written before text blocks existed (one block made of the section's old `text`)
  cannot hold a file, and shows no `+ file`.

The rules are in `docs/contracts/storages-source-dumps.md` ("A text block's file").

The page itself is a **copy** of KS02's — a documented twin, not a shared file, because each page
is its own inline-Babel app with no module system and the app is supported opened straight from
disk, where a separately loaded JSX file cannot be fetched. What keeps the copy honest is a
browser case that draws both pages from the same data and compares every control they show: a
change to one copy fails it until the other copy follows.

Two smaller behaviours of the shared writers, on both pages: adding a title under a title that
was deleted in another tab is **refused** rather than stored — the new title would name a parent
that no longer exists, so no root would lead to it — and a transfer onto the MM a block already
belongs to changes nothing (the picker never offered it; the old handler would have dropped the
block).

Both canvases use [graph-layout.js](scripts/graph-layout.js). Only the Knowledge Record
groups its circles by membership in Integrated.

#### The FILES tab

A place to keep and open files on the iPad and the laptop, organised like Notability's
library and laid out like SRCH → DIRECTORY. Reached from the header, the phone bar, or
`true-storage.html#files`.

- **Left:** every folder, note and file in a fold-open tree, with a filter that keeps a
  match's folders. A phone keeps it in a drawer (`☰`). **Right:** the open folder's page —
  its trail, `← back`, and its contents as tiles with a type icon, the name, the size and
  where the bytes are ("only on this device", "Uploading 42%", "in Drive · on this device").
- **New Canvas** creates a notebook in the current folder. Tap the title to rename
  it. Each new page is portrait A4 (210 × 297 mm) with pale blue lines 7 mm apart
  and a red margin. Use **+ Page** at the bottom, or open **Pages** for thumbnails,
  grid, bookmarks, insert, duplicate, move up or down and delete. Deleting a page
  asks first. The final sheet stays.
- **`+`** on every folder page: **New note (.md)**, **New folder**, **Upload files…** (several at
  once; an iPad offers Photos, Camera and Files; a laptop also takes a drop onto the page).
  Any file type can be added.
- **Opening:** an image fits the screen (tap `100%`, double-tap, or pinch to zoom); a PDF
  opens in PDF.js with `−` / `+` / Fit zoom and pages drawn only as they scroll near, so a
  100 MB file stays smooth; a note opens in an editor that saves half a second after typing
  stops, with a **Preview** (Markdown, sanitised by DOMPurify, links opening in a new tab).
  A `.md` upload up to 256 KB becomes a note; a bigger one opens read-only. Text shows as
  text; anything else shows its name and size. Every file has **⬇ Download**, and where the
  browser can, **Share / Open in…** (the iPad share sheet: send a PDF to Notability, save to
  Files).
- **Write on Canvas, a PDF, an image or a note’s Preview.** The toolbar underlines
  the current tool. Use the second row for colour, width and eraser settings.
  - **Pen** makes a solid, fixed-width line, even with a pressure-sensitive stylus.
    **Pencil** has a lighter texture. **Highlighter** lets the page show through.
    Pick a width and colour separately for each tool. Tap the active tool again for
    finger scrolling or PDF text selection. A stylus can still write with drawing off.
    **Hand** moves the page without adding ink. The chevron opens the tool list.
  - **Eraser** offers three sizes. **Whole** removes a stroke. **Partial** cuts
    out the section you rub. **Undo** restores one gesture at a time. **Redo** reapplies it.
  - **+** in the toolbox inserts a picture from the device, camera where available,
    or another FILES entry. Pasting and dropping a picture also work. Use **Tt** to
    place or edit a text box and choose size, colour and alignment.
  - **Lasso** selects by tap or by circling several objects. Drag to move, pull the
    corner to resize, or use the action row to lock, group, rotate, crop pictures,
    edit text, change stacking order, copy, cut, paste, duplicate or delete. The
    chevron offers recolouring. Cut and Delete ask first.
  - In Canvas, drag the dotted handle to move the toolbox. **More** includes zoom,
    fit, full screen, rename, delete and text-block links. Existing documents keep
    their own page and file controls.
- **Select a PDF's typed text** by dragging over it with no tool on (press and hold on an
  iPad). A small bar appears at the selection: **Copy**, or one of the four highlighter colours
  to **highlight exactly those words** — stored as boxes over the lines, erased like any mark.
  A scanned PDF has no typed text, so there is nothing to select or find in it.
- **On a note:** Preview shows the note on a white sheet of one fixed width (scaled down on a
  narrow screen), so the notebook tools work on it as they do on a PDF page. The ink is kept
  with the note but is **not tied to the words**: edit the text above a stroke and the stroke
  stays where it was drawn. Edit mode shows no ink. On a phone a note with no ink reads as
  ordinary flowing text until a tool is turned on.
- **Turning pages in a PDF:** a rail on the right edge shows `▲`, the page you are on, the
  number of pages and `▼`. Tap the page number for a pad, type a page, and **Go to page N**
  (a page the PDF does not have is refused). An iPad uses the pad's own keys, so the keyboard
  does not cover the page; a laptop can type and press Enter.
- **`▦ Pages`** opens a panel of page thumbnails beside the PDF (full-screen on a phone), with
  each page's marks drawn on it. Tap a thumbnail to go there. The menu at its top chooses the
  list:
  - **All pages** — every page.
  - **Bookmarks** — pages you bookmarked. Bookmark a page with the ribbon on its thumbnail or
    `🔖` in the toolbar (the page you are on); the same tap takes it off, without asking.
  - **Notes** — pages you highlighted or wrote on.
  - **Outline** — your pins, by page. **Tap a pin's block to turn it on: it glows, and the
    viewer shows only that pin's pages.** Tap more pins to add theirs (each page once, in
    page order, with its real number); tap a glowing pin again to turn it off. **With none
    on, every page shows.** While any is on, the rail's `▲` / `▼` step only through the shown
    pages, the page counter reads `Page 40 · 14 of 120 shown`, the pad refuses a page that is
    not shown ("Page 6 is not shown"), and every list in the panel and Find cover only the
    shown pages. The page you are reading stays in view when it is still shown; otherwise a
    pin turned on opens at its first page and one turned off at the nearest page still
    shown. **Nothing is saved:** which pins are on lasts while the file is open, and the
    file opens with none on. A pin deleted (here or on the other device) is simply no longer on.
  - `⤢ Grid` shows the same list as a grid over the viewer; choosing a page there closes
    it. `⤡ Side panel` goes back.
- **The page you chose stays the page you are on** when anything changes the width or the
  set of pages: closing or opening `▦ Pages`, zooming, full screen, turning pins on or off,
  and a page of another size being drawn above it.
- **Find** (the box at the top of the panel) searches the PDF's typed text and **only the
  pages the list shows**: all of them, the bookmarked ones, the pinned ones, or only the
  pins turned on. The list narrows to the pages that match, each with its count ("6 results on 4
  pages"), and every match is boxed in orange on the page. Case and repeated spaces do not
  matter.
- **Pin pages under a name:** `📌 Pin` asks for a name and **pages From … To** (the page you
  are on is filled in; "Pages 3–9" is suggested as the name). One page or a range, typed as
  page numbers; a range that ends before it starts, or a page the PDF does not have, cannot
  be saved. Pins are the panel's **Outline**: tap a pin's block to turn it on or off (above),
  `✎` to change its name or pages, `🗑` to delete (this asks). The pin's first page shows a small `📌 name · p. 3–9` flag at its top.
  When a save is refused, the pin dialog keeps the typed name and page range and explains why.
  A new or edited pin must fit within the file's shared 256 KB limit for highlights, pins and bookmarks.
- **`⤢ Full screen`** (in the toolbar of an open PDF or image, and of a note in Preview) lays
  the file over the whole window, and asks the browser for its own full screen where it
  allows one. The page, the zoom and an open `▦ Pages` panel carry over both ways. The tools
  move into a **strip on the side**: drag it anywhere by its grip `⠿` (mouse, finger or
  Pencil — dragging it never draws), and it opens in the same place next time on this device
  (`track_files_tools_pos`, kept in the browser, not in Track's data). `✕` at the bottom of
  the strip or **Escape** leaves; an open pad or dialog takes Escape first. The eraser's
  **Undo** still shows above it.
- **Export and share** (arrow out of a box) makes a separate copy. **Download** and
  **Share / Open in…** on a source file still use the original bytes.
  - **PDF** is the default. Choose a page range, preview it, and independently include
    handwriting, highlights, text boxes, inserted pictures, paper lines and the source
    page where applicable. Text and pictures already printed on a source page belong
    to that page. For instance, keep the source and highlights and uncheck handwriting
    to share a worksheet without your answers.
  - A normal PDF reader shows page images. Source links and text selection are flattened.
    **Keep editable in Track** includes an attachment for the chosen layers only.
    Upload that PDF to FILES to edit them. Included pictures retain pixels outside a crop.
    Turn this option off to share just the visible result, including when hiding part of
    a picture. Other PDF editors may discard attachments.
  - **Canvas** downloads an editable `.trackcanvas` backup with all pages, writing,
    text, inserted pictures, groups and page navigation. A source file or note becomes
    a page background. Upload the backup to create an independent notebook.
  - **PNG** and **JPEG** save one selected page with the same visibility choices.
    After generating a file, **Share** is available where the browser supports it.
- **Rename** (`✎` on an open item, or on one ticked tile in **Select**) keeps the extension;
  an empty name cannot be saved. A file in Drive is renamed there too.
- **Move** the way DIRECTORY does: hold a tile about 0.4s until it rises, then drag it
  between tiles to reorder, onto the middle of a folder tile or a folder row on the left to
  move it there, or onto **⤒ Top level** (shown in the filter's place while something is
  lifted). Tree rows drag the same way. Ticked tiles move together. A folder into its own
  branch, or anything onto a file, turns red, writes nothing and says why. A finger that
  moves before the hold scrolls; a tap opens. On a phone, a tile held at the left edge opens
  the drawer for the drop. No drag asks.
- **Delete** (`🗑`, or `🗑 Delete N` in Select) always asks, and says what happens: a folder's
  contents move up to its parent (or the top level) and are not deleted; a note's text cannot
  be restored; a file in Drive goes to **Drive's trash** for 30 days; a file not yet uploaded
  cannot be restored; a file's or a note's marks go with it ("Its 14 highlights, 2 pen
  strokes, 3 pins and 1 bookmark go with it").

**Where it lives.** The folder tree, names, order, sizes and Drive ids — each note's text, and
legacy marks, pins, bookmarks and references to notebook data — are kept in the slot
field `files`. Workspace sync and workspace backups carry those references. For a
portable backup, export **Canvas**. It includes the actual notebook and pictures.

Track saves notebook edits locally first. A failed save offers **Retry** and leaves
the last successful version in place. Export a copy before leaving if you see an
unsaved-edits warning. Notebook uploads use separate versions, so older copies can
remain in Drive. A file's
**bytes never enter `track_db`**: they go to Google Drive, into a "Track Files" folder, and
each device keeps a copy in IndexedDB (`track_files_v1`) so a file opens again instantly and
offline, and an upload survives a reload. Track asks the browser to keep that storage
(`navigator.storage.persist()`). **Free up**, under the tree, removes this device's copies of
files already in Drive (never one still waiting to upload); opening one downloads it again.

**Google Drive.** Track asks only for `drive.file`: it can see the files it made and nothing
else in your Drive. Uploads are resumable, in 8 MiB chunks, and continue from the last chunk
after a dropped connection. Folders, names and notes never need Drive.

**Drive connects by itself, as far as a browser allows** (the user's 2026-11-16 request).
Google's sign-in for a browser-only app is always a small Google window; its pass lasts about
an hour and Google offers no silent renewal. So:

- **Opening FILES asks once.** Where the browser allows pop-ups for the site, Google's window
  flashes open and shut and Drive is connected, with no button pressed.
- **Where the browser blocks that window, the first tap anywhere in FILES connects** — a tap is
  what lets the window open — and the Drive line reads *connects on your next tap* meanwhile.
  One automatic attempt and one tap attempt a page load: a window you close, or a tap that
  fails, ends it, and **Connect Drive** stays for doing it by hand.
- **The pass is kept for the tab it was made in**, until its own expiry (`sessionStorage`,
  key `track_drive_token_v1`). A reload, or coming back to Storages in the same tab inside the
  hour, connects with no window and no request to Google at all. It is never written to
  `track_db`, `localStorage` or IndexedDB, never synced or exported, and a second tab starts
  without it. When it runs out the Drive line says so by itself, and Google's sign-in is
  fetched then so **Connect Drive** answers at once.
- **Disconnect**, beside the Drive line while connected, forgets the pass and its kept copy.
  It deletes no data and asks nothing; the tab then stays disconnected until **Connect Drive**.

None of this has been run against the real Google: the suite stubs the sign-in. The OAuth client id is the Firebase
project's own Web client (`CONFIG.clientId` in `scripts/file-store.js`, filled in on
2026-11-13; it is public and grants nothing by itself). Emptied, Drive would be "not set up"
again and FILES would keep files on the device that added them.

**No lag elsewhere.** When FILES first opens, Track loads `file-store.js`, the Canvas scripts and
`files-view.js`, and PDF.js, the Markdown renderer and Google's sign-in only
when a viewer or Drive first needs them. The exception is the small, pure `files-core.js` (with
`mm-tree-core.js`), which this page and the Knowledge Record load with the page so a text
block's file chip can show a file's name; Home, Progress and Documentations fetch none of it.

**Opening a file from elsewhere:** `true-storage.html?file=<id>#files` opens that file or note
(an id naming nothing opens FILES at the top). A file linked to text blocks shows **Used in N
text blocks**, and every file and note carries **+ link to a text block** — see "A text
block's file" above.

The rules for the key, the database and Drive are `docs/contracts/files.md`.

### Parent cycles

`parentIds` is plural and the tree editor allows more than one parent,
including one of its own descendants. A cycle is therefore reachable through ordinary use, and it
can also arrive from another device through sync or from hand-edited data.

Every traversal over that graph is guarded, and they all agree on one contract:

> a repeated node is drawn once, and its branch ends there.

Multiverse starts from `TrackMMTree.roots` on each side. This gives even a loop with no
parent outside it a starting point. It places each map once and draws every arrow.
In the storage canvas, `leafCount` counts a node already on the stack as one leaf, and
`layout` carries a per-path `seen` set — per-path, not global, because a diamond (two parents
sharing one child) is legal and must still be drawn under both parents. A component made
*entirely* of a cycle has no root for the walk to start from, so its nodes are fanned around the
centre by the catch-all rather than stacked on one point, which matters because `applyRepulsion`
cannot separate exactly coincident nodes — identical coordinates give the push no direction.

This is deliberately tolerance, not prevention. The picker still allows a cycle; the code survives
one. Prevention alone would not help the cycles that already exist in stored data.

The Schedule page reads mind-map parents in one place, a goal's TO LEARN tree
(`TrackGoals.buildToLearnTree`), which follows the same contract. A cycle with no root above it
would be reached from no root at all, so its first member is drawn as a root instead: no linked
mind map can drop out of the list. ● LEARN → MIND MAPS was a second such tree until 2026-11-15; it
is now a flat list that reads no parent, so a loop cannot hide a mind map from it.
(Goal-tree *links* are a different graph and are prevented as well as tolerated — see "Goals,
tasks, and milestones".)

SRCH → DIRECTORY's tree follows the contract too, through `TrackMMTree.roots` in
`mm-tree-core.js`, and closes the gap SRCH → LIST still has: a loop with nothing above it gets one
entry, its earliest stored member, so none of its mind maps is missing from the tree. A drag there
**refuses** a move into the moving mind map's own branch — the one place a mind-map cycle is
prevented rather than only survived; the Parents & Children picker still allows one.

A mind map's STRATs are read **upward** through the same graph, by `TrackStrat.stratsFor` in
`strat-core.js`: breadth-first with a visited set, so a mind map inside a cycle shows every other
member's STRAT once and never its own as inherited, and both the Knowledge Record and the Schedule
stay up over one. A STRAT spreading from a mind map above (`originId`) is followed ONE hop and no
further — an origin's own link does not carry it on — so two STRATs linked to each other's mind maps
read once each, and no chain of links can loop.

Source dumps are a separate graph with a *singular* `parentId`, which changes what is reachable: a
dump inside a cycle has its one parent inside that cycle, so it is nobody's descendant and no root
leads to it. Downward walks from a root — the tag picker, deleting a title — therefore cannot meet one.
Only the upward walk can, because it starts wherever it is asked to, so the breadcrumb path builder
carries the guard and has exactly one definition — `TrackSourceDump.pathTo` in
`source-dump-core.js`, which KS02's `dumpPathTo` and True Storage's SOURCE DUMP tab both call.
`TrackSourceDump.withoutEntry`, the descendant walk behind deleting a title, keeps a visited list
anyway, because a duplicated id from a re-imported file can splice a cycle into an ordinary
subtree. Nothing in the current UI creates such a cycle; adding a title only ever attaches it to
an existing parent, and refuses one that no longer exists.

Opening a storage shows, top to bottom:

1. Its name (double-click to rename), creation day, and `delete`. Deleting a storage detaches it
   from its children rather than deleting them.
2. **LINK** — exactly one. A URL with an optional label. Editing replaces it; `clear` deletes the
   key rather than storing an empty string, so a storage that never had a link and one whose link
   was cleared are the same state.
3. **CONNECTIONS** — the same parent/child editor KS02 uses on an MM: Parents ↑ and Children ↓ as
   chips with `⊗` to detach, and an edit mode with search, multi-select parents, "No parents
   (root)", and add-children.
4. **SOURCE DUMP TAGS** — see below.
5. **EXPLANATION** — a five-line, vertically resizable box with a `SAVE` button. Nothing is written
   until SAVE, so cloud sync is not re-armed on every keystroke; an unsaved draft is marked.

#### Tagging a source dump

A tag names a **pair**: one source-dump leaf and one MM linked inside it. `+ tag` opens the dump
tree fully expanded with each leaf's MM sections listed; picking a section records the pair. Pairs
already tagged are shown greyed rather than offered twice.

Each tag renders as one row — `dump title · MM name`. Clicking the row **expands it in place** to
show that MM section's text blocks and citation links, read-only there — the SOURCE DUMP tab is
where this page edits them. Clicking the row again closes it. The expanded panel's title is a link to
`sir-ks02.html?dump=<dump>&mm=<mm>#ks03`, which opens KS03 → SOURCE DUMP on that leaf and briefly
rings the MM's card.

The same tag appears on the KS02 side, under that MM's section, everywhere that section's content
is drawn: the source-dump leaf card, the S&C tab of a leaf MM, the S&C tab of a non-leaf MM, and a
descendant node inside it. Each chip links to `true-storage.html?storage=<id>`. Tags can be created
and removed from either side — KS02 has its own `+ storage` picker and an `×` on each chip, and so
does the leaf card on True Storage's SOURCE DUMP tab, whose chips open the storage in place.

Because an mmLink's content is drawn at four separate sites, the match that decides which storages
belong to a pair lives in exactly one place, `true-storage-core.js`, and no call site re-spells it.
That module also owns the tag record's shape, so a tag made in KS02 is identical to one made here.

Deleting a source dump, or removing an MM link from one, **does not** delete the tags that pointed
at it — losing the user's own filing to a delete somewhere else would be data loss. Such a tag reads
as *source removed* and stays removable by hand.

Adding a sub-title under a tagged leaf is the one case that is **not** a removal, and it behaves
differently. KS02's `addDumpEntry` moves the parent's whole `mmLinks` set down to the new child and
leaves the parent empty, so the content a tag names is still there, one level down. The tags move
with it: `TrackTrueStorage.repointDump` rewrites the `dumpId` half of every tag naming that dump,
keeping the tag's own id and its `mmId` half untouched. Without this the pair would stop resolving
and the row would read *source removed* while the content was merely relocated.

KS02 makes that write the only way it is allowed to touch a key it does not own — a fresh
read-modify-write of `trueStorages` alone, never its autosave snapshot. `repointDump` returns the
original array when no tag names the dump, and `_mutateSlotKey` short-circuits on that, so adding a
sub-title under an untagged dump writes nothing and arms no sync upload.

### Destructive controls

Every control that deletes or clears stored data asks first, through a native `window.confirm()`.
There is no undo anywhere in the application, so the prompt is the only thing between a misplaced
click and lost work — a `✕` on hover chrome is easy to hit by accident, and a filled table, an
embedded image or a scheduled day with its tick and notes all disappear silently without one.

Where the prompt lives follows one rule:

> in the **handler** when every path through it is destructive, at the **call site** when the
> handler also serves a non-destructive path or is a pure tree function.

The handler case is the one that matters. `removeMilestoneEntry` is reached from three buttons and
`onUnlinkTask` from four; putting the prompt in the shared handler means a fifth button added later
inherits it instead of having to remember it. This is the same duplication failure the deadline
caution predicate already cost this project — one rule spelled at several call sites and forgotten
at one. Where a call-site prompt is genuinely required, it is because a handler-level one would be
wrong: `toggleMGDay` both adds and removes, `onUpdateDate` also *sets* dates, and `deleteNode` and
`removeDissectChild` are pure tree functions that must stay pure.

`saveLinSession` asks before a `+LIN` move that will delete reviews, including hidden
Procedural sessions and visible Declarative or Integrated sessions. Cancel leaves `+LIN`
open. Clearing the Integrated root's description or unlinking a saved leaf subgoal also
asks first. Unlinking leaves the subgoal in Projects. Removing saved Connections asks once
and leaves their MMs alone. A drop that would change types opens **Convert & Move**.

Deliberately **not** confirmed, and pinned by a test so a later "make it uniform" change has to
re-decide it on purpose rather than ship friction:

- The four detach `⊗` chips. They sever one graph edge, and the connections picker puts it back in
  seconds.
- The two Marginal Gain schedule `✓` toggle-offs — in the Schedule's ● Learn panel and on the
  ● LEARN → MG tab — which are ordinary scheduling toggles.
- The emoji icon `Clear` in Documentations, which only resets a picker.
- Every drag in FILES (Storages) — a reorder, a nest, a move to Top level — for the same reason,
  and FILES's **Free up**, which removes only device copies of files already in Google Drive and
  writes nothing to `track_db`; opening the file downloads it again.
- The FILES **eraser**. Each gesture has **Undo** in the toolbar, with a shortcut
  in the message for legacy marks. Deleting a pin, a page or a selection asks first.
- Every drag without a type conversion in SRCH → DIRECTORY — a reorder, a nest, a move to Top level, one block or a ticked
  group. A move deletes nothing, keeps every other parent, and is undone by moving back; a move
  the writer refuses writes nothing.

Pure-dismiss `×` and `cancel` buttons — closing a modal, abandoning a form — are not destructive and
stay one click.

### Local and cloud data

Current data behavior includes:

- Local-first storage through `localStorage`.
- Optional Google sign-in.
- Firebase Authentication.
- Firestore synchronization.
- Remote-change notifications.
- Offline/local-only use after skipping sign-in.
- Per-slot export and import.

Slot export serializes the whole slot object and is lossless. It is deliberately not filtered through `SLOT_FIELDS` — an allow-list on the way out would discard exactly the unknown keys the importer now preserves.

The workspace and source-dump export filenames use the device’s local day. Existing records
keep their stored day on read, import and export, including dates written by older versions.
Millisecond timestamps still represent instants.

Slot import goes through `schema.js` in four steps: parse, `TrackSchema.looksLikeDatabase`, `TrackSchema.validateSlot`, then `TrackSchema.normalizeSlot`. Validation runs **before** the database is read, so a refused file cannot write. Its current coverage is the canonical top-level field envelope, object items inside every canonical list, and the recursive goal tree (`children`, `toLearn`, `mmTargets`, and `milestones` at every depth). What gets refused, with the offending field named in the alert:

- A wrong-typed field. `{"goals": "hello"}` used to import cleanly and then break the calendar on the next load.
- Junk inside a correctly-typed list. `{"goals": [null]}` also used to import cleanly, then throw out of `flattenGoals` on the next render — a field being a list is not enough, because every list field holds records.
- An unsafe nested goal shape, such as a string in `children`, a non-list `toLearn` or
  `milestones`, a non-object milestone entry, or a non-object `mmTargets`. The walk is
  recursive, so malformed descendants cannot hide below a valid top-level goal.
- A whole-database file offered instead of a single workspace. It is structurally a valid but empty slot, so it would otherwise import as a blank workspace with the real data stranded under an unknown `slots` key.

This is not universal nested validation yet. Records inside mind maps, source dumps,
documentation blocks, and other domains are confirmed to be objects at the canonical list
boundary, but their full internal shapes and cross-references are still future work in
`NOTES.md` Proposal 2.

A field stored as `null` counts as **missing**, not as wrong: a null list holds no data, so filling in the default discards nothing, and refusing the whole file over an empty field would only cost the import. A file that passes is normalized: fields an older export predates are filled with safe defaults, and **keys this version has never heard of are carried through**, so a field added later is not lost by an export made before it. The slot gets a fresh id and a local-day `createdAt`; nested ids inside the slot are preserved verbatim (remapping is deferred — see `NOTES.md` Proposal 1). Adding a slot field now means adding one row to `SLOT_FIELDS`, not extending an importer allow-list.

`tests/browser.test.js` drives the real exporter and importer and asserts all of it, including the round trip of `docPageId`, a day note's optional `time`, and an unknown `futureField`.

#### Which page owns which field

Each page writes only the keys it owns, merging them into a fresh read of the stored slot, and refreshes from `storage` and `visibilitychange` events so another tab's edits appear. No page rebuilds the whole slot from its own React snapshot any more:

| Page | Keys it writes |
| --- | --- |
| `progress.html` | `goals`, `saActions`, `saEntries`, `mmEntries`, `mgSchedule`, `calendarNotes`, `deadlines`, `refSchedules` |
| `sir-ks02.html` | `sessions`, `mms`, `kolbs`, `mgChanges`, `linChanges`, `linDayTitles`, `pos`, `levelTemplates`, `sourceDumps` |
| `documentations.html` | `docPages`, plus `calendarNotes`, `deadlines`, `refSchedules` and `goals` (the Projects tab) through a fresh read-modify-write |
| `true-storage.html` | `trueStorages`, `trueStoragePos`, `files` (always through a fresh read-modify-write, `_mutateFiles`, never an autosave), plus `sourceDumps` through a fresh read-modify-write |
| `notes-widget.js` | `notes`, `dateNotes`, `kolbDrafts`, plus — for a Kolb edited or finished on its Kolbs tab — `kolbs`, `mgChanges`, `mms`, `sessions` and `linChanges` through a fresh read-modify-write, only the ones `kolb-core.js`'s writer changed |
| `journey-book.js` | nothing — the Journey book reads `dateNotes` and writes no key at all |
| `note-to-self.js` | nothing — the Note to self pop-up reads `goals`, `mms`, `deadlines`, `calendarNotes` and today's routine ticks, and writes no key at all |
| `search.js`, `search-view.js` | nothing — Universal Search reads the whole active slot when it opens, and writes no key at all |
| `index.html` | the slot list itself — create, rename, delete, import |

`sir-ks02.html` reads `mgSchedule` but never writes it; that key belongs to `progress.html`. It also reads `trueStorages`, and writes it in exactly one narrow case — adding or removing a source-dump tag — through a fresh single-key read-modify-write (`_mutateSlotKey`), never through its autosave patch. `true-storage.html` is the mirror image: `sourceDumps` belongs to KS02, and True Storage's SOURCE DUMP tab writes it only through a fresh single-key read-modify-write (`_mutateSourceDumps`) of the **stored** list, never through its autosave and never from its React copy; it reads `mms` and never writes it. The notes widget writes the Knowledge Record's keys only for a Kolb and only through `kolb-core.js`; it then raises `storage` in its own tab, because a Knowledge Record open there hears no other event and would autosave its old `kolbs` back. Adding a key to a page's write set means adding it to this table.

Progress and KS02 also bind each React snapshot to the id of the slot it came from. A
cross-tab `storage` or `visibilitychange` refresh adopts the selected slot's data and id in
the same refresh, and autosave targets that loaded id rather than whatever the root pointer
happens to say later. Switching A → B in another tab therefore cannot send A's stale state
into B or B's refreshed state back into A; if the snapshot's slot was deleted, the write is
refused.

Opening an existing Knowledge Record or refreshing it from another tab does not queue an
autosave. A local edit saves only the fields changed since that snapshot was loaded or
successfully saved. For example, duplicating a Kolb preserves a newer level template saved
by another writer. A source dump that names itself as its parent stays in storage even
though the Knowledge Record hides it.

#### Reading the stored database

Every page reads `track_db` through one boundary, `TrackStorage.loadDB()` in `storage-guard.js`. The five readers — `getDB` (`index.html`), `_getTrackDB` (`progress.html`, `sir-ks02.html`, `documentations.html`) and `_twDB` (`notes-widget.js`) — are now one-line delegates to it. `journey-book.js` and `note-to-self.js`, which only read, call it directly. They each used to carry the same unchecked `JSON.parse(localStorage.getItem('track_db') || '{}')`, whose `catch` never fired for `'null'`, `'42'` or `'[…]'` because those parse successfully.

`loadDB()` parses once, judges the result with `TrackSchema.validateDatabase`, and returns a plain object. The verdict has four states:

| State | When | Result |
| --- | --- | --- |
| `empty` | the key is absent or `''` | `{}` — a normal first run |
| `ok` | valid, or a root with no `slots` key | the parsed object |
| `warn` | valid enough to render: a dangling `activeSlotId`, a bad `createdAt`, or an invalid calendar-item `date`/`time` | the parsed object, plus an amber banner; **still fully editable** |
| `blocked` | invalid JSON, or structural/identity damage: the root is not an object, `slots` is not a list, a slot is not an object, a slot id is missing or duplicated, a canonical field/item has the wrong kind, or a recursive goal shape is unsafe | `{}`, a red banner, and **all `track_db` writes refused** |

Validation errors carry an explicit `fatal` severity. The split is deliberate: malformed
goal recursion and missing/duplicate slot ids make traversal or write ownership unsafe, so
they block. A dangling `activeSlotId` is reachable from an ordinary cross-tab race and the
first slot remains an unambiguous display fallback, so it warns without freezing. When
Progress performs an explicit displayed-slot write through the two-argument `_writeP`
form, it saves to that fallback and realigns the root pointer to the displayed slot; a
valid active pointer is never replaced by a stale snapshot id.

While the verdict is `blocked`, `TrackStorage.saveDB()` returns `false` without writing, so no bootstrap, auto-create or edit can replace the damaged value. `TrackStorage.dbBlocked()` exposes that state, and the legacy migration IIFEs in `progress.html` and `sir-ks02.html`, plus `_bootstrapSlotIfSafe` in `documentations.html`, return early on it rather than doing work whose write would be refused anyway. The original bytes are never normalized, repaired or written back: `normalizeSlot` still runs at creation and import only. The red banner offers **Download a copy**, which saves the raw stored bytes verbatim.

Two things still recover a blocked database. Fixing the value from another tab or devtools clears the freeze on the next read, with no reload — the verdict is memoised on the raw string, not latched for the page's lifetime. And a genuine remote-newer payload from `firebase-sync.js` still applies, because that file writes through its captured `_origSet` and deliberately bypasses this guard.

A root object with **no `slots` key** is classified `ok`, not `blocked`, and handed back untouched. That covers both a bare `{}` and the pre-unified legacy shape `{progress, ks02}`, which the migration IIFEs read `db.progress` and `db.ks02` out of; `validateDatabase` legitimately rejects it for lacking a slot list, so it is classified before validation rather than by it.

#### Storage-quota handling

Every page writes the whole workspace to the single `track_db` key, so the browser's per-origin `localStorage` quota (~5-10 MB) is the binding size limit now that cloud sync gzips and chunks the payload. Every `track_db` write on every page, plus the two `trackPriorityMatrix` writes in `progress.html`, goes through `window.TrackStorage` in `storage-guard.js`:

- `TrackStorage.loadDB()` — the one parse-and-validate boundary described above.
- `TrackStorage.dbBlocked()` / `TrackStorage.dbStatus()` — the current verdict.
- `TrackStorage.saveDB(db)` — stringify and write `track_db`; returns `true` when stored, `false` when the quota rejected it **or** the stored database is unreadable.
- `TrackStorage.setItem(key, value)` — the same guard for any other key.
- `TrackStorage.clearQuotaBanner()` — dismiss the banner.

A rejected write shows a persistent red `#track-quota-banner` above the sync banners saying the change was not saved, that everything saved earlier is intact, that reloading discards the unsaved change, and how to free space. Any error that is *not* a quota error is rethrown rather than swallowed.

The guard is a plain function and deliberately does not patch `Storage.prototype.setItem`. `firebase-sync.js` patches that method and calls the captured native `_origSet` first, then marks `track_db_pending` and arms the upload debounce. Because the guard dispatches through the patch instead of replacing it, a quota throw aborts inside `_origSet` and no upload is armed for a write that never landed.

Known limitation: on a quota failure the in-memory React state still shows the user's edit even though it was not persisted, and a reload discards it. The banner says so explicitly; rolling state back at each independent call site is not implemented.

## Current Page and File Responsibilities

| File | Current responsibility |
| --- | --- |
| `index.html` | Home page, slot management, slot import/export, navigation, Universal calendar |
| `progress.html` | The Schedule page: the timeline, the month calendar, mind maps and MG, the goal overview, milestones, quests, supporting actions — and the hidden goal tree |
| `sir-ks02.html` | The Knowledge Record: mind maps, Kolb, SIR, MG, LIN records, source dumps |
| `tests/run.js` | The one test command — offline suite under five timezones, then the browser suite |
| `documentations.html` | Notion-style nested documentation pages, source-dump references, calendar blocks, timetable blocks, PDF export |
| `true-storage.html` | Storages: KS03-style multiverse canvas, a SOURCE DUMP tab that is a documented copy of KS02's page and edits the same data, SRCH-style nested tree, one link, explanation, and source-dump tags |
| `scripts/calendar-core.js` | Shared read-only aggregation of a slot into per-day calendar data, plus the filter registry, the deadline rules, `refOccupies` — the one test for which days a pasted timetable entry falls on — and `refSkipped`, the days one was removed from (`window.TrackCalendar`) |
| `scripts/viewport.js` | The one definition, in JavaScript, of what counts as a phone (`window.TrackViewport`) — `PHONE_PX`, `PHONE_QUERY`, `isPhone()` and a `subscribe()` returning its own disposer. Reads `window.matchMedia` and nothing else: no `document`, no storage, no date code |
| `scripts/theme.js` | Initial appearance selection, the Grit/Night switch, persistence, and cross-tab updates. Holds the one normaliser that aliases the superseded `light` and maps an appearance to a `color-scheme` keyword |
| `scripts/schema.js` | The canonical slot definition — the `SLOT_FIELDS` table, `createEmptySlot`, `normalizeSlot`, `validateSlot`, `validateDatabase` (`window.TrackSchema`) |
| `scripts/storage-guard.js` | The one `track_db` load boundary (parse, validate, freeze writes on damage) and the `localStorage` quota guard for every whole-database write, plus both banners (`window.TrackStorage`) |
| `scripts/firebase-sync.js` | Firebase initialization, authentication overlay, local write interception, gzipped/chunked cloud synchronization, sync status surface (`window.TrackSync`) |
| `scripts/notes-widget.js` | Floating per-slot notes widget — the Sorted, Journal and Kolbs tabs, Kolb drafts and `Done`, the picker, the full-screen side-by-side view and Send, and the `Journey` button |
| `scripts/notes-core.js` | The one definition of what a note is (`window.TrackNotes`): the total `dateNotes` reader, the delete-on-empty writer, the Date-note tags (`TAGS`, the `dateNoteTag` reader, the `dateNoteLocked` test and the `withDateTag` writer), the Sorted patch writer that never recreates a deleted note, `appendSent`, the local-day labels, the month grid the calendar pop-up draws, and what the Journey book binds (`eternalDays`, oldest first) and how each day is headed (`journeyDayLabel`, `Tuesday 20/10/2026`) |
| `scripts/journey-core.js` | The one definition of how the Journey book is made (`window.TrackJourney`) — the title, where a page may end (whitespace, Thai word and grapheme boundaries), the cutter, the book's pages and sides, the reader's anchor across a re-cut, which layout fits, the fold of a turning sheet, and the ink each stretch of a day is written in (`inkRuns`, the quill dips). Pure; holds no date code |
| `scripts/journey-book.js` | The Journey book itself (`window.TrackJourneyBook`) — the full-screen overlay and its two ink filters, measuring and cutting pages once the fonts have loaded, drawing each day in its quill dips, the page turn, and pointer, key and wheel input. Reads `dateNotes` through `TrackStorage.loadDB` and writes nothing |
| `scripts/journey-fonts.js` | Journey's lettering, embedded as base64 woff2 with each typeface's SIL OFL licence (`window.TrackJourneyFonts`). Generated by `tools/build-journey-fonts.js`, never edited by hand; loaded by `journey-book.js` on the book's first open, never by a page |
| `tools/build-journey-fonts.js` | Writes `scripts/journey-fonts.js` from Google Fonts' served subsets, unmodified. Needs the network once; writes nothing unless every download checks out |
| `scripts/true-storage-core.js` | The one definition of the storage↔source-dump relationship — the pair matcher, the pure tag writers, and the parent/child tree (`window.TrackTrueStorage`) |
| `scripts/source-dump-core.js` | The one definition of how a source dump is read and edited (`window.TrackSourceDump`) — the breadcrumb path, the legacy text-block fallback, which MMs a dump may link, every writer KS02's page and True Storage's SOURCE DUMP tab share, and a text block's file: its writers, `linkTargets` (every block a file can be linked to) and `blocksForFile`. Holds no date code; a new title's day is a parameter |
| `scripts/graph-layout.js` | `TrackGraphLayout` lays out mind maps on two sides in Multiverse and handles the original radial layout for True Storage. Both guard against cycles. |
| `scripts/schedule-paste-core.js` | The one definition of the `::: track-schedule` paste format — a pasted timetable in both directions (`window.TrackSchedulePaste`). Holds no date code at all; every weekday-to-calendar-day question belongs to `calendar-core.js` |
| `scripts/quest-core.js` | The one definition of what a Quest is (`window.TrackQuest`) — membership, the pure flag writers, the pruned tree, the starred rollup, and the day-scoped routine tick. Read by `progress.html` and `index.html`, so neither can drift. Holds no date code; the day is a parameter |
| `scripts/note-to-self-core.js` | The one definition of what the Note to self pop-up holds (`window.TrackNoteToSelf`): `forcedFor` (the deadlines due today, the ones today is a caution day of and today's day notes — `TrackCalendar.buildDaySchedule`'s own lists — plus `overdueDeadlines`, the only definition of a deadline past due and not ticked), the rows as links into Progress, `questHtml`, the one Quest row renderer, which Home's Quest panel uses too, and the IN PRO block — `inProMms` (the mind maps whose `unclear` flag is on, in stored order) and `inProHtml` (one button, and its rows only while open, each a link to `sir-ks02.html?mm=<id>`) — and the milestone blocks: `activeMilestones` (every milestone whose dates cover today), `milestonesHtml` and `milestoneHref` (`documentations.html?goal=<owner>`). Read-only and total; no date code — today is a parameter |
| `scripts/note-to-self.js` | The Note to self pop-up on all five pages: the line across the top, its `v` tab, the panel it drops down, the click that opens or shuts the IN PRO block, and the Milestones section under it. A reader: writes nothing, keeps no DOM while shut, redraws an open panel on `storage` and `visibilitychange` |
| `scripts/search.js` | Universal Search's button and keys on all five pages, and the loader that fetches the index and the panel on the first open — the only part of search a page load pays for |
| `scripts/search-core.js` | The one definition of what Universal Search lists and finds (`window.TrackSearch`): the five pages with their tabs (`PAGES`), sub-tabs as headings, where each thing lives and where else it is shown, every entry's text and link, bigger-parents-first search inside a folder. Read-only and total; no date code, no ids, no storage |
| `scripts/search-view.js` | The Universal Search panel (`window.TrackSearchView`): crumbs, search bar, list with sub-tab headings, details with the opened-out tree, Go →, keys. A reader: writes nothing, keeps no DOM while closed |
| `scripts/milestone-core.js` | The one definition of where a milestone stands — membership, leaf counting, mind-map targets, the overdue rule, the drawn span, the `slips` writer, `unreachedOn` (the to-learn a day still owes its milestone, which the Schedule's ● Learn strip pins and the MG tab lists first), `coveringOn` (every milestone whose dates cover a day, which the Note to self pop-up lists) and `workLabel` (what a milestone still owes, in words) — and of the phase a mind map is in: `stageOf` (a Procedural MM stored in SIR or FINISHED reads as S4), `liveSessions` (its SIR sessions are not drawn) and `targetFor` (its target is its level alone) (`window.TrackMilestone`). Read by `progress.html`, `index.html`, `documentations.html` and `sir-ks02.html`, and by the Note to self pop-up on all five pages. Holds no date code; "today" is a parameter |
| `scripts/goal-core.js` | The goal tree's readers and pure writers (`window.TrackGoals`), moved out of `progress.html` so Progress and Documentations' Projects tab edit goals through the same functions: nesting (with the `original`/`default` sub-goal and travelling quest flags), links and their loop refusal, tasks, notes, milestones and their periods, plus `isMilestoneDay` and `periodWithDay`, the two rules both pages' milestone date fields commit by. `progress.html`'s functions of the same names are one-line delegates. Holds no date code and mints no ids: the writers that create records take `creations`, a list of `{id, now}` |
| `scripts/project-core.js` | Which goal a documentation page belongs to (`window.TrackProject`): only a top page's `goalId` counts, Events is its absence, and the page moves — nest, arrange, promote, attach to a goal, back to Events — that keep it so. Also where a page's link sits on its goal's page (`goalPlace`): the goal's directory, the place a link is drawn at, the one writer that moves a link, and `healPlaces`, which re-places links after a goal edit made in Projects. Read by `documentations.html` and, for the `📄` link, `progress.html`. Holds no date code; a move's time is a parameter |
| `scripts/kolb-core.js` | The one definition of what saving, editing and resetting a Kolb stores (`window.TrackKolb`): the form's fields and steps, `withNewKolb` (SAVE), `withKolbEdit` (`SAVE CHANGES`, a move included), `resetPlan` / `resetPrompt` / `withReset` (a Kolb arriving on a Procedural mind map), `latestExperiment`, `byNewest`, `nextNumericId` (where `sir-ks02.html`'s `nid()` counter would hand out the next id), and the notes widget's drafts — `withDraft` (creates a draft only when asked to, so a finished one is never brought back), `withoutDraft`, `draftsByNewest`, `draftIsBlank`. Read by `sir-ks02.html` and `notes-widget.js`, loaded on all five pages. Pure: no date code and no ids of its own — the day, the time and an id minter are parameters |
| `scripts/strat-core.js` | The one definition of a mind map's STRAT (`window.TrackStrat`) — `stratText` (the mind map's own, read totally), `stratsFor` (its own and every one spreading from a mind map at or above it, farthest first, cycle-guarded), `stratLink` (where its own spreads from), `linkRefusal` / `linkChoices` (the `↑ spread from…` picker's rows and the writer's refusal, one test), the writer pair `withStrat` (adds or edits; refuses blank text, and a new STRAT on a mind map another spreads from) and `withoutStrat` (deletes the key), and the link pair `withStratOrigin` (writes `originId` only, refusing what `linkRefusal` refuses) and `withoutStratOrigin` (deletes it). Read by `sir-ks02.html`, which writes the key, and `progress.html`, whose ◎ STRAT button only reads. Holds no date code; a write's time is a parameter |
| `scripts/mm-tree-core.js` | The mind-map tree and its two drags (`window.TrackMMTree`), for SRCH → DIRECTORY: `childIndex` / `childrenOf` (a parent's children in stored order), `roots` (the true roots, plus one entry for each loop nothing leads to, so every mind map is drawn), `descendantIds`, `pathTo` / `isPath` (the trail), `moveRefusal`, and the writers `withNested` (a move out of one parent, keeping the others; refuses a move into the moving branch) and `withArranged` (a sibling reorder, judged by the list it is drawn in). SRCH → LIST's reorder is a delegate to `withArranged`. Pure: no date code, no storage, and a writer returns its input when nothing changes |
| `scripts/doc-table-core.js` | The one definition of a documentation table's shape — `mergeMap` (which cells render and how far they span), `lineBands` / `moveLine` (what a row or column move is a permutation of), the pure merge writers, and the `::: track-table` paste format in both directions (`window.TrackDocTable`) |
| `styles/styles.css` | Shared design tokens, the Grit and Night palettes, the Tailwind utility remap layer, responsive styling (including the whole phone layout and `--phone-tabbar-h`), and component states |
| `docs/` | User-facing paste specifications, the concept model, the feature contracts, the full architecture table, testing lessons, and the verification evidence log |
| `World/` | Separate synthetic Track World demo, concept and reference imagery; see its README for run/test details and its AGENTS for rules. Nothing in it is part of the Track runtime or writes Track data |
| `firestore.rules` | Firestore security rules, versioned for review; published by hand in the Firebase console |
| `tests/` | The committed suite — `run.js` (one command, timezone sweep), `calendar-core.test.js` and `schema.test.js` (offline), `browser.test.js` (real Chrome), and `lib/` (CDP driver, static server, synthetic fixtures) |
| `README.md` | Current project and workflow documentation |
| `NOTES.md` | Future ideas and possible changes |
| `AGENTS.md` | Agent operating instructions |

## Current Repository Shape

The build-free source is grouped by responsibility while the public HTML entry-page URLs
remain at the repository root:

```text
Track-website/
├── AGENTS.md
├── README.md
├── NOTES.md
├── index.html
├── progress.html
├── sir-ks02.html
├── documentations.html
├── true-storage.html
├── firestore.rules
├── scripts/
│   ├── calendar-core.js
│   ├── doc-table-core.js
│   ├── firebase-sync.js
│   ├── graph-layout.js
│   ├── journey-book.js
│   ├── journey-core.js
│   ├── journey-fonts.js       # generated by tools/build-journey-fonts.js
│   ├── goal-core.js
│   ├── kolb-core.js
│   ├── files-core.js
│   ├── canvas-core.js
│   ├── canvas-render.js
│   ├── canvas-store.js
│   ├── canvas-view.js
│   ├── file-store.js
│   ├── files-view.js
│   ├── mm-tree-core.js
│   ├── notes-core.js
│   ├── notes-widget.js
│   ├── note-to-self-core.js
│   ├── note-to-self.js
│   ├── project-core.js
│   ├── schedule-paste-core.js
│   ├── quest-core.js
│   ├── schema.js
│   ├── search.js              # Universal Search's button; loads the next two on first open
│   ├── search-core.js
│   ├── search-view.js
│   ├── source-dump-core.js
│   ├── storage-guard.js
│   ├── strat-core.js
│   ├── theme.js
│   └── true-storage-core.js
├── styles/
│   ├── canvas.css
│   └── styles.css
├── docs/
│   ├── contracts/             # Feature rules, one file per area
│   ├── ARCHITECTURE.md
│   ├── CONCEPTS.md
│   ├── SCHEDULE-PASTE.md
│   ├── TABLE-PASTE.md
│   ├── TESTING-LESSONS.md
│   └── VERIFICATION-LOG.md
├── World/                     # Separate game; see World/README.md
├── tools/
│   └── build-journey-fonts.js # writes scripts/journey-fonts.js, once
└── tests/
    ├── run.js
    ├── calendar-core.test.js
    ├── schema.test.js
    ├── notes-core.test.js
    ├── true-storage-core.test.js
    ├── source-dump-core.test.js
    ├── graph-layout.test.js
    ├── doc-table-core.test.js
    ├── viewport.test.js
    ├── journey-core.test.js
    ├── kolb-core.test.js
    ├── files-core.test.js
    ├── canvas-core.test.js
    ├── file-store.test.js
    ├── cdp-cleanup.test.js
    ├── browser.test.js
    └── lib/
        ├── cdp.js
        ├── server.js
        └── fixture.js
```

Most internal complexity is inside the two React HTML pages:

- `progress.html`: 7,322 lines and approximately 423 KB at the audit point.
- `sir-ks02.html`: 3,584 lines and approximately 235 KB at the audit point.

There is currently no generated `dist/` directory and no installed package tree.

## Current Technology Stack

- HTML5
- CSS
- Vanilla JavaScript
- React 18.3.1 and React DOM 18.3.1, production UMD builds
- Babel 7.25.6 (`@babel/standalone`), fetched only when a page's JSX changed since its stored compiled copy
- Tailwind Play CDN 3.4.17
- Firebase 10.12 compatibility libraries
- Firebase Authentication
- Cloud Firestore
- Browser `localStorage` and `sessionStorage`

External JavaScript and Tailwind resources are loaded at runtime. Consequently, “local-only data” does not currently mean that every main page can render without network access; the React pages still depend on their CDN resources.

**Every CDN script names an exact version** (2026-11-30), and a browser case asserts it on all five pages, so an upstream release cannot change the site without an edit here.

**Compiled once, not on every open** (2026-11-30). Each React page keeps its JSX inline as `<script type="text/x-track-jsx">`, which the browser ignores. `scripts/jsx-cache.js` hashes that source at `DOMContentLoaded`. If IndexedDB (`track_jsx_cache`) holds a copy compiled from exactly that source by exactly the same Babel recipe, it runs that copy and Babel is never downloaded. Otherwise it fetches Babel 7.25.6, compiles with the options `@babel/standalone` used before, runs the result and stores it. Measured in headless Chrome on 2026-11-30, the compile step on a repeat open fell from about 7.5–8.6 s to about 0.2 s on the Schedule, from about 2.5 s on the Knowledge Record, 1.4 s on Documentations and 0.85 s on Storages to about 0.15–0.2 s each. The first open after a page changes compiles as before. A copy made from other source or by another recipe is never run. A browser whose IndexedDB throws, refuses or never answers (a 1.5 s timeout) compiles every time and still works. The cache holds compiled code only, no user data.

## Current Data Layout

### Main local database

The principal local key is:

```text
track_db
```

Its current top-level shape is conceptually:

```js
{
  slots: [],
  activeSlotId: null
}
```

There is not yet a canonical `schemaVersion` field.

### Slot fields currently used

The pages currently read or write fields including:

```js
{
  id,
  name,
  createdAt,
  sessions,
  mms,
  kolbs,
  mgChanges,
  linChanges,
  linDayTitles,
  goals,
  saActions,
  saEntries,
  sourceDumps,
  notes,
  mmEntries,
  mgSchedule,
  calendarNotes,
  deadlines,
  pos,
  levelTemplates,
  docPages,
  trueStorages,
  trueStoragePos,
  refSchedules,
  dateNotes,
  kolbDrafts,
  files
}
```

`dateNotes` is one of the fields added since: a map from a local `YYYY-MM-DD` day to
`{content, createdAt, updatedAt}`, owned by the notes widget. It is appended after
`refSchedules`, so every earlier field keeps its place in a serialized slot. A slot
stored before it simply lacks the key, which reads as no drafts, so nothing was
migrated. A day's record may also carry `tag`: `cleared` or `eternal`. That is an
item-level key, not a slot field, and its absence on a written day **is** `unclear`,
the default, so `unclear` is never stored and no record needed rewriting. Both stored
values lock the day's `content`: the writer refuses any change to it, emptying
included, until the tag is removed.

`kolbDrafts`, appended after `dateNotes`, is the other: the notes widget's Kolb **drafts**,
one record per draft — `{id, createdAt, updatedAt}` (epoch ms), the Kolb form's fields, and
`mmId` when one is chosen. Ids are strings from `TrackStorage.newId()`, never the Knowledge
Record's numbers, so a draft can never collide with a Kolb. A field emptied is **deleted**
from its record, and an unlinked draft has no `mmId`. A slot stored before it lacks the key,
which reads as no drafts, so nothing was migrated. `Done` removes the draft in the same write
that adds its Kolb to `kolbs`.

`files`, appended after `kolbDrafts` on 2026-11-13, is the FILES tab's index: one record per
folder, note, Canvas and file — `{id, kind, name, createdAt, updatedAt}` (epoch ms), a note's `text`
(at most 256 KB), a file's `size`, `mime` and, once uploaded, `driveId`, and
`parentIds: [folderId]` inside a folder (absent at the top level). A Canvas, file or note can have a
`notebook` reference to a separately stored revision. A PDF with editable Track
content also has `trackPDF: true`. A file's record may also carry `highlights` (`{id, page, color, w, pts, createdAt}`, coordinates as fractions of the
page) and `pins` (`{id, page, name, createdAt, updatedAt}`) — optional item keys like a goal's
quest flags, absent when there are none, so they needed no new field. Only `true-storage.html`
writes it. A file's bytes are **not** here; they are in Google Drive and each device's
IndexedDB. A slot stored before it lacks the key, which reads as an empty list, so nothing was
migrated. The rules are `docs/contracts/files.md`.

Quests added **no** field to this list. `quest`, `star`, `questLearn`, `starLearn` and `questOrder` are item-level keys on a goal node inside the existing `goals` list, which is why they need no migration, no default, and no importer change: absence is already the correct state for every stored node, and the flags travel with the node through nesting, reordering, deletion and an export/import round trip. An offline case in `tests/schema.test.js` asserts a slot carrying all five still normalizes to exactly these 27 fields.

#### Canonical slot schema

`schema.js` holds the one definition of a slot and publishes `window.TrackSchema`. It is a
classic script loaded in `<head>` on all five pages, before their own scripts, so
the bootstrap code that runs at page-script load can use it.

| Member | What it does |
| --- | --- |
| `SLOT_FIELDS`, `SLOT_KEYS` | The field table: name → kind (`text`, `date`, `list`, `map`). Frozen. **Adding a slot field means adding one row here and nothing else** — every function below derives from it |
| `createEmptySlot({id, name, createdAt})` | A complete 27-field slot, in table order, with a minted id and a local-day `createdAt` |
| `normalizeSlot(input, opts)` | Fills missing fields, replaces wrong-typed ones with their default, **keeps unknown keys**, never mutates `input`, never rewrites an id it was given |
| `validateSlot(input)`, `validateDatabase(db)` | `{ok, errors:[{field, message, fatal}]}`. Report only. Checks canonical field kinds, object items in lists, recursive goal shapes, slot identity, calendar-item dates, and an optional day-note `time`. `null` counts as missing |
| `looksLikeDatabase(input)` | True when a file is a whole database rather than one workspace — a `slots` array and no slot data of its own |
| `hasFatalErrors(report)`, `localToday(date)`, `newSlotId()`, `describeErrors(errors)`, `isList`/`isMap`/`isDay`/`isTime` | Severity and supporting helpers |

Two functions give two different answers to bad data, and the split is deliberate:
`normalizeSlot` **repairs and always succeeds**, because the legacy rescue paths need a
total function — refusing there would strand the oldest data on the machine. `validateSlot`
and `validateDatabase` **report and never repair**, so import can refuse a file before the
database is even read.

All six places that used to build a slot literal now call one of these. They previously
produced 10, 11, 13, 13, 14 and 21 fields respectively, and five of the six stamped
`createdAt` with the **UTC** day, so a workspace created after 5pm in UTC-7 was dated
tomorrow. Slot ids are now `'slot-' + TrackStorage.newId()`; `'slot-' + Date.now()` returned
the same string for two workspaces created in the same millisecond.

| Site | Now calls |
| --- | --- |
| `index.html` `createSlot()` | `createEmptySlot` |
| `index.html` `importSlot()` | `validateSlot` then `normalizeSlot` |
| `progress.html` legacy bootstrap IIFE | `normalizeSlot` |
| `sir-ks02.html` legacy bootstrap IIFE | `normalizeSlot` |
| `sir-ks02.html` on-mount auto-create | `createEmptySlot` |
| `documentations.html` `_bootstrapSlotIfSafe()` | `createEmptySlot` |
| `true-storage.html` `_bootstrapSlotIfSafe()` | `createEmptySlot` |

The two legacy bootstraps use `normalizeSlot` rather than `createEmptySlot` because the
values they harvest come from `JSON.parse` of pre-`track_db` localStorage keys. They
normalize every nonempty harvested legacy KS02 slot after merging the old Progress fields — not
only the synthesized default when the legacy slot list is empty — while preserving each
legacy id and unknown field. A corrupt top-level harvested field is repaired to its safe
default instead of crashing the one rescue that install will ever get.

Nothing rewrites data already in `track_db`: these run at creation and import only. Readers
still apply their own `slot.goals || []` fallbacks, and the per-page field-presence
migration IIFEs are unchanged — centralizing those is `NOTES.md` Proposal 2, along with
`schemaVersion`.

Nine item-level fields inside `calendarNotes` and `deadlines` are optional, and
their **absence carries meaning**:

- `docPageId` names the `docPages` entry that authored the item. Absent means the
  Schedule authored it. Preserve it by spreading (`{...item, …}`), never by
  rebuilding an item from a field list.
- `time` (`calendarNotes` only) is the hour a day note belongs to. Absent means
  the note has no time of its own — a block added for it starts at `08:00` — so a
  writer must **omit the key** rather than store `''`, and clearing the field in
  the UI deletes the key. `deadlines` have always had a required `time`; this is
  the note-only addition.
- `cautionDates` (`deadlines` only) is the list of days the deadline warns on,
  chosen one by one. Absent means the record predates the choice: its days come
  from the legacy `startDate` span instead, expanded by `dlCautionDays`. An
  **empty list is a real value** meaning "no caution days", so clearing writes
  `[]` rather than deleting the key — deleting it would fall through to that
  legacy branch and resurrect the span. Every write of it deletes `startDate` in
  the same spread. Validated in `schema.js` as a **warning**, alongside
  `blockDate`: a malformed entry reaches rendering, but it holds strings rather
  than records, so it is not the fatal class `parts` is.
- `done` (`deadlines` only) marks the deadline as handled and suppresses its
  caution `!` days everywhere. Absent means not done, and every reader goes
  through `dlDone`'s `!!`, so an absent key, `false` and `undefined` are
  indistinguishable — unlike `time` there is no third state, so unticking simply
  writes `false` rather than deleting the key, and no stored deadline needed a
  migration. It is not validated in `schema.js`: a malformed value cannot break a
  render the way a malformed date can.
- `parts` (both) holds the item's **schedule blocks**, one record per block —
  what ★ Forced adds, one per pick. Absent means the item is not on the hour grid
  at all, and removing the last block deletes the key rather than storing `[]`.
  A block carries `id`, `createdAt` and `done`, and may carry its own `date`,
  `time` and `blockDuration`; each is written only when it differs from what the
  block would inherit, and a drag or a resize writes the block's own. A ★ Forced
  block has no `title` and reads as its item. A part **with** a `title` is a
  **sub-task**, a child task of the item (the old `＋` composer's tasks are
  sub-tasks too): it carries `unscheduled: true` while it is off the schedule,
  and the key is deleted when it is put on a day, its `date` then always written.
  A `parentId` left on a few parts by a build withdrawn the same day is ignored.
  A block may also carry `notes` — its `✎` notes, a task note's shape — absent
  until the first one, and deleted with the last. Not validated in `schema.js`,
  like a class's `notes`; read only through the total reader `refNotes`.
  Until 2026-10-21 an item with no parts had one block automatically; it no longer
  does, and nothing was migrated.

The four keys below are **legacy**. They belonged to the automatic block, are
still read, and are never written — except `blockOff: false` by a ★ Forced pick.

- `blockOff` (both), when `true`, hides every block the item has. It was the old
  `remove from schedule`, which deleted nothing so that a block could be put
  back. A pick writes `false` rather than deleting the key — every reader goes
  through `blockOn`'s `!!`, so there is no third state to protect, exactly as for
  `done`.
- `blockDuration` (both) is the length in minutes a new block starts at. Absent
  means 60.
- `blockTime` (both) is where a new block starts. Absent is a meaningful **third**
  state — "anchored", i.e. a deadline's block ends at its due time and a note's
  starts at its own.
- `blockDate` (both) is the day a block with no `date` of its own sits on.
  Absent means the item's own `date`. The item's chip, marker, due line and
  caution marks stay on `date` regardless. On its own — with no parts — it is no
  block at all, so it strands nothing and refuses no edit.

A deadline's blocks must each sit on a day it occupies — one of the chosen
caution days or the due day; membership, not a range — enforced at every
authoring path and by refusing an un-pick or a due-day move that would strand
one.

`blockDuration`, `blockTime` and `blockDate` **are** validated in `schema.js`,
and the split from `done` and `blockOff` above is deliberate: those two are safe
by construction because every reader goes through `!!`, while these three reach
block geometry and placement — a string or a `NaN` renders `height: NaNpx`, and a
malformed day would draw the block on a day that does not exist. They are the
same class of risk as a malformed `time`, so they get the same treatment — a
warning that leaves the database editable. `parts` is checked more strictly and
**fatally**, like a goal's `children`: it holds records and is traversed, so a
stray `null` in it imports cleanly under a field-only check and then throws out
of the next render.

A `refSchedules` item is one class of a timetable — one line of a paste, or a block added in the
Schedule:

```js
{ id, title, time, duration, docPageId, importId, createdAt,
  detail,                                   // optional: lecturer, room, mode
  skips,                                    // optional: days removed on the Schedule
  notes,                                    // optional: [{id, title, detail, createdAt}]
  date }                                    // one-off, OR
  dow, from, until }                        // weekly, inclusive
```

A block added in the Schedule has no `docPageId` and no `importId`.

**Exactly one of `date` and `dow` is present.** That single rule is what lets one paste format
carry both a term timetable and a one-off day, and an entry carrying both is refused by every
reader rather than resolved by whichever branch runs first — there is no defensible answer to
which day such a record occupies. `schema.js` reports the same shape as a warning.

The occupancy test has exactly **one** definition, `TrackCalendar.refOccupies`, with the
documented twin in `progress.html`, which does not load `calendar-core.js`. Never re-spell
`entry.dow === d.getDay()` at a call site. The weekly arm compares the range as strings, which
is total for `YYYY-MM-DD`, and parses at `'T12:00:00'` for the weekday. An **absent** bound is
open in that direction — a term with no end date yet is an ordinary state — and a **malformed**
bound reads the same way, matching `blockDay`'s treatment of a malformed `blockDate`: the
alternative would make the entry invisible, and this project does not trade reachability for a
tidier rule.

Everything on the item is validated as a **warning**, alongside `blockDate`. These values reach
geometry and placement, never traversal, so none can throw out of a render; freezing the whole
database over a mistyped hour would be the worse outcome.

`skips` and `notes` are **not** validated: they are read only through total readers
(`TrackCalendar.refSkips` / `refSkipped` with the twin in `progress.html`, and `refNotes`) that drop
whatever is not a real day or a record — the `parentIds` / `tags` reasoning. **Absence is the
default for both, and emptying either deletes the key**: removing a class's last removed day or its
last note leaves the entry exactly as it was before either existed. A removal is **not** part of the
occupancy rule — a class still occupies a removed day by `refOccupies` and is simply not drawn there,
which is what lets the Timetable tab offer `＋ add back`.

`progress.html` **owns** the key, through its autosave, exactly as it owns `calendarNotes`: it is
where a class is moved, resized, renamed, given notes and removed from a day, and every one of those
writes spreads the stored entry so `docPageId`, `importId`, `createdAt` and any key a later version
added survive. `documentations.html` pastes and deletes through a fresh read-modify-write of the
stored array, and `progress.html`'s refresh on `storage` adopts what it wrote, so a class deleted in
Documentations is not written back by Progress's next edit — a two-tab browser case asserts that.
`index.html` reads the key and never writes it.

Ids for new records come from `TrackStorage.newId()` in `storage-guard.js`
(timestamp + random, e.g. `mshajngq-ehhoj`), which `progress.html`'s `uid()`,
`documentations.html`'s `genId()` and `notes-widget.js` all delegate to, so the
shared arrays no longer mix id shapes. `sir-ks02.html` keeps its own plain
numeric counter (`nid()`) for its own records; the two spaces cannot collide, and
no stored id is ever rewritten.

### Additional browser keys

The project also currently uses:

- `track_theme` for the explicit appearance preference. It holds `grit` or `dark`; the superseded `light` is still accepted on read and resolves to `grit`, and is never written back.
- `track_db_ts` for the local Firebase comparison timestamp. It records when this device's data was last **confirmed** in the cloud, not when the device last edited, so it is written only after the server accepts a write.
- `track_db_pending` while this device holds edits the cloud has not accepted yet. Set synchronously on every `track_db` write and removed on confirmation, so a tab closed mid-upload still records that edits are unsent.
- `track_home_cal_hidden` for the Home calendar legend's filter. It holds a JSON array of the switched-**off** category keys, so absence and `[]` are the same state and a category added to `calendar-core.js` later is on by default. It is clamped on read to the five rows the legend renders, and both ends are total: a malformed value hides nothing and a browser that refuses the write leaves the calendar working. A view preference only — never part of `track_db`, never exported or synced.
- `track_quest_routine_ticks` for a routine quest's day-scoped tick. It holds `{slotId, day, ids}`, and expiry is structural rather than scheduled: one stored `day` covers the whole set, so a day that is not today reads as empty — no timer, no cleanup job, no midnight edge case. A `slotId` mismatch reads as empty too. `progress.html` writes it and `index.html` reads it. Both ends are total, and it is a view preference only — never part of `track_db`, never exported or synced, so writing it arms no cloud upload.
- `trackPriorityMatrix` for schedule priority-matrix state.
- `fb_reloaded` and `fb_reloaded_gen` in `sessionStorage` to break Firebase reload loops and record which cloud generation was reloaded into.
- Older legacy keys during migration, including former Progress and KS02 storage keys.

Two IndexedDB databases sit beside them. Neither is in `localStorage`, so neither takes anything from `track_db`'s quota, and neither is synced or exported:

- `track_jsx_cache`: each React page's compiled JSX, one record per page (`{hash, recipe, code, savedAt}`). Compiled code only. Deleting it costs one slower open per page.
- `track_safety_copies`: the daily safety copies. A `meta` store holds one small record per copy plus the day the daily copy was last settled, and a `data` store holds each copy's gzipped bytes.

### Current cloud shape

Firebase stores the serialized `track_db` value gzipped and split across numbered documents, so no single document approaches Firestore's 1 MiB per-document limit:

```text
users/{uid}                  manifest
users/{uid}/blob/{0..n-1}    payload chunks
users/{uid}/backup/v1        one-time pre-migration copy
```

The manifest holds metadata only:

```js
{
  v: 2,              // format version
  enc: "gzip",       // or "raw" where CompressionStream is unavailable
  n: 1,              // chunk count
  len: 958464,       // uncompressed byte length
  hash: "37e12d52",  // FNV-1a over the uncompressed bytes
  gen: 1785914427341,
  ts: 1785914427341
}
```

Each chunk document holds up to 700,000 bytes as a Firestore `Blob`, plus the `gen` it belongs to. The manifest and every chunk are written in a single `db.batch()`, so a commit is atomic. Readers take chunk ids strictly from `manifest.n`, require every chunk's `gen` to match the manifest's, and verify `len` and `hash` after decompressing. Any mismatch is refused rather than partially applied — a corrupt or torn read never reaches `localStorage`.

Compression is what removes the practical ceiling. Prose, JSON structure, goal trees, and source dumps compress by an order of magnitude; base64 image data compresses by about 25%, which is exactly the inflation base64 added. A 936 KB workspace lands between roughly 90 KB (mostly text) and 705 KB (entirely images) — a single chunk either way. Chunking then handles anything larger without a format change.

When Track finds a conflicting cloud copy while this device has unsent edits, the banner shows the device’s last confirmed cloud sync and the cloud version’s saved time. Both use the device’s local date and time format. A missing or invalid time appears as *Unknown*. *Reload cloud version* loads the cloud copy. *Keep this device — push now* asks for confirmation before replacing the cloud copy with this device’s current data. Cancel keeps the conflict open and uploads paused, including edits made while the banner is open. Sync still compares client-generated timestamps and replaces the whole database.

### Security rules

The rules live in [`firestore.rules`](firestore.rules) at the repository root. **They are not deployed from this repository** — there is no `firebase.json` and no Firebase CLI here, so the file is versioned for review only. Publishing it is a manual step:

```text
Firebase console → Firestore Database → Rules → paste firestore.rules → Publish
```

Rules do **not** cascade into subcollections, so the `blob` and `backup` blocks are load-bearing. Without them the manifest read still succeeds while every chunk write is rejected, which surfaces as a persistent `permission-denied` sync error with local data intact. `firestore.rules` also rejects a legacy-shaped write once a v2 manifest exists, so a browser running cached pre-v2 JavaScript cannot overwrite the manifest and orphan the chunks; see `NOTES.md` for that rule's reasoning.

### Sync failure surface

A failed upload raises a persistent red `#fb-sync-error` banner with a *Retry now* button. It distinguishes two kinds of failure:

- **Transient** (`unavailable`, `deadline-exceeded`, network loss): the banner says it is retrying, and `_scheduleRetry` backs off through 5 s, 15 s, then 60 s.
- **Permanent** (`permission-denied`, `unauthenticated`): retrying the identical request cannot succeed until the Firestore rules change, so no retry is armed and the banner names the cause and the fix instead of promising a recovery that will not happen.

With automatic retry off, sync resumes on *Retry now*, on the next local edit, on the `online` event, or on reload. A permanent failure never clears `track_db_pending` or writes `track_db_ts` — the edits genuinely are unsent, and the local copy stays authoritative.

## Running the Current Application

### Simplest use

Open `index.html` in a browser.

This preserves the project's current no-build behavior. Some browser and authentication behavior is more reliable through an HTTP origin, so a local server is preferred for development.

### Preferred local development server

From the repository root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open:

```text
http://127.0.0.1:8765/index.html
```

Active page URLs are:

```text
http://127.0.0.1:8765/index.html
http://127.0.0.1:8765/progress.html
http://127.0.0.1:8765/sir-ks02.html
http://127.0.0.1:8765/documentations.html
```

Stop the server with `Ctrl+C`.

### Journey's lettering, once

The Journey book's three typefaces are embedded in `scripts/journey-fonts.js` so it
works offline and opened from disk. That file is generated, not written by hand:

```bash
node tools/build-journey-fonts.js
```

It downloads Google Fonts' served subsets once — Fondamento (Latin) and Charm (Thai),
IM Fell English SC, Cinzel Decorative, each under the SIL Open Font License 1.1 — and
writes them, unmodified, with every licence in the file's header. It writes nothing
unless every download checks out. It last ran on 2026-10-24: five faces, 120 KB of fonts,
180 KB on disk. Run it again only to refresh them; without the file's faces the book
draws in a serif fallback. A copy that replaces one already deployed needs `FONTS_V` in
`scripts/journey-book.js` bumped, and `journey-book.js`'s own `?v=` on the five pages.

## Running the tests

One command, no dependencies, no `package.json`:

```bash
node tests/run.js
```

It runs three layers:

| Layer | File | What it covers |
| --- | --- | --- |
| Offline data tests | `tests/calendar-core.test.js` | Every collector in `calendar-core.js` against a synthetic slot: local-day correctness, month and leap-year lengths, dot buckets, milestone lane packing, per-source filtering, `doc` as one key over both notes and deadlines, the chosen-caution-day resolver and its writer, the legacy `startDate` fallback, deadline validation, `dayShift` across month/year/DST boundaries, an inverted set being impossible rather than merely inert, MG 30-day carry-forward, the optional day-note time, and bare or pre-calendar-block slots returning empty rather than throwing |
| Offline notes tests | `tests/notes-core.test.js` | What a note is, in `notes-core.js`: the delete-on-empty `dateNotes` writer and its identity-when-unchanged contract, spreading so an unknown key survives, a JSON-parsed `__proto__` kept as data, the total reader over any value, `datedDays` skipping a bad key without deleting it, the Sorted patch reporting a missing note instead of recreating it, `appendSent`, and the day labels — weekday, Today/Yesterday, month, year and DST boundaries — in every swept zone. Tags: unclear as the default of a written day, no tag on an unwritten one, an inherited name never a tag, choosing unclear deleting the key, refusal by identity, a bare string upgraded with its text, and an unknown tag carried through an edit and gone with an emptied day. The lock: a cleared or Eternal day refusing every change to its text, emptying included; only a written day showing one of those two counting as locked; and unclear unlocking it. The month grid: 42 consecutive days from a Sunday across leap, year and DST boundaries, which fails west of UTC if seeded from a parsed string. Journey: `eternalDays` binding only written real days that show Eternal, oldest first, and reading nothing else as Eternal — no unwritten day, bare string, unknown tag or inherited name; and `journeyDayLabel` writing `Tuesday 20/10/2026` with the weekday from components in every swept zone |
| Offline Journey tests | `tests/journey-core.test.js` | How the Journey book is made, in `journey-core.js`, run once: it holds no date code, and a structural case proves it. The user's title, verbatim. Where a page may end: whitespace runs (never a no-break space), Thai word boundaries from `Intl.Segmenter`, and grapheme clusters with or without it. The cutter keeping every character exactly once, greedily, under a smaller first page, through a word longer than a page and a measure that never fits; Thai cut between words and rejoining exactly. Each day starting a fresh page; folios; the spread opening on the inside cover and the title page. The reader's anchor across a re-cut and a change of layout. Which layout fits at phone, tablet and desktop sizes, and type that is a whole number of lines. The fold: the clamp keeping paper on its spine, the crease reflecting the corner onto the pointer, area conserved, the back page a rotation and the see-through ink a reflection, and a full turn landing on the left page; the turn paths, drag gains, release, taps and gradient frame. The ink: every character in exactly one stretch, each beginning where a page may end, in whole steps; every day starting fresh from the well, fading and dipped again; the same day always in the same ink and another day in another rhythm; no Thai word or grapheme split, with or without the segmenter; and a page carrying exactly its own part of its day's ink. And `journey-fonts.js`, placeholder or generated, in the shape the book reads |
| Offline schema tests | `tests/schema.test.js` | The canonical slot definition in `schema.js`: defaults and ids, legacy normalization and unknown-key survival, canonical field and recursive goal-tree validation, fatal-versus-warning classification, ambiguous slot identity, and validation reporting without repair |
| Offline storage-relationship tests | `tests/true-storage-core.test.js` | The storage↔source-dump pair in `true-storage-core.js`: the matcher including both negative directions, exact id comparison, damaged input, the pure tag writers and their identity-when-unchanged contract, `repointDump` moving a tag when its content moves, and the parent/child tree including cycles |
| Offline source-dump tests | `tests/source-dump-core.test.js` | Every source-dump writer both Source Dump pages share, in `source-dump-core.js`: KS02's record shapes, a new title taking over its parent's MM sections, a parent that no longer exists refused, a duplicated parent id losing no section, the descendant delete and the breadcrumb path across a parentId cycle, transfers into an existing and a new section with a self-transfer refused, the legacy `text` block, which MMs a dump may link, identity when nothing changes, spreading so unknown keys survive, totality over damaged input — all with numeric and string ids mixed, as KS02 and True Storage mint them; and `linkTargets`: every block of a `textBlocks` list in stored order with the file it names, the legacy block left out, `blocksForFile` agreeing with it |
| Offline layout tests | `tests/graph-layout.test.js` | Both layouts in `graph-layout.js`, including parent cycles, diamonds, disconnected components, invalid parents, mixed id types, saved collisions, crowded branches, drag limits and the gap between groups |
| Offline table tests | `tests/doc-table-core.test.js` | A documentation table's shape in `doc-table-core.js`: `mergeMap` geometry, merge normalization and clamping, `merges` being absent rather than empty, covered text surviving a merge, column widths normalising to a conserved total and following a row or column change, band geometry and the row/column move that permutes `rows`, `merges` and `colWidths` together, and the `::: track-table` paste format in both directions including a wrong-cell-count refusal against its line number |
| Offline milestone tests | `tests/milestone-core.test.js` | Where a milestone stands, in `milestone-core.js`: parity with verbatim copies of the `progress.html` functions it replaced (`countProgress`, `isMMTargetMet`, `buildSirDoneMap`, `collectMilestoneOwners`, `collectMilestoneBlocks`) on acyclic data, and the two deliberate differences — link cycles terminate, a block reached twice counts once. The lateness rule: the end day is not late, an empty milestone never is, to-learn alone keeps one late, malformed or inverted dates are undated, and `dayDiff` across month, year and leap boundaries without a `Date`. To-learn read through `toLearn` with **numeric** mind-map ids, never `mmTargets` keys. The report, `lateById`'s first holder, the wording, and the slip writer: recorded only for an already-late milestone, one record per day's edit from one due day, removed on a move back, never `[]`. A mind map's kind: `isProcedural` accepting `'2'` and `2` but not a junk type, `stageOf` reading a Procedural MM stored in SIR or FINISHED as S4 and nothing else, and never writing, and `liveSessions` leaving out exactly a Procedural MM's sessions — numeric ids, its input returned itself when nothing is left out, junk entries passed through. A Procedural MM's target: `targetFor` stripping the phase from the target and every waypoint and dropping a waypoint left with no level, returning anything else itself; `targetMet` judging it by level alone; and a phase-only waypoint being no work for the overdue rule. `unreachedOn`: the milestone covering the day or an overdue one, first and last day inclusive, from today on only, a level equal to the waypoint reached, one record per mind map with late before active and the soonest end first, numeric ids, and total on malformed input |
| Offline Note to self tests | `tests/note-to-self-core.test.js` | What the Note to self pop-up holds, in `note-to-self-core.js`, swept with the calendar: `questHtml` with no options pinned **byte for byte** against a verbatim copy of the inline Home code it replaced, and with the pop-up's options every row a link answering to no `[data-quest-*]` hook; overdue as a due day before today and not ticked (the due day itself is due, a truthy `done` is ticked, a day that is not a day is never late, across a year boundary); the due, caution and day-note lists as `buildDaySchedule`'s own — a chosen caution day, a legacy `startDate` run-up, a ticked run-up silenced; every row linking where it is edited, a caution row to its due day; escaping of every title, detail and id; totality over malformed slots; structural cases for no date code and no storage; and IN PRO — any truthy `unclear` in stored order, a shut block that is one button and holds no row or name, an open one whose rows link to `sir-ks02.html?mm=<id>`, the muted line when there is none, escaping, and `mmKindLabel` compared with the `mmTypeLabel` line read out of `sir-ks02.html`; and the milestone blocks — only milestones whose dates cover today, a late and an upcoming one left out, soonest end first, the link to the owner goal's page, the "ends" and "left" wording, escaping; and the SIR rows — per mind map its earliest open review due today or before, missed first, done, skipped and future ones and a Procedural mind map's sessions left out, ties in stored order, links to `sir-ks02.html?mm=<id>`, escaping |
| Offline review tests | `tests/review-core.test.js` | The level chart and This week, in `review-core.js`, run once (a structural case rejects date code): `activeDays` against a verbatim copy of the `computeLinActiveDays` it replaced in `progress.html`; a Kolb's level as the strings 1–10 only; a mind map's Kolbs oldest first with a missing level kept as a gap; milestone waypoints read through `report()` with an undated one having no end day and a phase-only one none at all; the chart drawing nothing without a level, a gap breaking the line, the span reaching the last waypoint, month ticks across a year, and the bands tiling levels 1–10; and the week counting Kolbs, MG changes and level moves inside the seven days only, SIR done (late by its finish day) and missed (open, not skipped, before today, never a Procedural mind map's), phase moves forward only, milestones touching the week, active and Journal days, and nothing at all from a half-shaped workspace |
| Offline quest tests | `tests/quest-core.test.js` | What a Quest is, in `quest-core.js`: membership and the `starred ⊆ quests` gate that makes un-questing a restore, the boolean-writes-`false` versus list-deletes-when-empty split, the `toLearn` membership gate, **numeric** mind-map ids surviving every reader and writer, the transfer helpers the three goal-nesting sites depend on, the pruned tree and the one-row starred rollup, goal cycles, and the routine tick expiring with its stored day |
| Offline goal-tree tests | `tests/goal-core.test.js` | The goal tree in `goal-core.js`, run once: every function pinned against a **verbatim copy** of the `progress.html` function it replaced, over synthetic trees with string goal ids and **numeric** mind-map ids — the quest flags travelling with `toLearn` through all three nesting writers, the automatic `original` / `default` sub-goal, a milestone block refused inside a milestone or twice under one parent, link loops refused and every link walker terminating on a stored cycle, a first child taking its parent's notes, unknown keys surviving every writer, and the pre-existing edge behaviours named as such rather than fixed. The two date-input rules both pages now share — `isMilestoneDay` and `periodWithDay` — against the inline code they replaced. A structural case greps the module for date code and id minting |
| Offline page-project tests | `tests/project-core.test.js` | Which goal a documentation page belongs to, in `project-core.js`: the three sidebar moves pinned against **verbatim copies** of the functions they replaced over Events-only trees, so an Events page moves exactly as before; the top-page rule (a sub-page never carries a `goalId`, a move into a goal's page tree drops it, promote keeps the page's goal); detached pages; parent cycles; numeric and string ids kept apart; junk records; a page's place on its goal's page — a link landing exactly where it was dropped among other links, the place deleted whenever the page's goal changes or it becomes a sub-page, a place inside a sub-goal or a link never resolving, an unknown anchor drawn at the top — a drop that leaves the drawing as it was writing nothing, whatever the array indices; and the heal after a goal edit: a link following its anchor up when the anchor moves or goes, climbing out of a list that left the directory, travelling with the row it is inside, staying beside a row dropped where it already stood, and links that converge keeping the order they were drawn in; and a structural case for date code |
| Offline STRAT tests | `tests/strat-core.test.js` | A mind map's STRAT, in `strat-core.js`, run once: it holds no date code and touches no storage, and structural cases prove both. `stratText` reading a record or a bare string and nothing else, never throwing. `stratsFor`: every ancestor's STRAT, farthest first, then the mind map's own; through an ancestor that has none; with no depth limit; never up, sideways or from outside the lineage; a diamond once, at its nearer depth; equal depths in `parentIds` order; a two-mind-map cycle, a self-parent and a cycle above the start all terminating, the start never its own ancestor; **numeric** and string ids kept apart; junk records, junk `parentIds` and ghost parents skipped. `withStrat` adding exactly `{text, createdAt, updatedAt}`, keeping `createdAt` and unknown keys through an edit, writing nothing for the same text, and **refusing blank text**, so no save deletes; `withoutStrat` removing the key rather than leaving `''`, and a parent's deleted STRAT gone from every descendant at once. For a STRAT that spreads from a mind map above (`originId`): it reaching the origin and every mind map under it, at the origin's depth, and nothing above or outside; the writer showing it once, as its own; a writer moved out from under its origin still spreading from it; an origin that is gone, or is the writer, reading as no link with the key kept; the link followed one hop, a loop of two links terminating, and a string id never naming a numeric one; `linkRefusal` and `linkChoices` naming every refusal — no STRAT, itself, gone, not above, its own STRAT, another's already spreading from it — at any depth; `withStratOrigin` writing `originId` and nothing else and refusing every refusal; `withoutStratOrigin` deleting the key, never `null`, with unlink-then-link restoring the record exactly; and `withStrat` refusing a new STRAT on a mind map one spreads from while keeping a link through an edit |
| Offline mind-map tree tests | `tests/mm-tree-core.test.js` | The mind-map tree and its drags, in `mm-tree-core.js`, run once: structural cases for no date code, no storage and no id coercion, and the exact export list. Every reader with **numeric** ids, `10` and `'10'` kept apart: children in stored order, a self-parent and a ghost parent ignored, roots giving a parentless loop one entry at its earliest member — never the mind map hanging from it — and a loop under a loop, with a property case that every fixture leaves nothing unreachable; descendants and the trail across cycles. `withNested`: a move out of the parent it was dragged from, the new parent in its place and every other parent kept, to the top level, a group each by its own parents, refusals (into itself, into its own branch) and no-ops returning the very input, unknown keys spread through, junk `parentIds` survived. `withArranged`: pinned against a **verbatim copy** of SRCH's inline reorder over every ordered pair; the deliberate differences (onto itself, and a no-op, return the input); with the list named, a drop that leaves the drawn list as it was writing nothing whatever the array indices; a group moving as one block in stored order; non-siblings refused; a two-parent sibling reordered under either parent |
| Offline Kolb tests | `tests/kolb-core.test.js` | What saving, editing and resetting a Kolb stores, in `kolb-core.js`, run once: structural cases for no date code, no id minting and no storage. SAVE and `SAVE CHANGES` pinned against **verbatim copies** of `sir-ks02.html`'s `saveKolb` and edit `onSave`, run through a React-state harness — the MG change, the mind map's MG and level, the reset to S1 and its LIN record, a move recomputing the mind map it leaves (a level-only Kolb included) and the one it reaches, ids minted in the original's order, the SIR prompt verbatim — and two deliberate differences: every list a save did not change keeps its identity, so an edit that changes nothing returns the input; and an edit that leaves a Kolb where it is moves the mind map's level only when it changed the level and no newer Kolb has one. `nextNumericId` against the original counter's ceiling, skipping what is not a finite number where the original became `NaN`. Drafts: created only when asked, so a finished one is never brought back; an emptied field deleting its key; `mmId` absence; a no-op returning the very list; unknown keys kept; newest first; and a finished draft becoming a Kolb with the next numeric id. Totality over junk |
| Canvas tests | `tests/canvas-core.test.js`, `tests/lib/canvas-cases.js` via `tests/browser.test.js` | Native and PDF round trips, visibility switches, refusal and cancellation, source preservation, page edits, stylus and touch input |
| Offline FILES record tests | `tests/files-core.test.js` | The FILES records in `files-core.js`, run once: a structural case for no date code, no id minting and no storage; types by name then MIME; names (control characters, the length cap, an extension kept and never doubled, `New folder 2` / `Untitled 2.md`); the 256 KB note cap in UTF-8 bytes; constructors (no `parentIds` at the top, a note always `.md`, no empty `mime`); every writer spreading, keeping unknown keys and returning the very list for a no-op; a deleted folder's children moving up to the nearest surviving ancestor, cycle-guarded; `withDriveId` only on a file; refusals for a drop into its own branch and onto a file; a move to the top deleting the key; reorder judged by the drawn list; highlights and pins — a stroke appended (spread, the file's `updatedAt` untouched) and refused when malformed, off a file, a repeated id or past the 256 KB budget, the readers skipping junk, erase + Undo restoring the list exactly and the last erase deleting the key, pins added, renamed and deleted, marks riding through a rename, a move and a delete, Ramer–Douglas–Peucker keeping both ends and capping a stroke at 200 points, and the eraser's hit distance |
| Offline Drive client tests | `tests/file-store.test.js` | `file-store.js` against a stubbed Drive `fetch`, run once: loading it touches nothing; the chunk size a multiple of 256 KiB; a 20 MiB upload in three byte-exact chunks into the folder with its `trackId`; retry with backoff after a network failure and a 503; a cancel then a resume re-sending nothing already confirmed; an expired session restarting once; a 308 without `Range`; a 401 never retried; no token, no request; an empty file; trash (never delete), rename, and an already-gone file; the folder query's quoting; download progress; and the pass — kept in the tab's `sessionStorage` with its real expiry and nowhere else, a malformed or expired copy removed, a 401 and Disconnect removing it, the expiry notice; `autoConnect` asking once with no `login_hint`, the one-tap fallback consumed by its first use, a closed window ending it, superseded and disconnected requests ignored, and a blank client id touching no storage, script or network |
| Offline viewport tests | `tests/viewport.test.js` | What counts as a phone, in `viewport.js`: the exported surface, `PHONE_QUERY` being built from `PHONE_PX` so the number is spelled once, the disposer detaching and the Safari `addListener` fallback, the no-`matchMedia` path a plain Node run actually exercises — and **the twin**, which pins the whole set of `max-width` breakpoints in `styles.css` so a phone rule moving off 720 fails here instead of silently making `isPhone()` lie |
| Firebase conflict tests | `tests/firebase-sync.test.js` | Headless Chrome with synthetic cloud data covers the timestamps, cancellation, later local edits, and a confirmed upload. |
| Offline harness tests | `tests/cdp-cleanup.test.js` | What `tests/lib/cdp.js` does *after* the last assertion: `close()` never throwing however badly the profile directory resists removal, the SIGTERM→SIGKILL escalation, the process-**group** kill and its fallback, and the stale-profile sweep — tested for what it must **not** delete as much as for what it must |
| Browser tests | `tests/browser.test.js` | Page mounting and persistence regressions, per-key ownership, cross-tab active-slot identity in Progress and KS02, calendar/documentation behavior, True Storage records and per-pair source-dump tagging from both sides, True Storage's SOURCE DUMP tab (parity of its controls with KS02's page, every edit a fresh read-modify-write, writing no other key, live updates in both directions between open tabs, string and numeric ids on one record, a tag following its sections into a new sub-title, an MM name opening KS02's S&C tab and Back returning to the same title, KS02's `?mm=` link and its precedence under `?dump=`, Cancel on all three prompts, and a leaf at a phone width), import/export and legacy normalization, malformed-database write freezes across all five reader surfaces, refused-save handling for import, legacy notes, and Documentation bootstrap, and destructive-control confirmation including the Cancel path, the single-prompt guard, and a control deliberately left unconfirmed. The phone section runs at 390x844 with touch, set **before** `goto` so a mount-time viewport read sees a phone: per page, that nothing is cropped in either direction and every tab is tappable at 44px; that the Schedule opens in DAY mode and an explicit WEEK survives a viewport change; that day mode shows one full-width pane at a time while keeping the other in the DOM; and that the Documentations sidebar is a drawer. The notes section covers the three save-ordering bugs against their old failure, the Journal tab writing nothing until typed into, the local-day key and its deletion when emptied, both side-open defaults, the four-pane cap, send to one and to a chosen note, per-pane workspace identity, a deleted note never recreated, the full-screen geometry and scroll lock, a divider drag that writes nothing, token painting in both appearances, the stacked phone layout, and a long Journal list whose rows keep their height. For the Kolbs tab: the slot's Kolbs latest first with drafts grey above them, and opening one writing nothing; `+ New Kolb` stored only once written, writing `kolbDrafts` alone; `Done` saving as SAVE does — the MG change, the level, the reset to S1, a numeric id, the local day — and removing the draft, in one write; `Done` for a mind map stored in SIR asking, Cancel byte-identical; discarding asking, with Cancel byte-identical and a never-written draft asking nothing; an edit's MG and level following into the mind map; a move asking first where SIR sessions would go, Cancel putting the choice back; a Knowledge Record in the same tab adopting a Kolb finished in the widget and its next save keeping it; Send into the marked field of a draft pane and `Done` inside a pane; the picker's Kolbs tab, its filter and `+ New Kolb`; a draft finished elsewhere never brought back; and the three tabs fitting a phone and a 320px screen. For tags and the calendar pop-up: unclear by default with nothing migrated; the tag buttons disabled until written, unclear deleting the key, and no press asking; a tag pressed within the debounce of a day's first words; a pane writing only its own day; a locked day refusing a real keystroke and `🗑` while it still highlights and opens beside; unclear unlocking it and a plain `🗑` prompt whose Cancel keeps it; a locked pane sent from but never into, and Send explaining itself when every other pane is locked; a lock from another tab freezing an open editor, and words typed before it arrived refused and kept on screen; every written day filled with its tag colour in both appearances; an open day refused from the picker with Escape closing only the pop-up; the arrow keys and PageUp/PageDown crossing months, and Escape, `✕` and a click outside each closing it; 4.5:1 contrast for every tag colour; and the pop-up and a locked day's note fitting a phone. For day-note and deadline blocks: an item nobody added draws no block, asserted on each of the three grids separately; a ★ Forced pick adding exactly one untitled, untimed block on the opened day and closing the panel, a second pick a second block, and a pick on a day a deadline does not occupy making it a caution day in the same write; a deadline with no real due day listed but refused; a block's `✕` asking, with Cancel writing nothing; its tick writing only its own `done`; a ★ Forced `✂` adding a named sub-task off the schedule, its row putting it on that day with its date always written and moving it from another day — one block, never two — the caution day arriving in the same write, a deadline with no real due day refusing it, the original's block untickable and done only when every sub-task is, a sub-task's `✕` unscheduling it and its row `×` deleting it, both asking, and Home and Documentations each drawing a scheduled sub-task beside its original and none for one off the schedule; a legacy `blockOff` hiding blocks until a pick; a deadline with no blocks never refusing an un-pick, on Progress and in Documentations; and a block dragged by mouse and by touch onto a caution day added since the page mounted. For the timetable: a class drawn on its own day on all three grids and not on a day it was removed from, each surface asserted separately; moved, resized and armed like a task block by mouse and by touch, with a weekly class taking a new weekday only inside its range; removed from one day behind a confirmation whose Cancel writes nothing; given notes of its own; listed, edited, restored and added on ★ Forced → Timetable; deleted for good in Documentations; and a class deleted there not written back by Progress's next edit. For Journey: the Journal tab opening the book full screen on its title page, with the user's title verbatim and nothing written — `track_db` byte-identical and no key added; only Eternal days, oldest first, each starting a fresh page under its heading; a long day rejoining to its words with no page overflowing; no field and nothing that scrolls, with a key, a wheel gesture and a drag each turning one sheet and a short drag falling back; a phone showing one page that fills the screen, turned by a real swipe and a tap; Escape and `✕` returning focus to the button; a day made Eternal in another tab bound into the open book; the empty book's how-to page; a desktop-to-phone switch keeping the reader's passage, and its words their ink, with no page overflowing; a Thai day cut only between words and changing ink only between them; and the writing inked into the paper — both filters inside the book, the hand's on the lettering and the line's on the rules and the title's frame, every stretch drawn in its day's own quill dip, lighter where the quill runs dry, the day beginning fresh, and a turning sheet's shades on layers of their own. For STRAT: `+` storing exactly `{text, createdAt, updatedAt}` and the add box giving way to the one original; every ancestor's STRAT drawn read-only above it, farthest first, with nothing from outside the lineage; `✎` keeping `createdAt`, an unchanged SAVE writing nothing and a blank one impossible; `×` asking, Cancel byte-identical, OK removing the key; a parent cycle drawn once on both pages; an anchor's INFO tab; on the Schedule, the button on a block whose STRATs are all inherited and on none whose lineage has none, a read-only panel in the same order, the panels closing each other, a STRAT added in another tab arriving without a reload, and a tap on the button leaving an armed block armed. For a STRAT spreading from above: `↑ spread from…` listing every mind map above, nearest first, with one that has a STRAT greyed by `aria-disabled` and never `disabled`; choosing one writing `originId` alone and asking nothing; a greyed row writing nothing; the origin showing it FROM its writer, read-only, with no add box; a mind map on another branch under the origin showing it and one outside not; `unlink` asking, with Cancel byte-identical and OK deleting the key; the delete prompt naming the origin; a moved writer and a deleted origin each saying so; every name opening its mind map, an anchor on INFO, in a panel and in DIRECTORY; and the Schedule's panel naming the writer and the origin with a link to each, writing nothing. For Projects: the goal tree in the sidebar and only goal-less pages under Events; a link loop drawn as one `↻` row; a milestone drawn as an area around its tasks, red with Progress's wording while late; to-learn read-only; every goal edit a fresh read that keeps a task another tab added; the task window saving a typed title on Escape; Cancel on deleting a goal, a task and a note leaving `track_db` byte-identical; a deleted goal's pages kept under Detached; a nest creating the `default` sub-goal with the quest flags travelling; a nest onto the goal's own parent and into its own sub-goal refused; reorder and promote from the header; attaching a page, sending it back to Events and its toolbar; a milestone area carrying no date field, its period a tooltip; the task window carrying none either, with its time and length kept; a page link moved before and after rows, between sub-goals and into a task by mouse and by finger, kept through a reload, and landing exactly where `⇅` drew its line when other links already sit there; tasks nested and reordered with `⠿` and `⇅`, a link beside a moved task staying where it was, and a nest into the row's own parent refused byte-identical; a task dropped on a link refused; a link's `⠿` onto a sub-goal moving the page there, and onto a sidebar goal row by finger; the task window's move refusing a destination another tab deleted, the task kept; a heal after a move made from what is stored, so pages another tab just wrote survive; a link placed in a task whose id another task shares drawn once; a link moved into the To learn list after and above a mind map, by mouse and by finger, refused by `⠿` there, and moved back out; Progress's `↗ Projects` links; `＋ milestone` and a milestone's `✕` keeping its tasks; `?goal=` and `?page=` opening the right page; Progress's `📄` link shown only on a goal with pages; two tabs; and a phone tap arming a goal row before opening it, with the task window fitting the screen. For SRCH → DIRECTORY, every gesture as real mouse or touch input: the tree holding a two-parent mind map under both parents and a parentless loop from one member, folding and filtering, and LIST unchanged with neither slot drawn there; a page's trail, children, crumbs and `← back`; a block greying when pressed and rising only after the hold, a mouse or finger that moves first lifting nothing, a held block let go writing nothing, and a click or tap still opening; a nest keeping the child's other parent and never reordering the stored list; Top level appearing in the filter's place; a drop into the dragged mind map's own branch or itself lit red, refused byte-identical and explained; a reorder line only where the drawn list would change, with a release over the block's own place opening nothing; ticked blocks lifting as one counted stack, reordering and nesting together in their own order, and a slide down the ticks choosing several; a folded row unfolding under a held drag; the phone drawer, a tap opening a page from it and a held drag at the left edge springing it open for the drop; no drag ever prompting; and a nest landing on a rename another tab wrote mid-drag. For Storages → FILES, every gesture as real mouse or touch input: nothing of FILES fetched on the other three tabs but its pure index (`files-core.js`, which of the other pages only the Knowledge Record also loads), then the FILES and Canvas scripts on first open with no PDF.js, Markdown renderer or Google sign-in yet; the tree and a folder's page in stored order, `← back`, and a filter keeping a match's folders; `+` New note writing only `files` — every other record byte-identical, an unknown key kept, no `parentIds` at the top — its typing autosaved and its Preview stripping a script and an `onerror`, with links opening in a new tab; rename keeping the extension and refusing a blank name, and a folder renamed from its page; a PNG, JPEG, PDF and `.md` uploaded through the real file input, kept in IndexedDB and never in `track_db`, the `.md` becoming a note, each opening in its viewer (PDF.js drawing page 1 of 2) before and after a reload; every delete prompt's Cancel byte-identical, a folder's contents moving up, a local file's device copy removed and a Drive file's prompt naming Drive's trash; a tile nested by a folder tile's middle and by a tree row, reordered by an edge, moved to Top level, and a tree row moved, each by mouse and on an 820×1180 touch iPad; a folder into its own branch and a note onto a file refused red, explained and byte-identical, and a tap still opening; the phone drawer, its backdrop, and a tile held at the left edge springing it open for the drop; another tab's write adopted and an open note deleted there closing; and Drive behind a stub: Connect inside a tap, the upload into the Track Files folder with every byte sent, the Drive id written back, Free up asking nothing and writing nothing, opening downloading it again, a rename and a delete following in Drive as `PATCH` — never `DELETE` — and the token in no key; and the viewer's highlights and pins: a mouse stroke on PDF page 1 only with `🖍` on (a tap is no stroke), stored as page fractions in the data colour, writing only that record's `highlights` key, the device copy's SHA-256 unchanged and no request made; a pen (`pointerType: 'pen'`) drawing with no tool on and a finger on the iPad scrolling with it off (its touchmoves left to the browser) and drawing without scrolling with it on; a stroke's place on the page the same at 100%, 200% and after a reload; the eraser asking nothing, Undo leaving `track_db` byte-identical, and the last erase deleting the key; page 2 pinned as "Results", jumped to from the list, renamed, and its delete asking with Cancel byte-identical and the last pin deleting the key; a stroke on a PNG whose frame is the picture's own box; the file's delete prompt naming its highlights and pins; another tab's stroke and pin appearing without redrawing the page; and the phone toolbar wrapping with the pins in a bottom sheet. For a text block's file: `+ file` on S&C listing every file and note but no folder, the link stored as the block's `fileId` with `files` and `trueStorages` byte-identical, the chip linking to `?file=`, BLOCKS drawing it alone, and one file per block; the unlink prompt's Cancel byte-identical and OK deleting the key; a deleted file reading *file removed*; True Storage's link a fresh read-modify-write, its picker searching folder names; the chip opening a note in place, **Used in** listing both blocks and a row returning to the title with the card ringed, a tab tap opening FILES on its folders, and nothing written; `?file=` opening a file and a stale id opening FILES at the top; the SOURCE DUMP parity case with a linked, an unlinked and a dangling block; and True Storage opening on SOURCE DUMP with two tabs while `#multiverse` and `#tree` still open theirs. For the Schedule page: its title, the same five tabs on the header and the phone bar, and that it opens on the timeline; every address — the eight views, the hidden goal tree by `#progress` and `#goals`, a tab's own key, and an unknown hash; a tab reopening on the sub-tab it was left on, also when the page was opened straight onto it; `Shift` + wheel and the hour in view surviving a look at ★ CALENDAR, and 08:00 on a page opened on the calendar; PROGRESSION listing only sub-goals, with the goal tree's own numbers, every row a link to Projects and nothing else pressable; MIND MAPS in ● Learn's order with its groups, a Procedural mind map's stored session no highlight, an overdue milestone in the danger colour, and nothing written; a goal's page linking to the tree, which opens on the goal that holds it; and both sub-tab strips as 44px targets on a phone. For speed and safety (2026-11-30): a page opened again running its stored compiled copy without fetching Babel; a stored copy of other source, or by another recipe, never run; a page with IndexedDB throwing or refusing still compiling and mounting; every CDN script at an exact version and React at 18.3.1 production; a safety copy landing in IndexedDB and never `localStorage`, gzipped, the stored bytes exactly, none for an unchanged day and none for unreadable data, under a moved clock; Restore asking, its Cancel byte-identical, its OK restoring the copy exactly and keeping what was there as a *before restore* copy, and refusing without asking over unreadable data; the Note to self SIR rows; a level chart's dots, gap, single line and milestone ◆ painted in the accent; and This week starting on a Monday, counting what is stored, moving a week back and returning, and writing nothing |

The first four offline files run **once per timezone** — `UTC`, `Pacific/Kiritimati`
(UTC+14), `Pacific/Midway` (UTC-11), `America/Los_Angeles` and `Asia/Kathmandu`.
That sweep is the point, not a detail: `calendar-core.js` exists to turn instants
into *local* calendar days, `schema.js` stamps a new slot with one,
`notes-core.js` names a stored day's weekday, and `note-to-self-core.test.js` runs
`calendar-core.js`'s `buildDaySchedule` for real (its own module holds no date code,
and a structural case says so), and the
usual way to get that wrong (`toISOString().split('T')[0]`) is invisible on a
machine running in UTC. `true-storage-core.test.js`, `source-dump-core.test.js`,
`graph-layout.test.js`, `doc-table-core.test.js`, `schedule-paste-core.test.js`,
`quest-core.test.js`, `milestone-core.test.js`, `goal-core.test.js`, `project-core.test.js`,
`viewport.test.js`, `journey-core.test.js`, `strat-core.test.js`, `mm-tree-core.test.js`, `cdp-cleanup.test.js` and `review-core.test.js` run **once**: none of those modules holds any date
code, so a sweep would cost five runs and prove the same thing. (Journey's one date-shaped job, the
heading each day starts its page with, is `notes-core.js`'s `journeyDayLabel`, which is swept;
`journey-core.test.js` greps its module for a `Date` like the four below, and so does
`strat-core.test.js`, whose module stamps a STRAT's times with a `now` the page passes in.) Four of
them have to *earn* that rather than merely claim it —
`schedule-paste-core.js` reads days, `quest-core.js` expires a tick at the end of one,
`source-dump-core.js` stamps a new title with one, and `milestone-core.js` decides whether a
milestone is late — so each suite carries a structural case that greps its module, with comments
stripped first, and fails if a `Date` ever appears. All four take the day as a parameter instead;
`milestone-core.js` counts the days between two of them with integer arithmetic.

A run **cleans up after itself, including when it is interrupted.** `close()`
cannot throw, so a profile directory that refuses to delete prints a warning and
nothing more — it used to abort the caller's teardown and strand a listening HTTP
server, leaving a node process that could never exit. Chrome is spawned detached
and killed as a process *group*, so its zygote, GPU and renderer children go with
it, and an exit handler reaps the browser on `SIGINT`/`SIGTERM`/`SIGHUP` or an
unhandled throw. The one case nothing can intercept is a `SIGKILL` of node
itself; for that, each `Browser.launch()` first sweeps `track-cdp-*` profile
directories older than a day.

Useful variations:

```bash
node --test tests/calendar-core.test.js         # one file, ambient timezone
TZ=Pacific/Midway node --test tests/            # both suites under one zone
node tests/run.js --offline                     # skip the browser layer
node tests/run.js --tz=UTC,Asia/Tokyo           # a different sweep
```

The browser layer drives the system Chrome (`/usr/bin/google-chrome`, or
`CHROME_PATH`) over the DevTools protocol using Node 22's built-in `WebSocket` —
no Playwright or Puppeteer in the tree. If no Chrome is found the run **fails**
rather than passing quietly, because a skipped browser layer is not a pass.

`tests/lib/cdp.js` answers every `alert`/`confirm` automatically — an unhandled
dialog wedges the renderer for the rest of the run — and records each message in
`page.dialogs`. It **accepts** by default. Set `page.rejectDialogs = true` around
a click to press Cancel instead, and reset it afterwards:

```js
page.rejectDialogs = true;
try { /* click the destructive control */ } finally { page.rejectDialogs = false; }
```

That flag is what makes a confirmation testable at all. Asserting only that a
dialog appeared proves nothing about whether it guards anything: a prompt that is
displayed and then deletes regardless is worse than no prompt, because it reads
as a guard. The Cancel path is the assertion that matters, so the destructive-
control cases check that `track_db` is byte-identical after declining.

To prove a regression test actually catches the bug it names, serve a scratch
directory instead of the repository:

```bash
TRACK_TEST_ROOT=/tmp/prefix-root node --test tests/browser.test.js
```

Fill that directory with symlinks to the repository plus the single pre-fix file
under test. Never put a baseline copy in the repository itself.

All fixtures are synthetic (`tests/lib/fixture.js`). A real personal export must
never be used as test data.

## Current Development Workflow

Until automated scripts are introduced, use the following workflow for every change.

### 1. Inspect before editing

Run:

```bash
git status --short --branch
```

Treat every existing modification as user-owned. Do not discard or overwrite unrelated work.

Read the documentation roles:

- Current behavior: `README.md`
- Proposed changes: `NOTES.md`
- Agent rules: `AGENTS.md`

### 2. Find every affected boundary

Use `rg` before editing. For a state field, search all pages and shared scripts:

```bash
rg -n "fieldName" index.html progress.html sir-ks02.html scripts/
```

Classify whether the change affects:

- User interface only.
- React state.
- Slot construction.
- Old-data migration.
- Import/export.
- Local storage.
- Firebase synchronization.
- Both large pages.
- Dates.
- Mouse or touch behavior.

Changes to stored data must be treated as cross-page changes even if the visible request mentions only one page.

### 3. Make a cohesive edit

Keep the edit focused on one behavior. When a field or stored shape changes, update every applicable:

- Reader.
- Writer.
- Default.
- Migration.
- Importer.
- Exporter.
- Validation or fallback.
- Relevant documentation.

Do not perform a large unrelated cleanup in the same change.

### 4. Run fast checks

For shared standalone scripts:

```bash
node --check scripts/theme.js
node --check scripts/schema.js
node --check scripts/storage-guard.js
node --check scripts/calendar-core.js
node --check scripts/firebase-sync.js
node --check scripts/notes-core.js
node --check scripts/notes-widget.js
node --check scripts/true-storage-core.js
node --check scripts/source-dump-core.js
node --check scripts/graph-layout.js
node --check scripts/doc-table-core.js
node --check scripts/schedule-paste-core.js
node --check scripts/quest-core.js
node --check scripts/viewport.js
node --check scripts/journey-core.js
node --check scripts/journey-book.js
node --check scripts/journey-fonts.js
node --check scripts/strat-core.js
node --check scripts/kolb-core.js
node --check scripts/goal-core.js
node --check scripts/project-core.js
node --check scripts/mm-tree-core.js
```

Then the committed suite, which is the fastest way to find out whether a change
broke something (it also parses the inline JSX, by running it):

```bash
node tests/run.js
```

Check the patch:

```bash
git diff --check
git diff --stat
git diff
```

Inline JSX is not covered by `node --check`; it requires a browser render check.

For changes touching the cloud codec, run the built-in diagnostic from the browser console on any page that loads `firebase-sync.js`. It encodes, chunks, concatenates and decodes entirely in memory and writes nothing to Firestore:

```js
await TrackSync.selfTest()                          // detected encoding, real chunk size
await TrackSync.selfTest({ chunkBytes: 64 })        // force the multi-chunk path
await TrackSync.selfTest({ forceRaw: true })        // exercise the no-gzip fallback
TrackSync.getStatus()                               // current sync state
```

Each returns `{ pass, encoding, chunkBytes, results }` and prints a table. Corruption cases are expected to be *refused*, so a pass means every mangled payload threw rather than decoding.

### 5. Run browser smoke checks

Start the local server and verify:

- Home renders and slot controls are present.
- Progress produces a non-empty React root.
- KS02 produces a non-empty React root.
- Firebase reaches the sign-in/offline state.
- The notes widget mounts.
- No uncaught error causes a white page.

### 6. Run change-specific manual checks

| Change type | Minimum current check |
| --- | --- |
| Slot or schema | Create, switch, export, import, reload |
| Goals or tasks | Add, edit, nest, complete, reload |
| Schedule | Mouse and touch behavior, reload, adjacent-day behavior |
| Milestones | Create, reorder, link, schedule, reload |
| Mind maps | Create, connect, reorder, open from both pages |
| Kolb/SIR/MG | Add, edit, calculate derived state, reload |
| Notes | Create, edit, switch slot, reload |
| Sync | Local-only path, sign-in path if available, two-tab behavior |
| Date logic | Test around the local day boundary and month boundary |
| Import/export | Verify every affected field survives a round trip |

If an applicable check cannot be run, report it explicitly.

### 7. Review the final state

Run:

```bash
git status --short
```

Confirm:

- Only intended files changed.
- No temporary browser profiles or personal exports were added.
- No real credentials or private user data were added.
- Documentation describes the correct category of information.

### 8. Publish once the checks pass

Claude and Codex commit and push a finished, checked change themselves (the user, 2026-12-26). [Publishing Track](docs/PUBLISHING.md) has the limits and the steps. `World/`, saved study data, sign-in and the cloud still need the user's OK first. So does every other Git-history operation, like a branch change, merge, tag, reset or restore.

Prefer a behavioral message:

```text
fix(import): preserve calendar notes during slot restore
```

rather than a message that records only the editing attempt.

## Current Verification Baseline

**Anything below that is not in `tests/` was run once and cannot be re-run.**
The committed suite is the part of this baseline a reader can reproduce:

```bash
node tests/run.js
```

As of 2026-09-07 that is 172 offline cases (107 in `calendar-core.test.js`, 65 in
`schema.test.js`, several hundred assertions) executed under five timezones from
UTC+14 to UTC-11, plus 24 cases in `true-storage-core.test.js`, 21 in
`graph-layout.test.js`, 103 in `doc-table-core.test.js`, 35 in
`schedule-paste-core.test.js`, 54 in `quest-core.test.js` and 13 in
`cdp-cleanup.test.js` run once each — none of them holds date code — plus 251
browser subtests in headless Chrome. **All 17 suites pass**, leaving no process
and no `/tmp/track-cdp-*` directory behind. Budget 10 minutes on an idle machine
and around 25 under GNOME's file indexer at 21% — both were measured. Judge
contention by `pcpu` and `/proc/loadavg`, never by how many processes match a
pattern: `pgrep -f` counts the shell that invoked it.

### Hand-picked caution days (2026-08-22)

The slot stays at **23** fields — `cautionDates` is an item-level key inside the
existing `deadlines` list — so the hand-written CONTRACT lists in
`tests/schema.test.js`, `tests/browser.test.js` and `tests/lib/fixture.js` needed
no change, which the normalize case asserts. Offline cases go from 132 to **140**
(calendar-core 80 → 86, schema 52 → 54), swept under all five timezones with
identical results; browser subtests go from 131 to **136**. `node tests/run.js`:
all 13 suites pass.

**Fail-first: two doctored baselines, and their failure sets are exactly
DISJOINT.** Each `TRACK_TEST_ROOT` scratch directory held symlinks to the
repository, a *real* copy of `tests/`, and **one** doctored file whose
`dlCautionDays` ignored `cautionDates` and read only the legacy `startDate` span:

- doctored **`calendar-core.js`** → **5** failures, every one on a read-only
  surface: the Documentations cell bars, the Home chips, the Documentations
  caution row, and both gap cases (`HOME` and `DOCUMENTATIONS`). All eleven
  Progress caution cases **passed**.
- doctored **`progress.html`** → **11** failures, every one on Progress: the
  timeline run-up, the picker, the quick-set, `clear all`, the un-pick refusal,
  the migration, both tick cases, both due-day-move cases, and the Progress gap
  case. All five Home/Documentations cases **passed**.

Zero overlap between the two sets. That is the whole argument for asserting each
surface separately rather than once, and it is the direct proof that
`progress.html` genuinely needs its own copy of the resolver. Never place either
doctored file in the repository.

**A real product defect the browser cases caught, which code reading had
missed.** `dlStrandedBlockDays` read block days off the **stored** record. A
deadline with no `blockDate` has its block on its own `date`, so the block moves
*with* a due-day change and cannot be stranded by one — but the check compared
the old block day against the new window and reported it orphaned, refusing every
due-day move of an un-anchored deadline. That is the default shape of every
deadline, so the feature would have shipped with due dates effectively frozen.
Both copies now build a probe carrying the proposed `date` first, and
`tests/calendar-core.test.js` pins it offline.

**Three test defects, all of the kind worth carrying forward, and each found by
reading the failure message rather than the pass/fail:**

- The migration case seeded its second load with `db:` rather than `raw:`. The
  value was already the serialised `track_db` string, so it was stringified a
  second time and the byte-comparison failed on double encoding, not on the
  migration — which was correct all along.
- The new calendar cell for the due day was titled `Due day — …`, and three
  existing cases count `!` marks by selecting `[title^="Due "]`. The popup's cell
  was counted as a second deadline mark on the day underneath. The **product**
  tooltip was changed rather than the selectors, since the picker is what
  arrived.
- The picker is also a `.grid.grid-cols-7`, and it renders *before* the month
  grid in the DOM, so every bare month-grid selector read the picker's header
  instead. They now carry `:not([data-dl-caution-cal])`.

Each of these is the same lesson in a new shape: a case that fails for a reason
other than the one it names proves nothing.

What the cases assert, beyond the reversals: two **non-adjacent** days are picked
and the gap between them stays unmarked on all three rendering surfaces,
separately; a pick writes `cautionDates` and **deletes `startDate`** while
`docPageId`, `createdAt`, `done`, `time` and `title` all survive; the due day and
every later day are disabled and clicking one anyway leaves `track_db`
byte-identical; a quick-set **unions** rather than replaces; `clear all` asks and
**Cancel keeps every day**; un-picking a day that holds prep is refused with the
day named while a harmless un-pick still goes through; a due-day move that would
orphan a chosen day is refused with the days named, and one that orphans nothing
re-enables Save; the migration converts a legacy record on first load and is a
**no-op on the second**; neither compose form nor the Documentations edit form
shows a caution field; and export → import carries `cautionDates` on
`normalizeSlot`'s unknown-key path while an un-migrated record keeps its
`startDate` unconverted.

**Not covered, and weaker than the rest.** The drag path was **not** re-verified:
the committed suite still simulates no drag, so the new nearest-allowed-day snap
rests on code reading alone. That is the largest gap here and it is a real one.
Also not covered: real touch hardware, the live Firebase project, print output of
the picker, and the multi-device window where one device has migrated and another
has not — that last one is reasoned through the resolver's legacy branch, not
tested.

Several sets of regression cases were confirmed to **fail** before their fix,
which is what makes them evidence rather than decoration:

- The two KS02 field-ownership cases, against the pre-fix `sir-ks02.html`.
- The five movable-due-date cases, against the pre-change `progress.html`: each
  timed out waiting for a `Due date` row that did not exist, while every existing
  deadline case — including "the due day itself did not move", which guards the
  read-view caution picker — kept passing on both sides.
- Six canonical-schema cases, against the pre-change pages: the four
  `window.TrackSchema` smoke assertions, "every entry point creates a slot with
  the same canonical shape" (`index.html` built 13 of 21 fields), "Home stamps a
  new slot with the LOCAL day and a collision-free id" (both slots got the
  identical id `slot-1786180119615` with the clock frozen), "import keeps a field
  written by a later version" (the old allow-list dropped it), "import refuses a
  wrong-typed field" (`{"goals":"hello"}` imported silently), and "a legacy
  install still migrates into one canonical slot" (10 of 21 fields).

The `index.html` cases were re-confirmed against a `TRACK_TEST_ROOT` scratch
directory holding symlinks to the repository plus the single pre-change
`index.html`, with the other 20 browser cases still passing.

The storage-tag cases were proved the same way, against **two** doctored
`sir-ks02.html` baselines rather than one, because the failure they guard has two
symmetrical halves. With the MM half of the match dropped at the call site, three
cases failed — "a tag lands on its own pair and on no other" (`['ts-1']` became
`['ts-1','ts-2']`), the non-leaf/descendant case, and the KS02 read-modify-write
case — while the leaf S&C case passed, since its seed has only one tagged storage.
With the dump half dropped instead, a different three failed: the own-pair case,
the leaf S&C case (`d-2:10` returned `['ts-1']` instead of `[]`), and the
non-leaf/descendant case. The two sets overlap but neither contains the other,
which is exactly why the negative assertions are spread across every surface
rather than made once.

The 2026-08-21 block-by-default work was proved the same way, and there the two
sets are **disjoint**. Each baseline was the repository plus one file whose
`blockDay` ignored `blockDate`: doctoring `calendar-core.js` failed the Home
placement case and the Documentations refuse-to-strand case, and doctoring
`progress.html` failed the Progress placement case and the Progress
refuse-to-strand case — neither baseline failing anything the other did. That
second run also caught a defect in a case of its own: the Progress placement
case originally asserted only block ids and hours, and **passed** against the
doctored file, because the week view holds all seven columns in the DOM at once
and a block drawn on the wrong day still has the right id and the right hour.
`data-block-day` was added to the rendered block so the case can name the
column. A case that cannot fail against the bug it names proves nothing.

The older entries below record one-off audits kept for their detail:

```text
firebase-sync.js: node syntax check passed
notes-widget.js: node syntax check passed
storage-guard.js: node syntax check passed
calendar-core.js: node syntax check passed
calendar-core.js: 80 assertions passed against a synthetic slot, re-run under
  Pacific/Kiritimati (UTC+14), Pacific/Midway (UTC-11), America/Los_Angeles, Asia/Kathmandu
  and UTC with identical results — local day preserved at 00:15 and 23:30, leap-year and
  month/year lengths, dot buckets, greedy milestone lane packing, per-source filtering,
  Documentation as one key covering both notes and deadlines, caution ranges excluding the
  due day, deadline validation, run-ups spanning month/year/DST boundaries, MG 30-day
  carry-forward, and bare/legacy slots returning empty instead of throwing
documentations calendar block: 71 assertions passed in headless Chrome — all four pages
  mount a non-empty React root with the notes widget and no page errors; ?page= deep link
  selects its page; a new block persists as hidden:[] scope:'subtree' with all 13 filters on;
  authored notes and deadlines land in the shared arrays tagged with docPageId on the local
  calendar date without disturbing existing items; owned items are highlighted and are the
  only rows with edit controls; the Documentation filter hides doc notes and doc deadlines
  together while leaving schedule-authored ones, and Day notes/Deadlines do the converse;
  scope toggling changes ownership across sub-pages; unowned doc items show an origin chip;
  authored items reach the Schedule and its popup links back to the source page; an
  export→import allow-list replay preserves docPageId and calendar blocks across all 21
  fields; a docPages write does not drop a concurrent calendarNotes write from another tab;
  and deleting a page keeps every item it authored
documentations calendar block, styling and chrome: 10 assertions passed — the print flatten
  rule parses with its :not(.doc-cal) exemption and the calendar print rules are live (the
  rule has since been SPLIT in two so a parse failure can only cost the exemption; the
  committed suite asserts the split), the
  block picks up its own padding/border with 52px day cells, no horizontal overflow of the
  editor column, and the block's move/delete chrome plus sidebar drag-to-nest still work
localStorage quota guard: 43 assertions passed in headless Chrome against a synthetic slot —
  all five pages mount with window.TrackStorage present and the notes widget attached; with
  the real quota exhausted by filler keys, TrackStorage.saveDB returns false, the quota
  banner appears, the stored track_db stays byte-identical and still parses, no false
  track_db_pending is written, no React root is torn down, and the workspace is intact after
  freeing the quota and reloading; the banner is display:none under print media
hardened track_db readers: committed browser regressions cover malformed values on all five
  reader surfaces. Invalid JSON, unsafe root/slot kinds, missing or duplicate slot ids,
  wrong canonical kinds/items, and malformed recursive goal shapes block without changing
  the stored bytes; a dangling activeSlotId and semantic date/time flaws warn and remain
  editable. The banner offers the exact raw bytes, a missing key and healthy database stay
  quiet, and opening the notes widget cannot bootstrap over damaged data
slot identity and refused-save regressions: committed browser cases switch the active slot
  from another tab while Progress or KS02 is open and verify data remains with its source
  slot. Separate cases keep legacy global notes after a refused adoption and make the
  Documentations empty-slot bootstrap report refusal instead of a phantom workspace
quota guard composition with firebase-sync: 9 assertions passed — storage-guard.js leaves
  Storage.prototype.setItem owned by firebase-sync, saveDB dispatches through that patch
  rather than a captured native reference, a quota throw runs no trailing patch statement,
  and a non-quota error is rethrown instead of swallowed
index.html: loaded in headless Chrome; Universal calendar rendered, day detail opened,
  deadlines listed in the day strip after the collectors moved to calendar-core.js
Universal calendar full-screen layout: 134 assertions passed against a synthetic slot at
  390x844, 844x390, 820x1180, 1180x820 and 1440x900 in both themes — panel spans the full
  viewport width with no horizontal page scroll, is exactly one screen tall wherever there
  is room (and grows instead of crushing cells at 844x390), 7 equal columns and equal-height
  rows filling to the bottom, milestone bridges still continuous with no week-wrap bridge,
  a long day timeline scrolling inside its column without stretching the panel, side column
  above 720px and fixed bottom sheet below, close button and touch taps clearing the day
Universal calendar: 57 assertions passed against a synthetic slot — legend reduced to the
  milestone bar plus four dot categories, milestone lanes stable across each span with
  caps/bridges and no week-wrap bridge, day preview block geometry (09:00 → top 140px,
  90min → 42px, per-date routine duration honoured), four-way overlap split, SIR/MG-carry/
  calendar-note strip, parent task superseded by its same-day child, and track_db
  byte-identical after mouse, dblclick, contextmenu and touch events on every block
Universal calendar legend filter: 5 browser cases — switching a dot category off removes its
  dots and its day-detail group while the other three stay, switching milestones off removes
  the period bars and the day tint together, the choice survives a reload and "Show all"
  restores it, a corrupt or out-of-scope stored value hides nothing and cannot throw out of
  renderCalendar, and the whole interaction leaves track_db byte-identical while adding
  exactly one browser key. Proven against four doctored baselines, each reversing one rule:
  the hidden set never reaching the collectors, the read replaced by a module cache, the
  milestone key filtered out on its way out, and the read left unhardened. Every failure
  landed on the assertion its case is named for
progress.html: React root rendered in headless Chrome; ?date=YYYY-MM-DD#schedule opened the
  Schedule tab in day mode focused on the linked date, and omitting ?date= still starts in
  week mode
sir-ks02.html: React root rendered in headless Chrome
documentations.html: inline JSX compiled by Babel; React root rendered; block edit survived reload
export→import round trip: all slot fields preserved with a synthetic fixture
invalid slot import: rejected without modifying track_db
print media: docs chrome hidden, dark text forced in both themes, PDF produced
Firebase overlay: initialized
notes widget: mounted
cloud codec: gzip and raw round trips over synthetic ASCII, Thai combining marks, CJK,
  astral-plane emoji, a 300 KB base64 data-URI and empty input, at 700,000-byte and
  64-byte chunk sizes; flipped bytes, truncation, empty chunks, extra bytes, wrong
  length, wrong checksum and unknown encodings all refused rather than partly applied
cloud sync against an in-memory Firestore double: legacy→v2 migration writing backup/v1
  exactly once, fresh-account first write, local-newer push, a 2.67 MB payload split
  into 4 chunks round-tripping exactly, stale chunk documents deleted on shrink, a
  wrong-generation chunk refused without touching localStorage, a rejected write
  leaving track_db_ts unchanged behind a visible error banner, a remote change applied
  with the reload banner, and a remote change during unsent local edits raising the
  conflict banner without clobbering the local copy
permanent vs transient sync failure: 33 assertions against the same Firestore double with
  the blob/backup subcollections rejecting permission-denied. The permanent banner names
  the code and firestore.rules and never says "Retrying…", no retry timer is armed and no
  further attempt occurs after 7 s, track_db stays byte-identical, track_db_ts is not
  written, track_db_pending stays set, and the cloud keeps only the legacy document.
  "Retry now" makes exactly one further attempt. Once the double stops rejecting, the same
  button completes the legacy→v2 migration: banner cleared, state synced, v2 manifest plus
  blob/0 plus backup/v1 holding the pre-migration payload, and track_db unchanged
  throughout. An `unavailable` rejection still says "Retrying…", still arms the 5 s timer,
  and still retries on its own
window.TrackSync.selfTest(): passed in-browser in auto/gzip and forced-raw modes, each
  also at a 64-byte chunk size to force the multi-chunk path
offline path: #fb-skip leaves sync inert — state signed-out, no banner, no Firestore calls
```

Not covered by this baseline: the live Firebase project (which needs `firestore.rules`
published in the console), real multi-device sync, and touch interaction.

This baseline should be rechecked after changes to:

- External script tags.
- Firebase initialization.
- React entry points.
- shared storage.
- the notes widget.
- page-level markup.

## Recent Implemented Progress

The latest commits before this documentation update show current work concentrated on:

- Milestone presentation and behavior.
- Routine tasks spanning schedule days.
- Kolb step-four references.
- Touch dragging for milestone learning targets.
- Kolb ordering and preservation of unsaved state.
- MG schedule layout.
- Calendar notes.
- Deadlines with hand-picked caution days, and a full 00:00–24:00 schedule timeline.
- Quests: a curated side list off the goal tree, starred rollups, and a read-only mirror on Home.
- Source visibility in Schedule.
- Expanded and filtered task-directory views.
- Repeated stabilization of touch schedule behavior and Firebase reload behavior.
- Documentations calendar blocks, and the four judgement calls recorded with them.
- Removing the last writer that could revert another page's fields (`sir-ks02.html`).
- Routing all five `track_db` readers through one validated load boundary, so a malformed stored database can no longer white-screen a page or be silently bootstrapped over.
- The first committed automated tests.
- True Storage: the fourth workspace page, and per-pair source-dump tagging shared with KS02.
- True Storage's SOURCE DUMP tab: KS02's Source Dump page, editing the same data through one
  shared set of writers, with MM names that open the MM in KS02.
- Documentations' Projects tab: the goal tree from Progress as pages, edited in place through the
  same goal-tree functions Progress now calls (`goal-core.js`), with pages attached under goals.
- The Knowledge Record's SRCH → DIRECTORY: the mind-map tree beside a page per mind map, whose
  children move by a held drag — one block or a ticked group, by mouse or finger — through one
  pure tree module (`mm-tree-core.js`).
- The Schedule page: `progress.html` renamed for the user and regrouped around the Schedule — five
  tabs in the order of the four add buttons, a goal overview and a flat mind-map list in place of
  the goal tree and the mind-map tree, and the goal tree kept as a hidden view.
- Speed and safety (2026-11-30): each React page's compiled JSX kept in IndexedDB so Babel runs only
  after a change, React's production builds, every CDN pinned to an exact version, daily safety
  copies with Restore on Home, SIR reviews in Note to self, a level-history chart on every MG card,
  and This week on Home.

These are implemented areas, not roadmap items. Possible follow-up work belongs in `NOTES.md`.

## Current Constraints

The following describe the project today:

- Slot construction, canonical field kinds, recursive goal-shape validation, and database
  reads are centralized. Historical field-presence migrations, page-level fallback reads,
  and nested validation outside the goal tree are still distributed.
- Import validates and normalizes through `schema.js`, preserves unknown keys, and covers
  the canonical envelope plus recursive goal shapes. Nested ids are preserved verbatim
  rather than remapped, and other domains are not yet universally shape-validated.
- Tabs can still hold stale values between refresh events, but Progress and KS02 now move
  snapshot identity with snapshot data when the active slot changes, and no page rebuilds
  a whole slot from that snapshot. Two tabs editing the *same owned key* remain
  last-write-wins.
- Firebase synchronization rewrites the whole serialized database on every save.
- A `localStorage` quota failure is reported but not rolled back: the unsaved edit stays on screen until reload.
- React, Tailwind, and Firebase are runtime CDN dependencies, at exact versions; Babel is one too, fetched only when a page changed since its compiled copy.
- There is no package lockfile or production build.
- There is an automated test suite (`node tests/run.js`) but no CI: nothing runs it but a person. It covers `calendar-core.js` thoroughly and the pages at the level of mounting, persistence contracts, and the specific regressions listed in "Running the tests" — it does not cover touch or drag interaction, the signed-in Firebase path, or most of the UI.
- Firebase rules and deployment configuration are not versioned here.
- The two main React pages are large monoliths.

Detailed possible corrections, priorities, and target architecture are maintained in [NOTES.md](NOTES.md).

## Documentation Maintenance Rules

### Update README when

- A feature is implemented or removed.
- Current file ownership changes.
- The active data shape changes.
- A command or verification step becomes part of the actual workflow.
- The runtime stack changes.
- A proposal from NOTES becomes reality.

### Update NOTES when

- A new idea is proposed.
- A current limitation needs design options.
- A possible refactor or migration is being considered.
- Priorities or roadmap order changes.
- An implemented proposal should be marked complete or removed.

### Update AGENTS when

- Agent safety rules change.
- Required checks change.
- New project invariants must always be enforced.
- The documentation ownership model changes.

Keep current reality, future plans, and operational instructions separate so that each document remains trustworthy.
