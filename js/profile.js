/* Who is signed in: the picture at the top right, the window behind it, and whose work is shown. Kept with My view (look.js), so it
   goes with the account and nobody else sees it. Rules: js/profile-rules.js. Loaded after app.js. */
window.Profile = (function () {
  const PR = window.ProfileRules, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], ASKED = 'sm-who', DAY = 864e5, SIDE = 184;
  const me = () => Look.get().me, put = o => Look.set({ me: { ...me(), ...o } }, true), mail = () => (session && session.user.email) || '';
  /* typed: the name while it is being typed. open: the pictures to choose from. was: how it stood when the window opened.
     seek: 'busy' while Notion is asked who this is, 'fail' when it did not answer. */
  let typed = null, open = false, was = null, seek = '';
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
  const item = () => ({ v: 'me', l: 'Profile', cls: 'me-row', html: `${face(undefined, 'mid')}<span class="mt"><b>${esc(name() || 'Your profile')}</b><em>${esc(mail())}</em></span><svg class="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.2 3.6L10.6 8l-4.4 4.4"/></svg>` });

  /* ---------- the window ---------- */
  const row = (l, body, id) => `<div class="gr">${id ? `<label for="${id}">${l}</label>` : `<span class="gl">${l}</span>`}<div class="gv">${body}</div></div>`, opt = (v, l, on) => `<option value="${esc(String(v))}"${on ? ' selected' : ''}>${esc(l)}</option>`;
  const CAM = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5.5h2l1-2h5l1 2h2v7h-11z"/><circle cx="8" cy="9" r="2.2"/></svg>', OUT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 2.6H4.8A1.8 1.8 0 003 4.4v7.2a1.8 1.8 0 001.8 1.8h1.8M10.3 5l3 3-3 3M13 8H6.6"/></svg>';
  function pictures(m) {
    const own = PR.isPhoto(m.pic), one = (v, on, label, inner) => `<button type="button" class="pr-c${on ? ' on' : ''}" data-pic="${v}" aria-label="${esc(label)}" title="${esc(label)}" aria-pressed="${on}">${inner}</button>`;
    return one('own', own, own ? 'Another photo' : 'Your own photo', own ? face(m.pic) : `<span class="av cam">${CAM}</span>`) + one('', !m.pic, 'Your letters', face('')) + BuddyRules.KINDS.map(k => one('b:' + k, m.pic === 'b:' + k, `${BuddyLines[k].name} ${BuddyLines[k].en}`, face('b:' + k))).join('');
  }
  /* Who somebody is in Notion comes from the address they signed in with, and from nothing else: one person, one account. */
  function whoRows(m) {
    if (!state.people.length) return `<div class="grp">${row('You in Notion', '<span class="pr-ro">Not connected yet</span>')}</div><p class="gf">Once Notion is connected you can show only your own work.</p>`;
    if (m.notion) return `<div class="grp">${row('You in Notion', `<span class="pr-ro">${esc(SR.personName(state.people, m.notion))}</span>`)}${row('Only my work', `<span class="sw"><input type="checkbox" id="pMine" ${m.only ? 'checked' : ''}><i></i></span>`, 'pMine')}</div>
      <p class="gf">Found by the email you signed in with.<br>Only my work hides the cards of others. It is in Filter too.</p>`;
    return `<div class="grp">${row('You in Notion', `<span class="pr-ro">${{ busy: 'Checking…', fail: 'No answer' }[seek] || 'Not found'}</span>`)}</div>
      <p class="gf">${seek === 'fail' ? 'Notion did not answer. Open this window again in a moment.' : 'Sign in with the email you use in Notion. Then you can show only your own work.'}</p>`;
  }
  function draw() {
    const m = me();
    Motion.morph($('#proBody'), `<div class="pr-top"><button type="button" class="pr-av" data-p="pic" aria-expanded="${open}" aria-controls="prPick" aria-label="Change picture">${face(m.pic, 'big')}<i>${CAM}</i></button><h4 id="prName">${esc(name() || 'Add your name')}</h4><p>${esc(mail())}</p></div>
      <div class="pr-pick${open ? ' show' : ''}" id="prPick"><div><div class="pr-grid" role="group" aria-label="Pictures">${pictures(m)}</div></div></div>
      <div class="grp">${row('Name', `<input class="plain" id="pName" value="${esc(typed === null ? name() : typed)}" placeholder="What should we call you?" maxlength="${PR.NAME}" autocomplete="off">`, 'pName')}
      ${row('Birthday', `<select id="pDay" aria-label="Day">${opt(0, 'Day', !m.day)}${Array.from({ length: PR.LAST[(m.month || 1) - 1] }, (_, i) => opt(i + 1, String(i + 1), m.day === i + 1)).join('')}</select><select id="pMon" aria-label="Month">${opt(0, 'Month', !m.month)}${MONTHS.map((l, i) => opt(i + 1, l, m.month === i + 1)).join('')}</select>`)}</div>
      <p class="gf">Your buddies call you by your name, and they never forget a birthday.</p>
      ${whoRows(m)}
      <div class="grp">${row('Access', `<span class="pr-ro">${canWrite ? 'Can edit' : 'View only'}</span>`)}</div>
      ${session ? `<div class="grp"><button type="button" class="gr act pr-out" data-p="out">${OUT}<span>Sign out</span></button></div>` : ''}
      <p class="gf pr-end">Only you see your profile. It goes with your account to your other devices.</p>`, true);
  }
  const isOpen = () => $('#proOv').classList.contains('show');
  /* My view changed, here or on another device, or somebody signed in. */
  function look() { top(); if (isOpen()) draw(); }
  function show(from) { const m = me(); was = { name: m.name, day: m.day, month: m.month }; open = false; draw(); openOv('#proOv', from); if (!m.notion && state.people.length) find(true); }
  /* What was changed is answered by a buddy as soon as the window is gone. */
  new MutationObserver(() => {
    if (isOpen() || !was) return; const w = was, m = me(); was = null; if (!window.Buddy) return; Buddy.dress();
    if (m.day && m.month && (w.day !== m.day || w.month !== m.month)) { if (!Buddy.wish()) Buddy.on('noted'); } else if (m.name && w.name !== m.name) Buddy.on('hi', { me: true });
  }).observe($('#proOv'), { attributes: true, attributeFilter: ['class'] });

  /* ---------- hands ---------- */
  const body = $('#proBody'), file = Object.assign(document.createElement('input'), { id: 'pFile', type: 'file', accept: 'image/*', hidden: true }); document.body.append(file);
  file.onchange = () => {
    const f = file.files[0]; file.value = ''; if (!f) return; const img = new Image(), url = URL.createObjectURL(f), bad = () => { URL.revokeObjectURL(url); toast('Could not read that picture'); };
    /* Cut to a square around the middle and drawn small: nothing else of the photo is kept. */
    img.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d'), s = Math.min(img.width, img.height); if (!s) return bad(); c.width = c.height = SIDE; g.fillStyle = '#fff'; g.fillRect(0, 0, SIDE, SIDE); g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2.4, s, s, 0, 0, SIDE, SIDE);
      const pic = [.86, .7, .5].map(q => c.toDataURL('image/jpeg', q)).find(PR.isPhoto); if (!pic) return bad(); URL.revokeObjectURL(url); put({ pic });
    };
    img.onerror = bad; img.src = url;
  };
  body.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { p, pic } = b.dataset;
    if (p === 'pic') { open = !open; draw(); } else if (p === 'out') { closeOv('#proOv'); signOut(); } else if (pic === 'own') file.click();
    else if (pic !== undefined) { put({ pic }); if (!Motion.calm()) body.querySelector('.av.big').animate([{ transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.3,1.6,.45,1)' }); }
  });
  body.addEventListener('input', e => { if (e.target.id !== 'pName') return; typed = e.target.value; $('#prName').textContent = name() || 'Add your name'; const l = PR.letters(name(), mail()); body.querySelectorAll('.av b').forEach(b => { b.textContent = l; }); top(); });
  body.addEventListener('focusout', e => { if (e.target.id === 'pName' && typed !== null) { typed = null; look(); } });
  body.addEventListener('change', e => {
    const t = e.target, n = Number(t.value), m = me();
    if (t.id === 'pName') { typed = null; put({ name: t.value }); } if (t.id === 'pDay') put({ day: n, wished: '' }); if (t.id === 'pMon') put({ month: n, day: n ? Math.min(m.day, PR.LAST[n - 1]) : m.day, wished: '' });
    if (t.id === 'pMine') setOnly(t.checked);
  });

  /* ---------- only my work ---------- */
  const known = () => !!me().notion, only = () => me().only, hides = t => only() && !PR.mine(t, specialist(), me().notion);
  function setOnly(on) { if (only() !== !!on) put({ only: !!on }); }
  /* Who in Notion signs in with this address? The sync compares, only the answer comes here. Once a day is enough, on every device;
     now: somebody who is not known looks at their profile. No answer changes nothing. */
  async function find(now) {
    if (!session || seek === 'busy') return; const id = session.user.id; let last = null; try { last = JSON.parse(localStorage.getItem(ASKED) || 'null'); } catch (e) { /* ask again */ }
    if (!now && last && last.who === id && last.is === me().notion && Date.now() - last.at < DAY) return; seek = 'busy'; look(); const person = await Notion.whoAmI(); if (!session || session.user.id !== id) { seek = ''; return; }
    seek = person === null ? 'fail' : ''; if (person !== null) { try { localStorage.setItem(ASKED, JSON.stringify({ who: id, at: Date.now(), is: person })); } catch (e) { /* private mode */ } if (person !== me().notion) put({ notion: person }); } look();
  }

  /* ---------- asked by the buddies ---------- */
  const called = () => PR.callOf(me(), google()), birthday = () => PR.isBirthday(me(), new Date()), wish = () => PR.wish(me(), new Date()), wished = () => put({ wished: PR.yearOf(me(), new Date()) });
  return { show, look, item, face, known, only, setOnly, hides, find, called, birthday, wish, wished };
})();
