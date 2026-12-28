/* Insights: what the numbers of a post mean, and which card a post probably belongs to. Made-up projects and captions. */
const test = require('node:test'), assert = require('node:assert/strict');
const SR = require('../js/schedule-rules.js'), IR = require('../js/insights-rules.js');
let n = 0; const C = (cid, day, o = {}) => SR.normTask(SR.newRow('post', { id: 'p' + ++n, cid, brand: 'ab', item: 'Reels', title: cid, cycle: day.slice(0, 7), month: day.slice(0, 7), week: 1, date: day, ...o }));
const P = (id, at, text = '', o = {}) => ({ id, account: 'ig:1', brand: 'ab', platform: 'ig', kind: 'reel', text, posted_at: at, cid: '', nots: [], numbers: {}, ...o });

test('views are told apart into organic and paid; what Meta did not say is not a zero', () => {
  assert.deepEqual(IR.views({ organic: 900, all: 1500 }), { total: 1500, organic: 900, paid: 600 });
  assert.deepEqual(IR.views({ organic: 900, all: 900 }), { total: 900, organic: 900, paid: 0 });
  assert.deepEqual(IR.views({ organic: 900 }), { total: 900, organic: 900, paid: null }, 'only the organic number is known');
  assert.deepEqual(IR.views({ all: 1500 }), { total: 1500, organic: null, paid: null }, 'together, and nobody says how much of it was paid');
  assert.deepEqual(IR.views({ organic: 910, all: 900 }), { total: 910, organic: 910, paid: 0 }, 'the two are counted at different moments: never below zero');
  assert.deepEqual(IR.views({}), { total: null, organic: null, paid: null }); assert.deepEqual(IR.views(null), { total: null, organic: null, paid: null });
});
test('a number is short and honest: a dash when it is not known', () => {
  assert.deepEqual([0, 7, 999, 1000, 1549, 12400, 1250000, null, undefined].map(IR.short), ['0', '7', '999', '1K', '1.5K', '12.4K', '1.3M', '—', '—']);
});
test('the day of a post is the day in Kuala Lumpur', () => { assert.equal(IR.dayOf('2026-12-01T22:17:31+0000'), '2026-12-02'); assert.equal(IR.dayOf('2026-12-01T10:00:00Z'), '2026-12-01'); assert.equal(IR.dayOf(''), ''); });

test('a post is matched with a card of the same project and format that was due around that day', () => {
  const t = [C('Harbour house', '2026-12-02'), C('Site diary', '2026-11-30', { item: 'Post' }), C('Other project', '2026-12-02', { brand: 'cd' })];
  assert.deepEqual([...IR.suggest([P('a', '2026-12-02T06:00:00Z', 'Project: Harbour House')], t)], [['a', 'Harbour house']]);
  assert.deepEqual([...IR.suggest([P('a', '2026-11-30T06:00:00Z', '', { kind: 'post' })], t)], [['a', 'Site diary']]);
  assert.equal(IR.suggest([P('a', '2026-12-02T06:00:00Z', '', { brand: 'zz' })], t).size, 0); assert.equal(IR.suggest([P('a', '2026-12-12T06:00:00Z', 'Harbour house')], t).size, 0, 'ten days away');
});
test('up to two days apart the day is enough; three or four days need a word of the name in the caption', () => {
  const t = [C('Dec - Reels - Free trial', '2026-12-10')];
  assert.equal(IR.suggest([P('a', '2026-12-12T04:00:00Z', 'Good morning')], t).size, 1); assert.equal(IR.suggest([P('a', '2026-12-13T04:00:00Z', 'Good morning')], t).size, 0);
  assert.equal(IR.suggest([P('a', '2026-12-14T04:00:00Z', 'Our free trial starts')], t).size, 1); assert.equal(IR.suggest([P('a', '2026-12-15T04:00:00Z', 'Our free trial starts')], t).size, 0);
  const zh = [C('装修风格', '2026-12-10')]; assert.equal(IR.suggest([P('a', '2026-12-13T04:00:00Z', '你喜欢哪种装修风格？')], zh).size, 1, 'Chinese names too');
});
test('two posts of one account do not get the same card: the closer one has it, the other has none', () => {
  const t = [C('Harbour house', '2026-11-25')], p = [P('ad', '2026-11-24T02:00:00Z', 'Harbour House from RM100K'), P('real', '2026-11-25T10:00:00Z', 'Project: Harbour House')];
  assert.deepEqual([...IR.suggest(p, t)], [['real', 'Harbour house']]);
  assert.deepEqual([...IR.suggest([...p, P('fb', '2026-11-25T10:05:00Z', 'Project: Harbour House', { account: 'fb:9', platform: 'fb' })], t)].sort(), [['fb', 'Harbour house'], ['real', 'Harbour house']], 'the same content on Facebook is another account');
});
test('linked posts keep their card and take it from the others of the account; a refused pair does not come back', () => {
  const t = [C('Harbour house', '2026-11-25')];
  assert.equal(IR.suggest([P('ad', '2026-11-24T02:00:00Z', 'Harbour', { cid: 'Harbour house' }), P('real', '2026-11-25T10:00:00Z', 'Harbour House')], t).size, 0);
  assert.equal(IR.suggest([P('real', '2026-11-25T10:00:00Z', 'Harbour House', { nots: ['Harbour house'] })], t).size, 0);
  assert.equal(IR.suggest([P('real', '2026-11-25T10:00:00Z', 'Harbour House', { cid: 'gone' })], t).size, 1, 'linked to a card that was deleted: as if it had none');
});
test('a card without a Posting Date is found by the day it was ticked', () => { assert.equal(IR.suggest([P('a', '2026-12-02T06:00:00Z')], [C('Late one', '2026-12-02', { date: '', done: true, doneAt: '2026-12-02T05:00:00Z' })]).size, 1); });

const line = (d, o) => ({ account: 'ig:1', day: d, numbers: o }), D = (ym, a, b, o) => Array.from({ length: b - a + 1 }, (_, i) => line(`${ym}-${String(a + i).padStart(2, '0')}`, typeof o === 'object' ? o : { organic: o, all: o }));
test('a month of an account: its posts, the sum of its days, and the followers since the month before', () => {
  const days = [line('2026-12-01', { organic: 10, all: 15, followers: 100 }), line('2026-12-02', { organic: 20, all: 20, followers: 104 }), line('2026-11-30', { organic: 50, all: 50, followers: 99 })];
  const m = IR.month('ig:1', '2026-12', days, [P('a', '2026-12-01T17:00:00Z'), P('b', '2026-11-30T17:00:00Z'), P('c', '2026-11-30T10:00:00Z')], '2026-12-04');
  assert.deepEqual(m.views, { total: 35, organic: 30, paid: 5 }); assert.equal(m.followers, 104); assert.equal(m.gained, 5); assert.equal(m.posts, 2, 'by the day in Kuala Lumpur');
  const none = IR.month('ig:2', '2026-12', days, [], '2026-12-04'); assert.deepEqual(none.views, { total: null, organic: null, paid: null }); assert.equal(none.followers, null); assert.equal(none.gained, null); assert.equal(none.change, null);
});
test('the same views every day are no change, on whichever day of the month it is looked at', () => {
  for (const now of [10, 15, 20, 31]) { const l = [...D('2026-11', 1, 30, 100), ...D('2026-12', 1, now - 2, 100), line(`2026-12-${now}`, { followers: 5 })], m = IR.month('ig:1', '2026-12', l, [], `2026-12-${now}`); assert.equal(m.change, 0, String(now)); assert.equal(m.same, true); }
  const over = IR.month('ig:1', '2026-12', [...D('2026-11', 1, 30, 100), ...D('2026-12', 1, 31, 200)], [], '2027-01-20'); assert.equal(over.same, false); assert.equal(over.change, 107, 'the whole month against the whole month');
});
test('no comparison in the first week, when days are missing, or when only one of the two months knows its ads', () => {
  const nov = D('2026-11', 1, 30, 100); assert.equal(IR.month('ig:1', '2026-12', [...nov, ...D('2026-12', 1, 4, 100)], [], '2026-12-07').change, null); assert.equal(IR.month('ig:1', '2026-12', [...nov.slice(25), ...D('2026-12', 1, 18, 100)], [], '2026-12-20').change, null);
  assert.equal(IR.month('ig:1', '2026-12', [...D('2026-11', 1, 30, { organic: 100 }), ...D('2026-12', 1, 18, 100)], [], '2026-12-20').change, null);
});
test('a month that was read in part says so; the two days Meta still counts are not held against it', () => {
  const half = IR.month('ig:1', '2026-11', [...D('2026-11', 23, 30, 100), line('2026-11-02', { followers: 3 })], [], '2026-12-20'); assert.deepEqual([half.days, half.of], [8, 30]);
  const now = IR.month('ig:1', '2026-12', D('2026-12', 1, 17, 100), [], '2026-12-20'); assert.deepEqual([now.days, now.of], [17, 17]);
});
test('paid is claimed for a month only when every day knows it', () => { const m = IR.month('ig:1', '2026-12', [line('2026-12-01', { organic: 50, all: 100 }), line('2026-12-02', { organic: 100 })], [], '2026-12-20'); assert.deepEqual(m.views, { total: 200, organic: 150, paid: null }); });
