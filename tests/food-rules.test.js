/* Snacks for the buddies: what finished work brings, for how long, and that nothing is given twice. */
const test = require('node:test'), assert = require('node:assert/strict'), FR = require('../js/food-rules.js'), BF = require('../js/buddy-food.js'), BR = require('../js/buddy-rules.js'), SR = require('../js/schedule-rules.js'), LR = require('../js/look-rules.js');
const NOW = Date.parse('2026-12-23T08:00:00Z'), ago = (days, min = 0) => new Date(NOW - days * 864e5 - min * 60000).toISOString();
const T = (id, stage, o = {}) => ({ id, stage, done: false, shot: false, doneAt: '', shotAt: '', ...o }), done = (id, stage, at = ago(1)) => T(id, stage, { done: true, doneAt: at });
const plate = (tasks, fed = []) => FR.snacks(tasks, { now: NOW, fed }).map(s => [s.key, s.food]);

/* ---------- what is on the plate ---------- */
test('every kind of finished work brings its own snack, what is open brings none', () => {
  const l = ['pre', 'edit', 'design', 'post'].map((s, i) => done('t' + i, s, ago(1, -i)));
  assert.deepEqual(plate(l), [['t0', 'toast'], ['t1', 'boba'], ['t2', 'cake'], ['t3', 'durian']]); assert.deepEqual(plate(l.map(t => ({ ...t, done: false }))), []); assert.deepEqual(plate([]), []);
});
test('a shoot brings two: one when it is shot, one when the assets are handed over', () => {
  const shot = T('s', 'shoot', { shot: true, shotAt: ago(2) }); assert.deepEqual(plate([shot]), [['s', 'popcorn']]);
  assert.deepEqual(plate([{ ...shot, done: true, doneAt: ago(1) }]), [['s', 'popcorn'], ['s:a', 'icecream']]);
  /* Assets ticked straight away, as the schedule does it. */
  assert.deepEqual(plate([SR.tick(T('q', 'shoot'), 'asset', true, ago(0, 5))]).map(x => x[1]).sort(), ['icecream', 'popcorn']);
});
test('the oldest first, and nothing lies there for longer than a week', () => {
  assert.deepEqual(plate([done('b', 'edit', ago(2)), done('a', 'edit', ago(5)), done('old', 'edit', ago(7, 1)), done('just', 'edit', ago(6, 1400))]).map(x => x[0]), ['just', 'a', 'b']);
  assert.deepEqual(plate([done('x', 'edit', ''), done('y', 'edit', null), done('z', 'edit', 'soon')]), []);
});
test('eaten is eaten: not again after a reload, nor when it is ticked a second time', () => {
  assert.deepEqual(plate([done('a', 'edit'), done('b', 'post')], ['a']), [['b', 'durian']]); assert.deepEqual(plate([done('a', 'edit', ago(0))], ['a']), []);
  const shoot = T('s', 'shoot', { shot: true, shotAt: ago(2), done: true, doneAt: ago(1) }); assert.deepEqual(plate([shoot], ['s']), [['s:a', 'icecream']]);
});
test('a tick that is taken back takes its snack along', () => { const t = done('a', 'edit'); assert.equal(plate([t]).length, 1); assert.deepEqual(plate([SR.tick(t, 'stage', false, ago(0))]), []); });

/* ---------- who likes what, and where it lies ---------- */
test('everyone has a favourite, and every snack has two who love it', () => {
  assert.deepEqual(Object.keys(FR.LOVES).sort(), [...BR.KINDS].sort()); const n = {}; Object.values(FR.LOVES).forEach(f => { n[f] = (n[f] || 0) + 1; }); assert.deepEqual(n, Object.fromEntries(FR.FOODS.map(f => [f, 2])));
});
test('every snack can be drawn and has crumbs of its own colour', () => { assert.deepEqual([...BF.KINDS].sort(), [...FR.FOODS].sort()); FR.FOODS.forEach(f => assert.match(BF.CRUMB[f], /^#[0-9A-F]{6}$/)); });
test('at most five are to be seen, the more the smaller, and all of them on the plate', () => {
  let size = 9; for (let n = 1; n <= 8; n++) { const l = FR.lay(n); assert.equal(l.at.length, Math.min(n, FR.SHOW)); assert.ok(l.size <= size); size = l.size; l.at.forEach(([x, , z]) => assert.ok(Math.hypot(x, z) < .6)); assert.equal(new Set(l.at.map(String)).size, l.at.length); }
});

/* ---------- what is stored ---------- */
test('what was eaten goes with the account: each once, the latest three hundred, anything else is left out', () => {
  for (const raw of [null, undefined, 5, 'a', {}]) assert.deepEqual(FR.clean(raw), []); assert.deepEqual(FR.clean(['a', 'b', 'a', 7, null, '', 'x'.repeat(200), 'c:a']), ['a', 'b', 'c:a']);
  const many = Array.from({ length: 340 }, (_, i) => 't' + i), l = FR.clean(many); assert.equal(l.length, 300); assert.equal(l.at(-1), 't339'); assert.deepEqual(FR.clean(l), l);
  assert.deepEqual(LR.withDefaults(null, {}).fed, []); assert.deepEqual(LR.withDefaults({ fed: ['a', 1] }, {}).fed, ['a']);
});
