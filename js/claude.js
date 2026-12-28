/* The page that asks before Claude may use Schedule. Claude sends people here with a request (authorization_id); the sign-in service is told
   Allow or Cancel, and answers with the way back to Claude. Schedule itself is asked first (sm_claude_ask), so a colleague waits for the admin. */
(function () {
  /* Inside another page nobody can see what they allow. */
  if (window.top !== window.self) return;
  const KEEP = 'sm-claude-ask', BACK = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'], $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const YES = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9.5l3.6 3.6 7.4-8"/></svg>', NO = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M5 5l8 8M13 5l-8 8"/></svg>', GOOGLE = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.5 13.3l7.9 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.5 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.5-5.8c-2.1 1.4-4.8 2.3-8.1 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>', CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  /* V: the version this script was loaded with. A picture asked for with it is fetched anew when the page has a new version. */
  const V = typeof document === 'object' && document.currentScript ? new URL(document.currentScript.src).search : '';
  const PAIR = `<div class="al-two"><img src="apple-touch-icon.png${V}" width="64" height="64" alt="Schedule"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-3-3M20 15H5l3 3"/></svg><span class="al-cl">Claude</span></div>`;
  const draw = html => { $('box').innerHTML = html; }, say = (title, text, more = '') => draw(`${PAIR}<h1>${title}</h1><p>${text}</p>${more}`), tab = (f, d) => { try { return f(sessionStorage); } catch (e) { return d; } };
  /* Only Claude's own address, letter by letter: a name can be made up, the address cannot. */
  const toClaude = u => { try { const x = new URL(u); return BACK.includes(x.origin + x.pathname) && !x.username; } catch (e) { return false; } };
  const asked = new URLSearchParams(location.search).get('authorization_id') || tab(s => s.getItem(KEEP)) || '', id = /^[\w-]{1,200}$/.test(asked) ? asked : '';
  if (!id) { say(_t('Nothing to allow here'), _t('Open Schedule, go to your Profile and press Link Claude.'), `<a class="btn wide" href="./">${_t('Open Schedule')}</a>`); return; }

  const sb = supabase.createClient(SB_URL, SB_KEY), door = SB_URL + '/auth/v1/oauth/authorizations/' + id;
  const service = async (token, action) => fetch(door + (action ? '/consent' : ''), { method: action ? 'POST' : 'GET', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, ...(action ? { body: JSON.stringify({ action }) } : {}) });
  const away = () => { say(_t('Schedule could not be reached'), _t('Check your connection, then try again.'), `<button class="btn wide" id="again">${_t('Try again')}</button>`); $('again').onclick = start; }, one = async q => { const { data, error } = await q; if (error) throw error; return data; };

  async function google() { tab(s => s.setItem(KEEP, id)); const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) away(); }
  function signIn() {
    say(_t('Sign in to Schedule first'), _t('Use the Google account that is on the access list.'), `<button class="btn ink wide" id="google">${_t`${GOOGLE}Continue with Google`}</button><p class="al-foot" id="note" role="status"></p>`);
    $('google').onclick = google;
  }
  function question({ token, email, role, back }, wrong = '') {
    const can = [_t('See the schedule and what is due'), ...(role === 'viewer' ? [] : [_t('Add contents and change cards'), _t('Tick what is done')])]; let busy = false;
    draw(`${PAIR}<h1>${_t('Let Claude use Schedule?')}</h1><p>${_t`You are signed in as ${esc(email)}.`}</p><ul class="al-can">${can.map(t => `<li>${YES}${t}</li>`).join('')}<li class="no">${_t`${NO}Delete anything, or change Settings`}</li></ul><button class="btn ink wide" id="allow">${_t('Allow')}</button><button class="btn wide" id="cancel">${_t('Cancel')}</button><p class="al-foot${wrong ? ' err' : ''}" role="status">${wrong || (role === 'admin' ? _t('You can stop this in Profile at any time.') : _t('It starts working once the admin approves you.'))}</p>`);
    const answer = async (action, then) => {
      if (busy) return; busy = true; $('allow').disabled = $('cancel').disabled = true;
      try {
        let access = ''; if (action === 'approve') access = await one(sb.rpc('sm_claude_ask'));
        /* Allowed here before: the sign-in service has its answer already, and only the way back is left. */
        let to = back; if (!to || action === 'deny') { if (back) { location.assign('./'); return; } const r = await service(token, action); if (!r.ok) throw new Error('refused'); to = (await r.json()).redirect_url; } if (!toClaude(to)) throw new Error('not Claude'); tab(s => s.removeItem(KEEP)); then(to, access);
      } catch (e) { question({ token, email, role, back }, _t('That did not work. Try again, or press Connect in Claude once more.')); }
    };
    $('allow').onclick = () => answer('approve', (to, access) => {
      /* Until Claude is reached it does not know that it was allowed, so nobody is told to close this page. */
      let gone = false; const go = () => { if (gone) return; gone = true; location.assign(to); }, on = `<button class="btn ink wide" id="go">${_t('Back to Claude')}</button><p class="al-foot">${_t('Taking you back to Claude…')}</p>`;
      draw((access === 'ask' ? `<div class="al-big wait">${CLOCK}</div><h1>${_t('Waiting for approval')}</h1><p>${_t('The admin has been told. Claude starts working as soon as you are approved.')}</p>` : `<div class="al-big">${YES}</div><h1>${_t('You are connected')}</h1><p>${_t('Ask Claude what is due this week. You can stop this in Profile at any time.')}</p>`) + on); $('go').onclick = go;
      setTimeout(go, 4000);
    });
    $('cancel').onclick = () => answer('deny', to => location.assign(to));
  }
  async function start() {
    try {
      const { data: { session } } = await sb.auth.getSession(); if (!session) { signIn(); return; }
      const token = session.access_token, email = String(session.user.email || '').toLowerCase(), r = await service(token);
      if (!r.ok) { if (r.status >= 500 || r.status === 429) away(); else { tab(s => s.removeItem(KEEP)); say(_t('This request has ended'), _t('Press Connect in Claude once more.')); } return; }
      const d = await r.json(), back = d.authorization_id ? '' : d.redirect_url; if (!toClaude(back || d.redirect_uri)) { say(_t('Only Claude can connect here'), _t('Another app asked to use Schedule. Nothing was allowed.')); return; }
      const [me, own] = await Promise.all([one(sb.from('sm_allowed_users').select('role').eq('email', email).maybeSingle()), one(sb.from('sm_claude_access').select('access').eq('email', email).maybeSingle())]);
      if (!me || !['admin', 'editor', 'viewer'].includes(me.role)) {
        say(_t('This account cannot open Schedule'), _t`You signed in as ${esc(email)}, which is not on the access list. Use another account, or ask the admin to add this one.`, `<button class="btn ink wide" id="other">${_t('Use another account')}</button><p class="al-foot" role="status">${_t('If Claude is still not connected after that, press Connect in Claude once more.')}</p>`);
        $('other').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); google(); }; return;
      }
      if (back && own && own.access !== 'no') { tab(s => s.removeItem(KEEP)); location.assign(back); return; }
      question({ token, email, role: me.role, back });
    } catch (e) { away(); }
  }
  start();
})();
