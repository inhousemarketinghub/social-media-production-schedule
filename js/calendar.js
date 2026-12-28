/* The calendar: weeks of days on a wide screen; on a phone what matters now, and a small month under Show more.
   Rules come from js/calendar-rules.js, colours and icons from js/look.js, the dust over later weeks from js/dust.js;
   everything a card can do comes from js/app.js. Loaded after it. */
window.Calendar = (function () {
  const CR = window.CalendarRules, phone = matchMedia('(max-width:700px)'), WD = [_t('Mon'), _t('Tue'), _t('Wed'), _t('Thu'), _t('Fri'), _t('Sat'), _t('Sun')], view = document.querySelector('#viewRoot');
  /* On a phone: is the month open, and which day of it. */
  let more = false, chosen = '';
  const inOrder = (a, b) => stageIdx(a.stage) - stageIdx(b.stage) || cardSort(a, b), colour = t => Look.of(itemType(t.item), t.stage);

  /* ---------- cards ---------- */
  /* The sign of the stage turns into the tick when you point at the card; with a finger both are there. */
  const sign = (t, on) => `<span class="ct" title="${stageOf(t.stage).name}">${Look.icon(t.stage)}${tickHtml('stage', on, tickWord(t), nameOf(t))}</span>`;
  const attrs = t => `data-key="t:${esc(t.id)}" data-leave data-id="${esc(t.id)}" data-k="${t.stage}" data-c="${esc(t.cid)}" ${cardAttrs(t)}`;
  function card(t, o = { noDay: true }) {
    const done = SR.stageDone(t), meta = metaTags(t, o), note = ui.card.note && t.note ? `<div class="tk-note">${esc(t.note)}</div>` : '';
    return `<div class="tk ${colour(t)}${t.owner === 'outsource' && t.stage !== 'post' ? ' out' : ''}${doneCls(done)}" ${attrs(t)}><div class="tk-top">${waitTag(sign(t, done), t)}${logoHtml(brandOf(t.brand))}<span class="tk-name"><span class="tx">${esc(nameOf(t))}</span></span><span class="cs">${stageOf(t.stage).short}</span></div>${meta ? `<div class="tk-meta">${meta}</div>` : ''}${note}${moreHtml(t)}</div>`;
  }
  /* Shoots of one day: one box. The day is in the calendar already, so its title says Shoot. */
  function shoots(b, key = 'd:' + b.key) {
    const f = b.all[0], one = b.all.every(x => x.brand === f.brand);
    return `<div class="day${f.owner === 'outsource' ? ' out' : ''}" data-key="${key}" data-leave><div class="hd" data-day="${b.key}" title="${_t('Drag to move the whole shoot')}">${tickHtml('day', b.all.every(SR.isShot), _t('All shot'), `${_t('Shoot on')} ` + daysText(b.date, b.end, true))}<span class="si">${Look.icon('shoot')}</span>${dayLogo(one, f)}${dayBtn(b, b.end ? `${_t('Shoot')} · ${daysText(b.date, b.end)}` : _t('Shoot'))}${dayTags(b)}</div>`
      + Moves.show(b).members.map((t, i) => `<div class="ditem ${colour(t)}${doneCls(SR.isShot(t))}" style="--n:${i}" ${attrs(t)}>${waitTag(tickHtml('stage', SR.isShot(t), _t('Shot'), nameOf(t)), t)}${one ? '' : logoHtml(brandOf(t.brand))}<b><span class="tx">${esc(nameOf(t))}</span></b>${moreHtml(t)}</div>`).join('') + '</div>';
  }
  const cards = (l, o) => SR.dayBoxes(l.slice().sort(inOrder), allTasks()).map(e => e.t ? card(e.t, o) : shoots(e)).join('');
  /* What takes several days lies as one bar over them, each on a line of its own where they touch. It goes on in the next week: there it is drawn once more, and the side
     that is cut off has no corner. Its days are written on it only then, when they cannot be seen at a glance. */
  function bars(spans, row) {
    const at = new Map(spans.map(s => [s.t.id, s])), l = CR.lanes(SR.dayBoxes(spans.map(s => s.t).sort(inOrder), allTasks()).map(e => ({ e, ...at.get((e.t || e.members[0]).id) })));
    return { n: l.length ? Math.max(...l.map(b => b.lane)) + 1 : 0, html: l.map(b => { const cut = !b.starts || !b.ends, h = b.e.t ? card(b.e.t, { noDay: true, bar: !cut }) : shoots(b.e); return `<div class="dspan${b.starts ? '' : ' on1'}${b.ends ? '' : ' on2'}" data-key="ds:${esc(b.e.t ? b.e.t.id : b.e.key)}" style="grid-column:${b.from + 1}/${b.to + 2};--l:${b.lane}">${b.starts ? h : h.replace(/data-key="([td]:)/g, 'data-key="n$1')}</div>`; }).join('') };
  }
  const due = l => l.map(b => assetHtml(b, b.late ? _t('Assets late') : _t('Assets due'))).join('');
  const boxes = () => assets.boxes.filter(b => ui.status !== 'late' || b.late).map(b => ({ ...b, items: b.items.filter(i => visible(i.shoot, true)) })).filter(b => b.items.length);
  const add = ds => canWrite ? `<button class="addc" data-add-d="${ds}" aria-label="${_t`Add a task on ${SR.dayLong(ds)}`}" title="${_t('Add a task on this day')}">+</button>` : '';
  const numb = ds => ds.slice(8) === '01' && ds !== today() ? dayMonth(ds) : Number(ds.slice(8));

  /* ---------- weeks of days ---------- */
  const isCovered = row => Look.get().cover && CR.isLater(row, today()) && !ui.shown.includes(row.days[0]);
  const span = row => dayMonth(row.days[0]) + (Lang.zh ? '至' : ' to ') + dayMonth(row.days[6]);
  /* n: how much lies under the dust. */
  const cover = (row, n) => `${Dust.html}<button type="button" class="cov-b" data-cal="show" aria-label="${_t`Show ${span(row)}, ${n} task${n === 1 ? '' : 's'}`}"><span>${_t`Show W${row.w}`}<small>${_t`${n || _t('No')} task${n === 1 ? '' : 's'}`}</small></span></button>`;
  function loose(l, row) {
    return `<div class="cl drop${l.length ? '' : ' none'}" data-key="cl:${row.days[0]}" data-loose="1" data-m="${row.ym}" data-w="${row.w}"><b>${_t('No day yet')}</b><div class="pl" style="--l:${CR.even(l.length, 6)};--m:${CR.even(l.length, 4)}">${l.sort(inOrder).map(t => card(t)).join('')}</div></div>`;
  }
  function weeks(list, ym) {
    const all = boxes(), now = today(), late = ui.status === 'late', shown = late ? CR.rowsOf([...list.map(CR.until), ...all.map(b => b.due)]) : CR.rows(ym, Look.get().weeks, now);
    return `<div class="cal" data-key="v:cal">${Sea.html(56, 56)}<div class="cal-h">${WD.map((d, i) => `<span${i > 4 ? ' class="we"' : ''}>${d}</span>`).join('')}</div>` + shown.map(row => {
      const { on, loose: free, spans } = CR.place(list, row), hid = isCovered(row), n = free.length + spans.length + row.days.reduce((s, d) => s + on[d].length, 0), b = hid ? { n: 0, html: '' } : bars(spans, row);
      return `<section class="cw${hid ? ' cov' : ''}${b.n ? ' sp' : ''}" data-key="cw:${row.days[0]}" data-mon="${row.days[0]}"${b.n ? ` style="--b:${b.n}"` : ''}>` + row.days.map((ds, i) => `<div class="cd drop${!late && ds.slice(0, 7) !== ym ? ' oth' : ''}${i > 4 ? ' we' : ''}${ds === now ? ' now' : ''}" data-key="cd:${ds}" data-on="${ds}" style="grid-column:${i + 1}"><div class="dn">${i ? '' : `<small>${late && row.ym !== ym ? monthShort(row.ym) + ' ' : ''}W${row.w}</small>`}<span${ds === now ? ` aria-label="${_t('Today')}"` : ''}>${numb(ds)}</span></div>`
        + (hid ? '' : `${add(ds)}<div class="stack">${due(all.filter(b => b.due === ds))}${cards(on[ds])}</div>`) + '</div>').join('') + b.html + (hid ? cover(row, n) : loose(free, row)) + '</section>';
    }).join('') + '</div>';
  }

  /* ---------- a phone ---------- */
  function part(key, name, small, s, o = {}) {
    const where = o.on ? `data-on="${o.on}"` : o.week ? `data-loose="${o.any ? 'any' : '1'}" data-m="${o.week.ym}" data-w="${o.week.w}"` : '', body = due(s.boxes) + (o.flat ? s.tasks.map(t => card(t, { late: o.late })).join('') : cards(s.tasks));
    return `<section class="ag${where ? ' drop' : ''}${o.cls ? ' ' + o.cls : ''}" data-key="ag:${key}" ${where}><h3>${name}${small ? `<small>${small}</small>` : ''}</h3>${o.on ? add(o.on) : ''}<div class="stack">${body || `<p class="hint">${_t('Nothing planned')}</p>`}</div></section>`;
  }
  function mini(list, ym) {
    const now = today(), rows = CR.rows(ym, Look.get().weeks, now), days = rows.flatMap(r => r.days), all = boxes(), k = SR.weekOf(chosen && days.includes(chosen) ? chosen : days.includes(now) ? now : days.find(d => d.slice(0, 7) === ym)), day = chosen && days.includes(chosen) ? chosen : days.includes(now) ? now : days.find(d => d.slice(0, 7) === ym);
    const row = rows.find(r => r.days.includes(day)), at = CR.place(list, row, true), hid = isCovered(row);
    return `<div class="mini" data-key="mini" data-leave>${WD.map((d, i) => `<span class="mh${i > 4 ? ' we' : ''}">${Lang.zh ? d.slice(-1) : d[0]}</span>`).join('')}` + rows.map(r => {
      const { on, loose: free } = CR.place(list, r, true), h = isCovered(r), n = free.length + new Set(r.days.flatMap(d => on[d].map(t => t.id))).size;
      return `<section class="mw${h ? ' cov' : ''}" data-key="cw:${r.days[0]}" data-mon="${r.days[0]}">` + r.days.map(ds => { const l = on[ds].slice().sort(inOrder), a = all.filter(b => b.due === ds).length; return `<button type="button" class="md drop${ds.slice(0, 7) !== ym ? ' oth' : ''}${ds === now ? ' now' : ''}${ds === day ? ' on' : ''}" data-key="cd:${ds}" data-on="${ds}" data-cal="day" aria-label="${_t`${SR.dayLong(ds)}, ${l.length} task${l.length === 1 ? '' : 's'}`}" aria-pressed="${ds === day}"><b>${Number(ds.slice(8))}</b><i>${h ? '' : l.slice(0, 4).map(t => `<u class="${colour(t)}"></u>`).join('') + (a ? '<u class="as"></u>' : '')}</i></button>`; }).join('') + (h ? cover(r, n) : '') + '</section>';
    }).join('') + '</div>' + (hid ? '' : part('day:' + day, SR.dayLong(day), '', { tasks: at.on[day], boxes: all.filter(b => b.due === day) }, { on: day }) + (at.loose.length ? part('free:' + row.days[0], _t('No day yet'), `W${row.w} · ${span(row)}`, { tasks: at.loose, boxes: [] }, { week: k, flat: true }) : ''));
  }
  function list(pool, ym) {
    const now = ym === NOW.ym || ui.status === 'late', out = SR.outOf(liveTasks()), s = CR.soon(pool.filter(t => SR.stageDone(t) || !out.has(t.cid)), boxes(), today()), any = x => x.tasks.length + x.boxes.length, open = more || !now;
    return `<div class="agl" data-key="v:agenda">${Sea.html(48, 96)}` + (now ? (any(s.late) ? part('late', _t('Late'), any(s.late), s.late, { flat: true, late: true, cls: 'late' }) : '') + part('today', _t('Today'), SR.dayLong(s.today.date), s.today, { on: s.today.date, cls: 'now' }) + part('tomorrow', _t('Tomorrow'), SR.dayLong(s.tomorrow.date), s.tomorrow, { on: s.tomorrow.date })
      + (any(s.week) ? part('week', _t('This week'), '', s.week, { week: s.week, any: true, flat: true }) : '') + `<button type="button" class="btn sm" data-key="more" data-cal="more" aria-expanded="${open}">${open ? _t('Show less') : _t('Show more')}</button>` : '') + (open ? mini(pool, ym) : '') + '</div>';
  }
  /* On a phone a content that went out leaves what was still open of it out of the lists. */
  const leaves = t => phone.matches && ui.view === 'schedule' && ui.sub === 'cal' && ui.month === NOW.ym && !more && !SR.stageDone(t) && OUT.has(t.cid);
  const html = (pool, ym) => phone.matches ? list(pool, ym) : weeks(pool, ym);
  const hint = () => phone.matches ? _t('Tap a card to open it, hold it to drag.') : _t('Drag a card to a day to plan it. What has no day yet waits at the top of its week.');

  /* ---------- dropping ---------- */
  /* "This week" on a phone holds cards with and without a day, the row "No day yet" only those without. */
  /* What takes several days is held somewhere along its bar: that day of it lands where it is let go, so a small slip moves nothing. held: how many days after the first one. */
  let held = 0; function hold(t, x, y) { const c = t && SR.spanOf(t) ? document.elementsFromPoint(x, y).find(n => n.matches('.cd[data-on]')) : null, n = c ? SR.nights(t.workDate, c.dataset.on) : 0; held = n > 0 && n <= SR.spanOf(t) ? n : 0; }
  const planAt = (ids, d) => d.on ? CR.planDay(ids, SR.addDays(d.on, -(d.held ?? held)), allTasks()) : (d.loose === 'any' ? CR.planWeek : CR.planLoose)(ids, d.m, Number(d.w), allTasks());
  /* Nothing would change there. */
  const here = (ids, el) => !planAt(ids, el.dataset).writes.length;
  /* Let go on a day of the week it is in: it goes back, and says why. */
  const stays = (ids, el) => { const t = state.tasks[ids[0]]; if (el.dataset.on && t && t.stage === 'pre') toast(_t`${labelOf([t])} is in ${weekName(t.month, t.week)}. Pre-production has no day`, 4200); };
  function drop(ids, el, whole) {
    /* "This week" of a phone is a week like any other: a posting day that is not in it is asked for. */
    if (el.dataset.loose === 'any' && ids.length === 1 && state.tasks[ids[0]].stage === 'post') { Moves.toWeek(ids, el.dataset.m, Number(el.dataset.w)); return; }
    const d = { ...el.dataset, held }, name = labelOf(ids.map(id => state.tasks[id]).filter(Boolean)), first = planAt(ids, d); if (!first.writes.length) return; const sec = el.closest('.cov'); if (sec) show(sec);
    const to = first.writes.find(x => ids.includes(x.id));
    Moves.make({ plan: l => planAt(l, d), ids, all: whole, label: (CR.dayOf(to) ? `${_t('Plan')} ` : `${_t('Move')} `) + name, say: t => { const day = CR.dayOf(t); return day ? `${name} ${t.stage === 'post' ? _t('is posted on') : _t('is on')} ${stepDays(t, true)}` : _t`${name} is in ${weekName(t.month, t.week)}${d.on ? _t('. Pre-production has no day') : _t(', without a day')}`; } });
  }

  /* ---------- covering and showing a week ---------- */
  const SPRING = 'cubic-bezier(.32,1.12,.4,1)', layer = () => view.querySelector('.cal,.mini'), secOf = mon => view.querySelector(`[data-mon="${mon}"]`);
  const keepShown = l => { ui.shown = [...new Set(l)].filter(d => d > today()); saveUi(); };
  const size = (sec, was) => { const h = sec.offsetHeight; if (Math.abs(h - was) > 1 && !Motion.calm()) sec.animate([{ height: was + 'px' }, { height: h + 'px' }], { duration: 560, easing: SPRING }); };
  /* A card that comes up under a resting pointer opens no preview: only a pointer that moves asks for one. */
  let still = null;
  view.addEventListener('pointerover', e => { if (still) e.stopPropagation(); }, true);
  view.addEventListener('pointermove', e => { if (!still || Math.hypot(e.clientX - still.x, e.clientY - still.y) < 6) return; still = null; e.target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY })); }, true);
  /* The dust scatters from the pointer, and the cards come up behind it as it runs outwards. */
  function show(sec, e) {
    const mon = sec.dataset.mon, was = sec.offsetHeight, d = sec.querySelector(':scope>.dust'), r = sec.getBoundingClientRect(), x = e && e.clientX ? e.clientX : r.left + r.width / 2, y = e && e.clientY ? e.clientY : r.top + r.height / 2;
    const keys = e && !e.clientX && sec.contains(document.activeElement); still = { x, y }; if (d) Dust.scatter(d, layer(), e && e.clientX ? e : null); keepShown([...ui.shown, mon]); render(); size(sec, was);
    /* Opened with the keyboard: the button is gone, so the keyboard goes on at the first card. */
    if (keys) { const f = sec.querySelector('[data-id]') || sec.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
    if (Motion.calm()) return;
    sec.querySelectorAll('.tk,.day,.abox,.cl>b,.md i').forEach(n => { const b = n.getBoundingClientRect(); n.animate([{ opacity: 0, filter: 'blur(9px)', scale: .94 }, { opacity: 1, filter: 'blur(0)', scale: 1 }], { duration: 380, delay: Math.min(260, 40 + Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y) / 3.4), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); });
  }
  /* The dust flies in while what was there fades below it. */
  function hide(mons, p) {
    const was = mons.map(m => { const sec = secOf(m), g = document.createElement('div'); if (!sec || sec.classList.contains('cov')) return null; g._leaving = true; g.className = 'gho'; g.innerHTML = sec.innerHTML; g.style.gridTemplateRows = getComputedStyle(sec).gridTemplateRows; g.querySelectorAll('.dn').forEach(n => { n.style.visibility = 'hidden'; }); return { sec, g, h: sec.offsetHeight }; }).filter(Boolean);
    keepShown(ui.shown.filter(d => !mons.includes(d))); render();
    was.forEach(({ sec, g, h }) => {
      size(sec, h); const d = sec.querySelector(':scope>.dust'); if (!d || Motion.calm()) return;
      const r = d.getBoundingClientRect(); Dust.gather(d, { x: p ? p.x - r.left : r.width / 2, y: Math.max(0, Math.min(d.offsetHeight, p ? p.y - r.top : d.offsetHeight / 2)) });
      if (sec.matches('.cw')) { sec.append(g); g.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(10px)' }], { duration: 300, easing: 'ease-out', fill: 'forwards' }).onfinish = () => g.remove(); }
    });
  }
  /* What a right-click offers for a week: also at the end of a card's own menu. */
  function weekItems(sec) {
    if (!sec || !Look.get().cover || !(sec.dataset.mon > today())) return [];
    if (sec.classList.contains('cov')) return [{ v: 'wk-show', l: _t('Show this week') }, { v: 'wk-showall', l: _t('Show all weeks') }];
    return [{ v: 'wk-hide', l: _t('Cover this week'), cls: 'sep' }, ...(ui.shown.length > 1 ? [{ v: 'wk-hideall', l: _t('Cover all later weeks') }] : [])];
  }
  function pickWeek(v, sec, p) {
    const all = [...view.querySelectorAll('[data-mon]')].filter(s => s.dataset.mon > today());
    if (v === 'wk-show') show(sec, { clientX: p.x, clientY: p.y }); else if (v === 'wk-showall') all.filter(s => s.classList.contains('cov')).forEach(s => show(s)); else if (v === 'wk-hide') hide([sec.dataset.mon], p); else if (v === 'wk-hideall') hide(all.map(s => s.dataset.mon), p);
  }
  function weekMenu(sec, x, y) { const l = weekItems(sec).map(i => ({ ...i, cls: '' })); if (l.length) { hidePop(true); openMenu(sec, l, { at: { x, y }, pick: v => pickWeek(v, sec, { x, y }) }); } return l.length > 0; }

  view.addEventListener('click', e => {
    const b = e.target.closest('[data-cal]'); if (!b) return; const w = b.dataset.cal;
    if (w === 'show') show(b.closest('[data-mon]'), e); if (w === 'more') { more = !more; chosen = ''; render(true); } if (w === 'day') { chosen = b.dataset.on; render(); }
  });
  view.addEventListener('contextmenu', e => { const sec = e.target.closest('[data-mon]'); if (!sec || e.target.closest('[data-id]') || e.pointerType === 'touch') return; const b = sec.getBoundingClientRect(); if (weekMenu(sec, e.clientX || b.left + 20, e.clientY || b.top + 20)) e.preventDefault(); });
  /* A finger holds the week instead. */
  view.addEventListener('pointerdown', e => {
    const sec = e.pointerType === 'touch' && !e.target.closest('[data-id]') && e.target.closest('[data-mon]'); if (!sec) return; const { clientX: x, clientY: y } = e;
    const t = setTimeout(() => { off(); if (weekMenu(sec, x, y)) { const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true), 700); } }, 450), move = m => { if (Math.hypot(m.clientX - x, m.clientY - y) > 8) off(); };
    const off = () => { clearTimeout(t); removeEventListener('pointermove', move); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointermove', move); addEventListener('pointerup', off); addEventListener('pointercancel', off);
  });
  phone.addEventListener('change', () => render());
  const toToday = () => { const n = view.querySelector('.cd.now,.ag.now'); if (n) n.scrollIntoView({ block: phone.matches ? 'start' : 'center', behavior: Motion.calm() ? 'auto' : 'smooth' }); };
  return { html, hint, leaves, here, hold, planAt, stays, drop, toToday, weekItems, pickWeek };
})();
