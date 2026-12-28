/* The rules of the dashboard above the toolbar: how far this month is, what needs a hand, and when the next month wants to be planned.
   Pure functions on top of js/schedule-rules.js and js/calendar-rules.js, so Node can test them. The phone reminders use the same ones.
   In the page this is window.DashRules (DR in js/dash.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./schedule-rules.js'), require('./calendar-rules.js')); else root.DashRules = make(root.ScheduleRules, root.CalendarRules); })(globalThis, function (SR, CR) {
  /* none: not planned, planned: its content is decided, going: some of the work is done, ready: only posting is left, posted: it is out. */
  const { STATES } = SR, order = t => SR.STAGE_ORDER.indexOf(t.stage), first = (a, b) => CR.until(a).localeCompare(CR.until(b)) || order(a) - order(b);
  const weeksIn = ym => SR.weekStart(ym, 5) ? 5 : 4, lastDay = ym => SR.addDays(SR.weekStart(ym, weeksIn(ym)), 6), nextMonth = ym => SR.addDays(ym + '-28', 10).slice(0, 7);
  const byContent = tasks => { const m = new Map(); tasks.forEach(t => { if (m.has(t.cid)) m.get(t.cid).push(t); else m.set(t.cid, [t]); }); return [...m.values()]; };

  /* The one thing to do next. { plan } stands for saying that it is planned, which has no card. null: it is out. */
  function nextOf(l) {
    const state = SR.stateOf(l), open = l.filter(t => !SR.stageDone(t)).sort((a, b) => order(a) - order(b) || first(a, b)); if (state === 'posted') return null;
    if (state === 'none') return open.find(t => t.stage === 'pre') || { plan: true, t: l[0] };
    return open.find(t => t.stage !== 'pre' && t.stage !== 'post') || open.find(t => t.stage === 'post') || null;
  }
  /* A content counts once, in the month it is posted, whatever batch it belongs to. post: the posting it is about, an open one first. */
  function contents(tasks, ym) {
    return byContent(tasks).map(l => { const posts = l.filter(t => t.stage === 'post' && t.month === ym).sort(first), post = posts.find(t => !SR.stageDone(t)) || posts[0]; return post && { cid: post.cid, post, state: SR.stateOf(l), l }; })
      .filter(Boolean).sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || CR.until(a.post).localeCompare(CR.until(b.post)));
  }

  /* One line per content that is not out yet, the most urgent thing about it. late: its day, or its week, is over. asset: it is about the assets of that shoot, due: when they were.
     risk: it goes out this week or within two days, and something before that is still open. plan: its batch is drafted, but it is still Planning. */
  function attention(tasks, today, opt) {
    const k = SR.weekOf(today), end = SR.addDays(SR.weekStart(k.ym, k.w), 6), two = SR.addDays(today, 2), limit = two > end ? two : end, late = [], risk = [], due = new Map(), out = SR.outOf(tasks);
    const rank = x => order(x.t) + (x.asset ? .5 : 0), day = x => x.asset ? x.due : CR.until(x.t), sooner = (a, b) => day(a).localeCompare(day(b)) || rank(a) - rank(b);
    SR.assetBoxes(tasks, { ...opt, today }).filter(b => b.late).forEach(b => b.items.forEach(({ shoot }) => { if (!due.has(shoot.cid)) due.set(shoot.cid, { kind: 'late', t: shoot, asset: true, due: b.due }); }));
    byContent(tasks).filter(l => !out.has(l[0].cid)).forEach(l => {
      const open = l.filter(t => !SR.stageDone(t)).sort(first), task = open.find(t => CR.isLate(t, today)), over = [...(task ? [{ kind: 'late', t: task }] : []), ...(due.has(l[0].cid) ? [due.get(l[0].cid)] : [])].sort(sooner)[0], post = open.find(t => t.stage === 'post'), before = open.filter(t => t.stage !== 'post').sort((a, b) => order(a) - order(b));
      if (over) late.push(over); else if (post && before.length && CR.until(post) <= limit) risk.push({ kind: 'risk', t: before[0], post });
    });
    /* What is late or in a hurry is said already. */
    const said = new Set([...late, ...risk].map(x => x.t.cid)), wait = unplanned(tasks), plan = tasks.filter(t => wait.get(t.cid) === t.id && !said.has(t.cid)).sort(first).map(t => ({ kind: 'plan', t }));
    return [...late.sort(sooner), ...risk.sort((a, b) => first(a.post, b.post)), ...plan];
  }

  /* ---------- planning the next month ----------
     From the Monday of the second-to-last week on. A project is planned when somebody says so: settings.planned is { month: [project, …] }.
     Its Content Planning card says the same thing, so a project that has one is ticked there and nowhere else. A card for all
     projects says it for each of them once it is done, but one project's tick never closes it. */
  function planning(today) { const k = SR.weekOf(today); return k.w >= weeksIn(k.ym) - 1 ? { month: nextMonth(k.ym), from: k.ym, week: weeksIn(k.ym) - 1 } : null; }
  /* At the end of the planned month itself the card is about the month after it, whatever batch it says. */
  const about = (t, p) => t.month === p.from && t.week >= p.week || t.cycle === p.month && (t.month < p.month || t.month === p.month && t.week < weeksIn(p.month) - 1);
  const cardsOf = (tasks, p, brand) => tasks.filter(t => t.stage === 'pre' && /^\s*content planning\b/i.test(t.item) && (t.brand === brand || t.brand === 'all') && about(t, p));
  /* The open cards that say the same as "plan these projects". */
  function planCards(tasks, today, brands) { const p = planning(today); return p ? tasks.filter(t => !SR.stageDone(t) && brands.some(b => cardsOf([t], p, b).length)) : []; }
  const said = (settings, p, brand) => ((settings.planned || {})[p.month] || []).includes(brand);
  const isPlanned = (p, brand, { tasks, settings }) => said(settings, p, brand) || cardsOf(tasks, p, brand).some(SR.stageDone);
  /* The projects still to plan. null: it is not the time for it. */
  function toPlan({ tasks, settings, today }) { const p = planning(today), all = SR.activeBrands(settings).map(b => b.id); return p && all.length ? all.filter(b => !isPlanned(p, b, { tasks, settings })) : null; }
  /* What a tick has to write: { tasks } to tick or untick, { planned } for the settings, or, when both say so, both. */
  function tickPlan(brand, on, { tasks, settings, today }) {
    const p = planning(today); if (!p) return null; const cards = cardsOf(tasks, p, brand), was = said(settings, p, brand), old = settings.planned || {}, rest = (old[p.month] || []).filter(b => b !== brand);
    const write = l => Object.fromEntries([...Object.entries(old).filter(([m]) => m >= p.from && m !== p.month), [p.month, l]]);
    if (on) { const own = cards.find(t => t.brand === brand && !SR.stageDone(t)); return own ? { tasks: [own] } : { planned: write([...rest, brand]) }; }
    /* A card for all projects that opens again must not take the other projects with it. */
    const done = cards.filter(SR.stageDone), after = tasks.filter(t => !done.includes(t)), lost = SR.activeBrands(settings).map(b => b.id).filter(b => b !== brand && isPlanned(p, b, { tasks, settings }) && !isPlanned(p, b, { tasks: after, settings }));
    return { ...(done.length ? { tasks: done } : {}), ...(was || lost.length ? { planned: write([...rest, ...lost]) } : {}) };
  }

  /* ---------- Content Drafting ----------
     The detailed planning of a whole batch. Ticked, it says for every content of that batch which is still Planning that it is planned. One that
     is not can be put back, and is marked until it is. Its batch stands on the card, so what the card says is what happens. */
  const isJob = t => t.stage === 'pre' && /^\s*content (planning|drafting)\b/i.test(t.item);
  /* The batch a new one starts with: in the last two weeks of a month people work on the next. */
  const batchFor = t => t.week >= weeksIn(t.month) - 1 ? nextMonth(t.month) : t.month;
  const isDraft = t => t.stage === 'pre' && /^\s*content drafting\b/i.test(t.item);
  const draftMonth = t => t.cycle || t.month;
  const covers = (card, l, ym = draftMonth(card)) => SR.hasStatus(l) && (l[0].cycle || l[0].month) === ym && (card.brand === 'all' || l[0].brand === card.brand);
  /* What a change of the schedule brings along: the cards to write besides, the month they are of, and how many contents that is.
     Taken back, only what that very tick has planned goes back: plannedAt is the moment of the tick, and goes along when that is corrected. A second card for a batch that is drafted
     already changes nothing, or it would plan what somebody has put back. */
  function carry(tasks, writes) {
    const by = new Map(tasks.map(t => [t.id, t])), busy = new Set(writes.map(w => w.cid)), out = new Map(), moved = []; let month = '', all = null; const others = tasks.filter(t => isDraft(t) && t.done && !writes.some(w => w.id === t.id));
    writes.filter(isDraft).forEach(w => {
      const was = by.get(w.id), had = !!(was && was.done), on = !!w.done, stays = on && had, at = on && !had ? w.doneAt : (was || {}).doneAt; if (stays ? !w.doneAt || w.doneAt === at : on === had) return;
      const card = had ? was : w; if (!stays) month = draftMonth(card); all = all || byContent(tasks);
      all.filter(l => !busy.has(l[0].cid) && !out.has(l[0].cid) && covers(card, l) && !others.some(c => covers(c, l))).forEach(l => {
        const its = SR.phaseOf(l) === 'planned' && at && l.some(t => t.plannedAt && Date.parse(t.plannedAt) === Date.parse(at)), state = SR.stateOf(l), mine = state === 'planned' && its;
        if (stays) { if (its) moved.push(...l.map(t => ({ ...t, plannedAt: w.doneAt }))); return; }
        if (on ? state === 'none' : mine) out.set(l[0].cid, l.map(t => SR.setPhase({ ...t, plannedAt: '' }, on ? 'planned' : '', at)));
      });
    });
    return { writes: [...out.values()].flat().concat(moved), month, n: out.size };
  }
  /* The contents that are still Planning although their batch is drafted: content -> the card that says so, its first open step. */
  function unplanned(tasks) {
    const cards = tasks.filter(t => isDraft(t) && t.done), out = new Map(); if (!cards.length) return out;
    byContent(tasks).forEach(l => { if (!cards.some(c => covers(c, l)) || SR.stateOf(l) !== 'none') return; const t = l.filter(x => !SR.stageDone(x)).sort((a, b) => order(a) - order(b) || first(a, b))[0]; if (t) out.set(t.cid, t.id); }); return out;
  }
  /* The batch of a drafting card, to look through. fixed: planned because a step of it is done, so it cannot be put back. further: how many are being made already, or out. */
  function batchOf(tasks, card) {
    const month = draftMonth(card), l = byContent(tasks).filter(x => covers(card, x, month)).map(x => { const s = [...x].sort((a, b) => order(a) - order(b)); return { cid: x[0].cid, t: x.find(t => t.title) || x[0], post: s.find(t => t.stage === 'post') || s[0], state: SR.stateOf(x), fixed: SR.stateOf(x) === 'planned' && SR.stateOf(x.map(t => SR.setPhase(t, ''))) === 'planned' }; }).sort((a, b) => first(a.post, b.post)), open = l.filter(c => c.state === 'none' || c.state === 'planned');
    return { month, list: open, further: l.length - open.length };
  }

  return { isJob, batchFor, isDraft, draftMonth, carry, unplanned, batchOf, STATES, contents, nextOf, attention, planning, toPlan, isPlanned, planCards, tickPlan, lastDay };
});
