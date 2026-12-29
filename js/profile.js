/* Who is signed in: the picture at the top right, the Profile page of Settings behind it, and whose work is shown. Kept with My view
   (look.js), so it goes with the account and nobody else sees it. The page is the one place where a profile is changed: it has no window
   of its own, settings.js shows #proBody like its other pages and this file fills it. Rules: js/profile-rules.js. Loaded after app.js. */
window.Profile = (function () {
  const PR = window.ProfileRules, MONTHS = [_t('January'), _t('February'), _t('March'), _t('April'), _t('May'), _t('June'), _t('July'), _t('August'), _t('September'), _t('October'), _t('November'), _t('December')], ASKED = 'sm-who', LEFT = 'sm-to-notion', DAY = 864e5, SIDE = 184;
  const me = () => Look.get().me, put = o => Look.set({ me: { ...me(), ...o } }, true), mail = () => (session && session.user.email) || '';
  /* typed: the name while it is being typed. open: the pictures to choose from. was: how it stood when the page was first shown in this window.
     seek: 'busy' while Notion is asked who this is, 'fail' when it did not answer. linked: they linked their Notion account themselves,
     null while that is not known.
     came: how it went at Notion, when this page was opened by coming back from there; landing: that is being looked up. */
  let typed = null, open = false, was = null, seek = '', linked = null, came = '', landing = false, links = null;
  const google = () => { const m = (session && session.user.user_metadata) || {}; return m.full_name || m.name || ''; }, name = () => typed === null ? PR.nameOf(me(), google()) : typed.trim();

  /* ---------- the picture: a photo, a buddy, or the first letters ---------- */
  function face(pic = me().pic, cls = '') {
    const k = PR.buddyOf(pic), src = k ? BuddyBodies.picture(k) : PR.isPhoto(pic) ? pic : '';
    return `<span class="av${cls && ' ' + cls}${k ? ' bud' : ''}" aria-hidden="true">${src ? `<img src="${esc(src)}" alt="">` : `<b>${esc(PR.letters(name(), mail()))}</b>`}</span>`;
  }
  /* The round button: somebody's picture once they are signed in. */
  const btn = $('#meBtn'), spot = Object.assign(document.createElement('span'), { className: 'av-at' }); btn.querySelector('svg').after(spot); let shown = '';
  function top() { const html = session ? face() : ''; btn.classList.toggle('has-av', !!html); if (html !== shown) spot.innerHTML = shown = html; }
  /* The first line of the menu. */
  const item = () => ({ v: 'me', l: _t('Profile'), cls: 'me-row', html: `${face(undefined, 'mid')}<span class="mt"><b>${esc(name() || _t('Your profile'))}</b><em>${esc(mail())}</em></span><svg class="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.2 3.6L10.6 8l-4.4 4.4"/></svg>` });

  /* ---------- the page ---------- */
  const row = (l, body, id) => `<div class="gr">${id ? `<label for="${id}">${l}</label>` : `<span class="gl">${l}</span>`}<div class="gv">${body}</div></div>`, opt = (v, l, on) => `<option value="${esc(String(v))}"${on ? ' selected' : ''}>${esc(l)}</option>`;
  const CAM = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5.5h2l1-2h5l1 2h2v7h-11z"/><circle cx="8" cy="9" r="2.2"/></svg>', OUT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 2.6H4.8A1.8 1.8 0 003 4.4v7.2a1.8 1.8 0 001.8 1.8h1.8M10.3 5l3 3-3 3M13 8H6.6"/></svg>';
  function pictures(m) {
    const own = PR.isPhoto(m.pic), one = (v, on, label, inner) => `<button type="button" class="pr-c${on ? ' on' : ''}" data-pic="${v}" aria-label="${esc(label)}" title="${esc(label)}" aria-pressed="${on}">${inner}</button>`;
    return one('own', own, own ? _t('Another photo') : _t('Your own photo'), own ? face(m.pic) : `<span class="av cam">${CAM}</span>`) + one('', !m.pic, _t('Your letters'), face('')) + BuddyRules.KINDS.map(k => one('b:' + k, m.pic === 'b:' + k, `${BuddyLines[k].name} ${BuddyLines[k].en}`, face('b:' + k))).join('');
  }
  /* Who somebody is in Notion comes from the Notion account they linked, or from the address they signed in with when that is the same.
     Never from a list: one person, one account. */
  const LINK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.8 9.2l2.4-2.4M7.4 4.9l1-1a2.6 2.6 0 013.7 3.7l-1 1M8.6 11.1l-1 1a2.6 2.6 0 01-3.7-3.7l1-1"/></svg>', act = (p, l) => `<button type="button" class="gr act pr-lk" data-p="${p}">${LINK}<span>${l}</span></button>`, said = t => `<span class="pr-ro">${t}</span>`;
  function whoRows(m) {
    if (!state.people.length) return `<div class="grp">${row(_t('You in Notion'), said(_t('Not connected yet')))}</div><p class="gf">${_t('Once Notion is connected you can show only your own work.')}</p>`;
    const off = linked ? act('unlink', _t('Unlink Notion')) : '';
    if (m.notion) return `<div class="grp">${row(_t('You in Notion'), said(esc(SR.personName(state.people, m.notion))))}${row(_t('Only my work'), `<span class="sw"><input type="checkbox" id="pMine" ${m.only ? 'checked' : ''}><i></i></span>`, 'pMine')}${off || (linked === false ? act('link', _t('Use another Notion account')) : '')}</div>
      <p class="gf">${linked === null && seek === 'fail' ? _t('Notion did not answer. Open this page again in a moment.') : _t`${linked === false ? `${_t('Schedule knows you by the email you signed in with.')} ` : ''}Only my work hides the cards of others. It is in Filter too.`}</p>`;
    if (seek === 'fail' || landing) return `<div class="grp">${row(_t('You in Notion'), said(landing ? _t('Checking…') : _t('No answer')))}</div>${landing ? '' : `<p class="gf">${_t('Notion did not answer. Open this page again in a moment.')}</p>`}`;
    if (linked) return `<div class="grp">${off}</div><p class="gf">${_t('Your Notion is linked. Your name is not on any content yet.')}</p>`;
    return `<div class="grp">${act('link', _t('Link Notion'))}</div><p class="gf">${_t('Tells Schedule who you are in Notion, so you can show only your own work. Your Notion email can be a different one.')}</p>`;
  }
  /* Their own Claude: People knows how far it is. The link opens Claude with the name and the address of Schedule filled in. */
  function claudeRows() {
    if (!session || !links) return ''; const now = People.claude();
    if (now === 'no') return `<div class="grp"><a class="gr act pr-lk" href="${esc(links.claude)}" target="_blank" rel="noopener">${LINK}<span>${_t('Link Claude')}</span></a></div><p class="gf">${_t('Then you can ask Claude, or Claude Duet, about the schedule and let it change cards for you.')}</p>`;
    return `<div class="grp">${row('Claude', said(now === 'ask' ? _t('Waiting for approval') : _t('Connected')))}${act('cut', _t('Unlink Claude'))}</div>`;
  }
  /* Their own Google Calendar, whichever Gmail it is (js/invite.js). Not there for somebody who only looks on. */
  function calRows() {
    const c = Invite.state(); if (!session || !c.shown) return '';
    if (c.landing) return `<div class="grp">${row('Google Calendar', said(_t('Checking…')))}</div>`;
    if (!c.google) return `<div class="grp">${act('cal', _t('Link Google Calendar'))}</div><p class="gf">${_t('Then shoot days go into your calendar from here, and Google invites the guests. It can be another Gmail than the one you sign in with.')} ${_t('An Admin or Editor who gives a shoot another day can move its event along.')}</p>`;
    const left = Invite.strays().map(e => `<div class="gr"><span class="two"><span>${esc(e.title || _t('Shooting'))}</span><small>${daysText(e.day, e.until, true)}</small></span><button type="button" class="addb" data-p="stray" data-v="${esc(e.id)}" aria-label="${_t`Delete the event of ${daysText(e.day, e.until, true)}`}">${_t('Delete')}</button></div>`).join('');
    return `<div class="grp">${row('Google Calendar', said(esc(c.google)))}${act('uncal', _t('Unlink Google Calendar'))}</div><p class="gf">${_t('Shoot days go into this calendar when you press Add to Calendar.')} ${_t('An Admin or Editor who gives a shoot another day can move its event along.')}</p>${left ? `<div class="grp">${left}</div><p class="gf">${_t('Still in your calendar, but the shoot is not in Schedule any more. Guests who were invited think it goes on.')}</p>` : ''}`;
  }
  function draw() {
    const m = me();
    Motion.morph($('#proBody'), `<div class="pr-top"><button type="button" class="pr-av" data-p="pic" aria-expanded="${open}" aria-controls="prPick" aria-label="${_t('Change picture')}">${face(m.pic, 'big')}<i>${CAM}</i></button><h4 id="prName">${esc(name() || _t('Add your name'))}</h4><p>${esc(mail())}</p></div>
      <div class="pr-pick${open ? ' show' : ''}" id="prPick"><div><div class="pr-grid" role="group" aria-label="${_t('Pictures')}">${pictures(m)}</div></div></div>
      <div class="grp">${row(_t('Name'), `<input class="plain" id="pName" value="${esc(typed === null ? name() : typed)}" placeholder="${_t('What should we call you?')}" maxlength="${PR.NAME}" autocomplete="off">`, 'pName')}
      ${row(_t('Birthday'), `<select id="pDay" aria-label="${_t('Day¦birth')}">${opt(0, _t('Day¦birth'), !m.day)}${Array.from({ length: PR.LAST[(m.month || 1) - 1] }, (_, i) => opt(i + 1, String(i + 1), m.day === i + 1)).join('')}</select><select id="pMon" aria-label="${_t('Month¦birth')}">${opt(0, _t('Month¦birth'), !m.month)}${MONTHS.map((l, i) => opt(i + 1, l, m.month === i + 1)).join('')}</select><select id="pYear" aria-label="${_t('Year')}">${opt(0, _t('Year'), !m.year)}${PR.years(new Date()).map(y => opt(y, String(y), m.year === y)).join('')}</select>`)}</div>
      <p class="gf">${_t('Your buddies call you by your name, and they never forget a birthday.')}</p>
      ${whoRows(m)}
      ${calRows()}
      ${claudeRows()}
      <div class="grp">${row(_t('Access'), `<span class="pr-ro">${People.can() ? _t('Admin') : canWrite ? _t('Can edit') : _t('View only')}</span>`)}</div>
      ${session ? `<div class="grp"><button type="button" class="gr act pr-out" data-p="out">${OUT}<span>${_t('Sign out')}</span></button></div>` : ''}
      <p class="gf pr-end">${_t('Only you see your profile. It goes with your account to your other devices.')}</p>`, true);
  }
  /* In front: Settings is open, and on this page. */
  const inSet = () => $('#setOv').classList.contains('show'), isOpen = () => inSet() && !$('#proBody').hidden;
  /* My view changed, here or on another device, or somebody signed in. */
  function look() { top(); if (isOpen()) draw(); }
  /* What Notion said last, on this device: { who, at, is, linked }. */
  function recall() { let last = null; try { last = JSON.parse(localStorage.getItem(ASKED) || 'null'); } catch (e) { /* ask again */ } if (!last || !session || last.who !== session.user.id) return null; if ('linked' in last) linked = !!last.linked; return last; }
  /* Settings shows the page (settings.js, turn). quiet: Notion is being asked already, by the one who opens it. */
  let quiet = false;
  function page() { recall(); const m = me(); was = was || { name: m.name, day: m.day, month: m.month }; open = false; draw(); if (!quiet && (!me().notion || linked === null) && state.people.length) find(true); }
  /* From the menu, and by itself on the way back from Notion or Google: Settings, on this page. */
  function show(from) { if ($('#setOv').classList.contains('show')) Settings.go('profile'); else openSettings(from, 'profile'); }
  /* What was changed is answered by a buddy as soon as Settings is gone: not when only the page was left for another one. */
  new MutationObserver(() => {
    if (inSet() || !was) return; const w = was, m = me(); was = null; if (!window.Buddy) return; Buddy.dress();
    if (m.day && m.month && (w.day !== m.day || w.month !== m.month)) { if (!Buddy.wish()) Buddy.on('noted'); } else if (m.name && w.name !== m.name) Buddy.on('hi', { me: true });
  }).observe($('#setOv'), { attributes: true, attributeFilter: ['class'] });

  /* ---------- hands ---------- */
  const body = $('#proBody'), file = Object.assign(document.createElement('input'), { id: 'pFile', type: 'file', accept: 'image/*', hidden: true }); document.body.append(file);
  file.onchange = () => {
    const f = file.files[0]; file.value = ''; if (!f) return; const img = new Image(), url = URL.createObjectURL(f), bad = () => { URL.revokeObjectURL(url); toast(_t('Could not read that picture')); };
    /* Cut to a square around the middle and drawn small: nothing else of the photo is kept. */
    img.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d'), s = Math.min(img.width, img.height); if (!s) return bad(); c.width = c.height = SIDE; g.fillStyle = '#fff'; g.fillRect(0, 0, SIDE, SIDE); g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2.4, s, s, 0, 0, SIDE, SIDE);
      const pic = [.86, .7, .5].map(q => c.toDataURL('image/jpeg', q)).find(PR.isPhoto); if (!pic) return bad(); URL.revokeObjectURL(url); put({ pic });
    };
    img.onerror = bad; img.src = url;
  };
  body.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { p, pic } = b.dataset;
    if (p === 'link') toNotion(); if (p === 'unlink') unlink(); if (p === 'cut') cut(); if (p === 'cal') Invite.link(); if (p === 'uncal') Invite.unlink(); if (p === 'stray') Invite.clear(b.dataset.v);
    if (p === 'pic') { open = !open; draw(); } else if (p === 'out') { closeOv('#setOv'); signOut(); } else if (pic === 'own') file.click();
    else if (pic !== undefined) { put({ pic }); if (!Motion.calm()) body.querySelector('.av.big').animate([{ transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.3,1.6,.45,1)' }); }
  });
  body.addEventListener('input', e => { if (e.target.id !== 'pName') return; typed = e.target.value; $('#prName').textContent = name() || _t('Add your name'); const l = PR.letters(name(), mail()); body.querySelectorAll('.av b').forEach(b => { b.textContent = l; }); top(); });
  body.addEventListener('focusout', e => { if (e.target.id === 'pName' && typed !== null) { typed = null; look(); } });
  body.addEventListener('change', e => {
    const t = e.target, n = Number(t.value), m = me();
    if (t.id === 'pName') { typed = null; put({ name: t.value }); } if (t.id === 'pYear') put({ year: n }); if (t.id === 'pDay') put({ day: n, wished: '' }); if (t.id === 'pMon') put({ month: n, day: n ? Math.min(m.day, PR.LAST[n - 1]) : m.day, wished: '' });
    if (t.id === 'pMine') setOnly(t.checked);
  });

  /* ---------- only my work ---------- */
  /* person: who this account is in Notion, '' as long as Notion does not know. */
  const person = () => me().notion || '', known = () => !!me().notion, only = () => me().only, hides = t => only() && !PR.mine(t, specialist(), me().notion);
  function setOnly(on) { if (only() !== !!on) put({ only: !!on }); }
  /* ---------- linking: each to their own, on the page of Notion or Claude ---------- */
  function cloud(sb) {
    const ok = ({ data, error }) => { if (error) throw error; return data; };
    return {
      claude: 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Schedule&connectorUrl=' + encodeURIComponent(SB_URL + '/functions/v1/mcp'),
      link: async () => { ok(await sb.auth.linkIdentity({ provider: 'notion', options: { redirectTo: location.origin + location.pathname } })); },
      unlink: async () => { const own = ok(await sb.auth.getUserIdentities()).identities.find(i => i.provider === 'notion'); if (own) ok(await sb.auth.unlinkIdentity(own)); },
    };
  }
  const use = l => { links = l; }, tab = v => { try { const was = sessionStorage.getItem(LEFT); if (v) sessionStorage.setItem(LEFT, v); else sessionStorage.removeItem(LEFT); return was; } catch (e) { return null; } };
  async function toNotion() { tab('1'); try { await links.link(); } catch (e) { tab(''); toast(_t('Could not open Notion. Try again in a moment.'), 4500); } }
  /* Coming back. Has to run before the sign-in reads the address: it takes any error there for a failed sign-in and signs out,
     also when somebody only pressed Cancel at Notion. */
  function back() {
    if (!tab('')) return; const q = [location.hash.slice(1), location.search].map(x => new URLSearchParams(x)), of = k => q.map(x => x.get(k)).find(Boolean);
    came = !of('error') && !of('error_code') ? 'yes' : of('error_code') === 'identity_already_exists' ? 'taken' : 'no'; if (came !== 'yes') history.replaceState(null, '', location.pathname);
  }
  async function unlink() {
    try { await links.unlink(); } catch (e) { toast(_t('Could not unlink. Try again in a moment.'), 4500); return; }
    try { localStorage.removeItem(ASKED); } catch (e) { /* private mode */ } linked = false; put({ notion: '', only: false }); toast(_t('Notion is not linked any more.'), 3000); look(); find(true);
  }
  async function cut() { toast(await People.leave() ? _t('Claude is not linked any more.') : _t('Could not unlink. Try again in a moment.'), 3500); look(); }

  /* Who in Notion is this? The sync compares, only the answer comes here. Once a day is enough, on every device;
     now: somebody who is not known looks at their profile, or just came back from Notion. No answer changes nothing. */
  async function find(now) {
    if (!session || seek === 'busy') return; const id = session.user.id, from = came; came = '';
    if (from) { landing = from === 'yes' && !!state.people.length; now = now || landing; quiet = true; show(); quiet = false; if (from !== 'yes') toast(from === 'taken' ? _t('This Notion account is linked to somebody else here.') : _t('Notion was not linked.'), 5000); }
    const last = recall(); if (!now && last && linked !== null && last.is === me().notion && Date.now() - last.at < DAY) return; seek = 'busy'; look(); const is = await Notion.whoAmI(), landed = landing; landing = false; if (!session || session.user.id !== id) { seek = ''; return; }
    seek = is ? '' : 'fail'; if (is) { linked = is.linked; try { localStorage.setItem(ASKED, JSON.stringify({ who: id, at: Date.now(), is: is.person, linked })); } catch (e) { /* private mode */ } if (is.person !== me().notion) put({ notion: is.person }); } look();
    if (landed && is) toast(linked ? _t('Notion is linked.') : _t('Notion was not linked. Try again.'), 3500);
  }

  /* ---------- asked by the buddies ---------- */
  const called = () => PR.callOf(me(), google()), birthday = () => PR.isBirthday(me(), new Date()), wish = () => PR.wish(me(), new Date()), wished = () => put({ wished: PR.yearOf(me(), new Date()) });
  /* In the list of Settings: the name. */
  const glance = () => esc(name());
  return { cloud, use, back, link: toNotion, show, page, glance, look, item, face, person, known, only, setOnly, hides, find, called, birthday, wish, wished };
})();
