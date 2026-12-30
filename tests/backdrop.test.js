/* A picture of one's own behind the page. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const BD = require('../js/backdrop-rules.js'), LR = require('../js/look-rules.js'), read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8'), ID = '0b9f7c1e-1111-4222-8333-944445555666.webp', code = read('js/backdrop.js');

test('what is stored: nothing at first, broken things become the default, and on only with a picture', () => {
  assert.deepEqual(LR.withDefaults(null).pic, { on: false, id: '', low: 0, high: 1, tint: '', show: 100, panel: 60 }); assert.equal(BD.clean({ on: true }).on, false); assert.equal(BD.clean({ on: true, id: ID }).on, true);
  for (const id of ['../x.webp', 'a/b.webp', ID + '?x', '");}', 5, ID.replace('webp', 'svg')]) assert.equal(BD.clean({ on: true, id }).id, ''); assert.deepEqual(BD.clean({ id: ID, low: 3, high: 'x', tint: 'red;}', show: 400, panel: null }), { ...BD.DEFAULT, id: ID });
  const v = BD.clean({ on: true, id: ID, low: .123456, high: .9, tint: '#A0B1C2', show: '55', panel: 20 }); assert.deepEqual(BD.clean(v), v); assert.equal(v.show, 55);
});
test('as much paper as large words need on its darkest parts by day and its lightest by night, and no more', () => {
  const on = (t, p) => { const a = BD.veil({ ...BD.DEFAULT, ...p }, t), v = 255 * (t === 'dark' ? p.high : p.low); return BD.contrast(BD.INK[t], BD.PAPER[t].map(n => n * a + v * (1 - a))); };
  for (const t of ['light', 'dark']) for (const [low, high] of [[0, 1], [.1, .6], [.4, .8], [.9, 1], [0, .1]]) assert.ok(on(t, { low, high }) >= 3.15, `${t} ${low} ${high}`);
  assert.equal(BD.veil({ ...BD.DEFAULT, low: .85 }, 'light'), 0); assert.equal(BD.veil({ ...BD.DEFAULT, high: .2 }, 'dark'), 0); assert.ok(BD.veil(BD.DEFAULT, 'light') < .55, 'most photos can still be seen'); assert.ok(BD.veil({ ...BD.DEFAULT, show: 40 }, 'light') > BD.veil(BD.DEFAULT, 'light'));
});
test('a few dark dots are no dark picture, and its colour as a whole is known', () => {
  const px = n => Array.from({ length: 100 }, (_, i) => i < n ? [0, 0, 0, 255] : [200, 220, 240, 255]).flat(); assert.ok(BD.measure(px(2)).low > .8); assert.ok(BD.measure(px(30)).low < .05); assert.equal(BD.measure(px(0)).tint, '#C8DCF0');
});
test('kept no larger than a screen needs, and never made larger', () => { assert.deepEqual(BD.fit(6000, 4000), [2400, 1600]); assert.deepEqual(BD.fit(3000, 6000), [1200, 2400]); assert.deepEqual(BD.fit(800, 600), [800, 600]); });

/* The script with stand-ins for the page. */
function page(o = {}) {
  const props = {}, said = [], timers = [], shelf = new Map(o.shelf || []), store = new Map(o.store || []), calls = [], div = { classList: { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); } }, setAttribute() {} };
  let look = { pic: BD.clean(o.pic) }; const ctx = { BackdropRules: BD, localStorage: Object.fromEntries((o.keys || []).map(k => [k, '1'])), document: { createElement: () => div, body: { prepend() {} }, documentElement: { style: { setProperty: (k, v) => { props[k] = v; } } } }, URL: { createObjectURL: b => 'blob:' + b, revokeObjectURL() {} }, Response: function (b) { this.blob = async () => b; },
    caches: { open: async () => ({ keys: async () => [...shelf.keys()].map(url => ({ url })), delete: async k => shelf.delete(k.url || k), put: async (k, r) => shelf.set(k, r), match: async k => shelf.get(k) }), delete: async () => { shelf.clear(); return true; } }, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout: n => { timers[n - 1] = null; }, toast: (m, ms, a) => said.push([m, a]), Settings: { page: () => '' },
    Look: { get: () => look, draw: () => calls.push('draw'), set: p => { look = { ...look, ...p }; ctx.Backdrop.look(); } } };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const cloud = { put: async (id, b) => { store.set(id, b); }, get: async id => { calls.push('get'); if (!store.has(id)) throw new Error('404'); return store.get(id); }, list: async () => [...store.keys()], drop: async ids => ids.forEach(id => store.delete(id)) };
  return { ctx, B: ctx.Backdrop, props, said, timers, shelf, store, calls, div, cloud, look: () => look };
}
const settle = () => new Promise(r => setImmediate(() => setImmediate(() => setImmediate(r))));
test('nobody signed in on this browser: no picture is shown, whatever the last person left', async () => {
  const pic = { on: true, id: ID }, p = page({ pic }); await p.B.look(); assert.equal(p.B.active(p.look().pic), false); assert.equal(p.props['--pic'], undefined); const q = page({ pic, keys: ['sb-abc-auth-token'], shelf: [['/sm-backdrop/' + ID, { blob: async () => 'kept' }]] }); await q.B.look(); await settle(); assert.equal(q.props['--pic'], 'url("blob:kept")');
});
test('fetched once, then kept on this device; gone from the account, the colours come back', async () => {
  const pic = { on: true, id: ID }, p = page({ pic, store: [[ID, 'pixels']] }); p.B.use(p.cloud); await p.B.look(); await settle(); assert.equal(p.props['--pic'], 'url("blob:pixels")'); assert.equal(p.shelf.size, 1); await p.B.look(); assert.equal(p.calls.filter(c => c === 'get').length, 1);
  const q = page({ pic }); q.B.use(q.cloud); await q.B.look(); await settle(); assert.equal(q.B.active(q.look().pic), false); assert.ok(q.calls.includes('draw'));
});
test('removed: the file goes only when Undo is over, and Undo brings it back', async () => {
  const pic = { on: true, id: ID }, p = page({ pic, store: [[ID, 'x']] }); p.B.use(p.cloud); p.B.remove(); assert.equal(p.look().pic.on, false); assert.ok(p.store.has(ID)); p.said[0][1].run(); assert.equal(p.look().pic.id, ID); assert.equal(p.timers.filter(Boolean).length, 0);
  p.B.remove(); p.timers.filter(Boolean).forEach(f => f()); await settle(); assert.ok(!p.store.has(ID));
});
test('signing out takes the copy off this device', async () => { const p = page({ shelf: [['a', 1]] }); await p.B.out(); assert.equal(p.shelf.size, 0); });
test('only what was drawn again here is sent, never the file itself', () => { assert.match(code, /cloud\.put\(id, blob\)/); assert.doesNotMatch(code, /cloud\.put\([^)]*\bf\b/); assert.match(read('js/look.js'), /LATER = \[[^\]]*'pic', 'festbg'\]/); });
