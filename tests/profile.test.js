/* The profile on the page, with stand-ins for the page around it: when it asks who somebody is in Notion, whose cards it hides, and what it shows of a picture.
   It is a page of Settings (js/settings.js): openSettings and Settings.go stand in for that window, and show the page the way it does. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const PR = require('../js/profile-rules.js'), SR = require('../js/schedule-rules.js'), BR = require('../js/buddy-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/profile.js'), 'utf8');
const DAY = 864e5, SPEC = 'spec';

function page({ me = {}, answers = [''], kept = {}, left = null, url = '', claude = 'no', user = { id: 'u1', email: 'you@example.com', user_metadata: { full_name: 'Lim Mei Ling' } } } = {}) {
  const box = new Map(Object.entries(kept)), nodes = {}, asked = [], node = () => ({ classList: { on: new Set(), contains(c) { return this.on.has(c); }, toggle(c, v) { v ? this.on.add(c) : this.on.delete(c); } }, on: {}, addEventListener(k, f) { this.on[k] = f; }, querySelector: () => node(), querySelectorAll: () => [], after() {}, append() {}, innerHTML: '' });
  let look = { me: PR.clean(me) }, drawn = '', draws = 0; const did = [], went = [], tab = { v: left }, cl = { now: claude, down: false }, gcal = { shown: false, google: '', landing: false };
  const ctx = { ProfileRules: PR, BuddyRules: BR, BuddyLines: Object.fromEntries(BR.KINDS.map(k => [k, { name: k, en: k }])), BuddyBodies: { picture: k => k + '.webp' }, SR, Motion: { morph: (el, h) => { drawn = h; draws++; }, calm: () => true }, Look: { get: () => look, set: o => { look = { ...look, ...o, me: PR.clean(o.me) }; ctx.Profile.look(); } }, state: { people: [{ id: 'n-1', name: 'yiwen' }, { id: 'n-2', name: 'Boon <b>' }] }, specialist: () => SPEC, canWrite: true, session: user && { user },
    Invite: { strays: () => gcal.strays || [], state: () => gcal, link: () => did.push('to Google'), unlink: () => did.push('unlink Google') }, Notion: { whoAmI: async () => { asked.push(1); return ((a) => typeof a === 'string' ? { person: a, linked: false } : a)(answers[Math.min(asked.length, answers.length) - 1]); } }, People: { can: () => false, claude: () => cl.now, leave: async () => { did.push('leave'); if (cl.down) return false; cl.now = 'no'; return true; } }, sessionStorage: { getItem: () => tab.v, setItem: (k, v) => { tab.v = v; }, removeItem: () => { tab.v = null; } }, location: { hash: url.includes('#') ? url.slice(url.indexOf('#')) : '', search: url.split('#')[0], pathname: '/schedule/' }, history: { replaceState: (a, b, to) => did.push('address ' + to) }, URLSearchParams, esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), $: s => nodes[s] = nodes[s] || node(), openSettings: (from, where) => { went.push('open ' + where); ctx.Profile.page(); ctx.$('#setOv').classList.on.add('show'); }, Settings: { go: where => { went.push('go ' + where); ctx.Profile.page(); } }, closeOv: id => did.push('close ' + id), signOut: () => did.push('out'), toast: t => did.push(t), MutationObserver: class { constructor(f) { ctx.closed = f; } observe() {} },
    localStorage: { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) }, document: { createElement: () => node(), body: { append() {} } } };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const links = { down: false, claude: 'https://claude.ai/x?connectorName=Schedule', link: async () => { did.push('to Notion'); if (links.down) throw new Error('off'); }, unlink: async () => { did.push('unlink'); if (links.down) throw new Error('off'); } }; ctx.Profile.use(links);
  const press = async p => { nodes['#proBody'].on.click({ target: { closest: () => ({ dataset: { p } }) } }); for (let i = 0; i < 4; i++) await new Promise(r => setImmediate(r)); };
  return { gcal, P: ctx.Profile, ctx, nodes, asked, did, went, draws: () => draws, tab, cl, links, press, me: () => look.me, drawn: () => drawn, kept: () => JSON.parse(box.get('sm-who') || 'null') };
}

test('the address of the sign-in says who somebody is: nobody chooses', async () => { const p = page({ answers: ['n-1'] }); await p.P.find(); assert.deepEqual([p.me().notion, p.me().only], ['n-1', false]); p.P.show(); assert.match(p.drawn(), /You in Notion<\/span><div class="gv"><span class="pr-ro">Yiwen</); assert.doesNotMatch(p.drawn(), /pWho|Boon/); });
test('not known: nothing is shown as known, and it is asked again a day later, not before', async () => {
  const p = page({ answers: ['', 'n-1'] }); await p.P.find(); await p.P.find(); assert.equal(p.asked.length, 1); assert.equal(p.me().notion, ''); assert.equal(p.kept().who, 'u1'); assert.doesNotMatch(JSON.stringify(p.kept()), /@/);
  const q = page({ answers: ['n-1'], kept: { 'sm-who': JSON.stringify({ who: 'u1', at: Date.now() - DAY - 1, is: '' }) } }); await q.P.find(); assert.equal(q.me().notion, 'n-1'); const other = page({ answers: ['n-1'], kept: { 'sm-who': JSON.stringify({ who: 'u2', at: Date.now(), is: '' }) } }); await other.P.find(); assert.equal(other.me().notion, 'n-1', 'somebody else asked on this computer');
});
test('somebody who opens the window without being known is looked up again, without waiting a day', async () => { const p = page({ answers: ['', 'n-1'] }); await p.P.find(); p.P.show(); await new Promise(r => setImmediate(r)); assert.equal(p.me().notion, 'n-1'); p.P.show(); await new Promise(r => setImmediate(r)); assert.equal(p.asked.length, 2); });
test('known: once a day is enough, and what Notion says then counts, also when it is somebody else or nobody', async () => {
  const p = page({ answers: ['n-1'] }); await p.P.find(); await p.P.find(); assert.equal(p.asked.length, 1);
  for (const [is, now] of [['n-2', 'n-1'], ['n-2', '']]) { const q = page({ me: { notion: is, only: true }, answers: [now], kept: { 'sm-who': JSON.stringify({ who: 'u1', at: Date.now() - DAY - 1, is }) } }); await q.P.find(); assert.deepEqual([q.me().notion, q.me().only], [now, !!now]); }
});
test('a name that was once chosen by hand does not stay: the address counts', async () => { const p = page({ me: { notion: 'n-2', how: 'own' }, answers: ['n-1'], kept: { 'sm-who': JSON.stringify({ who: 'u1', at: Date.now() }) } }); await p.P.find(); assert.equal(p.me().notion, 'n-1'); assert.ok(!('how' in p.me())); });
test('no answer is not a no: what was known stays, and it is asked again the next time', async () => {
  const p = page({ answers: [null, 'n-1'] }); await p.P.find(); assert.equal(p.kept(), null); await p.P.find(); assert.equal(p.me().notion, 'n-1'); const q = page({ me: { notion: 'n-2' }, answers: [null] }); await q.P.find(); assert.equal(q.me().notion, 'n-2');
});
test('nobody signed in: nothing is asked, and the button at the top stays as it was', async () => { const p = page({ user: null, answers: ['n-1'] }); await p.P.find(); assert.equal(p.asked.length, 0); p.P.look(); assert.ok(!p.ctx.$('#meBtn').classList.contains('has-av')); });

test('Only my work hides the cards of others, and only when it is on', () => {
  const t = people => ({ stage: 'edit', owner: 'outsource', people }), p = page({ me: { notion: 'n-2' } }); assert.equal(p.P.hides(t(['n-1'])), false); p.P.setOnly(true); assert.deepEqual([p.P.hides(t(['n-1'])), p.P.hides(t(['N-2'])), p.P.hides({ stage: 'post', owner: 'personal', people: [] })], [true, false, true]); p.P.setOnly(false); assert.equal(p.P.hides(t(['n-1'])), false);
  const nobody = page(); nobody.P.setOnly(true); assert.equal(nobody.P.only(), false); assert.equal(nobody.P.known(), false);
});
test('names and pictures are only ever text on the page', () => {
  const p = page({ me: { name: '<img src=x>', notion: 'n-2' } }); p.P.show(); assert.doesNotMatch(p.drawn(), /<img src=x>|Boon <b>/); assert.match(p.drawn(), /&lt;img src=x&gt;/); assert.match(p.drawn(), /Boon &lt;b&gt;/); assert.match(p.P.item().html, /you@example\.com/);
  assert.match(p.P.face('b:dog'), /class="av bud"[^>]*><img src="dog\.webp"/); assert.match(p.P.face('https://x.test/a.jpg'), /<b>/);
});
const turn = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setImmediate(r)); }, IS = (person, linked = true) => ({ person, linked });
test('the window says what is true: known by the address, not known, no answer, Notion not there yet', async () => {
  const say = async o => { const p = page(o); if (o.empty) p.ctx.state.people = []; p.P.show(); await turn(); return p.drawn(); };
  const known = await say({ me: { notion: 'n-1' }, answers: ['n-1'] }); assert.match(known, /You in Notion/); assert.match(known, /id="pMine"/); assert.doesNotMatch(known, />Link Notion|Unlink Notion/, 'nothing was linked, so there is nothing to unlink');
  const none = await say({}); assert.match(none, />Link Notion</); assert.match(none, /Your Notion email can be a different one\./); assert.doesNotMatch(none, /Not found|pMine|You in Notion/);
  assert.match(await say({ answers: [null] }), /No answer/); const empty = await say({ empty: true }); assert.match(empty, /Not connected yet/); assert.doesNotMatch(empty, /Link Notion/);
});
test('Link Notion opens Notion itself; it did not open: that is said, and nothing waits for an answer', async () => {
  const p = page(); p.P.show(); await turn(); await p.press('link'); assert.deepEqual(p.did, ['to Notion']); assert.ok(p.tab.v, 'this tab remembers that it left for Notion');
  p.did.length = 0; p.links.down = true; await p.press('link'); assert.deepEqual(p.did, ['to Notion', 'Could not open Notion. Try again in a moment.']); assert.equal(p.tab.v, null);
});
test('back from Notion: the window opens by itself, says that it is linked, and shows the person', async () => {
  const p = page({ left: '1', answers: [IS('n-1')], kept: { 'sm-who': JSON.stringify({ who: 'u1', at: Date.now(), is: '' }) } }); p.P.back(); assert.equal(p.tab.v, null); assert.ok(!p.did.length, 'the address is left for the sign-in to read'); await p.P.find(); await turn();
  assert.ok(p.ctx.$('#setOv').classList.contains('show')); assert.deepEqual(p.went, ['open profile'], 'Settings, on the profile'); assert.deepEqual(p.did, ['Notion is linked.']); assert.equal(p.me().notion, 'n-1'); assert.match(p.drawn(), /Yiwen/); assert.match(p.drawn(), />Unlink Notion</); assert.equal(p.asked.length, 1); assert.equal(p.kept().linked, true); assert.doesNotMatch(JSON.stringify(p.kept()), /@/);
});
test('Cancel at Notion is not a sign-out here: the error is taken out of the address before the sign-in reads it', async () => {
  for (const [url, say] of [['?error=access_denied#error=access_denied&error_description=x', 'Notion was not linked.'], ['#error=server_error&error_code=identity_already_exists', 'This Notion account is linked to somebody else here.']]) { const p = page({ left: '1', url }); p.P.back(); assert.deepEqual(p.did, ['address /schedule/']); await p.P.find(); await turn(); assert.equal(p.did[1], say); assert.match(p.drawn(), />Link Notion</); }
  const other = page({ url: '#error=access_denied' }); other.P.back(); assert.deepEqual(other.did, [], 'an error of another sign-in is not ours');
});
test('linked, but on no content yet: said in plain words, and asked again when the window opens', async () => {
  const p = page({ answers: [IS(''), IS('n-2')] }); await p.P.find(); p.P.show(); assert.match(p.drawn(), /Your Notion is linked\. Your name is not on any content yet\./); assert.match(p.drawn(), />Unlink Notion</); assert.doesNotMatch(p.drawn(), />Link Notion</); await turn(); assert.equal(p.me().notion, 'n-2');
});
test('Unlink forgets the person and Only my work; when it fails nothing changes', async () => {
  const p = page({ me: { notion: 'n-1', only: true }, answers: [IS('n-1'), ''] }); await p.P.find(); p.links.down = true; p.P.show(); await p.press('unlink'); assert.equal(p.me().notion, 'n-1'); assert.match(p.did.pop(), /Could not unlink/); p.links.down = false; p.did.length = 0;
  await p.press('unlink'); assert.deepEqual(p.did, ['unlink', 'Notion is not linked any more.']); assert.deepEqual([p.me().notion, p.me().only], ['', false]); assert.match(p.drawn(), />Link Notion</);
});
test('another Notion account: everybody who is known has a way to change it', async () => {
  const p = page({ answers: ['n-1', IS('n-2')] }); await p.P.find(); p.P.show(); assert.match(p.drawn(), /data-p="link"[\s\S]*>Use another Notion account</); assert.match(p.drawn(), /the email you signed in with/); await p.press('link'); assert.deepEqual(p.did, ['to Notion']);
  p.P.back(); await p.P.find(); await turn(); assert.equal(p.me().notion, 'n-2'); assert.match(p.drawn(), />Unlink Notion</); assert.doesNotMatch(p.drawn(), /Use another|signed in with/);
});
test('it is not known whether somebody linked their account: that is asked before a button is shown', async () => {
  const old = { 'sm-who': JSON.stringify({ who: 'u1', at: Date.now(), is: 'n-1' }) }, p = page({ me: { notion: 'n-1' }, kept: old, answers: [IS('n-1')] }); p.P.show(); assert.doesNotMatch(p.drawn(), /Unlink Notion|Use another/); await turn(); assert.equal(p.asked.length, 1); assert.match(p.drawn(), />Unlink Notion</);
  const q = page({ me: { notion: 'n-1' }, kept: old, answers: [null] }); q.P.show(); await turn(); assert.match(q.drawn(), /Yiwen[\s\S]*Notion did not answer/); assert.equal(q.me().notion, 'n-1');
  const r = page({ me: { notion: 'n-1' }, kept: { 'sm-who': JSON.stringify({ who: 'u1', at: Date.now(), is: 'n-1', linked: true }) } }); r.P.show(); assert.match(r.drawn(), />Unlink Notion</, 'known from before: there at once'); await turn(); assert.equal(r.asked.length, 0);
});
test('after Unlink the old answer is gone too, also when Notion does not answer next', async () => {
  const p = page({ answers: [IS('n-1'), null] }); await p.P.find(); p.P.show(); await p.press('unlink'); assert.equal(p.kept(), null); assert.doesNotMatch(p.drawn(), /Unlink Notion|Your Notion is linked/);
});
test('Claude in the profile: a link to Claude itself, waiting, connected; Unlink ends it', async () => {
  const see = claude => { const p = page({ claude }); p.P.show(); return p; }; const no = see('no').drawn(); assert.match(no, /<a [^>]*href="https:\/\/claude\.ai\/x\?connectorName=Schedule"[^>]*target="_blank"[^>]*rel="noopener"/); assert.match(no, />Link Claude</); assert.doesNotMatch(no, /Unlink Claude/);
  assert.match(see('ask').drawn(), /Waiting for approval[\s\S]*Unlink Claude/); const p = see('edit'); assert.match(p.drawn(), /Connected[\s\S]*Unlink Claude/); assert.doesNotMatch(p.drawn(), />Link Claude</);
  p.cl.down = true; await p.press('cut'); assert.match(p.did.pop(), /Could not unlink/); p.cl.down = false; await p.press('cut'); assert.equal(p.did.pop(), 'Claude is not linked any more.'); const out = page({ user: null }); out.P.show(); assert.doesNotMatch(out.drawn(), /Link Claude/);
});
test('the name of the Google account is there from the start; the buddies are told when something changed', () => {
  const p = page(), said = []; p.ctx.Buddy = { dress: () => said.push('dress'), wish: () => false, on: (e, o) => said.push(e + (o && o.me ? '+name' : '')) }; const shut = () => { p.ctx.$('#setOv').classList.on.delete('show'); p.ctx.closed(); };
  p.P.show(); assert.match(p.drawn(), /value="Lim Mei Ling"/); shut(); assert.deepEqual(said, ['dress'], 'nothing changed'); said.length = 0;
  p.P.show(); p.ctx.Look.set({ me: { ...p.me(), name: 'Yiwen' } }); shut(); assert.deepEqual(said, ['dress', 'hi+name']); said.length = 0;
  p.P.show(); p.ctx.Look.set({ me: { ...p.me(), day: 14, month: 8 } }); shut(); assert.deepEqual(said, ['dress', 'noted']); said.length = 0; p.ctx.closed(); assert.deepEqual(said, []);
});
test('Google Calendar in the profile: a link to press, whose calendar it is once linked, and nothing while it is not switched on', async () => {
  const p = page(); p.P.show(); assert.doesNotMatch(p.drawn(), /Google Calendar/); p.gcal.shown = true; p.P.look(); assert.match(p.drawn(), /data-p="cal".*Link Google Calendar</); await p.press('cal'); assert.equal(p.did.at(-1), 'to Google');
  p.gcal.landing = true; p.P.look(); assert.match(p.drawn(), /Checking…/); Object.assign(p.gcal, { landing: false, google: 'mei<b>@gmail.com' }); p.P.look(); assert.match(p.drawn(), /mei&lt;b&gt;@gmail\.com/); assert.match(p.drawn(), /Unlink Google Calendar/); assert.doesNotMatch(p.drawn(), /data-p="stray"/); p.gcal.strays = [{ id: 'abc123', title: '<i>Shoot', day: '2026-12-24' }]; p.P.look(); assert.match(p.drawn(), /&lt;i&gt;Shoot.*Thu 24 Dec.*data-p="stray" data-v="abc123".*not in Schedule any more/s); await p.press('uncal'); assert.equal(p.did.at(-1), 'unlink Google');
});

/* ---------- a page of Settings ---------- */
test('the profile is a page of Settings, the one place where it is changed: the menu opens Settings on it, and a Settings that is open turns to it', () => {
  const p = page(); p.P.show('the button'); assert.deepEqual(p.went, ['open profile']); assert.ok(p.ctx.$('#setOv').classList.contains('show')); assert.match(p.drawn(), /id="pName"/); assert.match(p.drawn(), /id="pDay"/); assert.match(p.drawn(), /data-p="pic"/);
  p.P.show(); assert.deepEqual(p.went, ['open profile', 'go profile'], 'no second window'); assert.ok(!('#proOv' in p.nodes), 'the window of its own is gone');
});
test('the page is drawn again when something of the profile changes, and only while it is the page in front', () => {
  const p = page(), rename = n => p.ctx.Look.set({ me: { ...p.me(), name: n } }); p.P.show(); let n = p.draws(); rename('Boon'); assert.equal(p.draws(), n + 1); assert.match(p.drawn(), /value="Boon"/);
  p.ctx.$('#proBody').hidden = true; n = p.draws(); rename('Chen'); assert.equal(p.draws(), n, 'another page of Settings is in front'); p.ctx.$('#proBody').hidden = false; rename('Dev'); assert.equal(p.draws(), n + 1);
  p.ctx.$('#setOv').classList.on.delete('show'); n = p.draws(); rename('Eve'); assert.equal(p.draws(), n, 'Settings is closed');
});
test('the buddies answer once Settings is gone, not when only the page was left; two visits in one window are one', () => {
  const p = page(), said = []; p.ctx.Buddy = { dress: () => said.push('dress'), wish: () => false, on: (e, o) => said.push(e + (o && o.me ? '+name' : '')) };
  p.P.show(); p.ctx.Look.set({ me: { ...p.me(), name: 'Yiwen' } }); p.ctx.$('#proBody').hidden = true; p.ctx.closed(); assert.deepEqual(said, [], 'back on the list: the window is still there');
  p.ctx.$('#proBody').hidden = false; p.P.page(); p.ctx.$('#setOv').classList.on.delete('show'); p.ctx.closed(); assert.deepEqual(said, ['dress', 'hi+name'], 'what changed since the first visit'); said.length = 0;
  /* Settings opened and closed without the profile: nothing to answer. */
  p.ctx.$('#setOv').classList.on.add('show'); p.ctx.closed(); p.ctx.$('#setOv').classList.on.delete('show'); p.ctx.closed(); assert.deepEqual(said, []);
});
test('Sign out on the page closes Settings and signs out', async () => { const p = page(); p.P.show(); assert.match(p.drawn(), /data-p="out"[\s\S]*Sign out/); await p.press('out'); assert.deepEqual(p.did, ['close #setOv', 'out']); });
test('the list of Settings shows the name, as text', () => { assert.equal(page().P.glance(), 'Lim Mei Ling'); assert.equal(page({ me: { name: 'A<b>' } }).P.glance(), 'A&lt;b&gt;'); assert.equal(page({ user: { id: 'u1', email: 'x@example.com', user_metadata: {} } }).P.glance(), ''); });

/* ---------- the phone reminders and the year of birth ---------- */
test('the phone reminders are opened from the profile, where everything of one person is', async () => {
  const p = page(); p.ctx.Reminders = { open: from => p.did.push('reminders') }; p.P.show(); assert.match(p.drawn(), /<button type="button" class="gr act pr-lk" data-p="phone">[\s\S]*?<span>Phone reminders<\/span><\/button>/); await p.press('phone'); assert.deepEqual(p.did, ['reminders']);
});
test('the birthday can have its year: Day, Month, Year, and the year is not needed', () => {
  const p = page({ me: { day: 14, month: 8, year: 1996 } }); p.P.show(); const h = p.drawn(); assert.match(h, /id="pDay"[\s\S]*id="pMon"[\s\S]*<select id="pYear" aria-label="Year"><option value="0">Year<\/option>/); assert.match(h, /<option value="1996" selected>1996<\/option>/);
  const q = page({ me: { day: 14, month: 8 } }); q.P.show(); assert.match(q.drawn(), /<option value="0" selected>Year<\/option>/);
});
