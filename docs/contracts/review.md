# Contract: the level chart, This week, and what an active day is

**Mandatory rules, with the same authority as `AGENTS.md`.** Read this file before changing
`scripts/review-core.js` (`window.TrackReview`), the level chart on the Schedule's ● LEARN → MG
cards (`LevelChart` in `progress.html`), Home's *This week* band (`renderWeek` in `index.html`),
or the Schedule's streak. Built on 2026-11-30 from the user's "6 7 are very good do it!"; the
two views were described to the user beforehand and are built as described.

---

Both views are READERS over keys that already exist (`kolbs`, `mgChanges`, `sessions`,
`linChanges`, `goals`, `mms`, `dateNotes`). They add no slot field and no browser key. Nine
rules follow, and the first three are the load-bearing ones:

- **They write nothing.** Not `track_db`, not a key of their own; which week Home shows is a
  variable (`weekOffset`) that every load resets to this week. The browser case for This week
  asserts `track_db` byte-identical and the `localStorage` key set unchanged.
- **One definition of an active day: `TrackReview.activeDays`.** A day holding a LIN change
  other than `stageRevert` or `kolbReset`. `progress.html`'s `computeLinActiveDays` is a
  one-line delegate, and Home's day row calls the same function, so the streak and the week
  cannot disagree. An offline case pins it against a verbatim copy of the function it replaced.
  The consecutive count (`calcStreak`) is still the page's.
- **No rule is re-spelled.** Open and live SIR sessions are `TrackMilestone.liveSessions`
  (a Procedural mind map's sessions are never reviews); a milestone's state and what is left are
  `report()` and `workLabel`; a waypoint is read through `targetFor`; a phase's name is
  `TrackKolb.stageLabel`; a Journal day's text is `TrackNotes.dateNoteText`. A second surface
  wanting any of these calls them.
- **`review-core.js` holds no date code.** The week's seven days and `today` are parameters, and
  a distance between days is `TrackMilestone.dayDiff` (integer arithmetic on the string). Home
  finds Monday from `TrackSchema.localToday()`, `localNoon(...).getDay()` and
  `TrackCalendar.dayShift`. A structural case rejects `new Date`, `Date.now`, `getDay(` and
  `toISOString` in the module.
- **A week is Monday to Sunday**, and every record counts on the day it is stored under: a Kolb
  and an MG change on `date`, a phase move on its LIN entry's `date`, a done review on
  `finishDate` (or `date` without one). *Late* is a done review whose finish day is after its
  due day. *Missed* is a review not done, not skipped, due inside the week and before today.
  A level move compares the last levelled Kolb before the week with the last one in it.
- **Phase moves are forward only**: `stageAdvance` and `stageFinish`. A revert, a clear and a
  new Kolb's reset to S1 are logged but are not moves.
- **The level chart draws nothing without one levelled Kolb**, and a Kolb with no level is a
  gap that BREAKS the line, never a zero. A level is one of the stored strings `'1'`–`'10'`
  (`TrackReview.levelOf`); anything else is no level.
- **History only.** No forecast, trend or pace line: the user declined a "behind pace" warning
  on 2026-10-08. A milestone's ◆ is drawn at the level its waypoint asks, on its end day (the
  right edge when it has no dates); amber while open, red when overdue, green when done.
- **Chart colour is CHROME**: every paint is an `ACCENT` `var()` passed through `style`, per
  `appearance.md`. (Chrome 157 resolves `var()` in a presentation attribute too, so the suite
  cannot catch a `fill=` regression there; the rule is kept regardless — NOTES Proposal 25.)
