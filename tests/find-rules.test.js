/* Searching the contents (⌘K): what is found, and in which order. 2026-12-24 is a Thursday in W3. */
const test = require('node:test'), assert = require('node:assert/strict');
const SR = require('../js/schedule-rules.js'), FR = require('../js/find-rules.js');
let n = 0; const T = (cid, stage, o = {}) => SR.normTask(SR.newRow(stage, { id: cid + '-' + stage + (o.k || ''), cid, month: '2026-12', week: 4, brand: 'dc', item: 'Reels', title: cid, cycle: '2026-12', ...o }));
const OPT = { today: '2026-12-24', project: id => ({ dc: 'Dream Crafter DC', 2990: "2990's" }[id] || '') }, find = (l, q) => FR.search(l, q, OPT).map(x => x.name);
const l = [
  T('Dec - Reels - Sofa care tips', 'shoot'), T('Dec - Reels - Sofa care tips', 'post', { date: '2026-12-30' }), T('Best sofa for a cat', 'post', { date: '2026-12-28' }), T('Sofa', 'post', { month: '2026-08', week: 1, cycle: '2026-08', done: true }),
  T('Bed frame guide', 'design', { item: 'Post', brand: '2990', format: SR.SINGLE }), T('Bed frame guide', 'post', { item: 'Post', brand: '2990', format: SR.SINGLE, month: '2027-01', week: 1 }), T('沙发怎么选', 'post', { date: '2026-12-31' }), T('p', 'pre', { item: 'Content Planning', title: '', brand: 'all' }),
];
test('a content is found once, by any part of its topic, whatever the capitals; every word has to fit', () => {
  assert.deepEqual(find(l, 'SOFA'), ['Sofa', 'Sofa care tips', 'Best sofa for a cat']); assert.deepEqual(find(l, 'sofa tip'), ['Sofa care tips']); assert.deepEqual(find(l, 'ofa ca'), ['Best sofa for a cat', 'Sofa care tips'], 'as good as each other: the nearest posting first'); assert.deepEqual(find(l, 'sofa bed'), []); assert.deepEqual(find(l, '怎么'), ['沙发怎么选']);
});
test('also by project, Format, Status, month and posting date, after what is found by its topic', () => {
  assert.deepEqual(find(l, '2990'), ['Bed frame guide']); assert.deepEqual(find(l, 'single image'), ['Bed frame guide']); assert.deepEqual(find(l, 'sofa posted'), ['Sofa']); assert.deepEqual(find(l, 'august'), ['Sofa']); assert.deepEqual(find(l, '30 dec'), ['Sofa care tips']); assert.deepEqual(find(l, 'content plan'), ['Content Planning']);
  assert.deepEqual(find([...l, T('Dream room', 'post')], 'dream')[0], 'Dream room');
});
test('the name of a Status alone: the contents that have it, and topics with that word, not the other Status that has the word in it', () => {
  const k = [T('New one', 'post'), T('Decided one', 'post', { phase: 'planned' }), T('Planning a room', 'post', { done: true })]; assert.deepEqual(find(k, 'Planning'), ['New one', 'Planning a room']); assert.deepEqual(find(k, 'done planning'), ['Decided one']); assert.deepEqual(find(k, 'plann one'), ['Decided one', 'New one'], 'more than the name alone: words as always');
});
test('Chinese signs are found as they were typed, and as the plain ones', () => {
  const k = [T('第1集：沙发（开箱）', 'post')]; for (const q of ['第1集：沙发', '第1集:沙发', '（开箱', '(开箱)']) assert.equal(find(k, q).length, 1, q); assert.deepEqual(FR.marks('第1集：沙发', '集:沙'), [['第1', 0], ['集：沙', 1], ['发', 0]]); assert.equal(FR.marks('½ ﬁne', 'ne').map(x => x[0]).join(''), '½ ﬁne');
});
test('a posting that is neither Reels nor Post has a Status too, as on the dashboard', () => { const e = FR.search([T('Festive greeting', 'post', { item: 'Greeting' })], 'planning', OPT); assert.deepEqual(e.map(x => [x.name, x.state, x.format]), [['Festive greeting', 'none', '']]); });
test('the kind of apostrophe and extra blanks make no difference', () => { const k = [T('Boss’s  pick', 'post')]; assert.equal(find(k, "boss's pick").length, 1); assert.equal(find(k, '  BOSS’S ').length, 1); });
test('before anything is typed: what goes out next, nothing that is out, and no other tasks', () => { assert.deepEqual(find(l, ''), ['Best sofa for a cat', 'Sofa care tips', '沙发怎么选', 'Bed frame guide']); assert.deepEqual(find(l, '   ').length, 4); assert.equal(FR.search(Array.from({ length: 20 }, (_, i) => T('A' + i, 'post')), '', OPT).length, FR.FEW); });
test('a result opens where the work is: the next step, or the posting once it is out', () => {
  const id = q => FR.search(l, q, OPT)[0].id; assert.equal(id('care'), 'Dec - Reels - Sofa care tips-shoot'); assert.equal(id('sofa posted'), 'Sofa-post'); const r = FR.search(l, 'bed', OPT)[0]; assert.deepEqual([r.format, r.state, r.brand], [SR.SINGLE, 'none', '2990']); assert.equal(FR.search(l, 'content plan', OPT)[0].state, '', 'no Status: it is no Reels or Post');
});
test('the words that were found, for showing them', () => { assert.deepEqual(FR.marks('Sofa care for a sofa', 'sof ca'), [['Sof', 1], ['a ', 0], ['ca', 1], ['re for a ', 0], ['sof', 1], ['a', 0]]); assert.deepEqual(FR.marks('Sofa', ''), [['Sofa', 0]]); assert.deepEqual(FR.marks('a.b*c', '.b*'), [['a', 0], ['.b*', 1], ['c', 0]]); });

/* ---------- finding a name in a short list, as in the people of a step ---------- */
test('typing finds a name: any part of it, capitals or not, words in any order; nothing typed keeps everybody', () => {
  const l = ['Yiwen', 'Boon', 'IZZUL ISMAIL', 'Chin Cholee', 'Kho Wei Jie', 'Wei En'];
  assert.deepEqual(FR.names(l, 'wei'), [4, 5]); assert.deepEqual(FR.names(l, 'WEI j'), [4]); assert.deepEqual(FR.names(l, 'jie kho'), [4]); assert.deepEqual(FR.names(l, 'izz'), [2]);
  assert.deepEqual(FR.names(l, '  '), [0, 1, 2, 3, 4, 5]); assert.deepEqual(FR.names(l, ''), [0, 1, 2, 3, 4, 5]); assert.deepEqual(FR.names(l, 'zzz'), []); assert.deepEqual(FR.names([], 'a'), []);
  assert.deepEqual(FR.names(['陈美玲', 'Ｋｈｏ'], '美'), [0]); assert.deepEqual(FR.names(['陈美玲', 'Ｋｈｏ'], 'kho'), [1], 'wide letters count as plain ones');
});
