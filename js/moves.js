/* Moving cards to another week or day, by hand, from a card's menu or from its day: what will happen is said before, a week that gets
   too full asks first, a posting day that does not fit any more is asked for, and every move can be taken back at once.
   What has to be written comes from js/schedule-rules.js and js/calendar-rules.js. Loaded after js/app.js. */
window.Moves = (function () {
  const CR = window.CalendarRules, dayOf = CR.dayOf, onCal = d => !!(d.on || d.loose), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const after = writes => { const m = new Map(allTasks().map(t => [t.id, t])); writes.forEach(w => m.set(w.id, w)); return [...m.values()]; };

  /* ---------- a shoot day with lines a filter hides ---------- */
  /* Days whose hidden lines were opened, by their key. */
  const opened = new Set(), isHidden = t => (!visible(t) || Calendar.leaves(t)) && !opened.has(SR.dayKey(t));
  const show = b => opened.has(b.key) ? { ...b, members: b.all } : b;
  const tag = b => { const n = b.all.filter(t => !b.members.some(x => x.id === t.id)).length, on = opened.has(b.key); return n ? `<button type="button" class="tg hidb" data-hid="${esc(b.key)}" aria-expanded="${on}" title="${on ? _t('Hide them again') : _t('Not shown here. Press to see')}">${on ? _t('Show fewer') : _t`${n} hidden`}</button>` : ''; };
  const flip = key => { if (opened.has(key)) opened.delete(key); else opened.add(key); render(true); };
  /* The shoots of one day, asked for again after a question: whoever left that day meanwhile is not among them any more. */
  function team(ids) { const key = id => state.tasks[id] ? SR.dayKey(state.tasks[id]) : null, was = new Map(ids.map(id => [id, key(id)])); return (l = ids) => l.length > 1 || ids.length > 1 ? l.filter(id => key(id) !== null && key(id) === was.get(id)) : l; }
  const none = () => { toast(_t('Someone else moved this meanwhile, so nothing was changed.'), 3500); render(true); };
  /* What is done to a whole day is asked first when it would reach something that cannot be seen. True: it was done at once. */
  function whole(ids, word, go) {
    const list = ids.map(id => state.tasks[id]).filter(Boolean), hid = list.filter(isHidden), n = list.length; if (!hid.length) { go(ids); return true; }
    const seen = ids.filter(id => !hid.some(t => t.id === id)), now = team(ids), names = hid.map(nameOf).join(', ');
    (seen.length ? ask(_t`${word} all ${n} shoots of this day?`, _t`${hid.length === 1 ? _t('One is') : hid.length + ` ${_t('are')}`} hidden: ${names}.`, [{ label: seen.length === 1 ? _t('Only the one I see') : _t`Only the ${seen.length} I see`, value: 'seen' }, { label: _t`All ${n} shoots`, value: 'all', cls: 'ink' }, { label: _t('Cancel'), value: null }])
      : ask(_t`${word} what is hidden?`, _t`Only this would change, and it is hidden: ${names}.`, [{ label: `${word} ${n === 1 ? _t('it') : _t`all ${n}`}`, value: 'all', cls: 'ink' }, { label: _t('Cancel'), value: null }]))
      .then(a => { if (!a) { render(true); return; } const l = now(a === 'all' ? ids : seen); if (l.length) go(l); else none(); });
    return false;
  }

  /* ---------- what a move means ---------- */
  const planTo = (ids, d) => onCal(d) ? Calendar.planAt(ids, d) : SR.planMove(ids, d.m, Number(d.w), allTasks());
  const overOf = writes => SR.overtime(liveTasks(), liveOf(after(writes)), capDays());
  const half = n => SR.halfRound(n), overText = o => _t`${weekName(o.ym, o.w)} would be ${many(half(o.to - capDays()), 'day')} over`;
  /* The lines that hang under a card while it is held over a place. */
  function tell(ids, d) {
    const p = planTo(ids, d), was = state.tasks[ids[0]], t = p.writes.find(x => ids.includes(x.id)); if (!was || !t) return [];
    const a = dayOf(was), b = dayOf(t), week = weekName(t.month, t.week), out = [a && b ? `${stepDays(was, true)} → ${stepDays(t, true)}` : a ? `${stepDays(was, true)} → ${week}` : b ? _t`On ${stepDays(t, true)}` : `${weekName(was.month, was.week)} → ${week}`], o = overOf(p.writes);
    if (p.dateCleared) out.push(onCal(d) && d.loose !== 'any' ? _t('No posting day any more') : _t('You choose the posting day next')); if (p.daysCleared) out.push(_t('Say again how long the shoot takes')); if (o) out.push(overText(o));
    return out;
  }
  const dueAfter = t => { if (t.stage !== 'shoot') return ''; const p = assetInfo(t, siblings(t)); return p ? ` ${_t('· Assets due')} ` + SR.dayLong(p.due) + (p.clash === 'shoot' ? _t(', before the shoot') : '') : ''; };

  /* ---------- doing it ---------- */
  /* The step that was just made, taken back from the message about it. Something else came after it: then the undo button knows better.
     e: which step the message is about. Whoever waits for the save first asks for it with mark(), right after commit(). */
  const mark = () => undoStack[undoStack.length - 1];
  function undoToast(msg, ms = 6000, e = mark(), offer = Invite.tip(e)) {
    if (!canWrite || !e) { toast(msg, ms); return; }
    /* A shoot whose event is still on the old day: asked at once, so it is not offered beside Undo as well. */
    if (offer !== null || arguments.length < 4) Invite.after(e);
    toast(msg, ms, offer && offer.now ? null : offer, { label: _t('Undo'), run: () => { if (mark() === e) undo(); else toast(_t('Something else was changed since. Use the undo button above.'), 3500); } });
  }
  /* plan(ids) works out what to write, and once more after a question: someone else may have changed something meanwhile. True: done at once. */
  function make({ plan, ids, all, label, say }) {
    const now = team(ids), run = (p, l) => {
      if (!p.writes.length) return; const t = p.writes.find(x => l.includes(x.id)) || state.tasks[l[0]];
      commit(label, p.writes, [], [...l.map(id => 't:' + id), ...(all ? ['d:' + SR.dayKey(t)] : [])]); undoToast(say(t, p) + dueAfter(t) + (p.daysCleared ? ` ${_t('· Fill in the days again')}` : ''));
    };
    const first = plan(ids), o = first.writes.length && overOf(first.writes); if (!o) { run(first, ids); return true; }
    willOvertime(allTasks(), after(first.writes), true).then(ok => { if (!ok) return; const l = now(); if (l.length) run(plan(l), l); else none(); }); return false;
  }
  const listOf = ids => ids.map(id => state.tasks[id]).filter(Boolean);
  function toWeek(ids, ym, w, all) {
    const list = listOf(ids), name = labelOf(list), t = list[0], plan = (l = ids) => SR.planMove(l, ym, w, allTasks()); if (!plan().writes.length) return true;
    const go = () => make({ plan, ids, all, label: `${_t('Move')} ` + name, say: x => _t`${name} moved to ${weekName(ym, w)}${x.workDate ? ' · ' + stepDays(x) : ''}` });
    if (list.length > 1 || t.stage !== 'post' || !t.date) return go();
    /* A posting day belongs to its week: it goes along, is chosen again, or is left open. */
    const same = SR.moveWeek({ ...t, workDate: t.date }, ym, w).workDate;
    ask(_t`Which day in ${weekName(ym, w)}?`, _t`${name} was to be posted on ${SR.dayLong(t.date)}.`, [{ label: SR.dayLong(same), value: 'same', cls: 'ink' }, { label: _t('Choose a day'), value: 'pick' }, { label: _t('No day yet'), value: 'none' }, { label: _t('Cancel'), value: null }])
      .then(a => { if (a === 'same') toDay(ids, same); else if (a === 'none') go(); else if (a === 'pick') pickDay(ids[0], { x: innerWidth / 2 - 150, y: innerHeight / 3 }, same, go); });
    return false;
  }
  /* ds '': no day any more, it stays in its week. span: how many days follow, when that was chosen too. */
  function toDay(ids, ds, all, span) {
    const list = listOf(ids), name = labelOf(list), t = list[0]; if (!t) return true;
    return make({ plan: l => ds ? CR.planDay(l, ds, allTasks(), span) : CR.planLoose(l, t.month, t.week, allTasks()), ids, all, label: (ds ? `${_t('Plan')} ` : `${_t('Move')} `) + name, say: x => ds ? `${name} ${t.stage === 'post' ? _t('is posted on') : _t('is on')} ${stepDays(x, true)}` : _t`${name} is in ${weekName(x.month, x.week)}, without a day` });
  }
  /* The small month for a card. A shoot that is filmed with others: all of them together, or one of them. near: where to open it.
     bare: what "No day" does, when it is on its way to another week. */
  function pickDay(id, at, near, bare) {
    const t = state.tasks[id]; if (!t || !canWrite) return; const key = SR.dayKey(t), day = key ? allTasks().filter(x => SR.dayKey(x) === key) : [], group = day.length > 1, now = team(day.map(x => x.id)), value = near || dayOf(t);
    DayPick.open({ title: _t`${stageOf(t.stage).name} day`, value, ...(t.stage === 'post' || near ? {} : { range: canSpan, end: SR.spanOf(t) ? SR.endOf(t) : '' }), near: SR.weekStart(t.month, t.week), none: dayOf(t) ? _t('No day') : '',
      who: group ? [{ v: 'all', l: _t`All ${day.length} shoots of this day` }, ...day.map(x => ({ v: x.id, l: _t`Only ${nameOf(x)}` }))] : [],
      pick: (ds, who, end) => { if (!ds && bare) { bare(); return; } const ids = who === 'all' ? now() : [who || id]; if (!ids.length) none(); else if (ds !== dayOf(t) || who || end !== undefined) toDay(ids, ds, who === 'all', end === undefined ? undefined : end ? SR.nights(ds, end) : 0); } }, at);
  }
  /* Every week around now, for "Move to…". */
  function pickWeek(id, el, at) {
    const t = state.tasks[id], out = []; for (let m = addMonths(NOW.ym, -1), end = addMonths(NOW.ym, 4); m <= end; m = addMonths(m, 1)) for (let w = 1; w <= weeksIn(m); w++) out.push({ v: m + '|' + w, l: weekName(m, w), hint: m === t.month && w === t.week ? _t('Here now') : m === NOW.ym && w === NOW.w ? _t('This week') : weekRange(m, w) });
    openMenu(el, out, { at, tall: true, pick: v => { const [ym, w] = v.split('|'); toWeek([id], ym, Number(w)); } });
    /* It opens at the week the card is in. */
    const i = out.findIndex(x => x.hint === _t('Here now')), n = menu.children[i]; if (n) setTimeout(() => { menu.scrollTop = Math.max(0, n.offsetTop - 60); n.focus({ preventScroll: true }); }, 40);
  }
  return { show, tag, flip, whole, isHidden, tell, make, mark, undoToast, toWeek, toDay, pickDay, pickWeek, overText };
})();
