/* The profile on the page, with stand-ins for the page around it: when it asks who somebody is in Notion, whose cards it hides, and what it shows of a picture. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const PR = require('../js/profile-rules.js'), SR = require('../js/schedule-rules.js'), BR = require('../js/buddy-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/profile.js'), 'utf8');
const DAY = 864e5, SPEC = 'spec';

function page({ me = {}, answers = [''], kept = {}, user = { id: 'u1', email: 'you@example.com', user_metadata: { full_name: 'Lim Mei Ling' } } } = {}) {
  const box = new Map(Object.entries(kept)), nodes = {}, asked = [], node = () => ({ classList: { on: new Set(), contains(c) { return this.on.has(c); }, toggle(c, v) { v ? this.on.add(c) : this.on.delete(c); } }, on: {}, addEventListener(k, f) { this.on[k] = f; }, querySelector: () => node(), querySelectorAll: () => [], after() {}, append() {}, innerHTML: '' });
  let look = { me: PR.clean(me) }, drawn = '';
  const ctx = { ProfileRules: PR, BuddyRules: BR, BuddyLines: Object.fromEntries(BR.KINDS.map(k => [k, { name: k, en: k }])), BuddyBodies: { picture: k => k + '.webp' }, SR, Motion: { morph: (el, h) => { drawn = h; }, calm: () => true }, Look: { get: () => look, set: o => { look = { ...look, ...o, me: PR.clean(o.me) }; ctx.Profile.look(); } }, state: { people: [{ id: 'n-1', name: 'yiwen' }, { id: 'n-2', name: 'Boon <b>' }] }, specialist: () => SPEC, canWrite: true, session: user && { user },
    Notion: { whoAmI: async () => { asked.push(1); return answers[Math.min(asked.length, answers.length) - 1]; } }, esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), $: s => nodes[s] = nodes[s] || node(), openOv: id => nodes[id].classList.on.add('show'), closeOv() {}, signOut() {}, toast() {}, MutationObserver: class { constructor(f) { ctx.closed = f; } observe() {} },
    localStorage: { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }, document: { createElement: () => node(), body: { append() {} } } };
  ctx.window = ctx; vm.runInNewContext(code, ctx); return { P: ctx.Profile, ctx, asked, me: () => look.me, drawn: () => drawn, kept: () => JSON.parse(box.get('sm-who') || 'null') };
}

test('Notion knows the address: the person does not have to say who they are', async () => { const p = page({ answers: ['n-1'] }); await p.P.find(); assert.deepEqual([p.me().notion, p.me().how, p.me().only], ['n-1', 'mail', false]); });
test('it does not know it: nothing is chosen, and it is asked again a day later, not before', async () => {
  const p = page({ answers: ['', 'n-1'] }); await p.P.find(); await p.P.find(); assert.equal(p.asked.length, 1); assert.equal(p.me().notion, ''); assert.equal(p.kept().who, 'u1'); assert.doesNotMatch(JSON.stringify(p.kept()), /@/);
  const q = page({ answers: ['n-1'], kept: { 'sm-who': JSON.stringify({ who: 'u1', at: Date.now() - DAY - 1 }) } }); await q.P.find(); assert.equal(q.me().notion, 'n-1'); const other = page({ answers: ['n-1'], kept: { 'sm-who': JSON.stringify({ who: 'u2', at: Date.now() }) } }); await other.P.find(); assert.equal(other.me().notion, 'n-1', 'somebody else asked on this computer');
});
test('no answer is not a no: asked again the next time', async () => { const p = page({ answers: [null, 'n-1'] }); await p.P.find(); assert.equal(p.kept(), null); await p.P.find(); assert.equal(p.me().notion, 'n-1'); });
test('what the person chose stays, also when they chose nobody', async () => { for (const me of [{ notion: 'n-2', how: 'own' }, { notion: '', how: 'own' }]) { const p = page({ me, answers: ['n-1'] }); await p.P.find(); assert.equal(p.asked.length, 0); assert.equal(p.me().notion, me.notion); } });
test('chosen while the answer was on its way: the choice stays', async () => { const p = page({ answers: ['n-1'] }), f = p.P.find(); p.ctx.Look.set({ me: { ...p.me(), notion: 'n-2', how: 'own' } }); await f; assert.deepEqual([p.me().notion, p.me().how], ['n-2', 'own']); });
test('nobody signed in: nothing is asked, and the button at the top stays as it was', async () => { const p = page({ user: null, answers: ['n-1'] }); await p.P.find(); assert.equal(p.asked.length, 0); p.P.look(); assert.ok(!p.ctx.$('#meBtn').classList.contains('has-av')); });

test('Only my work hides the cards of others, and only when it is on', () => {
  const t = people => ({ stage: 'edit', owner: 'outsource', people }), p = page({ me: { notion: 'n-2' } }); assert.equal(p.P.hides(t(['n-1'])), false); p.P.setOnly(true); assert.deepEqual([p.P.hides(t(['n-1'])), p.P.hides(t(['N-2'])), p.P.hides({ stage: 'post', owner: 'personal', people: [] })], [true, false, true]); p.P.setOnly(false); assert.equal(p.P.hides(t(['n-1'])), false);
  const nobody = page(); nobody.P.setOnly(true); assert.equal(nobody.P.only(), false); assert.equal(nobody.P.known(), false);
});
test('names and pictures are only ever text on the page', () => {
  const p = page({ me: { name: '<img src=x>', notion: 'n-2' } }); p.P.show(); assert.doesNotMatch(p.drawn(), /<img src=x>|Boon <b>/); assert.match(p.drawn(), /&lt;img src=x&gt;/); assert.match(p.drawn(), /Boon &lt;b&gt;/); assert.match(p.P.item().html, /you@example\.com/);
  assert.match(p.P.face('b:dog'), /class="av bud"[^>]*><img src="dog\.webp"/); assert.match(p.P.face('https://x.test/a.jpg'), /<b>/);
});
test('the window says what is true: found by email, chosen by hand, nobody chosen, Notion not there yet', () => {
  const say = o => { const p = page(o); if (o.empty) p.ctx.state.people = []; p.P.show(); return p.drawn(); }; assert.match(say({ me: { notion: 'n-1', how: 'mail' } }), /Found by your email/); const own = say({ me: { notion: 'n-1', how: 'own' } }); assert.doesNotMatch(own, /Found by/); assert.match(own, /id="pMine"/);
  const none = say({}); assert.doesNotMatch(none, /id="pMine"/); assert.match(none, /Choose your name once/); assert.match(say({ empty: true }), /Not connected yet/); assert.match(say({ me: { notion: 'gone-id' } }), /<option value="gone-id" selected>/);
});
test('the name of the Google account is there from the start; the buddies are told when something changed', () => {
  const p = page(), said = []; p.ctx.Buddy = { dress: () => said.push('dress'), wish: () => false, on: (e, o) => said.push(e + (o && o.me ? '+name' : '')) }; const shut = () => { p.ctx.$('#proOv').classList.on.delete('show'); p.ctx.closed(); };
  p.P.show(); assert.match(p.drawn(), /value="Lim Mei Ling"/); shut(); assert.deepEqual(said, ['dress'], 'nothing changed'); said.length = 0;
  p.P.show(); p.ctx.Look.set({ me: { ...p.me(), name: 'Yiwen' } }); shut(); assert.deepEqual(said, ['dress', 'hi+name']); said.length = 0;
  p.P.show(); p.ctx.Look.set({ me: { ...p.me(), day: 14, month: 8 } }); shut(); assert.deepEqual(said, ['dress', 'noted']); said.length = 0; p.ctx.closed(); assert.deepEqual(said, []);
});
