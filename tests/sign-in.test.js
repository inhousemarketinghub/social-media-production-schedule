/* What happens right after signing in, with stand-ins for the page and the database: a bad connection must not sign anyone out. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8'), cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a > 0 && b > a, from); return src.slice(a, b); };
const code = cut('async function catchUp()', "$('#gGoogle').onclick");

function page(answers, { there = true, notion, loads = [true] } = {}) {
  const seen = [], asked = [], timers = new Map(), on = {}; let n = 0, id = 0;
  const q = { select: () => q, eq: () => q, maybeSingle: async () => { const a = answers[Math.min(n++, answers.length - 1)]; if (a === 'throws') throw new Error('Failed to fetch'); return a; } }, ch = { on: () => ch, subscribe: () => ch };
  const ctx = { session: { user: { email: 'A@x.test', id: 'u1' } }, sb: { from: () => q, auth: { signOut: async o => { seen.push('out:' + ((o || {}).scope || 'everywhere')); } }, channel: () => { asked.push('live'); return ch; } }, $: () => ({ hidden: true }), showGate: v => seen.push('gate:' + v), gateMsg: t => seen.push(t), setSync() {}, reload: async () => { const l = loads.length > 1 ? loads.shift() : loads[0]; seen.push(...(l ? [] : ['not loaded'])); return l; }, location: { reload: () => seen.push('page again') }, render: () => seen.push('drawn'), toast() {}, canWrite: false, isAdmin: false, mode: '', Settings: { draw() {}, back() {} },
    renderSoon() {}, Look: { use: async () => there, cloud() {}, pull() {} }, buddy: f => asked.push(f), People: { start: () => asked.push('people'), cloud() {}, load() {} }, Notion: { use: () => notion, cloud() {}, load() {} }, Profile: { look: () => asked.push('picture'), find: () => asked.push('who'), use() {}, cloud() {} }, Insights: { use() {}, cloud() {}, load() {} }, Reminders: { start() {}, cloud() {} }, Invite: { use() {}, cloud() {}, load() {} }, setTimeout: f => { timers.set(++id, f); return id; }, clearTimeout: i => timers.delete(i), addEventListener: (k, f) => { on[k] = f; }, removeEventListener: k => { delete on[k]; }, META: [], console };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const turn = () => new Promise(r => setImmediate(r));
  ctx.sb.auth.getSession = async () => ({ data: { session: ctx.session } });
  return { seen, asked, turn, ctx, wake: async () => { await ctx.catchUp(); }, run: async () => { await ctx.loadAll(); await turn(); }, later: async () => { const l = [...timers.values()]; timers.clear(); l.forEach(f => f()); await turn(); await turn(); }, back: async () => { on.online(); await turn(); await turn(); } };
}
const who = s => !['live', 'people'].includes(s), YES = { data: { role: 'admin' }, error: null }, NO = { data: null, error: null }, DOWN = { data: null, error: { message: 'timeout' } };

test('no answer about the access list: nobody is signed out, and it goes on by itself once the connection is back', async () => {
  for (const down of [DOWN, 'throws']) { const p = page([down, down, YES]); await p.run(); assert.ok(!p.seen.some(s => /^out/.test(s)), p.seen.join()); assert.ok(!p.seen.some(s => /access list/.test(s))); assert.ok(p.seen.some(s => /internet/i.test(s))); await p.later(); assert.ok(!p.seen.includes('drawn')); await p.later(); assert.deepEqual(p.seen.slice(-2), ['gate:false', 'drawn']); }
});
test('the phone or computer comes back online: it tries again at once, and only once', async () => { const p = page([DOWN, YES]); await p.run(); await p.back(); assert.equal(p.seen.filter(s => s === 'drawn').length, 1); await p.later(); assert.equal(p.seen.filter(s => s === 'drawn').length, 1); });
test('not on the access list: signed out here, and only here', async () => { const p = page([NO]); await p.run(); assert.ok(p.seen.includes('out:local')); assert.ok(p.seen.some(s => /access list/.test(s))); assert.ok(!p.seen.includes('drawn')); });
test('on the list: straight in', async () => { const p = page([YES]); await p.run(); assert.deepEqual(p.seen, ['drawn']); });
test('who this is in Notion is asked last: after the account and the people of Notion are known, and not when the account did not answer', async () => {
  let go; const p = page([YES], { notion: new Promise(r => { go = r; }) }); await p.run(); assert.deepEqual(p.asked.filter(who), ['picture', 'start'], 'the picture at once, the buddies do not wait for Notion'); go(); await p.turn(); assert.deepEqual(p.asked.filter(who), ['picture', 'start', 'who']);
  const q = page([YES], { there: false }); await q.run(); assert.deepEqual(q.asked.filter(who), ['picture', 'start']);
});
test('asking for a link without a connection: it does not say that the email is unknown', async () => {
  const link = cut("$('#gSend').onclick", "$('#gEmail').addEventListener"), said = [], nodes = {}, ask = async answer => { const ctx = { $: s => (nodes[s] = nodes[s] || { value: ' A@x.test ' }), gateMsg: t => said.push(t), location: { origin: '', pathname: '' }, sb: { rpc: async () => answer, auth: { signInWithOtp: async () => ({ error: null }) } } }; vm.runInNewContext(link, ctx); await nodes['#gSend'].onclick(); return said.at(-1); };
  assert.match(await ask({ data: null, error: { message: 'timeout' } }), /internet/i); assert.match(await ask({ data: false, error: null }), /access list/); assert.match(await ask({ data: true, error: null }), /Link sent/);
});
test('somebody who was taken off the list is told so and signed out, like one who never was on it', async () => { for (const answer of [NO, { data: { role: 'off' }, error: null }]) { const p = page([answer]); await p.run(); assert.ok(p.seen.some(s => /^out/.test(s)), p.seen.join()); assert.ok(p.seen.some(s => /not on the access list/.test(s)), p.seen.join()); } });

test('signed in, but the schedule did not come: it tries again by itself, and then everything starts, once', async () => {
  const p = page([YES], { loads: [false, false, true] }); await p.run(); assert.ok(!p.asked.includes('live')); assert.ok(p.seen.some(s => /internet/i.test(s)), p.seen.join()); await p.later(); await p.later(); assert.ok(p.seen.includes('drawn')); assert.equal(p.asked.filter(s => s === 'live').length, 1); assert.equal(p.asked.filter(s => s === 'people').length, 1); assert.equal(p.ctx.mode, 'live');
});
test('taken off the list, or made to only look, while the page was open: it shows as soon as the page wakes up', async () => {
  const p = page([YES, NO], { loads: [true, false] }); await p.run(); await p.wake(); assert.ok(p.seen.includes('page again'), 'the old schedule does not stay on the screen');
  const q = page([YES, { data: { role: 'viewer' }, error: null }]); await q.run(); assert.equal(q.ctx.canWrite, true); assert.equal(q.ctx.isAdmin, true); await q.wake(); assert.equal(q.ctx.canWrite, false); assert.equal(q.ctx.isAdmin, false); assert.ok(!q.seen.includes('page again'));
  const r = page([YES, DOWN], { loads: [true, false] }); await r.run(); await r.wake(); assert.ok(!r.seen.includes('page again'), 'no answer is not a no'); assert.equal(r.ctx.canWrite, true);
});

/* ---------- everyone has to be known in Notion ---------- */
function gated(gate, me, role = 'editor') {
  const p = page([{ data: { role }, error: null }]), calls = []; p.ctx.sb.rpc = async name => { calls.push(name); return gate === 'down' ? { data: null, error: { message: 'x' } } : { data: gate, error: null }; };
  p.ctx.sb.functions = { invoke: async (f, o) => { calls.push(f + ':' + o.body.action); return me === 'throws' ? Promise.reject(new Error('away')) : { data: me, error: null }; } }; p.ctx.needLink = admin => p.seen.push('link:' + admin); return Object.assign(p, { calls });
}
const MUST = { role: 'editor', must: true, known: false }, FOUND = { ok: true, person: 'p-1', linked: false }, NOBODY = { ok: true, person: '', linked: false };
test('the rule is off, or Notion knows this account: straight in, and the sync is not asked', async () => {
  for (const g of [{ role: 'editor', must: false, known: false }, { role: 'editor', must: true, known: true }, 'down']) { const p = gated(g, NOBODY); await p.run(); assert.deepEqual(p.seen, ['drawn'], JSON.stringify(g)); assert.deepEqual(p.calls, ['sm_gate']); }
});
test('the rule is on and the database does not know them yet: the sync is asked, and whoever Notion knows goes straight in', async () => {
  const p = gated(MUST, FOUND); await p.run(); assert.deepEqual(p.seen, ['drawn']); assert.deepEqual(p.calls, ['sm_gate', 'notion-sync:me']);
});
test('Notion does not know them: the schedule is not loaded, and the screen to link Notion comes', async () => {
  for (const me of [NOBODY, { ok: true, off: true }, 'throws']) { const p = gated(MUST, me); await p.run(); assert.deepEqual(p.seen, ['link:false']); assert.ok(!p.asked.includes('live') && !p.asked.includes('people'), 'nothing of the schedule is started'); assert.ok(!p.seen.some(s => /^out/.test(s)), 'and nobody is signed out'); }
});
test('an admin Notion does not know gets the same screen, with the schedule loaded behind it so that People can be opened', async () => {
  const p = gated({ role: 'admin', must: true, known: false }, NOBODY, 'admin'); await p.run(); assert.deepEqual(p.seen, ['link:true', 'drawn']); assert.ok(p.asked.includes('people'));
});
test('the welcome card of the tutorial comes before the buddies: they wait until it is answered, and it waits for the Profile that opens by itself; a mistake of the tutorial stops neither', async () => {
  let done, heard; const p = page([YES]); p.ctx.Tutorial = { on: () => false, hello: (there, ready) => { heard = [there, typeof ready.then]; p.asked.push('welcome'); return new Promise(r => { done = r; }); } }; await p.run(); assert.deepEqual(heard, [true, 'function']); assert.deepEqual(p.asked.filter(who), ['picture', 'who', 'welcome'].sort((a, b) => p.asked.indexOf(a) - p.asked.indexOf(b))); assert.ok(!p.asked.includes('start')); done(); await p.turn(); assert.equal(p.asked.at(-1), 'start');
  const q = page([YES]); q.ctx.console = { error() {} }; q.ctx.Tutorial = { on: () => false, hello: async () => { throw new Error('oops'); } }; await q.run(); await q.turn(); assert.ok(q.asked.includes('start')); assert.ok(q.asked.includes('who'));
});
