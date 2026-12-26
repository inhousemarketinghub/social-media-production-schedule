/* Who is signed in: what is stored of a person, the letters in place of a picture, the birthday, and which work is theirs. */
const test = require('node:test'), assert = require('node:assert/strict'), PR = require('../js/profile-rules.js'), LR = require('../js/look-rules.js');
const D = PR.DEFAULT, JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', on = (m, d, y = 2026) => new Date(y, m - 1, d, 10), of = (day, month, more) => PR.clean({ day, month, ...more });

/* ---------- what is stored ---------- */
test('a new account knows nothing about the person yet', () => {
  for (const raw of [null, undefined, 5, 'x', [], {}]) assert.deepEqual(PR.clean(raw), D); assert.deepEqual(D, { name: '', pic: '', day: 0, month: 0, year: 0, notion: '', only: false, wished: '' });
});
test('what was filled in stays, and only that', () => {
  const v = PR.clean({ name: '  Yiwen ', pic: 'b:rabbit', day: 14, month: '8', notion: 'n-1', how: 'own', only: true, wished: '2025', email: 'a@x.test', more: 1 });
  assert.deepEqual(v, { name: 'Yiwen', pic: 'b:rabbit', day: 14, month: 8, year: 0, notion: 'n-1', only: true, wished: '2025' }); assert.deepEqual(PR.clean(v), v);
  assert.equal([...PR.clean({ name: '🐶'.repeat(40) }).name].length, PR.NAME);
});
test('a picture is a small photo the page drew itself, or one of the twelve; nothing else gets onto the page', () => {
  assert.equal(PR.clean({ pic: JPG }).pic, JPG);
  for (const pic of ['b:shrek', 'b:', 'b:constructor', 'https://x.test/a.jpg', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', JPG + '"><b', 'data:image/jpeg;base64,' + 'A'.repeat(PR.MAX_PIC), 7, {}]) assert.equal(PR.clean({ pic }).pic, '', String(pic).slice(0, 40));
});
test('only days there are: no 31 April, 29 February is one', () => {
  const day = (d, m) => { const v = of(d, m); return [v.day, v.month]; }; assert.deepEqual([day(31, 12), day(29, 2), day(31, 4), day(30, 2)], [[31, 12], [29, 2], [30, 4], [29, 2]]);
  assert.deepEqual([day(5, 0), day(0, 5), day(32, 1), day(1.5, 1), day(3, 13), day('x', 'y')], [[5, 0], [0, 5], [0, 1], [0, 1], [3, 0], [0, 0]], 'half filled in is kept, so the other half can follow');
});
test('only my work needs to know who that is', () => { assert.equal(PR.clean({ only: true }).only, false); assert.equal(PR.clean({ only: true, notion: 'n' }).only, true); assert.equal(PR.clean({ notion: 'a'.repeat(90) }).notion, ''); });
test('it is part of what goes with the account', () => { assert.deepEqual(LR.withDefaults(null, {}).me, D); assert.equal(LR.withDefaults({ me: { name: 'Yiwen', pic: 'x' } }, {}).me.name, 'Yiwen'); });

/* ---------- the letters ---------- */
test('letters in place of a picture', () => {
  const l = (n, m = 'you@example.com') => PR.letters(n, m); assert.deepEqual([l('Yiwen'), l('mei ling'), l('Lim Mei Ling'), l('王美玲'), l('美玲'), l('玲'), l(''), l('', ''), l('🐶 Dog')], ['Y', 'ML', 'LL', '美玲', '美玲', '玲', 'Y', '', '🐶D']);
});
/* ---------- the name ---------- */
test('the name typed here comes first, then the one of the Google account', () => {
  assert.equal(PR.nameOf({ name: 'Yiwen' }, 'Lim Mei Ling'), 'Yiwen'); assert.equal(PR.nameOf({ name: '' }, ' Lim Mei Ling '), 'Lim Mei Ling'); assert.equal(PR.nameOf({ name: '' }, undefined), '');
  assert.equal(PR.callOf({ name: 'Yiwen' }, ''), 'Yiwen'); assert.equal(PR.callOf({ name: '' }, 'Lim Mei Ling'), 'Lim Mei Ling'); assert.equal(PR.callOf({ name: '' }, 'Inhouse Marketing Hub'), '', 'nobody is called by the name of a department');
});

/* ---------- the birthday ---------- */
test('the birthday is that day, all day, every year', () => { const me = of(14, 8); assert.ok(PR.isBirthday(me, on(8, 14))); assert.ok(PR.isBirthday(me, new Date(2027, 7, 14, 23, 59))); assert.ok(!PR.isBirthday(me, on(8, 13)) && !PR.isBirthday(me, on(8, 15))); assert.ok(!PR.isBirthday(D, on(8, 14))); assert.ok(!PR.isBirthday(of(0, 8), on(8, 14))); });
test('born on 29 February: the 28th in a year without one', () => { const me = of(29, 2); assert.ok(PR.isBirthday(me, on(2, 28, 2027))); assert.ok(!PR.isBirthday(me, on(2, 28, 2028))); assert.ok(PR.isBirthday(me, on(2, 29, 2028))); assert.ok(!PR.isBirthday(me, on(3, 1, 2027))); });
test('a wish on the day, once; up to three days later when nobody was here, and then it is too late', () => {
  const me = of(19, 12), wish = (d, more) => PR.wish({ ...me, ...more }, on(12, d)); assert.deepEqual([18, 19, 20, 21, 22, 23].map(d => wish(d)), ['', 'bday', 'bdlate', 'bdlate', 'bdlate', '']);
  assert.equal(wish(19, { wished: '2026' }), ''); assert.equal(wish(21, { wished: '2026' }), ''); assert.equal(wish(19, { wished: '2025' }), 'bday'); assert.equal(PR.wish(D, on(12, 19)), '');
});
test('a birthday at the end of the year is not wished twice', () => {
  const me = of(30, 12); assert.equal(PR.wish(me, on(1, 2, 2027)), 'bdlate'); assert.equal(PR.yearOf(me, on(1, 2, 2027)), '2026'); assert.equal(PR.wish({ ...me, wished: '2026' }, on(1, 2, 2027)), ''); assert.equal(PR.wish({ ...me, wished: '2026' }, on(12, 30, 2027)), 'bday');
});

/* ---------- whose work ---------- */
test('my work: what carries my name, and for the Specialist everything they do themselves and every posting', () => {
  const S = 'spec', B = 'BOON-1', t = (stage, owner, people = []) => ({ stage, owner, people }), mine = (who, x) => PR.mine(x, S, who);
  assert.deepEqual([t('edit', 'personal'), t('edit', 'outsource', [B]), t('post', 'personal'), t('edit', 'outsource')].map(x => [mine(S, x), mine('boon-1', x)]), [[true, false], [false, true], [true, false], [false, false]]);
  assert.ok(mine('boon-1', t('shoot', 'personal', [B])), 'filmed together'); assert.ok(!mine('', t('post', 'personal')));
});

test('the year of birth is kept when it is a year somebody alive can have, and the birthday works without it', () => {
  assert.equal(PR.clean({ day: 14, month: 8, year: 1996 }).year, 1996); for (const y of [0, 1899, 3000, '19x6', null, 1996.5]) assert.equal(PR.clean({ year: y }).year, 0, String(y)); assert.equal(PR.DEFAULT.year, 0);
  assert.ok(PR.isBirthday(PR.clean({ day: 14, month: 8, year: 1996 }), new Date(2027, 7, 14))); assert.deepEqual(PR.years(new Date(2027, 0, 5)).slice(0, 2), [2027, 2026]); assert.equal(PR.years(new Date(2027, 0, 5)).pop(), 1927);
});
