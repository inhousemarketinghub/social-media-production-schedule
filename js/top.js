/* The top of the page: the filter panel, the View menu and the account menu. Loaded after app.js. */
(function () {
  const panel = $('#fPanel'), btn = $('#filterBtn');

  /* ---------- filters: the panel grows out of its button and stays open while you choose ---------- */
  const isOpen = () => panel.classList.contains('show');
  function place() {
    const b = btn.getBoundingClientRect(), phone = innerWidth <= 600, w = panel.offsetWidth, x = phone ? 8 : Math.max(12, Math.min(b.right - w, innerWidth - w - 12));
    Object.assign(panel.style, { left: x + 'px', top: phone ? '' : b.bottom + 10 + 'px', transformOrigin: `${b.left + b.width / 2 - x}px ${phone ? '100%' : '0'}` });
  }
  function show(on) {
    if (on === isOpen()) return; if (on) { closeMenu(); hidePop(true); place(); }
    panel.classList.toggle('show', on); btn.setAttribute('aria-expanded', on); if (on) requestAnimationFrame(() => Motion.thumbs(panel));
  }
  function drop(k) {
    if (k === 'all') Object.assign(ui, { owner: 'all', brand: 'all', type: 'all', months: [] }); else if (k === 'months') ui.months = []; else ui[k] = 'all';
    render();
  }
  btn.onclick = () => show(!isOpen());
  $('#fClear').onclick = () => drop('all');
  $('#fToks').addEventListener('click', e => { const b = e.target.closest('[data-tok]'); if (b) drop(b.dataset.tok); });
  document.addEventListener('pointerdown', e => { if (isOpen() && !e.target.closest('#fPanel,#filterBtn,#fToks,.ov')) show(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen() && !topOv()) { e.stopPropagation(); show(false); btn.focus(); } }, true);
  addEventListener('resize', () => { if (isOpen()) place(); });

  /* ---------- menus ---------- */
  $('#viewBtn').onclick = e => {
    show(false); const b = e.currentTarget, tpl = ui.view === 'template', n = ui.tplWeeks.length;
    if ((tpl ? ui.tplSub : ui.sub) === 'capacity') { openMenu(b, [['stage', 'Rows by stage'], ['week', 'Rows by week']].map(([v, l]) => ({ v, l, hint: ui.capAxis === v ? '✓' : '' })), { pick: v => { ui.capAxis = v; render(); } }); return; }
    if (!tpl && ui.sub === 'cal') { const on = Look.get(), weeks = () => openMenu(b, Look.WEEKS.map(([n, l]) => ({ v: String(n), l, hint: on.weeks === n ? '✓' : '' })), { pick: v => Look.set({ weeks: Number(v) }) });
      openMenu(b, [{ v: 'weeks', l: 'Weeks to show', hint: Look.weeksText() }, { v: 'cover', l: 'Cover later weeks', hint: on.cover ? 'On' : 'Off' }, { v: 'fields', l: 'Card fields' }], { pick: v => v === 'weeks' ? weeks() : v === 'cover' ? Look.set({ cover: !on.cover }) : openFields(b) }); return; }
    const weeks = tpl ? n === 4 ? 'All 4' : n + ' chosen' : weeksLabel(ui.sub === 'week' ? ui.weeksWeek : ui.weeksMatrix);
    openMenu(b, [{ v: 'weeks', l: 'Weeks to show', hint: weeks }, ...(tpl ? [] : [{ v: 'fields', l: 'Card fields' }])], { pick: v => v === 'weeks' ? openWeeks(tpl, b) : openFields(b) });
  };
  $('#meBtn').onclick = e => {
    show(false); const b = e.currentTarget, c = $('#fbCount'), dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const go = { settings: () => openSettings(b), phone: () => Reminders.open(b), feedback: () => Feedback.open(), theme: flipTheme, out: signOut };
    openMenu(b, [
      { v: 'settings', l: 'Settings' }, { v: 'phone', l: 'Phone reminders' }, { v: 'feedback', l: 'Feedback', hint: c.hidden || !c.textContent ? '' : c.textContent + ' new' }, { v: 'theme', l: 'Dark mode', hint: dark ? 'On' : 'Off' },
      ...(session ? [{ v: 'out', l: 'Sign out', hint: session.user.email, cls: 'sep out' }] : []),
    ], { pick: v => go[v]() });
  };
})();
