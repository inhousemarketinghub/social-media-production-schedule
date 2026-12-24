/* The Settings window: a short list, and one page behind each row. What is only yours works at once; what an admin changes for the whole team waits for Save.
   Everybody sees the rows they can use and no others; the database holds to the same (20261228_sm_settings_admin.sql).
   What is on the pages: look.js and buddy.js (My view), notion.js (the sync, the projects), app.js (the brands, planning). Loaded after notion.js. */
window.Settings = (function () {
  const PAGES = { buddy: ['Working Buddy', '#setMine'], cards: ['Cards', '#setMine'], bg: ['Background', '#setMine'], brands: ['Projects', '#setBrands'], plan: ['Planning', '#setPlan'], notion: ['Notion', '#setNotion'] }, may = p => p === 'brands' || p === 'plan' ? isAdmin : p !== 'notion' || canWrite;
  const BOXES = ['#setHome', '#setMine', '#setBrands', '#setPlan', '#setNotion'], CHEV = '<svg class="nc" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>', $box = () => $('#setBody');
  /* page: '' is the list. was: what the team shares as it stood when the window opened. top: how far the list was read. */
  let page = '', was = '', top = 0;

  /* ---------- the list ---------- */
  const tile = i => `<span class="nt">${Look.pic(i)}</span>`, words = (l, s) => `${l}<small>${s}</small>`;
  const row = (p, icon, sub, now = '', bad) => `<button type="button" class="gr nav" data-key="s:${p}" data-page="${p}">${tile(icon)}<span class="two">${words(PAGES[p][0], sub)}</span><span class="nv${bad ? ' late' : ''}">${now}</span>${CHEV}</button>`;
  function home() {
    const f = sFacts(), n = Notion.state(), w = Notion.where(), faces = window.Buddy && Buddy.glance ? Buddy.glance() : '';
    return `<h4 class="gh">Only for you</h4><div class="grp">${row('buddy', 'heart', 'Who keeps you company', faces)}${row('cards', 'layers', 'Colours and stage icons', Look.glance('cards'))}${row('bg', 'picture', 'Colours behind the schedule', Look.glance('bg'))}`
      + (w ? `<div class="gr nav" data-key="s:open">${tile('globe')}<label class="two" for="nOpen">${words('Open Notion pages in', 'Only on this computer')}</label><div class="gv"><select id="nOpen">${[['app', 'Desktop app'], ['web', 'Browser']].map(([v, l]) => `<option value="${v}"${v === w ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>` : '') + '</div>'
      + (may('notion') ? `<h4 class="gh">Sync</h4><div class="grp">${row('notion', 'note', 'How it is doing, and what was deleted', esc(n.text), n.bad)}</div>` : '')
      + (may('brands') ? `<h4 class="gh">Admin only</h4><div class="grp">${row('brands', 'star', 'Names, logos and their match in Notion', f.brands)}${row('plan', 'calendar', 'Specialist, work days, assets', esc(f.plan))}</div><p class="gf">Only admins see these two. What you change here changes for the whole team.</p>` : '');
  }
  const isOpen = () => $('#setOv').classList.contains('show');
  function draw() { if (isOpen() && !page) Motion.morph($('#setHome'), home()); foot(); }

  /* ---------- from page to page ---------- */
  function turn(p) {
    page = PAGES[p] && may(p) ? p : ''; const [title, box] = PAGES[page] || ['Settings', '#setHome']; Look.shut();
    BOXES.forEach(k => { $(k).hidden = k !== box; }); $('#setTitle').textContent = title; $('#setBack').hidden = !page;
    if (box === '#setMine') Look.panel(); else if (!page) Motion.morph($('#setHome'), home()); foot(); Motion.thumbs($('#setOv'));
  }
  function go(p) {
    const from = page; if (!from) top = $box().scrollTop; turn(p); $box().scrollTop = page ? 0 : top;
    if (!Motion.calm()) $box().animate([{ opacity: 0, translate: `${page ? 30 : -30}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1)' });
    const f = page ? $('#setBack') : $('#setHome').querySelector(`[data-page="${from}"]`); if (f) f.focus({ preventScroll: true });
  }
  /* Before the window opens. p: the page to open on, or nothing for the list. */
  function show(p) { was = plain(); top = 0; $box().scrollTop = 0; turn(p); $box().scrollTop = 0; }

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
