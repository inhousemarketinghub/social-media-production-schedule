/* The page that asks before Claude may use Schedule, with stand-ins for the sign-in service: who sees what, and where it goes afterwards. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), code = read('js/claude.js'), CB = 'https://claude.ai/api/mcp/auth_callback';

function page({ id = 'a1', kept = null, session = { access_token: 'tok', user: { email: 'ana@x.test' } }, role = 'editor', access = 'no', ask = role === 'admin' ? 'edit' : 'ask', details = { authorization_id: 'a1', redirect_uri: CB, client: { name: 'Claude' } }, status = 200, framed = false, fails = '' } = {}) {
  const box = { innerHTML: '' }, went = [], asked = [], buttons = {}, tab = { v: kept }, later = [], q = (t, o = {}) => { const x = { select: () => x, eq: () => x, maybeSingle: async () => t === 'sm_allowed_users' ? { data: role ? { role } : null, error: null } : { data: access === 'none' ? null : { access }, error: null } }; return x; };
  const sb = { auth: { getSession: async () => ({ data: { session } }), signOut: async o => { asked.push(['out', o.scope]); return {}; }, signInWithOAuth: async o => { asked.push(['google', o.options.redirectTo, o.options.queryParams.prompt]); return {}; } }, from: q, rpc: async n => { asked.push([n]); return fails === 'ask' ? { error: { message: 'x' } } : { data: ask, error: null }; } };
  const ctx = { document: { getElementById: k => k === 'box' ? box : box.innerHTML.includes(`id="${k}"`) ? buttons[k] = buttons[k] || {} : null }, location: { origin: 'https://me.test', pathname: '/schedule/claude.html', search: id ? '?authorization_id=' + id : '', assign: u => went.push(u) }, sessionStorage: { getItem: () => tab.v, setItem: (k, v) => { tab.v = v; }, removeItem: () => { tab.v = null; } }, supabase: { createClient: () => sb }, SB_URL: 'https://db.test', SB_KEY: 'pub', setTimeout: f => later.push(f), URLSearchParams, URL, console,
    fetch: async (u, i = {}) => { asked.push([i.method || 'GET', u, i.body, i.headers.Authorization]); if (fails === 'consent' && i.method === 'POST') return { ok: false, status: 500, json: async () => ({}) }; return i.method === 'POST' ? { ok: true, json: async () => ({ redirect_url: JSON.parse(i.body).action === 'approve' ? CB + '?code=1' : CB + '?error=access_denied' }) } : { ok: status === 200, status, json: async () => details }; } };
  ctx.window = ctx; ctx.self = ctx; ctx.top = framed ? {} : ctx; vm.runInNewContext(code, ctx); const rest = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };
  return { box, went, asked, tab, rest, press: async k => { const f = buttons[k].onclick; await f(); await rest(); }, wait: () => later.splice(0).forEach(f => f()), text: () => box.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() };
}
const open = async o => { const p = page(o); await p.rest(); return p; };

test('the question: who is signed in, what Claude can and can never do', async () => {
  const p = await open(); assert.match(p.text(), /Let Claude use Schedule\? You are signed in as ana@x\.test\./); for (const t of ['See the schedule and what is due', 'Add contents and change cards', 'Tick what is done', 'Delete anything, or change Settings', 'It starts working once the admin approves you.']) assert.ok(p.text().includes(t), t); assert.deepEqual(p.asked.map(a => a[0]), ['GET'], 'nothing is allowed by only opening it'); assert.equal(p.went.length, 0);
  assert.match((await open({ role: 'admin' })).text(), /You can stop this in Profile at any time\./); assert.doesNotMatch((await open({ role: 'viewer' })).text(), /Add contents|Tick what is done/, 'somebody who only looks is not promised more');
});
test('Allow: asks in Schedule first, then lets Claude in and goes back to it', async () => {
  const p = await open(); await p.press('allow'); assert.deepEqual(p.asked.slice(1).map(a => a[0] === 'POST' ? [a[1], JSON.parse(a[2]).action, a[3]] : a[0]), ['sm_claude_ask', ['https://db.test/auth/v1/oauth/authorizations/a1/consent', 'approve', 'Bearer tok']]); assert.match(p.text(), /Waiting for approval/); assert.equal(p.went.length, 0); p.wait(); assert.deepEqual(p.went, [CB + '?code=1']);
  const me = await open({ role: 'admin' }); await me.press('allow'); assert.match(me.text(), /You are connected/); me.wait(); assert.equal(me.went.length, 1);
});
test('after Allow it says where it goes, and a button goes there at once; only one of the two does', async () => {
  for (const role of ['admin', 'editor']) { const p = await open({ role }); await p.press('allow'); assert.match(p.text(), /Taking you back to Claude/); assert.match(p.box.innerHTML, /id="go"[^>]*>Back to Claude</); await p.press('go'); assert.deepEqual(p.went, [CB + '?code=1']); p.wait(); assert.equal(p.went.length, 1); }
  /* Closed too early, Claude would never hear that it was allowed. */
  const p = await open(); await p.press('allow'); assert.doesNotMatch(p.text(), /close this page/i);
});
test('Cancel tells Claude no, and Schedule nothing', async () => { const p = await open(); await p.press('cancel'); assert.deepEqual(p.went, [CB + '?error=access_denied']); assert.ok(!p.asked.some(a => a[0] === 'sm_claude_ask')); });
test('allowed here before: straight back; but turned down or unlinked since, it asks again', async () => {
  const before = { redirect_url: CB + '?code=2' }, p = await open({ details: before, access: 'edit' }); assert.deepEqual(p.went, [CB + '?code=2']); const q = await open({ details: before, access: 'no' }); assert.deepEqual(q.went, []); assert.match(q.text(), /Let Claude use Schedule/); await q.press('allow'); q.wait(); assert.deepEqual(q.went, [CB + '?code=2']); assert.ok(q.asked.some(a => a[0] === 'sm_claude_ask'));
});
test('an app that is not Claude is never let in, whatever it calls itself', async () => { for (const u of ['https://evil.test/cb', 'https://claude.ai.evil.test/api/mcp/auth_callback', 'https://claude.ai/other', 'http://claude.ai/api/mcp/auth_callback', 'http://localhost:1/callback', 'nonsense']) for (const details of [{ authorization_id: 'a1', redirect_uri: u, client: { name: 'Claude' } }, { redirect_url: u }]) { const p = await open({ details, access: 'edit' }); assert.match(p.text(), /Only Claude/); assert.doesNotMatch(p.box.innerHTML, /id="allow"/); assert.equal(p.went.length, 0); } assert.match((await open({ details: { authorization_id: 'a1', redirect_uri: 'https://claude.com/api/mcp/auth_callback' } })).text(), /Let Claude use/); });
test('not on the list, or taken off it', async () => { for (const role of ['', 'off']) { const p = await open({ role }); assert.match(p.text(), /This account cannot open Schedule You signed in as ana@x\.test, which is not on the access list\. Use another account, or ask the admin to add this one\./); assert.doesNotMatch(p.box.innerHTML, /id="allow"/); } });
test('not signed in: Google, and back to the same question', async () => {
  const p = await open({ session: null }); assert.match(p.text(), /Sign in to Schedule first/); await p.press('google'); assert.deepEqual(p.asked, [['google', 'https://me.test/schedule/claude.html', 'select_account']]); assert.equal(p.tab.v, 'a1'); const back = await open({ id: '', kept: 'a1' }); assert.match(back.text(), /Let Claude use Schedule/);
});
test('nothing to answer, a request that ran out, or something that failed: said in plain words', async () => {
  assert.match((await open({ id: '' })).text(), /Link Claude/); for (const id of ['../x', 'a b']) assert.equal((await open({ id: encodeURIComponent(id) })).asked.length, 0, id); assert.match((await open({ status: 404 })).text(), /has ended/);
  for (const fails of ['ask', 'consent']) { const p = await open({ fails }); await p.press('allow'); assert.match(p.text(), /did not work/); assert.match(p.box.innerHTML, /id="allow"/); p.wait(); assert.equal(p.went.length, 0); }
});
test('inside another page it shows nothing: nobody can be made to press Allow without seeing it', async () => { const p = await open({ framed: true }); assert.equal(p.box.innerHTML, ''); assert.equal(p.asked.length, 0); });
test('an address with something odd in it stays text', async () => { const p = await open({ session: { access_token: 't', user: { email: '<img src=x>@x.test' } } }); assert.doesNotMatch(p.box.innerHTML, /<img src=x>/); });
test('the page: the same project, key, library and version as Schedule itself', () => {
  const h = read('claude.html'), app = read('js/app.js'), main = read('index.html'); for (const k of ['SB_URL', 'SB_KEY']) { const v = app.match(new RegExp(`const ${k} = '([^']+)'`))[1]; assert.ok(h.includes(`${k} = '${v}'`), k); } assert.equal(h.match(/supabase-js@[\d.]+/)[0], main.match(/supabase-js@[\d.]+/)[0]); assert.equal(h.match(/app\.css\?v=(\w+)/)[1], main.match(/app\.css\?v=(\w+)/)[1]); assert.equal(h.match(/claude\.js\?v=(\w+)/)[1], main.match(/app\.js\?v=(\w+)/)[1]);
  const names = [...code.matchAll(/class="(al-[a-z]+)/g)].map(m => m[1]), css = read('css/app.css'); assert.ok(names.length); new Set(names).forEach(n => assert.ok(css.includes('.' + n), n));
});

test('the wrong Google account: another one can be chosen right there, for the same request', async () => {
  const p = await open({ role: '' }); assert.match(p.text(), /press Connect in Claude once more/); await p.press('other'); assert.deepEqual(p.asked.slice(1).map(a => a[0]), ['out', 'google']); assert.equal(p.asked[1][1], 'local', 'only here, not on their other devices'); assert.equal(p.asked[2][2], 'select_account'); assert.equal(p.tab.v, 'a1');
});
test('the sign-in button shows the Google sign and no code', async () => { const p = await open({ session: null }); assert.match(p.box.innerHTML, /id="google"><svg/); assert.doesNotMatch(p.box.innerHTML, /\$\{/); });
