/* Moving cards to another week or day, by hand, from a card's menu or from its day: what will happen is said before, a week that gets
   too full asks first, a posting day that does not fit any more is asked for, and every move can be taken back at once.
   What has to be written comes from js/schedule-rules.js and js/calendar-rules.js. Loaded after js/app.js. */
window.Moves = (function () {
  const CR = window.CalendarRules, dayOf = CR.dayOf, onCal = d => !!(d.on || d.loose), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const after = writes => { const m = new Map(allTasks().map(t => [t.id, t])); writes.forEach(w => m.set(w.id, w)); return [...m.values()]; };

  /* ---------- a shoot day with lines a filter hides ---------- */
  /* Days whose hidden lines were opened, by their key. */
  const opened = new Set(), isHidden = t => !visible(t) && !opened.has(SR.dayKey(t));
  const show = b => opened.has(b.key) ? { ...b, members: b.all } : b;
  const tag = b => { const n = b.all.filter(t => !b.members.some(x => x.id === t.id)).length, on = opened.has(b.key); return n ? `<button type="button" class="tg hidb" data-hid="${esc(b.key)}" aria-expanded="${on}" title="${on ? 'Hide them again' : 'Hidden by a filter. Press to see'}">${on ? 'Show fewer' : n + ' hidden'}</button>` : ''; };
  const flip = key => { if (opened.has(key)) opened.delete(key); else opened.add(key); render(true); };
  /* What is done to a whole day is asked first when it would reach something that cannot be seen. True: it was done at once. */
  function whole(ids, word, go) {
    const list = ids.map(id => state.tasks[id]).filter(Boolean), hid = list.filter(isHidden); if (!hid.length || hid.length === list.length) { go(ids); return true; }
    const seen = ids.filter(id => !hid.some(t => t.id === id));
    ask(`${word} all ${list.length} shoots of this day?`, `${hid.length === 1 ? 'One is' : hid.length + ' are'} hidden by a filter: ${hid.map(nameOf).join(', ')}.`, [{ label: seen.length === 1 ? 'Only the one I see' : `Only the ${seen.length} I see`, value: 'seen' }, { label: `All ${list.length} shoots`, value: 'all', cls: 'ink' }, { label: 'Cancel', value: null }])
      .then(a => { if (a) go(a === 'all' ? ids : seen); else render(true); });
    return false;
  }

  /* ---------- what a move means ---------- */
  const planTo = (ids, d) => onCal(d) ? Calendar.planAt(ids, d) : SR.planMove(ids, d.m, Number(d.w), allTasks());
  const overOf = writes => SR.overtime(allTasks(), after(writes), capDays());
  const half = n => SR.halfRound(n), overText = o => `${weekName(o.ym, o.w)} would be ${many(half(o.to - capDays()), 'day')} over`;
  /* The lines that hang under a card while it is held over a place. */
  function tell(ids, d) {
    const p = planTo(ids, d), was = state.tasks[ids[0]], t = p.writes.find(x => ids.includes(x.id)); if (!was || !t) return [];
    const a = dayOf(was), b = dayOf(t), week = weekName(t.month, t.week), out = [a && b ? `${SR.dayLong(a)} → ${SR.dayLong(b)}` : a ? `${SR.dayLong(a)} → ${week}` : b ? `On ${SR.dayLong(b)}` : `${weekName(was.month, was.week)} → ${week}`], o = overOf(p.writes);
    if (p.dateCleared) out.push(onCal(d) ? 'No posting day any more' : 'You choose the posting day next'); if (p.daysCleared) out.push('Say again how long the shoot takes'); if (o) out.push(overText(o));
    return out;
  }
  const dueAfter = t => { if (t.stage !== 'shoot') return ''; const p = assetInfo(t, siblings(t)); return p ? ' · Assets due ' + SR.dayLong(p.due) : ''; };

  /* ---------- doing it ---------- */
  /* The step that was just made, taken back from the message about it. Something else came after it: then the undo button knows better. */
  function undoToast(msg, ms = 6000) {
    const e = undoStack[undoStack.length - 1]; if (!canWrite || !e) { toast(msg, ms); return; }
    toast(msg, ms, { label: 'Undo', run: () => { if (undoStack[undoStack.length - 1] === e) undo(); else toast('Something else was changed since. Use the undo button above.', 3500); } });
  }
  /* plan() works out what to write, and once more after a question: someone else may have changed something meanwhile. True: done at once. */
  function make({ plan, ids, all, label, say }) {
    const run = p => {
      if (!p.writes.length) return; const t = p.writes.find(x => ids.includes(x.id)) || state.tasks[ids[0]];
      commit(label, p.writes, [], [...ids.map(id => 't:' + id), ...(all ? ['d:' + SR.dayKey(t)] : [])]); undoToast(say(t, p) + dueAfter(t) + (p.daysCleared ? ' · Fill in the days again' : ''));
    };
    const first = plan(), o = first.writes.length && overOf(first.writes); if (!o) { run(first); return true; }
    willOvertime(allTasks(), after(first.writes), true).then(ok => { if (ok) run(plan()); }); return false;
  }
  const listOf = ids => ids.map(id => state.tasks[id]).filter(Boolean);
  function toWeek(ids, ym, w, all) {
    const list = listOf(ids), name = labelOf(list), t = list[0], plan = () => SR.planMove(ids, ym, w, allTasks()); if (!plan().writes.length) return true;
    const go = () => make({ plan, ids, all, label: 'Move ' + name, say: x => `${name} moved to ${weekName(ym, w)}${x.workDate ? ' · ' + SR.dayShort(x.workDate) : ''}` });
    if (list.length > 1 || t.stage !== 'post' || !t.date) return go();
    /* A posting day belongs to its week: it goes along, is chosen again, or is left open. */
    const same = SR.moveWeek({ ...t, workDate: t.date }, ym, w).workDate;
    ask(`Which day in ${weekName(ym, w)}?`, `${name} was to be posted on ${SR.dayLong(t.date)}.`, [{ label: SR.dayLong(same), value: 'same', cls: 'ink' }, { label: 'Choose a day', value: 'pick' }, { label: 'No day yet', value: 'none' }, { label: 'Cancel', value: null }])
      .then(a => { if (a === 'same') toDay(ids, same); else if (a === 'none') go(); else if (a === 'pick') pickDay(ids[0], { x: innerWidth / 2 - 150, y: innerHeight / 3 }, same); });
    return false;
  }
  /* ds '': no day any more, it stays in its week. */
  function toDay(ids, ds, all) {
    const list = listOf(ids), name = labelOf(list), t = list[0]; if (!t) return true;
    return make({ plan: () => ds ? CR.planDay(ids, ds, allTasks()) : CR.planLoose(ids, t.month, t.week, allTasks()), ids, all, label: (ds ? 'Plan ' : 'Move ') + name, say: x => ds ? `${name} ${t.stage === 'post' ? 'is posted on' : 'is on'} ${SR.dayLong(ds)}` : `${name} is in ${weekName(x.month, x.week)}, without a day` });
  }
  /* The small month for a card. A shoot that is filmed with others: all of them together, or one of them. near: where to open it. */
  function pickDay(id, at, near) {
    const t = state.tasks[id]; if (!t || !canWrite) return; const key = SR.dayKey(t), day = key ? allTasks().filter(x => SR.dayKey(x) === key) : [], group = day.length > 1, value = near || dayOf(t);
    DayPick.open({ title: `${stageOf(t.stage).name} day`, value, near: SR.weekStart(t.month, t.week), none: dayOf(t) ? 'No day' : '',
      who: group ? [{ v: 'all', l: `All ${day.length} shoots of this day` }, ...day.map(x => ({ v: x.id, l: `Only ${nameOf(x)}` }))] : [],
      pick: (ds, who) => { const ids = who === 'all' ? day.map(x => x.id) : [who || id]; if (ds !== dayOf(t) || who) toDay(ids, ds, who === 'all'); } }, at);
  }
  /* Every week around now, for "Move to…". */
  function pickWeek(id, el, at) {
    const t = state.tasks[id], out = []; for (let m = addMonths(NOW.ym, -1), end = addMonths(NOW.ym, 4); m <= end; m = addMonths(m, 1)) for (let w = 1; w <= weeksIn(m); w++) out.push({ v: m + '|' + w, l: weekName(m, w), hint: m === t.month && w === t.week ? 'Here now' : m === NOW.ym && w === NOW.w ? 'This week' : weekRange(m, w) });
    openMenu(el, out, { at, tall: true, pick: v => { const [ym, w] = v.split('|'); toWeek([id], ym, Number(w)); } });
    /* It opens at the week the card is in. */
    const i = out.findIndex(x => x.hint === 'Here now'), n = menu.children[i]; if (n) setTimeout(() => { menu.scrollTop = Math.max(0, n.offsetTop - 60); n.focus({ preventScroll: true }); }, 40);
  }
  return { show, tag, flip, whole, isHidden, tell, make, undoToast, toWeek, toDay, pickDay, pickWeek, overText };
})();
