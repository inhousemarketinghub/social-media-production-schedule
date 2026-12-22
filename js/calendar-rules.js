/* The calendar's rules: which days a month shows, which day a card stands on, what dropping it somewhere has to write,
   and the list a phone shows instead of a grid. Pure functions on top of js/schedule-rules.js, so Node can test them.
   In the page this is window.CalendarRules (CR in js/calendar.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./schedule-rules.js')); else root.CalendarRules = make(root.ScheduleRules); })(globalThis, function (SR) {
  const { addDays, weekOf, weekStart } = SR;
  /* How far the list on a phone looks ahead, at least. */
  const AHEAD = 14;

  /* The weeks a month touches, Monday first. ym and w: which week of the schedule a row is. */
  function grid(ym) {
    const last = addDays(ym + '-28', 10).slice(0, 7), out = [];
    for (let d = weekStart(weekOf(ym + '-01').ym, weekOf(ym + '-01').w); d.slice(0, 7) <= ym; d = addDays(d, 7)) { const mon = d; out.push({ ...weekOf(mon), days: Array.from({ length: 7 }, (_, i) => addDays(mon, i)) }); }
    return out.filter(r => r.days[0].slice(0, 7) !== last);
  }
  const dayOf = t => (t.stage === 'post' ? t.date : t.workDate) || '';
  /* One row: what has a day stands on it, the rest is loose in its week. */
  function place(list, row) {
    const on = Object.fromEntries(row.days.map(d => [d, []])), loose = [];
    list.forEach(t => { const d = dayOf(t); if (d) { if (on[d]) on[d].push(t); } else if (t.month === row.ym && t.week === row.w) loose.push(t); });
    return { on, loose };
  }

  /* ---------- dropping ----------
     A posting date belongs to the whole content, so it is written on every stage; only the Posting card changes week with it.
     Pre-production has no day, only a week. */
  function plan(ids, tasks, ym, w, day) {
    const old = new Map(tasks.map(t => [t.id, t])), out = new Map(), at = { month: ym, week: Number(w) };
    ids.map(id => old.get(id)).filter(Boolean).forEach(t => {
      if (t.stage === 'post') tasks.filter(x => x.cid === t.cid).forEach(x => out.set(x.id, { ...(out.get(x.id) || x), date: day }));
      out.set(t.id, { ...(out.get(t.id) || t), ...at, ...(SR.WORK_DAY_STAGES.includes(t.stage) ? { workDate: day } : {}) });
    });
    const now = [...out.values()].filter(t => Object.keys(SR.rowPatch(old.get(t.id), t)).length), writes = SR.settleDays(now, [], tasks);
    return { writes, dateCleared: !day && writes.some(t => old.get(t.id).date && !t.date), daysCleared: writes.some(t => Number(old.get(t.id).days) > 0 && !(Number(t.days) > 0)) };
  }
  const planDay = (ids, ds, tasks) => { const k = weekOf(ds); return plan(ids, tasks, k.ym, k.w, ds); };
  /* At the top of a week: no day any more, only that week. */
  const planLoose = (ids, ym, w, tasks) => plan(ids, tasks, ym, w, '');

  /* ---------- the list on a phone ---------- */
  /* The last day it can still be done in time. */
  const until = t => dayOf(t) || addDays(weekStart(t.month, t.week), 6);
  const isLate = (t, today) => !SR.stageDone(t) && until(t) < today;
  /* list: the tasks a filter lets through, boxes: the assets that are due. Returns sections of { kind, date | ym w, tasks, boxes }:
     late (only in the month it is now), day, and week for what has no day yet. earlier: the days before today, for a button. */
  function agenda(list, boxes, { ym, today }) {
    const isNow = weekOf(today).ym === ym, rows = grid(ym), first = rows[0].days[0], end = rows[rows.length - 1].days[6];
    const last = isNow && addDays(today, AHEAD) > end ? addDays(today, AHEAD) : end, late = isNow ? list.filter(t => isLate(t, today)).sort((a, b) => until(a).localeCompare(until(b))) : [];
    const lateBox = isNow ? boxes.filter(b => b.due < today) : [], rest = list.filter(t => !late.includes(t)), restBox = boxes.filter(b => !lateBox.includes(b)), out = [], earlier = [];
    if (late.length || lateBox.length) out.push({ kind: 'late', tasks: late, boxes: lateBox });
    for (let mon = first; mon <= last; mon = addDays(mon, 7)) {
      const k = weekOf(mon), loose = rest.filter(t => !dayOf(t) && t.month === k.ym && t.week === k.w), thisWeek = isNow && today >= mon && today <= addDays(mon, 6);
      const week = loose.length ? [{ kind: 'week', ym: k.ym, w: k.w, tasks: loose, boxes: [] }] : [];
      if (!thisWeek) (isNow && addDays(mon, 6) < today ? earlier : out).push(...week);
      for (let i = 0; i < 7; i++) {
        const d = addDays(mon, i); if (d > last) break;
        const tasks = rest.filter(t => dayOf(t) === d), due = restBox.filter(b => b.due === d), isToday = isNow && d === today;
        if (tasks.length || due.length || isToday) (isNow && d < today ? earlier : out).push({ kind: 'day', date: d, tasks, boxes: due });
        if (isToday) out.push(...week);
      }
    }
    return { list: out, earlier };
  }

  return { AHEAD, grid, dayOf, place, planDay, planLoose, isLate, until, agenda };
});
