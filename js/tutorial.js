/* The tutorial on the page: the welcome card of the first visit, the light on one thing at a time with a few words beside it, the samples
   to try things on, and the list behind Tutorial in the account menu. What it teaches is in js/tutorial-rules.js.
   Nothing here can change the schedule. While it runs the whole page below is inert: no press and no key reaches it. What is pressed is a
   stand-in of its own, lying over the real button. The samples live here only, never in state.tasks, and app.js saves nothing meanwhile
   (practising). At the end the page is as it was: its view, its filters, how far it was scrolled. Loaded last. */
window.Tutorial = (function () {
  const TR = window.TutorialRules, W = TR.WORDS, thin = matchMedia('(max-width:600px)'), wait = ms => new Promise(r => setTimeout(r, ms));
  /* now: the lesson that runs: { id, name, steps, i, beat, first, list, done(), keep: how the page was, scene, moved }. card: the welcome or the last card that is open.
     used: somebody pressed something on the page already. asked: they came from a reminder, to see what it is about. */
  let now = null, card = null, used = false, el = null, frozen = [], held = false, raf = 0, seen = { w: 0, h: 0 }, last = {}, fig = ''; const asked = new URLSearchParams(location.search).has('open');
  /* Seen or not goes with the account (Look). This browser remembers it as well, for each person: a page from before the tutorial, still open in another tab, saves the
     account's settings without it, and nobody should be welcomed twice because of that. Another tab reads the same memory. */
  const mem = () => 'sm-tour-' + (session ? session.user.id : ''), recall = () => { try { return JSON.parse(localStorage.getItem(mem())); } catch (e) { return null; } };
  const on = () => !!(now || card), kept = () => TR.join(Look.get().tour, recall()), keep = o => { const tour = TR.clean({ ...kept(), ...o }); try { localStorage.setItem(mem(), JSON.stringify(tour)); } catch (e) { /* private mode */ } Look.set({ tour }); };
  const kind = () => TR.kindOf({ canWrite, isAdmin, me: Profile.person(), specialist: specialist(), tasks: allTasks() }), have = () => ({ calendar: !!Invite.state().shown, template: !!(state.template.tasks || []).length });

  /* A mistake of the tutorial must never keep somebody from the schedule: whatever goes wrong here, it is gone at once, and the page is as it was. */
  const safe = f => (...a) => { try { return f(...a); } catch (e) { stop(e); return undefined; } }, tidy = f => { try { f(); } catch (e) { console.error(e); } };

  /* ---------- the samples ----------
     Cards like the ones of the schedule, drawn by the same code, of a project called Demo. They are made anew each time and belong to nobody. */
  const day = n => SR.addDays(today(), n), sample = (id, stage, o) => SR.normTask(SR.newRow(stage, { id: 'tutorial-' + id, cid: 'tutorial', brand: _t('Demo'), item: 'Reels', title: _t('New arrivals'), cycle: NOW.ym, month: NOW.ym, week: NOW.w, lead: Profile.person(), ...o }));
  /* With the fields a card shows at first: what the words say must be there, also for somebody who switched some of them off. */
  function draw(t, dot) { const own = ui.card; ui.card = Object.fromEntries(FIELDS.map(f => [f[0], f[2]])); try { return cardHtml(t, dot); } finally { ui.card = own; } }
  const status = [['none', _t('Not planned yet')], ['planned', _t('Planned, work has not started')], ['going', _t('Being made')], ['ready', _t('Finished, waiting to go out')], ['posted', _t('Published')]];
  const table = rows => `<dl class="tut-dl">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  const SHOWS = {
    card: s => draw(sample('card', 'edit', { workDate: day(3), done: !!s.ticked, doneAt: s.ticked || '' })),
    line: () => draw(sample('solid', 'edit', { workDate: day(3), days: 1.5 })) + draw(sample('dashed', 'design', { owner: 'outsource', people: [], title: _t('Holiday poster'), item: 'Post', workDate: day(4) })),
    late: () => draw(sample('soon', 'edit', { workDate: day(1) })) + draw(sample('late', 'design', { title: _t('Holiday poster'), item: 'Post', workDate: day(-3) })),
    dot: () => draw(sample('dot', 'shoot', { title: _t('Customer visit'), workDate: day(5) }), true),
    status: () => table(status.map(([k, t]) => [`<span class="stp s-${k}">${SR.STATUS[k]}</span>`, t])),
    move: s => { const c = `<div class="tut-drag">${draw(sample('move', 'edit', { days: 2, ...weekAfter(s.moved ? 1 : 0) }))}</div>`; return `<div class="tut-wks"><div class="tut-wk"><h4>${_t('This week')}</h4>${s.moved ? '' : c}</div><div class="tut-wk" data-tut-to><h4>${_t('Next week')}</h4>${s.moved ? c : ''}</div></div>`; },
    draft: s => draw(sample('draft', 'pre', { item: 'Content Drafting', title: '', days: 1, done: !!s.ticked, doneAt: s.ticked || '' })),
    where: () => table([[_t('In both'), _t('Topic, Project, Batch, dates, people, PIC and Status')], [_t('In Schedule'), _t('Days and Note')], [_t('In Notion'), _t('Scripts, captions and references. Press ••• on a card, then Open in Notion')]]),
    care: () => table([[_t('Deleting a page'), _t('Its cards in Schedule are deleted too')], [_t('Adding a page'), _t('It shows in Schedule once Project, Format and Posting Date are set')], [_t('Fields and Status'), _t('Do not delete a field, change its type or rename a Status, or the sync stops')]]),
    invite: () => `<div class="alert tut-ask"><h3>${_t('Add the shoot to your calendar?')}</h3><p>${SR.dayLong(day(5))}</p><div class="alert-b"><span class="btn" aria-hidden="true">${_t('Not now')}</span><button type="button" class="btn ink" data-tut-press>${_t('Add to Calendar')}</button></div></div>`,
    invited: () => draw(sample('shoot', 'shoot', { workDate: day(5) })) + `<p class="tut-ok">${_t('In your calendar · 10:00 to 13:00')}</p>`,
    made: () => [['shoot', 0], ['edit', 1], ['post', 2]].map(([s, n]) => `<div class="tut-made"><small>${stageOf(s).name}</small>${draw(sample('made-' + s, s, { workDate: '', ...weekAfter(n) }))}</div>`).join(''),
  };
  const weekAfter = n => { const w = SR.weekOf(day(n * 7)); return { month: w.ym, week: w.w }; };

  /* ---------- what has to be open ----------
     to(from): opens it, from is where it grows out of. off(): closes it again. What of the page itself is changed for it (look) is put back at the end. */
  function look(o) { const next = { ...now.keep.ui, ...o }, same = Object.keys(next).every(k => ui[k] === next[k]); if (same) return; Object.assign(ui, next); render(); }
  const rows = () => [sample('s', 'shoot', { shot: true, done: true, shotAt: new Date().toISOString(), doneAt: new Date().toISOString(), ...weekAfter(-1) }), sample('e', 'edit', { workDate: day(3) }), sample('p', 'post', { ...weekAfter(1) })];
  const editing = (l, cur, from) => startEditor({ practice: true, cid: 'tutorial', cur, info: infoOf(l[0]), rows: l }, from), shutEd = () => { if (ed && ed.practice) shutEditor(); };
  const SCENES = {
    page: { to: () => look({ view: 'schedule' }) },
    board: { to: () => look({ view: 'schedule', sub: 'matrix', status: 'open', month: NOW.ym, bweek: '', wide: false, weeksMatrix: ui.weeksMatrix.some(x => x.dm === 0 && x.w === Math.min(4, NOW.w)) ? now.keep.ui.weeksMatrix : WEEKS_MATRIX_DEFAULT }) },
    workload: { to: () => look({ view: 'schedule', sub: 'capacity', month: NOW.ym }) },
    template: { to: () => look({ view: 'template' }) },
    generate: { to: () => { look({ view: 'template' }); Template.askMonth($('#applyBtn')); }, off: () => closeOv('#applyOv') },
    edit: { to: from => { const l = rows(); editing(l, l[1].id, from); }, off: shutEd },
    shoot: { to: from => { const l = rows().map((t, i) => i ? t : { ...t, shot: false, done: false, shotAt: '', doneAt: '', ...weekAfter(0) }); editing(l, l[0].id, from); }, off: shutEd },
    new: { to: from => startEditor({ practice: true, isNew: true, flow: true, who: 'personal', info: { ...newInfo('reels', { brand: _t('Demo') }, NOW.ym, ''), title: _t('New arrivals') }, rows: flowRows('reels', NOW.ym, NOW.w) }, from), off: shutEd },
    'settings:': { in: 'settings', to: () => openSettings($('#meBtn')), off: () => closeOv('#setOv') },
    'settings:notify': { in: 'settings', to: () => Reminders.open($('#meBtn')), off: () => closeOv('#setOv') },
    'settings:profile': { to: () => openSettings($('#meBtn'), 'profile'), off: () => closeOv('#setOv') },
    'settings:notion': { to: () => openSettings($('#meBtn'), 'notion'), off: () => closeOv('#setOv') },
    people: { to: () => People.open($('#meBtn')), off: () => closeOv('#pplOv') },
  };
  function enter(name, from) {
    if (now.scene === name) return; const was = SCENES[now.scene], show = name.startsWith('show:'); now.scene = name; if (was && was.off && !(was.in && !show && SCENES[name].in === was.in)) was.off();
    /* A sample stands in front of the page as it was, so nothing behind it moves. */
    if (!show) SCENES[name].to(from);
  }

  /* ---------- the layer ---------- */
  const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 8.4l2.9 2.9 5.9-6.4"/></svg>';
  function layer() {
    if (el) return; el = document.createElement('div'); el.id = 'tut'; for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-labelledby', 'tutT']]) el.setAttribute(k, v); el.innerHTML = `<div class="tut-shade"></div><i class="tut-ring"></i><i class="tut-ring"></i><button type="button" class="tut-hit" hidden></button><div class="tut-stage"><div class="tut-in"></div><p class="tut-tag">${W.sample}</p></div>`
      + `<section class="tut-b"><img class="tut-f" alt="" hidden><header><span class="tut-l"></span><button type="button" class="tut-x"></button></header><div class="tut-w" aria-live="polite"><h3 id="tutT"></h3><p id="tutD"></p><ul class="tut-do"></ul></div><footer><span class="tut-dots" role="img"></span><button type="button" class="btn tut-back">${W.back}</button><button type="button" class="btn tut-next"></button></footer></section><div class="tut-c" hidden></div>`;
    document.body.append(el); const q = s => el.querySelector(s); Object.assign(el, { shade: q('.tut-shade'), rings: [...el.querySelectorAll('.tut-ring')], hit: q('.tut-hit'), stage: q('.tut-stage'), box: q('.tut-in'), b: q('.tut-b'), c: q('.tut-c'), x: q('.tut-x'), next: q('.tut-next'), back: q('.tut-back') });
    q('.tut-f').onerror = e => { e.currentTarget.hidden = true; }; el.x.onclick = () => leave(); el.next.onclick = () => go(1); el.back.onclick = () => go(-1); el.hit.onclick = () => did('press');
    el.addEventListener('wheel', e => { if (!e.target.closest('.tut-b,.tut-c')) e.preventDefault(); }, { passive: false }); el.addEventListener('touchmove', e => { if (!e.target.closest('.tut-b,.tut-c')) e.preventDefault(); }, { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault());
    el.stage.addEventListener('change', e => { if (e.target.matches('.tick')) did('tick', e.target.checked); });
    el.stage.addEventListener('click', e => { if (e.target.closest('[data-tut-press]')) did('press'); else if (!e.target.closest('.tick') && e.target.closest('.tk')) did('open'); }); el.stage.addEventListener('pointerdown', grab);
  }
  /* The page below hears nothing any more. What was inert before stays so afterwards. */
  function freeze(yes) { if (yes) { if (frozen.length) return; frozen = [...document.body.children].filter(n => n !== el && !n.inert && !['SCRIPT', 'STYLE'].includes(n.tagName)); frozen.forEach(n => { n.inert = true; }); } else { frozen.forEach(n => { n.inert = false; }); frozen = []; } }
  /* The one who leads: the first of the buddies somebody chose, as a flat picture. Nobody when the buddies are switched off. */
  function figure() { const b = Look.get().buddy, k = b.on && b.who[0]; try { return k ? BuddyBodies.picture(k) : ''; } catch (e) { return ''; } }
  function begin() {
    layer(); closeMenu(); hidePop(true); if (!frozen.length) holdToast(true); document.body.classList.add('tut-on'); Sea.hush(true); freeze(true); fig = figure(); const f = el.querySelector('.tut-f'); f.hidden = !fig; if (fig) f.src = fig; el.classList.toggle('figs', !!fig);
    el.classList.add('up'); cancelAnimationFrame(raf); raf = requestAnimationFrame(follow);
  }
  function finish() { cancelAnimationFrame(raf); raf = 0; last = {}; freeze(false); document.body.classList.remove('tut-on'); tidy(() => { el.classList.remove('up', 'tut-run', 'stagy'); el.hit.hidden = true; }); tidy(() => Sea.hush(false)); held = holdToast(false); }

  /* ---------- the light, the words and the sample move as one ----------
     Two holes (0 and 1), the words (b) and the sample (s), all on one spring. Every picture looks again where the thing is: it may move because the window is
     turned, a sheet is still opening, or a colleague changed something and the page was drawn again. */
  const spring = Motion.spring(p => {
    const holes = [0, 1].map(i => ({ x: p['x' + i], y: p['y' + i], w: Math.max(0, p['w' + i]), h: Math.max(0, p['h' + i]), r: p['r' + i] })); el.shade.style.clipPath = `path(evenodd,"${TR.shade(innerWidth, innerHeight, holes)}")`;
    holes.forEach((h, i) => { const s = el.rings[i].style; s.transform = `translate(${h.x}px,${h.y}px)`; s.width = h.w + 'px'; s.height = h.h + 'px'; s.borderRadius = Math.min(h.r, h.w / 2, h.h / 2) + 'px'; s.opacity = h.w > 4 && h.h > 4 ? 1 : 0; });
    el.b.style.transform = `translate(${p.bx}px,${p.by}px)`; el.stage.style.transform = `translate(${p.sx}px,${p.sy}px)`;
    const h = holes[hitAt()], s = el.hit.style; s.transform = `translate(${h.x}px,${h.y}px)`; s.width = h.w + 'px'; s.height = h.h + 'px'; s.borderRadius = h.r + 'px';
  });
  const cur = () => now && now.steps[now.i], hitAt = () => { const s = cur(), d = s && s.do && s.do[now.beat]; return d && s.also ? 1 : 0; };
  const shown = n => { const r = n.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(n).visibility !== 'hidden'; }, findAll = sel => sel ? [...document.querySelectorAll(sel)].filter(shown) : [];
  /* Where the things of a step are, together one box, as much of it as can be seen. */
  function boxOfAll(l) {
    if (!l.length) return null; let a = innerWidth, b = innerHeight, c = 0, d = 0;
    for (const n of l) { let r = n.getBoundingClientRect(), t = r.top, z = r.bottom; if (n.closest('#viewRoot')) t = Math.max(t, document.querySelector('.bar').getBoundingClientRect().bottom + 8); const s = n.closest('.sh-b'); if (s && s !== n) { const v = s.getBoundingClientRect(), f = s.parentElement.querySelector('.sh-f:not([hidden])'); t = Math.max(t, v.top); z = Math.min(z, f ? Math.min(v.bottom, f.getBoundingClientRect().top) : v.bottom); } if (z - t < 4) continue; a = Math.min(a, r.left); b = Math.min(b, t); c = Math.max(c, r.right); d = Math.max(d, z); }
    const pad = 7, E = 5; a = Math.max(E, a - pad); b = Math.max(E, b - pad); c = Math.min(innerWidth - E, c + pad); d = Math.min(innerHeight - E, d + pad); if (c - a < 8 || d - b < 8) return null;
    const own = l.length === 1 ? parseFloat(getComputedStyle(l[0]).borderTopLeftRadius) || 0 : 0; return { x: a, y: b, w: c - a, h: d - b, r: Math.min(own ? own + pad : 18, 34) };
  }
  const things = s => { const a = findAll(s.at); return [a.length ? a : findAll(s.or), a.length ? findAll(s.also) : []]; };
  function aims() {
    const s = cur(), pads = getComputedStyle(el), top = parseFloat(pads.paddingTop) || 0, bottom = parseFloat(pads.paddingBottom) || 0, phone = thin.matches, head = fig ? 50 : 0, b = { w: el.b.offsetWidth, h: el.b.offsetHeight }, t = {}, show = now.scene.startsWith('show:');
    const l = show ? [null, null] : things(s).map(boxOfAll); l.forEach((r, i) => { if (r) for (const k in r) t[k + i] = r[k]; else { const q = spring.at, x = (q['x' + i] || { t: innerWidth / 2 }).t + (q['w' + i] || { t: 0 }).t / 2, y = (q['y' + i] || { t: innerHeight / 2 }).t + (q['h' + i] || { t: 0 }).t / 2; Object.assign(t, { ['x' + i]: x, ['y' + i]: y, ['w' + i]: 0, ['h' + i]: 0, ['r' + i]: 0 }); } });
    if (show) {
      const g = { w: el.stage.offsetWidth, h: el.stage.offsetHeight }, lo = top + 12, bx = phone ? 12 : (innerWidth - b.w) / 2, by = phone ? innerHeight - bottom - 12 - b.h : 0, free = phone ? by - head - lo : 0, sy = phone ? lo + Math.max(0, (free - g.h) / 2) : Math.max(lo, (innerHeight - g.h - 18 - head - b.h) / 2);
      /* A phone on its side: no room for one above the other, so they stand side by side. */
      if (!phone && g.h + 30 + head + b.h > innerHeight && g.w + b.w + 42 <= innerWidth) { const x = (innerWidth - g.w - 18 - b.w) / 2; Object.assign(t, { sx: x, sy: Math.max(lo, (innerHeight - g.h) / 2), bx: x + g.w + 18, by: Math.max(lo + head, (innerHeight - b.h + head) / 2) }); return t; }
      Object.assign(t, { sx: (innerWidth - g.w) / 2, sy, bx, by: phone ? by : Math.min(sy + g.h + 18 + head, innerHeight - b.h - 12) });
    } else { const p = TR.place({ w: innerWidth, h: innerHeight, phone, top, bottom }, { ...b, head }, l.map((r, i) => r && { ...r, must: !el.hit.hidden && i === hitAt() }).filter(Boolean)); t.bx = p.x; t.by = p.y; t.sx = (last.sx ?? innerWidth / 2 - 170); t.sy = (last.sy ?? innerHeight / 3); }
    return t;
  }
  const follow = safe(() => {
    raf = requestAnimationFrame(follow); if (!on()) return; if ($('#gate').classList.contains('show') || $('#needLink').classList.contains('show')) { stop(); return; }
    if (card && card.id === 'hello' && kept().seen) { card.answer('gone'); return; } if (card && !el.contains(document.activeElement)) el.c.querySelector('.ink').focus({ preventScroll: true }); if (!now) return; document.body.classList.remove('down'); if (!now.there) arrive(); else if (!el.contains(document.activeElement)) focusOn();
    /* What stands above it was only filled in now, and pushed it out of sight: once more, but not for ever. */
    if (now.there && now.again && !now.scene.startsWith('show:')) { const l = things(cur())[0]; if (l.length && !boxOfAll(l)) { now.again--; reach(cur()); } }
    const t = aims(), turned = seen.w !== innerWidth || seen.h !== innerHeight, fresh = last.bx === undefined; if (!turned && !fresh && Object.keys(t).every(k => Math.abs(t[k] - last[k]) < .6)) return; seen = { w: innerWidth, h: innerHeight };
    const q = spring.at; if (fresh) spring.jump(shut(t)); else if (turned) spring.jump(t); else for (const i of [0, 1]) if (t['w' + i] && !last['w' + i]) for (const [k, v] of Object.entries(shut(t))) if (k.endsWith(i) && k.length === 2 && 'xywhr'.includes(k[0])) { q[k].p = v; q[k].v = 0; }
    /* A sample comes up where it stands; it does not fly in from the last one. */
    if (!fresh && now.came) { q.sx.p = t.sx; q.sy.p = t.sy; q.sx.v = q.sy.v = 0; now.came = false; } last = t; spring.to(t, .46, 0);
  });
  /* A hole opens from the middle of what it is about. */
  const shut = t => { const o = { ...t }; for (const i of [0, 1]) { o['x' + i] = t['x' + i] + t['w' + i] / 2; o['y' + i] = t['y' + i] + t['h' + i] / 2; o['w' + i] = o['h' + i] = 0; } return o; };
  /* The toolbar stays at the top while the page is scrolled: what is below it starts there. */
  const under = () => { const b = document.querySelector('.bar'); return b.offsetHeight + (parseFloat(getComputedStyle(b).top) || 0); };
  /* The page itself comes along, once, when the step begins. */
  function reach(s) {
    const l = things(s).flat(), n = l[0]; if (!n) return; const inOv = n.closest('.ov'), how = Motion.calm() ? 'auto' : 'smooth'; if (inOv) { /* Two things in one sheet on a phone: the first goes to the top, so that there is room for the words below the second. */ if (n.closest('.sh-b')) n.scrollIntoView({ block: thin.matches && s.also ? 'start' : 'center', behavior: 'auto' }); return; }
    /* On a phone the tools stay at the bottom. What stands beside them in the words may be at the top of the page. */
    if (n.closest('.tools') && thin.matches) { const o = l.find(x => !x.closest('.tools')); if (o && o.getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: how }); return; } const r = n.getBoundingClientRect(), z = l[l.length - 1].getBoundingClientRect(), sticky = !!n.closest('.bar'), head = n.closest('#viewRoot') ? under() + 14 : 60, top = thin.matches ? head + 10 : Math.max(head + 10, (innerHeight - (z.bottom - r.top)) / 3); if (sticky ? r.top >= 0 && r.bottom < innerHeight : r.top >= head && z.bottom <= innerHeight * (thin.matches ? .55 : .8)) return; scrollTo({ top: Math.max(0, scrollY + r.top - top), behavior: how });
  }

  /* ---------- one step ---------- */
  function show(i, from) {
    const was = now.i, s = now.steps[i]; now.i = i; now.beat = 0; now.ticked = ''; now.moved = false; enter(s.scene, from); stageOf_(s.scene); words(was !== i); el.classList.add('tut-run'); now.there = false; now.again = 5; arrive(true);
  }
  /* The page comes along and the keyboard goes to what is to be done, as soon as that can be seen: a window that is just opening is not there at once. */
  function arrive(first) { const s = cur(), show = now.scene.startsWith('show:'); if (!show && !things(s).flat().length) { if (first) el.next.focus({ preventScroll: true }); return; } now.there = true; if (!show) reach(s); aimHit(); focusOn(); }
  /* The sample that stands in front. */
  function stageOf_(scene, again) {
    const at = scene.startsWith('show:') && scene.slice(5); el.classList.toggle('stagy', !!at); if (!at) { now.shown = ''; return; } const html = SHOWS[at](now); el.stage.dataset.show = at; if (again && now.shown === at) { Motion.morph(el.box, html); return; }
    el.box.innerHTML = html; now.shown = at; now.came = true; /* Nothing of a sample leads anywhere but where the step says. */ el.box.querySelectorAll('.more').forEach(n => { n.tabIndex = -1; }); const d = (cur().do || [])[now.beat]; if (!d || !['tick', 'open'].includes(d.act)) el.box.querySelectorAll('.tk').forEach(n => { n.removeAttribute('tabindex'); n.querySelectorAll('.tick').forEach(x => { x.disabled = true; }); });
    if (!Motion.calm()) el.box.parentElement.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1)' });
  }
  const say = d => (thin.matches && d.phone) || d.say;
  function words(fade) {
    const s = cur(), n = now.steps.length, l = s.do || [], over = now.beat >= l.length, end = now.i === n - 1; el.querySelector('.tut-l').textContent = now.name; el.x.textContent = now.first ? W.skip : W.end; el.setAttribute('aria-labelledby', 'tutT');
    el.querySelector('#tutT').textContent = s.title; el.querySelector('#tutD').textContent = (thin.matches && s.phone) || s.text;
    el.querySelector('.tut-do').innerHTML = l.slice(0, now.beat + 1).map((d, i) => { const ok = i < now.beat; return ok && !d.done ? '' : `<li class="${ok ? 'ok' : ''}"><i>${ok ? CHECK : ''}</i><span>${esc(ok ? d.done : say(d))}</span></li>`; }).join('');
    const dots = el.querySelector('.tut-dots'); dots.setAttribute('aria-label', W.at(now.i + 1, n)); dots.innerHTML = now.steps.map((x, i) => `<i class="${i === now.i ? 'on' : i < now.i ? 'was' : ''}"></i>`).join('');
    el.back.hidden = !now.i; el.next.textContent = end ? W.done : W.next; el.next.classList.toggle('ink', over); aimHit(); if (fade && !Motion.calm()) el.querySelector('.tut-w').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  }
  /* The stand-in over the real button, named like it. */
  function aimHit() {
    const s = cur(), d = (s.do || [])[now.beat], yes = !!d && d.act === 'press' && !now.scene.startsWith('show:'); el.hit.hidden = !yes; el.rings.forEach((r, i) => r.classList.toggle('do', yes && i === hitAt()));
    if (yes) { const n = findAll(hitAt() ? s.also : s.at)[0]; el.hit.setAttribute('aria-label', (n && (n.getAttribute('aria-label') || n.textContent.trim())) || say(d)); }
  }
  function focusOn() { const d = (cur().do || [])[now.beat], n = !d ? el.next : d.act === 'press' ? el.hit.hidden ? el.box.querySelector('[data-tut-press]') : el.hit : d.act === 'tick' ? el.box.querySelector('.tick') : d.act === 'open' ? el.box.querySelector('.tk') : el.next; if (n) n.focus({ preventScroll: true }); }
  /* The person did something. Only what the step asks for counts; opening the card is also fine before it is ticked. */
  const did = safe((act, val) => {
    const s = cur(); if (!s) return; const l = s.do || [], d = l[now.beat]; if (act === 'tick' && l.some(x => x.act === 'tick')) { now.ticked = val ? new Date().toISOString() : ''; stageOf_(now.scene, true); const at = l.findIndex(x => x.act === 'tick'); if (val ? now.beat !== at : now.beat <= at) return; now.beat = val ? at + 1 : at; words(); if (l[now.beat]) focusOn(); else el.next.focus({ preventScroll: true }); return; }
    if (act === 'open' && l.some(x => x.act === 'open')) { go(1, el.box.querySelector('.tk')); return; } if (!d || d.act !== act) return;
    if (!Motion.calm() && act === 'press') { const n = things(s)[hitAt()][0]; if (n) n.animate([{ scale: 1 }, { scale: .95 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); }
    now.beat++; if (!d.done && now.beat >= l.length) { go(1); return; } if (d.then) { const from = SCENES[now.scene]; if (from && from.off) from.off(); now.scene = d.then; stageOf_(d.then); } words(); el.next.focus({ preventScroll: true });
  });
  /* The card is carried to the other week by hand. */
  function grab(e) {
    const c = e.target.closest('.tut-drag'), d = cur() && (cur().do || [])[now.beat]; if (!c || !d || d.act !== 'drag' || e.button) return; e.preventDefault(); const to = el.box.querySelector('[data-tut-to]'), x0 = e.clientX, y0 = e.clientY; let hot = false;
    try { c.setPointerCapture(e.pointerId); } catch (x) { /* the pointer is gone already */ } c.classList.add('held');
    const move = m => { if (m.pointerId !== e.pointerId) return; c.style.translate = `${m.clientX - x0}px ${m.clientY - y0}px`; const r = to.getBoundingClientRect(); hot = m.clientX > r.left && m.clientX < r.right && m.clientY > r.top - 40 && m.clientY < r.bottom + 40; to.classList.toggle('hot', hot); };
    const drop = m => { if (m.pointerId !== e.pointerId) return; ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => c.removeEventListener(n, i ? drop : move)); to.classList.remove('hot'); const was = c.getBoundingClientRect(), yes = hot && m.type === 'pointerup' && cur() && now.shown === 'move'; c.classList.remove('held'); c.style.translate = ''; if (yes) { now.moved = true; el.box.innerHTML = SHOWS.move(now); }
      const n = el.box.querySelector('.tut-drag'); if (n && !Motion.calm()) { const r = n.getBoundingClientRect(); n.animate([{ translate: `${was.left - r.left}px ${was.top - r.top}px` }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.3,1.2,.4,1)' }); } if (yes) did('drag'); };
    c.addEventListener('pointermove', move); c.addEventListener('pointerup', drop); c.addEventListener('pointercancel', drop);
  }
  const go = safe((by, from) => { if (!now) return; const i = now.i + by; if (i < 0) return; if (i >= now.steps.length) { complete(); return; } show(i, from); });

  /* ---------- a lesson from its beginning to its end ---------- */
  async function play(id, o = {}) {
    const l = TR.find(id); if (!l || now) return;
    /* What was just changed is saved first. If that fails, the editor comes back with what was typed, and that is more important. */
    if (inFlight.size) { toast(W.saving, 6000); await saveQueue; await wait(60); if (now || ed || busy()) return; $('#toast').classList.remove('show'); }
    if (ed) return; await new Promise(done => {
      now = { id, name: l.name, steps: [], i: -1, beat: 0, first: !!o.first, list: !!o.list, done, keep: { ui: { ...ui }, y: scrollY, x: aside() ? aside().scrollLeft : 0 }, scene: '' }; safe(() => { begin(); last = {}; look({ view: 'schedule' });
      now.steps = TR.stepsOf(id, kind(), have()).filter(s => !s.needs || findAll(s.needs).length); show(0); })();
    });
  }
  const aside = () => document.querySelector('#viewRoot .mx-wrap');
  function put() { const { ui: was, y, x } = now.keep; tidy(() => { if (SCENES[now.scene] && SCENES[now.scene].off) SCENES[now.scene].off(); }); tidy(() => { if (Object.keys(was).some(k => ui[k] !== was[k])) { Object.assign(ui, was); render(); } if (scrollY !== y) scrollTo(0, y); if (x && aside()) aside().scrollLeft = x; }); }
  /* Gone through to the end: that is kept with the account. */
  function complete() {
    const { first, list, done, id } = now; put(); now = null; tidy(() => keep({ seen: true, done: { ...kept().done, [id]: true } })); el.classList.remove('tut-run', 'stagy'); el.hit.hidden = true;
    if (first) { ending().catch(e => { stop(e); return 'later'; }).then(v => { finish(); done(); if (v === 'list') open($('#meBtn')); }); return; } finish(); done(); if (list) open($('#meBtn'), id);
  }
  /* Left on the way: nothing is kept, the next time it starts from the beginning. */
  function leave() { if (card) { card.answer('later'); return; } if (!now) return; const { first, list, done, id } = now; put(); now = null; finish(); done(); if (first && !held) toast(W.left, 4200); else if (list) open($('#meBtn'), id); }
  /* The sign-in or the Notion screen came up, or something here went wrong (e): out of the way at once. */
  function stop(e) { if (e) console.error(e); const c = card, n = now; if (n) put(); now = null; card = null; tidy(() => { el.c.hidden = true; }); finish(); if (c) c.end('gone'); if (n) n.done(); }

  /* ---------- the welcome card and the last one ---------- */
  function ask(id, title, text, foot, yes, no) {
    return new Promise(res => {
      begin(); if (last.bx === undefined) el.shade.style.clipPath = 'none'; else spring.to(shut(last), .3, 0); el.c.innerHTML = `${fig ? `<img src="${esc(fig)}" alt="" width="132" height="132">` : '<img class="mk" src="' + document.querySelector('.ttl .mark').getAttribute('src') + '" alt="" width="64" height="64">'}<h2 id="tutH">${title}</h2><p>${text}</p><div class="tut-cb"><button type="button" class="btn ink wide" data-tc="yes">${yes[1]}</button><button type="button" class="btn wide" data-tc="no">${no[1]}</button></div>${foot ? `<small>${foot}</small>` : ''}`; el.c.hidden = false; el.setAttribute('aria-labelledby', 'tutH');
      if (!Motion.calm()) el.c.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], { duration: 460, easing: 'cubic-bezier(.2,1.1,.3,1)' });
      const end = v => { el.c.hidden = true; res(v); };
      card = { id, end, answer: v => { if (!card) return; card = null; if (Motion.calm() || v === 'gone') { end(v); return; } const r = el.c.getBoundingClientRect(), m = $('#meBtn').getBoundingClientRect(), away = v === 'later' && m.width;
        /* Put off, it goes into the account button: that is where it can be found again. */
        const go_ = away ? { opacity: 0, transform: `translate(calc(-50% + ${m.left + m.width / 2 - r.left - r.width / 2}px),calc(-50% + ${m.top + m.height / 2 - r.top - r.height / 2}px)) scale(.08)` } : { opacity: 0, transform: 'translate(-50%,-50%) scale(.96)' }; if (away) el.classList.remove('up');
        const a = el.c.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }, ...(away ? [{ opacity: 1, offset: .7 }] : []), go_], { duration: away ? 460 : 180, easing: away ? 'cubic-bezier(.5,0,.3,1)' : 'ease-out', fill: 'forwards' }); const over = () => { a.onfinish = null; clearTimeout(late); a.cancel(); end(v); }, late = setTimeout(over, 700); a.onfinish = over; } };
      el.c.onclick = e => { const b = e.target.closest('[data-tc]'); if (b && card) card.answer(b.dataset.tc === 'yes' ? yes[0] : no[0]); }; setTimeout(() => { const b = el.c.querySelector('.ink'); if (b && !el.c.hidden) b.focus({ preventScroll: true }); }, 30);
    });
  }
  const ending = () => ask('over', W.over, W.overText, '', ['later', W.done], ['list', W.list]);
  async function welcome() {
    const v = await ask('hello', W.hello, canWrite ? W.about : W.aboutLook, W.where, ['start', W.start], ['later', W.later]); if (v !== 'gone') keep({ seen: true }); if (v !== 'start') { finish(); return; } await play('tour', { first: true });
  }
  const busy = () => document.hidden || !!document.querySelector('.gate.show,.ov.show,.menu.show,.fpanel.show');
  /* After signing in. there: the account said what it has. ready: what else may open a window by itself has done so. Resolves when nothing of the tutorial is to be
     seen any more: the buddies come out only then, and their greeting is not talked over. */
  async function hello(there, ready) {
    const how = () => TR.greet({ there, seen: kept().seen, asked, used, busy: busy() }); if (there && kept().seen && !Look.get().tour.seen) keep({}); if (how() === 'no') return; await Promise.race([Promise.resolve(ready).catch(() => {}), wait(10000)]);
    for (let s = how(); s !== 'show'; s = how()) { if (s === 'no' || now) return; await wait(400); } if (now || card) return; try { await welcome(); } catch (e) { stop(e); }
  }

  /* ---------- the list ---------- */
  const TILE = { tour: 'flag', signs: 'layers', week: 'sliders', month: 'list', notion: 'note', calendar: 'calendar', phone: 'horn', people: 'folder' }, CHEV = '<svg class="nc" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>';
  function list() {
    const k = kind(), d = kept().done, row = l => `<button type="button" class="gr nav" data-lesson="${l.id}"><span class="nt">${Look.pic(TILE[l.id])}</span><span class="two">${esc(l.name)}<small>${esc(l.about)}</small></span><span class="nv${d[l.id] ? ' tut-seen' : ''}">${d[l.id] ? `${CHECK}<span>${W.seen}</span>` : W.steps(TR.stepsOf(l.id, k, have()).length)}</span>${CHEV}</button>`;
    return TR.groups(k, have()).map(g => `<h4 class="gh">${g.name}</h4><div class="grp">${g.lessons.map(row).join('')}</div>`).join('');
  }
  function open(from, at) { if (on()) return; $('#tutBody').innerHTML = list(); openOv('#tutOv', from); const n = at && $('#tutBody').querySelector(`[data-lesson="${at}"]`); if (n) { n.scrollIntoView({ block: 'nearest' }); [40, 160].forEach(ms => setTimeout(() => { if (!on() && document.activeElement !== n) n.focus({ preventScroll: true }); }, ms)); } else $('#tutBody').scrollTop = 0; }
  $('#tutBody').addEventListener('click', e => { const b = e.target.closest('[data-lesson]'); if (!b) return; closeOv('#tutOv'); play(b.dataset.lesson, { list: true }); });

  /* ---------- keys: while it runs, all of them are its own ---------- */
  addEventListener('keydown', e => {
    if (!on()) { if (e.target.closest && e.target.closest('.page')) used = true; return; } e.stopImmediatePropagation(); el.classList.add('keys'); const box = card ? el.c : el, k = e.key;
    if (k === 'Escape') { e.preventDefault(); leave(); return; } if (now && !e.metaKey && !e.ctrlKey && !e.altKey && (k === 'ArrowRight' || k === 'ArrowLeft')) { e.preventDefault(); if (!e.repeat) go(k === 'ArrowRight' ? 1 : -1); return; }
    if (now && (k === 'Enter' || k === ' ') && e.target.matches('#tut .tk')) { e.preventDefault(); did('open'); return; }
    if (k === 'Tab') { const l = [...box.querySelectorAll('button,input,[tabindex="0"]')].filter(n => !n.disabled && n.tabIndex >= 0 && shown(n) && (card || !n.closest('.tut-c'))), i = l.indexOf(document.activeElement); e.preventDefault(); if (l.length) l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus({ preventScroll: true }); return; }
    if ((e.metaKey || e.ctrlKey) && /^[zyk]$/i.test(k)) e.preventDefault();
  }, true);
  /* The frame around what has the focus is for whoever uses the keys. */
  addEventListener('pointerdown', e => { if (el) el.classList.remove('keys'); if (!on() && e.target.closest && e.target.closest('.page')) used = true; }, true);
  thin.addEventListener('change', () => { if (now) words(); });
  return { hello, open, play, on };
})();
