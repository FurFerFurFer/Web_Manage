/* ── tests/review-core.test.js ─────────────────────────────────────────────
   Offline cover for review-core.js (window.TrackReview): the level chart on
   the Schedule's ● LEARN → MG cards (#6) and Home's "This week" (#7), both
   asked for on 2026-11-30, and the one definition of an active day.

       node --test tests/review-core.test.js

   Run ONCE, not swept: the module holds no date code (a case below says so).
   The week's seven days and `today` are parameters.

   What is pinned, in order of how much it would cost to get wrong:

   1. activeDays returns what progress.html's computeLinActiveDays returned —
      against a verbatim copy of that function — so moving the streak's rule
      here changed no one's streak.
   2. The week counts each record by the day it is stored under, inside the
      seven days and nowhere else; missed means open, not skipped, due in the
      week and before today; a Procedural MM's sessions are not reviews.
   3. The chart draws a Kolb with no level as a gap that BREAKS the line,
      never as a zero, and draws nothing at all without one level.
   4. A milestone waypoint with no level is not drawn: a phase-only waypoint
      on a Procedural MM is no target (targetFor). The level check alone already
      leaves it out, so removing the targetFor call fails nothing here — it is
      called so the rule keeps one home, not because this suite could tell.

   Fixtures are synthetic, always (AGENTS.md, "Preserve old data").
*/
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

globalThis.window = globalThis;
for (const file of ['schema.js', 'milestone-core.js', 'kolb-core.js', 'notes-core.js', 'review-core.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'scripts', file), 'utf8'), { filename: file });
}
const R = globalThis.TrackReview;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'review-core.js'), 'utf8');

// Mind-map ids are NUMBERS in real data (sir-ks02.html's nid()).
const MMS = [
  { id: 1, name: 'Guitar', type: '2', rating: 4 },
  { id: 2, name: 'Harmony', type: '1', ksStage: '2' },
  { id: 3, name: 'Rhythm', type: '1' },
  { id: 4, name: 'Piano', type: '2' }
];
const WEEK = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'];
const TODAY = '2026-11-26';

const goal = (id, over = {}) => Object.assign({
  id, title: id, children: [], completed: false, createdAt: 1, scheduledDate: null,
  toLearn: [], mmTargets: {}, milestones: []
}, over);

const slotWith = over => Object.assign({
  id: 'slot-1', mms: MMS, goals: [], kolbs: [], mgChanges: [], sessions: [], linChanges: [], dateNotes: {}
}, over);

test('module surface, and no date code: the days are parameters', () => {
  assert.deepEqual(Object.keys(R).sort(),
    ['STAGES', 'activeDays', 'levelChart', 'levelHistory', 'levelOf', 'levelWaypoints', 'week']);
  assert.doesNotMatch(SRC, /new Date|Date\.now|getDay\(|toISOString|getTimezoneOffset/);
});

/* VERBATIM copy of progress.html's computeLinActiveDays as it stood before it
   became a delegate (HEAD c004703). */
function computeLinActiveDaysOld(linChanges) {
  const days = new Set();
  linChanges.forEach(lc => {
    // A revert is not progress, and neither is the S1 reset a new Kolb
    // gives a Procedural MM (`kolbReset`): both are logged, neither counts.
    if ((lc.items || []).some(it => it.change?.type !== 'stageRevert' && it.change?.type !== 'kolbReset'))
      days.add(lc.date);
  });
  return days;
}

test('activeDays is the old computeLinActiveDays, and skips a null entry instead of throwing', () => {
  const ch = (type) => ({ mmId: 1, change: { type } });
  const log = [
    { date: '2026-11-20', items: [ch('stageAdvance')] },
    { date: '2026-11-21', items: [ch('stageRevert')] },
    { date: '2026-11-22', items: [ch('kolbReset')] },
    { date: '2026-11-22', items: [ch('kolbReset'), ch('sirDone')] },
    { date: '2026-11-23', items: [] },
    { date: '2026-11-24' },
    { date: '2026-11-25', items: [{ mmId: 2 }] },
    { date: '2026-11-26', items: [ch('stageRevert'), ch('kolbReset')] },
    { date: '2026-11-27', items: [ch('sirSkip')] }
  ];
  assert.deepEqual([...R.activeDays(log)], [...computeLinActiveDaysOld(log)]);
  assert.deepEqual([...R.activeDays(log)], ['2026-11-20', '2026-11-22', '2026-11-25', '2026-11-27']);
  assert.deepEqual([...R.activeDays([null, log[0]])], ['2026-11-20']);
  assert.deepEqual([...R.activeDays(undefined)], []);
});

test('levelOf: the stored strings 1–10, anything else is no level', () => {
  for (const [v, want] of [['4', 4], ['10', 10], [7, 7], ['', null], [undefined, null], ['0', null],
    ['11', null], ['4.5', null], ['abc', null], [null, null]]) {
    assert.equal(R.levelOf({ level: v }), want, String(v));
  }
});

test('levelHistory: this mind map\'s Kolbs with a real day, oldest first, a missing level kept as null', () => {
  const kolbs = [
    { id: 'k3', mmId: 1, date: '2026-11-10', level: '5' },
    { id: 'k1', mmId: 1, date: '2026-10-01', level: '3' },
    { id: 'k2', mmId: 1, date: '2026-10-20', level: '' },
    { id: 'k9', mmId: 2, date: '2026-10-05', level: '9' },
    { id: 'kx', mmId: 1, date: 'someday', level: '6' },
    { id: 'k4', mmId: 1, date: '2026-11-10', level: '6' },
    null
  ];
  assert.deepEqual(R.levelHistory(kolbs, 1), [
    { date: '2026-10-01', level: 3, kolbId: 'k1' },
    { date: '2026-10-20', level: null, kolbId: 'k2' },
    { date: '2026-11-10', level: 5, kolbId: 'k3' },
    { date: '2026-11-10', level: 6, kolbId: 'k4' }
  ]);
  assert.deepEqual(R.levelHistory(null, 1), []);
});

const MS_GOALS = () => [goal('g1', {
  title: 'Play a set',
  toLearn: [1, 4],
  milestones: [
    { id: 'm1', title: 'Chapter one', startDate: '2026-11-01', endDate: '2026-12-15' },
    { id: 'm2', title: '', startDate: '2026-12-16', endDate: '2027-01-31' },
    { id: 'm3', title: 'Someday', startDate: '', endDate: '' }
  ],
  mmTargets: {
    1: { milestones: [{ milestoneId: 'm1', level: 5 }, { milestoneId: 'm2', level: '7' }, { milestoneId: 'm3', level: 9 }] },
    // a phase-only waypoint on a Procedural MM is NO target (targetFor)
    4: { milestones: [{ milestoneId: 'm1', stage: '3' }] }
  }
})];

test('levelWaypoints: read through report() and targetFor; undated has no end day', () => {
  const goals = MS_GOALS();
  const rep = TrackMilestone.report(goals, MMS, {}, TODAY);
  const wps = R.levelWaypoints(rep, MMS, 1);
  assert.deepEqual(wps.map(w => [w.level, w.title, w.endDate, w.state]), [
    [5, 'Chapter one', '2026-12-15', 'active'],
    [7, 'Play a set', '2027-01-31', 'upcoming'],
    [9, 'Someday', null, 'undated']
  ]);
  assert.deepEqual(R.levelWaypoints(rep, MMS, 4), [], 'a phase-only waypoint is not drawn');
  assert.deepEqual(R.levelWaypoints(rep, MMS, 2), [], 'not in toLearn');
  assert.deepEqual(R.levelWaypoints(rep, MMS, 99), [], 'no such mind map');
  assert.deepEqual(R.levelWaypoints(null, MMS, 1), []);
});

test('levelChart: nothing without a level; a missing level breaks the line; marks and ticks', () => {
  assert.equal(R.levelChart([], [], TODAY), null);
  assert.equal(R.levelChart([{ date: '2026-10-01', level: null }], [], TODAY), null);

  const pts = [
    { date: '2026-10-01', level: 3 }, { date: '2026-10-10', level: 4 },
    { date: '2026-10-20', level: null },
    { date: '2026-11-01', level: 4 }, { date: '2026-11-10', level: 6 }
  ];
  const wps = [
    { key: 'a', level: 5, title: 'Chapter one', endDate: '2026-12-15', state: 'active' },
    { key: 'b', level: 9, title: 'Someday', endDate: null, state: 'undated' },
    { key: 'c', level: 2, title: 'Late one', endDate: '2026-11-20', state: 'overdue' }
  ];
  const g = R.levelChart(pts, wps, TODAY, { width: 400, height: 100 });
  assert.equal(g.width, 400);
  assert.equal(g.dots.length, 4);
  assert.equal(g.gaps.length, 1);
  assert.equal(g.lines.length, 2, 'Oct 1→Oct 10 and Nov 1→Nov 10; the gap breaks the line');
  assert.equal(g.dots[0].x, g.plot.left, 'the first Kolb is the left edge');
  const xs = g.dots.map(d => d.x);
  assert.deepEqual(xs, [...xs].sort((a, b) => a - b));
  assert.ok(g.dots[3].y < g.dots[0].y, 'a higher level is drawn higher');
  // the span runs to the later of today and the last dated waypoint
  const a = g.marks.find(m => m.key === 'a'), b = g.marks.find(m => m.key === 'b'), c = g.marks.find(m => m.key === 'c');
  assert.equal(a.x, g.plot.right);
  assert.equal(b.x, g.plot.right); assert.equal(b.undated, true);
  assert.equal(c.late, true); assert.equal(a.late, false);
  const lv4 = g.dots.find(d => d.level === 4).y, lv3 = g.dots[0].y;
  assert.ok(Math.abs(a.y - (lv4 - (lv3 - lv4))) < 0.2, 'one level is one step');
  assert.deepEqual(g.ticks.map(t => t.label), ['Nov', 'Dec']);
  assert.deepEqual(g.bands.map(x => x.label), ['before the stages', 'UC IC', 'C IC', 'C C', 'UC C']);
  // bands tile the plot from level 1 to 10 without gaps
  const sorted = [...g.bands].sort((p, q) => p.y - q.y);
  for (let i = 1; i < sorted.length; i++) assert.ok(Math.abs(sorted[i - 1].y + sorted[i - 1].h - sorted[i].y) < 0.2);

  const year = R.levelChart([{ date: '2026-12-20', level: 2 }], [], '2027-02-03');
  assert.deepEqual(year.ticks.map(t => t.label), ['Jan 2027', 'Feb']);
  const one = R.levelChart([{ date: TODAY, level: 2 }], [], TODAY);
  assert.equal(one.dots[0].x, one.plot.left, 'a single day does not divide by zero');
});

test('week: refuses anything but seven real days', () => {
  assert.equal(R.week(slotWith({}), WEEK.slice(0, 6), TODAY), null);
  assert.equal(R.week(slotWith({}), WEEK.map((d, i) => i === 3 ? 'x' : d), TODAY), null);
  assert.equal(R.week(null, WEEK, TODAY), null);
});

test('week: Kolbs in the week with the MG they changed; level moves from the last level before it', () => {
  const slot = slotWith({
    kolbs: [
      { id: 'k0', mmId: 1, date: '2026-11-20', level: '3' },
      { id: 'k1', mmId: 1, date: '2026-11-24', level: '4' },
      { id: 'k2', mmId: 1, date: '2026-11-27', level: '4' },
      { id: 'k3', mmId: 4, date: '2026-11-25', level: '2' },
      { id: 'k4', mmId: 2, date: '2026-11-23', level: '' },
      { id: 'k5', mmId: 3, date: '2026-11-30', level: '5' },
      { id: 'k6', mmId: 3, date: '2026-11-10', level: '6' },
      { id: 'k7', mmId: 3, date: '2026-11-29', level: '6' },
      { id: 'k8', mmId: 99, date: '2026-11-29', level: '' }
    ],
    mgChanges: [
      { id: 'c1', mmId: 1, kolbId: 'k1', oldMG: 'slow down', newMG: 'listen first', date: '2026-11-24' },
      { id: 'c2', mmId: 1, kolbId: 'k2', oldMG: 'listen first', newMG: 'listen first', date: '2026-11-27' }
    ]
  });
  const w = R.week(slot, WEEK, TODAY);
  assert.deepEqual(w.kolbs.map(k => k.id), ['k4', 'k1', 'k3', 'k2', 'k7', 'k8']);
  assert.deepEqual(w.kolbs.find(k => k.id === 'k1').mg, { from: 'slow down', to: 'listen first' });
  assert.equal(w.kolbs.find(k => k.id === 'k2').mg, null, 'an unchanged MG is not a change');
  assert.equal(w.kolbs.find(k => k.id === 'k8').mm, null);
  assert.equal(w.mgChanged, 1);
  assert.deepEqual(w.levelMoves.map(m => [m.mmId, m.from, m.to]), [[1, 3, 4], [4, null, 2]],
    'Rhythm 6 → 6 is no move; a Kolb after the week is not in it');
});

test('week: SIR done (late by its finish day), missed only when open and before today; Procedural MMs have no reviews', () => {
  const slot = slotWith({
    sessions: [
      { id: 's1', mmId: 2, date: '2026-11-23', repIndex: 0, done: true, finishDate: '2026-11-23' },
      { id: 's2', mmId: 2, date: '2026-11-20', repIndex: 1, done: true, finishDate: '2026-11-24' },
      { id: 's3', mmId: 3, date: '2026-11-24', repIndex: 0, done: false },
      { id: 's4', mmId: 3, date: '2026-11-25', repIndex: 1, done: false, skipped: true },
      { id: 's5', mmId: 3, date: '2026-11-26', repIndex: 2, done: false },
      { id: 's6', mmId: 3, date: '2026-11-28', repIndex: 3, done: false },
      { id: 's7', mmId: 1, date: '2026-11-24', repIndex: 0, done: false },
      { id: 's8', mmId: 2, date: '2026-11-24', repIndex: 2, done: true, finishDate: '2026-11-30' },
      { id: 's9', mmId: 3, date: '2026-11-22', repIndex: 4, done: true }
    ]
  });
  const w = R.week(slot, WEEK, TODAY);
  assert.deepEqual(w.sir.done.map(s => [s.mmId, s.rep, s.on, s.late]), [[2, 0, '2026-11-23', false], [2, 1, '2026-11-24', true]]);
  assert.equal(w.sir.late, 1);
  assert.deepEqual(w.sir.missed.map(s => [s.mmId, s.rep, s.due]), [[3, 0, '2026-11-24']],
    'skipped is not missed; today and later are not missed yet; Guitar is Procedural');
});

test('week: phase moves forward only, milestones that touch the week, active and Journal days', () => {
  const slot = slotWith({
    goals: MS_GOALS(),
    linChanges: [
      { date: '2026-11-24', items: [{ mmId: 2, change: { type: 'stageAdvance', oldValue: '1', newValue: '2' } }] },
      { date: '2026-11-25', items: [{ mmId: 2, change: { type: 'stageRevert', oldValue: '2', newValue: '1' } }] },
      { date: '2026-11-26', items: [{ mmId: 3, change: { type: 'stageFinish', oldValue: 'sir', newValue: 'finished' } },
        { mmId: 1, change: { type: 'kolbReset', oldValue: '3', newValue: '1' } }] },
      { date: '2026-11-30', items: [{ mmId: 3, change: { type: 'stageAdvance', oldValue: '2', newValue: '3' } }] }
    ],
    dateNotes: { '2026-11-23': { content: 'wrote' }, '2026-11-25': '   ', '2026-11-27': 'plain', '2026-12-01': 'later' }
  });
  const w = R.week(slot, WEEK, TODAY);
  assert.deepEqual(w.phases.map(p => [p.mmId, p.from, p.to, p.date]),
    [[2, 'S1', 'S2', '2026-11-24'], [3, 'SIR', 'FINISHED', '2026-11-26']]);
  assert.deepEqual(w.milestones.map(m => [m.title, m.state]), [['Chapter one', 'active']],
    'm2 starts after the week; undated m3 touches no week');
  assert.ok(w.milestones[0].left.length > 0);
  // 25 Nov holds only a revert, which is not progress (activeDays)
  assert.deepEqual(w.days.filter(d => d.active).map(d => d.day), ['2026-11-24', '2026-11-26']);
  assert.equal(w.activeCount, 2);
  assert.deepEqual(w.days.filter(d => d.journal).map(d => d.day), ['2026-11-23', '2026-11-27']);
  assert.equal(w.journalCount, 2);
  assert.deepEqual(w.days.filter(d => d.future).map(d => d.day), ['2026-11-27', '2026-11-28', '2026-11-29']);
});

test('week: an empty or half-shaped workspace counts nothing and does not throw', () => {
  const w = R.week({ id: 'x', kolbs: [null, 4], sessions: 'no', linChanges: [null], goals: [null] }, WEEK, TODAY);
  assert.equal(w.kolbs.length, 0);
  assert.equal(w.sir.done.length + w.sir.missed.length, 0);
  assert.equal(w.activeCount, 0);
  assert.deepEqual(w.milestones, []);
});
