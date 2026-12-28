/* The Settings window: a short list in two groups, and one page behind each row.
   You: Profile, Appearance (Theme, Background and Cards as sections), Buddy, and where Notion pages open on this computer. All of it is only
   yours and works at once. Team: Projects, Planning, Notion. What an admin changes there for the whole team waits for Save.
   The names, the groups and their order are the ones of the sister product, Lead Gen OS; "Open Notion pages in" is only here.
   Everybody sees the rows they can use and no others; the database holds to the same (20261228_sm_settings_admin.sql).
   What is on the pages: profile.js, look.js and buddy.js (My view), reminders.js (Notifications), notion.js (the sync, the projects), app.js (the brands, planning). Loaded after notion.js. */
window.Settings = (function () {
  /* Somebody who is not signed in has no profile. */
  const PAGES = { profile: [_t('Profile'), '#proBody'], appearance: [_t('Appearance'), '#setMine'], buddy: [_t('Buddy'), '#setMine'], notify: [_t('Notifications'), '#remBody'], phone: [_t('Add phone'), '#remBody'], brands: [_t('Projects'), '#setBrands'], plan: [_t('Planning'), '#setPlan'], notion: ['Notion', '#setNotion'] }, may = p => p === 'profile' || p === 'notify' || p === 'phone' ? !!session : p === 'brands' || p === 'plan' ? isAdmin : p !== 'notion' || canWrite;
  /* Background and Cards were pages of their own and are sections of Appearance now. Whatever still asks for one by its old name gets that page, at that heading (data-sec in look.js). */
  const SECTION = { bg: 'appearance', cards: 'appearance' };
  /* A page behind a page: Back leads there, not to the list. */
  const ABOVE = { phone: 'notify' };
  const BOXES = ['#setHome', '#proBody', '#setMine', '#remBody', '#setBrands', '#setPlan', '#setNotion'], CHEV = '<svg class="nc" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>', $box = () => $('#setBody');
  /* page: '' is the list. was: what the team shares as it stood when the window opened. top: how far the list was read. */
  let page = '', was = '', top = 0;

  /* ---------- the list ---------- */
  /* The picture of a row: one of the icons of look.js, or drawn here. ME: a person, as on the round button at the top. */
  const ME = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="5.6" r="2.7"/><path d="M2.8 13.6c.9-2.6 2.9-3.8 5.2-3.8s4.3 1.2 5.2 3.8"/></svg>';
  const BELL = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2a4 4 0 00-4 4c0 3.6-1.3 4.7-1.6 5.6h11.2C13.3 10.7 12 9.6 12 6a4 4 0 00-4-4zM6.6 13.7a1.6 1.6 0 002.8 0"/></svg>';
  const WORDS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.6 3.6h6.4M4.8 2v1.6M6.9 3.6c-.6 2.5-2.4 4.6-4.9 5.8M3 5.8c.9 1.6 2.2 2.7 3.8 3.4M8.2 14l3-7 3 7M9.2 11.8h4"/></svg>';
  const tile = i => `<span class="nt">${i[0] === '<' ? i : Look.pic(i)}</span>`, words = (l, s) => `${l}<small>${s}</small>`;
  const row = (p, icon, sub, now = '', bad) => `<button type="button" class="gr nav" data-key="s:${p}" data-page="${p}">${tile(icon)}<span class="two">${words(PAGES[p][0], sub)}</span><span class="nv${bad ? ' late' : ''}">${now}</span>${CHEV}</button>`;
  function home() {
    const f = sFacts(), n = Notion.state(), w = Notion.where(), faces = window.Buddy && Buddy.glance ? Buddy.glance() : '';
    const team = (may('brands') ? row('brands', 'star', _t('Names, logos and their match in Notion'), f.brands) : '') + (may('plan') ? row('plan', 'calendar', _t('Specialist, work days, assets'), esc(f.plan)) : '') + (may('notion') ? row('notion', 'note', _t('How it is doing, and what was deleted'), esc(n.text), n.bad) : '') + (window.Insights ? Insights.row() : '');
    return `<h4 class="gh">${_t('You')}</h4><div class="grp">${may('profile') ? row('profile', ME, _t('Your name, picture and linked accounts'), Profile.glance()) : ''}${row('appearance', 'brush', _t('Theme, background and cards'), Look.glance())}${row('buddy', 'heart', _t('Who keeps you company'), faces)}${speech()}${may('notify') ? row('notify', BELL, _t('What your phone tells you, and when')) : ''}`
      + (w ? `<div class="gr nav" data-key="s:open">${tile('globe')}<label class="two" for="nOpen">${words(_t('Open Notion pages in'), _t('Only on this computer'))}</label><div class="gv"><select id="nOpen">${[['app', _t('Desktop app')], ['web', _t('Browser')]].map(([v, l]) => `<option value="${v}"${v === w ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>` : '') + '</div>'
      + (team ? `<h4 class="gh">${_t('Team')}</h4><div class="grp">${team}</div>${may('brands') ? `<p class="gf">${_t('Only admins see Projects and Planning. What you change there changes for the whole team.')}</p>` : ''}` : '');
  }
  /* The language of the page (js/lang.js). The buddies choose theirs on their own page. Each language is called by its own name, so it is found again from the other one. */
  const speech = () => `<div class="gr nav" data-key="s:lang">${tile(WORDS)}<label class="two" for="sLang">${words(_t('Language'), _t('For everything but the buddies'))}</label><div class="gv"><select id="sLang">${[['en', 'English'], ['zh', '中文']].map(([v, l]) => `<option value="${v}"${v === Lang.now ? ' selected' : ''} lang="${v}">${l}</option>`).join('')}</select></div></div>`;
  /* A page has one language from the start, so it is loaded again, and Settings opens where it was. What waits for Save is asked about first, what is being saved is finished. */
  const RETURN = 'sm-back-to-settings';
  async function speak(v) {
    if (v === Lang.now) return; if (canWrite && changed() && !await dropped()) { $('#setHome').innerHTML = ''; draw(); return; }
    Look.set({ lang: v }); try { sessionStorage.setItem(RETURN, '1'); } catch (e) { /* private mode: the list is simply not opened again */ } if (Lang.kept() !== v) { toast(_t('This browser could not keep the change.')); return; }
    await saveQueue; if (!Motion.calm()) await document.body.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished; location.reload();
  }
  function back() { let was = ''; try { was = sessionStorage.getItem(RETURN); sessionStorage.removeItem(RETURN); } catch (e) { /* private mode */ } if (was) openSettings($('#meBtn')); }
  const isOpen = () => $('#setOv').classList.contains('show');
  function draw() { if (isOpen() && !page) Motion.morph($('#setHome'), home()); foot(); }

  /* ---------- from page to page ---------- */
  /* p: a page, or the old name of what is a section now. Says which section to stop at, '' for the top. */
  function turn(p) {
    const sec = SECTION[p] ? p : ''; if (sec) p = SECTION[p];
    page = PAGES[p] && may(p) ? p : ''; const [title, box] = PAGES[page] || [_t('Settings'), '#setHome']; Look.shut();
    BOXES.forEach(k => { $(k).hidden = k !== box; }); $('#setTitle').textContent = title; $('#setBack').hidden = !page; $('#setBack').setAttribute('aria-label', ABOVE[page] ? _t('Back to Notifications') : _t('Back to all settings'));
    if (box === '#setMine') Look.panel(); else if (box === '#proBody') Profile.page(); else if (box === '#remBody') Reminders.page(page === 'phone'); else if (!page) Motion.morph($('#setHome'), home()); foot(); Motion.thumbs($('#setOv'));
    return page ? sec : '';
  }
  /* How far down a heading stands in what scrolls, with a little air above it. Measured in the page itself, which no opening window moves. */
  const down = n => { const b = $box(); let y = 0; while (n && n !== b && n !== b.offsetParent) { y += n.offsetTop; n = n.offsetParent; } return n ? Math.max(0, (n === b ? y : y - b.offsetTop) - 8) : 0; };
  const place = sec => { const h = sec && $('#setMine').querySelector(`[data-sec="${sec}"]`); $box().scrollTop = h ? down(h) : 0; };
  function go(p) {
    const from = page, back = !p || ABOVE[from] === p; if (!from) top = $box().scrollTop; const sec = turn(p); if (page) place(sec); else $box().scrollTop = top;
    if (!Motion.calm()) $box().animate([{ opacity: 0, translate: `${back ? -30 : 30}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1)' });
    const f = back && page ? $('#remBody').querySelector('[data-r="add"]') : page ? $('#setBack') : $('#setHome').querySelector(`[data-page="${from}"]`); if (f) f.focus({ preventScroll: true });
  }
  /* Before the window opens. p: the page to open on, or nothing for the list. */
  function show(p) { was = plain(); top = 0; $box().scrollTop = 0; place(turn(p)); }

  /* ---------- what waits for Save ----------
     A link to a Notion project is saved by its own tick, so it only waits while it is being typed. */
  const plain = () => { const f = sForm(); return JSON.stringify({ ...f, brands: f.brands.map(({ notion, ...b }) => b) }); }, changed = () => plain() !== was || Notion.typing();
  function foot() { if (!isOpen() && was === '') return; const c = changed(); $('#setFootMine').hidden = c; $('#setFootAll').hidden = !c; }
  const dropped = async () => await ask(_t('Discard changes?'), _t('What you changed for the whole team is not saved yet.'), [{ label: _t('Keep editing'), value: null, cls: 'ink' }, { label: _t('Discard'), value: 'go', cls: 'danger' }]) === 'go';
  async function close() {
    if (canWrite && changed() && !await dropped()) return;
    closeOv('#setOv');
  }

  $('#setHome').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b) go(b.dataset.page); });
  $('#setHome').addEventListener('change', e => { if (e.target.id === 'sLang') speak(e.target.value); if (e.target.id === 'nOpen') Notion.openIn(e.target.value); });
  $('#setBack').addEventListener('click', () => go(ABOVE[page] || ''));
  $('#setDrop').addEventListener('click', () => closeOv('#setOv'));
  ['input', 'change', 'click'].forEach(t => $('#setOv').addEventListener(t, () => foot()));
  return { show, go, back, draw, foot, close, page: () => page };
})();
