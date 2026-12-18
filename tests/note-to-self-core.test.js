/* ── tests/note-to-self-core.test.js ───────────────────────────────────────
   Offline cover for note-to-self-core.js — what the Note to self pop-up holds,
   and the one Quest renderer Home's panel and the pop-up share.

       node --test tests/note-to-self-core.test.js

   SWEPT under every timezone by tests/run.js, although the module itself holds
   no date code (the structural case below says so): three of its four ★ Forced
   lists come from calendar-core.js's buildDaySchedule, which is swept because
   it turns days into weekdays, and this suite runs it for real rather than
   against a stub. Cheap, and it means a local-day regression there cannot pass
   here by luck of the machine's zone.

   What is pinned, in order of how much it would cost to get wrong:

   1. questHtml with no options returns Home's markup BYTE FOR BYTE — pinned
      against a verbatim copy of the inline code it replaced in index.html.
      That is what makes moving it a refactor rather than a change.
   2. OVERDUE has one definition: due day before today, not ticked, read
      through TrackCalendar.dlDone. The due day itself is due, not overdue.
   3. The other three lists are buildDaySchedule's, so the caution rule (the
      chosen days, the legacy startDate span, the tick suppressing it) is the
      calendar's and is merely observed here.
   4. Every value reaching markup is escaped, and every row is a link: a
      deadline to its DUE day, a day note to today, a quest to the Quest tab.

   5. IN PRO (2026-11-11): the mind maps whose `unclear` flag is on, in stored
      order; ONE block that holds no row until it is open; each row a link to
      its mind map in the Knowledge Record.

   Fixtures are synthetic, always (AGENTS.md, "Preserve old data").
*/
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Page order, as every page loads them. runInThisContext so arrays built here
// pass the modules' Array.isArray (see quest-core.test.js).
globalThis.window = globalThis;
for (const file of ['schema.js', 'milestone-core.js', 'calendar-core.js', 'quest-core.js', 'note-to-self-core.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'scripts', file), 'utf8'), { filename: file });
}
const M = globalThis.TrackNoteToSelf;
const Q = globalThis.TrackQuest;
const SRC = path.join(__dirname, '..', 'scripts', 'note-to-self-core.js');
const TZ = process.env.TZ || '(system default)';

// ── fixtures ───────────────────────────────────────────────────────────────

const node = (id, over = {}) => Object.assign({
  id, title: id, children: [], completed: false, createdAt: 1, scheduledDate: null,
  toLearn: [], mmTargets: {}, milestones: []
}, over);

// Mind-map ids are NUMBERS in real data (sir-ks02.html's nid()); goal ids are
// strings. A string-only fixture would hide a whole class of bug.
const MMS = [{ id: 10, name: 'Harmony', parentIds: [] }, { id: 11, name: 'Rhythm', parentIds: [10] }];

const QUEST_TREE = () => [
  node('root', {
    title: 'Guitar', toLearn: [10, 11, 99], questLearn: [10, 99], starLearn: [10],
    children: [
      node('t1', { title: 'Travis picking', quest: true, star: true }),
      node('t2', { title: 'Thumb independence', quest: true, completed: true }),
      node('r1', { title: 'Daily warmup', quest: true, taskType: 'routine' }),
      node('t3', { title: 'Not a quest' }),
      node('sg', { title: 'Theory', isSubGoal: true, quest: true, star: true, children: [
        node('s1', { title: 'Modes', quest: true }),
        node('s2', { title: 'Cadences', quest: true })
      ] })
    ]
  }),
  node('other', { title: 'Questless goal', children: [node('t9', { title: 'nope' })] })
];

const slotWith = over => Object.assign({
  id: 'slot-1', goals: [], mms: MMS, deadlines: [], calendarNotes: [],
  sessions: [], saActions: [], saEntries: [], mmEntries: [], mgSchedule: {}, mgChanges: [],
  refSchedules: []
}, over);

const dl = (id, date, over = {}) => Object.assign({ id, date, title: 'Deadline ' + id, time: '17:00' }, over);
const note = (id, date, over = {}) => Object.assign({ id, date, title: 'Day note ' + id }, over);

/* VERBATIM copy of index.html's renderQuests row-building, as it stood before
   it moved into note-to-self-core.js (HEAD a883f1d). Only the wrapper is new:
   the inline code wrote straight into two innerHTMLs, so it returns them. */
function homeOld(slot, ticks) {
  const out = {};
  const mms = slot.mms || [];
  const tree = TrackQuest.questTree(slot.goals || [], mms);
  const rollup = TrackQuest.starRollup(slot.goals || [], mms);

        const esc = s => String(s == null ? '' : s)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');

        out.starred = rollup.length ? (
          '<div class="quest-section-label">★ Starred</div>' +
          rollup.map(row => '<div class="quest-star-row" data-quest-star-row="' +
            esc(row.kind === 'learn' ? row.node.id + ':' + row.mmId : row.node.id) + '">' +
            '<span class="quest-star">★</span><span class="quest-title">' +
            esc(row.kind === 'learn'
              ? (row.mm ? row.mm.name : 'mind map removed')
              : (row.node.title || 'Untitled')) + '</span>' +
            (row.count > 1
              ? '<span class="quest-count" data-quest-star-count="' + esc(row.node.id) + '">' +
                row.count + ' quests</span>'
              : '') +
            (row.kind === 'learn' ? '<span class="quest-kind">to learn</span>' : '') +
            '</div>').join('')
        ) : '';

        function rowsFor(entry) {
          const n = entry.node;
          const routine = n.taskType === 'routine';
          const done = routine ? ticks.indexOf(n.id) >= 0 : !!n.completed;
          const kind = n.isSubGoal ? 'sub-goal'
            : (n.children || []).length ? 'goal'
            : routine ? 'routine' : 'task';
          let html = '<div class="quest-row' + (entry.quest ? '' : ' is-context') +
            (done ? ' is-done' : '') + '" data-quest-row="' + esc(n.id) +
            '" style="--depth:' + entry.depth + '">' +
            '<span class="quest-mark">' + (entry.quest ? (done ? '✓' : '·') : '') + '</span>' +
            '<span class="quest-title">' + esc(n.title || 'Untitled') + '</span>' +
            (entry.star ? '<span class="quest-star">★</span>' : '') +
            '<span class="quest-kind">' + kind + '</span></div>';
          html += entry.learn.map(row =>
            '<div class="quest-row is-learn" data-quest-learn-row="' +
            esc(n.id + ':' + row.mmId) + '" style="--depth:' + (entry.depth + 1) + '">' +
            '<span class="quest-mark"></span><span class="quest-title">' +
            esc(row.mm ? row.mm.name : 'mind map removed') + '</span>' +
            (row.star ? '<span class="quest-star">★</span>' : '') +
            '<span class="quest-kind">to learn</span></div>').join('');
          return html + entry.children.map(rowsFor).join('');
        }

        out.list = tree.length ? tree.map(rowsFor).join('') : '';
  return out;
}

// ── module surface ─────────────────────────────────────────────────────────

test('module surface', () => {
  assert.ok(M, 'note-to-self-core.js published window.TrackNoteToSelf under TZ=' + TZ);
  assert.deepEqual(Object.keys(M).sort(), [
    'QUEST_HREF', 'activeMilestones', 'milestoneHref', 'milestonesHtml', 'dayHref', 'dlHref', 'esc', 'forcedCount', 'forcedFor', 'forcedHtml',
    'inProHtml', 'inProMms', 'mmHref', 'mmKindLabel', 'overdueDeadlines', 'questHtml', 'shortDay',
    'sirHtml', 'sirReviews'
  ].sort());
  assert.equal(M.QUEST_HREF, 'progress.html#quest');
});

test('the module constructs no Date: "today" is a parameter', () => {
  // Comments stripped first — this file explains in prose why it holds no
  // date code, and a check that read the prose would fail on the explanation.
  const src = fs.readFileSync(SRC, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
  assert.equal(/new Date|Date\.now|getDay\(|getDate\(|toISOString|getTimezoneOffset|toDateStr/.test(src), false,
    'note-to-self-core.js must hold no date code — the widget computes today');
  assert.equal(/localStorage|setItem|saveDB/.test(src), false, 'and it writes nothing anywhere');
});

// ── 1. the Quest renderer is Home's, byte for byte ──────────────────────────

test('questHtml with no options is byte-identical to the inline Home code it replaced', () => {
  const cases = [
    ['the quest tree, numeric mind maps, a removed one, a starred sub-goal', slotWith({ goals: QUEST_TREE() }), []],
    ['a routine ticked today', slotWith({ goals: QUEST_TREE() }), ['r1']],
    ['no quests at all', slotWith({ goals: [node('g', { children: [node('x')] })] }), []],
    ['no goals key', slotWith({ goals: undefined }), []],
    ['markup in titles', slotWith({ goals: [node('<b>', { title: '<img src=x onerror=1>', quest: true, star: true,
      children: [node('q"&', { title: 'He said "hi" & <b>bold</b>', quest: true })] })] }), []],
    ['an arranged group', slotWith({ goals: [node('root', { quest: true, children: [
      node('a', { quest: true, questOrder: 1 }), node('b', { quest: true, questOrder: 0 })] })] }), []]
  ];
  for (const [name, slot, ticks] of cases) {
    const got = M.questHtml(slot, ticks);
    const want = homeOld(slot, ticks);
    assert.equal(got.starred, want.starred, name + ': the starred rows');
    assert.equal(got.list, want.list, name + ': the quest rows');
  }
  // …and the fixture really exercises what it claims to.
  const full = M.questHtml(slotWith({ goals: QUEST_TREE() }), ['r1']);
  assert.match(full.list, /data-quest-learn-row="root:99"[^>]*>.*mind map removed/);
  assert.match(full.starred, /data-quest-star-count="sg">3 quests</);
  assert.match(full.list, /quest-row is-done" data-quest-row="r1"/);
});

test('questHtml for the pop-up: every row is a link, and no row answers to Home\'s hooks', () => {
  const got = M.questHtml(slotWith({ goals: QUEST_TREE() }), [], { hook: 'nts-quest', href: M.QUEST_HREF });
  const html = got.starred + got.list;
  assert.equal(/data-quest-/.test(html), false, 'a [data-quest-row] selector never finds a pop-up row');
  assert.equal(/<div class="quest-(row|star-row)/.test(html), false, 'no row is a div');
  const rows = html.match(/<a class="quest-(?:row|star-row)[^"]*" href="progress\.html#quest" data-nts-quest-[a-z-]+="[^"]*"/g) || [];
  // 5 tree rows (root, t1, t2, r1, sg, s1, s2 = 7) + 2 learn rows + 3 starred.
  assert.equal(rows.length, 7 + 2 + 3, 'every quest row, learn row and starred row links to the Quest tab');
  assert.match(html, /data-nts-quest-star-count="sg"/);
});

test('questHtml is total', () => {
  for (const slot of [null, undefined, 42, 'x', [], {}]) {
    assert.deepEqual(M.questHtml(slot, null), { starred: '', list: '' }, String(slot));
  }
  assert.doesNotThrow(() => M.questHtml(slotWith({ goals: QUEST_TREE() }), 'not a list'));
});

// ── 2. overdue ──────────────────────────────────────────────────────────────

test('overdue: a due day before today, not ticked — oldest first', () => {
  const list = [
    dl('future', '2026-11-20'),
    dl('today', '2026-11-08'),
    dl('late2', '2026-11-03', { time: '09:00' }),
    dl('ticked', '2026-11-01', { done: true }),
    dl('late1', '2026-10-30'),
    dl('late2b', '2026-11-03', { time: '08:00' }),
    dl('legacy', '2026-11-05', { startDate: '2026-11-01' }),
    dl('truthy', '2026-11-02', { done: 'yes' }),
    dl('falsy', '2026-11-04', { done: false }),
    dl('baddate', '2026/11/01'), dl('nodate', undefined), null, 42, 'x'
  ];
  assert.deepEqual(M.overdueDeadlines(list, '2026-11-08').map(d => d.id),
    ['late1', 'late2b', 'late2', 'falsy', 'legacy'],
    'today is DUE, not overdue; ticked (any truthy done) is never overdue; a day that is not a day is never late');
  assert.deepEqual(M.overdueDeadlines(list, '2026-11-08').map(d => d.id),
    M.overdueDeadlines(list.slice().reverse(), '2026-11-08').map(d => d.id), 'order does not depend on storage order');
});

test('overdue moves with the day it is asked about', () => {
  const list = [dl('a', '2026-12-31')];
  assert.deepEqual(M.overdueDeadlines(list, '2026-12-31'), [], 'on its due day it is due');
  assert.deepEqual(M.overdueDeadlines(list, '2027-01-01').map(d => d.id), ['a'], 'the next day — across a year — it is late');
});

test('overdue is total', () => {
  for (const v of [null, undefined, 42, 'x', {}]) assert.deepEqual(M.overdueDeadlines(v, '2026-11-08'), []);
  assert.deepEqual(M.overdueDeadlines([dl('a', '2026-01-01')], 'today'), [], 'a today that is not a day finds nothing');
  assert.deepEqual(M.overdueDeadlines([dl('a', '2026-01-01')], undefined), []);
});

// ── 3. the other three lists are the calendar's ─────────────────────────────

test('forcedFor: due today, caution today, today\'s day notes — and overdue', () => {
  const slot = slotWith({
    deadlines: [
      dl('due', '2026-11-08', { time: '14:00' }),
      dl('dueDone', '2026-11-08', { time: '09:00', done: true }),
      dl('chosen', '2026-11-12', { cautionDates: ['2026-11-06', '2026-11-08'] }),
      dl('notToday', '2026-11-12', { cautionDates: ['2026-11-09'] }),
      dl('tickedRunup', '2026-11-12', { cautionDates: ['2026-11-08'], done: true }),
      dl('legacy', '2026-11-10', { startDate: '2026-11-07' }),
      dl('late', '2026-11-01')
    ],
    calendarNotes: [
      note('n1', '2026-11-08', { time: '09:00' }),
      note('n2', '2026-11-08'),
      note('n3', '2026-11-09')
    ]
  });
  const f = M.forcedFor(slot, '2026-11-08');
  assert.deepEqual(f.overdue.map(d => d.id), ['late']);
  assert.deepEqual(f.due.map(d => d.id), ['dueDone', 'due'], 'buildDaySchedule\'s list: a ticked deadline keeps its due day, by time');
  assert.deepEqual(f.caution.map(d => d.id).sort(), ['chosen', 'legacy'],
    'a chosen caution day and a legacy startDate span; a ticked run-up does not warn');
  assert.deepEqual(f.notes.map(n => n.id), ['n1', 'n2'], 'timed and untimed, today only');
  assert.equal(M.forcedCount(f), 1 + 2 + 2 + 2);
});

test('forcedFor: the same deadline is caution on one day and due on another', () => {
  const slot = slotWith({ deadlines: [dl('d', '2026-11-12', { cautionDates: ['2026-11-10'] })] });
  assert.deepEqual(M.forcedFor(slot, '2026-11-10').caution.map(d => d.id), ['d']);
  assert.deepEqual(M.forcedFor(slot, '2026-11-10').due, []);
  assert.deepEqual(M.forcedFor(slot, '2026-11-12').due.map(d => d.id), ['d']);
  assert.deepEqual(M.forcedFor(slot, '2026-11-12').caution, [], 'the due day is never also a caution day');
  assert.deepEqual(M.forcedFor(slot, '2026-11-13').overdue.map(d => d.id), ['d']);
});

test('forcedFor is total', () => {
  const empty = { overdue: [], due: [], caution: [], notes: [] };
  for (const slot of [null, undefined, 42, [], 'x']) assert.deepEqual(M.forcedFor(slot, '2026-11-08'), empty);
  assert.deepEqual(M.forcedFor(slotWith({}), 'not a day'), empty);
  assert.deepEqual(M.forcedFor(slotWith({ deadlines: [null] }), '2026-11-08'), empty,
    'a list the calendar cannot read is empty, never a throw');
  assert.equal(M.forcedCount(null), 0);
});

// ── 4. the rows: links, order and escaping ──────────────────────────────────

test('forcedHtml: most urgent first, every row a link to where it is edited', () => {
  const f = {
    overdue: [dl('o', '2026-11-01')],
    due: [dl('d', '2026-11-08', { time: '14:00' }), dl('dd', '2026-11-08', { done: true })],
    caution: [dl('c', '2026-11-12')],
    notes: [note('n', '2026-11-08', { time: '09:00' }), note('u', '2026-11-08', { time: '' })]
  };
  const html = M.forcedHtml(f, '2026-11-08', { dayLabel: ds => 'L(' + ds + ')' });
  const order = (html.match(/data-nts-[a-z]+="[^"]*"/g) || []);
  assert.deepEqual(order, ['data-nts-overdue="o"', 'data-nts-due="d"', 'data-nts-due="dd"',
    'data-nts-caution="c"', 'data-nts-note="n"', 'data-nts-note="u"']);
  assert.match(html, /href="progress\.html\?date=2026-11-01&amp;dl=o#schedule" data-nts-overdue="o"/);
  assert.match(html, /href="progress\.html\?date=2026-11-12&amp;dl=c#schedule" data-nts-caution="c"/,
    'a caution row opens its DUE day, never the caution day it sits on');
  assert.match(html, /href="progress\.html\?date=2026-11-08#schedule" data-nts-note="n"/, 'a day note opens today');
  assert.match(html, /is-due is-done" href="[^"]*" data-nts-due="dd"/, 'a ticked due deadline is drawn done');
  assert.match(html, /overdue · due 01\/11/);
  assert.match(html, /caution · due 12\/11/);
  assert.match(html, /title="Caution — due L\(2026-11-12\) at 17:00/, 'the tooltip names the day in full');
  assert.match(html, /<span class="nts-time">09:00<\/span><span class="nts-title">Day note n</);
  assert.equal(/data-nts-note="u"[^>]*><span class="nts-mark"[^>]*>[^<]*<\/span><span class="nts-time">/.test(html), false,
    'an untimed note shows no time');
  assert.equal(M.forcedHtml({ overdue: [], due: [], caution: [], notes: [] }, '2026-11-08'), '', 'nothing → empty string');
  assert.equal(M.forcedHtml(null, '2026-11-08'), '');
});

test('forcedHtml: a title, a detail and an id are TEXT, never markup', () => {
  const evil = '<img src=x onerror="window.__p=1">';
  const html = M.forcedHtml({
    overdue: [], caution: [],
    due: [dl('"><b>', '2026-11-08', { title: evil, detail: '</a><i>' })],
    notes: [note('n', '2026-11-08', { title: '', detail: 'A & "B" <c>' })]
  }, '2026-11-08');
  assert.equal(/<img|<b>|<i>|<c>/.test(html), false, 'no element smuggled in through any value');
  assert.match(html, /&lt;img src=x onerror=&quot;window.__p=1&quot;&gt;/);
  assert.match(html, /dl=%22%3E%3Cb%3E#schedule/, 'the id is URL-encoded inside the link');
  assert.match(html, /<span class="nts-title">A &amp; &quot;B&quot; &lt;c&gt;<\/span>/, 'a note with no title falls back to its detail');
});

test('shortDay shows the year only when it is not today\'s', () => {
  assert.equal(M.shortDay('2026-11-12', '2026-11-08'), '12/11');
  assert.equal(M.shortDay('2025-12-30', '2026-01-02'), '30/12/2025');
  assert.equal(M.shortDay('nope', '2026-11-08'), 'nope');
});

// ── milestones whose period covers today ───────────────────────────────────

function milestoneSlot() {
  const ms = (id, startDate, endDate) => ({ id, title: id, startDate, endDate });
  return slotWith({ goals: [node('g &/"', { title: 'Goal', milestones: [
    ms('open', '2026-11-01', '2026-11-30'), ms('done', '2026-11-01', '2026-11-08'),
    ms('empty', '2026-11-08', '2026-11-08'), ms('late', '2026-11-01', '2026-11-07'),
    ms('next', '2026-11-09', '2026-11-10')
  ], children: ['open', 'done', 'late', 'next'].map(id => node('b-' + id, {
    taskType: 'milestone', milestoneId: id, children: [node('t-' + id, { completed: id === 'done' })]
  })) })] });
}

test('activeMilestones reads covering periods, including done and empty; no overdue or upcoming rows', () => {
  const slot = milestoneSlot(), before = JSON.stringify(slot);
  assert.deepEqual(M.activeMilestones(slot, '2026-11-08').map(st => st.milestoneId), ['done', 'empty', 'open']);
  assert.equal(JSON.stringify(slot), before, 'the slot stays byte-identical');
});

test('activeMilestones uses live sessions and the shared report and covering reader', () => {
  const shared = globalThis.TrackMilestone, slot = milestoneSlot();
  slot.mms = [{ id: 10, type: '1', ksStage: 'sir' }, { id: 11, type: '2', ksStage: 'sir' }];
  slot.sessions = [{ mmId: 10, done: true }, { mmId: 11, done: true }];
  slot.goals[0].toLearn = [10, 11];
  slot.goals[0].mmTargets = { 10: { milestones: [{ milestoneId: 'empty', stage: 'sir1' }] },
    11: { milestones: [{ milestoneId: 'empty', level: 5 }] } };
  const calls = [];
  let countedSessions;
  globalThis.TrackMilestone = { ...shared,
    liveSessions(sessions, mms) { calls.push('live'); return shared.liveSessions(sessions, mms); },
    sirDoneMap(sessions) { countedSessions = sessions; calls.push('sir'); return shared.sirDoneMap(sessions); },
    report(goals, mms, sir, today) { calls.push('report'); return shared.report(goals, mms, sir, today); },
    coveringOn(rep, today) { calls.push('cover'); return shared.coveringOn(rep, today); }
  };
  try {
    const out = M.activeMilestones(slot, '2026-11-08');
    assert.deepEqual(countedSessions, [slot.sessions[0]], 'only live sessions reach the counter');
    assert.deepEqual(calls, ['live', 'sir', 'report', 'cover']);
    assert.equal(out[1].learn.met, 1, 'Declarative SIR waypoint reached');
    assert.deepEqual(out[1].learn.open, [11], 'Procedural level still owed');
  } finally { globalThis.TrackMilestone = shared; }
});

test('activeMilestones is total on wrong slots, non-days and a missing dependency', () => {
  for (const v of [null, undefined, 42, 'x', [], {}, { goals: 42, sessions: 'x', mms: {} },
    { goals: [null, 2, [], { milestones: [null, []], children: 'x' }] }]) {
    assert.deepEqual(M.activeMilestones(v, '2026-11-08'), []);
  }
  for (const day of [null, undefined, 42, [], {}, '', '2026-02-30', '2026-11-8']) {
    assert.deepEqual(M.activeMilestones(milestoneSlot(), day), []);
  }
  const shared = globalThis.TrackMilestone;
  try {
    globalThis.TrackMilestone = null;
    assert.deepEqual(M.activeMilestones(milestoneSlot(), '2026-11-08'), []);
    globalThis.TrackMilestone = {};
    assert.deepEqual(M.activeMilestones(milestoneSlot(), '2026-11-08'), []);
  } finally { globalThis.TrackMilestone = shared; }
});

test('milestonesHtml links each supplied status to its owner, with private hooks, dates and shared work wording', () => {
  const list = M.activeMilestones(milestoneSlot(), '2026-11-08');
  list[1].title = '  '; list[1].ownerTitle = '  ';
  const html = M.milestonesHtml(list, '2026-11-08');
  assert.deepEqual(html.match(/data-nts-ms="[^"]*"/g), list.map(st => 'data-nts-ms="' + M.esc(st.key) + '"'));
  assert.equal(M.milestoneHref(list[0]), 'documentations.html?goal=g%20%26%2F%22');
  assert.equal((html.match(/href="documentations.html\?goal=g%20%26%2F%22"/g) || []).length, 3);
  assert.match(html, /^<a class="nts-ms is-done"/);
  assert.equal((html.match(/is-done/g) || []).length, 1);
  assert.match(html, /<span class="nts-ms-meta">ends today · done<\/span>/);
  assert.match(html, /<span class="nts-ms-title">Milestone<\/span><span class="nts-ms-meta">ends today · no work attached<\/span>/);
  assert.match(html, /<span class="nts-ms-goal">Goal<\/span><span class="nts-ms-meta">ends 30\/11 · 1 task left<\/span>/);
  assert.deepEqual([...html.matchAll(/\s(data-[\w-]+)=/g)].map(m => m[1]), ['data-nts-ms', 'data-nts-ms', 'data-nts-ms']);
  assert.doesNotMatch(html, /<button|<input|data-quest|data-milestone/);
  assert.match(M.milestonesHtml([{ ...list[2], endDate: '2027-01-01' }], '2026-11-08'), /ends 01\/01\/2027/);
});

test('milestonesHtml escapes titles, goal names, keys, tooltips and meta; blank input draws nothing', () => {
  const st = M.activeMilestones(milestoneSlot(), '2026-11-08')[0];
  const evil = '<img src=x onerror="bad"> &';
  const html = M.milestonesHtml([{ ...st, title: evil, ownerTitle: evil, key: evil, ownerId: evil, endDate: evil }], '2026-11-08');
  assert.doesNotMatch(html, /<img|onerror="bad"/);
  for (const cls of ['title', 'goal']) assert.ok(html.includes('<span class="nts-ms-' + cls + '">' + M.esc(evil) + '</span>'));
  assert.ok(html.includes('data-nts-ms="' + M.esc(evil) + '"'));
  assert.ok(html.includes('href="' + M.esc(M.milestoneHref({ ownerId: evil })) + '"'));
  assert.ok(html.includes('title="ends ' + M.esc(evil)));
  assert.ok(html.includes('<span class="nts-ms-meta">ends ' + M.esc(evil)));
  for (const list of [[], null, undefined, 42, {}, [null, 42, []]]) assert.equal(M.milestonesHtml(list, '2026-11-08'), '');
});

// ── 5. IN PRO: one block, shut until asked ──────────────────────────────────

const mm = (id, name, over = {}) => Object.assign({ id, name, type: '1', parentIds: [] }, over);

test('inProMms: the mind maps whose IN PRO switch is on, in stored order', () => {
  const mms = [
    mm(12, 'Zeta', { unclear: true }),
    mm(10, 'Alpha'),
    mm(11, 'Beta', { unclear: false }),
    mm(13, 'Gamma', { unclear: true, type: '2' }),
    mm(14, 'Truthy', { unclear: 1 }),
    mm(15, 'Null', { unclear: null }),
    null, 42, 'x', [true]
  ];
  assert.deepEqual(M.inProMms(slotWith({ mms })).map(m => m.id), [12, 13, 14],
    'on is any truthy `unclear` (the toggle writes !m.unclear); absent, false and null are off; stored order, not by name');
  assert.equal(M.inProMms(slotWith({ mms }))[0], mms[0], 'the stored records themselves — nothing is copied or rebuilt');
});

test('inProMms is total', () => {
  for (const slot of [null, undefined, 42, 'x', [], {}, { mms: null }, { mms: 'x' }, { mms: { unclear: true } }]) {
    assert.deepEqual(M.inProMms(slot), [], JSON.stringify(slot));
  }
});

test('inProHtml: shut, it is ONE button with the count and holds no row at all', () => {
  const list = [mm(12, 'Zeta', { unclear: true }), mm(13, 'Gamma', { unclear: true, type: '2' })];
  const html = M.inProHtml(list, false);
  assert.equal(/data-nts-inpro="/.test(html), false, 'a shut block draws no mind map');
  assert.equal(/Zeta|Gamma|nts-inpro-list/.test(html), false, 'not even hidden');
  assert.equal((html.match(/<button /g) || []).length, 1, 'one control');
  assert.match(html, /^<button type="button" class="nts-inpro-toggle" data-nts-inpro-toggle="1" aria-expanded="false" title=/);
  assert.match(html, /data-nts-inpro-count="2">2 mind maps</);
  assert.match(html, />IN PRO</);
  assert.equal(M.inProHtml(list), html, 'shut is the default');
  assert.match(M.inProHtml([list[0]], false), /data-nts-inpro-count="1">1 mind map</, 'one is singular');
});

test('inProHtml: open, every mind map is a link into the Knowledge Record', () => {
  const list = [mm(12, 'Zeta', { unclear: true }), mm(13, 'Gamma', { unclear: true, type: '2' }),
    mm('a b&c', '', { unclear: true, type: 'anchor' })];
  const html = M.inProHtml(list, true);
  assert.deepEqual(html.match(/data-nts-inpro="[^"]*"/g),
    ['data-nts-inpro="12"', 'data-nts-inpro="13"', 'data-nts-inpro="a b&amp;c"'], 'in the order given');
  assert.match(html, /aria-expanded="true" aria-controls="nts-inpro-list"/);
  assert.match(html, /<a class="nts-row is-inpro" href="sir-ks02\.html\?mm=12" data-nts-inpro="12"/);
  assert.match(html, /href="sir-ks02\.html\?mm=a%20b%26c"/, 'the id is URL-encoded inside the link');
  assert.match(html, /<span class="nts-title">Zeta<\/span><span class="nts-meta">Declarative</);
  assert.match(html, /<span class="nts-title">Gamma<\/span><span class="nts-meta">Procedural</);
  assert.match(html, /<span class="nts-title">Untitled<\/span><span class="nts-meta">Anchor</, 'a nameless one still has a row to click');
  assert.equal(M.mmHref(mm(12, 'Zeta')), 'sir-ks02.html?mm=12');
});

test('inProHtml: nothing in progress is one muted line and no control', () => {
  for (const v of [[], null, undefined, 42, 'x', {}, [null, 7]]) {
    const html = M.inProHtml(v, true);
    assert.equal(html, '<p class="nts-empty" data-nts-inpro-empty="1">No mind map in progress.</p>', JSON.stringify(v));
  }
});

test('inProHtml: a name, a kind and an id are TEXT, never markup', () => {
  const evil = '<img src=x onerror="window.__p=1">';
  const html = M.inProHtml([mm('"><b>', evil, { unclear: true, type: '</a><i>' })], true);
  assert.equal(/<img|<b>|<i>/.test(html), false, 'no element smuggled in through any value');
  assert.match(html, /<span class="nts-title">&lt;img src=x onerror=&quot;window.__p=1&quot;&gt;<\/span>/);
  assert.match(html, /mm=%22%3E%3Cb%3E"/);
});

test('mmKindLabel names a kind exactly as the Knowledge Record does', () => {
  // The label is a TWIN of mmTypeLabel in sir-ks02.html's inline code, which
  // cannot be loaded here. Its one line is read from the page and evaluated,
  // so a kind renamed there fails here instead of drifting.
  const page = fs.readFileSync(path.join(__dirname, '..', 'sir-ks02.html'), 'utf8');
  const line = page.match(/const mmTypeLabel = (t => [^\n]*;)\n/);
  assert.ok(line, 'sir-ks02.html still defines mmTypeLabel on one line');
  const pageLabel = vm.runInThisContext('(' + line[1].replace(/;$/, '') + ')');
  assert.equal(M.mmKindLabel('integrated'), 'Integrated');
  for (const t of ['anchor', '1', '2', 'integrated', 'x', '', null, undefined, 2]) {
    assert.equal(M.mmKindLabel(t), pageLabel(t), 'kind ' + JSON.stringify(t));
  }
  assert.equal(M.mmKindLabel('2'), 'Procedural');
});

// ── SIR reviews due today or missed (2026-11-30) ────────────────────────────

// A Declarative mind map is type '1', a Procedural one '2'. Ids are NUMBERS.
const SIR_MMS = () => [
  { id: 20, name: 'Cells', type: '1', ksStage: 'sir' },
  { id: 21, name: 'Enzymes', type: '1', ksStage: 'sir' },
  { id: 22, name: 'Guitar', type: '2', ksStage: 'sir' },      // Procedural: no SIR
  { id: 23, name: 'Genetics', type: '1', ksStage: 'sir' },
  { id: 24, name: 'Ecology', type: '1', ksStage: 'sir' }
];
const ses = (id, mmId, date, repIndex, over = {}) =>
  Object.assign({ id, mmId, date, repIndex, done: false, skipped: false }, over);

test('sirReviews: per mind map, its earliest open review when it is today or earlier — missed first, oldest first', () => {
  const T = '2026-11-30';
  const slot = slotWith({ mms: SIR_MMS(), sessions: [
    // Cells: T1 done, T2 missed on the 27th, T3 also past — ONE row, for T2
    ses(1, 20, '2026-11-25', 0, { done: true, finishDate: '2026-11-25' }),
    ses(2, 20, '2026-11-27', 1), ses(3, 20, '2026-11-29', 2), ses(4, 20, '2026-12-07', 3),
    // Enzymes: T1 due today
    ses(5, 21, '2026-11-30', 0), ses(6, 21, '2026-12-02', 1),
    // Guitar is Procedural: a stored, open, past session is due NOWHERE
    ses(7, 22, '2026-11-20', 0),
    // Genetics: T2 skipped, T3 tomorrow — nothing yet
    ses(8, 23, '2026-11-28', 1, { skipped: true }), ses(9, 23, '2026-12-01', 2),
    // Ecology: missed on the 20th — older, so first
    ses(10, 24, '2026-11-20', 0),
    // a session whose mind map is gone
    ses(11, 99, '2026-11-01', 0)
  ] });
  const rows = M.sirReviews(slot, T);
  assert.deepEqual(rows.map(r => [r.mm.id, r.date, r.rep, r.missed]), [
    [24, '2026-11-20', 0, true],
    [20, '2026-11-27', 1, true],
    [21, '2026-11-30', 0, false]
  ]);
  assert.equal(rows[1].session.id, 2, 'the row carries its session');
});

test('sirReviews: a done or skipped review is not open; a future one is not due', () => {
  const T = '2026-11-30';
  const mms = SIR_MMS();
  assert.deepEqual(M.sirReviews(slotWith({ mms, sessions: [ses(1, 20, T, 0, { done: true })] }), T), [], 'done');
  assert.deepEqual(M.sirReviews(slotWith({ mms, sessions: [ses(1, 20, T, 0, { skipped: true })] }), T), [], 'skipped');
  assert.deepEqual(M.sirReviews(slotWith({ mms, sessions: [ses(1, 20, '2026-12-01', 0)] }), T), [], 'tomorrow');
  // the same session moves from due to missed as the day moves on
  const one = slotWith({ mms, sessions: [ses(1, 20, T, 0)] });
  assert.equal(M.sirReviews(one, T)[0].missed, false, 'due on its day');
  assert.equal(M.sirReviews(one, '2026-12-01')[0].missed, true, 'missed the day after');
  assert.deepEqual(M.sirReviews(one, '2026-11-29'), [], 'and nothing the day before');
});

test('sirReviews: the earliest open review wins by date, then by its place in the run; ties keep stored order', () => {
  const T = '2026-11-30';
  const slot = slotWith({ mms: SIR_MMS(), sessions: [
    ses(1, 21, T, 2), ses(2, 21, T, 1),           // same day: T2 before T3
    ses(3, 20, T, 0)                               // Cells is stored before Enzymes
  ] });
  assert.deepEqual(M.sirReviews(slot, T).map(r => [r.mm.id, r.rep]), [[20, 0], [21, 1]]);
});

test('sirReviews is total', () => {
  const T = '2026-11-30';
  for (const slot of [null, undefined, 42, 'x', [], {}, { mms: 'no' }, { mms: SIR_MMS(), sessions: 'no' },
    { mms: [null, 7], sessions: [null, 7, { mmId: 20 }] }]) {
    assert.deepEqual(M.sirReviews(slot, T), [], JSON.stringify(slot));
  }
  const ok = slotWith({ mms: SIR_MMS(), sessions: [ses(1, 20, T, 0)] });
  for (const d of [null, '', '30/11/2026', 20261130]) assert.deepEqual(M.sirReviews(ok, d), [], 'today ' + JSON.stringify(d));
  const held = globalThis.TrackMilestone;
  try { delete globalThis.TrackMilestone; assert.deepEqual(M.sirReviews(ok, T), [], 'without milestone-core.js'); }
  finally { globalThis.TrackMilestone = held; }
});

test('sirHtml: every row a link to its mind map in the Knowledge Record, with its review and its day', () => {
  const T = '2026-11-30';
  const slot = slotWith({ mms: SIR_MMS(), sessions: [ses(1, 24, '2026-11-20', 0), ses(2, 21, T, 2)] });
  const html = M.sirHtml(M.sirReviews(slot, T), T, { dayLabel: ds => 'DAY ' + ds });
  assert.deepEqual(html.match(/data-nts-sir="[^"]*"/g), ['data-nts-sir="24"', 'data-nts-sir="21"']);
  assert.match(html, /<a class="nts-row is-sir is-missed" href="sir-ks02\.html\?mm=24" data-nts-sir="24" title="Missed — this review was due DAY 2026-11-20\nOpen in the Knowledge Record">/);
  assert.match(html, /<span class="nts-title">Ecology<\/span><span class="nts-meta">T1 · missed · due 20\/11<\/span>/);
  assert.match(html, /<a class="nts-row is-sir" href="sir-ks02\.html\?mm=21" data-nts-sir="21" title="This review is due today\nOpen in the Knowledge Record">/);
  assert.match(html, /<span class="nts-title">Enzymes<\/span><span class="nts-meta">T3 · due today<\/span>/);
  assert.equal(M.sirHtml([], T), '');
  for (const v of [null, undefined, 42, 'x', {}, [null, 7, { mm: null }]]) assert.equal(M.sirHtml(v, T), '', JSON.stringify(v));
});

test('sirHtml: a name and an id are TEXT, never markup', () => {
  const evil = '<img src=x onerror="window.__p=1">';
  const html = M.sirHtml([{ mm: { id: '"><b>', name: evil }, date: '2026-11-29', rep: 4, missed: true }], '2026-11-30');
  assert.equal(/<img|<b>/.test(html), false);
  assert.match(html, /<span class="nts-title">&lt;img src=x onerror=&quot;window.__p=1&quot;&gt;<\/span>/);
  assert.match(html, /mm=%22%3E%3Cb%3E" data-nts-sir="&quot;&gt;&lt;b&gt;"/);
  assert.match(html, /T5 · missed · due 29\/11/);
});
