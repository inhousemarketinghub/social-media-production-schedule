/* A small month to pick a day from: for the day of a card, wherever it was asked for. It opens at the thing that was pressed.
   Loaded after js/app.js. */
window.DayPick = (function () {
  const el = Object.assign(document.createElement('div'), { className: 'dpick', id: 'dPick' }); el.setAttribute('role', 'dialog'); document.body.append(el);
  /* o: what was asked, see open(). ym: the month on show. who: which of the shoots of a day it is about. */
  let o = null, ym = '', who = '', back = null;
  const WD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], svgOf = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
  function draw() {
    const now = today(), rows = window.CalendarRules.grid(ym);
    el.setAttribute('aria-label', o.title);
    Motion.morph(el, `<p class="dp-t">${esc(o.title)}</p>${o.who.length ? `<select id="dpWho" aria-label="${_t('Which shoots')}">${o.who.map(w => `<option value="${esc(w.v)}"${w.v === who ? ' selected' : ''}>${esc(w.l)}</option>`).join('')}</select>` : ''}
      <div class="dp-m"><button type="button" class="round" data-dp="-1" aria-label="${_t('Previous month')}">${svgOf('M10 3L5 8l5 5')}</button><b aria-live="polite">${monthLabel(ym)}</b><button type="button" class="round" data-dp="1" aria-label="${_t('Next month')}">${svgOf('M6 3l5 5-5 5')}</button></div>
      <div class="dp-g">${WD.map((d, i) => `<span class="${i > 4 ? 'we' : ''}" aria-hidden="true">${d}</span>`).join('')}${rows.flatMap(r => r.days.map((d, i) => `<button type="button" data-d="${d}" class="${[d.slice(0, 7) !== ym && 'oth', i > 4 && 'we', d === now && 'now', d === o.value && 'on'].filter(Boolean).join(' ')}" aria-pressed="${d === o.value}" aria-label="${SR.dayLong(d)}${d === now ? _t(', today') : ''}" tabindex="${d === (o.value && o.value.startsWith(ym) ? o.value : now.startsWith(ym) ? now : ym + '-01') ? 0 : -1}">${Number(d.slice(8))}</button>`)).join('')}</div>
      <div class="dp-f">${o.none ? `<button type="button" class="link" data-dp="none">${esc(o.none)}</button>` : '<span></span>'}<button type="button" class="btn sm" data-dp="close">${_t('Cancel')}</button></div>`);
  }
  /* ask: { title, value: the day it has, near: a day to open at when it has none, who: [{v, l}], none: words for "no day", pick(day, who) }.
     at: the element it belongs to, or a point { x, y }. */
  function open(ask, at) {
    o = { value: '', who: [], none: '', ...ask }; ym = (o.value || o.near || today()).slice(0, 7); who = o.who.length ? o.who[0].v : ''; back = document.activeElement; hidePop(true); draw();
    const r = at && at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y, width: 0 }, w = el.offsetWidth, h = el.offsetHeight, low = r.bottom + 8 + h > innerHeight - 10;
    const x = Math.max(10, Math.min(r.left, innerWidth - w - 10)), y = Math.max(10, low ? Math.min(r.top - h - 8 < 10 ? innerHeight - h - 10 : r.top - h - 8, innerHeight - h - 10) : r.bottom + 8);
    Object.assign(el.style, { left: x + 'px', top: y + 'px', transformOrigin: `${Math.max(0, Math.min(w, r.left + r.width / 2 - x))}px ${low ? '100%' : '0'}` });
    el.classList.add('show'); setTimeout(() => { const f = el.querySelector('[tabindex="0"]'); if (f && o) f.focus({ preventScroll: true }); }, 30);
  }
  function close(focus) { if (!o) return; o = null; el.classList.remove('show'); if (focus && back && back.isConnected) back.focus({ preventScroll: true }); }
  const done = d => { const { pick } = o, w = who; close(true); pick(d, w); };
  /* Another month may be a line higher: it stays inside the window. */
  const inside = () => { const top = parseFloat(el.style.top) || 0, most = Math.max(10, innerHeight - el.offsetHeight - 10); if (top > most) el.style.top = most + 'px'; };
  const step = n => { ym = addMonths(ym, n); draw(); inside(); };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !o) return; const { d, dp } = b.dataset; if (d) done(d); else if (dp === 'none') done(''); else if (dp === 'close') close(true); else step(Number(dp)); });
  el.addEventListener('change', e => { if (e.target.id === 'dpWho') who = e.target.value; });
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key === 'Tab') { const l = [...el.querySelectorAll('button:not([tabindex="-1"]),select')], a = document.activeElement; if (a === (e.shiftKey ? l[0] : l[l.length - 1])) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } return; }
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], d = e.target.dataset.d; if (!by || !d) return;
    e.preventDefault(); const next = SR.addDays(d, by); if (next.slice(0, 7) !== ym) { ym = next.slice(0, 7); draw(); inside(); } const n = el.querySelector(`[data-d="${next}"]`); if (n) n.focus({ preventScroll: true });
  });
  /* A press beside it only closes it. */
  document.addEventListener('pointerdown', e => {
    if (!o || el.contains(e.target)) return; close(); e.stopPropagation(); if (e.button) return;
    const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, true); addEventListener('pointerup', () => setTimeout(() => removeEventListener('click', eat, true), 30), { once: true, capture: true });
  }, true);
  addEventListener('scroll', e => { if (o && !el.contains(e.target)) close(); }, { passive: true, capture: true });
  return { open, close, isOpen: () => !!o };
})();
