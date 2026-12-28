/* A small month to pick a day from: for the day of a card, wherever it was asked for. It opens at the thing that was pressed.
   A step can take several days in a row: then there is a switch, End date, as in Notion. Without it one press picks the day and closes. With it the first day and the last
   are chosen one after the other, what lies between them is one band, and Done takes both. Loaded after js/app.js. */
window.DayPick = (function () {
  const el = Object.assign(document.createElement('div'), { className: 'dpick', id: 'dPick' }); el.setAttribute('role', 'dialog'); document.body.append(el);
  /* o: what was asked, see open(). ym: the month on show. who: which of the shoots of a day it is about.
     r: { on, a, b, to }: is the end switched on, the first day, the last one or '', and whether the next press is for the last one. */
  let o = null, ym = '', who = '', back = null, r = null;
  const WD = [...(Lang.zh ? '一二三四五六日' : 'MTWTFSS')], svgOf = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
  /* What a press on a day means while the end is on. Before the first day: that is the new first one, so an end can never come before it. */
  function press(s, d) { /* both: two days are always asked for, so a new first day starts anew. */ if (s.both) return s.to && s.a && d >= s.a ? { ...s, b: d, to: false } : { ...s, a: d, b: '', to: true }; if (!s.to || !s.a || d < s.a) return { ...s, a: d, b: !s.to && s.b > d ? s.b : '', to: true }; return { ...s, b: d > s.a ? d : '' }; }
  const dayHtml = (d, i, now) => {
    const a = r.a, b = r.on ? r.b : '', on = d === a || (!!b && d === b), focus = a && a.startsWith(ym) ? a : now.startsWith(ym) ? now : ym + '-01';
    const cls = [d.slice(0, 7) !== ym && 'oth', i > 4 && 'we', d === now && 'now', on && 'on', b && d >= a && d <= b && 'in', b && d === a && 'in1', b && d === b && 'in2'].filter(Boolean).join(' ');
    const say = b && d === a ? _t(', start') : b && d === b ? _t(', end') : ''; return `<button type="button" data-d="${d}" class="${cls}" aria-pressed="${on || !!(b && d > a && d < b)}" aria-label="${SR.dayLong(d)}${d === now ? _t(', today') : ''}${say}" tabindex="${d === focus ? 0 : -1}"${o.last && d > o.last ? ' disabled' : ''}>${Number(d.slice(8))}</button>`;
  };
  function draw() {
    const now = today(), rows = window.CalendarRules.grid(ym), many = !!o.range, done = many && (r.on || r.was);
    const pill = (k, name, d) => `<button type="button" class="dp-e${(k === 'to') === r.to ? ' on' : ''}" data-dp="${k}" aria-pressed="${(k === 'to') === r.to}"><small>${name}</small><span>${d ? SR.dayLong(d) : _t('Choose a day')}</span></button>`;
    el.setAttribute('aria-label', o.title);
    Motion.morph(el, `<p class="dp-t">${esc(o.title)}</p>${o.quick ? `<div class="dp-q" data-key="dp-q" role="group" aria-label="${esc(o.title)}">${o.quick.map(q => `<button type="button" class="${q.on ? 'on' : ''}" data-dp="quick" data-v="${esc(q.v)}" aria-pressed="${!!q.on}">${esc(q.l)}</button>`).join('')}</div>` : ''}${o.who.length ? `<select id="dpWho" aria-label="${_t('Which shoots')}">${o.who.map(w => `<option value="${esc(w.v)}"${w.v === who ? ' selected' : ''}>${esc(w.l)}</option>`).join('')}</select>` : ''}${many && r.on ? `<div class="dp-r" data-key="dp-r">${pill('from', _t('Start date'), r.a)}${pill('to', _t('End date'), r.b)}</div>` : ''}
      <div class="dp-m" data-key="dp-m"><button type="button" class="round" data-dp="-1" aria-label="${_t('Previous month')}">${svgOf('M10 3L5 8l5 5')}</button><b aria-live="polite">${monthLabel(ym)}</b><button type="button" class="round" data-dp="1" aria-label="${_t('Next month')}">${svgOf('M6 3l5 5-5 5')}</button></div>
      <div class="dp-g" data-key="dp-g">${WD.map((d, i) => `<span class="${i > 4 ? 'we' : ''}" aria-hidden="true">${d}</span>`).join('')}${rows.flatMap(w => w.days.map((d, i) => dayHtml(d, i, now))).join('')}</div>
      ${many && !o.both ? `<label class="dp-s" data-key="dp-s"><span>${_t('End date')}</span><span class="sw"><input type="checkbox" id="dpEnd" ${r.on ? 'checked' : ''}><i></i></span></label>` : ''}
      <div class="dp-f" data-key="dp-f">${o.none ? `<button type="button" class="link" data-dp="none">${esc(o.none)}</button>` : '<span></span>'}<span class="dp-b"><button type="button" class="btn sm" data-dp="close">${_t('Cancel')}</button>${done ? `<button type="button" class="btn sm ink" data-dp="done" ${r.a ? '' : 'disabled'}>${_t('Done')}</button>` : ''}</span></div>`);
  }
  /* ask: { title, value: the day it has, near: a day to open at when it has none, who: [{v, l}], none: words for "no day", pick(day, who, end) }.
     quick: [{ v, l, on }], ready-made answers above the month, given to fast(v). both: a first and a last day are always asked for. last: no day after this one.
     range: it may take several days, end: the last one it has. Then pick is also given the last day, '' for a single one; without range nothing.
     at: the element it belongs to, or a point { x, y }. */
  function open(ask, at) {
    o = { value: '', who: [], none: '', ...ask }; ym = (o.value || o.near || today()).slice(0, 7); who = o.who.length ? o.who[0].v : ''; back = document.activeElement; const b = o.range && o.value && o.end > o.value ? o.end : ''; r = { on: !!b || !!o.both, a: o.value, b: b || (o.both ? o.value : ''), to: !!b && !o.both, was: !!b, both: !!o.both }; hidePop(true); draw();
    const box = at && at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y, width: 0 }, w = el.offsetWidth, h = el.offsetHeight, low = box.bottom + 8 + h > innerHeight - 10;
    const x = Math.max(10, Math.min(box.left, innerWidth - w - 10)), y = Math.max(10, low ? Math.min(box.top - h - 8 < 10 ? innerHeight - h - 10 : box.top - h - 8, innerHeight - h - 10) : box.bottom + 8);
    Object.assign(el.style, { left: x + 'px', top: y + 'px', transformOrigin: `${Math.max(0, Math.min(w, box.left + box.width / 2 - x))}px ${low ? '100%' : '0'}` });
    el.classList.add('show'); setTimeout(() => { const f = el.querySelector('[tabindex="0"]'); if (f && o) f.focus({ preventScroll: true }); }, 30);
  }
  function close(focus) { if (!o) return; o = null; el.classList.remove('show'); if (focus && back && back.isConnected) back.focus({ preventScroll: true }); }
  const done = (d, end = '') => { const { pick, range } = o, w = who; close(true); pick(d, w, range ? end : undefined); };
  /* Another month may be a line higher, and the switch adds one: it stays inside the window. */
  const inside = () => { const top = parseFloat(el.style.top) || 0, most = Math.max(10, innerHeight - el.offsetHeight - 10); if (top > most) el.style.top = most + 'px'; };
  const step = n => { ym = addMonths(ym, n); draw(); inside(); }, onDay = d => { const n = el.querySelector(`[data-d="${d}"]`); if (n) n.focus({ preventScroll: true }); };
  /* on: from the first day on, the next press is the last one. Off: only the first day is left. */
  function flip(on) { r = on ? { ...r, on, to: !!r.a } : { ...r, on, b: '', to: false, was: true }; draw(); inside(); }
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !o) return; const { d, dp } = b.dataset;
    if (d) { if (!r.on) { done(d); return; } r = press(r, d); if (d.slice(0, 7) !== ym) ym = d.slice(0, 7); draw(); inside(); onDay(d); }
    else if (dp === 'quick') { const f = o.fast; close(true); f(b.dataset.v); } else if (dp === 'none') done(''); else if (dp === 'close') close(true); else if (dp === 'done') done(r.a, r.on ? r.b : ''); else if (dp === 'from' || dp === 'to') { r = { ...r, to: dp === 'to' && !!r.a }; const at = r.to ? r.b || r.a : r.a; if (at) ym = at.slice(0, 7); draw(); inside(); } else step(Number(dp));
  });
  el.addEventListener('change', e => { if (e.target.id === 'dpWho') who = e.target.value; if (e.target.id === 'dpEnd') flip(e.target.checked); });
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key === 'Tab') { const l = [...el.querySelectorAll('button:not([tabindex="-1"]):not(:disabled),select,input')], a = document.activeElement; if (a === (e.shiftKey ? l[0] : l[l.length - 1])) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } return; }
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], d = e.target.dataset.d; if (!by || !d) return;
    e.preventDefault(); const next = SR.addDays(d, by); if (next.slice(0, 7) !== ym) { ym = next.slice(0, 7); draw(); inside(); } onDay(next);
  });
  /* A press beside it only closes it. */
  document.addEventListener('pointerdown', e => {
    if (!o || el.contains(e.target)) return; close(); e.stopPropagation(); if (e.button) return;
    const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, true); addEventListener('pointerup', () => setTimeout(() => removeEventListener('click', eat, true), 30), { once: true, capture: true });
  }, true);
  addEventListener('scroll', e => { if (o && !el.contains(e.target)) close(); }, { passive: true, capture: true });
  return { open, close, press, isOpen: () => !!o };
})();
