/* The switch for the reminders on a phone, run with stand-ins for the page, the phone and the cloud. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../js/reminders.js'), 'utf8');

function page({ listed = [], sub = null, kept = {}, down = [], kind = 'iphone' } = {}) {
  const nodes = {}, box = new Map(Object.entries(kept)), log = [], phones = listed.map(id => ({ id, label: 'iPhone', since: '2026-12-20' })); let current = sub, n = 0;
  const node = () => ({ on: {}, hidden: false, innerHTML: '', classList: { toggle() {} }, addEventListener(k, f) { this.on[k] = f; }, querySelectorAll: () => [] });
  const make = ep => ({ endpoint: ep, toJSON: () => ({ endpoint: ep }), unsubscribe: async () => { log.push('off:' + ep); current = null; } }); if (typeof current === 'string') current = make(current);
  const may = what => { if (down.includes(what)) throw new Error('offline'); };
  const ctx = { $: s => (nodes[s] = nodes[s] || node()), navigator: { userAgent: 'iPhone', maxTouchPoints: 5 }, matchMedia: () => ({ matches: true }), localStorage: { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) }, location: { search: '', pathname: '/' }, history: { replaceState() {} }, URLSearchParams, requestAnimationFrame() {}, Motion: { morph: (el, h) => { el.html = h; }, thumbs() {} }, SR: { dayLong: d => d }, LookRules: { clock: t => t.replace(/^0/, '') }, Look: { get: () => ({ remind: '09:30' }) }, esc: s => s, session: null, openOv() {}, setTimeout };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const R = ctx.Reminders;
  R.use({ kind, home: true, can: () => true, allowed: () => 'granted', ask: async () => 'granted', current: async () => current, start: async () => (current = make('fresh')) });
  const cloud = { key: async () => 'k', phones: async () => { may('phones'); return phones.slice(); }, save: async s => { may('save'); log.push('save:' + s.endpoint); const old = phones.find(p => p.ep === s.endpoint); if (old) return old; const p = { id: 'n' + ++n, label: 'iPhone', since: '2026-12-23', ep: s.endpoint }; phones.push(p); return p; }, remove: async id => { may('remove'); log.push('remove:' + id); const i = phones.findIndex(p => p.id === id); if (i >= 0) phones.splice(i, 1); }, code: async () => '1', test: async () => {} };
  const press = async r => { nodes['#remBody'].on[r === 'off' ? 'change' : 'click']({ target: { dataset: { r }, closest: () => ({ dataset: { r } }) } }); for (let i = 0; i < 12; i++) await new Promise(x => setImmediate(x)); };
  return { R, log, phones, box, press, start: () => R.start(cloud), on: () => !!current, asks: () => !nodes['#rBar'].hidden, text: () => nodes['#remBody'].html, name: (id, ep) => { phones.find(p => p.id === id).ep = ep; } };
}
const KEY = 'sm-reminders-phone';

test('switched on: the phone remembers which one of the list it is', async () => { const p = page(); await p.start(); assert.equal(p.asks(), true); await p.press('on'); assert.equal(p.box.get(KEY), 'n1'); assert.equal(p.asks(), false); });
test('opened again: what it has now is saved again, and it stays on', async () => { const p = page({ listed: ['a'], sub: 'x', kept: { [KEY]: 'a' } }); p.name('a', 'x'); await p.start(); assert.deepEqual(p.log, ['save:x']); assert.deepEqual(p.phones.map(x => x.id), ['a']); assert.equal(p.asks(), false); });
test('the phone got a new address by itself: the new one takes the place of the old one', async () => { const p = page({ listed: ['a'], sub: 'y', kept: { [KEY]: 'a' } }); p.name('a', 'x'); await p.start(); assert.deepEqual(p.phones.map(x => x.id), ['n1']); assert.equal(p.box.get(KEY), 'n1'); });
test('removed on the computer: it stays removed, and the phone is really off', async () => { const p = page({ listed: [], sub: 'x', kept: { [KEY]: 'a' } }); await p.start(); assert.deepEqual(p.log, ['off:x']); assert.deepEqual([p.on(), p.phones.length, p.box.has(KEY), p.asks()], [false, 0, false, true]); });
test('someone else signs in on a phone that is still on for the one before: it is off for them until they turn it on', async () => { const p = page({ listed: ['mine'], sub: 'x', kept: { [KEY]: 'theirs' } }); await p.start(); assert.equal(p.on(), false); assert.deepEqual(p.phones.map(x => x.id), ['mine']); });
test('no connection at the start: nothing is switched off, and it still counts as on', async () => { const p = page({ listed: ['a'], sub: 'x', kept: { [KEY]: 'a' }, down: ['phones'] }); await p.start(); assert.deepEqual([p.on(), p.asks(), p.box.get(KEY)], [true, false, 'a']); });
test('signing out always makes the phone silent, also when the start or the cloud failed', async () => {
  for (const down of [[], ['phones'], ['remove'], ['phones', 'save', 'remove']]) { const p = page({ listed: ['a'], sub: 'x', kept: { [KEY]: 'a' }, down }); p.name('a', 'x'); await p.start(); await p.R.leave(); assert.equal(p.on(), false, down.join()); assert.equal(p.box.has(KEY), false); if (!down.includes('remove')) assert.equal(p.phones.length, 0, down.join()); }
});
test('the switch off works the same way', async () => { const p = page({ listed: ['a'], sub: 'x', kept: { [KEY]: 'a' } }); p.name('a', 'x'); await p.start(); await p.press('off'); assert.deepEqual([p.on(), p.phones.length, p.box.has(KEY)], [false, 0, false]); });
test('it says the time this person chose', async () => { const p = page(); await p.start(); await p.press('on'); assert.match(p.text(), /Reminder at 9:30/); assert.match(p.text(), /hear from Schedule at 9:30/); assert.ok(!/8:00/.test(p.text())); });
