# Track Concepts

The ideas Track is built on, in the user's own terms and confirmed with them. This file says
what things **mean** and **why**. [README.md](../README.md) says what the app does today, and
[NOTES.md](../NOTES.md) lists the changes still needed to make the app match this file.
Wherever the app does not match yet, the line says so.

Recorded 2026-10-08. The user is explaining the whole system in stages; the parts not covered
yet are listed at the end.

## The principle: Marginal Gains

Growth comes from many small improvements, repeated. Home says it: *"Growth is not the good
days. It is the count of them."* **MG always means Marginal Gains** — never "mindset" or
"goal".

## Words that are easy to mix up

| Word | Means | Not to be confused with |
|---|---|---|
| **Knowledge Record** | The page `sir-ks02.html`: every mind map and everything relating to it. It was the "KS02 Tracker". | the page's own **KS02** tab |
| **KS** | "Knowledge System", the old name behind KS02 and KS03 | — |
| **Schedule** (the page) | The page `progress.html`, called "Progress" until 2026-11-15. The user: "for this page I want schedule to be the main character" — it opens on the Schedule, and its other tabs are the four kinds of work a day holds (see "The Schedule's four kinds of work"). Lines here and in the README that still say "Progress" mean this page | the page's own **SCHEDULE** tab, which is the hour timeline alone; **PROGRESSION**, the overview of every goal under ▲ PROJECT |
| **Declarative** / **Procedural** | Mind maps for knowledge to know or skills to practise. Stored as type `1` / `2`, shown as "T1" / "T2" until 2026-10-08. | SIR's review numbers T1–T5 |
| **Integrated** | A mind map that belongs to the Integrated branch and can link to a leaf subgoal. | The **Integrated root**, the single heading for that branch |
| **Phase** (S1–S4) | One step of building a mind map | an SIR review |
| **Journal** | The notes widget's one free draft per day (`dateNotes`; its tab was called "Date") | a day note; the Journey |
| **Journey** | The read-only book every **Eternal** Journal day is bound into, opened from the Journal tab: one day per fresh page, oldest first, turned only page by page, under the title *To myself, For myself, The Finest of FIn* (the user's words, capital I included; confirmed 2026-10-22) | the Journal, which is where days are written |
| **Day note** | A note placed on a day of the Schedule or a calendar (`calendarNotes`) | the Journal |
| **MG** | One change of focus (see below) | a goal |
| **Storage** | A source: a real place where material lives | knowledge |
| **STRAT** | A strategy written on a mind map; every mind map under it shows it too (see below) | a **comment**, which is ticked off and belongs to its mind map alone |
| **Core Routine** | The supporting actions — the Schedule's ■ button (see below) | a **routine task**: a goal task repeated on chosen days, which belongs to **Chosen** |
| **Events** | Documentations' tab of ordinary documentation pages — every page not attached to a goal. They were simply "pages" until **Projects** arrived beside them (built 2026-10-29) | **Projects** |
| **Projects** | Documentations' tab where every goal and sub-goal from Progress **is** a page, "synced with Progress": the page "mirrors all the task and to learn in directory form", everything on it can be edited except mind maps, and a milestone is "a highlighted area, not a task block". Since 2026-11-15 it is also **where a goal is edited** — the user: "obviously you can edit in DOCUMENT's projects tab" — and the Schedule page shows goals only as an overview (see "The Schedule's four kinds of work"); what Projects cannot edit yet is in NOTES. A page added under a goal or sub-goal is an **attached page**, linked from that goal's row in both Documentations and Progress, and drawn on the goal's page as a **hyperlink the user places** — "all across the goal/subgoal's page even in between tasks" (2026-10-29). The goal's page carries no "mm/dd/yyyy detail": a milestone's dates are set in the Schedule page's ▲ PROJECT → MILESTONES, and a task's day on the Schedule | a documentation page *about* a goal, which would be a copy; a project page is the goal itself, so nesting or moving a sub-goal moves its page with it |
| **Duplicate** / **Head** | One sub-goal standing under several goals (the user, 2026-12-15: "duplicated for the organization's sake but those duplicates are linked with a clear head, all duplicates are still equally editable"). The **head** is where the sub-goal's record stands; each **duplicate** is another place for the same sub-goal, so editing it in any place edits it everywhere. Stored as the linked sub-goal Progress always had. | a **linked task** (one task drawn in two places); a copy that could drift apart |
| **Note to self** | The line across the top of every page whose `v` drops a panel down: everything in **Quest** — where the user puts "every idea and essential task" themselves — and every ★ Forced day note and deadline that is "in caution or due": today's, plus deadlines past due that nobody ticked. Every row is a link into the Schedule page; nothing is written there (built 2026-11-08) | a note of any kind — it stores nothing of its own; not the Journal, not a day note, not the notes widget |

Still to be renamed (NOTES, Proposal 17): the **KS02** tab, which shows mind maps by phase,
and the two screens both called **KS03** — the panel inside a mind map (phase, SIR,
connections, links, comments, STRAT) and the top tab "MIND MAP STORAGE" (Multiverse and Source
Dump).

## Mind maps

- A **mind map (MM)** is how the user takes notes. One MM represents one topic.
- **Parent → child is an arrow of causation.** It means either
  - the child is **part of** the parent, or
  - the parent **has to be learned before** the child.

  Both meanings share one arrow, and an MM can have several parents.
- **Anchor** — a heading that groups other MMs. It has no phases and no MG.
- **Integrated** — an MM that starts directly under the **Integrated root**. It can sit
  deeper in the branch, among other Integrated MMs and Anchors. Every Integrated MM stays
  connected to that root. The root itself has no parent and holds only a name and description.
  Choose its parents and children within Integrated. **Connections** link to the outside
  MMs it combines. For example, Harmony can combine Melody and Rhythm while both keep
  their places. There is no minimum. These dashed lines have no direction.
  Each Integrated MM can optionally link to one **leaf subgoal**, a subgoal with no subgoals of its
  own. A task under a subgoal does not change whether it is a leaf.
- **Declarative** — knowledge to *know*: understand it and keep it. It is built through the
  four phases S1–S4, then kept by spaced review (SIR: after 1, 3, 7, 14 and 30 days).
- **Procedural** — an MM with a procedural application: knowledge to *do*. It is not learned
  in one go. It grows slowly, by gaining new information and experimenting in cycles:
  - it is built through the same phases S1–S4;
  - it has **no SIR** — spaced review does not fit learning in cycles;
  - every new **Kolb** on it brings new information, so it goes **back to S1**;
  - its progress toward a goal is its **MG level**, not its phase.

  The app works this way since 2026-10-11: a Procedural MM is kept out of SIR — one already
  stored in SIR reads as S4 and its sessions are not shown, until it is switched back to
  Declarative (README, "Spaced Interval Review") — saving a new Kolb sends it back to S1
  (README, "Kolb learning records"), and Progress judges it by its MG level alone (README,
  "Goals, tasks, and milestones"). An old Kolb moved onto a Procedural MM counts as a new one
  there and resets it too (decided 2026-10-13).
- **STRAT** — a strategy (the user's word, 2026-10-25). A mind map has **at most one STRAT of its
  own**, its *original*, and it is edited rather than added again. **Whatever is registered on a
  parent is shown on all its children, however deep the lineage goes**, the way Source Dump
  content passes down — so a mind map can show several STRATs, but only one of them is its own.
  An inherited STRAT is changed only in the mind map it belongs to. On the Schedule, a study
  block shows a STRAT button whenever its mind map has at least one. The app works this way since
  2026-10-25 (README, "Mind maps and knowledge structure").

  **A STRAT can spread from a mind map above it** (the user, 2026-11-10). Sometimes the detail of
  a strategy lives in a mind map *below* the one it is meant for: ICS's strategy is written out in
  the mind map "ICS strategy", two levels under ICS. Call them the **child** (where the STRAT is
  written) and the **parent** (any mind map above it, chosen from the child's STRAT). Then the
  STRAT spreads from the parent **only** — the parent and all its children show it — instead of
  from the child; the parent can add no STRAT of its own, because this is its one; and wherever it
  appears it says clearly which mind map it came from, with a link to it. Decided with it: a child
  later moved out from under its parent **keeps** spreading from that parent; every STRAT's
  mind-map name, linked or not, is a link; and undoing the link asks first. The app works this way
  since 2026-11-10.

## Phases S1–S4

The phases of building an MM. Names are not chosen yet.

**A working idea, not definitive** (the user, 2026-10-19 — "a vague idea"). Each phase is
defined by what is true when it is **done**:

| Phase | Done when |
|---|---|
| S1 | The sources are managed and an overall **backbone** structure is formed |
| S2 | The approach is expanded to **three layers** |
| S3 | **All** layers are done |
| S4 | Everything has been rechecked — the **skin** |

Do not build anything that depends on this until the user confirms it. Still open: what a
"layer" is.

**A new Kolb still sends a Procedural MM back to S1** (confirmed 2026-10-19). Where new
information lands "really depends", but going all the way back to S1, rebuilding the backbone,
is the safest choice, so the app's current reset stays as it is.

## Kolb → MG (Procedural only)

```text
perform ─► Kolb ─► MG (new focus) ─► practise with that focus ─► the next Kolb …
```

1. **Experience** — what happened, and which level you are on (1–10). The level suggests a
   pre-written MG.
2. **Reflection** — the sequence of events, feelings, what was hard or went well, triggers,
   and why you acted that way.
3. **Abstract** — the habits or beliefs behind it, and where the same pattern shows up
   elsewhere.
4. **Prediction & MG** — the current **MG focus** first, then the **prediction**, then the
   new **MG**. The user renamed this step from "Experiment" on 2026-12-12, for every Kolb past
   and future, and asked for the prediction to sit under the MG focus; never call it
   "experiment" in anything the user reads.

**An MG is the change of focus that a reflected experience produces.** The app stores each
one as *old focus → new focus*. It is the focus the user will practise **no matter what**: it
is not scored or checked on its own, because the next reflection is the feedback — it says
which direction to go next. Decided 2026-10-08: do not add a "did this MG work?" field.

**Levels 1–10** follow the four stages of competence, and each level suggests what kind of MG
to look for — the pre-written MG the Kolb's step 4 offers. One level comes before the stages,
then two per stage (Low, Mid), then one at the end. Stages: **UC IC** unconscious incompetence,
**C IC** conscious incompetence, **C C** conscious competence, **UC C** unconscious competence.

The user's descriptions, sent 2026-10-19 (condensed; the full text lives in the app's level
templates):

| Level | Name | Stage | Where you are | The MG to practise |
|---|---|---|---|---|
| 1 | Underworld | before the stages | Not enough knowledge for even a slight action; cannot see the consequences. With no predictions, feedback is blind trial and error | Get information and a plan; analyse what is going on |
| 2 | Wander In Confusion | Low UC IC | Knows what actions lead to, but is not aware of what they are doing; very hard to evaluate | Dissect what you do into awareness: find the cue → response pattern, and when things fall off |
| 3 | Gather Pieces | Mid UC IC | Aware, but inconsistently; notices some patterns | List the cues, regulate, follow the scripted response; focus on the prediction |
| 4 | Eye of Judgment Activated | Low C IC | Can answer "feel and respond" in a Kolb, name the habitual response and script the cues; understands enough to judge by prediction; aims for a partly right path, not a perfect one | An atomic dose of the procedure: align with it, or try another style to get different errors |
| 5 | LongTerm Mistake Hunter | Mid C IC | Sees nothing done right, then slowly what could be right. Asks: *when do I take more theory?* | Fix the previous mistake; target it |
| 6 | Random Hit Slow Performer | Low C C | Has had one perfect run, but is easily pulled back into incompetence | Target the mistakes that repeat or form a pattern; maybe score every session |
| 7 | Locked by Locked In | Mid C C | Performs ideally when hyper locked in, and must trust that locking in works | Recall every possible mistake and keep locking in |
| 8 | Be Used to Crushing | Low UC C | Starts to feel the mistake list is not needed | Sharpen the MG to something very vague that still covers every important aspect |
| 9 | The Meditation | Mid UC C | Almost natural; needs a confidence boost | Kill the MG: deliberately go without both the MG and the guides |
| 10 | You're here... | UC C | Completely natural; crushes everything | If new mistakes turn up, make a new MG or go back to Mistake Hunter (5) |

Levels 8 and 9 are labelled "UC IC" in the app's templates; the structure puts them in UC C,
so that is read as a typo — not yet confirmed. **These descriptions are the definition.** A
checkable reading of them is in NOTES, Proposal 17. The user said it "wasn't wrong", but could
not frame the levels better than the descriptions above.

## Sources

- **Source Dump** — raw material, one title per source (a book, an article, a lecture). Under
  a title, each MM that the source informs gets a **Source & Cite** section with excerpts and
  links. An MM's **S&C** tab gathers every section written for it.
- **True Storage** — a storage is a **source**, not knowledge: a real place where material
  lives. Storages are tagged to the Source Dump sections they relate to.
- **A text's file** (confirmed 2026-11-14). An MM's S&C is the source of material the user
  uses. Its **links** navigate on their own; its **texts** mostly come from **files**, so each
  text block is connected to the file it came from, and the connection works **both ways** —
  from the text to its file, and from a file to every text that uses it. **One file per text,
  but one file can serve many texts.** Opening it means the file, not a page in it ("just the
  file"). The user's words: "for the links I could easily navigate but for the text mostly it
  is files"; "exactly one but on the opposite files can be linked more than 1".
- **Canvas in FILES** (confirmed 2026-12-17). A Canvas is a notebook of individual lined
  A4 pages. The same writing tools belong on existing material. A native copy keeps
  every page, picture and mark editable. A PDF can show just the layers the author wants
  to share, for example a timetable and highlighted row with the handwritten answers
  left out. The regular pen has a fixed width.
- **For now, True Storage is SOURCE DUMP and FILES.** The user, 2026-11-14: "just for now in
  true storage tab SRCH and Multiverse serves no purpose". They were hidden, not deleted; whether
  storages themselves still have a role is open (NOTES, Proposal 22).

## The Schedule's four kinds of work

Confirmed 2026-10-14. A day's work comes in four kinds, and each Schedule day has one add button
per kind:

- ★ **Forced** — what the day imposes: day notes, deadlines and the **timetable** — the classes
  a pasted timetable or a hand-added block puts on a day. The timetable joined Forced on
  2026-10-15: its details live on ★ Forced's Timetable tab, and each class is a block that can be
  changed, given notes and removed from a day like any other.
- ● **Learn** — mind maps to study and MGs to practise. What a milestone still needs comes first:
  - the MG of a Procedural mind map whose MG level is below the level that day's milestone asks
    for;
  - a Declarative or Integrated mind map short of its milestone,
  - the SIR reviews due that day.

  "That day's milestone" is the one whose dates cover the day. Example: Guitar at level 3, with
  Chapter one asking for 5, is highlighted on every day of Chapter one until a Kolb records level
  5.
- ▲ **Chosen** — the to-do the user picked: goal tasks, routine tasks and milestone tasks.
- ■ **Core Routine** — the supporting actions.

The app works this way since 2026-10-14 (README, "Schedule and supporting actions").

**The page's tabs are the Schedule and these four kinds, in the buttons' order** (confirmed
2026-11-15): "I want the tabs to be schedule and other 4 main addings". Each tab holds what its
button picks from:

| Tab | Kind | Holds |
|---|---|---|
| **SCHEDULE** | — | the hour timeline alone, by week or by day |
| 1 ★ **CALENDAR** | Forced — "pretty much events that happens in a day scale" | the month calendar, which was a view inside the Schedule tab |
| 2 ● **LEARN** | Learn | **MIND MAPS** and **MG** |
| 3 ▲ **PROJECT** | Chosen | **PROGRESSION**, **MILESTONES** and **QUEST** |
| 4 ■ **ACTIONS** | Core Routine | the supporting actions |

- **PROGRESSION is an overview, not the goal tree.** The user: "DON'T show the full goal and sub
  goal and details INSTEAD … just laid every ULT goal in vertical and show ONLY SUBGOALS under
  them (with progression chart) — in each subgoal clicking them would lead to project in DOC". A
  goal is read in full, and edited, on its page in Documentations → Projects.
- **MIND MAPS is ● Learn's list.** The user: "keep the KS03 stage but rearrange it to fit the one
  in circle learn add button in schedule … put all MM in one list and order by KS03 and
  highlight by SIR or milestone day". One list, every mind map once, with its phase; what a
  milestone still asks for today first, then the SIR reviews due today, then the rest by phase.

The app works this way since 2026-11-15, with one gap: the goal tree the page used to open on is
hidden rather than gone, because four edits exist only there (NOTES).

**Each button ADDS its kind of work to the day** (confirmed 2026-10-21). ★ Forced works the way the
other three do: a day note or a deadline is on the hour grid only once it is picked there, and each
pick puts one block on that day — a normal block, ticked when that session is done — so a deadline
can be given several prep sessions. A deadline picked on a day it does not warn on yet makes that
day one of its caution days. Until 2026-10-21 every note and deadline had a block by itself, and
★ Forced's own buttons (`＋`, `remove from schedule`, `＋ add block back`) were the user's complaint:
they did not mean anything as "adding".

**A note or deadline can be dissected into sub-tasks — its child tasks — and the original is not
gone** (confirmed 2026-10-21 / 22): "make the original one the parent and make the ones that I name
all as child", and, correcting a build that hid the original behind them, "when I dissect it it'll
become like a child task to the original task (the original is not gone)". Dissecting is breaking
one piece of work into named steps, not renaming it. It happens in ★ Forced, where work is put on a
day: a sub-task waits off the schedule until it is put on a day, it is on one day only, and the
original is done when all its sub-tasks are.

## Not covered yet

**The theory of how learning works**, which the system is built on. It comes from the user's
program, **iCanStudy**, and the user will explain it (noted 2026-10-19). Take it from them; do
not fill the gaps from general knowledge of the program. The parts below probably rest on it.

The Schedule page's ▲ PROJECT (goals, milestones, quests), the rest of the Schedule, Documentations (beyond the
Events / Projects words above), Home, and where the Journal sits in the learning loop.
