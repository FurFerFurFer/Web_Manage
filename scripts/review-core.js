/* ── review-core.js — window.TrackReview ────────────────────────────────────
   The one definition of two read-only views the user asked for on 2026-11-30
   ("6 7 are very good do it!"):

   - LEVEL HISTORY (#6): a Procedural mind map's MG level over time, one point
     per Kolb, with the level each milestone asks of it. Drawn on every card in
     the Schedule's ● LEARN → MG. History only — no forecast line, because the
     user turned down a "behind pace" warning on 2026-10-08.
   - THIS WEEK (#7): one Monday-to-Sunday week on Home, in numbers only — the
     Kolbs written and their MG (old focus → new focus), level moves, SIR
     reviews done, done late and missed, phase moves, the milestones the week
     touches and what is left of them, the active days, and the Journal days.
     No writing box: reflection prompts would come from the user's iCanStudy
     theory, which is theirs to give.

   It also holds the one definition of an ACTIVE DAY, which used to live in
   progress.html as computeLinActiveDays: the Schedule's streak and this
   week's day row read the same rule, so they cannot disagree.

   Four rules, the same ones every reader here lives under:

   - It is a READER. Nothing here writes anything, anywhere.
   - It holds NO date code. The day, the week's seven days and `today` are
     parameters; distances between days are TrackMilestone.dayDiff's, which is
     integer arithmetic on the string. So its suite runs once.
   - Every rule it needs is someone else's, called and not re-spelled: open
     and live SIR sessions (TrackMilestone.liveSessions), what a milestone
     covers and what is left of it (report, workLabel), whether a Procedural
     waypoint is a target at all (targetFor), a phase's name
     (TrackKolb.stageLabel), a Journal day's text (TrackNotes.dateNoteText).
   - It cannot throw on stored data: every list is filtered to records, and a
     missing module answers "nothing" rather than an error.
   ───────────────────────────────────────────────────────────────────────── */
(function (global) {
  'use strict';

  var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  function isDay(v) { return typeof v === 'string' && DAY_RE.test(v); }
  function isMap(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function listOf(v) { return Array.isArray(v) ? v.filter(isMap) : []; }
  function own(o, k) { return isMap(o) && Object.prototype.hasOwnProperty.call(o, k); }

  // A Kolb's level as a number 1–10, or null. Stored as the strings '1'..'10'.
  function levelOf(k) {
    var n = Number(isMap(k) ? k.level : null);
    return isMap(k) && k.level !== '' && k.level != null && n >= 1 && n <= 10 && n === Math.floor(n) ? n : null;
  }

  function mmIndex(mms) {
    var byId = new Map();
    listOf(mms).forEach(function (m) { if (!byId.has(m.id)) byId.set(m.id, m); });
    return byId;
  }

  // Oldest first; a day's Kolbs in stored order (Array.prototype.sort is stable).
  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }

  // ── the active day ─────────────────────────────────────────────────────────
  // A day on which the LIN log records progress. A revert is not progress, and
  // neither is the S1 reset a new Kolb gives a Procedural MM (`kolbReset`):
  // both are logged, neither counts. Moved here from progress.html's
  // computeLinActiveDays, which now calls this; the one difference is that a
  // null log entry is skipped rather than thrown on.
  function activeDays(linChanges) {
    var days = new Set();
    (Array.isArray(linChanges) ? linChanges : []).forEach(function (lc) {
      if (!isMap(lc)) return;
      var items = Array.isArray(lc.items) ? lc.items : [];
      if (items.some(function (it) {
        var type = isMap(it) && isMap(it.change) ? it.change.type : undefined;
        return type !== 'stageRevert' && type !== 'kolbReset';
      })) days.add(lc.date);
    });
    return days;
  }

  // ── #6 level history ───────────────────────────────────────────────────────

  // One point per Kolb of this mind map that has a real day: {date, level
  // (number or null), kolbId}. A Kolb saved without a level is a point with
  // level null, which the chart draws as a gap, not as a zero.
  function levelHistory(kolbs, mmId) {
    return listOf(kolbs)
      .filter(function (k) { return k.mmId === mmId && isDay(k.date); })
      .sort(byDate)
      .map(function (k) { return { date: k.date, level: levelOf(k), kolbId: k.id }; });
  }

  // Every milestone that asks this mind map for a level: {key, level, title,
  // goal, endDate (or null when undated), state}. `rep` is a
  // TrackMilestone.report(); read through it and targetFor, so a phase-only
  // waypoint on a Procedural MM — no target at all — is left out exactly as
  // everywhere else.
  function levelWaypoints(rep, mms, mmId) {
    var M = global.TrackMilestone;
    if (!M || !isMap(rep)) return [];
    var mm = mmIndex(mms).get(mmId);
    if (!mm) return [];
    var out = [];
    Object.keys(rep).forEach(function (k) {
      var st = rep[k];
      var owner = isMap(st) ? st.owner : null;
      if (!isMap(owner) || !Array.isArray(owner.toLearn) || owner.toLearn.indexOf(mmId) < 0) return;
      var raw = isMap(owner.mmTargets) && own(owner.mmTargets, mmId) ? owner.mmTargets[mmId] : null;
      var target = M.targetFor(mm, raw);
      var wp = listOf(isMap(target) ? target.milestones : null)
        .filter(function (e) { return e.milestoneId === st.milestoneId; })[0];
      var level = wp ? Number(wp.level) : NaN;
      if (!(level >= 1 && level <= 10)) return;
      out.push({
        key: st.key, level: level, order: st.order,
        title: String(st.title || '').trim() || String(st.ownerTitle || '').trim() || 'Milestone',
        goal: String(st.ownerTitle || ''),
        endDate: st.dated ? st.endDate : null,
        state: st.state
      });
    });
    return out.sort(function (a, b) { return a.order - b.order; });
  }

  // The four stages of competence, with the level before them, as bands of
  // levels (docs/CONCEPTS.md "Levels 1–10").
  var STAGES = Object.freeze([
    Object.freeze({ from: 1, to: 1, label: 'before the stages' }),
    Object.freeze({ from: 2, to: 3, label: 'UC IC' }),
    Object.freeze({ from: 4, to: 5, label: 'C IC' }),
    Object.freeze({ from: 6, to: 7, label: 'C C' }),
    Object.freeze({ from: 8, to: 10, label: 'UC C' })
  ]);

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // The chart as geometry, so the page only draws it: {width, height, plot,
  // bands, lines, dots, gaps, marks, ticks}, or null when there is no level to
  // draw. x runs from the first Kolb to the later of today and the last
  // dated waypoint; an undated waypoint sits on the right edge.
  function levelChart(points, waypoints, today, opts) {
    var M = global.TrackMilestone;
    var pts = (Array.isArray(points) ? points : []).filter(function (p) { return isMap(p) && isDay(p.date); });
    if (!M || !pts.some(function (p) { return p.level != null; })) return null;
    var wps = (Array.isArray(waypoints) ? waypoints : []).filter(isMap);
    var o = isMap(opts) ? opts : {};
    var W = o.width || 420, H = o.height || 150;
    var plot = { left: 38, right: W - 10, top: 8, bottom: H - 22 };

    var start = pts[0].date, end = pts[pts.length - 1].date;
    if (isDay(today) && today > end) end = today;
    wps.forEach(function (w) { if (isDay(w.endDate) && w.endDate > end) end = w.endDate; });
    var span = Math.max(1, M.dayDiff(start, end) || 0);
    var xOf = function (day) {
      return plot.left + (plot.right - plot.left) * Math.min(1, Math.max(0, (M.dayDiff(start, day) || 0) / span));
    };
    var step = (plot.bottom - plot.top) / 10;
    var yOf = function (level) { return plot.bottom - (level - 0.5) * step; };
    var r1 = function (n) { return Math.round(n * 10) / 10; };

    var bands = STAGES.map(function (s, i) {
      var top = yOf(s.to + 0.5), bottom = yOf(s.from - 0.5);
      return { y: r1(top), h: r1(bottom - top), label: s.label, from: s.from, to: s.to, shade: i % 2 === 1 };
    });

    var dots = [], gaps = [], lines = [], prev = null;
    pts.forEach(function (p) {
      var x = r1(xOf(p.date));
      if (p.level == null) { gaps.push({ x: x, date: p.date }); prev = null; return; }
      var d = { x: x, y: r1(yOf(p.level)), level: p.level, date: p.date };
      if (prev) lines.push({ x1: prev.x, y1: prev.y, x2: d.x, y2: d.y });
      dots.push(d);
      prev = d;
    });

    var marks = wps.map(function (w) {
      return {
        x: isDay(w.endDate) ? r1(xOf(w.endDate)) : plot.right, y: r1(yOf(w.level)),
        level: w.level, title: w.title, endDate: w.endDate, undated: !isDay(w.endDate),
        late: w.state === 'overdue', done: w.state === 'done', key: w.key
      };
    });

    // A tick at the first of every month inside the span, labelled 'Nov', or
    // 'Jan 2027' where the year turns. Pure string arithmetic on the month.
    var ticks = [];
    var y = +start.slice(0, 4), m = +start.slice(5, 7) + 1;
    for (var guard = 0; guard < 240; guard++) {
      if (m > 12) { m = 1; y++; }
      var first = String(y).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-01';
      if (first > end) break;
      ticks.push({ x: r1(xOf(first)), label: MONTHS[m - 1] + (m === 1 ? ' ' + y : ''), day: first });
      m++;
    }
    if (!ticks.length) ticks.push({ x: plot.left, label: MONTHS[+start.slice(5, 7) - 1], day: start });

    return { width: W, height: H, plot: plot, bands: bands, lines: lines, dots: dots, gaps: gaps, marks: marks, ticks: ticks };
  }

  // ── #7 this week ───────────────────────────────────────────────────────────

  // `days` is the week's seven 'YYYY-MM-DD' days, Monday first; `today` is a
  // day. Everything is counted by the day it is stored under.
  function week(slot, days, today) {
    if (!isMap(slot) || !Array.isArray(days) || days.length !== 7 || !days.every(isDay)) return null;
    var from = days[0], to = days[6];
    var inWeek = function (d) { return isDay(d) && d >= from && d <= to; };
    var byId = mmIndex(slot.mms);
    var mmOf = function (id) { return byId.get(id) || null; };
    var M = global.TrackMilestone, K = global.TrackKolb, N = global.TrackNotes;

    // Kolbs written, each with the MG change it made.
    var mgByKolb = new Map();
    listOf(slot.mgChanges).forEach(function (c) { if (c.kolbId != null && !mgByKolb.has(c.kolbId)) mgByKolb.set(c.kolbId, c); });
    var allKolbs = listOf(slot.kolbs).filter(function (k) { return isDay(k.date); }).sort(byDate);
    var kolbs = allKolbs.filter(function (k) { return inWeek(k.date); }).map(function (k) {
      var c = mgByKolb.get(k.id);
      return {
        id: k.id, date: k.date, mmId: k.mmId == null ? null : k.mmId, mm: mmOf(k.mmId), level: levelOf(k),
        mg: c && String(c.newMG || '') !== String(c.oldMG || '') ? { from: String(c.oldMG || ''), to: String(c.newMG || '') } : null
      };
    });

    // Level moves: the last level before the week → the last level in it.
    var levelMoves = [];
    var lastBefore = new Map(), lastIn = new Map(), order = [];
    allKolbs.forEach(function (k) {
      var lv = levelOf(k);
      if (lv == null || k.mmId == null) return;
      if (k.date < from) lastBefore.set(k.mmId, lv);
      else if (k.date <= to) { if (!lastIn.has(k.mmId)) order.push(k.mmId); lastIn.set(k.mmId, lv); }
    });
    order.forEach(function (id) {
      var a = lastBefore.has(id) ? lastBefore.get(id) : null, b = lastIn.get(id);
      if (a !== b) levelMoves.push({ mmId: id, mm: mmOf(id), from: a, to: b });
    });

    // SIR: done (on its finish day), done late, and missed.
    var sessions = [];
    try { sessions = M ? listOf(M.liveSessions(slot.sessions, slot.mms)) : listOf(slot.sessions); } catch (e) { sessions = []; }
    var rep = function (s) { var n = Number(s.repIndex); return n >= 0 && n === Math.floor(n) ? n : null; };
    var done = [], missed = [];
    sessions.forEach(function (s) {
      if (!isDay(s.date)) return;
      if (s.done) {
        var on = isDay(s.finishDate) ? s.finishDate : s.date;
        if (inWeek(on)) done.push({ mmId: s.mmId, mm: mmOf(s.mmId), rep: rep(s), due: s.date, on: on, late: on > s.date });
      } else if (!s.skipped && inWeek(s.date) && isDay(today) && s.date < today) {
        missed.push({ mmId: s.mmId, mm: mmOf(s.mmId), rep: rep(s), due: s.date });
      }
    });
    done.sort(function (a, b) { return a.on < b.on ? -1 : a.on > b.on ? 1 : 0; });
    missed.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });

    // Phase moves forward, as the LIN log records them.
    var label = function (s) { return K && typeof K.stageLabel === 'function' ? K.stageLabel(s) : String(s || ''); };
    var phases = [];
    listOf(slot.linChanges).filter(function (lc) { return inWeek(lc.date); }).sort(byDate).forEach(function (lc) {
      listOf(lc.items).forEach(function (it) {
        var c = isMap(it.change) ? it.change : null;
        if (!c || (c.type !== 'stageAdvance' && c.type !== 'stageFinish')) return;
        phases.push({ mmId: it.mmId, mm: mmOf(it.mmId), date: lc.date,
          from: label(c.oldValue), to: c.type === 'stageFinish' ? 'FINISHED' : label(c.newValue) });
      });
    });

    // Milestones whose dates touch the week, as they stand today.
    var milestones = [];
    if (M) {
      try {
        var r = M.report(slot.goals, slot.mms, M.sirDoneMap(sessions), today);
        milestones = Object.keys(r).map(function (k) { return r[k]; })
          .filter(function (st) { return st.dated && st.startDate <= to && st.endDate >= from; })
          .sort(function (a, b) { return a.order - b.order; })
          .map(function (st) {
            return { key: st.key, title: String(st.title || '').trim() || 'Milestone', goal: String(st.ownerTitle || ''),
              endDate: st.endDate, state: st.state, left: M.workLabel(st) };
          });
      } catch (e) { milestones = []; }
    }

    // The seven days: active (the streak's rule) and Journal written.
    var active = activeDays(slot.linChanges);
    var dayRows = days.map(function (d) {
      var text = N && typeof N.dateNoteText === 'function' ? N.dateNoteText(slot.dateNotes, d) : '';
      return { day: d, active: active.has(d), journal: typeof text === 'string' && text.trim() !== '', future: isDay(today) && d > today };
    });

    return {
      from: from, to: to,
      kolbs: kolbs,
      mgChanged: kolbs.filter(function (k) { return k.mg; }).length,
      levelMoves: levelMoves,
      sir: { done: done, late: done.filter(function (s) { return s.late; }).length, missed: missed },
      phases: phases,
      milestones: milestones,
      days: dayRows,
      activeCount: dayRows.filter(function (d) { return d.active; }).length,
      journalCount: dayRows.filter(function (d) { return d.journal; }).length
    };
  }

  global.TrackReview = {
    STAGES: STAGES,
    activeDays: activeDays,
    levelOf: levelOf,
    levelHistory: levelHistory,
    levelWaypoints: levelWaypoints,
    levelChart: levelChart,
    week: week
  };
})(typeof window !== 'undefined' ? window : globalThis);
