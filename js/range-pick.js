/* Choosing a stretch of days, and the one it is held against. The same as in Lead Gen OS (components/dashboard/date-range-picker.tsx there), so that both
   tools are used alike: two tabs, ready-made answers on the left, two months side by side, and Apply. A ready-made answer applies at once; days that are
   pressed wait for Apply. The weeks begin on Monday, as everywhere in Schedule. For the one day of a card there is js/day-pick.js. Loaded after it. */
window.RangePick = (function () {
  const el = Object.assign(document.createElement('div'), { className: 'rpick', id: 'rPick' }); el.setAttribute('role', 'dialog'); document.body.append(el);
  /* o: what was asked, see open(). tab: 'now' or 'was'. now, was: { from, to }, to is '' while the last day is still to be chosen. own: was the other stretch chosen by hand?
     ym: the month on the left. */
  let o = null, tab = 'now', now = null, was = null, own = false, ym = '', back = null;
  const svgOf = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`, WD = [...(Lang.zh ? '一二三四五六日' : 'MTWTFSS')], EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], whole = r => !!(r && r.from && r.to);
  /* Written as in Lead Gen OS: Nov 30 – Dec 27, 2026. */
  const one = (d, year) => Lang.zh ? `${year ? d.slice(0, 4) + '年' : ''}${+d.slice(5, 7)}月${+d.slice(8)}日` : `${EN[+d.slice(5, 7) - 1]} ${+d.slice(8)}${year ? ', ' + d.slice(0, 4) : ''}`, same = (a, b) => a.slice(0, 4) === b.slice(0, 4);
  const label = (a, b) => a === b ? one(a, true) : `${one(a, Lang.zh || !same(a, b))} – ${one(b, !Lang.zh || !same(a, b))}`;
  /* A stretch that is complete and another press: that begins anew. Before the first day: that is the new first one. */
  const press = (r, d) => whole(r) || !r || !r.from || d < r.from ? { from: d, to: '' } : { from: r.from, to: d };
  function monthHtml(m, r, first) {
    const days = window.CalendarRules.grid(m).flatMap(w => w.days), t = today(), focus = r && r.from && r.from.startsWith(m) ? r.from : first ? (m + '-01' > o.last ? '' : m + '-01') : '';
    return `<div class="rp-m" data-key="rp:${m}"><b class="rp-c">${monthLabel(m)}</b><div class="rp-g">${WD.map(d => `<span aria-hidden="true">${d}</span>`).join('')}${days.map(d => {
      if (d.slice(0, 7) !== m) return '<span></span>'; const a = r && r.from, b = r && r.to, end = d === a || d === b, cls = [d === t && 'now', end && 'on', b && a !== b && d >= a && d <= b && 'in', b && a !== b && d === a && 'in1', b && a !== b && d === b && 'in2', d.endsWith('-01') && 'rp-first', SR.addDays(d, 1).slice(0, 7) !== m && 'rp-last'].filter(Boolean).join(' ');
      return `<button type="button" data-d="${d}" class="${cls}" aria-pressed="${end || !!(b && d > a && d < b)}" aria-label="${SR.dayLong(d)}${d === t ? _t(', today') : ''}" tabindex="${d === focus ? 0 : -1}"${d > o.last ? ' disabled' : ''}>${+d.slice(8)}</button>`;
    }).join('')}</div></div>`;
  }
  function draw() {
    const r = tab === 'now' ? now : was, list = tab === 'now' ? o.presets : o.others, seg = [['now', _t('Current period')], ['was', _t('Compare period')]]; el.setAttribute('aria-label', _t('Which days'));
    Motion.morph(el, `<div class="seg rp-s" role="group" aria-label="${_t('Period to pick')}"><i class="thumb" data-live></i>${seg.map(([k, t]) => `<button type="button" data-rp="tab" data-v="${k}" class="${tab === k ? 'on' : ''}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div>
      <div class="rp-b"><div class="rp-l" role="group" aria-label="${_t('Ready-made')}">${list.map(p => `<button type="button" data-rp="preset" data-v="${esc(p.v)}" aria-pressed="${whole(r) && r.from === p.from && r.to === p.to}"${p.none ? ' disabled' : ''}>${esc(p.l)}${p.none ? `<small>${_t('No numbers yet')}</small>` : ''}</button>`).join('')}</div>
      <div class="rp-w"><button type="button" class="round rp-p" data-rp="turn" data-v="-1" aria-label="${_t('Previous month')}">${svgOf('M10 3L5 8l5 5')}</button><button type="button" class="round rp-n" data-rp="turn" data-v="1" aria-label="${_t('Next month')}"${addMonths(ym, 1) >= o.last.slice(0, 7) ? ' disabled' : ''}>${svgOf('M6 3l5 5-5 5')}</button>${monthHtml(ym, r, !(r && r.from && r.from.startsWith(addMonths(ym, 1))))}${monthHtml(addMonths(ym, 1), r, false)}</div></div>
      <div class="rp-f"><span class="rp-h" aria-live="polite"><b>${whole(now) ? label(now.from, now.to) : _t('Select date range')}</b>${whole(was) ? ` ${_t('vs.')} ${label(was.from, was.to)}` : ''}</span><span class="rp-a"><button type="button" class="btn sm" data-rp="close">${_t('Cancel')}</button><button type="button" class="btn sm primary" data-rp="apply"${whole(now) && whole(was) ? '' : ' disabled'}>${_t('Apply')}</button></span></div>`);
    requestAnimationFrame(() => Motion.thumbs(el));
  }
  /* The month on the left, so that the last day is in the one on the right. */
  const seen = r => addMonths((r && (r.to || r.from) || o.last).slice(0, 7), -1);
  /* ask: { from, to, was: { from, to } or null for the time just before, last: no day after this one, before(from, to): the time just before,
     presets and others: [{ v, l, from, to }], ready-made answers for the two tabs, apply(from, to, was or null, preset or '') }. at: the button it belongs to. */
  function open(ask, at) {
    if (o) { close(true); return; } o = ask; tab = 'now'; now = { from: o.from, to: o.to }; own = !!o.was; was = o.was || o.before(o.from, o.to); ym = seen(now); back = at; hidePop(true); draw();
    const box = at.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, x = innerWidth < 760 ? Math.max(8, (innerWidth - w) / 2) : Math.max(8, Math.min(box.right - w, innerWidth - w - 8)), y = Math.max(8, Math.min(box.bottom + 6, innerHeight - h - 8)); Object.assign(el.style, { left: x + 'px', top: y + 'px', transformOrigin: `${Math.max(0, Math.min(w, box.left + box.width / 2 - x))}px 0` });
    el.classList.add('show'); at.setAttribute('aria-expanded', 'true'); setTimeout(() => { const f = o && el.querySelector('.rp-s .on'); if (f) f.focus({ preventScroll: true }); }, 30);
  }
  function close(focus) { if (!o) return; o = null; el.classList.remove('show'); const b = back && back.isConnected ? back : document.querySelector('[data-in="when"]'); if (b) { b.setAttribute('aria-expanded', 'false'); if (focus) b.focus({ preventScroll: true }); } }
  function done(r, other, preset) { const f = o.apply; close(true); f(r.from, r.to, other, preset); }
  const on = { tab: v => { tab = v; ym = seen(v === 'now' ? now : was); draw(); }, turn: v => { ym = addMonths(ym, Number(v)); draw(); }, close: () => close(true), apply: () => { if (whole(now) && whole(was)) done(now, own ? was : null, ''); },
    preset: v => { const p = (tab === 'now' ? o.presets : o.others).find(x => x.v === v); if (!p || p.none) return; if (tab === 'now') { done({ from: p.from, to: p.to }, null, p.v); return; } was = { from: p.from, to: p.to }; own = true; ym = seen(was); draw(); } };
  function day(d) { if (!d || d > o.last) return; if (tab === 'now') { now = press(now, d); if (whole(now)) { was = o.before(now.from, now.to); own = false; } } else { was = press(was, d); own = true; } draw(); focusOn(d); }
  const focusOn = d => { const n = el.querySelector(`[data-d="${d}"]`); if (n) n.focus({ preventScroll: true }); };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !o || b.disabled) return; if (b.dataset.d) day(b.dataset.d); else if (on[b.dataset.rp]) on[b.dataset.rp](b.dataset.v); });
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key === 'Tab') { const l = [...el.querySelectorAll('button:not([tabindex="-1"]):not(:disabled)')], a = document.activeElement; if (a === (e.shiftKey ? l[0] : l[l.length - 1])) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } return; }
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], d = e.target.dataset.d; if (!by || !d) return; e.preventDefault(); const next = SR.addDays(d, by); if (next > o.last) return; const m = next.slice(0, 7); if (m < ym) { ym = m; draw(); } else if (m > addMonths(ym, 1)) { ym = addMonths(m, -1); draw(); } focusOn(next);
  });
  document.addEventListener('pointerdown', e => { if (o && !el.contains(e.target) && !(back && back.contains(e.target))) close(); }, true);
  /* A phone changes its height while one scrolls, because its address bar comes and goes: that is no reason to close. */
  let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; close(); } });
  return { open, close, press, label, isOpen: () => !!o };
})();
