/* What a buddy brings as notifications, and what a person did with them. The same six kinds as the message on the phone
   (reminders.js, supabase/functions/reminders/rules.js), but each thing by itself: { id, k, t, ... }.
   Nothing is stored about a notification but that somebody opened or cleared it (My view, bell.gone). What is done leaves the list by itself.
   Pure functions, so Node can test them. In the page this is window.NoticeRules (NR in js/notice.js). */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./buddy-rules.js'), () => ({ SR: require('./schedule-rules.js'), CR: require('./calendar-rules.js'), DR: require('./dash-rules.js') }));
  else root.NoticeRules = make(root.BuddyRules, () => ({ SR: root.ScheduleRules, CR: root.CalendarRules, DR: root.DashRules }));
})(globalThis, function (BR, rules) {
  const KINDS = ['late', 'risk', 'feedback', 'today', 'week', 'plan'], MOST = 400, KEEP = 14, DAY = /^\d{4}-\d{2}-\d{2}$/;
  /* on: a buddy brings them. by: which one, '' = whoever stands furthest right. gone: { what was opened or cleared: when }. */
  const DEFAULT = { on: false, by: '', gone: {} };
  function clean(raw) {
    const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, g = o.gone && typeof o.gone === 'object' && !Array.isArray(o.gone) ? o.gone : {};
    const l = Object.entries(g).filter(([id, d]) => id.length <= 140 && KINDS.includes(id.split(':')[0]) && DAY.test(d)).sort((a, b) => b[1].localeCompare(a[1]) || a[0].localeCompare(b[0])).slice(0, MOST);
    return { on: o.on === true, by: BR.KINDS.includes(o.by) ? o.by : '', gone: Object.fromEntries(l) };
  }

  /* What there is to say now, the most urgent first. An id holds what would make it news again: the day it was due, or the day it is about. So something cleared
     stays away until its day changes, or until it goes from "at risk" to "late". feedback: the new ones, for an admin.
     Everything is said once, under the first kind that fits; a kind that is switched off (kinds) leaves it to the next one, as on the phone. */
  function list({ tasks, today, settings, kinds, feedback = [], asset }) {
    const { SR, CR, DR } = rules(), wants = k => !kinds || kinds[k] !== false, out = [], said = new Set(), add = (k, key, more) => out.push({ id: `${k}:${key}`, k, ...more });
    DR.attention(tasks, today, asset).filter(x => x.kind !== 'plan' && wants(x.kind)).forEach(x => {
      said.add(x.t.id); if (x.post) said.add(x.post.id);
      if (x.kind === 'late') add('late', `${x.t.id}${x.asset ? '~a' : ''}:${x.asset ? x.due : CR.until(x.t)}`, { t: x.t, x }); else add('risk', `${x.t.cid}:${CR.until(x.post)}`, { t: x.t, x });
    });
    if (wants('feedback')) feedback.forEach(f => add('feedback', f.id, { f }));
    const posted = SR.outOf(tasks), open = tasks.filter(t => !SR.stageDone(t) && !posted.has(t.cid) && !said.has(t.id)).sort((a, b) => CR.until(a).localeCompare(CR.until(b)) || SR.STAGE_ORDER.indexOf(a.stage) - SR.STAGE_ORDER.indexOf(b.stage) || String(a.title).localeCompare(String(b.title)));
    if (wants('today')) {
      const now = open.filter(t => t.stage === 'shoot' ? CR.covers(t, today) : [CR.dayOf(t), CR.lastOf(t)].includes(today)), shoots = now.filter(t => t.stage === 'shoot'); now.forEach(t => said.add(t.id));
      now.filter(t => t.stage === 'post').forEach(t => add('today', `${t.id}:${today}`, { t }));
      /* The shoots of one day are one thing. */
      if (shoots.length) add('today', `shoot:${today}`, { t: shoots[0], more: shoots.length - 1 });
      now.filter(t => t.stage !== 'post' && t.stage !== 'shoot').forEach(t => add('today', `${t.id}:${today}`, { t }));
    }
    if (wants('week')) { const k = SR.weekOf(today); open.filter(t => !said.has(t.id) && !CR.dayOf(t) && t.month === k.ym && t.week === k.w).forEach(t => add('week', `${t.id}:${k.ym}-${k.w}`, { t })); }
    if (wants('plan')) { const p = DR.planning(today), left = p && DR.toPlan({ tasks, settings, today }); if (left && left.length) add('plan', p.month, { month: p.month, n: left.length }); }
    return out;
  }
  const fresh = (l, gone) => l.filter(n => !Object.hasOwn(gone, n.id));
  /* Opened or cleared. What nobody could be told again anyway is forgotten after two weeks. now: the ids there are, or null when that is not known. */
  function drop(gone, ids, today, now) {
    const { SR } = rules(), old = SR.addDays(today, -KEEP), live = now && new Set(now), kept = Object.entries(gone).filter(([id, d]) => !live || live.has(id) || d >= old);
    return { ...Object.fromEntries(kept), ...Object.fromEntries(ids.map(id => [id, today])) };
  }
  const back = (gone, ids) => Object.fromEntries(Object.entries(gone).filter(([id]) => !ids.includes(id)));
  /* Worth showing by itself the moment it comes. The plan of the day is not: it was made by the people who look at it. */
  const loud = n => ['late', 'risk', 'feedback'].includes(n.k);
  return { KINDS, DEFAULT, clean, list, fresh, drop, back, loud };
});
