/* The calendar's rules: which days a month shows, which day a card stands on, what dropping it somewhere has to write,
   and what a phone lists first. Pure functions on top of js/schedule-rules.js, so Node can test them.
   In the page this is window.CalendarRules (CR in js/calendar.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./schedule-rules.js')); else root.CalendarRules = make(root.ScheduleRules); })(globalThis, function (SR) {
  const { addDays, weekOf, weekStart } = SR;

  /* The weeks a month touches, Monday first. ym and w: which week of the schedule a row is. */
  function grid(ym) {
    const last = addDays(ym + '-28', 10).slice(0, 7), out = [];
    for (let d = weekStart(weekOf(ym + '-01').ym, weekOf(ym + '-01').w); d.slice(0, 7) <= ym; d = addDays(d, 7)) out.push(row(d));
    return out.filter(r => r.days[0].slice(0, 7) !== last);
  }
  const row = mon => ({ ...weekOf(mon), days: Array.from({ length: 7 }, (_, i) => addDays(mon, i)) });
  /* n weeks from this week on, or from the first week of another month. 0: the whole month. */
  function rows(ym, n, today) {
    const all = grid(ym), now = weekOf(today); if (!n) return all;
    const mon = now.ym === ym ? weekStart(now.ym, now.w) : all[0].days[0]; return Array.from({ length: n }, (_, i) => row(addDays(mon, 7 * i)));
  }
  /* The weeks these days are in, each once, the oldest first. */
  const rowsOf = days => [...new Set(days.map(d => { const k = weekOf(d); return weekStart(k.ym, k.w); }))].sort().map(row);
  /* A week that has not begun. */
  const isLater = (r, today) => r.days[0] > today;
  /* How many go in a line, so the lines come out even: 10 with room for 6 is 5 and 5. A few keep the width of four. */
  const even = (n, max) => Math.max(Math.min(4, max), Math.ceil(n / Math.ceil(n / max)) || 1);
  const dayOf = t => (t.stage === 'post' ? t.date : t.workDate) || '';
  /* The last day of a step of several days; of any other it is its day. */
  const lastOf = t => (t.stage === 'post' ? t.date : SR.endOf(t)) || '', covers = (t, d) => !!dayOf(t) && dayOf(t) <= d && d <= lastOf(t);
  /* One row: what has a day stands on it, the rest is loose in its week. What takes several days is told apart (spans), with the days of this row it lies over, 0 to 6, and
     whether it begins and ends in it. each: it stands on every one of its days instead, for the dots of the small month. */
  function place(list, row, each) {
    const on = Object.fromEntries(row.days.map(d => [d, []])), loose = [], spans = [], [mon, sun] = [row.days[0], row.days[6]];
    list.forEach(t => {
      const d = dayOf(t), e = lastOf(t); if (!d) { if (t.month === row.ym && t.week === row.w) loose.push(t); return; }
      if (d === e) { if (on[d]) on[d].push(t); return; } if (e < mon || d > sun) return;
      if (each) row.days.filter(x => covers(t, x)).forEach(x => on[x].push(t)); else spans.push({ t, from: Math.max(0, row.days.indexOf(d)), to: e > sun ? 6 : row.days.indexOf(e), starts: d >= mon, ends: e <= sun });
    });
    return { on, loose, spans };
  }
  /* Which line each bar lies on: the first one where nothing else touches its days. */
  function lanes(bars) {
    const free = []; return bars.slice().sort((a, b) => a.from - b.from || b.to - a.to).map(b => { let i = free.findIndex(to => to < b.from); if (i < 0) i = free.length; free[i] = b.to; return { ...b, lane: i }; });
  }

  /* ---------- dropping ----------
     A posting date belongs to the whole content, so it is written on every stage; only the Posting card changes week with it.
     Pre-production has no day, only a week. */
  function plan(ids, tasks, ym, w, day, span) {
    const old = new Map(tasks.map(t => [t.id, t])), out = new Map(), at = { month: ym, week: Number(w) };
    ids.map(id => old.get(id)).filter(Boolean).forEach(t => {
      if (t.stage === 'post') tasks.filter(x => x.cid === t.cid).forEach(x => out.set(x.id, { ...(out.get(x.id) || x), date: day }));
      out.set(t.id, { ...(out.get(t.id) || t), ...at, ...(SR.WORK_DAY_STAGES.includes(t.stage) ? { workDate: day, ...(day && span === undefined ? {} : { span: day && span ? span : undefined }) } : {}) });
    });
    const now = [...out.values()].filter(t => Object.keys(SR.rowPatch(old.get(t.id), t)).length), writes = SR.settleDays(now, [], tasks);
    return { writes, dateCleared: !day && writes.some(t => old.get(t.id).date && !t.date), daysCleared: writes.some(t => Number(old.get(t.id).days) > 0 && !(Number(t.days) > 0)) };
  }
  /* span: how many days follow it. Not said: what takes several days keeps its length. */
  const planDay = (ids, ds, tasks, span) => { const k = weekOf(ds); return plan(ids, tasks, k.ym, k.w, ds, span); };
  /* At the top of a week: no day any more, only that week. */
  const planLoose = (ids, ym, w, tasks) => plan(ids, tasks, ym, w, '');
  /* Just into that week: what has a day in it already keeps it. */
  const planWeek = (ids, ym, w, tasks) => planLoose(tasks.filter(t => ids.includes(t.id) && !(dayOf(t) && SR.inWeek(dayOf(t), ym, w))).map(t => t.id), ym, w, tasks);

  /* ---------- the list on a phone ---------- */
  /* The last day it can still be done in time. */
  const until = t => lastOf(t) || addDays(weekStart(t.month, t.week), 6);
  const isLate = (t, today) => !SR.stageDone(t) && until(t) < today;
  /* How urgent, in the same words on every page. What takes several days is due on the last one. A shoot is not due: it happens, on each of its days. */
  function dueText(t, today) {
    if (SR.stageDone(t)) return ''; const end = until(t), n = Math.round((Date.parse(today + 'T00:00Z') - Date.parse(end + 'T00:00Z')) / 864e5), shoot = t.stage === 'shoot';
    return n > 0 ? `${n} day${n > 1 ? 's' : ''} late` : !dayOf(t) ? '' : shoot ? covers(t, today) ? 'Today' : dayOf(t) === addDays(today, 1) ? 'Tomorrow' : '' : n === 0 ? 'Due today' : n === -1 ? 'Due tomorrow' : '';
  }
  /* What matters now: late, today, tomorrow, and what is left of this week. list: the tasks a filter lets through, boxes: the assets that are due. */
  function soon(list, boxes, today) {
    const { ym, w } = weekOf(today), next = addDays(today, 1), end = addDays(weekStart(ym, w), 6), late = list.filter(t => isLate(t, today)).sort((a, b) => until(a).localeCompare(until(b))), rest = list.filter(t => !late.includes(t));
    /* Each once: what goes on today is not named again under tomorrow. */
    const on = d => ({ tasks: rest.filter(t => covers(t, d) && !(d > today && covers(t, today))), boxes: boxes.filter(b => b.due === d) }), left = t => dayOf(t) ? dayOf(t) > next && dayOf(t) <= end : t.month === ym && t.week === w;
    return { late: { tasks: late, boxes: boxes.filter(b => b.due < today) }, today: { date: today, ...on(today) }, tomorrow: { date: next, ...on(next) },
      week: { ym, w, tasks: rest.filter(left).sort((a, b) => (dayOf(a) || '9').localeCompare(dayOf(b) || '9')), boxes: boxes.filter(b => b.due > next && b.due <= end) } };
  }

  return { grid, rows, rowsOf, isLater, even, dayOf, lastOf, covers, place, lanes, planDay, planLoose, planWeek, isLate, until, dueText, soon };
});
