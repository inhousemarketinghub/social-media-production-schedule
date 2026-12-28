/* Motion: springs, updating the page without rebuilding it, folding things away, and the sliding thumb.
   Everything here answers something a person did, can be interrupted, and stands still when the system asks for less motion.
   In the page this is window.Motion. */
(function () {
  const less = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => less.matches || document.hidden;

  /* ---------- springs ----------
     Apple's two numbers: duration (pace) and bounce (overshoot). Sent somewhere new, a spring keeps its speed,
     so nothing has to finish first. paint gets the current values. */
  function spring(paint) {
    const q = {}; let raf = 0, last = 0, d = .35, b = 0, end = null;
    const out = () => paint(Object.fromEntries(Object.keys(q).map(k => [k, q[k].p])));
    const finish = () => { const f = end; end = null; if (f) f(); };
    const eps = k => k === 'o' || k === 's' ? .002 : .15;
    const settle = () => { for (const k in q) { q[k].p = q[k].t; q[k].v = 0; } raf = 0; out(); finish(); };
    function step(now) {
      const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now;
      const w = 2 * Math.PI / d, z = 1 - b, n = Math.ceil(dt / .004), h = dt / n;
      for (let i = 0; i < n; i++) for (const k in q) { const o = q[k]; o.v += (w * w * (o.t - o.p) - 2 * z * w * o.v) * h; o.p += o.v * h; }
      if (Object.keys(q).every(k => Math.abs(q[k].t - q[k].p) < eps(k) && Math.abs(q[k].v) < eps(k) * 12)) { settle(); return; }
      out(); raf = requestAnimationFrame(step);
    }
    return {
      get at() { return q; },
      jump(vals) { for (const k in vals) q[k] = { p: vals[k], v: 0, t: vals[k] }; out(); },
      to(vals, dur, bounce, done) {
        d = dur; b = bounce; end = done || null;
        for (const k in vals) { q[k] = q[k] || { p: vals[k], v: 0 }; q[k].t = vals[k]; }
        if (calm()) { cancelAnimationFrame(raf); settle(); return; }
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
      },
      stop() { cancelAnimationFrame(raf); raf = 0; end = null; },
    };
  }

  /* ---------- fold ----------
     A line or box folds away, or back in, and the rest closes up behind it. */
  const folds = new WeakMap(), FOLD = ['height', 'overflow', 'paddingBlock', 'marginBottom', 'opacity', 'transform', 'filter'];
  function fold(el, hide, done) {
    let f = folds.get(el);
    if (!f) {
      f = { sp: spring(p => {
        const o = Math.max(0, Math.min(1, p.o)), part = Math.min(1, Math.max(0, p.h) / (f.h || 1)), s = el.style;
        s.height = Math.max(0, p.h) + 'px'; s.overflow = 'hidden'; s.paddingBlock = f.pad * part + 'px'; s.marginBottom = -f.gap * (1 - part) + 'px';
        s.opacity = o; s.transform = `scale(${.92 + .08 * o})`; s.filter = o < .99 ? `blur(${(1 - o) * 4}px)` : '';
      }) };
      folds.set(el, f);
    }
    if (!el.style.height) {
      f.pad = parseFloat(getComputedStyle(el).paddingTop) || 0; f.h = el.offsetHeight; f.gap = parseFloat(getComputedStyle(el.parentElement).rowGap) || 0;
      f.sp.jump(hide ? { h: f.h, o: 1 } : { h: 0, o: 0 });
    }
    f.sp.to(hide ? { h: 0, o: 0 } : { h: f.h, o: 1 }, hide ? .32 : .4, hide ? 0 : .15, () => { if (!hide) FOLD.forEach(k => { el.style[k] = ''; }); if (done) done(); });
  }

  /* ---------- morph ----------
     Makes el's content match html but keeps the elements that are still there, so a running animation, a hover or
     the text cursor survives. data-key names an element; data-leave lets it fold; data-live keeps its own style and content.
     move: true when the same view got new data (things fold in and out, and glide when their order changes),
     false when another view is shown. held: keys that take their full place at once, because something is flying there. */
  const KEEP = ['kin', 'lifted', 'hot', 'cas', 'here'];
  let hold = new Set();
  const keyOf = n => n.nodeType === 1 ? n.getAttribute('data-key') : null;
  function morph(el, html, move, held) {
    const t = document.createElement('template'); t.innerHTML = html;
    const on = !!move && !calm(), was = on ? places(el) : null; hold = new Set(held || []);
    children(el, t.content, on);
    if (on) glide(was);
  }
  const places = el => new Map([...el.querySelectorAll('[data-leave]')].filter(n => !n._leaving && n.offsetParent).map(n => [n, n.getBoundingClientRect()]));
  /* Folding starts from the old layout, so whatever sits elsewhere right now has changed its order. */
  function glide(was) {
    const moves = [];
    was.forEach((r, n) => { if (!n.isConnected || n._leaving) return; const b = n.getBoundingClientRect(), x = r.left - b.left, y = r.top - b.top; if (Math.hypot(x, y) > 2) moves.push([n, x, y]); });
    const moved = new Set(moves.map(m => m[0]));
    moves.forEach(([n, x, y]) => { const p = n.parentElement.closest('[data-leave]'); if (p && moved.has(p)) return; n.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.3,1.2,.4,1)' }); });
  }
  function children(parent, next, move) {
    const old = [...parent.childNodes].filter(n => !n._leaving), keyed = new Map(), used = new Set();
    old.forEach(n => { const k = keyOf(n); if (k) keyed.set(k, n); });
    let cur = parent.firstChild;
    const skip = () => { while (cur && (cur._leaving || used.has(cur))) cur = cur.nextSibling; };
    [...next.childNodes].forEach(n => {
      skip();
      const k = keyOf(n), m = k ? keyed.get(k) : old.find(o => !used.has(o) && !keyOf(o) && o.nodeName === n.nodeName);
      if (m && m.nodeName === n.nodeName && !used.has(m)) {
        used.add(m);
        if (m === cur) cur = cur.nextSibling; else parent.insertBefore(m, cur);
        patch(m, n, move);
      } else {
        const c = document.importNode(n, true); parent.insertBefore(c, cur); used.add(c);
        if (move && k && c.hasAttribute('data-leave') && c.offsetParent && !hold.has(k)) fold(c, false);
      }
    });
    old.forEach(o => {
      if (used.has(o)) return;
      if (move && keyOf(o) && o.hasAttribute('data-leave') && o.offsetParent) { o._leaving = true; fold(o, true, () => o.remove()); } else o.remove();
    });
  }
  function patch(o, n, move) {
    if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
    const live = o.hasAttribute('data-live');
    for (const a of [...n.attributes]) {
      if (a.name === 'style' && live) continue;
      let v = a.value; if (a.name === 'class') KEEP.forEach(c => { if (o.classList.contains(c)) v += ' ' + c; });
      if (o.getAttribute(a.name) !== v) o.setAttribute(a.name, v);
    }
    for (const a of [...o.attributes]) if (a.name !== 'style' && a.name !== 'class' && !n.hasAttribute(a.name)) o.removeAttribute(a.name);
    if (live) return;
    if (o.nodeName === 'TEXTAREA') { if (o !== document.activeElement && o.value !== n.value) o.value = n.value; return; }
    children(o, n, move);
    if (o.nodeName === 'INPUT') {
      if (o.type === 'checkbox') o.checked = n.hasAttribute('checked');
      else if (o.type !== 'file' && o !== document.activeElement && o.value !== (n.getAttribute('value') || '')) o.value = n.getAttribute('value') || '';
    } else if (o.nodeName === 'SELECT' && o.value !== n.value) o.value = n.value;
  }

  /* ---------- the white thumb of a segmented control ---------- */
  function thumbs(root) {
    (root || document).querySelectorAll('.seg').forEach(seg => {
      const th = seg.querySelector(':scope > .thumb'), on = seg.querySelector(':scope > .on'); if (!th) return;
      if (!on || !on.offsetWidth) { th.style.opacity = 0; th._set = false; return; }
      if (!th._set) th.style.transition = 'none';
      th.style.opacity = 1; th.style.width = on.offsetWidth + 'px'; th.style.transform = `translateX(${on.offsetLeft}px)`;
      if (!th._set) { void th.offsetWidth; th.style.transition = ''; th._set = true; }
    });
  }
  addEventListener('resize', () => { document.querySelectorAll('.seg > .thumb').forEach(t => { t._set = false; }); thumbs(); });

  window.Motion = { spring, fold, morph, thumbs, calm };
})();
