/* The Settings window: a short list in two groups, and one page behind each row.
   You: Profile, Appearance (Theme, Background and Cards as sections), Buddy, and where Notion pages open on this computer. All of it is only
   yours and works at once. Team: Projects, Planning, Notion. What an admin changes there for the whole team waits for Save.
   The names, the groups and their order are the ones of the sister product, Lead Gen OS; "Open Notion pages in" is only here.
   Everybody sees the rows they can use and no others; the database holds to the same (20261228_sm_settings_admin.sql).
   What is on the pages: profile.js, look.js and buddy.js (My view), notion.js (the sync, the projects), app.js (the brands, planning). Loaded after notion.js. */
window.Settings = (function () {
  /* Somebody who is not signed in has no profile. */
  const PAGES = { profile: ['Profile', '#proBody'], appearance: ['Appearance', '#setMine'], buddy: ['Buddy', '#setMine'], brands: ['Projects', '#setBrands'], plan: ['Planning', '#setPlan'], notion: ['Notion', '#setNotion'] }, may = p => p === 'profile' ? !!session : p === 'brands' || p === 'plan' ? isAdmin : p !== 'notion' || canWrite;
  /* Background and Cards were pages of their own and are sections of Appearance now. Whatever still asks for one by its old name gets that page, at that heading (data-sec in look.js). */
  const SECTION = { bg: 'appearance', cards: 'appearance' };
  const BOXES = ['#setHome', '#proBody', '#setMine', '#setBrands', '#setPlan', '#setNotion'], CHEV = '<svg class="nc" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>', $box = () => $('#setBody');
  /* page: '' is the list. was: what the team shares as it stood when the window opened. top: how far the list was read. */
  let page = '', was = '', top = 0;

  /* ---------- the list ---------- */
  /* The picture of a row: one of the icons of look.js, or drawn here. ME: a person, as on the round button at the top. */
  const ME = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="5.6" r="2.7"/><path d="M2.8 13.6c.9-2.6 2.9-3.8 5.2-3.8s4.3 1.2 5.2 3.8"/></svg>';
  const tile = i => `<span class="nt">${i[0] === '<' ? i : Look.pic(i)}</span>`, words = (l, s) => `${l}<small>${s}</small>`;
  const row = (p, icon, sub, now = '', bad) => `<button type="button" class="gr nav" data-key="s:${p}" data-page="${p}">${tile(icon)}<span class="two">${words(PAGES[p][0], sub)}</span><span class="nv${bad ? ' late' : ''}">${now}</span>${CHEV}</button>`;
  function home() {
    const f = sFacts(), n = Notion.state(), w = Notion.where(), faces = window.Buddy && Buddy.glance ? Buddy.glance() : '';
    const team = (may('brands') ? row('brands', 'star', 'Names, logos and their match in Notion', f.brands) : '') + (may('plan') ? row('plan', 'calendar', 'Specialist, work days, assets', esc(f.plan)) : '') + (may('notion') ? row('notion', 'note', 'How it is doing, and what was deleted', esc(n.text), n.bad) : '');
    return `<h4 class="gh">You</h4><div class="grp">${may('profile') ? row('profile', ME, 'Your name, picture and linked accounts', Profile.glance()) : ''}${row('appearance', 'brush', 'Theme, background and cards', Look.glance())}${row('buddy', 'heart', 'Who keeps you company', faces)}`
      + (w ? `<div class="gr nav" data-key="s:open">${tile('globe')}<label class="two" for="nOpen">${words('Open Notion pages in', 'Only on this computer')}</label><div class="gv"><select id="nOpen">${[['app', 'Desktop app'], ['web', 'Browser']].map(([v, l]) => `<option value="${v}"${v === w ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>` : '') + '</div>'
      + (team ? `<h4 class="gh">Team</h4><div class="grp">${team}</div>${may('brands') ? '<p class="gf">Only admins see Projects and Planning. What you change there changes for the whole team.</p>' : ''}` : '');
  }
  const isOpen = () => $('#setOv').classList.contains('show');
  function draw() { if (isOpen() && !page) Motion.morph($('#setHome'), home()); foot(); }

  /* ---------- from page to page ---------- */
  /* p: a page, or the old name of what is a section now. Says which section to stop at, '' for the top. */
  function turn(p) {
    const sec = SECTION[p] ? p : ''; if (sec) p = SECTION[p];
    page = PAGES[p] && may(p) ? p : ''; const [title, box] = PAGES[page] || ['Settings', '#setHome']; Look.shut();
    BOXES.forEach(k => { $(k).hidden = k !== box; }); $('#setTitle').textContent = title; $('#setBack').hidden = !page;
    if (box === '#setMine') Look.panel(); else if (box === '#proBody') Profile.page(); else if (!page) Motion.morph($('#setHome'), home()); foot(); Motion.thumbs($('#setOv'));
    return page ? sec : '';
  }
  /* How far down a heading stands in what scrolls, with a little air above it. Measured in the page itself, which no opening window moves. */
  const down = n => { const b = $box(); let y = 0; while (n && n !== b && n !== b.offsetParent) { y += n.offsetTop; n = n.offsetParent; } return n ? Math.max(0, (n === b ? y : y - b.offsetTop) - 8) : 0; };
  const place = sec => { const h = sec && $('#setMine').querySelector(`[data-sec="${sec}"]`); $box().scrollTop = h ? down(h) : 0; };
  function go(p) {
    const from = page; if (!from) top = $box().scrollTop; const sec = turn(p); if (page) place(sec); else $box().scrollTop = top;
    if (!Motion.calm()) $box().animate([{ opacity: 0, translate: `${page ? 30 : -30}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1)' });
    const f = page ? $('#setBack') : $('#setHome').querySelector(`[data-page="${from}"]`); if (f) f.focus({ preventScroll: true });
  }
  /* Before the window opens. p: the page to open on, or nothing for the list. */
  function show(p) { was = plain(); top = 0; $box().scrollTop = 0; place(turn(p)); }

  /* ---------- what waits for Save ----------
     A link to a Notion project is saved by its own tick, so it only waits while it is being typed. */
  const plain = () => { const f = sForm(); return JSON.stringify({ ...f, brands: f.brands.map(({ notion, ...b }) => b) }); }, changed = () => plain() !== was || Notion.typing();
  function foot() { if (!isOpen() && was === '') return; const c = changed(); $('#setFootMine').hidden = c; $('#setFootAll').hidden = !c; }
  async function close() {
    if (canWrite && changed() && await ask('Discard changes?', 'What you changed for the whole team is not saved yet.', [{ label: 'Keep editing', value: null, cls: 'ink' }, { label: 'Discard', value: 'go', cls: 'danger' }]) !== 'go') return;
    closeOv('#setOv');
  }

  $('#setHome').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b) go(b.dataset.page); });
  $('#setHome').addEventListener('change', e => { if (e.target.id === 'nOpen') Notion.openIn(e.target.value); });
  $('#setBack').addEventListener('click', () => go(''));
  $('#setDrop').addEventListener('click', () => closeOv('#setOv'));
  ['input', 'change', 'click'].forEach(t => $('#setOv').addEventListener(t, () => foot()));
  return { show, go, draw, foot, close, page: () => page };
})();
