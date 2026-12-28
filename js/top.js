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
    if (k === 'all' || k === 'who') Profile.setOnly(false);
    if (ui.status === 'late' && (k === 'all' || k === 'status')) { ui.status = 'open'; if (k === 'status') { render(); return; } }
    if (k === 'all') Object.assign(ui, { owner: 'all', brand: 'all', type: 'all', months: [] }); else if (k === 'months') ui.months = []; else if (k !== 'who') ui[k] = 'all';
    render();
  }
  btn.onclick = () => show(!isOpen());
  $('#fType').onchange = e => { ui.type = e.target.value; hidePop(true); render(); };
  $('#fClear').onclick = () => drop('all');
  $('#fToks').addEventListener('click', e => { const b = e.target.closest('[data-tok]'); if (b) drop(b.dataset.tok); });
  document.addEventListener('pointerdown', e => { if (isOpen() && !e.target.closest('#fPanel,#filterBtn,#fToks,.ov')) show(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen() && !topOv()) { e.stopPropagation(); show(false); btn.focus(); } }, true);
  addEventListener('resize', () => { if (isOpen()) place(); });

  /* ---------- a phone: reading downwards, the bars make room; a little way back up and they return ---------- */
  const thin = matchMedia('(max-width:600px)'); let last = 0, run = 0;
  addEventListener('scroll', () => {
    const y = Math.max(0, scrollY), d = y - last; last = y; if (!thin.matches) { document.body.classList.remove('down'); return; }
    run = Math.sign(d) === Math.sign(run) ? run + d : d; if (y < 160 || run < -24) document.body.classList.remove('down'); else if (run > 48 && !isOpen()) document.body.classList.add('down');
  }, { passive: true });

  /* ---------- menus ---------- */
  function cover(on) { Look.set({ cover: on }); if (on) toast(_t('Later weeks are covered. Click one to see it, right-click it to cover it again.'), 5000); }
  $('#viewBtn').onclick = e => {
    show(false); const b = e.currentTarget;
    if (ui.sub === 'capacity') { openMenu(b, [['stage', _t('Rows by stage')], ['week', _t('Rows by week')]].map(([v, l]) => ({ v, l, hint: ui.capAxis === v ? '✓' : '' })), { pick: v => { ui.capAxis = v; render(); } }); return; }
    if (ui.sub === 'cal') { const on = Look.get(), weeks = () => openMenu(b, Look.WEEKS.map(([n, l]) => ({ v: String(n), l, hint: on.weeks === n ? '✓' : '' })), { pick: v => Look.set({ weeks: Number(v) }) });
      openMenu(b, [{ v: 'weeks', l: _t('Weeks to show'), hint: Look.weeksText() }, { v: 'cover', l: _t('Cover later weeks'), hint: on.cover ? _t('On') : _t('Off') }, { v: 'fields', l: _t('Card fields') }], { pick: v => v === 'weeks' ? weeks() : v === 'cover' ? cover(!on.cover) : openFields(b) }); return; }
    openMenu(b, [{ v: 'weeks', l: _t('Weeks to show'), hint: weeksLabel(ui.sub === 'week' ? ui.weeksWeek : ui.weeksMatrix) }, { v: 'fields', l: _t('Card fields') }], { pick: v => v === 'weeks' ? openWeeks(b) : openFields(b) });
  };
  /* find: the way to the search for a phone, which has no ⌘K. */
  const pic = d => `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`, PIC = {
    find: pic('<circle cx="7" cy="7" r="4.3"/><path d="M10.3 10.3L14 14"/>'),
    settings: pic('<path d="M6.7 3.4L6.9 1.8L9.1 1.8L9.3 3.4L10.3 3.9L11.6 2.9L13.1 4.4L12.1 5.7L12.6 6.7L14.2 6.9L14.2 9.1L12.6 9.3L12.1 10.3L13.1 11.6L11.6 13.1L10.3 12.1L9.3 12.6L9.1 14.2L6.9 14.2L6.7 12.6L5.7 12.1L4.4 13.1L2.9 11.6L3.9 10.3L3.4 9.3L1.8 9.1L1.8 6.9L3.4 6.7L3.9 5.7L2.9 4.4L4.4 2.9L5.7 3.9z"/><circle cx="8" cy="8" r="2"/>'),
    people: pic('<circle cx="6" cy="5.4" r="2.5"/><path d="M1.6 13.2a4.4 4.4 0 018.8 0M10.4 3.1a2.5 2.5 0 010 4.6M12 9.4a4.4 4.4 0 012.4 3.8"/>'),
    phone: pic('<path d="M8 2a4 4 0 00-4 4c0 3.6-1.3 4.7-1.6 5.6h11.2C13.3 10.7 12 9.6 12 6a4 4 0 00-4-4zM6.6 13.7a1.6 1.6 0 002.8 0"/>'),
    tutorial: pic('<path d="M8 4.3C6.7 3.2 4.8 2.8 2.2 3v9c2.6-.2 4.5.2 5.8 1.3 1.3-1.1 3.2-1.5 5.8-1.3V3C11.2 2.8 9.3 3.2 8 4.3zM8 4.3v9"/>'),
    feedback: pic('<path d="M4.6 2.8h6.8a2.4 2.4 0 012.4 2.4v3.2a2.4 2.4 0 01-2.4 2.4H7.9L4.9 13.5v-2.7h-.3a2.4 2.4 0 01-2.4-2.4V5.2a2.4 2.4 0 012.4-2.4zM5.4 5.7h5.2M5.4 8h3.2"/>'),
    theme: pic('<path d="M13.4 9.6A5.8 5.8 0 016.4 2.6a5.8 5.8 0 107 7z"/>'),
    out: pic('<path d="M6.6 2.6H4.8A1.8 1.8 0 003 4.4v7.2a1.8 1.8 0 001.8 1.8h1.8M10.3 5l3 3-3 3M13 8H6.6"/>'),
  };
  /* The search: always in sight. find.js is loaded after this file, so it is only named in what runs on a press; the tip with its keys is set there. */
  $('#findBtn').onclick = e => Find.open(e.currentTarget);
  $('#meBtn').onclick = e => {
    show(false); const b = e.currentTarget, c = $('#fbCount'), dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const go = { me: () => Profile.show(b), settings: () => openSettings(b), people: () => People.open(b), tutorial: () => Tutorial.open(b), feedback: () => Feedback.open(), theme: flipTheme, out: signOut };
    /* The order it has in the sister product too: Profile, People, Settings, Dark mode, Feedback, Sign out. The tutorial stands above Feedback:
       both are for when somebody needs help. The search has a button of its own beside this one, and the notifications are in Settings. Profile opens Settings on its page (js/profile.js). */
    openMenu(b, [
      ...(session ? [Profile.item()] : []), ...(People.can() ? [{ v: 'people', l: _t('People'), n: People.asks() }] : []), { v: 'settings', l: _t('Settings') }, { v: 'theme', l: _t('Dark mode'), hint: dark ? _t('On') : _t('Off') }, { v: 'tutorial', l: _t('Tutorial') }, { v: 'feedback', l: _t('Feedback'), hint: c.hidden || !c.textContent ? '' : _t`${c.textContent} new` },
      ...(session ? [{ v: 'out', l: _t('Sign out'), cls: 'sep out' }] : []),
    ].map(i => ({ ...i, ic: PIC[i.v] })), { pick: v => go[v]() });
  };
})();
