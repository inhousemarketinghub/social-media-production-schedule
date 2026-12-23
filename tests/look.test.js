/* My view, kept with the account: what is used after signing in, and that nothing chosen gets lost on the way. Run with stand-ins for the page and the database. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const LR = require('../js/look-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/look.js'), 'utf8'), plain = v => JSON.parse(JSON.stringify(v));
const turn = () => new Promise(r => setImmediate(r));

function page(kept, broken) {
  const box = new Map(kept === undefined ? [] : [['sm-look', typeof kept === 'string' ? kept : JSON.stringify(kept)]]), timers = [], said = []; let drawn = 0;
  const ctx = { LookRules: LR, Motion: { morph() {}, thumbs() {} }, toast: t => said.push(t), render: () => { drawn++; }, setTimeout: f => timers.push(f), clearTimeout: n => { timers[n - 1] = null; },
    document: { head: { appendChild: n => n }, createElement: () => ({}), querySelector: () => null }, localStorage: { getItem: k => { if (broken) throw new Error('private'); return box.get(k) ?? null; }, setItem: (k, v) => { if (broken) throw new Error('private'); box.set(k, v); } } };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const L = ctx.Look;
  return { L, said, drawn: () => drawn, weeks: () => L.get().weeks, kept: () => JSON.parse(box.get('sm-look')), wait: async () => { timers.splice(0).forEach(f => f && f()); await turn(); await turn(); } };
}
/* The account's row in the database. */
const cloud = (value = null, o = {}) => { const c = { value, saves: 0, down: false, load: async () => { if (c.down) throw new Error('offline'); if (o.gate) await o.gate; return plain(c.value); }, save: async v => { c.saves++; if (c.down) throw new Error('offline'); if (c.slow) await c.slow; c.value = plain(v); } }; return c; };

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
test('back on the page: a change made on another device is there', async () => { const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.value.weeks = 6; await p.L.pull(); assert.equal(p.weeks(), 6); assert.equal(p.drawn(), 2); await p.L.pull(); assert.equal(p.drawn(), 2, 'nothing new: nothing is drawn again'); });
test('changed again while the last change is on its way: the last one wins', async () => {
  let go; const p = page(), c = cloud(); await p.L.use(c, 'a'); c.slow = new Promise(r => { go = r; }); p.L.set({ weeks: 2 }); await p.wait(); p.L.set({ weeks: 7 }); await p.wait(); go(); await p.wait(); await p.wait(); assert.equal(c.value.weeks, 7); assert.equal(p.kept().saved, true);
});
test('a broken or forbidden copy on the device does not stop the page', async () => { assert.equal(page('{oops').weeks(), 0); assert.equal(page(null).weeks(), 0); const p = page(undefined, true); await p.L.use(cloud({ weeks: 4 }), 'a'); assert.equal(p.weeks(), 4); });
test('from the database: the row of this account, and only that', async () => {
  const seen = []; const q = { select: (...a) => { seen.push(a); return q; }, eq: (...a) => { seen.push(a); return q; }, maybeSingle: async () => ({ data: { value: { weeks: 1 } }, error: null }), upsert: async v => { seen.push(v); return { error: { message: 'no' } }; } };
  const c = page().L.cloud({ from: t => { seen.push(t); return q; } }, 'Someone@Example.test'); assert.deepEqual(plain(await c.load()), { weeks: 1 }); assert.deepEqual(plain(seen), ['sm_user_settings', ['value'], ['email', 'someone@example.test']]);
  await assert.rejects(c.save({ weeks: 2 })); assert.deepEqual([seen.at(-1).email, seen.at(-1).value.weeks], ['someone@example.test', 2]);
});
