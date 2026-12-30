/* My view: what belongs to one person. Colours, stage icons and the background are chosen in Settings on the Appearance page (settings.js shows it),
   under the theme, which is the Dark mode of the account menu and stays on the device (app.js). The buddies have their page there too,
   the calendar is in its View menu, the time of the reminder with the reminders. All of it works as soon as it is changed.
   Rules: js/look-rules.js. Loaded before app.js, which asks it for a card's class and a stage's icon. */
window.Look = (function () {
  const LR = window.LookRules, KEY = 'sm-look', line = d => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  /* name: [what it is called, how it is drawn] */
  const ICONS = {
    list: [_t('List'), '<path d="M3 4h10M3 8h10M3 12h6"/>'], bulb: [_t('Idea'), '<path d="M5.6 10.2a4.2 4.2 0 114.8 0c-.5.4-.7.8-.7 1.5H6.3c0-.7-.2-1.1-.7-1.5zM6.6 14h2.8"/>'],
    pencil: [_t('Pencil'), '<path d="M10.8 2.9l2.3 2.3-7.6 7.6-3 .7.7-3zM9.2 4.5l2.3 2.3"/>'], note: [_t('Script'), '<path d="M4 2.2h5.4L12.5 5v8.8H4zM9.2 2.4V5.2h3M6.2 8.2h4M6.2 10.8h4"/>'],
    chat: [_t('Talk'), '<path d="M2.5 3.5h11v7.2H7.4L4.6 13v-2.3H2.5z"/>'], camera: [_t('Camera'), '<path d="M2.5 5.5h2l1-2h5l1 2h2v7h-11z"/><circle cx="8" cy="9" r="2.2"/>'],
    video: [_t('Video'), '<rect x="1.8" y="4.2" width="8.6" height="7.6" rx="1.8"/><path d="M10.4 7.2l3.8-2v5.6l-3.8-2"/>'], clapper: [_t('Clapper'), '<path d="M2.5 6.6h11v6.6h-11zM2.5 6.6l-.4-2.2 10.7-2 .4 2.2zM5.4 3.8l1.4 2M8.7 3.2l1.4 2"/>'],
    mic: [_t('Voice'), '<rect x="6" y="1.8" width="4" height="7.4" rx="2"/><path d="M3.6 7.8a4.4 4.4 0 008.8 0M8 12.2v2"/>'], scissors: [_t('Scissors'), '<circle cx="5" cy="4.5" r="2"/><circle cx="5" cy="11.5" r="2"/><path d="M6.5 6l7 5M6.5 10l7-5"/>'],
    play: [_t('Play'), '<circle cx="8" cy="8" r="5.9"/><path d="M6.7 5.7l3.7 2.3-3.7 2.3z"/>'], sliders: [_t('Adjust'), '<path d="M2.5 5h5M11.5 5h2M2.5 11h2M8.5 11h5"/><circle cx="9.5" cy="5" r="1.8"/><circle cx="6.5" cy="11" r="1.8"/>'],
    wand: [_t('Magic'), '<path d="M2.8 13.2l6.6-6.6M11.4 2.2l.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6zM5 2.8l.4 1.1 1.1.4-1.1.4L5 5.8l-.4-1.1-1.1-.4 1.1-.4z"/>'], picture: [_t('Picture'), '<rect x="2.5" y="2.5" width="11" height="11" rx="2"/><path d="M3 12l3.5-3.5 2.5 2.5 2-2L13 12"/>'],
    brush: [_t('Brush'), '<path d="M13.4 2.6L7.6 8.9M5.2 9.3c1.5-.6 3.1.8 2.6 2.4-.5 1.7-3 2.2-5.2 1.4 1.4-.4 1.1-2.9 2.6-3.8z"/>'], layers: [_t('Layers'), '<path d="M8 2.4l5.8 3L8 8.4l-5.8-3zM2.4 8.3L8 11.2l5.6-2.9M2.4 11L8 13.9l5.6-2.9"/>'],
    crop: [_t('Crop'), '<path d="M4.6 1.8v9.6h9.6M1.8 4.6h9.6v9.6"/>'], upload: [_t('Upload'), '<path d="M8 13V4M4 8l4-4 4 4M3 13h10"/>'],
    plane: [_t('Send'), '<path d="M14 2L6.8 9.2M14 2L9.6 14 6.8 9.2 2 6.4z"/>'], horn: [_t('Announce'), '<path d="M2.4 6.4v3.2h2.4l6.4 3V3.4l-6.4 3zM5.2 9.8l.8 3.6h1.6l-.6-2.8M13.4 6.6v2.8"/>'],
    globe: [_t('Online'), '<circle cx="8" cy="8" r="5.9"/><path d="M2.2 8h11.6M8 2.1c3.2 3.4 3.2 8.4 0 11.8M8 2.1c-3.2 3.4-3.2 8.4 0 11.8"/>'], heart: [_t('Heart'), '<path d="M8 13.2S2.3 9.9 2.3 6.1c0-3.3 4.2-4 5.7-1.2 1.5-2.8 5.7-2.1 5.7 1.2 0 3.8-5.7 7.1-5.7 7.1z"/>'],
    star: [_t('Star'), '<path d="M8 2.1l1.8 3.7 4.1.6-3 2.9.7 4L8 11.4l-3.6 1.9.7-4-3-2.9 4.1-.6z"/>'], flag: [_t('Flag'), '<path d="M4 14V2.6M4 3.2c3-1.6 5 1.6 8.4 0v6c-3.4 1.6-5.4-1.6-8.4 0"/>'],
    folder: [_t('Folder'), '<path d="M2.5 4.5h4l1.5 2h5.5v6h-11z"/>'], box: [_t('Box'), '<path d="M8 2.2l5.4 2.9v5.8L8 13.8l-5.4-2.9V5.1zM2.8 5.2L8 8l5.2-2.8M8 8v5.6"/>'],
    clip: [_t('Paper clip'), '<path d="M12.8 7.4l-5 5a2.9 2.9 0 01-4.1-4.1l5.3-5.3a1.9 1.9 0 012.7 2.7L6.5 11a.9.9 0 01-1.3-1.3l4.7-4.7"/>'], calendar: [_t('Calendar'), '<rect x="2.4" y="3.4" width="11.2" height="10" rx="2"/><path d="M2.6 6.8h10.8M5.4 1.9v2.6M10.6 1.9v2.6"/>'],
  };
  const NAMES = { reels: 'Reels', post: 'Post', general: _t('General') }, STAGE = { pre: _t('Pre-production'), shoot: _t('Shooting'), edit: _t('Editing'), design: _t('Designing'), post: _t('Posting'), asset: _t('Assets') }, SHORT = { ...STAGE, pre: _t('Pre-prod'), shoot: _t('Shoot'), edit: _t('Edit¦stage'), design: _t('Design'), post: _t('Post¦stage') };
  let look = LR.withDefaults(null, ICONS), open = '', timer = 0; const css = document.head.appendChild(document.createElement('style')), $ = s => document.querySelector(s);

  /* ---------- kept with the account ----------
     The row in the database is the real one. This device keeps a copy, whose it is, whether it was saved and when it was chosen: the page
     has its colours before the database answers, and a change made without a connection is saved the next time.
     base: what the view was before the changes that are not saved yet. Only what was changed here goes on top of what the account has by
     then. When both changed the same thing, the later choice stays. */
  let cloud = null, who = '', chosen = '', saved = true, base, busy = false, told = false;
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; who = c.who || ''; chosen = c.at || ''; saved = c.saved !== false; look = LR.withDefaults(c.look, ICONS); if (!saved && c.base) base = LR.withDefaults(c.base, ICONS); } catch (e) { /* a broken copy falls back to the defaults */ }
  const note = () => { try { localStorage.setItem(KEY, JSON.stringify({ who, saved, at: chosen, look, base: saved ? undefined : base })); } catch (e) { /* private mode */ } };
  const cloudOf = (sb, mail) => { const email = mail.toLowerCase(), row = () => sb.from('sm_user_settings'); return {
    load: async () => { const { data, error } = await row().select('value,updated_at').eq('email', email).maybeSingle(); if (error) throw error; return data && { value: data.value, at: data.updated_at }; },
    save: async (value, when) => { const { error } = await row().upsert({ email, value, updated_at: when }); if (error) throw error; } }; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /* A page from before a part of the view existed saves the view without that part, and a device that signs in after that finds
     nothing and saves the part as nobody ever touched it. Neither means it was emptied: what was set by hand carries the time of
     that (IR.touch). So a copy that lacks the part, or has it untouched, leaves it as it is here, and it goes back to the account.
     LATER: the parts that came after the first release. Nothing set here, nothing to keep. */
  const LATER = ['cal', 'tour', 'notify', 'lang', 'bell', 'pic', 'festbg'], untouched = (v, k) => !(k in v) || same(LR.withDefaults({ [k]: v[k] }, ICONS)[k], LR.DEFAULT[k]);
  /* The same for one choice inside a part that was always there: the language of the buddies, and whether they lend a hand (and, in the background, how opaque the panels are). A page from before it saves them without
     it; a page that knows it always writes it, also when it was set back. So only a copy without it leaves the choice as it is here. */
  const NEW = ['speak', 'help'], news = v => NEW.filter(k => look.buddy[k] !== LR.DEFAULT.buddy[k] && !Object.hasOwn(Object(v.buddy), k));
  const lacks = v => v && typeof v === 'object' ? [...LATER.filter(k => !same(look[k], LR.DEFAULT[k]) && untouched(v, k)), ...(news(v).length ? ['buddy'] : []), ...(look.bg.opacity !== LR.DEFAULT.bg.opacity && !Object.hasOwn(Object(v.bg), 'opacity') ? ['bg'] : [])] : [], whole = v => { const l = lacks(v); return l.length ? { ...v, ...Object.fromEntries(l.map(k => [k, k === 'buddy' ? { ...v.buddy, ...Object.fromEntries(news(v).map(n => [n, look.buddy[n]])) } : k === 'bg' ? { ...v.bg, opacity: look.bg.opacity } : look[k]])) } : v; };
  /* One after the other, so an older choice never arrives last. got: what the account has, when that was just read. */
  async function push(got) {
    if (busy || !cloud) return; busy = true;
    try {
      while (!saved) {
        const c = cloud, v = got || await c.load(), short = !!v && lacks(v.value).length > 0; let theirs = v && LR.withDefaults(whole(v.value), ICONS); got = null;
        /* The guests began a second time on a device that could not see them: joined, and written back as one list. */
        const split = !!theirs && LR.apart(look, theirs); if (split) theirs = LR.rejoin(look, theirs); if (c !== cloud) continue; if (theirs) fresh(ScheduleRules.merge(base, look, theirs, !!chosen && Date.parse(v.at) > Date.parse(chosen)));
        const was = look; if (!theirs || short || split || !same(was, theirs)) await c.save(was, chosen || new Date().toISOString()); if (c !== cloud) continue; told = false; base = was; if (was === look) { saved = true; note(); }
      }
    } catch (e) { if (!told) toast(_t('Your view is on this device only for now. It is saved to your account as soon as that works.'), 5000); told = true; }
    busy = false;
  }
  function fresh(v) { const next = LR.withDefaults(v, ICONS); if (same(next, look)) return; look = next; draw(); if ($('#setOv.show')) panel(); render(); }
  /* What the account has now. A change that is not saved yet goes on top of it. False: no answer. */
  async function pull() { if (!cloud) return false; let v; try { v = await cloud.load(); } catch (e) { return false; } if (!saved) { await push(v); return true; }
    /* What the account has cannot simply be taken when it lacks a part that is kept here, or holds a list of guests that began apart. */
    const t = v && LR.withDefaults(v.value, ICONS), split = !!t && LR.apart(look, t);
    if (v && (split || lacks(v.value).length)) { fresh(split ? LR.rejoin(look, t) : whole(v.value)); base = look; saved = false; chosen = new Date().toISOString(); note(); await push(); } else { fresh(v && v.value); note(); }
    return true;
  }
  /* After signing in. id: whose view it is. What someone else left on this computer is not theirs. */
  function use(c, id) { cloud = c; if (who !== id) { who = id; saved = true; chosen = ''; fresh(null); note(); } return pull(); }

  /* ---------- what the rest of the page asks for ---------- */
  const three = c => c.join(' '), group = () => look[look.by];
  /* The festival that is on, or null: none today. The buddies keep it; behind the page it moves only for somebody who wants that (look.festbg). On this computer's own preview (localhost) any of them can be looked at:
     ?fest=cny (or ?fest=cny-tiger: as in a year of the tiger), kept until the tab is closed; ?fest= ends it. */
  const TRY = 'sm-fest', tried = () => { if (!['localhost', '127.0.0.1'].includes(location.hostname)) return null; try { const q = new URLSearchParams(location.search).get('fest'); if (q !== null) sessionStorage.setItem(TRY, q); return Festival.tryOut(sessionStorage.getItem(TRY), new Date()); } catch (e) { return null; } };
  const fest = () => tried() || Festival.festivalOn(new Date());
  /* Midnight passes while the page is open. */
  let shown = ''; const nameOf = f => f ? [f.id, f.hello, f.animal, f.year, f.eve].join() : '', midnight = () => { if (nameOf(fest()) !== shown) { draw(); Sea.wake(); } };
  /* The background: the water in the chosen colours, the same at rest below it, and the glow behind the title. */
  function ground() {
    const p = look.pic, own = !!window.Backdrop && Backdrop.active(p), f = look.festbg ? fest() : null, w = LR.water(look.bg), mode = w ? look.bg.mode : 'clean', at = ':is(.mx-box,.cal,.agl,.wk,.lk-bg,.lk-mini)', k = mode === 'still' ? 1 : 0, sheer = own ? p.panel : look.bg.opacity, o = LR.sheer(sheer), root = document.documentElement.dataset;
    Sea.use(w, mode === 'waves', LR.tempo(look.bg.speed), f ? f.id : '', mode !== 'still', f); root.bg = mode; root.panels = sheer === 100 ? 'solid' : 'sheer'; root.fest = f ? f.id : ''; root.pic = own ? 'on' : ''; shown = nameOf(fest());
    /* Gold on a light panel fades sooner than on a dark one: at New Year more of it comes through there. At the ends of the slider nothing changes. */
    const by = f && f.id === 'newyear' ? `:root:not([data-theme=dark]){--fest:${+(o.fest ** .6).toFixed(3)}}` : '';
    /* The colours are for the calendar and the other panels only. The page around them stays as it is; Clean takes its two soft lights away too. */
    /* Over a picture of one's own lies as much paper as reading needs, in each theme. */
    const paper = t => `--pv:rgb(${window.BackdropRules.PAPER[t].join(' ')}/${window.BackdropRules.veil(p, t)});--pt:${p.tint || 'transparent'}`, over = own ? `:root{${paper('light')}}:root[data-theme=dark]{${paper('dark')}}` : '';
    return over + (own || mode === 'clean' ? ':root .scene{background:none}' : '') + `:root{--sea:${o.sea};--fest:${o.fest}}${by}:root ${at}{--scene:${LR.rest(w, 'light', LR.CALM.light[k] * o.pools, o.paper)}}:root[data-theme=dark] ${at}{--scene:${LR.rest(w, 'dark', LR.CALM.dark[k] * o.pools, o.paper)}}`;
  }
  /* The buddies are company: a mistake of theirs changes nothing here. */
  const buddy = f => { try { return (window.Buddy && Buddy[f]()) || ''; } catch (e) { return ''; } };
  /* The profile is part of the view: the picture at the top, the name and whose work is shown. */
  const profile = () => { try { if (window.Profile) Profile.look(); } catch (e) { /* the page goes on without it */ } };
  /* So are the guests of a shoot: the small window follows when they change on another device. */
  const invite = () => { try { if (window.Invite) Invite.look(); } catch (e) { /* the page goes on without it */ } };
  const hang = () => { try { if (window.Backdrop) Backdrop.look(); } catch (e) { /* the colours stay */ } };
  function draw() { profile(); invite(); buddy('look'); hang(); css.textContent = ground() + ['type', 'stage'].flatMap(g => Object.entries(look[g]).map(([k, v]) => { const p = LR.paint(v); return `.c-${g}-${k}{--c:${three(p.c)};--cd:${three(p.cd)}}`; })).join('\n'); }
  /* A card's colour, as classes. */
  const cls = (g, k) => { const p = LR.paint(look[g][k]); return `c-${g}-${k}${p.glass ? ' glass' : ''}${p.deep ? ' deep' : ''}`; };
  const of = (type, stage) => look.by === 'stage' ? cls('stage', stage) : cls('type', type);
  const draws = v => ICONS[v] ? line(ICONS[v][1]) : `<img class="ic" src="${v}" alt="">`, icon = id => draws(look.icon[id]);
  /* Colours people chose for the stages show in Workload too; its own darker set stays until then. */
  const stageColor = (id, own) => look.stage[id] === LR.DEFAULT.stage[id] || look.stage[id] === LR.GLASS ? own : look.stage[id];
  const legend = () => Object.keys(group()).map(k => ({ cls: cls(look.by, k), name: (look.by === 'stage' ? STAGE : NAMES)[k] }));

  function set(next, still) {
    if (saved) base = look; look = LR.withDefaults(next, ICONS); saved = false; chosen = new Date().toISOString(); draw(); note(); clearTimeout(timer); timer = setTimeout(push, 600); if (!still) panel(); render(); Sea.wake();
  }
  const put = (g, k, v, still) => set({ ...look, [g]: { ...look[g], [k]: v } }, still);

  /* ---------- the panel ---------- */
  const row = (label, body, id) => `<div class="gr">${id ? `<label for="${id}">${label}</label>` : `<span class="gl">${label}</span>`}<div class="gv">${body}</div></div>`;
  const dot = v => v === LR.GLASS ? '<i class="swd gl0"></i>' : `<i class="swd" style="background:${v}"></i>`;
  function sample() {
    const card = (c, ic, name) => `<div class="tk ${c}"><div class="tk-top"><span class="ct">${icon(ic)}</span><span class="tk-name">${name}</span></div></div>`;
    return `<div class="lk-now" data-key="now" aria-hidden="true">${look.by === 'stage' ? LR.STAGES.map(s => card(cls('stage', s), s, SHORT[s])).join('') : card(cls('type', 'reels'), 'shoot', 'Reels') + card(cls('type', 'post'), 'design', 'Post') + card(cls('type', 'general'), 'pre', _t('General'))}</div>`;
  }
  function picker(g, k) {
    const v = look[g][k], c = v === LR.GLASS ? '#FFFFFF' : v, h = LR.toHsl(c);
    return `<div class="lk-pick" data-key="p:${g}.${k}" data-leave><div class="sws" role="group" aria-label="${_t('Colours')}">${LR.SWATCHES.map(s => `<button type="button" class="sw1${s === v ? ' on' : ''}" data-sw="${s}" aria-label="${s === LR.GLASS ? _t('Clear glass') : s}" title="${s === LR.GLASS ? _t('Clear glass') : s}">${dot(s)}</button>`).join('')}</div>`
      + `<div class="pad" data-pad tabindex="0" role="slider" aria-label="${_t('Any colour')}" aria-valuetext="${c}"><i style="left:${h.h / 3.6}%;top:${(1 - h.l) * 100}%;background:${c}"></i></div>`
      + `<div class="lk-code"><label for="lkHex">${_t('Colour code')}</label><input class="field" id="lkHex" data-hex value="${v === LR.GLASS ? '' : v}" placeholder="#70D4E5" maxlength="7" spellcheck="false" autocomplete="off">${window.EyeDropper ? `<button type="button" class="btn sm" data-drop>${_t('Pick from screen')}</button>` : ''}${v === LR.DEFAULT[g][k] ? '' : `<button type="button" class="link" data-back>${_t('Reset')}</button>`}</div></div>`;
  }
  /* Two backgrounds, one inside the other, each with a section and a name of its own: the page's (behind everything: the colours of the app, or a picture of one's own) and the calendar's (the mixed
     colours in the calendar, the board, the to-do and the workload). They were one section for a day, and choosing a picture took the colours away. Neither changes the other.
     pick: Picture was pressed and there is none yet. Nothing changes behind the page before there is one. */
  let pick = false, sending = false;
  const picking = () => look.pic.on || pick, MODE = { waves: _t('Waves'), still: _t('Still'), clean: _t('Clean') }, SPOT = { c1: _t('Primary colour'), c2: _t('Secondary colour'), c3: _t('Tertiary colour') };
  const choice = (key, label, l) => `<div class="seg" role="group" aria-label="${label}"><i class="thumb" data-live></i>${l.map(([v, text, on]) => `<button type="button" ${key}="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}">${text}</button>`).join('')}</div>`;
  const slider = (id, v, low = 0) => `<span class="sld"><input type="range" id="${id}" min="${low}" max="100" step="1" value="${v}" aria-valuetext="${v}%" style="--v:${(v - low) / (100 - low)}"><small class="pct">${v}%</small></span>`;
  /* How opaque the calendar is: over a picture that is a choice of its own. */
  const solid = () => look.pic.on ? look.pic.panel : look.bg.opacity;
  function pageBack() {
    const p = look.pic; return `<div class="lk-page" data-key="pgv" aria-hidden="true">${Sea.sample('page')}<b>${_t('Page')}</b><span class="lk-mini">${Sea.sample('mini')}${_t('Calendar¦panel')}</span></div>
      <div class="grp" data-key="pgg">${row(_t('Style'), choice('data-bgp', _t('Page background'), [['', _t('Default'), !picking()], ['1', _t('Picture¦background'), picking()]]))}`
      + (picking() ? `<div class="gr" data-key="pcr"><span class="gl">${_t('Picture¦background')}</span><span class="gv">${sending ? `<small role="status">${_t('Saving…')}</small>` : `<button type="button" class="btn sm" data-pch>${p.on ? _t('Replace') : _t('Choose a picture')}</button>${p.on ? `<button type="button" class="link" data-pcx>${_t('Remove')}</button>` : ''}`}</span></div>` : '')
      + (p.on ? row(_t('Picture opacity'), slider('lkShow', p.show, 10), 'lkShow') : '')
      + row(_t('Festival theme'), `<span class="sw"><input type="checkbox" id="lkFest"${look.festbg ? ' checked' : ''}><i></i></span>`, 'lkFest')
      + `</div><p class="gf" data-key="pgf">${_t('Behind the whole app, around the calendar. A picture is softened just enough to keep text readable, and only you see it. On festivals the festival theme adds moving details on top and never replaces your background. Your buddies dress up either way.')}</p>`;
  }
  function calBack() {
    const b = look.bg, on = s => ['c1', 'c2', 'c3'].every((k, i) => s[i + 1] === b[k]), card = (g, k, n) => `<div class="tk ${cls(g, k)}"><div class="tk-top"><span class="tk-name">${n}</span></div></div>`, chip = s => LR.water({ mode: 'still', c1: s[1], c2: s[2], c3: s[3] });
    return `<div class="lk-bg" data-key="bgv" aria-hidden="true">${Sea.html(40, 20, 'bg')}<b>W3<small>${_t('21 to 27 Dec')}</small></b>${look.by === 'stage' ? card('stage', 'shoot', _t('Shoot')) + card('stage', 'design', _t('Design')) : card('type', 'reels', 'Reels') + card('type', 'post', 'Post')}</div>
      <div class="grp" data-key="bgg">${row(_t('Style'), choice('data-bgm', _t('Calendar background'), LR.BG_MODES.map(m => [m, MODE[m], b.mode === m])))}${b.mode === 'waves' ? row(_t('Speed'), `<span class="sld"><small>${_t('Slow')}</small><input type="range" id="lkSpeed" min="0" max="${LR.FASTEST}" step="1" value="${b.speed}" style="--v:${b.speed / LR.FASTEST}"><small>${_t('Fast')}</small></span>`, 'lkSpeed') : ''}`
      + row(_t('Calendar opacity'), slider('lkOpacity', solid()), 'lkOpacity')
      + (b.mode === 'clean' ? '' : `<div class="bgs" role="group" aria-label="${_t('Ready-made colours')}">${LR.SETS.map((s, i) => `<button type="button" data-bgs="${i}" class="${on(s) ? 'on' : ''}" aria-pressed="${on(s)}"><i style="background:${LR.rest(chip(s), document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', 1.5)}"></i><small>${_t(s[0])}</small></button>`).join('')}</div>`
      + Object.keys(SPOT).map(k => { const id = 'bg.' + k, v = b[k]; return `<button type="button" class="gr act lk-c" data-key="r:${id}" data-row="${id}" aria-expanded="${open === id}"><span class="gl">${SPOT[k]}</span><span class="gv"><small>${v === LR.GLASS ? _t('None') : v}</small>${dot(v)}</span></button>` + (open === id ? picker('bg', k).replaceAll(_t('Clear glass'), _t('None')) : ''); }).join(''))
      + `</div><p class="gf" data-key="bgf">${_t('Only inside the calendar, board, to-do and workload. Colours are adjusted automatically to keep text readable. A lower opacity lets more of the page background show through.')}</p>`;
  }
  const icons = k => `<div class="lk-pick" data-key="i:${k}" data-leave><div class="ics" role="group" aria-label="${_t`Icon of ${STAGE[k]}`}">${Object.entries(ICONS).map(([n, [l]]) => `<button type="button" class="ic1${look.icon[k] === n ? ' on' : ''}" data-ic="${n}" aria-label="${l}" title="${l}">${draws(n)}</button>`).join('')}</div><div class="lk-code">${LR.isPicture(look.icon[k]) ? `<span class="ic1 on">${draws(look.icon[k])}</span>` : ''}<button type="button" class="btn sm" data-up>${_t('Upload a picture')}</button><span class="hint">${_t('Square works best')}</span>${look.icon[k] === LR.DEFAULT.icon[k] ? '' : `<button type="button" class="link" data-iback>${_t('Reset')}</button>`}</div></div>`;
  const WEEKS = [[0, _t('Whole month')], ...Array.from({ length: LR.MAX_WEEKS }, (_, i) => [i + 1, i ? i + 1 + ` ${_t('weeks')}` : _t('1 week')])], weeksText = () => WEEKS.find(w => w[0] === look.weeks)[1];
  function cards() {
    const g = look.by, seg = `<div class="seg" role="group" aria-label="${_t('Colour by')}"><i class="thumb" data-live></i>${[['type', _t('Type')], ['stage', _t('Stage')]].map(([v, l]) => `<button type="button" data-by="${v}" class="${g === v ? 'on' : ''}" aria-pressed="${g === v}">${l}</button>`).join('')}</div>`;
    const colours = Object.keys(look[g]).map(k => { const id = g + '.' + k, v = look[g][k]; return `<button type="button" class="gr act lk-c" data-key="r:${id}" data-row="${id}" aria-expanded="${open === id}"><span class="gl">${(g === 'stage' ? STAGE : NAMES)[k]}</span><span class="gv"><small>${v === LR.GLASS ? _t('Clear glass') : v}</small>${dot(v)}</span></button>` + (open === id ? picker(g, k) : ''); }).join('');
    return `${sample()}<div class="grp" data-key="cg">${row(_t('Colour by'), seg)}${colours}</div>
      <div class="grp" data-key="ig">${row(_t('Stage icons'), '')}<div class="ict" role="group" aria-label="${_t('Stages')}">${LR.ICONS_FOR.map(k => `<button type="button" data-key="t:${k}" data-irow="${k}" class="${open === 'icon.' + k ? 'on' : ''}" aria-expanded="${open === 'icon.' + k}"><span>${icon(k)}</span><small>${SHORT[k]}</small></button>`).join('')}</div>${open.startsWith('icon.') ? icons(open.slice(5)) : ''}</div>`;
  }
  /* Appearance: one page of three sections, each under a heading. Theme is the same setting as Dark mode in the account menu: Light or Dark.
     Background and Cards were pages of their own; data-sec is where their old names still lead (settings.js). */
  const dark = () => document.documentElement.dataset.theme === 'dark', head = (k, t, sec) => `<h4 class="gh" data-key="${k}"${sec ? ` data-sec="${sec}"` : ''}>${t}</h4>`;
  const theme = () => `${head('th', _t('Theme'))}<div class="grp" data-key="tg">${row(_t('Theme'), `<div class="seg" role="group" aria-label="${_t('Theme')}"><i class="thumb" data-live></i>${[['light', _t('Light')], ['dark', _t('Dark')]].map(([v, l]) => { const on = dark() === (v === 'dark'); return `<button type="button" data-thm="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}">${l}</button>`; }).join('')}</div>`)}</div><p class="gf" data-key="tf">${_t('Kept on this device. The rest of this page goes with your account.')}</p>`;
  const appearance = () => theme() + head('ph', _t('Page background'), 'bg') + pageBack() + head('bh', _t('Calendar background')) + calBack() + head('ch', _t('Cards'), 'cards') + cards();
  /* The page of Settings that is open, when it is one of these. The list there shows a little of it. */
  const bell = () => { try { return (window.Notice && Notice.panel()) || ''; } catch (e) { return ''; } };
  const OWN = { buddy: () => { const p = buddy('panel'); return p ? p + bell() : `<p class="gf first">${_t('Buddy did not load. Reload the page.')}</p>`; }, appearance };
  let drawnPage = '';
  function panel() { const p = Settings.page(); if (!OWN[p]) { Settings.draw(); return; } Motion.morph($('#setMine'), OWN[p](), p === drawnPage); drawnPage = p; Motion.thumbs($('#setMine')); }
  const glance = () => `${dark() ? _t('Dark') : _t('Light')}<span class="nd">${Object.values(group()).map(dot).join('')}</span>`;
  const at = () => open.split('.');
  function pad(el, e) { const r = el.getBoundingClientRect(), c = (v, m) => Math.max(0, Math.min(1, v / m)); put(...at(), LR.fromHsl(c(e.clientX - r.left, r.width) * 359.9, 1, 1 - c(e.clientY - r.top, r.height))); }

  /* ---------- hands ---------- */
  const file = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
  /* Drawn again as a small PNG: nothing of the file itself is kept. */
  function take(f) {
    const img = new Image(), url = URL.createObjectURL(f), k = at()[1], done = m => { URL.revokeObjectURL(url); if (m) toast(m); };
    img.onload = () => {
      const w = img.width || 96, h = img.height || 96, c = document.createElement('canvas'); c.width = c.height = 72; const r = 72 / Math.max(w, h); c.getContext('2d').drawImage(img, (72 - w * r) / 2, (72 - h * r) / 2, w * r, h * r);
      const v = c.toDataURL('image/png'); if (LR.isPicture(v)) { put('icon', k, v); done(); } else done(_t('That picture is too detailed for an icon. Try a simpler one.'));
    };
    img.onerror = () => done(_t('Could not read that picture')); img.src = url;
  }
  const photo = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/heic,image/avif,image/*', hidden: true });
  async function hangUp(f) { if (sending) return; sending = true; panel(); try { await Backdrop.add(f); pick = false; } catch (e) { toast(e.message, 5000); } sending = false; if (Settings.page() === 'appearance') panel(); }
  function start() {
    const box = $('#setMine'); document.body.append(photo); photo.onchange = () => { if (photo.files[0]) hangUp(photo.files[0]); }; draw(); setInterval(midnight, 60000); document.body.append(file); file.onchange = () => { if (file.files[0]) take(file.files[0]); };
    box.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset, [g, k] = at();
      if (d.thm) { setTheme(d.thm === 'dark' ? 'dark' : 'light'); panel(); return; }
      if ('bgp' in d) { open = ''; if (!d.bgp) { pick = false; if (look.pic.on) set({ ...look, pic: { ...look.pic, on: false } }); else panel(); } else if (look.pic.id) set({ ...look, pic: { ...look.pic, on: true } }); else { pick = true; panel(); } return; } if ('pch' in d) { photo.value = ''; photo.click(); return; } if ('pcx' in d) { pick = false; Backdrop.remove(); panel(); return; }
      if (d.bgm) { open = ''; set({ ...look, bg: { ...look.bg, mode: d.bgm } }); } else if (d.bgs) { const s = LR.SETS[d.bgs]; open = ''; set({ ...look, bg: { ...look.bg, c1: s[1], c2: s[2], c3: s[3] } }); } else if (d.by) { open = ''; set({ ...look, by: d.by }); } else if (d.row) { open = open === d.row ? '' : d.row; panel(); } else if (d.irow) { open = open === 'icon.' + d.irow ? '' : 'icon.' + d.irow; panel(); }
      else if (d.sw) put(g, k, d.sw); else if (d.ic) put('icon', k, d.ic); else if ('up' in d) { file.value = ''; file.click(); } else if ('back' in d) put(g, k, LR.DEFAULT[g][k]); else if ('iback' in d) put('icon', k, LR.DEFAULT.icon[k]);
      else if ('drop' in d) { try { put(g, k, LR.hex((await new EyeDropper().open()).sRGBHex)); } catch (x) { /* Escape */ } }
    });
    box.addEventListener('input', e => { const t = e.target; if (t.id === 'lkSpeed') { t.style.setProperty('--v', t.value / LR.FASTEST); set({ ...look, bg: { ...look.bg, speed: t.value } }, true); return; } if (t.id === 'lkOpacity') { const v = t.value + '%'; t.style.setProperty('--v', t.value / 100); t.setAttribute('aria-valuetext', v); t.nextElementSibling.textContent = v; set(look.pic.on ? { ...look, pic: { ...look.pic, panel: t.value } } : { ...look, bg: { ...look.bg, opacity: t.value } }, true); return; } if (t.id === 'lkShow') { const v = t.value + '%'; t.style.setProperty('--v', (t.value - 10) / 90); t.setAttribute('aria-valuetext', v); t.nextElementSibling.textContent = v; set({ ...look, pic: { ...look.pic, show: t.value } }, true); return; } if (!t.matches('[data-hex]')) return; const v = LR.hex(e.target.value); e.target.classList.toggle('need', !v && e.target.value.length > 3); if (v && e.target.value.replace('#', '').length === 6) put(...at(), v); });
    box.addEventListener('change', e => { const t = e.target; if (t.id === 'lkFest') { set({ ...look, festbg: t.checked }, true); return; } if (t.matches('[data-hex]')) { const v = LR.hex(t.value); if (v) put(...at(), v); t.classList.remove('need'); t.value = look[at()[0]][at()[1]].replace(LR.GLASS, ''); } });
    box.addEventListener('pointerdown', e => { const p = e.target.closest('[data-pad]'); if (!p) return; e.preventDefault(); p.setPointerCapture(e.pointerId); pad(p, e); p.onpointermove = m => pad(p, m); p.onpointerup = p.onpointercancel = () => { p.onpointermove = null; }; });
    box.addEventListener('keydown', e => { const m = e.target.matches('[data-pad]') && { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }[e.key]; if (!m) return; e.preventDefault(); const v = look[at()[0]][at()[1]], h = LR.toHsl(v === LR.GLASS ? '#FFFFFF' : v); put(...at(), LR.fromHsl((h.h + m[0] + 360) % 360, 1, Math.max(.02, Math.min(.98, h.l + m[1])))); });
  }

  return { ICONS, WEEKS, start, panel, glance, pic: n => line(ICONS[n][1]), shut: () => { open = ''; pick = false; }, draw, cls, of, icon, stageColor, legend, weeksText, fest, get: () => look, set: p => set({ ...look, ...p }, true), use, pull, cloud: cloudOf };
})();
