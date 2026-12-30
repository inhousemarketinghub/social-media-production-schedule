/* A shoot day in the person's own Google Calendar, without leaving Schedule: the row in the editor, the line in a card's menu, the offer
   after a save, and the small window that makes, changes or deletes the event. A cloud function does it at Google
   (supabase/functions/calendar) and Google writes to the guests. Nothing is sent before a button is pressed, because every change is a
   mail to everybody invited. When a shoot gets another day it is asked at once whether the event goes along, also one that a colleague made
   (behind, along). Who is usually invited, the usual time and each brand's place are kept with My view (look.js).
   Rules: js/invite-rules.js. Loaded after app.js. */
window.Invite = (function () {
  const IR = window.InviteRules, OV = '#invOv', LEFT = 'sm-to-google', KEPT = 'sm-from-google', body = $('#invBody'), go = $('#invGo'), del = $('#invDel'), mail = () => $('#invMail');
  const cal = () => Look.get().cal, put = c => Look.set({ cal: IR.touch(c, new Date().toISOString()) });
  /* st: what the function said last. ready: this app has its keys from Google; until then nothing of all this is shown.
     google: whose calendar is linked. events: see match() in the rules. turn, done, fly: questions asked, answered, and still open.
     came: what Google sent back in the address when this page was opened by coming back from there. me: who is signed in to Schedule. */
  let src = null, st = { ready: false, google: '', events: [] }, turn = 0, done = 0, fly = 0, again = false, at = 0, came = null, landing = false, me = '';
  /* cur: the shoot the window is about. ev: the event that is changed, null for a new one. form: time and place of this event.
     skip: who is left out of it. more: who is invited to this one only. typed: what stands in the guest field.
     time: a start or an end that is still being typed. fresh: the name a new event gets, the same when it is tried again.
     touched: something was changed. quiet: only the reminder, which no guest hears of. rang: a reminder was chosen. noted: the note was written.
     was: what the window showed. */
  let cur = null;

  /* ---------- the function ---------- */
  const cloud = sb => async (action, o = {}) => {
    const { data, error } = await sb.functions.invoke('calendar', { body: { action, ...o } }); if (!error) return data;
    const said = error.context && error.context.json ? await error.context.json().catch(() => null) : null; return { ok: false, error: said && said.error ? _t(said.error) : _t('No answer. Check the internet and try again.') };
  };
  async function call(action, o) {
    const mine = ++turn, from = done; fly++; let r; try { r = await src(action, o); } catch (e) { r = null; } r = r || { ok: false, error: _t('No answer. Check the internet and try again.') };
    /* Two questions on their way at once: nobody knows which answer is the newer one. What was just done is shown, and as soon as nothing
       is on its way any more it is asked again how things stand. */
    fly--; const alone = mine === turn && from === done; done++; if (!alone) again = true;
    if (r.events && (alone || !['state', 'get'].includes(action))) { st = { ready: !!r.ready, google: r.google || '', events: r.events }; at = Date.now(); shown(); }
    if (again && !fly) { again = false; call('state'); } return r;
  }
  /* What is drawn of it elsewhere: the cards, the editor underneath, the profile. */
  function shown() { renderSoon(); try { if (typeof ed !== 'undefined' && ed) drawEditor(false); } catch (e) { /* goes on without it */ } Profile.look(); if (cur && isOpen() && !cur.busy) { adopt(); draw(); } }
  async function load(now) { if (src && !(cur && cur.busy) && (now || Date.now() - at > 20000)) { at = Date.now(); await call('state'); } }
  const isOpen = () => $(OV).classList.contains('show'), on = () => st.ready && canWrite, linked = () => on() && !!st.google;

  /* ---------- linking, once ---------- */
  const tab = (v, k = LEFT) => { try { const was = sessionStorage.getItem(k); if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); return was; } catch (e) { return null; } }, here = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const word = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  async function link() { const w = word(), r = await call('start', { state: w, back: here() }); if (!r.ok || !r.url) { toast(r.error || _t('Could not open Google. Try again in a moment.'), 4500); return; } tab(w + ' ' + me); location.assign(r.url); }
  /* Coming back. Runs before the sign-in reads the address. Only an answer to the question this tab asked is taken. The sign-in to Schedule
     may have run out meanwhile, and signing in opens the page anew: so the tab keeps the answer until somebody is in. */
  function back() {
    const [w, who = ''] = (tab('') || '').split(' '), q = new URLSearchParams(location.search), s = q.get('state') || ''; if (!/^[0-9a-f]{32}$/.test(s) || !(q.has('code') || q.has('error'))) return;
    /* An answer that this tab did not ask for is not used, but it is said that nothing was linked. */
    came = { code: s === w ? q.get('code') || '' : '', who, at: Date.now() }; tab(JSON.stringify(came), KEPT); history.replaceState(null, '', location.pathname);
  }
  /* An answer is good for the person who asked, and for about ten minutes at Google. */
  function answer() { let c = came; const k = tab('', KEPT); came = null; if (!c && k) { try { c = JSON.parse(k); } catch (e) { return null; } } return c && { code: c.who === me && Date.now() - c.at < 6e5 ? c.code : '' }; }
  async function use(source, id = '') {
    src = source; me = id; const c = answer(); if (!c) { await load(true); return; }
    if (!c.code) { await load(true); toast(_t('Google Calendar was not linked. Try again in Profile.'), 5000); return; }
    landing = true; Profile.show(); const r = await call('finish', { code: c.code, back: here() }); landing = false; if (!r.events) await load(true); Profile.look(); toast(r.ok ? _t('Google Calendar is linked. Shoot days can go into it now.') : r.error, r.ok ? 4000 : 7000);
  }
  async function unlink() {
    const n = st.events.filter(e => e.mine && e.day >= today()).length, yes = await ask(_t('Unlink Google Calendar?'), n ? _t`${n === 1 ? _t('The event that is') : _t`The ${n} events that are`} still to come stay in your calendar. Schedule cannot change them any more.` : _t('Schedule cannot make events in your calendar any more.'), [{ label: _t('Cancel'), value: null }, { label: _t('Unlink'), value: 'yes', cls: 'danger' }]); if (!yes) return;
    const r = await call('unlink'); toast(r.ok ? _t('Google Calendar is not linked any more.') : r.error, 3500);
  }

  /* ---------- on a card ---------- */
  /* The day of a shoot, or its first and last one, in the way events are compared (IR.span). */
  const when = t => IR.span({ day: t.workDate || '', until: SR.endOf(t) }), dayNow = id => { const t = state.tasks[id]; return t ? when(t) : undefined; }, crewOf = t => t.workDate ? [t, ...SR.dayMates(t, allTasks())].sort((a, b) => a.id < b.id ? -1 : 1) : [t], isShoot = t => !!t && t.stage === 'shoot' && t.brand !== 'all';
  const noteOf = l => l.filter(t => (t.note || '').trim()).map(t => (l.length > 1 ? nameOf(t) + ': ' : '') + t.note.trim()).join('\n');
  /* The note of an event: what was written for it. An event from before took the one of the cards along (note), without keeping it. */
  const older = e => !!e.note && e.text === undefined, textOf = (e, l) => older(e) ? noteOf(l) : e.text || '';
  /* What the guests read, in short. The links are not in it: a page in Notion that was made later is no news for them. */
  const sigOf = (l, note) => IR.mark([title(l), ...l.map(nameOf).sort(), note ? noteOf(l) : ''].join('\n'));
  /* other: the day fits and the shoots do, but a name or the note is not what the guests were told. */
  const fit = t => { const l = crewOf(t), m = IR.match(st.events, l.map(x => x.id), when(t), dayNow); return m.state === 'same' && m.main.sig && m.main.sig !== sigOf(l, older(m.main)) ? { ...m, state: 'changed', words: true } : m; }, oldDay = m => m.main || m.left[0], evDays = (e, long = true) => daysText(e.day, e.until, long);
  /* The event that still says the old day: our own, else the one of a colleague; that one only as long as it or the shoot is still to come.
     can: it can be moved from here. apart: its shoots went to different days, so there is no one day to move it to. */
  function behind(t) { if (!on() || !isShoot(t) || SR.isShot(t)) return null; const m = fit(t); if (m.state === 'moved') return m.main ? { e: m.main, mine: true, can: !m.extra.length && !apart(m.main, t) } : null; const l = m.old.filter(e => (e.until || e.day) >= today() || SR.endOf(t) >= today()), e = l.find(x => x.id) || l[0]; return e ? { e, mine: false, can: !!e.id && !apart(e, t), apart: apart(e, t) } : null; }
  const apart = (e, t) => e.tasks.some(id => ![undefined, when(t)].includes(dayNow(id)));
  const whose = b => { const p = !b.mine && b.e.by && state.people.find(x => x.id === b.e.by); return b.mine ? _t('Your calendar') : p ? _t`${p.name}’s calendar` : _t('A colleague’s calendar'); };
  /* The one question. n: how many guests get a mail from Google. named: say which shoot it is about; after a save that was just said. */
  function asks(t, b, named) {
    const n = b.mine ? b.e.guests.length : b.e.n || 0, many = SR.spanOf(t) > 0, d = evDays(b.e); return { title: _t`Update the calendar to ${stepDays(t, true)} too?`, msg: [named ? _t`${whose(b)} still says ${d} for ${nameOf(t)}.` : _t`${whose(b)} still says ${d}.`,
      many === !!b.e.until ? _t('Time, place and guests stay.') : many ? _t('It becomes whole days; place and guests stay.') : _t('It becomes one whole day; place and guests stay.'), n === 1 ? _t('Google emails the guest.') : n ? _t`Google emails the ${n} guests.` : ''].filter(Boolean).join(window.Lang && window.Lang.zh ? '' : ' ') };
  }
  const NOTNOW = () => ({ label: _t('Not now'), value: null }); let asking = false;
  /* sure: it was asked already. True when the event was moved. */
  async function along(id, sure) {
    const t0 = state.tasks[id], b = t0 && behind(t0); if (!b || !t0.workDate || asking) return false; if (!b.can) { if (b.mine) open(t0); else toast(b.apart ? _t`This event is for several shoots that are on different days now. Ask whoever made it to change it.` : _t`${whose(b)} cannot be reached from here. Ask them to change the event.`, 6000); return false; }
    asking = true; try {
      const q = asks(t0, b, true); if (!sure && await ask(q.title, q.msg, [NOTNOW(), { label: _t('Update Calendar'), value: 'yes', cls: 'ink' }]) !== 'yes') return false;
      /* The cloud looks up the day by itself, so what was just changed has to be there first. */
      await saveQueue; const t = state.tasks[id]; if (!t || !t.workDate) return false; const r = await call('move', { id: b.e.id, day: t.workDate, ...(SR.spanOf(t) ? { until: SR.endOf(t) } : {}) }), n = b.mine ? b.e.guests.length : b.e.n || 0;
      toast(r.ok ? _t`Calendar updated · ${stepDays(t, true)}` + (n ? ` ${_t`· Google emails ${n === 1 ? _t('the guest') : _t`the ${n} guests`}`}` : '') : r.error, r.ok ? 5000 : 7000); return !!r.ok;
    } finally { asking = false; }
  }
  const moves = step => step ? step.ops.filter(o => o.kind === 'task' && o.now && isShoot(o.now) && (o.was ? when(o.was) : '') !== when(o.now)) : [];
  /* A colleague may have put it into their calendar a moment ago. */
  const news = async step => { if (on() && moves(step).length) await load(); };
  /* After a card was dragged, a day was picked, or something was undone: asked at once, one event after the other. Not over a window that is open: the card says it too. */
  async function after(step) {
    if (!on() || !moves(step).length) return; await saveQueue; await news(step); for (let i = 0; i < 5; i++) { if (document.querySelector('.ov.show')) return; const o = tip(step); if (!o || !o.now || !await o.run()) return; }
  }
  /* The editor's Calendar row. Only what is saved can be in a calendar: a day that is not saved yet shows nothing, the editor asks after Create or Save. */
  function row(r) {
    if (!on()) return ''; const t = state.tasks[r.id], b = l => `<button type="button" class="addb" data-e="cal">${l}</button>`, late = s => `<small class="late">${s}</small>`;
    if (!t || when(t) !== when(r)) return ''; const m = fit(t), far = behind(t); if (far && !far.mine) return late(_t`${whose(far)}: still on ${evDays(far.e)}`) + (far.can && t.workDate ? `<button type="button" class="addb" data-e="along">${_t('Update Calendar')}</button>` : ''); if (m.state === 'none') return !t.workDate ? '' : (m.away ? `<small>${_t('In your other Google Calendar')}</small>` : m.others ? `<small>${_t('A colleague has it')}</small>` : '') + b(m.away ? _t('Add here too') : m.others ? _t('Add to mine') : _t('Add to Calendar'));
    if (m.state === 'unsure') return `<small>${_t('No answer from Google yet')}</small>${b(_t('Look'))}`;
    return m.state === 'same' ? `<small>${_t`In your calendar · ${IR.when(m.main)}`}</small>${b(_t('Change'))}` : late(m.state === 'moved' ? _t`Still on ${evDays(oldDay(m))}` : m.words ? _t('Name or note changed') : _t('Contents changed')) + b(_t('Update'));
  }
  /* The line in a card's menu. */
  function menu(t) { if (!on() || !isShoot(t)) return []; const m = fit(t), far = behind(t); if (far && !far.mine && t.workDate) return [{ v: 'cal', l: _t('Update Calendar…') }]; return m.state === 'none' && !t.workDate ? [] : [{ v: 'cal', l: { none: _t('Add to Google Calendar…'), same: _t('In your calendar…'), unsure: _t('In your calendar…') }[m.state] || _t('Update Google Calendar…') }]; }
  /* From the menu of a card: the question when the event of a colleague is behind, else the window. */
  const act = (t, from) => { const b = behind(t); if (b && !b.mine && t.workDate) along(t.id); else open(t, from); };
  /* On the card itself only what is wrong: the guests were told another day. Everybody who can plan sees it, whoever made the event, and a press puts it right. */
  function tag(t) {
    const b = behind(t); if (b && t.workDate) return `<button type="button" class="tg late calb" data-along="${esc(t.id)}" data-say="cal" title="${esc(_t`${whose(b)} still says ${evDays(b.e)}. Press to update it`)}">${_t`Calendar: ${evDays(b.e, false)}`}</button>`; if (b && !b.mine) return `<span class="tg late" data-say="cal" title="${esc(_t`${whose(b)} still has it`)}">${_t`Calendar: ${evDays(b.e, false)}`}</span>`;
    if (!linked() || !isShoot(t) || SR.isShot(t)) return ''; const m = fit(t); return m.state === 'moved' ? `<span class="tg late" data-say="cal" title="${_t('The event in your Google Calendar is still on that day')}">${_t`Calendar: ${evDays(oldDay(m), false)}`}</span>` : '';
  }
  /* Beside Undo, after a save, a move or a deletion. step: what was just done (pushUndo in app.js). A shoot the calendar has on another day
     comes first, then one that got a day. What has passed or is filmed needs no invitation. ask: the same as a question, for after the editor. */
  function tip(step) {
    if (!on() || !step) return null; const ops = step.ops.filter(o => o.kind === 'task' && isShoot(o.now || o.was)), day = t => t ? when(t) : '', out = ops.filter(o => !o.now);
    const lost = linked() && IR.orphans(st.events, out.map(o => o.id), dayNow)[0]; if (lost) return { label: _t('Delete event'), run: () => remove(lost) };
    const moved = ops.filter(o => o.now && day(o.was) !== day(o.now)).map(o => state.tasks[o.id]).filter(Boolean), to = (t, label, title, msg) => ({ label, ask: { title, msg }, run: () => { const x = state.tasks[t.id]; if (x) open(x); } });
    /* now: worth a question of its own, not only a button. yes: what it does once that was asked. */
    const late1 = moved.find(t => { const b = behind(t); return b && b.can && t.workDate && SR.endOf(t) >= today(); }); if (late1) return { label: _t('Update Calendar'), now: true, ask: asks(late1, behind(late1)), run: () => along(late1.id), yes: () => along(late1.id, true) };
    if (!linked()) return null; const old = moved.find(t => fit(t).state === 'moved'); if (old) return to(old, _t('Update Calendar'), _t('Update your calendar?'), _t`The shoot ${old.workDate ? _t`is on ${stepDays(old, true)} now` : _t('has no day now')}. Your calendar still says ${evDays(oldDay(fit(old)))}.`); const fresh = moved.find(t => { const m = fit(t); return m.state === 'none' && !m.others && !m.old.length && !m.away && t.workDate && SR.endOf(t) >= today() && !SR.isShot(t); }); return fresh ? to(fresh, _t('Add to Calendar'), _t('Add the shoot to your calendar?'), _t`The shoot is on ${stepDays(fresh, true)}.`) : null;
  }

  /* ---------- the window ---------- */
  const brandName = t => t.brand ? brandOf(t.brand).name : '', spot = t => t.brand || '_', title = l => IR.what({ brands: l.map(brandName), contents: l.map(nameOf) }), same = l => JSON.stringify([when(l[0]), l.map(t => t.id).sort(), sigOf(l, false)]), touch = quiet => { cur.quiet = quiet === true && (!cur.touched || cur.quiet); cur.touched = true; };
  /* Whose calendar it is comes anyway, and is no guest. */
  const listed = () => cal().guests.map(g => g.id).filter(id => id !== st.google), guests = () => [...listed().filter(id => !cur.skip.includes(id)), ...cur.more.filter(id => !listed().includes(id) && !cur.skip.includes(id))];
  /* also: events that will be put together with this one. Everybody who was invited to one of them stays invited. */
  function fill(ev, also = []) {
    const c = cal(), t = state.tasks[cur.id], who = ev ? [...new Set([ev, ...also].flatMap(e => e.guests.map(g => g.id)))] : listed(), list = listed(); cur.ev = ev ? ev.id : null; cur.touched = cur.quiet = cur.rang = cur.noted = false; cur.time = null;
    cur.form = ev ? { from: ev.from, to: ev.to, /* Several days go in whole; when it is one day again, the usual choice counts. */ whole: ev.until ? c.whole : ev.whole, place: ev.place || '', ...rings(ev), text: [...new Set([ev, ...also].map(e => textOf(e, crewOf(t))).filter(Boolean))].join('\n').slice(0, IR.MAX_NOTES) } : { from: c.from, to: c.to, whole: c.whole, place: IR.placeOf(c, spot(t)), alert: IR.alertIn(c.alert), alertDay: IR.alertIn(c.alertDay), text: '' };
    /* Two events become one: so do their notes. */
    if (ev && cur.form.text !== textOf(ev, crewOf(t))) cur.noted = true; cur.skip = list.filter(id => !who.includes(id)); cur.more = who.filter(id => !list.includes(id));
  }
  /* The reminders of an event, for hours and for whole days. It has one of the two; the other is there for when All day is switched. */
  function rings(ev) { const r = ev.remind || null; return ev.whole ? { alertDay: r, alert: r && IR.alertIn(cal().alert) } : { alert: r, alertDay: IR.alertsWhole(r) }; }
  const wholeNow = t => cur.form.whole || SR.spanOf(t) > 0, ringKey = t => wholeNow(t) ? 'alertDay' : 'alert';
  const ringText = (n, whole) => {
    if (whole) { const d = Math.ceil(n / 1440), m = d * 1440 - n, h = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; return d < 1 ? _t`On the day at ${h}` : d === 1 ? _t`The day before at ${h}` : _t`${d} days before at ${h}`; }
    if (!n) return _t('When it starts'); const [q, one, many] = n % 1440 === 0 ? [n / 1440, _t('1 day before'), x => _t`${x} days before`] : n % 60 === 0 ? [n / 60, _t('1 hour before'), x => _t`${x} hours before`] : [n, _t('1 minute before'), x => _t`${x} minutes before`]; return q === 1 ? one : many(q);
  };
  /* Like on a phone: one reminder, and when there is one, room for a second. */
  function ringRows(t) {
    const w = wholeNow(t), l = cur.form[ringKey(t)], opt = (v, s, on) => `<option value="${v}"${on ? ' selected' : ''}>${s}</option>`, nums = now => [...new Set([...(w ? IR.ALERTS_DAY : IR.ALERTS), ...(now === undefined ? [] : [now])])].sort((a, b) => a - b);
    const line = (i, name, o) => `<div class="gr" data-key="al${i}"><label for="invAl${i}">${name}</label><div class="gv"><select id="invAl${i}">${o}</select></div></div>`, has = l && l.length;
    return line(0, _t('Reminder'), opt('std', _t('As set in Google Calendar'), !l) + opt('none', _t('None'), l && !l.length) + nums(has ? l[0] : undefined).map(n => opt(n, ringText(n, w), has && n === l[0])).join(''))
      + (has ? line(1, _t('Second reminder'), opt('none', _t('None'), l.length < 2) + nums(l[1]).filter(n => n !== l[0]).map(n => opt(n, ringText(n, w), n === l[1])).join('')) : '');
  }
  function ring(i, v) {
    const k = ringKey(state.tasks[cur.id]), l = cur.form[k] || [], rest = l.slice(i + 1), n = Number(v), next = v === 'std' ? null : v === 'none' ? i ? [l[0], ...rest] : [] : [...l.slice(0, i), n, ...rest.filter(x => x !== n)]; cur.rang = true; touch(true); cur.form = { ...cur.form, [k]: next };
    if (cur.ev) draw(); else put({ ...cal(), [k]: IR.alertOut(next) });
  }
  const refill = t => { const m = fit(t); fill(m.main, m.extra); };
  /* The calendar is not as the window thought: the event came to be meanwhile (another tab, a late answer), or it is gone. */
  function adopt() {
    const t = state.tasks[cur.id]; if (!t) return; const has = cur.ev && st.events.some(e => e.id === cur.ev && e.mine); if (!cur.touched) { if (!has && cur.ev === cur.fresh) cur.fresh = word(); refill(t); return; }
    if (has) return; const { main } = fit(t); if (cur.ev === cur.fresh) cur.fresh = word(); cur.ev = main ? main.id : null;
  }
  const evNow = () => cur.ev ? st.events.find(e => e.id === cur.ev && e.mine) || null : null;
  function draw() {
    const t = state.tasks[cur.id]; if (!t) { cur = null; closeOv(OV); toast(_t('This shoot is not in the schedule any more.'), 4000); return; }
    const l = crewOf(t), m = fit(t), day = t.workDate || '', ev = evNow(), f = cur.form, who = guests(), D = e => `<b>${evDays(e)}</b>`, many = SR.spanOf(t) > 0; cur.was = same(l);
    const top = `<div class="inv-top" data-key="top"><b>${esc(title(l))}</b><span>${day ? stepDays(t, true) : _t('No day yet')}${l.length > 1 ? ' · ' + esc(l.map(nameOf).join(', ')) : ''}</span></div>`;
    if (!st.google) {
      Motion.morph(body, top + `<p class="gf inv-how" data-key="how">${_t('Link your Google Calendar once. From then on Schedule puts shoot days into it by itself, and Google invites the guests. You never have to open Google Calendar for it.')}</p><div class="grp" data-key="link"><button type="button" class="gr act" data-i="link">${_t('Link Google Calendar')}</button></div>`, true); go.hidden = del.hidden = true; return;
    }
    const other = m.left.length ? `<button type="button" class="addb" data-i="other">${_t('Look at that event')}</button>` : '';
    const say = m.state === 'unsure' ? _t`This was sent to Google, but no answer came back. ${m.main.id === cur.fresh ? _t('Press the button once more.') : _t('Open this window again in a minute.')}`
      : m.extra.length ? _t`These shoots had an event each. Press Update event: one of them is kept for the whole day and the other${m.extra.length > 1 ? 's are' : ` ${_t('is')}`} deleted. Everybody invited to one of them stays invited.`
      : m.state === 'moved' && m.main ? day ? _t`Your calendar still has this on ${D(m.main)}. Press Update event to move it.` : _t`This shoot has no day now, but your calendar still has it on ${D(m.main)}.`
      : m.left.length && m.state === 'moved' ? _t`The event on ${D(m.left[0])} still names this shoot. It stays for the others of that day.`
      : m.words ? _t('A name or the note was changed since. Press Update event so the calendar says the same.')
      : m.state === 'changed' ? _t('Other contents are filmed on this day now. Press Update event so the calendar names them.') : m.away ? _t('This is in the other Google Calendar that you had linked before. Adding it here makes a second event.') : m.others ? _t('A colleague already has this shoot in their calendar.') : '';
    const warn = say ? `<div class="inv-warn${(m.others || m.away) && !m.main ? ' soft' : ''}" data-key="warn" role="status"><p>${say}</p>${other ? `<div class="inv-do">${other}</div>` : ''}</div>` : '';
    const SAID = { accepted: _t('coming'), declined: _t('not coming'), tentative: _t('maybe') }, answer = id => SAID[((ev && ev.guests.find(g => g.id === id)) || {}).said] || '', extra = cur.more.filter(id => !listed().includes(id));
    const chips = [...listed(), ...extra].map(id => { const out = cur.skip.includes(id), a = out ? '' : answer(id), x = esc(id); return `<span class="chip inv-g${out ? ' off' : ''}" data-key="g:${x}"><button type="button" class="inv-n" data-i="skip" data-v="${x}" aria-pressed="${!out}" title="${out ? _t('Not invited. Press to invite') : _t('Invited. Press to leave out this once')}">${x}${a ? ` <em>${a}</em>` : ''}</button><button type="button" data-i="drop" data-v="${x}" aria-label="${_t`Remove ${x}`}" title="${_t('Remove from the list')}">×</button></span>`; }).join('');
    const note = noteOf(l), mine = f.text.trim(), use = note && !f.text.includes(note), links = l.some(x => Notion.url(x.cid));
    const form = !day ? '' : `<div class="grp" data-key="when">
        ${f.whole || many ? '' : `<div class="gr" data-key="time" data-leave><label for="invFrom">${_t('Time')}</label><div class="gv inv-t"><input type="time" class="plain" id="invFrom" value="${f.from}" aria-label="${_t('Start')}"><span>${_t('to')}</span><input type="time" class="plain" id="invTo" value="${f.to}" aria-label="${_t('End')}"></div></div>`}
        ${many ? '' : `<div class="gr" data-key="whole"><label for="invWhole">${_t('All day')}</label><div class="gv"><span class="sw"><input type="checkbox" id="invWhole" ${f.whole ? 'checked' : ''}><i></i></span></div></div>`}
        <div class="gr" data-key="place"><label for="invPlace">${_t('Place')}</label><div class="gv"><input class="plain" id="invPlace" value="${esc(f.place)}" placeholder="${_t('Where is the shoot?')}" maxlength="${IR.MAX_PLACE}" autocomplete="off"></div></div>
        ${ringRows(t)}
      </div>
      <p class="gf" data-key="f5">${_t('This reminds only you, not the guests.')}</p>
      ${many ? `<p class="gf" data-key="f4">${_t('A shoot of several days goes in as whole days. Write the hours in the note.')}</p>` : ''}
      ${ev ? '' : `<p class="gf" data-key="f1">${_t`Remembered for next time: the time, the reminder, and the place for ${esc(brandName(t) || 'these')} shoots.`}</p>`}
      <div class="grp nt" data-key="note"><div class="gr col"><textarea id="invText" rows="2" placeholder="${_t('Note for this event')}" aria-label="${_t('Note for this event')}" maxlength="${IR.MAX_NOTES}">${esc(f.text)}</textarea></div>
        ${use ? `<div class="gr inv-use" data-key="use"><span class="two"><small>${_t('Note in Schedule')}</small><span class="inv-note">${esc(note)}</span></span><button type="button" class="addb" data-i="note">${_t('Use this note')}</button></div>` : ''}</div>
      <p class="gf${ev && ev.hand ? ' late' : ''}" data-key="f0">${ev && ev.hand ? _t('The text was changed in Google Calendar and stays as it is there. A note you write here replaces it.') : _t('Guests can read this. The note in Schedule does not change.')}</p>
      <div class="grp" data-key="who">
        <div class="gr col" data-key="guests"><span class="gl">${_t('Guests')}</span><div class="gv chips inv-l">${chips || `<span class="inv-none">${_t('Nobody yet')}</span>`}</div></div>
        <div class="gr inv-add" data-key="add"><input class="plain" id="invMail" type="email" inputmode="email" value="${esc(cur.typed)}" placeholder="${_t('Add an email')}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="${_t('Add a guest by email')}"><button type="button" class="addb" data-i="add">${_t('Add')}</button></div>
      </div>
      <p class="gf" data-key="f2">${chips ? _t('Press a guest to leave them out this once. Only you see this list.') : _t('Add the people who usually come along. Only you see this list, and it stays for next time.')}</p>
      <p class="gf" data-key="f3">${_t`The event says ${l.length > 1 ? _t('which contents are') : _t('which content is')} filmed${links ? _t(', with the link to Notion') : ''}${mine ? _t(', the note') : ''} and the link to Schedule.`}</p>
      <p class="gf inv-how" data-key="how">${cur.look ? _t('Looking at your Google Calendar…') : ev && cur.quiet && m.state === 'same' && who.length ? _t('Only your reminder changes. The guests get no email.') : ev ? m.state === 'same' && !cur.touched ? _t('This is in your calendar.') : who.length ? _t('When you press Update event, Google emails the change to the guests.') : _t('Only your own calendar is changed.') : who.length ? _t`When you press Add to Calendar, Google emails the invitation to ${who.length === 1 ? _t('this guest') : _t`these ${who.length} guests`}.` : _t('Nobody is invited. It goes into your own calendar only.')}</p>`;
    /* Drawing sets every field that nobody is typing in to what was drawn (motion.js), the guest field too. */
    Motion.morph(body, top + warn + form, true); buttons(m, day, ev);
  }
  function buttons(m, day, ev) { del.hidden = !m.main || m.state === 'unsure'; go.hidden = !day; go.textContent = cur.busy ? _t('One moment…') : ev ? _t('Update event') : _t('Add to Calendar'); go.disabled = !!(cur.busy || cur.look || (ev && m.state === 'same' && !cur.touched) || (m.state === 'unsure' && m.main.id !== cur.fresh)); del.disabled = !!cur.busy; }
  async function open(t, from) {
    const me = cur = { id: t.id, skip: [], more: [], typed: '', fresh: word(), touched: false, busy: false, look: false }; const m = fit(t); refill(t); me.look = !!m.main; const f = mail(); if (f) f.value = ''; draw(); if (!cur) return; openOv(OV, from);
    /* Somebody may have moved or deleted it in Google, and guests may have answered. */
    if (!m.main) { await call('state'); return; } const r = await call('get', { id: m.main.id }); if (cur !== me) return; me.look = false; if (state.tasks[me.id]) adopt();
    if (r.gone) toast(m.main.pending ? _t('That did not reach Google. Press Add to Calendar to try again.') : _t('That event is gone from your Google Calendar: deleted, or moved to another calendar there.'), 5500); else if (!r.ok) toast(r.error, 6000); if (isOpen()) draw();
  }
  /* My view changed, here or on another device. */
  function look() { if (cur && isOpen() && !cur.busy) draw(); }

  /* ---------- hands ---------- */
  /* quiet: the field was left, not confirmed. An address that does not look right stays in the field to be corrected, and is named:
     it is never cut down to something that does. The good ones beside it are added. */
  function addTyped(quiet) {
    const f = mail(); if (!f) return; if (st.google && IR.find(f.value).ok.includes(st.google)) { f.value = cur.typed = f.value.split(/[\s,;]+/).filter(p => !IR.find(p).ok.includes(st.google)).join(' '); toast(_t('That is your own calendar: you are in it already.'), 3500); if (!f.value) { draw(); return; } }
    const r = IR.add(cal(), f.value), back = IR.find(f.value).ok.filter(id => cur.skip.includes(id));
    if (r.none) { cur.typed = f.value; if (quiet) return; if (f.value.trim()) toast(_t('That does not look like an email address.'), 3000); else f.focus(); return; }
    f.value = cur.typed = r.bad.join(', '); if (r.added || back.length) touch(); cur.skip = cur.skip.filter(x => !back.includes(x)); if (r.added) put(r.cal); else draw();
    if (r.bad.length) toast(_t`Check this address: ${r.bad.join(', ')}`, 4500); else if (r.full) toast(_t`${IR.MAX_GUESTS} guests at most. Remove one to add another.`, 3500); else if (!r.added && !back.length && !quiet) toast(_t('Already on the list.'));
  }
  body.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b || !cur || cur.busy) return; const { i, v } = b.dataset;
    if (i === 'note') { const n = noteOf(crewOf(state.tasks[cur.id])); write([cur.form.text.trim(), n].filter(Boolean).join('\n').slice(0, IR.MAX_NOTES)); draw(); }
    else if (i === 'link') link(); else if (i === 'add') addTyped(false);
    else if (i === 'skip') { touch(); cur.skip = cur.skip.includes(v) ? cur.skip.filter(x => x !== v) : [...cur.skip, v]; draw(); }
    else if (i === 'drop') { touch(); cur.skip = cur.skip.filter(x => x !== v); cur.more = cur.more.filter(x => x !== v); if (listed().includes(v)) put(IR.drop(cal(), v)); else draw(); }
    /* The event of the day this shoot left, seen from one that stayed. */
    else if (i === 'other') { const m = fit(state.tasks[cur.id]), e2 = m.left[0], t = e2 && e2.tasks.map(x => state.tasks[x]).find(x => x && when(x) === IR.span(e2)); if (t) open(t); }
  });
  /* Taken in with every letter, so that Update is there at once and nothing is lost when it is pressed. */
  function write(v) { touch(); cur.noted = true; cur.form = { ...cur.form, text: v }; }
  body.addEventListener('input', e => { if (!cur || cur.busy) return; if (e.target === mail()) cur.typed = e.target.value; if (e.target.id === 'invText') { write(e.target.value); draw(); } });
  /* What is chosen for a new event is remembered for the next one. What is changed on one that is there is about that one only. */
  function set(p) {
    const f = cur.form, c = { ...cal(), from: f.from, to: f.to, whole: f.whole }, n = 'place' in p ? null : IR.times(c, p); if (n === c) return false; touch(); cur.form = n ? { ...f, from: n.from, to: n.to, whole: n.whole } : { ...f, place: p.place.trim() };
    if (cur.ev) draw(); else put(n ? { ...cal(), from: n.from, to: n.to, whole: n.whole } : IR.setPlace(cal(), spot(state.tasks[cur.id]), p.place)); return true;
  }
  /* A time that is typed says "changed" after every digit, and 14 is 01 for a moment. It is only read when the field is left, or when the
     button is pressed. false: it is not a time that can be. */
  function clock() {
    const w = cur && cur.time; if (!w) return true; cur.time = null; const { t } = w, k = t.id === 'invFrom' ? 'from' : 'to'; if (t.value === cur.form[k] || set({ [k]: t.value })) return true;
    t.value = cur.form[k]; toast(k === 'to' ? _t('The end has to be after the start.') : _t('That is not a time.'), 3500); return false;
  }
  body.addEventListener('focusout', e => { if (cur && !cur.busy && cur.time && cur.time.t === e.target && state.tasks[cur.id]) clock(); });
  body.addEventListener('change', e => {
    const t = e.target; if (!cur || cur.busy || !state.tasks[cur.id]) return;
    if (t.id === 'invWhole') set({ whole: t.checked });
    else if (t.id === 'invAl0' || t.id === 'invAl1') ring(Number(t.id.at(-1)), t.value);
    else if (t.id === 'invFrom' || t.id === 'invTo') { cur.time = { t }; touch(); go.disabled = false; }
    else if (t.id === 'invPlace') { if (t.value.trim() !== cur.form.place) set({ place: t.value }); }
    else if (t.id === 'invMail') addTyped(true);
  });
  body.addEventListener('keydown', e => { if (e.target === mail() && (e.key === 'Enter' || e.key === ',')) { e.preventDefault(); addTyped(false); } });

  go.addEventListener('click', async () => {
    const me = cur; if (!me || me.busy || me.look) return; const t = state.tasks[me.id]; if (!t || !t.workDate) { draw(); return; } if (!clock()) return;
    /* Something still stands in the guest field: an address that was handed back, or one half typed. That person would be left out
       without a word, so nothing is sent until the field is cleared or the address is put right. */
    const left = me.typed.trim(); if (left) { toast(left.includes('@') ? _t`Check this address first: ${left}` : _t`Add or clear the guest you were typing: ${left}`, 5000); const f = mail(); if (f) f.focus(); return; }
    const l = crewOf(t); if (same(l) !== me.was) { draw(); toast(_t('This shoot changed meanwhile. Look again, then press once more.'), 5000); return; }
    const m = fit(t), f = me.form, who = guests(), was = !!me.ev, note = f.text.trim(), had = evNow(), w = wholeNow(t), hush = was && me.quiet && m.state === 'same'; me.busy = true; buttons(m, t.workDate, evNow());
    const r = await call('save', { ...(was ? { id: me.ev } : {}), fresh: me.fresh, tasks: l.map(x => x.id), day: t.workDate, ...(SR.spanOf(t) ? { until: SR.endOf(t) } : {}), from: f.from, to: f.to, whole: f.whole || SR.spanOf(t) > 0, title: title(l), place: f.place, guests: who, drop: m.extra.map(e => e.id), known: m.left.map(e => e.id), others: !!(m.others || m.away),
      /* A reminder is only sent when it was chosen here: one that was chosen in Google stays. */
      ...(!had || me.rang || !!had.whole !== w ? { remind: f[ringKey(t)] } : {}), text: note, ...(me.noted ? { rewrite: true } : {}), sig: sigOf(l, false), notes: IR.notes({ contents: l.map(x => ({ name: nameOf(x), url: Notion.url(x.cid) })), note, home: here() }) });
    /* No answer: it may have worked all the same. */
    if (!r.ok && !r.events) { await call('state'); if (!was && st.events.some(e => e.id === me.fresh && e.mine && !e.pending)) r.ok = true; }
    me.busy = false; if (!r.ok) { toast(r.error, 7000); if (cur === me && isOpen()) { if (state.tasks[me.id]) late(me); draw(); } return; }
    if (cur === me) { closeOv(OV); cur = null; } toast(`${was ? _t('Your calendar is updated') : _t('In your calendar')} · ${stepDays(t, true)}${who.length && !hush ? ` ${_t`· Google emails ${who.length === 1 ? _t('the guest') : _t`the ${who.length} guests`}`}` : ''}`, 5000);
  });
  /* After it did not work: an event that is there without us having made it in this window is shown as it is. */
  function late(me) { const { main } = fit(state.tasks[me.id]); if (me.ev || !main) adopt(); else if (main.id === me.fresh) me.ev = main.id; else refill(state.tasks[me.id]); }
  /* For the profile: events that no card leads to any more. Nothing while the schedule is not read yet. */
  const strays = () => linked() && Object.keys(state.tasks).length ? IR.strays(st.events, dayNow, today()) : [];
  function clear(id) { const e = strays().find(x => x.id === id); if (e) remove(e, true); }
  async function remove(ev, lost) {
    const n = (ev.guests || []).length, yes = await ask(_t('Delete this event?'), _t`${evDays(ev)}. It goes out of your Google Calendar${n ? _t`, and Google tells the ${n === 1 ? _t('guest') : n + ` ${_t('guests')}`} it is cancelled` : ''}. ${lost ? _t('Its shoot is not in Schedule any more.') : _t('The shoot in Schedule stays as it is.')}`, [{ label: _t('Cancel'), value: null }, { label: _t('Delete event'), value: 'yes', cls: 'danger' }]); if (!yes) return;
    const me = cur; if (me) { me.busy = true; buttons({ main: ev }, 'x', ev); } const r = await call('remove', { id: ev.id }); if (me) me.busy = false; toast(r.ok ? _t('The event is deleted.') : r.error, r.ok ? 3000 : 7000);
    if (me && cur === me) { if (r.ok) { closeOv(OV); cur = null; } else if (isOpen()) draw(); }
  }
  del.addEventListener('click', () => { if (!cur || cur.busy || !state.tasks[cur.id]) return; const m = fit(state.tasks[cur.id]); if (m.main) remove(m.main); });

  return { cloud, use, load, back, link, unlink, row, menu, act, along, news, after, tag, tip, open, look, strays, clear, state: () => ({ shown: on(), google: st.google, landing }) };
})();
