/* Notifications, brought by a buddy: the number over its head, the list that comes out of it, opening one, clearing one. Which there are: notice-rules.js;
   what was opened or cleared is part of My view (look.js), so it holds for every device of the person. Off until somebody switches it on (Settings, Buddy).
   A drop rises out of the buddy and opens into a line, and goes back into it the same way. Every part of that can be interrupted (Motion.spring).
   Lead Gen OS has the same thing (components/buddy/bell/*): change both. In the page this is window.Notice. Loaded after buddy.js. */
window.Notice = (function () {
  const NR = window.NoticeRules, GAP = 7, TOP = 66, FOOT = 58, SIDE = 30, FEW = [5, 4], $ = s => document.querySelector(s), el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
  const bell = () => Look.get().bell, stands = () => { try { return Buddy.bearer(bell().by); } catch (e) { return null; } }, quiet = () => document.body.classList.contains('tut-on') || (typeof practising === 'function' && practising());
  /* all: what there is to say. mode: shut, open (the first few), all, new (one has just come and shows itself: one). */
  let all = [], mode = 'shut', one = null, known = null, ownAt = 0, hot = null, held = null, timer = 0, talk = 0, day = '';

  /* ---------- what it says ---------- */
  const words = {
    late: n => [nameOf(n.t), Dash.why(n.x)], risk: n => [nameOf(n.t), Dash.why(n.x)],
    today: n => [n.more ? _t`${nameOf(n.t)} and ${n.more} more` : nameOf(n.t), { post: _t('Posts today'), shoot: _t('Shoot today'), edit: _t('Edit today'), design: _t('Design today'), pre: _t('Plan today') }[n.t.stage]],
    week: n => [nameOf(n.t), { post: _t('Posts this week, no day chosen'), shoot: _t('Shoot this week, no day chosen'), edit: _t('Edit this week, no day chosen'), design: _t('Design this week, no day chosen'), pre: _t('Plan this week, no day chosen') }[n.t.stage]],
    plan: n => [_t`Plan ${Lang.zh ? `${Number(n.month.slice(5))}月` : new Date(n.month + '-15').toLocaleString('en', { month: 'long' })}`, n.n === 1 ? _t('1 project is not planned yet') : _t`${n.n} projects are not planned yet`],
    feedback: n => [_t`New feedback: ${FeedbackRules.KIND_LABEL[n.f.kind] || ''}`, String(n.f.message).replace(/\s+/g, ' ').trim()],
  };
  const goTo = {
    plan: () => { const at = $('#dash [data-key="o:n"]'); if (at) { at.scrollIntoView({ block: 'center', behavior: Motion.calm() ? 'auto' : 'smooth' }); at.classList.add('nt-here'); setTimeout(() => at.classList.remove('nt-here'), 1600); } },
    feedback: () => Feedback.open(),
  };
  const openIt = n => (goTo[n.k] || (() => openTask(n.t.id, { from: (stands() || {}).hit, asset: !!(n.x && n.x.asset) })))(n);

  /* ---------- the parts ---------- */
  const veil = el('div', 'nt-v'), box = el('div', 'nt-x'), page = el('div', 'nt-p'), foot = el('div', 'nt-x'), badge = el('span', 'nt-b'), told = el('div', 'bd-live');
  box.append(page); box.setAttribute('role', 'group'); box.setAttribute('aria-label', _t('Notifications')); told.setAttribute('role', 'status'); document.body.append(veil, box, foot, told);
  /* Liquid glass: the edge bends what lies behind it, as a lens does. Only Chrome and Edge can do that; elsewhere it is frosted glass with a bright rim. */
  const lens = !!window.chrome, maps = new Set(); let defs = null;
  function glass(e, w, h) {
    if (!lens) return; const id = `ntg${w}x${h}`;
    if (!maps.has(id)) {
      maps.add(id); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; const d = x.createImageData(w, h), r = Math.min(24, h / 2);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const qx = Math.abs(i + .5 - w / 2) - (w / 2 - r), qy = Math.abs(j + .5 - h / 2) - (h / 2 - r), ox = Math.max(qx, 0), oy = Math.max(qy, 0), l = Math.hypot(ox, oy), deep = r - l - Math.min(Math.max(qx, qy), 0) * (l ? 0 : 1);
        const nx = l ? ox / l : qx > qy ? 1 : 0, ny = l ? oy / l : qx > qy ? 0 : 1, k = Math.max(0, 1 - Math.max(0, deep) / 15) ** 2.2, o = (j * w + i) * 4; d.data[o] = 128 - 127 * k * nx * Math.sign(i + .5 - w / 2); d.data[o + 1] = 128 - 127 * k * ny * Math.sign(j + .5 - h / 2); d.data[o + 2] = 128; d.data[o + 3] = 255;
      }
      x.putImageData(d, 0, 0); if (!defs) { defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); defs.setAttribute('class', 'nt-defs'); defs.setAttribute('aria-hidden', 'true'); document.body.append(defs); }
      defs.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="60" xChannelSelector="R" yChannelSelector="G"/></filter>`);
    }
    e.style.backdropFilter = `blur(2px) url(#${id}) saturate(1.7) brightness(1.06)`;
  }

  /* ---------- where everything is ----------
     G is measured when the list opens, so nothing moves about with a buddy that hops. Places are inside the page of the box, which scrolls when there are many; the line at the foot ("7 more") stands still. */
  let G = null, tail = 0, far = false; const cards = new Map();
  function ground() {
    const b = stands(), phone = innerWidth < 700, W = phone ? Math.min(262, innerWidth - 80) : 252, edge = Math.min(b.home + 34, innerWidth - (phone ? 14 : 20)), head = innerHeight - Math.max(b.top, 110), A = head + 34, side = Math.min(SIDE, innerWidth - edge);
    G = { phone, W, edge, A, head, cx: b.home, max: Math.max(1, Math.min(FEW[+phone], Math.floor((A - FOOT - TOP) / 55))) };
    for (const p of [box, foot]) Object.assign(p.style, { left: edge - W - SIDE + 'px', width: W + SIDE + side + 'px', height: A + 'px' }); for (const p of [page, foot]) p.style.setProperty('--r', side + 'px');
  }
  /* The mouth of the buddy: everything comes out of here as a drop, and goes back into it. */
  const mouth = c => ({ x: G.cx - (G.edge - c.h / 2), y: (c.id === 'more' ? 0 : box.scrollTop) + G.head + 16 - c.h / 2 }), lim = v => Math.max(0, Math.min(1, v));
  function paint(c) {
    const v = c.v, wide = lim((v.w - c.h) / Math.max(1, c.W - c.h)), t = lim(wide * 1.9 - .75); let o = v.o;
    /* The ends of a list that scrolls fade away. */
    if (far && !c.dead && c.id !== 'more') { const y = v.y - box.scrollTop; o *= lim(Math.min((y + c.h - 34) / 50, (G.A - FOOT - tail + 4 - y - c.h * .62) / 20)); }
    Object.assign(c.el.style, { transform: `translate(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px) scale(${Math.max(.01, v.s).toFixed(4)})`, width: Math.max(c.h * .9, v.w).toFixed(2) + 'px', opacity: lim(o).toFixed(3), pointerEvents: o < .5 || c.dead ? 'none' : '' });
    c.txt.style.opacity = t.toFixed(3); c.txt.style.transform = `translateX(${((1 - t) * -9).toFixed(1)}px)`;
  }
  function make(n) {
    const more = n.id === 'more', e = el('button', more ? 'nt-c nt-more' : `nt-c ${n.k}`); e.type = 'button'; e.dataset.id = n.id; const [title, sub] = more ? [n.text] : words[n.k](n);
    e.innerHTML = `<span class="nt-w"><span class="nt-in">${more ? `<span class="nt-t">${esc(title)}</span>` : `<span class="nt-i">${Reminders.sign(n.k)}</span><span class="nt-t"><b>${esc(title)}</b><small>${esc(sub)}</small></span>`}</span></span>`; (more ? foot : page).append(e);
    const inn = e.querySelector('.nt-in'); if (!more) inn.style.width = G.W + 'px'; const h = inn.offsetHeight, W = more ? inn.offsetWidth : G.W; e.style.height = h + 'px'; glass(e, W, h);
    const c = { id: n.id, n, el: e, txt: e.querySelector('.nt-t'), h, W, v: { x: 0, y: 0, s: .3, o: 0, w: h }, timers: [] }, own = () => Motion.spring(q => { Object.assign(c.v, q); paint(c); }), m = mouth(c);
    /* Four springs, for each has a pace of its own: sideways, up, size, and how much of it is seen. */
    c.X = own(); c.Y = own(); c.S = own(); c.O = own(); c.X.jump({ x: m.x }); c.Y.jump({ y: m.y }); c.S.jump({ s: .3, w: h }); c.O.jump({ o: 0 }); cards.set(n.id, c); return c;
  }
  const later = (c, ms, f) => c.timers.push(setTimeout(f, ms)), stop = c => { c.timers.forEach(clearTimeout); c.timers = []; }, drop = c => { stop(c); c.el.remove(); if (cards.get(c.id) === c) cards.delete(c.id); };
  /* Out of the buddy. Sideways it is quicker than upwards, so its way is a curve. */
  function come(c, i) { c.dead = false; stop(c); later(c, i * 42, () => { c.fresh = false; c.O.to({ o: 1 }, .16, 0); c.X.to({ x: 0 }, .4, .2); c.Y.to({ y: c.ty }, .52, .3); c.S.to({ s: 1, w: c.h }, .42, .25); later(c, 95, () => c.S.to({ s: c.ts || 1, w: c.W }, .5, .27)); }); }
  const LEAVE = {
    /* Back into it. */
    home: (c, i) => later(c, i * 20, () => { const m = mouth(c); c.S.to({ s: .92, w: c.h }, .24, 0); later(c, 55, () => { c.X.to({ x: m.x }, .3, 0); c.Y.to({ y: m.y }, .34, 0); c.S.to({ s: .3, w: c.h }, .34, 0); later(c, 150, () => c.O.to({ o: 0 }, .16, 0)); later(c, 420, () => drop(c)); }); }),
    /* Cleared: it slips away to the right, as in Notification Center. */
    away: (c, i) => later(c, i * 36, () => { c.X.to({ x: G.phone ? 90 : 70 }, .34, 0); c.S.to({ s: .9, w: c.W }, .34, 0); c.O.to({ o: 0 }, .2, 0); later(c, 360, () => drop(c)); }),
    /* Opened: it comes towards the person. */
    open: c => { c.el.style.zIndex = 4; c.S.to({ s: 1.16, w: c.W }, .34, 0); c.O.to({ o: 0 }, .24, 0); later(c, 340, () => drop(c)); },
    fade: c => { c.O.to({ o: 0 }, .12, 0); later(c, 200, () => drop(c)); },
  };
  const many = () => all.length > G.max + 1, chip = text => ({ id: 'more', text });
  const wanted = () => mode === 'shut' ? [] : mode === 'new' ? all.filter(n => n.id === one) : !many() ? all : mode === 'all' ? [...all, chip(_t('Show less'))] : [...all.slice(0, G.max), chip(_t`${all.length - G.max} more`)];
  /* Everything to its place. how: the way the ones that are no longer wanted go, by id. */
  function sync(how = {}) {
    const want = wanted(), ids = new Set(want.map(n => n.id)); let k = 0; if (!want.length && !cards.size) return;
    [...cards.values()].filter(c => !ids.has(c.id) && !c.dead).sort((a, b) => b.v.y - a.v.y).forEach(c => { c.dead = true; stop(c); LEAVE[c.id === 'more' && mode !== 'shut' ? 'fade' : how[c.id] || (mode === 'shut' || mode === 'new' || all.some(n => n.id === c.id) ? 'home' : 'away')](c, k++); });
    if (!want.length) return;
    const l = want.map(n => {
      let c = cards.get(n.id); const same = c && (n.id === 'more' ? c.n.text === n.text : words[n.k](n).join() === words[n.k](c.n).join());
      /* Its words changed: a new one where the old one stands. */
      if (c && !same) { const at = c.dead ? null : c.Y.at.y.t; drop(c); c = make(n); if (at === null) c.fresh = true; else { c.X.jump({ x: 0 }); c.Y.jump({ y: at }); c.S.jump({ s: n.id === 'more' ? .9 : 1, w: c.W }); c.O.jump({ o: 1 }); } return c; }
      if (!c) { c = make(n); c.fresh = true; } else if (c.dead) c.back = true; c.n = n; return c;
    });
    const m = l.find(c => c.id === 'more'), rows = l.filter(c => c !== m); tail = m ? m.h + GAP : 0; if (m) m.y0 = G.A - FOOT - m.h;
    const total = rows.reduce((n, c) => n + c.h + GAP, -GAP), H = Math.max(G.A, total + TOP + FOOT + tail), was = box.scrollTop; far = H > G.A + 1; page.style.height = H + 'px'; box.style.overflowY = far ? 'auto' : 'visible'; if (!far) box.scrollTop = 0; shift(box.scrollTop - was);
    let y = H - FOOT - tail; for (let i = rows.length - 1; i >= 0; i--) { y -= rows[i].h; rows[i].y0 = y; y -= GAP; }
    aim(l); let i = 0; l.slice().reverse().forEach(c => { if (c.fresh || c.back) { c.back = false; come(c, i++); } });
  }
  /* The list got shorter while it was scrolled: nothing jumps. */
  const shift = by => { if (by) cards.forEach(c => { if (c.id !== 'more') c.Y.at.y.p += by; }); };
  /* The one under the mouse grows a little, and the ones beside it make room. */
  function aim(l = wanted().map(n => cards.get(n.id)).filter(Boolean)) {
    const id = menuFor && held ? held : hot, at = l.findIndex(c => c.id === id);
    l.forEach((c, i) => { const d = at < 0 ? 0 : i - at, up = at >= 0 && !d; c.ty = c.y0 + (d ? Math.sign(d) * (Math.abs(d) === 1 ? 3.5 : 2) : 0); c.ts = up ? 1.065 : 1; c.el.classList.toggle('hot', up); c.el.style.zIndex = up ? 3 : ''; if (c.fresh || c.dead) return; c.Y.to({ y: c.ty }, .42, .24); c.S.to({ s: c.ts, w: c.W }, .36, .34); });
  }

  /* ---------- opening and shutting ---------- */
  function go(next, how) {
    clearTimeout(timer); const b = stands(); if (next !== 'shut' && (!all.length || !b)) next = 'shut'; const was = mode; if (was === 'shut' && next === 'shut' && !cards.size) return; if (was === 'shut' && next !== 'shut') { hot = held = null; ground(); }
    mode = next; const wide = next === 'open' || next === 'all', inside = box.contains(document.activeElement) || foot.contains(document.activeElement); document.body.classList.toggle('nt-open', next !== 'shut'); veil.classList.toggle('show', wide); for (const p of [box, foot]) p.classList.toggle('one', next === 'new');
    /* While it is open, and until everything is back, nobody talks over it. */
    clearTimeout(talk); if (next !== 'shut') { document.body.classList.add('nt-hush'); if (was === 'shut') Buddy.quiet(); } else talk = setTimeout(() => document.body.classList.remove('nt-hush'), 900);
    if (next === 'shut') { hot = held = null; if (far) { const d = box.scrollTop; far = false; page.style.height = G.A + 'px'; box.style.overflowY = 'visible'; box.scrollTop = 0; shift(-d); } if (inside && b) b.hit.focus({ preventScroll: true }); }
    sync(how); if (next === 'new') timer = setTimeout(() => { if (mode === 'new' && !hot) go('shut'); }, 4600); follow();
  }
  /* A buddy was clicked, or Enter was pressed on it. */
  function tap(kind, key) { const b = stands(); if (!bell().on || quiet() || !b || b.kind !== kind) return; if (mode === 'open' || mode === 'all') { go('shut'); return; } if (!all.length) return; go('open'); if (key) setTimeout(() => { const f = page.querySelector('.nt-c'); if (f && mode === 'open') f.focus({ preventScroll: true }); }, 520); }
  /* It is about the buddy now, not about its list: it may be heard at once. */
  function leave() { if (mode !== 'shut') go('shut'); clearTimeout(talk); document.body.classList.remove('nt-hush'); }

  /* ---------- what there is ---------- */
  /* After every change of the schedule, of the choices and of the feedback, and when a new day begins. */
  function look(how) {
    if (!known && !allTasks().length) return; const set = bell(), was = all; day = today();
    all = set.on && !quiet() ? NR.fresh(NR.list({ tasks: liveTasks(), today: day, settings: state.settings, kinds: Look.get().notify, feedback: isAdmin && window.Feedback ? Feedback.news() : [], asset: assetOpt() }), set.gone) : [];
    if (!set.on || quiet()) { known = null; if (mode !== 'shut') go('shut'); follow(); return; }
    /* What was there when the page was opened, or when this was switched on, is no news. */
    const first = !known, add = first ? [] : all.filter(n => !known.has(n.id)); known = new Set([...(known || []), ...all.map(n => n.id)]);
    if (mode === 'open' || mode === 'all') { if (all.length) sync(how); else { const w = mode; mode = 'shut'; sync(how); mode = w; setTimeout(() => { if (!all.length) go('shut'); }, 260); } }
    else if (mode === 'new' && !all.some(n => n.id === one)) go('shut', how);
    else { const n = add.find(NR.loud); if (n && mode === 'shut' && Date.now() - ownAt > 4000 && was !== all && free()) { one = n.id; go('new'); const [a, b] = words[n.k](n); told.textContent = `${a}. ${b}`; } }
    follow();
  }
  /* It shows itself only to somebody who has nothing else open. The number says it anyway. */
  const free = () => { const b = stands(); return !!b && !b.up && !document.hidden && !topOv() && !menuFor && !document.body.classList.contains('drag') && !$('#fPanel.show'); };
  const own = () => { ownAt = Date.now(); };
  setInterval(() => { if (!document.hidden && day && day !== today()) look(); }, 60000);
  const save = gone => Look.set({ ...Look.get(), bell: { ...bell(), gone } }, true);
  let how = null; const lately = f => { try { f(); } finally { how = null; } };
  function gone(ids, way) { const now = NR.list({ tasks: liveTasks(), today: today(), settings: state.settings, feedback: isAdmin && window.Feedback ? Feedback.news() : [], asset: assetOpt() }).map(n => n.id); how = Object.fromEntries(ids.map(id => [id, way])); lately(() => save(NR.drop(bell().gone, ids, today(), now))); }
  function clear(ids) {
    const was = mode; hot = held = null; gone(ids, 'away');
    toast(ids.length > 1 ? _t`${ids.length} notifications cleared` : _t('Notification cleared'), 5200, { label: _t('Undo'), run: () => { save(NR.back(bell().gone, ids)); if (mode === 'shut' && was !== 'shut') go(was === 'new' ? 'open' : was); } });
  }
  function choose(id) { const n = all.find(x => x.id === id); if (!n) return; const c = cards.get(id); gone([id], 'open'); go('shut', c && !c.dead ? { [id]: 'open' } : undefined); openIt(n); }

  /* ---------- the number ---------- */
  let shown = 0;
  function follow() {
    const n = bell().on && !quiet() && mode !== 'open' && mode !== 'all' ? all.length - (mode === 'new' ? 1 : 0) : 0, b = n > 0 ? stands() : null, tab = n > 0 && !b ? Buddy.tab() : null, on = b ? Buddy.stage() : tab;
    if (on) { if (badge.parentNode !== on) on.append(badge); badge.classList.toggle('tabbed', !!tab); if (b) badge.style.translate = `${Math.min(b.x + b.wide * .24, innerWidth - 28).toFixed(1)}px ${(15 - b.top).toFixed(1)}px`; else badge.style.translate = ''; }
    const m = on ? n : 0; if (m === shown) return; if (m) { badge.textContent = m > 99 ? '99+' : m; if (shown && m > shown && !Motion.calm()) badge.animate([{ scale: 1 }, { scale: 1.4, offset: .35 }, { scale: 1 }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' }); } badge.classList.toggle('show', m > 0); shown = m;
  }

  /* ---------- hands ---------- */
  const both = (n, f) => [box, foot].forEach(p => p.addEventListener(n, f)), idOf = e => { const c = e.target.closest && e.target.closest('.nt-c'); return c && c.dataset.id; };
  both('pointerover', e => { if (e.pointerType !== 'mouse') return; const id = idOf(e); if (id && id !== hot) { hot = id; aim(); } });
  both('pointerout', e => { if (e.pointerType !== 'mouse' || !hot || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.nt-c'))) return; hot = null; if (mode === 'shut') return; aim(); if (mode === 'new') { clearTimeout(timer); timer = setTimeout(() => { if (mode === 'new' && !hot) go('shut'); }, 1600); } });
  both('focusin', e => { const id = idOf(e); if (id && e.target.matches(':focus-visible')) { hot = id; aim(); } });
  const LINES = n => n > 1 ? [{ v: 'nt-all', l: _t`Clear all ${n} notifications`, cls: 'sep' }] : [];
  function menuOf(id, x, y) {
    const c = cards.get(id); if (!c || id === 'more') return; held = id; const r = c.el.getBoundingClientRect();
    /* Below it, so that what is about to go can still be read. */
    openMenu(c.el, [{ v: 'one', l: _t('Clear this notification'), hint: G.phone ? '' : '⌫' }, ...LINES(all.length)], { at: { x, y: Math.max(y, r.bottom + 5) }, pick: v => clear(v === 'one' ? [id] : all.map(n => n.id)) }); aim();
  }
  both('contextmenu', e => { e.preventDefault(); const id = idOf(e); if (id && e.pointerType !== 'touch' && cards.has(id)) { const r = cards.get(id).el.getBoundingClientRect(); menuOf(id, e.clientX || r.left + 40, e.clientY || r.bottom); } });
  new MutationObserver(() => { if (held && !menu.classList.contains('show')) { held = null; if (mode !== 'shut') aim(); } }).observe(menu, { attributes: true, attributeFilter: ['class'] });
  /* A finger has no right button: it holds. */
  let press = 0, long = false, from = null, busy = false;
  both('pointerdown', e => { long = false; const id = idOf(e); if (!id || e.pointerType === 'mouse') return; from = [e.clientX, e.clientY]; clearTimeout(press); press = setTimeout(() => { long = true; if (navigator.vibrate) navigator.vibrate(8); menuOf(id, from[0], from[1]); }, 460); });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { clearTimeout(press); from = null; }, true)); addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9) clearTimeout(press); }, { capture: true, passive: true });
  both('click', e => { if (long) { long = false; e.stopPropagation(); return; } const id = idOf(e); if (!id || menuFor || busy) return; if (id === 'more') go(mode === 'all' ? 'open' : 'all'); else choose(id); });
  /* A click beside a menu only shuts the menu. */
  addEventListener('pointerdown', () => { busy = !!menuFor; }, true); veil.addEventListener('click', () => { if (!busy && !menuFor) go('shut'); }); box.addEventListener('scroll', () => cards.forEach(paint), { passive: true });
  document.addEventListener('keydown', e => {
    if (mode === 'shut' || menuFor || topOv()) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); go('shut'); return; }
    if ((e.key === 'Backspace' || e.key === 'Delete') && hot && hot !== 'more' && !(document.activeElement && document.activeElement.matches('input,textarea,[contenteditable]'))) { e.preventDefault(); clear([hot]); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], l = wanted().map(n => cards.get(n.id)).filter(c => c && !c.dead).map(c => c.el), at = l.indexOf(document.activeElement); if (step && at >= 0) { e.preventDefault(); const to = l[Math.max(0, Math.min(l.length - 1, at + step))]; to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest' }); }
  }, true);
  addEventListener('resize', () => { if (mode === 'shut') return; cards.forEach(drop); if (!stands()) { go('shut'); return; } ground(); sync(); });

  /* ---------- the menu of the buddy, and its page in Settings ---------- */
  const lines = kind => { const b = stands(); return bell().on && all.length && b && b.kind === kind ? [{ v: 'nt-all', l: all.length > 1 ? _t`Clear all ${all.length} notifications` : _t('Clear this notification'), cls: 'sep' }] : []; }, picked = v => { if (v !== 'nt-all') return false; clear(all.map(n => n.id)); return true; };
  function panel() {
    const l = Buddy.faces(); if (!l.length) return ''; const b = bell(), by = l.some(f => f.kind === b.by) ? b.by : l[l.length - 1].kind;
    return `<div data-key="ntp"><h4 class="gh">${_t('Notifications')}</h4><div class="grp"><div class="gr"><label for="ntOn">${_t('Show notifications with a buddy')}</label><div class="gv"><span class="sw"><input type="checkbox" id="ntOn"${b.on ? ' checked' : ''}><i></i></span></div></div>${b.on && l.length > 1 ? `<div class="gr"><span class="gl">${_t('Buddy that shows notifications')}</span></div><div class="nt-who" role="group" aria-label="${_t('Buddy that shows notifications')}">${l.map(f => `<button type="button" data-ntby="${f.kind}" class="${f.kind === by ? 'on' : ''}" aria-pressed="${f.kind === by}"><img src="${f.pic}" alt="" width="58" height="58">${esc(f.name)}</button>`).join('')}</div>` : ''}${b.on ? `<button type="button" class="gr act" data-ntkinds>${_t('Choose which notifications')}</button>` : ''}</div><p class="gf">${_t('The number above it counts what you have not opened yet. Click the buddy to see the notifications, click one to open it, right-click or hold one to clear it.')}</p></div>`;
  }
  const change = o => { Look.set({ ...Look.get(), bell: { ...bell(), ...o } }); };
  document.addEventListener('change', e => { if (e.target.id === 'ntOn') change({ on: e.target.checked }); });
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-ntby],[data-ntkinds]'); if (!t) return; if (t.dataset.ntby) change({ by: t.dataset.ntby }); else Settings.go('notify'); });

  return { look: () => look(how || undefined), own, tap, leave, follow, lines, picked, panel, state: () => ({ mode, all: all.map(n => n.id), cards: cards.size, shown }) };
})();
