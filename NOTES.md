# Track Ideas and Unfinished Work

Agreed: Add Integrated MMs with a dedicated root and a leaf-subgoal link — because you want to organize them in one branch while keeping the usual MM features.

Audit date: 2026-10-09

## Purpose

This document is the forward-looking backlog for Track. It contains only:

- Unfinished correctness work.
- Feature and refactor ideas that have not been implemented.
- Open design decisions, risks, and acceptance criteria.
- Possible future structure and workflow improvements.

Current behavior, implemented progress, repository shape, and current commands belong in
[README.md](README.md). Mandatory agent procedure belongs in [AGENTS.md](AGENTS.md).

Nothing in this file is automatically authorized for implementation. Confirm scope and
acceptance criteria before starting a proposal.

## Recommended Order

```text
Versioned migrations and recovery
        ↓
Conflict-aware persistence
        ↓
Reproducible build and modular extraction
        ↓
Structured cloud storage and CI
```

Do not begin with a broad directory or visual rewrite. Protect the data contract before
moving the code that reads and writes it.

## Proposal 1: Remaining Import Work

What the importer does today is in README, "Per-slot export and import". Nested domains
outside the goal tree are not yet shape-validated, and two import-policy pieces are open.

### Nested ID remapping

Import currently preserves nested IDs verbatim: goal IDs, source-dump IDs, doc-page IDs,
block IDs and storage IDs all come across unchanged. That is correct for restoring a backup
and wrong for importing a *second copy* of a workspace you already have, where the two
copies then share IDs.

Decide whether import should offer a "copy" mode that remaps every nested ID and rewrites
every internal reference to match. This is the same problem as the source-dump policy
below and should be settled once for both.

Audit references outside the exported slot before choosing that mode. In particular,
`trackPriorityMatrix` is a separate localStorage map indexed by goal/task, supporting-action
entry, and MM-entry IDs. It is neither part of a slot export nor currently scoped by slot,
so remapping only the imported object could leave priority records pointing at the original
copy or make two copies appear to share one record. Define whether copy-mode import remaps,
duplicates, discards, or deliberately leaves those external entries alone.

### Source-dump duplicate policy

The source-dump-only importer appends incoming dumps without deduplicating or remapping
IDs. Re-importing the same file can create duplicate IDs and ambiguous references.

Choose and document one behavior:

- Reject duplicate IDs.
- Deduplicate identical entries.
- Import as copies and remap every internal reference.

The **source-dump-only** path has a second gap now that storages tag dumps: it carries
`sourceDumps` and nothing else, so the tags in the receiving workspace's `trueStorages` do
not follow, and dumps imported into a different workspace arrive untagged. Both halves of a
tag are slot-local ids, so there is nothing sensible to carry across without the remapping
decision above. Settle the two together rather than special-casing tags.

### Acceptance criteria

- The chosen duplicate behavior is documented in README and enforced by a browser test
  that imports the same file twice.
- Whatever the dump-only path does about storage tags is stated in README rather than left
  as a silent consequence of what that payload happens to contain.
- Whichever mode remaps IDs rewrites every internal reference, including `mmLinks` and
  nested block IDs, so nothing points at a stale ID.
- The ID audit includes external stores such as `trackPriorityMatrix`; the chosen behavior
  is explicit and tested rather than treating the exported slot as the whole reference
  graph.

## Proposal 2: Versioned Schema and Guarded Migrations

Use the existing `schema.js` contract and shared `TrackStorage.loadDB()` boundary described
in README, "Canonical slot schema" and "Reading the stored database". The remaining work is
root versioning and one guarded migration path shared by every entry surface.

### Open problem

Migrations are still per-page. The field-presence migration IIFEs (`progress.html`,
`sir-ks02.html`) run at page-script load and only exist on the pages that declare them, so
`index.html` and `documentations.html` run none of them. They are keyed on a field being
absent rather than on a version, so there is no way to express a migration that *changes*
an existing value.

### Root metadata

The database root should gain explicit metadata such as:

```js
{
  schemaVersion: 1,
  activeSlotId,
  slots
}
```

### Versioned migrations

Replace page-specific field-presence migrations with an ordered registry. Each migration
must be deterministic, guarded against repeat execution, validated before advancing the
schema version, and tested against synthetic old-data fixtures.

Retain the original serialized data until an important migration validates successfully.
Possible recovery mechanisms include a temporary local recovery key or an automatic
downloaded backup.

### Remaining validation invariants

What `validateDatabase` checks today is in README, "Canonical slot schema", and which
findings are fatal is in "Reading the stored database". Still to add:

- Goal and task IDs are unique within their intended scope.
- Linked task and mind-map references resolve or are intentionally marked missing.
- Source-dump IDs and nested block IDs are unique.
- Nested shapes outside the goal tree — including mind maps, source dumps,
  documentation blocks, and storage `parentIds`/`tags` — meet the contracts their
  readers assume. `mms` and `trueStorages` share a `parentIds` shape that a bad
  value turns into a `TypeError` on the next render; today only the defensive
  readers in `true-storage-core.js` stand between that and a white screen, and
  `mms` has no equivalent. Cover both together or neither, so the rule stays
  consistent.
- A storage tag names a `(dumpId, mmId)` pair, and neither half is checked to
  resolve. A dangling tag is rendered as *source removed* rather than dropped,
  which is the intended behaviour — but "intentionally marked missing" has no
  policy yet, so validation cannot currently tell it apart from damage.
- The schema version is supported.

Goal and task identity/reference checks need a shared goal-tree walker;
`flattenGoals` lives in `calendar-core.js`, which `progress.html` and `sir-ks02.html` do
not load, so that has to be resolved first. Source-dump and other nested domains need their
own bounded walkers. The policy for "intentionally marked missing" is also undefined today.

Validation currently runs during import, at every load through `TrackStorage.loadDB()`
(memoised on the raw string, and invalidated by each successful write), and in the tests. It
should also run after migrations. It still does not run *before* a write, so a page that
serialises something structurally broken is only caught when the next read validates it —
refusing at the write itself would name the page that caused it instead.

### Detailed migration plan using the shared load boundary

Extend `TrackStorage.loadDB()`'s existing shared verdict with the version states below; do
not create a second parser or a competing error surface for migrations.

The next deliverable is deliberately narrower than revision/conflict handling: introduce
root schema versioning, replace the historical page-load migration IIFEs with one ordered
registry, and make migration failure recoverable. Do not add `revision` yet. A revision
number that no writer checks would imply conflict protection that does not exist; add it
with Proposal 4 instead.

#### Proposed contract decisions

Confirm these defaults during implementation and change them if the evidence from legacy
fixtures requires it:

| Decision | Proposed default |
| --- | --- |
| Current root version | `schemaVersion: 1` |
| Missing `schemaVersion` on an otherwise valid unified database | Treat as version `0` |
| Invalid, negative, fractional, or non-numeric version | Refuse without writing |
| Version newer than this application supports | Open the same read-only recovery state as an invalid database; block page writes, Firebase remote apply, and Firebase upload so this client can neither downgrade nor replace it |
| Historical field-presence transforms | One deterministic, idempotent `0 → 1` migration |
| Future changes | One ordered migration per version step; no skipped versions |
| Migration persistence | Transform an in-memory candidate, validate it, then perform one `TrackStorage.saveDB` call |
| Root and slot keys unknown to this version | Preserve them |
| Recovery copy | Preserve the exact pre-migration `track_db` string before the first write; for a pre-`track_db` install preserve the exact source key/value set and which keys were absent. If that cannot be done, stop and leave every source untouched |
| Recovery-copy cleanup | Never delete automatically in the same migration run; define an explicit, tested retention or user-clear policy before implementation |

#### Step 1 — Inventory and freeze the historical behavior

- List every current migration, the data it reads, the keys it writes, and whether it is
  safe to run twice. The inventory must include:
  - The duplicated pre-`track_db` bootstrap in `progress.html` and `sir-ks02.html`.
  - Progress goal transforms for `toLearn`, `mmTargets`, sub-goal defaults,
    `milestones`, `children`, duplicate `toLearn` values, and the old singular
    `mmTargets[*].milestone` shape.
  - KS02 transforms for MM `rating`, `scBlocksOrder`, `scAggBlocksOrder`,
    `sourceDumpActivated`, the slot `sourceDumps` field, and the transferred-parent
    source-dump repair.
  - The `track_global_notes` adoption in `notes-widget.js`, including when its legacy key
    is removed.
- Separate simple default-filling from semantic transformations. `normalizeSlot` may fill
  absent canonical slot fields, but it must not replace a semantic migration or repair a
  database that failed validation.
- Capture each old shape with synthetic fixtures before moving code. Do not use a real
  export.
- Record which transformations are historical one-time repairs. In particular, verify the
  transferred-parent source-dump repair has a deterministic predicate and does not move
  already-repaired data on a second run.

#### Step 2 — Add fail-first migration tests

- Extend the offline schema/data tests with synthetic fixtures for:
  - A valid unversioned unified database.
  - Each historical Progress and KS02 record shape.
  - Pre-`track_db` legacy keys with no unified database.
  - A current-version database.
  - An unsupported future version.
  - A future-version local or decoded remote database attempting both Firebase apply and
    upload.
  - A migration whose output fails validation.
  - A migration that throws.
  - A recovery-copy write failure and a final `track_db` write failure.
- Add browser cases proving that opening Home, Progress, KS02, or Documentations first
  produces the same migrated result. Home matters because its notes widget is a database
  reader and currently owns the `track_global_notes` adoption path. Migration must not
  depend on which surface happened to load.
- Confirm the new regression fails against a scratch pre-change tree via
  `TRACK_TEST_ROOT`; never commit the baseline copy.
- Keep explicit byte-level assertions:
  - A current database is not rewritten merely by loading a page.
  - A refused or failed migration leaves the original `track_db` byte-identical.
  - A successful migration writes once, reaches the current version, and gives the same
    result when run again.

#### Step 3 — Introduce the version and registry surface

- Add one `CURRENT_SCHEMA_VERSION` constant and make `validateDatabase` check that a
  present version is a supported non-negative integer. Missing remains acceptable only as
  the explicitly defined version-0 legacy case.
- Extend the shared database boundary created by reader hardening, or add a small classic
  shared script if that keeps responsibilities clearer. Do not put independent registries
  in the HTML pages.
- Define migrations as pure transforms keyed by their source version. A runner should:
  1. Determine the source version.
  2. Refuse unsupported future or malformed versions.
  3. Apply every required step in order to an in-memory candidate.
  4. Set that step's target `schemaVersion` on the in-memory candidate.
  5. Validate the whole candidate against the **target version's** contract before that
     transition can count as complete; validating only against the source version proves
     the wrong thing.
  6. Return a structured result such as unchanged, migrated, refused, or failed.
- Migration functions must not call `localStorage`, `TrackStorage.saveDB`, Firebase, DOM
  APIs, alerts, or reload. Keeping transforms pure makes failure and repeat execution
  testable.
- Preserve unknown root keys as well as the unknown slot keys already protected by
  `normalizeSlot`. Never rebuild the database root or a slot from a partial allow-list.

#### Step 4 — Build the version-0 adoption path

- When `track_db` is absent, distinguish a genuinely empty installation from the old
  standalone Progress/KS02 keys.
- Treat the absence of `track_db` as source state, not as the string `'null'`. Recovery for
  this path must capture the exact legacy key/value set (including absence) so it can be
  restored without manufacturing a database that never existed.
- Move the duplicated legacy-key harvesting into one shared function so every DB-aware
  entry page can produce the same version-0 candidate.
- Normalize only the newly constructed legacy slot, then validate the complete candidate
  before it is eligible to save.
- Preserve the existing precedence rules when both Progress and KS02 legacy values exist;
  do not invent a new merge rule without a fixture and an explicit decision.
- Do not delete any legacy key until the current-version database has been written and
  read back successfully. Specify which keys remain as recovery material and which may be
  removed later.
- Fold `track_global_notes` into this flow only if its active-slot semantics can be made
  deterministic. Otherwise keep it as a separately versioned, post-database migration
  with the same backup-before-delete rule.

#### Step 5 — Port historical transforms into `0 → 1`

- Move the Progress and KS02 transformations from page-load IIFEs into the registry while
  preserving their established order.
- Use a shared pure goal-tree walker for the recursive Progress transforms. The walker
  must tolerate the legacy shapes accepted by the version-0 validator without mutating
  the input tree.
- Keep unrelated slot fields, unknown fields, and their nested values deeply equal wherever
  the migration does not own them. Parsed data cannot promise byte-for-byte equality after
  JSON serialization; only the separately preserved original source bytes can make that
  promise.
- For default-only canonical slot fields, use the `SLOT_FIELDS` contract instead of
  repeating field names. Semantic nested defaults still belong in named migration steps.
- Give every semantic transformation a focused unit case and a repeat-run case.
- Treat the transferred-parent source-dump repair as its own named step even if it shares
  version `0 → 1`; it is materially riskier than adding an absent empty list.

#### Step 6 — Make persistence failure-safe

- Before saving a migrated candidate, preserve the exact original serialized string under
  a narrowly named recovery key with enough metadata to identify source and target
  versions. Do not pass that recovery key through Firebase sync.
- Account for quota pressure: a full-size second copy may fail. A failed recovery copy
  must cancel migration, keep `track_db` untouched, and provide a user action to export or
  free space. Do not silently continue without recovery material.
- Save the fully validated candidate once through `TrackStorage.saveDB`. Never write an
  intermediate version.
- If the final save fails, leave the old database and recovery copy intact and stay in the
  visible blocked state.
- Read back and validate the saved bytes before reporting success. Do not advance or clear
  recovery state based only on the in-memory candidate.
- Ensure a successful migration follows the existing Firebase dirty/confirmation rules:
  it may schedule a normal whole-database upload, but it must not write `track_db_ts`
  before cloud confirmation or bypass `track_db_pending`.
- While migration is pending, refused, failed, or blocked on an unsupported future
  version, gate **both** sync directions. Do not upload the local candidate, and do not let
  Firebase's `_origSet` remote-apply path bypass migration/recovery state. Decode and judge
  a remote payload before it can replace local bytes; resume apply/upload only after the
  migration state is explicitly resolved.

#### Step 7 — Wire every entry point and remove the old IIFEs

- Run migration orchestration from the shared load boundary before application state is
  initialized. Opening any page first must behave identically.
- Update Home, Progress, KS02, Documentations, and the notes widget on every page to
  consume the shared result rather than starting migrations themselves.
- Remove the replaced Progress and KS02 field-presence IIFEs only after their fixture cases
  pass against the registry.
- Update Documentations' legacy-data warning/bootstrap logic to use the shared adoption
  status rather than inferring safety independently.
- Ensure the notes widget cannot write while migration is pending, refused, or failed.
- New empty databases and every new-slot path must carry the current root version, but only
  after orchestration has migrated or adopted the root. Never stamp an existing unversioned
  database as current merely because a slot is created or imported. Per-slot export remains
  a slot contract and must not masquerade as a whole database.
- If a shared script changes, bump its cache-busting integer consistently on every page
  that loads it.

#### Step 8 — Close the remaining validation gap for versioning

- Add schema-version support to `validateDatabase` error reporting with messages that
  distinguish malformed, old-migratable, and future-unsupported data.
- Keep the remaining reference-integrity work separate unless the new shared goal-tree
  walker makes it genuinely small:
  - Unique goal/task IDs within their intended scopes.
  - Resolved or explicitly missing task and mind-map references.
  - Unique source-dump and nested block IDs.
- Do not guess the policy for intentionally missing references. Define it and add fixtures
  before turning it into a load-blocking invariant.

#### Step 9 — Verify and document the completed contract

- Run the required shared-script syntax checks, the full `node tests/run.js` suite, browser
  smoke checks for all application pages, `git diff --check`, and final status/diff review.
- Exercise at least these end-to-end cases:
  - Empty installation.
  - Healthy unversioned unified database.
  - Synthetic pre-`track_db` installation.
  - Already-current database.
  - Unsupported future database.
  - Failed recovery copy.
  - Failed final save.
  - Reload and a second page opening after success.
  - Export/import after migration.
  - A decoded future-version remote payload being refused before local replacement.
  - Firebase apply and upload both staying frozen during unresolved migration state.
  - Signed-out Firebase behavior; exercise the two sync gates with an in-memory Firestore
    double, and report the live signed-in path as unverified unless explicitly authorized.
- Update README with the resulting current root shape, reader/migration behavior, recovery
  key, commands, and verified cases.
- Remove the completed migration material from this proposal, leaving unresolved
  validation and recovery-policy work only. Update AGENTS only for durable data-contract
  or verification rules.

#### Completion gate

The migration work is complete only when all of the following are true:

- Every DB-aware entry page, including the notes widget on each of them, produces the same
  migration result.
- Each migration is ordered, deterministic, idempotent, and covered by a synthetic old
  shape.
- No invalid, failed, or future-version database is overwritten locally, remote-applied,
  or uploaded by this client.
- The exact pre-migration serialization remains recoverable.
- Version advancement and database persistence occur in one validated final write.
- Page-specific historical migration IIFEs are gone.
- Current-version loads perform no migration write.
- Existing unknown keys, IDs, references, and unrelated fields survive with deep/value
  equality; exact pre-migration source bytes or key/value state remain separately
  recoverable.

After this gate, Proposal 4 addresses repository revisions and same-key conflict handling.

## Proposal 4: Add Revision and Conflict Handling

### Open problem

Pages now merge only their owned keys into a fresh database read, which protects unrelated
fields. Conflicts are still last-write-wins when two tabs edit the same owned key, such as
two Progress tabs editing `goals` or two KS02 tabs editing `mms`.

Remote changes received while there are no pending local edits are written to
`localStorage` and surfaced with a reload prompt. Until reload, a page can still hold an
older in-memory value and overwrite a remote change to the same key on its next edit.

Cloud selection also depends on client-generated timestamps. A device with a badly wrong
clock can win incorrectly.

### Proposed local repository layer

Centralize reads and mutations in a repository module. A revision check before a write is
necessary but not sufficient: two tabs can both read revision `N`, both accept it, and both
write `N + 1`, after which the last write silently wins. `localStorage` has no compare-and-
swap operation. The design therefore needs a tested cross-tab critical section (for
example, a per-database Web Lock where available), a defined fallback where that primitive
is unavailable, and post-write verification that the stored revision/value is still the
one this mutation produced.

The repository should:

- Acquire the cross-tab mutation lock, then re-read the latest persisted value and revision
  **inside** that critical section.
- Apply operations to the latest state rather than a captured page snapshot.
- Reject or merge an operation whose expected base revision is stale.
- Increment a database or per-domain revision, write once, then read back and verify the
  result before reporting success.
- Detect lock loss, unavailable locking, or post-write displacement and surface a conflict
  instead of claiming the edit is safe.
- Notify same-page subscribers and listen for browser `storage` events.
- Optionally use `BroadcastChannel` for faster propagation, but not as a substitute for
  mutual exclusion.
- Replace the global `Storage.prototype.setItem` patch with explicit repository-to-sync
  notification if practical.

Pages should submit mutations, not serialize snapshots. For example:

```js
repository.updateSlot(slotId, current => ({
  ...current,
  goals: nextGoals
}));
```

### Proposed cloud conflict boundary

Consider server-controlled revisions, transactions, or write preconditions. Merge
independent domains automatically only when the rule is deterministic; otherwise offer a
visible choice with an export-both escape hatch.

### Acceptance criteria

- Two tabs editing different keys preserve both changes.
- Two tabs editing the same key cannot overwrite silently.
- A barrier test forces two tabs to begin from the same revision and proves the lock plus
  post-write check serializes them or reports a conflict; revision-before-write alone must
  fail that test.
- The no-Web-Locks fallback has an explicit, tested behavior and is not described as
  conflict-safe unless it can provide the same guarantee.
- A remote update followed by an edit before reload cannot silently erase the remote
  change to that domain.
- Pending local edits continue to block automatic remote replacement.
- Device-clock skew is included in the conflict tests.
- Conflict resolution preserves an exportable copy of both versions when merging is
  unsafe.

## Proposal 5: Split Cloud Persistence Semantically

### Open problem

Every change still compresses and uploads the complete serialized workspace. Changing one
checkbox therefore rewrites every slot, source dump, note, and embedded image.

The opaque payload also prevents Firestore rules from validating internal fields, and
whole-database replacement leaves a large conflict boundary.

### Proposed migration path

Do not create a document for every small item immediately. A possible first split is:

```text
users/{uid}
users/{uid}/slots/{slotId}
users/{uid}/slots/{slotId}/sourceDumps/{dumpId}
```

Store structured fields where practical. Split continuously growing or image-heavy source
content first; split other domains only when size, write amplification, or conflict data
justifies it.

Before changing the cloud shape, provide:

- An export-first safety step.
- A one-time migration.
- Old-format and new-format detection.
- A tested recovery or rollback path.
- Matching `firestore.rules` blocks for every new path.
- An explicit hand-off requiring the rules to be published before the new writer ships.

### Additional sync ideas

- Decide whether more Firebase error codes have enough evidence to be classified as
  permanently non-retriable.
- Consider a very slow recovery probe for a permanent failure, balanced against repeated
  writes that cannot succeed.
- Expose the existing sync status surface consistently on pages other than
  Documentations.
- Decide whether a quota-rejected edit should roll React state back instead of remaining
  visibly unsaved until reload.

## Proposal 6: Introduce a Reproducible Build

### Open problem

The React pages load React and React DOM (18.3.1 production builds), Tailwind's Play CDN and
Firebase from CDNs at runtime, each at an exact version, and compile their inline JSX in the
browser. `scripts/jsx-cache.js` keeps the compiled copy in IndexedDB, so Babel is fetched and run
only on the first open after a page changes. This preserves a simple static workflow but still
leaves compilation in the visitor's browser on that first open, network-dependent rendering, no
lockfile, weak module boundaries, and no build step that validates inline JSX before deployment.

### Proposed direction

Use a package-managed build tool such as Vite while retaining static deployment output.
The migration should not be combined with schema, synchronization, and broad UI rewrites.

Suggested order:

1. Preserve current behavior with fixtures and browser tests.
2. Extract pure data utilities.
3. Introduce the build and lockfile.
4. Move one page at a time into modules.
5. Replace runtime Babel and the Tailwind browser CDN.
6. Verify behavior after each page migration.

### Acceptance criteria

- One documented local development command.
- One production build command.
- JSX is parsed before deployment.
- Dependencies are locked reproducibly.
- The built output remains suitable for static hosting.
- Offline/local-only behavior is documented separately from network-free rendering and
  authenticated cloud sync.

## Proposal 7: Expand the Automated Test Coverage

The committed dependency-free runner is the baseline. The unfinished work is to extend it
beyond calendar aggregation and the currently covered browser regressions.

### Pure data tests still needed

- Versioned migration transforms and registry orchestration.
- Nested-shape validation outside the now-covered goal tree, including mind maps, source
  dumps, and documentation blocks.
- Import/export normalization.
- Goal-tree operations.
- Mind-map reference resolution.
- The streak's consecutive-day count (`calcStreak` in `progress.html`). The active-day rule it
  reads is covered (`review-core.test.js`).
- SIR date calculations.
- Revision and conflict rules.

### Browser coverage still needed

- Floating notes, goals, mind maps, source dumps, and schedules survive reload.
- Duplicate source-dump import follows the selected policy.
- Same-key two-tab conflicts are visible.
- Remote conflict decisions preserve the selected version.

### Interaction matrix still needed

- Mouse and touch drag. The Progress goal tree and the KS02 and True Storage trees
  are mouse-only in the product as well as untested, and are the obvious next
  candidates for a parallel touch path. Both canvases already drag nodes, pan and
  pinch by touch, but no case covers it.
- Near-edge auto-scroll — implemented for the Documentations sidebar drag and
  the Task Priority quadrant lists, and in both places it rests on code reading
  rather than on the suite or on a hand check.
- Context menus.
- Schedule block expansion and resizing.
- Milestone reordering.
- Mind-map layout movement.
- Storage canvas movement and the storage tree's sibling drag.
- Print/PDF output.

### Fixtures still needed

```text
tests/fixtures/
  empty-db.json
  legacy-pre-slots.json
  legacy-milestones.json
  conflicting-revisions.json
  malformed-import.json
```

Fixtures must be synthetic. A real personal export must never become test data.

## Proposal 8: Split the Repository by Stable Responsibility

### Goal

After Proposal 6 establishes a build, move the large inline page implementations into
stable page, feature, data, and sync boundaries. Extract only when the boundary reduces
risk or enables testing; do not create placeholder directories merely to resemble the
target tree.

### Possible target structure

```text
Track-website/
├── AGENTS.md
├── README.md
├── NOTES.md
├── package.json
├── package-lock.json
├── vite.config.js
├── index.html
├── src/
│   ├── app/
│   ├── pages/
│   │   ├── HomePage.jsx
│   │   ├── ProgressPage.jsx
│   │   ├── KS02Page.jsx
│   │   ├── DocumentationsPage.jsx
│   │   └── TrueStoragePage.jsx
│   ├── features/
│   │   ├── goals/
│   │   ├── schedule/
│   │   ├── milestones/
│   │   ├── mind-maps/
│   │   ├── kolb/
│   │   ├── sir/
│   │   ├── source-dumps/
│   │   ├── true-storage/
│   │   ├── notes/
│   │   └── documentations/
│   ├── data/
│   │   ├── schema.js
│   │   ├── migrations.js
│   │   ├── validation.js
│   │   ├── repository.js
│   │   ├── import-export.js
│   │   └── dates.js
│   ├── sync/
│   │   ├── firebase.js
│   │   └── conflicts.js
│   └── styles/
├── tests/
│   ├── unit/
│   ├── browser/
│   └── fixtures/
├── scripts/
│   ├── check.mjs
│   └── smoke.mjs
├── docs/
│   ├── data-contract.md
│   ├── migration-guide.md
│   └── regression-matrix.md
├── firestore.rules
├── firebase.json
└── .github/
    └── workflows/
        └── verify.yml
```

This is a direction, not a requirement to create empty directories.

### Recommended extraction order

1. Local-date utilities.
2. Schema, validation, and normalization.
3. Import/export and migrations.
4. Repository and conflict logic.
5. Firebase synchronization.
6. Pure mind-map and scheduling functions (the goal tree's are already in `goal-core.js`).
7. Small leaf components.
8. Large page components one page at a time.

## Proposal 9: Automate Verification and Add CI

### Proposed command surface

After a package-managed build exists, provide stable commands such as:

```bash
npm run check
npm run test
npm run test:data
npm run test:browser
npm run build
```

Keep expensive interaction tests separate from the common fast path without allowing
targeted commands to bypass mandatory data-safety checks.

### Boundary-aware checks

- `src/data/**` → migration and round-trip fixtures.
- `src/sync/**` → concurrency, failure, and offline tests.
- `src/features/schedule/**` → mouse and touch interaction tests.
- `src/features/notes/**` → slot-switch and persistence tests.
- Dependency or entry-point changes → full render smoke and production build.

### CI behavior

- Install exactly from the lockfile.
- Run unit and data-contract tests.
- Build the production application.
- Serve the built output locally.
- Run all-page browser smoke tests.
- Upload useful failure artifacts.
- Never deploy merely because verification passed.

## Proposal 10: Create a Reusable `guard-track-changes` Skill

Create this only if a reusable personal workflow adds value beyond the repository's
`AGENTS.md`. Do not duplicate the evolving data contract or test matrix in two places.

The skill's useful role would be to route Track changes to repository-owned instructions
and checks:

- Classify affected persistence and interaction boundaries.
- Load the canonical data contract when relevant.
- Route schema, sync, import, schedule, date, or UI work to the matching regression matrix.
- Require evidence that a covered bug failed before the fix.
- Report exact verification and remaining risks.

Possible structure:

```text
guard-track-changes/
├── SKILL.md
└── agents/
    └── openai.yaml
```

Keep project tests and changing reference documents in this repository so humans, CI, and
other agents use the same source of truth.

## Proposal 11: Make Firebase Deployment Reproducible

### Open work

Add or document:

```text
firebase.json
.firebaserc.example or explicit project-selection instructions
```

Do not commit credentials or service-account keys.

If the Firebase emulator becomes part of the toolchain, add rule tests for:

- A user reading and writing only their own manifest.
- The `blob` and `backup` subcollections.
- Unauthenticated access rejection.
- Legacy-to-current migration.
- Stale legacy clients being unable to replace a current manifest.

Document local/offline mode, authentication configuration, non-production project
selection, deployment, rule publication, and deployment verification. Deployment must
remain explicit and separately authorized.

## Proposal 12: Extend Universal Calendar Interactions

Remaining candidate directions:

- Click-to-create **documentation pages** from calendar days. The tasks half is built — see
  README "Creating work from a day" — but a page is harder: `docPages` has no date at all,
  and the only page↔day link that exists runs the other way (`docPageId` stamped on a note or
  deadline). So this needs a decision on what the link *is* before any UI: create the page and
  a day note carrying its `docPageId` in one action (no schema change, and the day surfaces the
  page through the note's existing origin chip); or give a page its own date, which makes it a
  fourteenth calendar category on three surfaces plus a filter key; or a title convention,
  which stores nothing and breaks on rename. Only `documentations.html` writes `docPages`, so
  reaching this from the Schedule means a query param that creates the page on the page that
  owns the key — mirroring `?page=` and `progress.html?date=&dl=` — rather than a second writer.
- Deep-link KS02 calendar items into their owning record.
- Add filter toggles to the Progress schedule. The Home half is built — its legend rows are
  the toggles, see README "Universal calendar" — but Progress cannot copy it directly, and the
  two reasons are worth settling before any UI. `progress.html` does not load
  `calendar-core.js`, so it has no `shownFn` to route through and would either duplicate the
  filtering (the shape that has already cost this project a caution predicate) or finally take
  the script tag. And it needs its own browser key rather than reading Home's, or switching a
  category off on one surface would silently change the other. Home also filters only the five
  categories its legend draws; a Schedule filter would want the schedule kinds instead, which
  is a different subset of the same `FILTERS` list rather than the same control moved.
- Add a week view using the shared aggregation buckets.
- Add an optional all-slots view with slot badges.

Any new write path must use a fresh read-modify-write of the single owned key and local
calendar dates. Home should remain read-only unless write ownership is explicitly designed.

### Left undone by the schedule-block work

Day-note and deadline schedule blocks are implemented — see README "Schedule blocks for day
notes and deadlines". One piece is still deliberately **not** built:

- **Folding `progress.html`'s copy of the block and caution helpers back into
  `calendar-core.js`.** The twinned set grew again with the chosen-caution-day work and now
  runs to roughly twenty helpers — `blockOn`, `noteBlockStart`, `noteBlockDuration`,
  `dlBlockDuration`, `noteBlockSpan`, `dlBlockSpan`, `blockDay`, `partDay`, `itemParts`,
  `partSpan`, `blockDays`, `partIsSub`, `partScheduled`, `drawnParts`, `itemSubtasks`, `partDone`,
  `dlBlockDayValid`, `dlStrandedBlockDays`, `dlCautionDays`, `dlCautionSet`,
  `dlCautionCount`, `dlWithCautionDays`, `dlToggleCautionDay`, `daysBetween`, plus `noteTimed`,
  `dlStart`, `dlDone`, `dlValid`, `dlDraftValid` and `deadlinesCautionOn` — all duplicated for
  one reason: `progress.html` does not load `calendar-core.js`. Making it load that file would
  delete the whole duplication class, and the case is stronger every time the set grows: the
  copies no longer differ on purpose anywhere, so there is nothing a consolidation would have
  to preserve. It is still a cross-page change (script tag plus a cache-bust bump on every
  page), and the two copies must be confirmed identical in behaviour before one is deleted:
  the per-surface browser cases are what would catch a silent difference.

  Note that `dlWithCautionDays` is now a twinned **writer**, not just a reader, which raises
  the cost of a silent divergence: the migration in `progress.html` runs through its copy, and
  so does every ★ Forced pick that makes its day a caution day.
- **A note's block is unrestricted; a deadline's is not.** A note block may be dragged to any
  day at all, which is deliberate — a note has no days to belong to. If notes ever grow them,
  the deadline rule (`dlBlockDayValid` membership plus a refusal at every writer) is the shape
  to copy, not a clamp.
- **The legacy `startDate` branch in `dlCautionDays` has no retirement date.** The one-time
  migration in `progress.html` converts stored records, but the branch cannot be removed while
  a pre-choice export can still be imported — which is forever, since exports are files the
  user keeps. Removing it would silently drop the run-up on every such import. If it is ever
  retired, the migration has to move into the importer first.
- **The caution calendar is now inline on TWO pages, and the case for extracting it has grown
  rather than closed.** `progress.html` styles its picker with Tailwind utilities;
  `documentations.html` styles its own with inline `var(--color-*)` theme tokens, because that
  page's chrome is token-styled and Tailwind's hard-coded greys are unreadable on it under Grit.
  So the two copies
  are not even the same technique, and a visual change now has to be made twice, differently.

  The extraction was deliberately NOT done when the second surface arrived: it would have meant
  rewriting the Progress popup's markup — a daily-use surface — plus a `styles.css` `?v=` bump on
  all five pages, in a change whose point was elsewhere. That trade is worth revisiting on its
  own. Note what is NOT a reason to hurry: the picker sits inside `.cal-doc-form` on
  Documentations, which print already hides, so neither copy is missing a print rule. The rules
  behind the picker were never duplicated — `dlToggleCautionDay`, `dlWithCautionDays` and
  `dlStrandedBlockDays` have one definition each and both pickers call them. This is a styling
  duplication only, which is why it is a cleanup and not a correctness risk.

## Proposal 13: Memoize Documentation Day Aggregation if Needed

`buildDaySchedule` is recomputed on every Documentations render. It is currently a linear
pass over one slot and has not been measurable at realistic sizes.

Do not memoize it pre-emptively. Revisit only if profiling a large synthetic slot or a real
user report shows editor input latency attributable to this calculation.

## Proposal 14: Remaining Work Around the Canvas Cycle Guards

The parent-cycle crash is fixed and the layout now has one definition in `graph-layout.js`
(see README, "Parent cycles"). Three adjacent items were found while doing it and are
deliberately **not** done.

### Check unchanged saves on Schedule and Documentations

Schedule's per-field save effects and Documentations' `docPages` writer can call
`saveDB` with values already in storage. Verify mount and cross-tab refresh on each
page before changing its writer, including Schedule's derived goal updates.

### The KS02 `+ storage` picker lists from a stale snapshot

The picker's list of storages comes from KS02's React copy of `trueStorages`, so a storage
created in another tab does not appear until a `storage` event lands. This is staleness in
the *menu* only — the write itself is always a fresh read-modify-write through
`_mutateSlotKey`, so nothing can be lost or overwritten by acting on the stale list.

Fix by reading the list fresh when the picker opens, if it ever proves annoying in practice.

### Cycle tolerance is not cycle prevention

The picker still lets a user make a record its own ancestor; the code now survives it rather
than refusing it. That was deliberate — tolerance is required regardless, because a cycle can
already exist in stored data or arrive through sync, and prevention alone would not help
those. But little tells a user they have built one: SRCH → DIRECTORY's tree marks a mind map
met again on its own branch with `↻`, and the canvases and SRCH → LIST draw a cycle without
saying so.

Open question, needing a product decision rather than a code one: should a cyclic parent
relationship be refused at the picker, merely flagged in the canvas and SRCH views, or left
entirely alone as a legitimate way to model mutual dependence? Do not implement a refusal
without answering that — a mind map where two ideas genuinely feed each other may be exactly
what the user meant.

One gesture has been answered, and only that one. On 2026-11-03 the user approved that a drag
in SRCH → DIRECTORY refuses a move into the dragged mind map itself or into its own branch, and
says why (README, "SRCH → DIRECTORY"). The Connections pickers on both canvas pages are
unchanged and still allow a cycle, so the question above stays open for them. If it is ever
answered with a refusal for mind maps, the test exists once already — `TrackMMTree.moveRefusal`
— and a picker would ask it rather than spell its own; storages are a separate graph and would
need their own.

## Proposal 15: Extract the Duplicated `ConfirmDialog`

Every destructive control now confirms (see README, "Destructive controls"), and the
mechanism chosen was the native `window.confirm()` — it already had 21 call sites, it works
in non-React `notes-widget.js`, and it needed no new shared file.

That left a duplication in place rather than creating one. `ConfirmDialog` is a styled React
modal defined **verbatim twice**, in `sir-ks02.html` and `true-storage.html`. A third copy
was deliberately not made: expanding a verbatim duplicate to a third page is precisely the
shape the `graph-layout.js` one-definition rule forbids, and it would have had to be written
twice more to cover the pages that do not have it.

The residue is a split surface. Some deletions raise a styled in-page modal, others a browser
dialog, and which one a user sees depends on nothing they can perceive. True Storage's
SOURCE DUMP tab widened it on that page: its four source-dump deletes use the styled modal
(through the existing copy — no third one was made), because the page it copies does, while
its tag removals stay on the browser dialog.

Proposed direction:

- Extract `ConfirmDialog` into a shared versioned script (`confirm-dialog.js?v=1`), loaded by
  every page that needs it, with the two existing copies reduced to a delegate each.
- Give it a promise-returning imperative entry point so a plain function can `await` it. The
  native `confirm()` sites are synchronous and sit inside plain handlers, so a component-only
  API would force each of them to be restructured into state.
- Migrate the native `confirm()` sites to it, page by page, keeping the message text.
- Keep `notes-widget.js` on native `confirm()` unless the shared script is made usable
  outside React, which is a separate decision.

Do not start this to "tidy" the duplication alone. The prompts work today; this is a
consistency and styling improvement, and it touches every destructive path in the
application, so it needs the full Cancel-path browser coverage re-run against the new
mechanism. `tests/lib/cdp.js`'s `page.rejectDialogs` only answers **native** dialogs — a
DOM-modal implementation makes every existing destructive-control case unable to see the
prompt at all, so those cases must be rewritten in the same change rather than after it.

## Proposal 16: Finish the Phone Interface

The phone layout ships and is documented in README ("The phone interface"). Three things
were deliberately left out of it, and one of them is visible.

**The five banners sit on top of the tab bar.** `storage-guard.js` (bottoms 160 and 210)
and `firebase-sync.js` (bottoms 14, 60, 110) position themselves with inline
`el.style.cssText`, so the trick that lifted the notes widget — a stylesheet rule at higher
specificity reading `--phone-tabbar-h` — cannot reach them: an inline declaration wins
without `!important`, and the project does not use `!important` outside the print block.
`#fb-sync-banner` at `bottom: 14px` therefore lands squarely on the bar's right-hand tabs,
with a winning z-index (9998 against 46). Fixing it means editing both scripts to read the
custom property (or to add the offset themselves) and bumping both `?v` values. It is
cosmetic and only appears while a banner is showing, which is why it was not folded into
the layout change.

**`viewport-fit=cover` is not set, so every `env(safe-area-inset-*)` resolves to 0.** That
is harmless today: all five uses, the new tab bar included, are written as `max(…, env())`
or `calc(X + env())`, so they are correct with 0 and correct without change if the meta is
ever added. Adding it is not a one-line change — it makes the layout viewport span the
physical display, which requires auditing every edge-anchored fixed surface in the same
commit: the five banners, `#nw-btn` / `#nw-panel`, `#fb-overlay`, `.theme-toggle`,
`.cal-detail` and the quest panels. Three of those are inline styles in JavaScript. It is
also precisely the change whose only observable effect is on notched hardware, which this
environment can never verify — so it wants a real device in hand, not a test.

**Per-page phone polish beyond the shell.** Not yet looked at on a phone in any depth: the
KS03 and True Storage pan/zoom canvases (they handle
touch already, but nothing has measured whether a node is reachable at 390px), the MG levels
accordion, the Kolb editor, and the `w-[528px]`-class popups in `progress.html` that still
carry no `max-w-[…vw]` cap the way the Documentations modals do — the timeline note modal
among them. The Schedule's four add panels are capped and measured at 390px.

**The arm model is only on the Documentations rows.** If it turns out to be the right idiom
for hover-revealed controls generally, the other candidates are the Progress day-header
button row and the Quest tab's row controls. Do not spread it on aesthetics alone: each
surface costs a tap, and a control that already has a permanent target does not need it.

One smaller thing, found while measuring and left alone deliberately: the `.ks02-page`
header measures ~57px at ≤720px, not the 52px `h-screen-nav` subtracts
(`padding-block: 0.375rem` around a `min-height: 2.75rem` button). It predates this work.

## Proposal 17: Make the Knowledge Record Follow the Declarative/Procedural Model

Decided with the user on 2026-10-08. The reasoning is in [docs/CONCEPTS.md](docs/CONCEPTS.md).
Items 1–3 are built: a Procedural MM has no SIR (README, "Spaced Interval Review"), a new Kolb
sends it back to S1 (README, "Kolb learning records"), and it is judged by its MG level alone
(README, "Goals, tasks, and milestones"). What is left is naming and level criteria. The user
put both off on 2026-10-13 ("later"), then sent the level descriptions on 2026-10-19, so level
criteria are under way. Naming still waits until they bring it up.

### 4. Names still to choose

- The **KS02** tab (the encoding wheel: MMs grouped by phase).
- The two screens both called **KS03**: the panel inside an MM (phase, SIR, connections,
  links, comments) and the top tab "MIND MAP STORAGE" (Multiverse and Source Dump). KS meant
  "Knowledge System". Candidates so far: CORE for the panel, ATLAS for the tab.
- A name for each phase S1–S4.

### 5. Levels with checkable criteria

The aim is to describe each level by things that can be checked ("did it without the guide",
"three clean runs in a row") rather than judged by feel, because rating yourself is least
reliable at the lowest and highest levels of the four stages of competence.

The user's descriptions arrived on 2026-10-19 and are in docs/CONCEPTS.md ("Levels 1–10").
**Their own wording stays the definition.** The user said they could not frame it better than
the descriptions, but that the reading below "wasn't wrong". So treat it as an agreed reading
of those descriptions, never a replacement for them. It rests on one idea: **each level's MG
trains the check of the level above it**, and your level is the highest one whose check you
pass.

| Level | You are here if… |
|---|---|
| 1 | Nothing yet — you cannot say before an action what it will lead to |
| 2 | Before an attempt, you can say what an action will lead to |
| 3 | In a Kolb you can name a moment it fell off and the cue just before it — in some sessions, not all |
| 4 | You have a written cue list, each cue with its scripted response, and you write a prediction before a run and can say afterwards whether it held |
| 5 | You keep a mistake list from running the procedure, and each Kolb names the listed mistake it targets |
| 6 | At least one clean run |
| 7 | Your last 3 deliberately locked-in runs were clean |
| 8 | 3 clean runs in a row without reading the mistake list first |
| 9 | 3 clean runs in a row with only a one-line, vague MG |
| 10 | 3 clean runs in a row with no MG and no guide |

Drop rule, from level 10's own MG: a new mistake that repeats sends you back to 5.

Left open, and not to be pressed on: what a **clean run** is (proposed: none of the listed
mistakes), the number (3 is a placeholder), and whether level 5's question "when do I take
more theory?" gets a rule. If the checks are confirmed, the natural app change is to show each level's check
beside the level picker in the Kolb's step 1. That is a separate decision.

### 6. One arrow, two meanings

Parent → child means either "part of" or "learn before" (docs/CONCEPTS.md). Features that pass
things along the arrow assume the first: an activated Source Dump shares sources with
ancestors **and** descendants. Nothing to change yet. Revisit if a feature needs to tell the
two apart — for example with an optional kind on the link.

## Proposal 18: SRCH → DIRECTORY Follow-ups

Built on 2026-11-03 (README, "SRCH → DIRECTORY"). The items below were left out of the plan the
user approved, or found while building it. None is authorized.

### Left out of the plan

- **A long-press menu.** Notability opens one on a held block; here a hold only lifts.
- **Nesting by dropping one block onto another.** A drop between blocks reorders, and nesting
  goes through the tree.
- **A selection across pages.** Ticks belong to one page, and opening another clears them.
- **Remembered folds and a remembered sub-tab.** Folds reset whenever DIRECTORY is left, and a
  reload opens SRCH on LIST. Either would be a per-device view key like `track_home_cal_hidden`,
  never slot data.

### SRCH → LIST cannot see a loop with nothing above it

`SrchView.buildTree` starts only from mind maps with no stored parent. A loop that nothing
leads to — A under B, B under A, neither under anything else — is therefore drawn nowhere in
LIST. DIRECTORY draws it from its earliest stored member through `TrackMMTree.roots`, and LIST
could delegate to the same reader. That changes what LIST draws, so it waits for the user.

### Found while building it

- **A nest does not switch on a Source Dump.** `+MM` sets `sourceDumpActivated` on a parent
  that was a leaf with S&C content, so its new child inherits that content in its S&C tab. A
  nest in DIRECTORY does not, and neither does Connections' `edit`. A mind map nested under such
  a leaf therefore inherits nothing from it, and the parent's own `+` for linking a dump is
  hidden, until `Activate Source Dump` is pressed on the parent's S&C tab. Nothing is lost: the
  parent still draws its own links.
  The fix would be to give the two writers the rule `addMM` has; whether a move should switch
  anything on is the user's call.
- **A reorder recolours mind maps that have no colour of their own.** `mmColor` falls back to
  `PALETTE[i % PALETTE.length]`, where `i` is the mind map's place in the stored list. Without a
  `customColor`, its colour therefore depends on its position, and moving it — in LIST as much as
  in DIRECTORY — can change its colour and the colour of every uncoloured mind map between its
  old and new place. Pinning a colour when a mind map is created would end it for new mind maps;
  the existing ones would need their current colour written once, which is a migration.

## Proposal 19: Kolbs Tab Follow-ups

Built on 2026-11-05 (README, "Floating notes" → Kolbs). None of these is authorized.

- **Deleting or duplicating a Kolb from the widget.** The tab edits and finishes; `✕` and `dupe`
  stay on the Knowledge Record's KOLB tab. Either would go through a `kolb-core.js` writer
  (the delete would also have to recompute the mind map's MG and level, which the KOLB tab's does
  not do either; see the last item) and ask first.
- **The Kolb timer.** The Knowledge Record's form can save itself when its timer runs out; a
  draft has no timer, so it waits for `Done`.
- **The pre-written MG is offered, not filled.** The Knowledge Record's form writes the level's
  pre-written MG into MG add on reaching step 4 when MG add is empty; the widget shows a
  button instead, because a draft is written over days and a field filled unasked would look
  like the user's own words. Making them agree is the user's call.
- **Two editors on one Kolb.** A Kolb open in the widget and in the KOLB tab's edit view at once
  ends with the last save, like two tabs typing into one Sorted note. The KOLB tab's edit view
  keeps its own form until SAVE CHANGES, so a widget edit made meanwhile is overwritten by it.
  A per-record revision check (Proposal 4) would catch it.
- **A draft's mind map can stop being Procedural.** `Done` then refuses and says so; nothing
  tells the user earlier, and the list does not mark such a draft.
- **Two gaps beside the level rule of 2026-12-26**, found with made-up records and by reading the
  code. (1) With two Kolbs on one day for one mind map, any edit of the earlier one makes ITS MG
  the focus again, and a correction of the later one's MG does not reach the focus:
  `withKolbEdit` sorts MG changes by day alone, where `byNewest` also uses the stored order.
  (2) `deleteKolb` in `sir-ks02.html` removes the Kolb and its MG changes but leaves its level and
  its MG on the mind map. Each changes what is stored, so each needs the user's yes.
- **Turned down by the user on 2026-11-30 (“5 absolutely no”):** a `✎ Kolb` button on the
  Schedule's MG practice blocks, and a `no Kolb` mark on a practice day without one. Don't offer
  a Kolb button, reminder or mark on practice blocks again.

## Proposal 20: Note to self Follow-ups

Built on 2026-11-08 (README, "Note to self"). None of these is authorized.

- **Retire Progress's calendar twins.** `progress.html` now loads `calendar-core.js` (for the
  pop-up), so the reason it keeps its own `noteTimed`, `dlDone`, `dlCautionDays`, the block
  geometry and `refOccupies` — "it does not load that file" — no longer holds. Delegating them
  is a refactor across the Schedule's caution, block and timetable code, and each twin has
  browser cases whose disjoint failure sets would need re-deciding.
- **A count on the closed line.** The line says nothing until opened. A small count of what is
  overdue or due today on the tab would need the same-tab freshness the open panel does not:
  an edit on the page underneath fires no `storage` event in its own tab.
- **Same-tab freshness while open.** An open panel redraws on another tab's write, not on one
  made in the page under it — clicking the page closes the panel first, so today this is only
  reachable by keyboard. `TrackStorage.saveDB` raising a same-tab event would cover it.
- **A ticked overdue deadline is the only way out of the list.** A deadline the user let pass
  stays under *overdue* until it is ticked in the Schedule. If old unticked deadlines pile up,
  a cut-off (only the last N days) is the user's call.
- **Midnight with the panel open.** "Today" is read at each draw, so an open panel shows the new
  day only on its next redraw.
- **IN PRO rows open S&C.** A row is `sir-ks02.html?mm=<id>`, which opens a mind map on its S&C
  tab (the same limit as Proposal 21's first item); the IN PRO switch itself sits on the mind
  map's other tabs. Opening there needs the tab parameter that proposal describes.
- **One home for a mind map's kind label.** `TrackNoteToSelf.mmKindLabel` is a twin of
  `sir-ks02.html`'s inline `mmTypeLabel`, held in step by an offline case. Moving the label into
  a core module both call would remove the twin; it touches the Knowledge Record's own code.
- **The IN PRO flag has no core reader the Knowledge Record uses.** `sir-ks02.html` still reads
  and writes `mm.unclear` inline at six sites; `inProMms` is the reader for everything else.
- **Late milestones are not in the pop-up.** The Milestones section lists the milestones whose
  dates cover today and nothing else — the user's answer on 2026-11-16 ("no also late
  milestones"), read as *no late ones*. If the opposite was meant, it is one line:
  `activeMilestones` adding `TrackMilestone.lateList`, with a late block worded by `label`.
  The user's call, not a default to flip.
- **A milestone block opens the goal's page, not the milestone.** The link is
  `documentations.html?goal=<owner>`; the Projects page then shows the whole goal. Landing on
  the one milestone (scrolled to, ringed) would need a second parameter that page reads at
  mount, as `?goal=` is read today.
- **A goal with no Projects page.** `?goal=` selects the goal in the Projects tab whether or not
  a page has been written for it; the block does not say which. Nothing is created by the click.
- **`progress.html` spells "its dates cover this day" four times.** `coversDay`,
  `activeMilestoneForMM`, the Milestones tab's `isActive` and `activeMilestoneSchedules` each
  compare `startDate` / `endDate` inline; `TrackMilestone.coveringOn` is now the module's one
  definition. Delegating them touches the Schedule's highlight and has its own browser cases.

## Proposal 21: STRAT Spread-From Follow-ups

Built on 2026-11-10 (README, "Mind maps and knowledge structure"). None of these is authorized.

- **The Schedule's STRAT links open S&C.** A name in the ◎ STRAT panel is `sir-ks02.html?mm=<id>`,
  and `?mm=` opens a mind map on its S&C tab — where a strategy's detail may or may not live.
  Opening on KS03 / INFO instead needs a tab parameter on that link, which True Storage's and the
  Source Dump's links share.
- **Moving a link is two steps.** To spread from a different mind map, the user unlinks (which
  asks) and links again. `withStratOrigin` already re-targets a link; a picker on a linked card
  would only need to offer it.
- **Two STRATs claiming one origin.** The writer refuses a second, but two tabs linking different
  writers to one origin at the same moment, or a hand-edited file, can store both. Both are
  shown, never one hidden; nothing tells the user which came first.

## Proposal 22: FILES Follow-ups

Built on 2026-11-13 (README, "The FILES tab"; rules in `docs/contracts/files.md`). None of
these is authorized.

- **Drive has never run for real.** The client id is in `CONFIG.clientId` (2026-11-13), and
  the console side — the Drive API, the two authorized origins, the `drive.file` scope and a
  test user — was set up by hand in `track-sync-2ee32`, where no agent can see it. No real
  sign-in, upload, download or trash has been run from here; the suite stubs Drive throughout.
  The first real use on the iPad and the laptop is the check.
- **Connecting by itself has never met the real Google window.** What the suite cannot show:
  whether Chrome on the laptop and Safari on the iPad let the load-time window open (Safari
  usually blocks a window no tap asked for, so the iPad is expected to connect on the first
  tap); whether Google's blocked-window error arrives at all (its documentation does not say);
  and how the window looks when it flashes open and shut. If the load-time attempt turns out
  to be only a nuisance on a device, dropping it leaves the first-tap path untouched.
- **The pass still lasts an hour.** Kept for the tab, it survives a reload, not the hour.
  Longer needs Google's code flow with a refresh token, which needs a server holding the
  client secret — a new external system, and the secret must never enter this repository.
- **No `login_hint`.** With two Google accounts signed in, Google shows its chooser each hour.
  Passing the Firebase account's address would skip it, but would connect that account's
  Drive even when the files live in another; storing which account Drive last used is the
  safer hint, and is a new browser key.
- **A pass made in one tab is not shared.** A second Storages tab asks again. Sharing would
  mean `localStorage`, which the contract rules out.
- **Two tabs of FILES on one device both pump the same queue.** Each tab's `file-store.js` reads
  the shared IndexedDB queue, so both can upload the same file at once. The second copy is sent
  to Drive's trash (`onFilesUploaded` never overwrites a Drive id), so nothing is lost, but the
  bytes go up twice. `navigator.locks` around `pump()` would make it one uploader.
- **Other drawing tools.** Shape recognition and a setting to allow only stylus drawing
  would need decisions about the expected gestures.
- **The PDF pages panel has not been used on a real iPad or a real long PDF** (built
  2026-11-15 after two Notability recordings). Tested only in headless Chrome with a
  six-page synthetic PDF: Safari's own selection handles and callout beside the Copy /
  Highlight bar, press-and-hold selection, the number pad under a thumb, thumbnails and
  Find on a 300-page file, and **Thai text in Find and in selection** (pdf.js's text layer
  and `searchNorm`'s NFKD on combining marks) are all unverified.
- **Ink on a note does not follow its text.** A stroke is a place on a 720px sheet; editing
  the lines above it leaves it where it was drawn, and a font that differs between devices
  can break lines differently under it. Anchoring ink to a block of Markdown would need a
  stable id per block, which notes do not have.
- **Notability's `Select` in the pages panel** (tick thumbnails, then act on them) is not
  built, and neither is ink on a plain-text file.
- **Pins on and full screen (2026-11-18) have not met a real iPad.** Tested in headless
  Chrome only: whether iPadOS Safari grants the browser's own full screen to the page (the
  overlay works either way, but Safari's address bar then stays), the strip's grip under a
  real finger and Pencil (CDP sends a pen as a mouse event), and the glow in the light and
  dark appearances on the iPad's screen.
- **Which pins are on is forgotten when the file closes** (a stated choice, contract rule 21).
  Keeping it per file would be a new key: on the record it would sync and count against the
  256 KB budget; in `localStorage` it would stay on one device.

- **A list of every highlight as text.** The panel's Notes list shows the pages with marks as
  thumbnails; a text highlight stores its boxes, not its words, so there is no list of what
  was highlighted to read or copy.
- **Marks on a re-uploaded file.** Strokes are fractions of each page; if a file's bytes were
  ever replaced by a different version, its marks would stay where they were. No writer
  replaces bytes today.
- **Thumbnails on tiles.** Tiles show a type icon. An image or a PDF's first page drawn small
  would need a per-device thumbnail cache, never in `track_db`.
- **A long-press menu** (rename, move to…, delete) on a tile, as the iPad Files app has. The hold
  is the drag today, so a menu would need its own gesture or a `⋯` button.
- **Picking existing Drive files into Track.** `drive.file` cannot see them; the Google Picker
  can grant access per file without widening the scope.
- **A Firebase Storage adapter.** All cloud code is `file-store.js`'s Drive client; Storage
  would need the Blaze plan and a `storage.rules` file reviewed and published by hand.
- **Tree rows do not reorder.** A row drags only onto a folder or Top level; reordering is done
  among tiles, which draw the same sibling order.
- **A `.md` over 256 KB is read-only.** It is kept as a file; editing it would mean re-uploading
  its bytes on every save.
- **Text ↔ file, what was left out** (the link itself was built 2026-11-14; README, "A text
  block's file"). A link started from the file (2026-11-16) can be made there but not
  undone there: a **Used in** row has no `×`, so unlinking is done at the text block, and the
  picker cannot create a text block — a mind map with none offers nothing to pick. Its list is
  flat, one row per block with a search; on a workspace with hundreds of blocks a tree of
  titles and mind maps may read better. The link names the file, not a page ("just the file"); a page or a `📌` pin
  would be one more key on the block. The storage editor's expanded tag rows show text blocks
  read-only and draw no file chip. FILES's delete prompt does not say how many text blocks name
  the file (they keep the link and read *file removed*). And the source-dump-only importer
  carries `fileId` into another workspace, where it names nothing.
- **MULTIVERSE and SRCH on True Storage are hidden, not gone** (2026-11-14: "for now … serve no
  purpose"). Still to decide: bring them back, remove them for good, or retire storages
  altogether — the `STORAGE` chips and `+ storage` on every Source & Cite card still work, and
  `+Storage` in the header still creates one. Removing the views would delete code only, never
  `trueStorages` or `trueStoragePos`.

### Canvas in FILES · remaining checks

Agreed: Build Canvas and shared notebook tools in FILES with an editable PDF as the main export, optional .trackcanvas, PNG and JPEG exports, and no AI features — because you want to open your work in ordinary apps, keep editing it in Track and control what you share.

- Verify the normal pen, scrolling, palm rejection, camera, pinch zoom and sharing
  on a physical iPad with Safari. Check whether a PDF sent through a third-party app
  still contains its Track attachment after that app saves it.
- For a long, photo-heavy notebook, measure device storage and repeated Drive uploads.
  A retention policy for older Drive copies would need to protect other slots, offline
  devices and restored workspaces that still refer to earlier versions.
- Investigate preserving selectable source text and working links in exported PDFs.

## Proposal 23: Schedule Page Follow-ups

Built on 2026-11-15 (README, "The Schedule page and its tabs"; rules in
`docs/contracts/appearance.md` and `docs/contracts/milestones-mindmaps.md`). None of these is
authorized.

- **The goal tree is hidden, not gone, because four edits exist only there.** Goals are edited in
  Documentations → Projects, which cannot yet do these. Teach Projects each one, then delete the
  tree — code only, `goals` untouched:
  1. choosing which mind maps a goal needs: linking and unlinking `toLearn` (Projects lists them
     read-only);
  2. a mind map's target and its milestone waypoints (`mmTargets`);
  3. linking an existing task, or an ultimate goal as a sub-goal (`^ link`), and unlinking one
     (a sub-goal is duplicated and its duplicate removed in Projects since 2026-12-15,
     Proposal 26);
  4. the order of a goal's milestone types.

  Until then the tree opens at `progress.html#progress` and from a goal page's `↗ Goal tree` and
  `edit ↗`. Whether anything else lives only there was checked for those four and not proven
  exhaustive: before deleting the tree, walk every control `GoalTabsPanel` draws against Projects.
- **A goal's title cuts off the bottom of letters like “y”** in Documentations → Projects. Claude saw it on this laptop
  at desktop, iPad and phone size (2026-12-26). The live version has it too. Not checked on a real iPad, which uses
  another font.
- **The hour in view after ★ CALENDAR was measured in headless Chrome only.** Chrome keeps a hidden
  node's `scrollTop`, so nothing in the page restores it. If another engine — Firefox, an iPad's
  Safari — shows the top of the day after a look at the calendar, the fix is the phone pane's
  pattern (`phoneScrollRef`: save on the way out, restore in a layout effect). That pane's own
  comment says Chrome DROPS `scrollTop` when a node loses its layout box, which the 2026-11-15
  measurement contradicts; re-measure before trusting either, and that restore may be dead code.
- **Two effects scroll the timeline to 08:00**: the old mount-only one and the layout effect that
  runs the first time the timeline is shown. On a page opened on the Schedule both run and agree;
  the mount-only one could go.
- **The address does not follow the tab.** The hash is read once, at mount, and never written, so
  a reload returns to the view the page was opened on and Back does not step through tabs.
  `history.replaceState` per view would fix the reload; whether Back should walk tabs is a choice.
- **PROGRESSION draws one level.** A sub-goal's own sub-goals are not shown (the user: "show ONLY
  SUBGOALS under them"). A deeper level, or a fold, only if asked.
- **MIND MAPS is today's list only**: no date picker (the MG tab has one), no filter, and a
  Procedural mind map's MG is on the next sub-tab rather than beside its row.
- **"Progress" survives in names and older prose.** `progress.html`, `.progress-page`,
  `data-tabbar="progress"`, the hidden view key `progress`, and sections of README and the
  contracts written before 2026-11-15. Rewording prose is safe; renaming a file, key or view is a
  migration of every link to it.

## Proposal 24: Universal Search Follow-ups

Built on 2026-11-26 (README, "Universal Search"; rules in `docs/contracts/search.md`). Three
readings were mine and stated in the plan, uncorrected: it searches the open workspace only,
not inside PDFs, and remembers nothing. The five-page shape, sub-tab headings and the
opened-out tree are the draft the user approved the same evening. None of these is authorized.

- **Other workspaces.** Switching to a hit in another workspace means writing `activeSlotId`,
  which makes search a writer; it would need its own rule and a `saveDB` check.
- **Inside PDFs and images.** FILES' Find already reads a PDF's text layer, but only for an open
  file whose bytes are on this device; searching every PDF means extracting and caching text,
  where IndexedDB `track_files_v1` would be the place and the cost is real.
- **Kolb drafts** (`kolbDrafts`) are not listed; they live in the notes widget's Kolbs tab.
- **Remembering the last folder or search** would be a browser key of its own — the first thing
  search would write. Only if asked.
- **Back after a same-page link.** A link to the page you are on is followed in place
  (`page-nav.js`, 2026-12-04) and REPLACES the address, so Back leaves to the page you came
  from rather than returning to where you were on this one. Pushing instead would need every
  page to answer `popstate` too, and their own tab clicks to join the history, or Back would
  skip between some views and not others. Only if asked.
- **Some Go → buttons open the right page but not the exact item**: a supporting action opens
  `progress.html#actions`, a FILES folder opens the tab rather than the folder, and a Sorted note
  or Journal day has no page at all. A goal-tree link is listed only where its original lives.
  Each would need the target page to read a new `?…` parameter.
- **The button is a second floating circle** beside the notes button. If the bottom-right
  corner feels crowded on a phone, folding both into one button is a choice for the user.
- **First open cost** was measured offline only — building the index for a synthetic workspace
  of 9,000+ entries took ~110 ms in Node — not on an iPad.
- **Sub-tabs with no address of their own.** SOURCE DUMP, DIRECTORY, UNLINKED, +LIN LOG and
  LEVELS on the Knowledge Record, and Documentations → Projects when there is no goal, cannot
  be opened directly; their Go → opens the tab and says which button to press (the user chose
  this over adding addresses, 2026-11-26). Giving `sir-ks02.html` a `#view/sub` address would
  remove the extra press; it is a page change.
- **Tabs listed by name only.** ● LEARN, QUEST, CAL, WHEEL, LEVELS and MULTIVERSE show what is
  computed for the day, so search lists them with a Go → and nothing inside (approved draft,
  decision 4). Listing the +LIN LOG entries under KS02 was the alternative offered.
- **The drift guard's gap.** A sub-tab bar added to a Knowledge Record tab that has none (CAL,
  say) is not caught by `tests/search-core.test.js`, because that page holds other two-label
  tables that are not tab bars. Giving the page one named table of its sub-tab bars would close it.
- **A dump's Go → from Storages → SOURCE DUMP** opens it in the Knowledge Record, where it
  lives, not on the Storages page's twin tab.
- **The opened-out tree stops at 400 rows** with "… and more"; a branch beyond that is reached
  by going into it.

## Proposal 25: Speed and Safety Follow-ups

Built on 2026-11-30 (README, "Current Technology Stack", "Home and workspace management", "Marginal
Gains", "Note to self"). None of these is authorized.

- **"Last exported N days ago" on Home.** Offered with the safety copies and not built. It needs
  the day of the last export stored somewhere, which would be a new key.
- **Asking the browser to keep the copies.** `navigator.storage.persist()` would make the
  browser less willing to clear `track_safety_copies` (and the compiled-page cache) when space
  runs low. Safari clears site storage more readily. Some browsers prompt for it, and whether to
  ask is the user's call.
- **The copies are one device's.** Nothing rolls back the cloud copy. A rolling cloud-side backup
  belongs with Proposal 5, and it would need its own Firestore rules block.
- **A reflection box on This week.** Left out on purpose: prompts would come from the user's
  iCanStudy theory, and storing what is written would be a new slot field.
- **The level chart's top band says UC C for 8–10.** The app's level templates label 8 and 9
  "UC IC"; `docs/CONCEPTS.md` reads that as a typo, not yet confirmed. If the templates are
  right, `TrackReview.STAGES` changes.
- **The colour rule's evidence has aged.** `docs/contracts/appearance.md` says Chrome drops
  `var()` in an SVG presentation attribute. Chrome 157 resolves it (checked 2026-11-30), so a
  `fill=` regression on a chart would no longer show in this suite. The rule still stands for
  other engines; Safari is unverified.
- **The compiled-page cache keeps one copy per page and never expires one.** A page changed and
  reverted compiles again. Four records of up to ~1 MB of code each, no user data.
- **`progress.html`'s `calcStreak` is the last streak code outside a core module.** Moving the
  consecutive-day count beside `activeDays` would let Home show the streak number too.

## Proposal 26: Duplicated Sub-goals — Follow-ups

Agreed: A subgoal can be duplicated under several ultimate goals as linked copies with synced content, one clearly marked head, and every copy equally editable — because one subgoal often serves several goals and you want to organize it in each place without the copies drifting apart.

Built on 2026-12-15, online since 2026-12-26 (README, "Projects: the goal tree as pages"; rules in
`docs/contracts/documentations.md` and `docs/contracts/destructive-controls.md`; words in
`docs/CONCEPTS.md`). The UI says **duplicate** and **head**, the user's words. One choice was made
in the build and is open to the user: when a head is deleted, the duplicate that becomes the
head is the **first in goal order**, not the oldest — a duplicate stores no creation time. None of
these is authorized.

- **The hidden goal tree's delete still leaves duplicates naming nothing.** `progress.html`'s
  sub-goal delete calls `deleteNode`, so deleting a head there leaves its duplicates drawn as
  "linked goal removed" rows. Switching that call to `TrackGoals.deleteGoalPlacement` (with the
  Projects prompt's wording) would make both pages agree; it is the tree's last word on duplicates.
  **Tried on 2026-12-26:** one press on `↗ Goal tree` opens it. There `×` on a goal or sub-goal with something in it
  does nothing: the window it asks for is only drawn in task rows (`pendingDelete`). That is older than duplicates
  (same in `207cfe9`). So only an empty sub-goal can be deleted there, after “Delete …?”. It then goes from every goal.
- **A duplicate can be put under a goal that holds tasks and no sub-goals.** The picker follows the
  tree's existing `^ link` here, which allows it, so such a goal ends up with tasks beside a
  sub-goal — a shape Progress normally avoids with its `original`/`default` sub-goal. Whether a
  duplicate should first move that goal's work into a `default` sub-goal is a choice.
- **Sub-goals inside a duplicated sub-goal open at the head's place.** Only the duplicated sub-goal
  itself carries its place (`projSel.via`); a click on one of its own sub-goals from a duplicate's
  page opens that sub-goal under the head. Carrying a place down several levels would need a
  path, not one link id.
- **No address opens a duplicate.** `?goal=<id>` and PROGRESSION's links name the sub-goal and open
  its head; there is no `?via=`. Add one only if a link to a particular place is wanted.
- **An ultimate goal cannot be linked from Projects.** `＋ link` offers sub-goals only (the
  request); linking an ultimate goal under another goal is still the tree's `^ link` (Proposal 23,
  item 3).

## Track World: Computer Feasibility

The game project lives entirely in [`World/`](World/) and has its own
[`World/AGENTS.md`](World/AGENTS.md), which governs any work on it. Use
[the concept draft](World/TRACK-WORLD-CONCEPT-DRAFT.md) as the source of the proposed
experience, computer-only initial scope, and limited subscription budget. Its
[review notes](World/TRACK-WORLD-CONCEPT-DRAFT.md#24-feasibility-review-and-next-session-notes)
identify the unresolved risks and candidate next checks.

- Follow [World's remaining proof gates](World/NOTES.md): playtest and measure movement,
  coherent weather, and readable Track views on the existing computer with synthetic data
  before expanding the world or recommending purchases.
- Define game-state ownership and safe competing-note-edit recovery before real writes;
  coordinate with Proposal 4 rather than assuming the current sync merges note edits.
- Keep phone/iPad versions and mobile requirements deferred **for World**. The Track
  application itself now has a phone layout (README, "The phone interface"); this line is
  about the game project only, whose canvas and input model are a separate problem.

## Additional Small Ideas

### The Source Dump page exists twice

True Storage's SOURCE DUMP tab is a documented twin of KS02's page, and README describes it.
These are the edges it leaves open:

- **The twin is a copy, so a change has to be made twice.** Every *edit* already has one
  definition (`source-dump-core.js`), and the parity browser case fails the moment the two
  pages draw different controls. But the UI itself is ~330 lines in each page. If the page
  starts changing often, the honest fix is one shared component — which, with no build step
  and the app supported opened from disk, means writing it with `React.createElement` in a
  classic script rather than JSX (or doing Proposal 6 first). Do not start that to tidy the
  duplication alone; it rewrites KS02's working page.
- **`progress.html` still carries its own `getSCTextBlocks`.** It reads source dumps for MM
  entry pins and does not load `source-dump-core.js`. Loading it and delegating would make
  the legacy-text rule one definition across all three pages.
- **KS02 does not reset its breadcrumb when the workspace is switched in another tab.** True
  Storage's SOURCE DUMP tab does, so it starts the new slot at Home; KS02 keeps a `dumpPath`
  naming the old slot's dumps and shows "No titles yet" until Home is pressed. Adding a title
  there is refused rather than orphaned, so nothing is lost — it only reads wrong.
- **A source-dump record made on True Storage has a string id; KS02's have numbers.** Both
  are handled, by `===` on stored values. If a future feature ever sorts or compares dump ids
  numerically — `repairTransferredParentSCDumps` already does, and deliberately skips strings —
  it has to decide what a string id means to it.

### Notes: what the Journal and side by side do not cover yet

The two kinds of note, the full-screen side-by-side view and Send work and are documented
in README. These are the edges they leave open:

- **Journal days are not on the app's calendars.** The notes widget's own pop-up fills each
  written day with its tag colour, but the Home calendar's "Floating note" dots still come
  from the Sorted notes' `createdAt`. Drawing a Date note on its own day there is a natural
  next step, and its tag colour is the natural fill. It belongs in `calendar-core.js`,
  reading the tag through `TrackNotes.dateNoteTag` rather than a copy, and it needs a
  decision on whether it shares the Floating-note filter key or gets its own.
- **A locked day has no one-press Copy.** Cleared and Eternal days are read-only, and
  copying is the browser's own: highlight, then Ctrl+C or a long press. A `Copy all`
  button beside the lock note would save a step on a phone. It would write nothing, so
  it needs no confirmation. It does need a decision on what it says when the clipboard
  API is refused, which happens outside a secure context.
- **The Journal's list has no tag filter.** The picker's filter matches tag words, and
  the calendar shows every tag at a glance. "Every unclear day" as a list has no home yet.
- **The side-by-side view is forgotten on navigation or reload.** The open panes and their
  sizes live in memory only. Remembering them would be a per-device view preference, in
  its own browser key like `track_home_cal_hidden`, and never in slot data.
- **An open editor's text does not refresh from another tab.** A list view does, and an
  editor's tag and lock do. An editor keeps its text, because redrawing would throw away
  the caret, the selection and unsaved typing. Two tabs typing into the *same* unlocked
  note therefore still end with the last write. Different notes never collide, because
  every save is a fresh single-note read-modify-write. A locked day is the exception:
  its writer refuses the late tab rather than letting it win.
- **Send copies; it does not move.** The draft keeps what was sent. A "send and strike
  from draft" option would be the first control here that edits the source, and it would
  need its own rule about what counts as destructive.
- **Delete lives only in the single-note view.** Panes offer close, which deletes nothing,
  but not delete. That keeps the confirmation surface where it already was.

### Journey: what the book leaves open

The book works and is documented in README ("Floating notes"). These are its open edges:

- **The ink's cost on a real phone is unmeasured.** Its two filters are repainted whenever a
  page is drawn, which is at the start and end of every turn. On this laptop's GPU a drag holds
  60 fps, and the first frame of a turn comes within 50–100 ms. Safari on an iPhone may run
  the noise on its CPU, so a turn could start late there. If it does, there are cheaper
  routes, such as dropping the hand's sway or baking the noise into an image tile, and each
  would trade some of the look away. That is a decision for the user.
- **Every day is written in the same ink.** Days in visibly different inks — fresher,
  browner, greyer, as a real journal kept over months would show — is an idea, not built. It
  would be a few `--jr-*` tokens, chosen per day by `TrackJourney.marks`.
- **Rolled back by the user on 2026-10-24:** a third pass on the lettering (more hand wobble and pressure, ink that
  fades within a letter, tighter words). They kept the second pass, pushed as `2ca116d`. Don't build the third pass
  again unless they ask. The title stays exactly as they typed it, “FIn” included.
- **The book cannot be printed or exported.** A printed Journey — title page first, one
  day per fresh page — would reuse the cutter at the paper's size. It is not built;
  `#nw-journey` is hidden by the Documentations print rules.
- **It always opens on the title page,** as the user asked. Remembering the page last read
  would be a per-device view key like `track_home_cal_hidden`, never slot data, and needs
  the user's say-so.
- **There is no way to jump to a day.** Every move is one page turn, by the user's rule, so
  a long book is read page by page. A contents page or a day picker would break that rule
  and is the user's decision.
- **Text in the book cannot be selected.** Selection would fight the drag that turns a
  page; copying stays in the Journal, where an Eternal day is read-only but selectable.
- **The paper is drawn, not photographed.** If it ever reads as too clean, a CC0 paper
  photograph is the alternative: an image asset, which means a download and a decision.

### Quest: what was deliberately left out

The feature works and is documented in README. These are the edges it does not cover:

- **Home shows no quest progress.** A leaf draws a tick only when `completed` is literally
  true; there is no `n/m` counter beside a parent as there is in the Progress tab. The old
  blocker is gone: the counter now lives in the shared `milestone-core.js`
  (`TrackMilestone.countLeaves`, which `countProgress` delegates to), and Home already loads
  it. What is left is calling it from Home's quest readout — never a copy of it in
  `index.html`.
- **Quests cannot be starred, reordered or removed from Home.** Home is read-only for quests
  because it does not own `goals`. Giving it a control means adding `goals` to its write set
  and to the ownership table.
- **There is no "clear all quests".** If one is ever added it *is* destructive — unlike
  un-questing a single row, which writes `false` and deletes nothing — so it must ask first.
- **The starred rollup cannot be expanded.** A starred parent shows one row; there is no
  affordance to see which descendants it stands for without scrolling to the tree below.

### "Coming up": what it deliberately does not cover

The list at the foot of a calendar block works and is documented in README. These are the
edges it does not reach, each a choice rather than an oversight:

- **It looks forward only.** An item dated before today is absent, and the empty message
  names the cutoff so that reads as a boundary rather than a loss. Finding a past note still
  means clicking its day, or using the Progress day-notes-and-deadlines browser, which is the
  surface that already offers search and an `All / Notes / Deadlines` split. A "show past"
  toggle here would need a second cutoff and somewhere to remember it, and the block
  currently stores nothing about the list at all.
- **Only day notes and deadlines.** Milestones, goal tasks, supporting actions, MM/SIR
  sessions, MG focus and a pasted timetable are not listed, even though the filter chips can
  hide them from the grid. Those all *do* mark the grid already — by dot, bar or backdrop —
  so they were never the unreachable ones. Adding them would need a sweep of
  `buildDaySchedule` per day over an open-ended range, which is a different cost from the two
  arrays this reads directly.
- **The cap is a count, not a horizon.** Eight rows, then `+ N more`. A workspace with a
  deadline three years out lists it once everything nearer is expanded. A date horizon was
  considered and rejected: any number of days would have been arbitrary, and a count is
  self-limiting without inventing one.
- **Expansion is not remembered.** `+ N more` resets on re-mount, deliberately — how far one
  reader scrolled a list is not something the document should store. If it ever needs to
  persist, it is a browser key like `track_home_cal_hidden`, not a block key, because it is a
  view preference rather than content.

### Knowledge Record: found while building "a Procedural MM has no SIR"

Found while building Proposal 17 item 1 and **not** changed there — each is outside that scope:

- **An Anchor keeps its SIR sessions, and they are still drawn.** Switching an MM to Anchor
  stashes its phase and sets `ksStage: null`, but leaves its sessions in `sessions`, so they
  stay on every calendar for an MM that has no phases (docs/CONCEPTS.md). `liveSessions` is
  the one place to decide that, if it should change.
- **`onDupeKolb` is passed into the MM panel and never used.** The only `dupe` button is on
  the KOLB tab and duplicates onto the same MM.

### Overdue milestones: found along the way, and left out

Found while building the overdue-milestone warnings (README "Milestone accountability") and
**not** fixed there — each is outside that scope:

- **A waypoint-only target counts in one place and not the others.** A goal's `auto` ring and
  its done state (`mmTargetEntries`) count a target that carries only milestone waypoints, as
  `computeMMAutoComplete` always did. The goal node's TO LEARN bar, the goal panel's count and
  the header's MM fraction gate on `stage || level` and leave it out. Found while fixing the
  auto-complete lookup on 2026-10-14 and left alone: choosing one rule changes percentages the
  user already sees, so it wants a decision rather than a tidy-up.
- **Other date inputs still commit on every change.** The milestone fields now commit only a
  complete in-range day; the deadline, day-note and part date inputs still write whatever
  Chrome's year segment passes through. Harmless where nothing is derived from the
  intermediate values, but it is the same shape.
- **No midnight re-render on the Milestones tab or the goal tree.** Home redraws when its tab is
  shown again and the Schedule's minute timer re-renders it, but a Milestones tab left open past
  midnight keeps yesterday's lateness until something else renders it.
- **Declined by the user on 2026-10-08, not forgotten:** a Home alert card, a count on the
  MILESTONES tab, and an early "behind pace" warning before the end date. Offer them again only
  if asked.

### Projects: what it does not cover yet

Documentations' Projects tab works and is documented in README. These are the edges it
leaves, each found while building it and **not** changed there:

- **The task window cannot add a milestone under a task.** A milestone can be added beside a
  goal's tasks with `＋ milestone`, but not inside a task, which Progress allows. Adding it means
  reusing `addMilestoneType` + `addChild` inside the window's sub-task list, under the same
  refusals (`TrackGoals` already refuses a milestone inside a milestone).
- **A nest that would close a link loop is not refused; it is drawn.** Nesting goal A under B
  when a task inside B links up to A stores a loop that every walker survives and the page
  draws as one `↻` row. Progress behaves the same way. Refusing it would mean asking
  `linkWouldLoop` about every link in the moved subtree before the write.
- **Mind maps cannot be linked from Projects.** To-learn is read-only there by the user's
  choice when the feature was planned; linking mind maps and setting targets stays in
  Progress. A mind map's quest flags still travel correctly when its goal is nested from here.
- **Pre-existing goal-tree edges, kept exactly as they were.** The extraction into
  `goal-core.js` pinned these rather than fixing them, because Progress already behaved this
  way: a nesting writer whose target has vanished drops the dragged node (another tab deleting
  the target between the drag and the drop — Projects re-checks the drop against its fresh read
  and refuses it, Progress does not); `addChildAndTransferNotes` replaces a first
  child's notes rather than merging them; `reorderSibling` asked to place a node before itself
  can still move it; `normalizeMilestonePeriod` accepts a well-formed day that does not exist
  (the date inputs never send one); and `getMMDescendants` includes its start node when it sits
  in a cycle. Each wants a case seen failing first if it is ever changed.
- **`progress.html`'s `GoalTree` component is never rendered.** It is dead code beside the
  goal-tree delegates and can be removed on its own.
- **A goal edit made in Progress does not re-place page links.** Projects re-places a link
  whose row moved or went (`TrackProject.healPlaces`) because it knows the tree before and after
  its own write. Progress writes `goals` through its own autosave and never reads `docPages`'
  places, so after a move there the link is drawn at the top of its list — reachable, never
  lost, but not where it was. Healing there would mean Progress writing `docPages`, which it
  does not own; the alternative is Projects healing on its `storage` refresh, from the tree it
  last drew to the one it reads. Neither was asked for.
- **Where a link cannot go.** Not into a milestone drawn under the directory because no block
  uses it yet (it has no list until `＋ place`), and not into anything drawn through a link (that
  subtree is the original's, elsewhere). Each is a choice that fell out of the design rather than
  one the user made. In the To learn list a link goes only BETWEEN rows (`⇅`); `⠿` onto a mind
  map is refused, since a link cannot be "inside" a mind map the way it can be inside a task.

### The four add buttons: found along the way, and left out

Found while building ★ Forced / ● Learn / ▲ Chosen / ■ Core Routine (README "Schedule and
supporting actions") and **not** changed there:

- **An action filed under a vanished root action is unreachable.** ■ Core Routine's create bar
  stores the chosen `parentId` without checking it is still there. A root action deleted in
  another tab between opening the bar and pressing Create leaves a step whose parent names nothing,
  shown by neither the ACTIONS tab nor Core Routine. ▲ Chosen refuses the same case for a task. The
  action path behaved this way before it moved; the fix is the task path's refusal, with a case
  seen failing first.
- **▲ Chosen's "from today on" gate is still its own.** `activeMilestoneSchedules` spells
  `ds >= todayStr` for a late milestone's tasks, while ● Learn and the MG tab get theirs from
  `TrackMilestone.unreachedOn`. They agree today; a change to one has to be made to both, or Chosen's
  gate moved onto the module.
- **`activePickerDs` still includes ● Learn's day.** It recomputes `activeMilestoneSchedules`, which
  only Chosen reads, when Learn opens. Harmless; inherited from the `◎` picker.
- **Chosen by the user on 2026-10-14, not forgotten:** the below-milestone-level highlight is in ●
  Learn and the ● LEARN → MG tab only, **not** in the MG lines under each day's buttons. Offer
  that surface again only if asked. It is also not the "behind pace" warning declined on
  2026-10-08: it orders and highlights MGs where they are chosen, and raises no alarm.

### Editable timetable classes: found along the way, and left out

Found while making timetable classes editable on the Schedule (README "A pasted timetable") and
**not** changed there:

- **The block notes panel now exists five times** — goal task, supporting action, MM entry, class,
  and (since 2026-11-22) a day note's or deadline's block — each ~70 lines differing in colour and
  writer. A shared component would remove four of them, but it touches five block kinds with cases
  of their own, so it is its own change.
- **Week view still has no `✎` on any block** (2026-11-22, "enable note feature for all blocks"
  was read as every block KIND, in day view where all the others have it). A 140px week column
  already holds `ⓘ`, `✂` and `✕`; a notes panel there would be column-wide. Offer it if the user
  says they meant week view.
- **Decided 2026-10-16 from the user's answers, not forgotten:** a weekly class is one class, so a
  drag or an edit changes **every week**, and its notes show on every week (a routine task's
  rule). The user said weekly edits did not matter — their timetables are dated lectures, where one
  block is one record. If a single week ever needs its own time or notes, the shape is a detach:
  add the day to the weekly entry's `skips` and mint a one-off carrying that day's change and notes.
- **The +LIN LOG's editable day title was not copied** into the Timetable tab: it is a stored field
  of the LIN log, and the timetable has no equivalent. Ask before adding one.

### ★ Forced picks: found along the way, and left out

Found while making ★ Forced add blocks (README "Schedule blocks for day notes and deadlines") and
**not** changed there:

- **The Timetable tab keeps `remove from schedule` and `＋ add back`.** The user's complaint
  (2026-10-21) named the notes-and-deadlines controls, and the class rules were set by the user on
  2026-10-15 (✕ removes one day; the tab puts it back). Ask before changing them.
- **Removing a block keeps the caution day its pick added.** Deliberate: a day the user picked —
  by a pick — is not ours to drop. It is un-picked in the deadline's popup like any other.
- **An automatic block someone had moved or resized is gone from the grid**, with its `blockDate`,
  `blockTime` and `blockDuration` still stored. A new pick starts at the remembered time and
  length, but on the day the panel was opened from rather than the remembered day. Nothing was
  deleted; nothing reads the remembered day back as a block.
- **A drag still writes the part's own `date` even when it equals the day it would inherit**, a
  small exception to "written only when it differs" that predates this work.

### Sub-tasks in ★ Forced: found along the way, and left out

Found while building sub-tasks (README "Sub-tasks (`✂` in ★ Forced)") and **not** changed there:

- **Sub-tasks are ticked on the grid only.** The ★ Forced rows show ✓ but carry no checkbox, so one
  off the schedule cannot be ticked, and its original cannot read done until it is put on a day and
  ticked. Consistent with "done when every sub-task is", but the user has not seen it yet.
- **A note's sub-task can only be put, from ★ Forced, on a day up to the note's own date**, because
  the panel lists nothing dated before the day it is opened from. A drag still takes it anywhere, as
  it does any note block. A deadline's sub-task cannot go past its due day either way.
- **One level.** Sub-tasks have no sub-tasks. Ask before nesting.
- **A few stored parts may carry a dead `parentId`**, from the `✂`-on-the-block build the user rejected
  the day it shipped (2026-10-22). Nothing reads it, and nothing removes it; a migration for a key
  that changes nothing is not worth its risk.
- **A sub-task's block shows its own name only**; its original is named in the block's tooltip. Show
  the original on the block itself only if asked — a dense day is already crowded.

### Finish routing the canvas pages' hard-coded UI accents through the theme

`progress.html` is **done** — see README "Appearance and accessibility". `sir-ks02.html` (101 hex
literals) and `true-storage.html` (37) still pass colour as inline `style` values and SVG
attributes from JSX, where the `styles.css` remap layer cannot reach.

The chrome to convert is far smaller than progress.html's was — roughly 23 sites and 6, against
~72 — while the risk of converting the wrong thing is far higher. That ratio is why they were
split off rather than swept along:

- **They are overwhelmingly DATA.** Roughly 78 of 101 and 31 of 37 are the `FILL_COLORS` swatch
  picker, `PALETTE`, `STAGE_RING`/`STAGE_COLORS_SIR`, and the `#ef4444` / `#6b7280` category dots
  that say what KIND of mind map a node is. Only ~23 and ~6 are chrome. A blanket substitution
  would destroy a user's colour picker.
- **They are the geometry-sensitive canvas pages**, and the remaining chrome is mostly in SVG
  presentation attributes on the graph itself (`stroke="#374151"` edges, `fill="#0f172a"` node
  bodies), which have to become `style={{}}` before a token can reach them.
- **Two `styles.css` compensation rules already cover the worst of it** — `svg [fill="#0f172a"]`
  and `[stroke="#1f2937"]` are patched per theme. Retiring those is part of this task, not a
  separate one, and they must not be deleted before the JSX stops emitting those attributes.

The vocabulary to reuse is already in place: the five `--color-accent*` tokens and the `ACCENT`
map pattern in `progress.html`. Do not introduce a second set.

### Keep run documentation aligned with build changes

When the build system changes, replace no-build instructions with the real development,
test, build, and deployment commands. Continue to distinguish:

- Local-only data storage.
- Network-free rendering.
- Firebase-authenticated synchronization.

These are separate capabilities.

## Recommended Priorities

| Priority | Change | Why | Relative effort |
| --- | --- | --- | --- |
| P0 | `schemaVersion`, guarded migrations, recovery, and sync gates | Replaces per-page field-presence IIFEs without letting failed/future data be applied or uploaded | Medium |
| P0 | Add serialized repository mutations and conflict handling | A revision alone still races; locking plus post-write detection prevents silent tab/device overwrites | Medium–large |
| P1 | Define source-dump duplicate behavior | Prevents ambiguous IDs on repeated import | Small–medium |
| P1 | Extend browser and interaction coverage | Protects uncovered pages and high-risk gestures | Medium |
| P1 | Add Firebase deployment config and rule tests | Makes cloud changes reproducible and reviewable | Medium |
| P1 | Introduce a reproducible build and lockfile | Enables modules and deployment-time validation | Medium |
| P2 | Split cloud data semantically | Reduces write amplification and conflict scope | Large |
| P2 | Split large pages by stable boundaries | Improves maintainability incrementally | Large |
| P2 | Add CI | Moves repeatable verification before deployment | Small–medium |
| P3 | Calendar interaction extensions | Improves authoring after data guarantees are stronger | Varies |

## Phased Roadmap

### Phase 1: Repair the data contract

- Add `schemaVersion`, guarded migrations, recoverable source capture, and Firebase
  apply/upload gates.
- Define source-dump duplicate behavior and the nested-ID remapping policy.

Outcome: local data and backups have one documented, tested contract.

### Phase 2: Centralize persistence

- Add a repository layer for `track_db` mutations.
- Serialize cross-tab mutations with a lock/re-read/write/verify contract, then add
  revisions and same-key conflict detection.
- Subscribe through storage events and optionally `BroadcastChannel`; neither is the lock.
- Remove page-specific persistence plumbing where the repository replaces it.
- Test same-page, cross-page, and remote conflicts.

Outcome: concurrent edits do not overwrite silently.

### Phase 3: Modernize the build

- Add the build tool, React dependencies, and lockfile.
- Move runtime Babel compilation to build time.
- Replace the Tailwind browser CDN.
- Extract data modules first.
- Migrate one page at a time while retaining static deployment.

Outcome: modular source, reproducible dependencies, and deployment-time syntax checks.

### Phase 4: Improve cloud structure

- Add reproducible Firebase deployment configuration and rule tests.
- Introduce a structured cloud schema.
- Split large source content from slot metadata.
- Migrate old cloud data safely.
- Use server-controlled revisions or transactions.

Outcome: smaller writes and narrower, auditable conflict boundaries.

### Phase 5: Continuous verification

- Add CI for data tests, production build, and browser smoke tests.
- Add targeted interaction tests for past and future regressions.
- Run the full matrix before releases.
- Keep deployment explicit and separate from verification.

Outcome: regressions are caught before release.

## Acceptance Rule

Every implemented proposal must satisfy the current Definition of Done in `AGENTS.md` plus
its proposal-specific acceptance criteria. Move implemented behavior to README and remove
the completed proposal or completed portion from this file.
