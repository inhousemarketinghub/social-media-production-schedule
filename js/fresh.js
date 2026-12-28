/* A new version was released while this page stayed open: a small bar at the foot of the page says so and offers to load it. It never loads it by itself, somebody may be in
   the middle of something. The version is the one every address of the page carries (tools/set-version.mjs), so a release needs nothing more than it did. Loaded last.
   In the page this is window.Fresh; the first part is pure, so Node can test it. Lead Gen OS has the same bar (components/update/*). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else { root.Fresh = make(); root.Fresh.start(); } })(globalThis, function () {
  const EVERY = 5 * 60000, LEAST = 60000, LATER = 60 * 60000;
  /* What the page that is live now was released as; 0 = that cannot be told (an error page, the sign-in of a hotel network). */
  const versionOf = html => Number((String(html).match(/src="js\/app\.js\?v=(\d+)"/) || [])[1]) || 0;
  /* Only a higher number is news: a server further away may still hand out an older page for a moment. hid: { v, at }, the version that was put off, and when. */
  const news = (mine, live, hid, now) => live > mine && !(hid && hid.v === live && now - hid.at < LATER);

  let mine = 0, live = 0, hid = null, asked = 0, bar = null, typed = null, sure = false;
  /* Something was written on the page and is still there. What stands in a sheet cannot be reached from here: the sheet lies over the bar. */
  const writing = () => !!typed && typed.isConnected && !!(typed.isContentEditable ? typed.textContent : typed.value).trim();
  async function load(b) {
    if (writing() && !sure) { sure = true; draw(); return; }
    /* What is still on its way to the database gets there first. */
    b.disabled = true; try { await saveQueue; } catch (e) { /* it has said so itself */ } location.reload();
  }
  function draw() {
    const on = news(mine, live, hid, Date.now()); document.body.classList.toggle('has-fresh', on); if (!on) { if (bar) bar.classList.remove('show'); sure = false; return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'fresh'; bar.setAttribute('role', 'status'); document.body.append(bar); }
    bar.innerHTML = `<span></span><button type="button"></button><button type="button" class="fx"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg></button>`;
    const [text, go, x] = bar.children; text.textContent = sure ? _t('What you typed on this page may be lost.') : _t('New version available'); go.textContent = sure ? _t('Refresh anyway') : _t('Refresh'); x.setAttribute('aria-label', _t('Remind me later')); x.title = _t('Remind me later');
    go.onclick = () => load(go); x.onclick = () => { hid = { v: live, at: Date.now() }; draw(); }; requestAnimationFrame(() => bar.classList.add('show'));
  }
  async function look() {
    if (document.hidden || Date.now() - asked < LEAST) return; asked = Date.now();
    try { const r = await fetch('index.html', { cache: 'no-store' }); if (!r.ok) return; live = Math.max(live, versionOf(await r.text())); } catch (e) { return; /* no connection: next time */ }
    if (!sure) draw();
  }
  function start() {
    const own = document.querySelector('script[src^="js/app.js"]'); mine = own ? Number(new URL(own.src).searchParams.get('v')) || 0 : 0; if (!mine) return; asked = Date.now();
    setInterval(look, EVERY); document.addEventListener('visibilitychange', look); addEventListener('focus', look); addEventListener('online', look);
    document.addEventListener('input', e => { const t = e.target; if (t.matches && t.matches('textarea,[contenteditable],input:not([type]),input[type=text]')) typed = t; }, true);
  }
  return { versionOf, news, start, look, LATER };
});
