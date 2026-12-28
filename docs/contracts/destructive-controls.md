# Contract: which controls ask before deleting

**Mandatory rules, with the same authority as `AGENTS.md`.** Read this file before changing
anything it covers: any control that deletes or clears stored data, or a `✕` / toggle that might: where each existing prompt lives and why, and the deliberate exclusions that stay one click. The rule itself is in `AGENTS.md`, "Confirm before deleting or clearing stored data".

Moved out of `AGENTS.md` on 2026-11-10, word for word and with nothing deleted, because
`AGENTS.md` had reached 174KB and is loaded into every agent session. A phrase such as
"the `merges` rule" or "the `time` / `link` rule" names a rule in this file or a sibling
one; the index in `AGENTS.md` ("Feature contracts") says which file holds which key.
A new rule for this area is added HERE, not to `AGENTS.md`.

---

`removeMilestoneEntry` is reached from three buttons and `onUnlinkTask` from four,
which is exactly why their prompts live in the shared handler. Where a call-site
prompt is required it is because a handler-level one would be *wrong*:
`toggleMGDay` both adds and removes and also serves two deliberately unconfirmed
toggles, `onUpdateDate` also sets dates, and `deleteNode` and `removeDissectChild`
are pure tree functions with other callers. This is the deadline-caution failure
shape again — one rule spelled at several call sites and dropped at one — so when
you move a prompt into a handler, **delete the call-site copy in the same edit**
or the user gets two prompts for one click.

Not every `✕` is in scope. Pure-dismiss controls — closing a modal, cancelling a
form — stay one click. So do nine deliberate exclusions, each pinned by a browser
case: every ordinary drag without type conversion in SRCH → DIRECTORY (`sir-ks02.html`) — a nest, a move to Top level
or a reorder, of one block or a ticked group — which deletes nothing, is undone by
moving back, and writes nothing at all when refused; the four detach `⊗` chips, the two MG schedule `✓` toggle-offs
(`progress.html`: ● Learn's and the MG tab's), the emoji icon `Clear` (`documentations.html`), the Quest
tab's un-quest `✕` and un-star `★` (`progress.html`) — those two write `false`,
delete nothing, leave the star dormant, and are undone by pressing the same
control, so they belong beside merge/unmerge and a line move rather than under
this rule — and the Date-note tag buttons (`notes-widget.js`), a choice between
three that deletes no text: choosing `unclear` deletes the `tag` key, but pressing
the previous tag restores it exactly. Locking a day with `cleared` or `Eternal` is
covered by the same exclusion: it freezes the text and deletes nothing, and
`unclear` unfreezes it. A "clear all quests" button would NOT be
exempt. The last four are on the Storages page's FILES tab (`scripts/files-view.js`, rules in
`docs/contracts/files.md`): every FILES drag — a nest, a reorder, a move to Top level, one
tile or a ticked group — which deletes nothing, is undone by moving back, and writes nothing
when refused; **Free up**, which removes only this device's copies of files already in
Google Drive, never one still waiting to upload, writes no `track_db` key, and is undone by
opening the file; and the highlighter's **eraser `⌫`** (2026-11-13), where a prompt on every
touch would make the tool unusable — instead the message after each erase offers **Undo**,
which writes back the very strokes at their stored places, leaving `track_db`
byte-identical. This is the one exclusion that DOES delete; Undo is what stands in for the
prompt, and an eraser without a working Undo would have no guard at all. Since 2026-11-15
the same eraser also takes pen strokes and text highlights, on a note's Preview as on a
file, under the same Undo; and a PDF page's **bookmark** — the ribbon on its thumbnail, or
`🔖` in the toolbar — comes off with the tap that put it on, unprompted, because a bookmark
holds nothing but its page number and the same tap restores it exactly. Do not "make it
uniform" without re-deciding those on purpose.

In the FILES Canvas editor, `pageEdit('delete')` asks after the last-sheet guard.
The selection's `remove` asks once for both Cut and Delete, after checking that the
selection exists and is unlocked. Cancel leaves stored bytes untouched. Whole and
Partial erasure share the existing eraser exception, with Undo and Redo in the toolbar.
The existing ribbon exception also applies to a notebook page's bookmark.

FILES's own prompts for records all live in ONE handler, `remove(ids)` in `files-view.js`,
reached from a note's, a file's and a folder's `🗑` and from Select mode's `🗑 Delete N`.
Every path through it deletes, so the prompt is in the handler, after the "nothing to
delete" guard and before the write. It names what goes: a folder's contents move up (to its
parent, or the top level) and are not deleted; a note's text cannot be restored; a file in
Drive goes to Drive's trash for 30 days; a file not yet uploaded cannot be restored; a file's
or a note's highlights, pen strokes, pins and bookmarks go with it. A **pin's** `🗑` asks in
its own handler, `deletePin` in `useMarks` (every path deletes), after the "no such pin" guard and before the write.

A text block's file link (2026-11-14) is unlinked by the chip's `×`, and asks in the handler
on both pages — `unlinkBlockFile` in `sir-ks02.html` and in `true-storage.html` — because every
path through it removes a link. The text is one, word for word: "Unlink this file from the text
block? The file itself is not deleted." Linking asks nothing, and a block naming a deleted file
keeps its `×`. Pinned by `TEXT ↔ FILE (KS02): unlink asks; Cancel keeps every byte …`.

In the sync conflict banner, **Keep this device — push now** asks for native confirmation
before releasing the upload hold. Both the banner and the confirmation show the device’s
last confirmed cloud sync (`track_db_ts`) and the cloud version’s saved time. A missing or
invalid timestamp displays as **Unknown**. Cancel keeps the banner open and uploads on hold.

**Restore a safety copy** (Home, `scripts/safety-copies.js`, 2026-11-30) replaces every workspace
on the device, so it asks through `window.confirm` — **in the handler**, `TrackCopies.restore`,
because every path through it is destructive and Home's button is only one caller. It asks
**after** its no-op guards: while the stored data is unreadable (`TrackStorage.dbBlocked()`) it
refuses without a prompt, and a copy that is gone, unreadable or fails `validateDatabase` is
refused before asking too. Nothing is written before the answer. On OK it first stores what is
there now as a *before restore* copy and restores nothing if that fails, then writes through
`TrackStorage.saveDB`. The browser case presses Cancel and asserts `track_db` byte-identical and
no copy added; a doctored copy that saves before asking fails it. **Download** and the daily
copy itself delete nothing in `track_db` and do not ask. Pruning old copies (the fifteenth daily,
the fourth *before restore*) deletes only copies, never data, and does not ask either.

A **duplicated sub-goal** (Documentations → Projects, 2026-12-15; rules in
`docs/contracts/documentations.md`) has two prompts and two deliberate exclusions, all at the
call site on its page because the `TrackGoals` writers are pure and have other callers.
`remove this duplicate` asks — it removes a place — and says the sub-goal is not deleted and
names where its head stands. Deleting a **head** that has a duplicate asks too, and its prompt
says nothing is deleted and which duplicate becomes the head. Nothing is written before the
answer. Both are pinned by a `DUPLICATES:` case that presses Cancel and asserts `track_db`
byte-identical. **`＋ link`** adds a place and deletes nothing, and **`Make this the
head`** is a swap of two places, undone by pressing it on the other one; neither asks.

**Integrated MMs** (Knowledge Record). `linkGoal` asks before unlinking a saved
`integratedGoalId`. `updateMMExplanation` asks before replacing an existing Integrated
root description with blank text. Both handlers check for a no-op first and call
`window.confirm` before changing state. Cancel keeps the stored bytes intact. Choosing a
different leaf, editing a draft and moving a branch without type changes do not prompt.
`saveSources` asks once before removing saved Connections. A mixed drag uses the
type confirmation dialog with the affected maps and Kolb count. Neither Cancel nor
Escape changes stored data. The root has no delete
control. Deleting another map uses the existing MM confirmation and keeps its descendants.
