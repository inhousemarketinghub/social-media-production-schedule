/* The line on the Insights page: one measure day by day, the stretch before it as a dashed line, and a dot for each day something was posted.
   One scale, and it fits what is shown, so a small number is not pressed flat by a big one. Loaded after insights-rules.js. */
window.InsightsChart = (function () {
  const IR = window.InsightsRules, W = 1000, H = 300; let now = null, at = -1;
  const x = (i, n) => n < 2 ? W / 2 : i / (n - 1) * W, pct = v => (Math.round(v * 100) / 100) + '%';
  /* A day nobody read is a gap in the line. */
  function path(l, top) { let d = '', on = false; l.forEach((v, i) => { if (v === null || v === undefined) { on = false; return; } const p = `${x(i, l.length).toFixed(1)} ${(H - v / top * H).toFixed(1)}`; d += on ? 'L' + p : 'M' + p + 'h.01'; on = true; }); return d; }
  function area(l, top) { const out = []; let run = []; [...l, null].forEach((v, i) => { if (v !== null && v !== undefined) { run.push([x(i, l.length), H - v / top * H]); return; } if (run.length > 1) out.push(`M${run[0][0].toFixed(1)} ${H}` + run.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + `L${run.at(-1)[0].toFixed(1)} ${H}Z`); run = []; }); return out.join(''); }
  /* o: days, was, line, before, look ('organic', 'paid', 'plain'), show(v), name, day(d), posts: a Map from a day to the names of what was posted. */
  function html(o) {
    /* Both lines stand on the same days: a shorter one ends earlier, and what is not drawn sets no scale. */
    const n = o.days.length, prev = Array.from({ length: n }, (_, i) => o.before[i] ?? null), all = [...o.line, ...prev].filter(v => v !== null && v !== undefined); if (!all.length) return `<p class="lch-0">${_t('Nothing was read for these days yet.')}</p>`; const top = IR.top(Math.max(...all)); now = { ...o, top }; const mid = o.show(top / 2) === String(Math.round(top / 2)) && top / 2 < 10 ? String(top / 2) : o.show(top / 2), steps = Math.min(n, 6), ticks = [...new Set(Array.from({ length: steps }, (_, k) => Math.round(k * (n - 1) / Math.max(1, steps - 1))))], dashed = prev.some(v => v !== null);
    return `<div class="lch ${o.look}" data-key="chart" tabindex="0" role="group" aria-label="${_t`${o.name} day by day. Left and right go through the days.`}"><div class="lch-y" aria-hidden="true"><span>${o.show(top)}</span><span>${mid}</span><span>0</span></div>
      <div class="lch-p"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="g" d="M0 0H${W}M0 ${H / 2}H${W}M0 ${H}H${W}"/><path class="a" d="${area(o.line, top)}"/>${dashed ? `<path class="b" d="${path(prev, top)}"/>` : ''}<path class="l" d="${path(o.line, top)}"/></svg><i class="lch-c" data-live hidden></i><i class="lch-d" data-live hidden></i><div class="lch-t" data-live role="status" hidden></div></div>
      <div class="lch-m" aria-hidden="true">${o.days.map((d, i) => o.posts.has(d) ? `<i style="left:${pct(x(i, n) / W * 100)}"></i>` : '').join('')}</div><div class="lch-x" aria-hidden="true">${ticks.map(i => `<span style="left:${pct(x(i, n) / W * 100)}">${o.day(o.days[i])}</span>`).join('')}</div>
      <div class="lch-k" aria-hidden="true"><span class="l">${o.name}</span>${dashed ? `<span class="b">${_t('The time before')}</span>` : ''}${o.days.some(d => o.posts.has(d)) ? `<span class="m">${_t('Something was posted')}</span>` : ''}</div></div>`;
  }
  function show(el, i) {
    const o = now, box = el.querySelector('.lch-p'); if (!o || !box) return; const n = o.days.length, [c, d, t] = ['.lch-c', '.lch-d', '.lch-t'].map(k => box.querySelector(k)); at = i; if (i < 0) { [c, d, t].forEach(e => { e.hidden = true; }); return; }
    const v = o.line[i], left = x(i, n) / W * 100, top = o.top, posts = o.posts.get(o.days[i]) || []; c.hidden = t.hidden = false; c.style.left = pct(left); d.hidden = v === null; if (v !== null) { d.style.left = pct(left); d.style.top = pct(100 - v / top * 100); }
    t.innerHTML = `<b>${o.day(o.days[i])}</b><span>${o.name} <b>${o.show(v)}</b></span>${o.before[i] !== null && o.before[i] !== undefined && o.was[i] ? `<small>${o.day(o.was[i])}: ${o.show(o.before[i])}</small>` : ''}${posts.slice(0, 3).map(p => `<small class="m">${esc(p)}</small>`).join('')}${posts.length > 3 ? `<small>${_t`and ${posts.length - 3} more`}</small>` : ''}`; t.classList.toggle('left', left > 60); t.style.left = pct(left);
  }
  const over = e => e.target.closest ? e.target.closest('.lch') : null;
  document.addEventListener('pointermove', e => { const el = over(e); if (!el) { const o = document.querySelector('.lch'); if (o && at >= 0 && document.activeElement !== o) show(o, -1); return; } const r = el.querySelector('.lch-p').getBoundingClientRect(), n = now ? now.days.length : 0; if (n) show(el, Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * (n - 1))))); });
  document.addEventListener('pointerdown', e => { const el = over(e); if (el) { const r = el.querySelector('.lch-p').getBoundingClientRect(), n = now ? now.days.length : 0; if (n) show(el, Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * (n - 1))))); } });
  document.addEventListener('keydown', e => { const el = over(e); if (!el || !now) return; const n = now.days.length, to = { ArrowLeft: at < 0 ? n - 1 : at - 1, ArrowRight: at + 1, Home: 0, End: n - 1, Escape: -1 }[e.key]; if (to === undefined || (e.key === 'Escape' && at < 0)) return; e.preventDefault(); e.stopPropagation(); show(el, Math.max(e.key === 'Escape' ? -1 : 0, Math.min(n - 1, to))); });
  document.addEventListener('focusout', e => { if (e.target.classList && e.target.classList.contains('lch')) show(e.target, -1); });
  return { html, path };
})();
