/* Phone reminders: the sheet behind "Phone reminders" in the profile, the switch on a phone, and signing in there with a code.
   A phone that is switched on gets one message in the morning, at the time its owner chose in that window, on the days there is something to say; what it says is worked out in the cloud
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
  let cloud = null, phones = [], here = '', show = 'iphone', code = '', busy = '', problem = '', said = '';
  const place = () => device.kind === 'computer' ? 'computer' : device.kind === 'iphone' && !device.home ? 'add' : !device.can() ? 'none' : device.allowed() === 'denied' ? 'blocked' : 'switch';
  const NAME = { iphone: 'iPhone', android: 'Android phone', computer: 'Computer' };

  /* The cloud function "reminders". It knows who is asking from the sign-in. */
  const cloudOf = sb => {
    const ask = async (action, more) => {
      const { data, error } = await sb.functions.invoke('reminders', { body: { action, ...more } }); if (!error && data && data.ok) return data;
      let why = data && data.error; if (error && error.context && error.context.json) try { why = (await error.context.json()).error; } catch (e) { /* no words */ }
      throw new Error(why || 'Could not reach the reminders. Check the internet and try again.');
    };
    return { key: async () => (await ask('key')).key, phones: async () => (await ask('phones')).phones, save: async (s, label) => (await ask('save', { subscription: s.toJSON(), label })).phone, remove: id => ask('remove', { id }), code: async () => (await ask('code')).code, test: id => ask('test', { id }) };
  };

  /* ---------- the sheet ---------- */
  const step = (n, title, more = '') => `<li><i>${n}</i><div><b>${title}</b>${more}</div></li>`, small = s => `<p>${s}</p>`;
  const time = () => LookRules.clock(Look.get().remind);
  const about = () => `<p class="gf first">Your phone says what is planned for today, what is late and what may go wrong. On days with nothing to say it stays quiet.</p><div class="grp rtime" data-key="time"><div class="gr"><label for="rTime">Reminder time</label><div class="gv"><select id="rTime">${LookRules.TIMES.map(t => `<option value="${t}"${t === Look.get().remind ? ' selected' : ''}>${LookRules.clock(t)}</option>`).join('')}</select></div></div></div>`;
  const SHARE = '<svg viewBox="0 0 16 16" class="ln" aria-hidden="true"><path d="M8 1.8v8M5.2 4.4 8 1.6l2.8 2.8M4.6 7H3.2v7.2h9.6V7h-1.4"/></svg>';
  const addSteps = from => [step(from, `Tap Share ${SHARE}, then Add to Home Screen`), step(from + 1, 'Open Schedule from the Home Screen')];
  function computer() {
    const mail = esc((session && session.user.email) || ''), iphone = show === 'iphone';
    const codeBox = `<div class="grp rcode"><div class="gr"><span class="gl">Email</span><div class="gv">${mail}</div></div>${code ? `<div class="gr"><span class="gl">Code</span><div class="gv"><output>${esc(code)}</output></div></div>` : `<button class="gr act" data-r="code"${busy === 'code' ? ' disabled' : ''}>${busy === 'code' ? 'Making a code…' : 'Show my code'}</button>`}</div>${code ? '<p class="gf">It works once. Keep it to yourself: it signs in as you.</p>' : ''}`;
    const list = iphone
      ? [step(1, 'Scan this with the camera and open it in Safari', `<img class="rqr" src="qr.svg${V}" alt="QR code of this page">`), ...addSteps(2), step(4, 'Sign in there with your email and a code', codeBox), step(5, 'Tap Turn on reminders, then Allow')]
      : [step(1, 'Scan this with the camera and open it in Chrome', `<img class="rqr" src="qr.svg${V}" alt="QR code of this page">`), step(2, 'Sign in with Google'), step(3, 'Tap Turn on reminders, then Allow', small('It is behind the round button at the top right: your profile, then Phone reminders.'))];
    return `${about()}<span class="seg full" role="group" aria-label="Kind of phone"><i class="thumb" data-live></i>${[['iphone', 'iPhone'], ['android', 'Android']].map(([v, l]) => `<button type="button" data-r="kind" data-v="${v}" class="${show === v ? 'on' : ''}" aria-pressed="${show === v}">${l}</button>`).join('')}</span><ol class="rsteps">${list.join('')}</ol>`;
  }
  const VIEW = {
    computer,
    add: () => `${about()}<h4 class="gh">On an iPhone this needs the Home Screen</h4><ol class="rsteps">${addSteps(1).join('')}${step(3, 'Sign in there with a code', small('Your computer shows it: the round button at the top right, then your profile, then Phone reminders.'))}${step(4, 'Tap Turn on reminders, then Allow')}</ol>`,
    none: () => `${about()}<p class="gf">This browser cannot show reminders. Open Schedule in Chrome.</p>`,
    blocked: () => `${about()}<div class="grp"><div class="gr"><span class="gl">Reminder at ${time()}</span><div class="gv">Not allowed</div></div></div><p class="gf">${device.kind === 'iphone' ? 'Open Settings on the iPhone, then Notifications, Schedule, and switch on Allow Notifications.' : 'Tap the sign in front of the address, then Permissions, and allow Notifications.'} Then come back here.</p>`,
    switch: () => here
      ? `${about()}<div class="grp"><label class="gr"><span class="gl">Reminder at ${time()}</span><span class="gv"><span class="sw"><input type="checkbox" checked data-r="off"><i></i></span></span></label><button class="gr act" data-r="test"${busy === 'test' ? ' disabled' : ''}>${busy === 'test' ? 'Sending…' : 'Send one now'}</button></div>`
      : `${about()}<button class="btn ink wide" data-r="on"${busy === 'on' ? ' disabled' : ''}>${busy === 'on' ? 'Turning on…' : 'Turn on reminders'}</button><p class="gf">The phone asks once. Tap Allow.</p>`,
  };
  const list = () => phones.length ? `<h4 class="gh">Your phones</h4><div class="grp">${phones.map(p => `<div class="gr"><span class="gl">${esc(p.label)}${p.id === here ? ' (this one)' : ''}</span><div class="gv"><span class="rsince">Since ${SR.dayLong(p.since)}</span><button class="link" data-r="try" data-id="${esc(p.id)}"${busy === 'try' ? ' disabled' : ''}>Send a test</button><button class="link" data-r="drop" data-id="${esc(p.id)}">Remove</button></div></div>`).join('')}</div>` : '';
  function draw() { const p = place(); Motion.morph(body, VIEW[p]() + (problem ? `<p class="gf rbad" role="alert">${esc(problem)}</p>` : '') + (said ? `<p class="gf" role="status">${esc(said)}</p>` : '') + (p === 'computer' ? list() : '')); requestAnimationFrame(() => Motion.thumbs(body)); }

  async function doing(what, run) { if (busy) return; busy = what; problem = said = ''; draw(); try { await run(); } catch (e) { problem = e.message || 'That did not work. Try again.'; } busy = ''; draw(); strip(); }
  const DO = {
    kind: b => { show = b.dataset.v; draw(); },
    code: () => doing('code', async () => { code = (await cloud.code()).replace(/^(\d{3})(\d{3})$/, '$1 $2'); }),
    on: () => doing('on', async () => {
      if (await device.ask() !== 'granted') throw new Error('The phone did not allow it. Try again and tap Allow.');
      const row = await cloud.save(await device.start(await cloud.key()), NAME[device.kind]); keep(row.id); phones = await cloud.phones(); said = `You will hear from Schedule at ${time()}.`;
    }),
    off: () => doing('off', async () => { await leave(); phones = await cloud.phones().catch(() => phones); }),
    test: () => doing('test', async () => { await cloud.test(here); said = 'Sent. It arrives in a few seconds.'; }),
    try: b => doing('try', async () => { await cloud.test(b.dataset.id); said = 'Sent. It arrives on that phone in a few seconds.'; }),
    drop: b => doing('drop', async () => { await cloud.remove(b.dataset.id); phones = await cloud.phones(); }),
  };
  body.addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (b) DO[b.dataset.r](b); });
  body.addEventListener('change', e => { if (e.target.dataset.r === 'off') DO.off(); if (e.target.id === 'rTime') { Look.set({ remind: e.target.value }); said = `The next one comes at ${time()}.`; draw(); } });
  async function open(from) { problem = said = code = ''; draw(); openOv('#remOv', from); try { phones = await cloud.phones(); draw(); } catch (e) { /* the steps work without the list */ } }

  /* ---------- a line above the schedule, on a phone that could have reminders and does not ---------- */
  const bar = $('#rBar'), LATER = 'sm-reminders-later';
  function strip() { bar.hidden = !(cloud && place() === 'switch' && !here && !localStorage.getItem(LATER)); if (!bar.hidden && !bar.innerHTML) bar.innerHTML = '<p><b>Get a reminder every morning</b><small>What is planned for today, what is late and what may go wrong</small></p><button class="btn sm ink" data-r="open">Turn on</button><button class="round x" data-r="later" aria-label="Not now"></button>'; }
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
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { gateMsg('Enter a valid email.', 'err'); return; } if (token.length < 6) { gateMsg('Enter the code from your computer.', 'err'); return; }
    $('#gCodeGo').disabled = true; gateMsg('Signing in…'); const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' }); $('#gCodeGo').disabled = false;
    if (error) gateMsg('This code does not work. Get a new one on your computer.', 'err'); else gateMsg('');
  };
  $('#gCode').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); $('#gCodeGo').click(); } });
  gate();
  return { open, start, gate, leave, cloud: cloudOf, use(d) { device = { ...device, ...d }; gate(); strip(); } };
})();
