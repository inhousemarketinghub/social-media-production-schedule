/* My view, kept with the account: what is used after signing in, and that nothing chosen gets lost on the way. Run with stand-ins for the page and the database. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const LR = require('../js/look-rules.js'), SR = require('../js/schedule-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/look.js'), 'utf8'), plain = v => JSON.parse(JSON.stringify(v));
const turn = () => new Promise(r => setImmediate(r));

function page(kept, broken) {
  const box = new Map(kept === undefined ? [] : [['sm-look', typeof kept === 'string' ? kept : JSON.stringify(kept)]]), timers = [], said = [], water = [], root = { dataset: {} }; let drawn = 0;
  const ctx = { LookRules: LR, ScheduleRules: SR, Sea: { use: (w, moves, tempo) => { water.push([!!w, moves]); ctx.tempo = tempo; }, html: () => '', wake() {} }, Motion: { morph() {}, thumbs() {} }, Settings: { page: () => 'buddy', draw() {} }, toast: t => said.push(t), render: () => { drawn++; }, setTimeout: f => timers.push(f), clearTimeout: n => { timers[n - 1] = null; },
    document: { documentElement: root, head: { appendChild: n => n }, createElement: () => ({}), querySelector: () => null }, localStorage: { getItem: k => { if (broken) throw new Error('private'); return box.get(k) ?? null; }, setItem: (k, v) => { if (broken) throw new Error('private'); box.set(k, v); } } };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const L = ctx.Look;
  return { L, ctx, said, water, root, drawn: () => drawn, weeks: () => L.get().weeks, kept: () => JSON.parse(box.get('sm-look')), wait: async () => { timers.splice(0).forEach(f => f && f()); await turn(); await turn(); } };
}
/* The account's row in the database. */
const cloud = (value = null, o = {}) => { const c = { value, at: '2026-12-01T00:00:00+00:00', saves: 0, down: false, load: async () => { if (c.down) throw new Error('offline'); if (o.gate) await o.gate; return c.value && { value: plain(c.value), at: c.at }; }, save: async (v, at) => { c.saves++; if (c.down) throw new Error('offline'); if (c.slow) await c.slow; c.value = plain(v); c.at = at; } }; return c; };

test('a new person gets the defaults and nothing is written for them', async () => { const p = page(), c = cloud(); await p.L.use(c, 'a'); await p.wait(); assert.deepEqual(plain(p.L.get()), LR.DEFAULT); assert.equal(c.saves, 0); });
test('what the account has comes to a new device', async () => { const p = page(), c = cloud({ weeks: 4, type: { reels: '#123456' } }); await p.L.use(c, 'a'); assert.equal(p.weeks(), 4); assert.equal(p.L.get().type.reels, '#123456'); assert.equal(p.drawn(), 1); });
test('it is there before the database answers, on the device where it was used last', () => assert.equal(page({ who: 'a', look: { weeks: 3 } }).weeks(), 3));
test('someone else on the same computer does not get the view of the one before', async () => {
  const p = page({ who: 'a', look: { weeks: 3 } }); await p.L.use(cloud(), 'b'); assert.equal(p.weeks(), 0); const q = page({ who: 'a', saved: false, look: { weeks: 3 } }), c = cloud(); c.down = true; await q.L.use(c, 'b'); assert.equal(q.weeks(), 0, 'also without a connection'); await q.wait(); assert.equal(c.saves, 0);
});
test('a change is saved a moment later, several quick ones once', async () => { const p = page(), c = cloud(); await p.L.use(c, 'a'); p.L.set({ weeks: 2 }); p.L.set({ weeks: 5 }); assert.equal(c.saves, 0); await p.wait(); assert.deepEqual([c.saves, c.value.weeks], [1, 5]); assert.deepEqual([p.kept().who, p.kept().saved], ['a', true]); });
test('a change while the database is still answering is newer than the answer', async () => {
  let go; const p = page(), c = cloud({ weeks: 4 }, { gate: new Promise(r => { go = r; }) }), used = p.L.use(c, 'a'); p.L.set({ weeks: 2 }); go(); await used; await p.wait(); assert.equal(p.weeks(), 2); assert.equal(c.value.weeks, 2);
});
test('no connection: the change stays on this device, is said once, and is saved the next time', async () => {
  const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.down = true; p.L.set({ weeks: 2 }); await p.wait(); p.L.set({ weeks: 3 }); await p.wait(); assert.equal(p.said.length, 1); assert.equal(p.kept().saved, false);
  c.down = false; const next = page(p.kept()); await next.L.use(c, 'a'); await next.wait(); assert.deepEqual([next.weeks(), c.value.weeks], [3, 3]);
});
test('a change that waited without a connection gives way to a newer one from another device, and wins over an older one', async () => {
  const start = async () => { const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.down = true; p.L.set({ weeks: 2 }); await p.wait(); c.down = false; return { p, c }; };
  const a = await start(); a.c.value = { weeks: 6 }; a.c.at = new Date(Date.now() + 60000).toISOString(); a.c.saves = 0; await a.p.L.pull(); await a.p.wait(); assert.deepEqual([a.p.weeks(), a.c.value.weeks, a.c.saves, a.p.kept().saved], [6, 6, 0, true]);
  const b = await start(); b.c.value = { weeks: 6 }; b.c.at = new Date(Date.now() - 60000).toISOString(); await b.p.L.pull(); await b.p.wait(); assert.deepEqual([b.p.weeks(), b.c.value.weeks], [2, 2]); assert.ok(Date.now() - Date.parse(b.c.at) < 5000, 'the time it was chosen');
});
test('two devices changed different things: both stay', async () => {
  const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.value = { weeks: 4, me: { name: 'Yiwen', day: 14, month: 8 } }; c.at = new Date(Date.now() + 60000).toISOString(); p.L.set({ by: 'stage' }); await p.wait();
  assert.deepEqual([c.value.by, c.value.weeks, c.value.me.name, p.L.get().me.day, p.L.get().by], ['stage', 4, 'Yiwen', 14, 'stage']); assert.ok(Date.parse(c.at) >= Date.now() - 5000);
});
test('snacks eaten on two devices at the same time: all of them stay eaten', async () => {
  const c = cloud({ fed: ['x'] }), a = page(), b = page(); await a.L.use(c, 'a'); await b.L.use(c, 'a'); a.L.set({ fed: ['x', 'one'] }); b.L.set({ fed: ['x', 'two'] }); await a.wait(); await b.wait(); assert.deepEqual([...c.value.fed].sort(), ['one', 'two', 'x']); assert.deepEqual([...b.L.get().fed].sort(), ['one', 'two', 'x']);
});
test('a new device that could not read the account at first does not write its empty start over it', async () => {
  const p = page(), c = cloud({ weeks: 4, me: { name: 'Yiwen', pic: 'b:dog' } }); c.down = true; await p.L.use(c, 'a'); p.L.set({ by: 'stage' }); await p.wait(); c.down = false; p.L.set({ cover: true }); await p.wait();
  assert.deepEqual([c.value.weeks, c.value.me.name, c.value.me.pic, c.value.by, c.value.cover], [4, 'Yiwen', 'b:dog', 'stage', true]); assert.equal(p.L.get().me.name, 'Yiwen');
});
test('a change that waits remembers across a reload what it was made on', async () => {
  const p = page(), c = cloud({ weeks: 4, cover: true }); await p.L.use(c, 'a'); c.down = true; p.L.set({ weeks: 2 }); await p.wait(); const next = page(p.kept()); c.down = false; c.value = { weeks: 4, cover: false, me: { name: 'Yiwen' } }; c.at = new Date(Date.now() - 60000).toISOString();
  await next.L.use(c, 'a'); await next.wait(); assert.deepEqual([c.value.weeks, c.value.cover, c.value.me.name], [2, false, 'Yiwen']); assert.equal(next.kept().base, undefined, 'nothing to remember once it is saved');
});
test('the profile is told when the view changes, and a mistake of its own does not stop it', async () => {
  const p = page(), heard = []; p.ctx.window.Profile = { look: () => { heard.push(p.L.get().me.name); throw new Error('oops'); } }; await p.L.use(cloud({ me: { name: 'Yiwen' } }), 'b'); assert.deepEqual(heard, ['Yiwen']); p.L.set({ me: { ...p.L.get().me, name: 'Boon' } }); assert.equal(heard.at(-1), 'Boon');
});
test('back on the page: a change made on another device is there', async () => { const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.value.weeks = 6; await p.L.pull(); assert.equal(p.weeks(), 6); assert.equal(p.drawn(), 2); await p.L.pull(); assert.equal(p.drawn(), 2, 'nothing new: nothing is drawn again'); });
test('changed again while the last change is on its way: the last one wins', async () => {
  let go; const p = page(), c = cloud(); await p.L.use(c, 'a'); c.slow = new Promise(r => { go = r; }); p.L.set({ weeks: 2 }); await p.wait(); p.L.set({ weeks: 7 }); await p.wait(); go(); await p.wait(); await p.wait(); assert.equal(c.value.weeks, 7); assert.equal(p.kept().saved, true);
});
test('a broken or forbidden copy on the device does not stop the page', async () => { assert.equal(page('{oops').weeks(), 0); assert.equal(page(null).weeks(), 0); const p = page(undefined, true); await p.L.use(cloud({ weeks: 4 }), 'a'); assert.equal(p.weeks(), 4); });
test('from the database: the row of this account, and only that', async () => {
  const seen = []; const q = { select: (...a) => { seen.push(a); return q; }, eq: (...a) => { seen.push(a); return q; }, maybeSingle: async () => ({ data: { value: { weeks: 1 }, updated_at: 'T' }, error: null }), upsert: async v => { seen.push(v); return { error: { message: 'no' } }; } };
  const c = page().L.cloud({ from: t => { seen.push(t); return q; } }, 'Someone@Example.test'); assert.deepEqual(plain(await c.load()), { value: { weeks: 1 }, at: 'T' }); assert.deepEqual(plain(seen), ['sm_user_settings', ['value,updated_at'], ['email', 'someone@example.test']]);
  await assert.rejects(c.save({ weeks: 2 }, 'WHEN')); assert.deepEqual([seen.at(-1).email, seen.at(-1).value.weeks, seen.at(-1).updated_at], ['someone@example.test', 2, 'WHEN']);
});

test('the background follows the choice: moving, at rest, or none', async () => {
  const p = page(); p.L.draw(); assert.deepEqual([p.water.at(-1), p.root.dataset.bg], [[true, true], 'waves']);
  p.L.set({ bg: { ...LR.DEFAULT.bg, mode: 'still' } }); assert.deepEqual([p.water.at(-1), p.root.dataset.bg], [[true, false], 'still']);
  p.L.set({ bg: { ...LR.DEFAULT.bg, mode: 'clean' } }); assert.deepEqual([p.water.at(-1), p.root.dataset.bg], [[false, false], 'clean']);
  /* Waves without any colour is the same as clean. */
  p.L.set({ bg: { mode: 'waves', c1: 'glass', c2: 'glass', c3: 'glass' } }); assert.equal(p.root.dataset.bg, 'clean');
});
test('the background goes with the account to the other devices', async () => { const p = page(), c = cloud({ bg: { mode: 'still', c1: '#FFB08A' } }); await p.L.use(c, 'a'); assert.deepEqual([p.root.dataset.bg, p.L.get().bg.c1], ['still', '#FFB08A']); });

test('the buddies are told when the view changes, and a mistake of theirs does not stop it', async () => {
  const p = page(), heard = []; p.ctx.window.Buddy = { look: () => { heard.push(p.L.get().buddy.who.join()); throw new Error('oops'); }, panel: () => { throw new Error('oops'); } };
  p.L.set({ buddy: { ...LR.DEFAULT.buddy, who: ['dog', 'pig'] } }); assert.deepEqual(heard, ['dog,pig']); await p.L.use(cloud({ buddy: { who: ['ox'] } }), 'b'); assert.equal(heard.at(-1), 'ox'); p.L.panel();
});

test('the speed of the waves is a choice like the colours, and a ready-made set of colours leaves it alone', () => {
  const p = page(); p.L.draw(); assert.equal(p.ctx.tempo, 1); p.L.set({ bg: { ...LR.DEFAULT.bg, speed: 20 } }); assert.equal(p.ctx.tempo, LR.tempo(20)); assert.match(code, /data-bgs|d\.bgs/); assert.match(code, /bg: \{ \.\.\.look\.bg, c1: s\[1\]/);
});
