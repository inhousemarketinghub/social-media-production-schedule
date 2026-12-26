/* A buddy lends a hand (js/buddy-chores.js): every one of them gets rid of a card, leaves nothing behind and comes home. */
const test = require('node:test'), assert = require('node:assert/strict'), C = require('../js/buddy-chores.js'), BR = require('../js/buddy-rules.js');
const rect = { left: 600, top: 200, width: 190, height: 50, right: 790, bottom: 250 }, W = 1400;
const run = (kind, what, o = {}) => {
  const left = new Set(), node = () => { const n = { style: {}, classList: { add() {} }, setAttribute() {}, append() {}, remove: () => left.delete(n) }; return n; };
  globalThis.document = { body: { append: n => left.add(n) }, createElement: node }; const row = { getBoundingClientRect: () => ({ ...rect, left: 20, right: 1380, width: 1360 }), parentElement: null };
  const target = { isConnected: true, getBoundingClientRect: () => rect, closest: () => row }, nothing = () => {};
  const c = C.makeChore({ up: y => (800 - y) / 40, top: () => 20, tall: 2.4, px: () => 40, home: () => 1300, wide: () => W, puff: nothing, spark: nothing, crumb: nothing, land: nothing }, { kind, what, target, from: { x: 1300, y: 0 } });
  let t = 0, m; do { t += 1 / 60; if (what === 'bin' && !o.stays && Math.abs(t - .65) < 1 / 120) c.take(node(), rect); if (o.stop && t > o.stop) { c.stop(); break; } m = c.step(1 / 60, { armL: 0, armR: 0, legL: 0, legR: 0, lean: 0, yaw: 0, tip: 0, sq: 0 }); assert.ok([m.x, m.y].every(Number.isFinite) && m.y >= 0, `${kind} ${what}`); } while (!m.done && t < 9);
  return { t, m, left: left.size };
};
test('every buddy has a way of its own to get rid of a card, and there are at least eight ways', () => { assert.deepEqual(Object.keys(C.WAY).sort(), [...BR.KINDS].sort()); assert.ok(new Set(Object.values(C.WAY)).size >= 8); });
test('the card is gone, the buddy is home, and it is over in about three seconds', () => {
  for (const k of BR.KINDS) { const r = run(k, 'bin'); assert.ok(r.m.done && r.t < 3.4, `${k} ${r.t}`); assert.equal(r.left, 0, k); assert.equal(r.m.y, 0, k); assert.ok(r.m.x === 1300 || r.m.x > W, k); }
});
test('a card that stays after all: it just goes home', () => { const r = run('ox', 'bin', { stays: true }); assert.ok(r.m.done && r.t < 3.4); assert.equal(r.left, 0); });
test('off and on leave nothing on the page; neither does one who is taken away in the middle', () => { for (const w of ['off', 'on']) { const r = run('tiger', w); assert.ok(r.m.done && r.t < 3.6); assert.equal(r.left, 0); } assert.equal(run('ox', 'bin', { stop: 1 }).left, 0); assert.equal(run('tiger', 'off', { stop: 1 }).left, 0); });
test('a leap starts and ends where it should, and a far one is never slow', () => { const a = { x: 0, y: 0 }, b = { x: 900, y: 12 }; assert.deepEqual(C.leap(a, b, 0), a); assert.deepEqual(C.leap(a, b, 1), b); assert.ok(C.leapTime(a, { x: 9000, y: 0 }, 40) <= .66); });
test('helping can be switched off, and nothing chosen means they help', () => { assert.equal(BR.clean({}).help, true); assert.equal(BR.clean({ help: false }).help, false); });
test('it is there with the click: a leap to work takes about a quarter of a second at most', () => { for (const x of [0, 400, 1400, 9000]) assert.ok(C.leapTime({ x: 0, y: 0 }, { x, y: 15 }, 40) <= .26); assert.ok(C.leapTime({ x: 0, y: 0 }, { x: 300, y: 1 }, 40) < .17); });
test('what it says is about what it does: two lines each, in both languages, never the same twice', () => {
  const M = require('../js/buddy-moods.js'), seen = new Set();
  for (const k of BR.KINDS) for (const e of ['off', 'on', 'bin']) for (const l of ['zh', 'en']) { const w = M.moodLines(l, k, e, null); assert.equal(w.length, 2, k + e); for (const x of w) { assert.ok(!seen.has(x), x); seen.add(x); assert.ok(x.length <= (l === 'zh' ? 13 : 32), x); assert.doesNotMatch(x, /meta|发布|published/i); } }
});
