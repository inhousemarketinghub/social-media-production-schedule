/* Notifications: a page of Settings (settings.js shows #remBody, this file fills it), the switch on a phone, and signing in there with a code.
   A phone that is switched on gets one message in the morning, at the time and about the things its owner chose in that window, on the days there is something to say; what it says is worked out in the cloud
   (supabase/functions/reminders). Loaded after js/app.js. */
window.Reminders = (function () {
  /* V: the version this script was loaded with, for the pictures it asks for. */
  const body = $('#remBody'), ua = navigator.userAgent, V = typeof document === 'object' && document.currentScript ? new URL(document.currentScript.src).search : '';
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), home = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  /* What this device can do. An iPhone can only be reached by a web app that is on its Home Screen. */
  let device = {
    kind: apple ? 'iphone' : /Android/.test(ua) ? 'android' : 'computer', home,
    can: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    allowed: () => Notification.permission, ask: () => Notification.requestPermission(),
    async current() { const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; },
    async start(key) { key = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); await navigator.serviceWorker.register('sw.js'); const r = await navigator.serviceWorker.ready; return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); },
  };
  /* Which one of the phones on the list this is. The list decides: what was removed there stays off. */
  const KEPT = 'sm-reminders-phone', keep = id => { here = id; if (id) localStorage.setItem(KEPT, id); else localStorage.removeItem(KEPT); };
  let cloud = null, phones = [], here = '', show = 'iphone', code = '', page = '', busy = '', problem = '', said = '';
  const place = () => device.kind === 'computer' ? 'computer' : device.kind === 'iphone' && !device.home ? 'add' : !device.can() ? 'none' : device.allowed() === 'denied' ? 'blocked' : 'switch';
  const NAME = { iphone: 'iPhone', android: _t('Android phone'), computer: _t('Computer') };

  /* The cloud function "reminders". It knows who is asking from the sign-in. */
  const cloudOf = sb => {
    const ask = async (action, more) => {
      const { data, error } = await sb.functions.invoke('reminders', { body: { action, ...more } }); if (!error && data && data.ok) return data;
      let why = data && data.error; if (error && error.context && error.context.json) try { why = (await error.context.json()).error; } catch (e) { /* no words */ }
      throw new Error(why ? _t(why) : _t('Could not reach the reminders. Check the internet and try again.'));
    };
    return { key: async () => (await ask('key')).key, phones: async () => (await ask('phones')).phones, save: async (s, label) => (await ask('save', { subscription: s.toJSON(), label })).phone, remove: id => ask('remove', { id }), code: async () => (await ask('code')).code, test: id => ask('test', { id }) };
  };

  /* ---------- the page ----------
     As the notification settings of an iPhone: is it on, what may it say, and when. What is chosen (Look: notify, remind) goes with the person and holds for each of their phones;
     on or off belongs to one phone. On a computer the first group is the list of phones, and the steps to add one are a page behind this one (page: 'add'). */
  const step = (n, title, more = '') => `<li><i>${n}</i><div><b>${title}</b>${more}</div></li>`, small = s => `<p>${s}</p>`, time = () => LookRules.clock(Look.get().remind);
  const pic = d => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`, CAL = '<rect x="2.4" y="3.2" width="11.2" height="10.4" rx="2.2"/><path d="M2.6 6.6h10.8M5.4 1.8v2.6M10.6 1.8v2.6"/>';
  /* What the message of the morning is made of (supabase/functions/reminders/rules.js), and the one that comes by itself: new feedback, for an admin. */
  const TYPES = {
    today: [_t('Planned for today'), _t('Work, shoots and posts of the day'), CAL + '<path d="M5.7 10l1.6 1.6 3-3.2"/>'],
    risk: [_t('At risk'), _t('Due within two days, but not ready'), '<path d="M8 2.4l6 10.8H2zM8 6.6v3M8 11.3v.1"/>'],
    late: [_t('Late'), _t('The next day, then Mon and Thu'), '<circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.5"/>'],
    week: [_t('No day chosen yet'), _t('Work of this week, Mon and Thu'), CAL + '<path d="M6 10h4"/>'],
    plan: [_t('Monday overview'), _t('What to plan, and overall progress'), '<path d="M5.6 10.2a4.2 4.2 0 114.8 0c-.5.4-.7.8-.7 1.5H6.3c0-.7-.2-1.1-.7-1.5zM6.6 14h2.8"/>'],
    feedback: [_t('New feedback'), _t('As soon as the team sends it'), '<path d="M2.4 3.4h11.2v7.4H7.4L4.6 13.2v-2.4H2.4z"/>'],
  };
  const types = () => {
    const l = Object.keys(TYPES).filter(k => k !== 'feedback' || isAdmin), on = Look.get().notify;
    return `<div data-key="types"><h4 class="gh">${_t('What it tells you')}</h4><div class="grp">${l.map(k => `<label class="gr nk" data-key="k:${k}"><span class="nk-i k-${k}">${pic(TYPES[k][2])}</span><span class="two">${TYPES[k][0]}<small>${TYPES[k][1]}</small></span><span class="sw"><input type="checkbox" data-r="type" data-v="${k}"${on[k] ? ' checked' : ''}><i></i></span></label>`).join('')}</div><p class="gf">${l.some(k => on[k]) ? _t('What is off still shows in Schedule.') : _t('Everything is off, so your phone stays quiet.')}${Look.get().bell && Look.get().bell.on ? ` ${_t('Your buddy shows the same ones.')}` : ''}</p></div>`;
  };
  const when = () => `<div data-key="time"><h4 class="gh">${_t('When')}</h4><div class="grp"><div class="gr"><label for="rTime">${_t('Every morning at')}</label><div class="gv"><select id="rTime">${LookRules.TIMES.map(t => `<option value="${t}"${t === Look.get().remind ? ' selected' : ''}>${LookRules.clock(t)}</option>`).join('')}</select></div></div></div><p class="gf">${_t`One message a day, and none when there is nothing to say.${isAdmin ? ` ${_t('New feedback comes at once.')}` : ''}`}</p></div>`;
  const note = () => (problem ? `<p class="gf rbad" role="alert">${esc(problem)}</p>` : '') + (said ? `<p class="gf" role="status">${esc(said)}</p>` : ''), first = (html, foot = '') => `<div data-key="here">${html}${note() || foot}</div>`;
  const SHARE = '<svg viewBox="0 0 16 16" class="ln" aria-hidden="true"><path d="M8 1.8v8M5.2 4.4 8 1.6l2.8 2.8M4.6 7H3.2v7.2h9.6V7h-1.4"/></svg>', WHERE = _t('your picture at the top right, then Settings, then Notifications');
  const addSteps = from => [step(from, _t`Tap Share ${SHARE}, then Add to Home Screen`), step(from + 1, _t('Open Schedule from the Home Screen'))];
  function adding() {
    const mail = esc((session && session.user.email) || ''), iphone = show === 'iphone';
    const codeBox = `<div class="grp rcode"><div class="gr"><span class="gl">${_t('Email')}</span><div class="gv">${mail}</div></div>${code ? `<div class="gr"><span class="gl">${_t('Code')}</span><div class="gv"><output>${esc(code)}</output></div></div>` : `<button class="gr act" data-r="code"${busy === 'code' ? ' disabled' : ''}>${busy === 'code' ? _t('Making a code…') : _t('Show my code')}</button>`}</div>${code ? `<p class="gf">${_t('It works once. Keep it to yourself: it signs in as you.')}</p>` : ''}${note()}`;
    const list = iphone
      ? [step(1, _t('Scan this with the camera and open it in Safari'), `<img class="rqr" src="qr.svg${V}" alt="${_t('QR code of this page')}">`), ...addSteps(2), step(4, _t('Sign in there with your email and a code'), codeBox), step(5, _t('Tap Turn on notifications, then Allow'))]
      : [step(1, _t('Scan this with the camera and open it in Chrome'), `<img class="rqr" src="qr.svg${V}" alt="${_t('QR code of this page')}">`), step(2, _t('Sign in with Google')), step(3, _t('Tap Turn on notifications, then Allow'), small(_t`It is behind ${WHERE}.`))];
    return `<span class="seg full" role="group" aria-label="${_t('Kind of phone')}"><i class="thumb" data-live></i>${[['iphone', 'iPhone'], ['android', 'Android']].map(([v, l]) => `<button type="button" data-r="kind" data-v="${v}" class="${show === v ? 'on' : ''}" aria-pressed="${show === v}">${l}</button>`).join('')}</span><ol class="rsteps">${list.join('')}</ol>`;
  }
  const listed = () => phones.map(p => `<div class="gr" data-key="p:${esc(p.id)}"><span class="two">${esc(p.label)}<small>${_t`On since ${SR.dayLong(p.since)}`}</small></span><button class="link" data-r="try" data-id="${esc(p.id)}"${busy ? ' disabled' : ''}>${busy === 'try' + p.id ? _t('Sending…') : _t('Send a test')}</button><button class="link" data-r="drop" data-id="${esc(p.id)}"${busy ? ' disabled' : ''} aria-label="${_t`Remove ${esc(p.label)}`}">${_t('Remove')}</button></div>`).join('');
  const allow = (right, more = '') => `<div class="grp"><label class="gr"><span class="gl">${_t('Allow notifications')}</span><span class="gv">${right}</span></label>${more}</div>`, sw = on => `<span class="sw"><input type="checkbox"${on ? ' checked' : ''}${busy ? ' disabled' : ''} data-r="${here ? 'off' : 'on'}"><i></i></span>`;
  const VIEW = {
    computer: () => page === 'add' ? adding() : first(`<h4 class="gh">${_t('Your phones')}</h4><div class="grp">${listed()}<button class="gr act" data-r="add">${_t('Add phone')}</button></div>`, phones.length ? '' : `<p class="gf">${_t('No phone is on yet. Adding one takes about two minutes, once.')}</p>`) + types() + when(),
    add: () => first(`<p class="gf first">${_t('An iPhone can only show them once Schedule is on its Home Screen. You do this once.')}</p><ol class="rsteps">${addSteps(1).join('')}${step(3, _t('Sign in there with a code'), small(_t`Your computer shows it: ${WHERE}, then Add phone.`))}${step(4, _t('Tap Turn on notifications, then Allow'))}</ol>`),
    none: () => first(`<p class="gf first">${_t('This browser cannot show notifications. Open Schedule in Chrome.')}</p>`),
    blocked: () => first(allow(`<span class="pr-ro">${_t('Not allowed')}</span>`) + `<p class="gf">${_t`${device.kind === 'iphone' ? _t('Open Settings on the iPhone, then Notifications, Schedule, and switch on Allow Notifications.') : _t('Tap the sign in front of the address, then Permissions, and allow Notifications.')} Then come back here.`}</p>`),
    /* Never asked before: a button that says what will happen. After that it is a switch, as every other. */
    switch: () => here ? first(allow(sw(true), `<button class="gr act" data-r="test"${busy ? ' disabled' : ''}>${busy === 'test' ? _t('Sending…') : _t('Send a test')}</button>`)) + types() + when()
      : device.allowed() === 'granted' ? first(allow(sw(busy === 'on')), `<p class="gf">${_t('This phone stays quiet. What you chose is kept for when you switch it on again.')}</p>`)
      : first(`<p class="gf first">${_t('Your phone tells you in the morning what is planned for today, what is late and what is at risk. You choose what and when.')}</p><button class="btn ink wide" data-r="on"${busy === 'on' ? ' disabled' : ''}>${busy === 'on' ? _t('Turning on…') : _t('Turn on notifications')}</button>`, `<p class="gf">${_t('The phone asks once. Tap Allow.')}</p>`) + (Look.get().bell && Look.get().bell.on ? types() : ''),
  };
  /* The sign of one kind, for the notifications a buddy brings (notice.js). */
  const sign = k => pic(TYPES[k][2]);
  function draw() { Motion.morph(body, VIEW[place()]()); requestAnimationFrame(() => Motion.thumbs(body)); }
  /* Settings shows the page (settings.js, turn), add: the one with the steps. A phone that was added meanwhile is on the list. */
  function pageOf(add) { page = add ? 'add' : ''; problem = said = code = ''; draw(); if (!add) reload(); }
  async function reload() { try { phones = await cloud.phones(); draw(); } catch (e) { /* the list stays as it was */ } }

  async function doing(what, run) { if (busy) return; busy = what; problem = said = ''; draw(); try { await run(); } catch (e) { problem = e.message || _t('That did not work. Try again.'); } busy = ''; draw(); strip(); }
  const DO = {
    kind: b => { show = b.dataset.v; draw(); },
    add: () => Settings.go('phone'),
    code: () => doing('code', async () => { code = (await cloud.code()).replace(/^(\d{3})(\d{3})$/, '$1 $2'); }),
    on: () => doing('on', async () => {
      if (await device.ask() !== 'granted') throw new Error(_t('The phone did not allow it. Try again and tap Allow.'));
      const row = await cloud.save(await device.start(await cloud.key()), NAME[device.kind]); keep(row.id); phones = await cloud.phones(); said = _t`On. The first message comes in the morning at ${time()}.`;
    }),
    off: () => doing('off', async () => { await leave(); phones = await cloud.phones().catch(() => phones); }),
    test: () => doing('test', async () => { await cloud.test(here); said = _t('Sent. It arrives in a few seconds.'); }),
    try: b => doing('try' + b.dataset.id, async () => { await cloud.test(b.dataset.id); said = _t('Sent. It arrives on that phone in a few seconds.'); }),
    drop: b => doing('drop', async () => { await cloud.remove(b.dataset.id); phones = await cloud.phones(); }),
  };
  body.addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (b) DO[b.dataset.r](b); });
  body.addEventListener('change', e => { const { r, v } = e.target.dataset; said = ''; if (r === 'on' || r === 'off') DO[r](); if (r === 'type') { Look.set({ notify: { ...Look.get().notify, [v]: e.target.checked } }); draw(); } if (e.target.id === 'rTime') { Look.set({ remind: e.target.value }); draw(); } });
  /* From the line above the schedule, and from the tutorial. */
  function open(from) { if ($('#setOv').classList.contains('show')) Settings.go('notify'); else openSettings(from, 'notify'); }

  /* ---------- a line above the schedule, on a phone that could have reminders and does not ---------- */
  const bar = $('#rBar'), LATER = 'sm-reminders-later';
  function strip() { bar.hidden = !(cloud && place() === 'switch' && !here && !localStorage.getItem(LATER)); if (!bar.hidden && !bar.innerHTML) bar.innerHTML = `<p><b>${_t('Get notified every morning')}</b><small>${_t('What is planned for today, what is late and what is at risk')}</small></p><button class="btn sm ink" data-r="open">${_t('Turn on')}</button><button class="round x" data-r="later" aria-label="${_t('Not now')}"></button>`; }
  bar.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; if (b.dataset.r === 'open') open(b); else { localStorage.setItem(LATER, '1'); strip(); } });

  /* After signing in. A phone may renew its address by itself, so what it has now is saved again. One that is not on the list any more,
     or was switched on by someone else, goes quiet. */
  async function start(c) {
    cloud = c; const asked = new URLSearchParams(location.search).get('open'); if (asked) { history.replaceState(null, '', location.pathname); go(asked); }
    try { const s = device.kind !== 'computer' && device.can() && device.allowed() === 'granted' ? await device.current() : null; const was = localStorage.getItem(KEPT) || '';
      if (s) { here = was; if (was && (await cloud.phones()).some(p => p.id === was)) { keep((await cloud.save(s, NAME[device.kind])).id); if (here !== was) await cloud.remove(was); } else { await s.unsubscribe(); keep(''); } }
    } catch (e) { /* the schedule works without it */ }
    strip();
  }
  /* Where a tapped reminder leads: the list of today, the contents that are not planned yet, the ticks for planning on the dashboard, or the feedback. An open window hears it from sw.js. */
  function go(where) {
    if (where === 'feedback') { Feedback.open(); return; } 
    if (where === 'status') { setTimeout(() => Find.open(null, SR.STATUS.none), 250); return; }
    if (where === 'plan') { ui.view = 'schedule'; render(); setTimeout(() => { const n = document.querySelector('#dash .on-ask,#dash .on-ok'); if (n) n.scrollIntoView({ block: 'center' }); }, 250); return; } if (where !== 'today') return;
    ui.view = 'schedule'; ui.sub = 'cal'; ui.month = nowWeek().ym; render(); setTimeout(Calendar.toToday, 250);
  }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (cloud && e.data && e.data.open) go(e.data.open); });
  /* Signing out on a phone also stops its reminders: the next one who signs in there may be someone else. */
  async function leave() {
    const id = here || localStorage.getItem(KEPT); keep('');
    /* The phone first: once it is silent, the list may be late. */
    try { const s = await device.current(); if (s) await s.unsubscribe(); } catch (e) { /* signing out goes on */ } if (id && cloud) try { await cloud.remove(id); } catch (e) { /* the next message finds it gone */ }
  }

  /* ---------- signing in with a code. The app on an iPhone's Home Screen has no other way: links and Google open in Safari ---------- */
  function gate() {
    const only = device.kind === 'iphone' && device.home; $('#gate').classList.toggle('code-only', only); if (only) $('#gCode').open = true;
  }
  const codeOf = s => s.replace(/\D/g, '');
  $('#gCodeGo').onclick = async () => {
    const email = $('#gCodeMail').value.trim().toLowerCase(), token = codeOf($('#gCodeNum').value);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { gateMsg(_t('Enter a valid email.'), 'err'); return; } if (token.length < 6) { gateMsg(_t('Enter the code from your computer.'), 'err'); return; }
    $('#gCodeGo').disabled = true; gateMsg(_t('Signing in…')); const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' }); $('#gCodeGo').disabled = false;
    if (error) gateMsg(_t('This code does not work. Get a new one on your computer.'), 'err'); else gateMsg('');
  };
  $('#gCode').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); $('#gCodeGo').click(); } });
  gate();
  return { open, sign, page: pageOf, start, gate, leave, cloud: cloudOf, use(d) { device = { ...device, ...d }; gate(); strip(); } };
})();
