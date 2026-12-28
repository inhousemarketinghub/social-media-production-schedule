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

const NOW = Date.parse('2026-12-28T10:00:00Z'), line = (d, o) => ({ account: 'ig:1', day: d, numbers: o }), put = (l, v) => l.map((d, i) => line(d, typeof v === 'function' ? v(i) : typeof v === 'object' ? v : { organic: v, all: v }));
test('Meta counts in the day of California: at six in the evening here its yesterday is the 27th, and so are the last 28 days in Business Suite', () => {
  assert.equal(IR.metaDay(NOW), '2026-12-28'); assert.equal(IR.metaDay(Date.parse('2026-12-28T07:59:00Z')), '2026-12-27'); assert.equal(IR.metaDay(Date.parse('2026-07-01T07:00:00Z')), '2026-07-01', 'and in summer');
  const s = IR.span(IR.lastDays(28, NOW), NOW); assert.deepEqual([s.from, s.to, s.was[0], s.was.at(-1)], ['2026-11-30', '2026-12-27', '2026-11-02', '2026-11-29']); 
});
test('the views of a stretch, told apart, with the change of each on its own', () => {
  const s = IR.span(IR.lastDays(28, NOW), NOW), l = [...put(s.days, { organic: 11, all: 100 }), ...put(s.was, { organic: 10, all: 200 })], m = k => IR.measure('ig:1', k, s, l); assert.deepEqual([m('all').total, m('organic').total, m('paid').total], [2800, 308, 2492]); assert.deepEqual([m('all').change, m('organic').change, m('paid').change], [-50, 10, -53.2]); assert.equal(m('all').line.length, 28);
});
test('a day that was not read is a gap, not a zero: left out on both sides, and too many gaps give no comparison', () => {
  const s = IR.span(IR.lastDays(28, NOW), NOW), full = [...put(s.days, 100), ...put(s.was, 100)], one = full.filter(d => d.day !== s.days[27]), m = IR.measure('ig:1', 'all', s, one); assert.equal(m.line[27], null); assert.equal(m.days, 27); assert.equal(m.change, 0); assert.equal(IR.measure('ig:1', 'all', s, full.slice(0, 40)).change, null); assert.equal(IR.measure('ig:2', 'all', s, full).total, null);
});
test('organic is claimed only when every day knows it', () => { const s = IR.span(IR.lastDays(7, NOW), NOW), l = put(s.days, i => i ? { organic: 5, all: 9 } : { all: 9 }); assert.equal(IR.measure('ig:1', 'organic', s, l).total, null); assert.equal(IR.measure('ig:1', 'paid', s, l).total, null); assert.equal(IR.measure('ig:1', 'all', s, l).total, 63); });
test('people are never added up over the days: only what Meta tells for 7 and 28 days', () => {
  const s = IR.span(IR.lastDays(28, NOW), NOW), l = [...put(s.days, { reach: 50 }), line(s.was.at(-1), { reach28: 400 })]; l[27].numbers.reach28 = 300; const m = IR.measure('ig:1', 'reach', s, l); assert.deepEqual([m.total, m.change, m.line[0]], [300, -25, 50]); assert.equal(IR.measure('ig:1', 'reach', IR.span(IR.lastDays(90, NOW), NOW), l).total, null);
});
test('followers: how many at the end, and how many more than before', () => { const s = IR.span(IR.lastDays(7, NOW), NOW), m = IR.measure('ig:1', 'followers', s, [line(s.was.at(-1), { followers: 90 }), ...put(s.days, i => ({ followers: 100 + i }))]); assert.deepEqual([m.total, m.gained], [106, 16]); assert.equal(IR.measure('ig:1', 'followers', s, [line(s.days[3], { followers: 100 })]).gained, null); });
const Q = (id, organic, o = {}) => ({ id, account: 'ig:1', kind: 'reel', posted_at: '2026-12-01T04:00:00Z', numbers: { organic, all: organic + 1000 }, ...o });
test('how a post did against the usual: by organic views, its own kind, not in its first days', () => {
  const l = [100, 200, 300, 400, 500].map((v, i) => Q('p' + i, v)); assert.equal(IR.usual(Q('x', 750), l, NOW), 2.5); assert.equal(IR.usual(Q('x', 750, { posted_at: '2026-12-27T04:00:00Z' }), l, NOW), null); assert.equal(IR.usual(Q('x', 750, { kind: 'single' }), l, NOW), null); assert.equal(IR.usual(Q('x', 750), l.slice(1), NOW), null);
});
test('formats are compared by one post, not by how many there were; interactions are what is known of them', () => {
  assert.deepEqual(IR.formats([Q('a', 100), Q('b', 300), Q('c', 50, { kind: 'single', numbers: { organic: 50, likes: 3, comments: 1 } })]), [{ kind: 'reel', posts: 2, organic: 200, acts: null }, { kind: 'single', posts: 1, organic: 50, acts: 4 }]); assert.equal(IR.acts({ interactions: 9, likes: 3 }), 9); assert.equal(IR.acts({}), null);
});
test('what went out today is there at once, at every hour of the day', () => { for (const at of ['2026-12-27T17:00:00Z', '2026-12-28T03:00:00Z', '2026-12-28T07:30:00Z', '2026-12-28T08:30:00Z', '2026-12-28T15:00:00Z']) for (const k of [7, 28, 90]) assert.ok(IR.inside({ posted_at: at }, IR.span(IR.lastDays(k, Date.parse(at) + 6e4), Date.parse(at) + 6e4)), k + ' ' + at); });
test('the posts of a stretch, by the day here; those of today belong to the last days as well', () => { const s = IR.span(IR.lastDays(7, NOW), NOW), on = at => IR.inside({ posted_at: at }, s); assert.ok(on('2026-12-28T03:00:00Z')); assert.ok(on('2026-12-20T17:00:00Z')); assert.ok(!on('2026-12-20T15:00:00Z')); });
test('the file for a spreadsheet: commas and quotes are safe, and a caption cannot be a formula', () => { assert.equal(IR.csv([['a,b', 'say "hi"', 5, null], ['=1+1', '-x', -5]]), '\ufeff"a,b","say ""hi""",5,\r\n\'=1+1,\'-x,-5'); });
test('a round top for the chart, and lengths of time in words', () => { assert.deepEqual([IR.top(175956), IR.top(3322), IR.top(0), IR.top(10)], [200000, 4000, 1, 10]); assert.deepEqual([IR.length(60780), IR.length(95), IR.length(6.2), IR.length(null)], ['16h 53m', '1m 35s', '6.2s', '—']); });

test('two stretches of different length are held against each other by the day', () => { const s = IR.span({ from: '2026-11-01', to: '2026-11-30', was: { from: '2026-10-01', to: '2026-10-31' } }, NOW); assert.deepEqual([s.days.length, s.was.length], [30, 31]); assert.equal(IR.measure('ig:1', 'all', s, [...put(s.days, 100), ...put(s.was, 100)]).change, 0); assert.equal(IR.measure('ig:1', 'all', s, [...put(s.days, 100), ...put(s.was.slice(3), 100)]).change, 0); });
test('all views are never the organic ones under another name', () => { const s = IR.span(IR.lastDays(7, NOW), NOW), l = [...put(s.days, { organic: 10, all: 1000 }), ...put(s.was, { organic: 10 })], m = k => IR.measure('ig:1', k, s, l); assert.equal(m('all').change, null); assert.equal(m('organic').change, 0); l[2].numbers = { organic: 10 }; assert.equal(m('all').total, null); assert.equal(m('organic').total, 70); });
test('a zero on the last two days means not counted yet, not a fall', () => { const s = IR.span(IR.lastDays(7, NOW), NOW), l = [...put(s.days, i => i > 5 ? { organic: 0, all: 0 } : { organic: 5, all: 9 }), ...put(s.was, { organic: 5, all: 9 })], m = IR.measure('ig:1', 'all', s, l); assert.equal(m.line[6], null); assert.equal(m.change === null || m.change === 0, true); });
test('Viewers stay while the newest day waits for its figure', () => { const s = IR.span(IR.lastDays(28, NOW), NOW), l = [...put(s.days, () => ({ reach: 5 })), ...put(s.was, () => ({ reach: 5 }))], of = d => l.find(x => x.day === d).numbers; of('2026-12-26').reach28 = 300; of('2026-11-28').reach28 = 200; const m = IR.measure('ig:1', 'reach', s, l); assert.deepEqual([m.total, m.change], [300, 50]); });
test('what is not known goes last, whatever the list is sorted by', () => { assert.deepEqual(IR.sorted([Q('a', 0), { ...Q('b', 1), numbers: {} }, Q('c', 5)], 'organic').map(p => p.id), ['c', 'a', 'b']); });
test('the usual is not rounded away: forty against a thousand is four in a hundred', () => assert.equal(IR.usual(Q('x', 40), [1, 2, 3, 4, 5].map(i => Q('p' + i, 1000)), NOW), .04));

test('days one chose oneself: against as many before, and not past what Meta has', () => { const s = IR.span({ from: '2026-12-05', to: '2027-01-09' }, NOW); assert.deepEqual([s.from, s.to, s.days.length, s.was[0], s.was.at(-1), s.latest], ['2026-12-05', '2026-12-27', 23, '2026-11-12', '2026-12-04', true]); assert.equal(IR.span({ from: '2026-12-05', to: '2026-12-05' }, NOW).days.length, 1); });
test('several accounts together: added up day by day, one without totals is left out and named, people are not added', () => {
  const s = IR.span(IR.lastDays(28, NOW), NOW), of = (account, v, w) => [...s.days.map(day => ({ account, day, numbers: { organic: v, all: v, reach: 3, followers: 7 } })), ...s.was.map(day => ({ account, day, numbers: { organic: w, all: w, followers: 5 } }))], l = [...of('ig:1', 30, 10), ...of('fb:2', 10, 10)], m = IR.measure(['ig:1', 'fb:2', 'fb:3'], 'all', s, l); assert.deepEqual([m.total, m.line[0], m.change, m.without], [1120, 40, 100, ['fb:3']]);
  assert.equal(IR.measure(['ig:1', 'fb:2'], 'reach', s, l).total, null); assert.deepEqual([IR.measure(['ig:1', 'fb:2'], 'followers', s, l).total, IR.measure(['ig:1', 'fb:2'], 'followers', s, l).gained], [14, 4]); l[0].numbers.mixed = 1; assert.equal(IR.measure('ig:1', 'paid', s, l).mixed, true); assert.equal(IR.measure('ig:1', 'organic', s, l).mixed, false); assert.equal(IR.measure(['fb:3'], 'all', s, l).total, null);
});
test('the same content on two platforms becomes one; two posts of one account never do', () => {
  const m = (id, account, at, o = {}) => ({ id, account, brand: 'ab', kind: 'reel', text: 'Same words', posted_at: at, numbers: { organic: 10, all: 12, likes: 1, reach: 5 }, cid: '', nots: [], ...o }), l = IR.merge([m('a', 'ig:1', '2026-12-01T00:00:00Z'), m('b', 'fb:2', '2026-12-01T01:00:00Z'), m('c', 'ig:1', '2026-12-01T02:00:00Z'), m('d', 'fb:2', '2026-12-04T00:00:00Z'), m('e', 'ig:1', '2026-12-08T00:00:00Z', { text: 'x', cid: 'k' }), m('f', 'fb:2', '2026-12-10T00:00:00Z', { text: 'y', cid: 'k' }), m('g', 'ig:9', '2026-12-10T00:00:00Z', { brand: 'cd', text: 'y' })]);
  assert.deepEqual(l.map(g => g.parts.map(p => p.id).join('')), ['ab', 'c', 'd', 'ef', 'g']); assert.deepEqual(l[0].numbers, { organic: 20, all: 24, interactions: 2, likes: 2 });
});
test('all time is the sum of the days, and organic only when every day knows it', () => { const l = [line('2025-03-01', { followers: 1 }), line('2025-03-02', { organic: 5, all: 9, interactions: 2 }), line('2026-03-02', { organic: 1, all: 1, interactions: 1, followers: 8 })]; assert.deepEqual(IR.life({ id: 'ig:1', totals: { posts: 40 } }, [], l), { posts: 40, followers: 8, all: 10, organic: 6, acts: 3, mixed: false, since: '2025-03-02' }); l[2].numbers = { all: 1 }; assert.equal(IR.life({ id: 'ig:1' }, [{ account: 'ig:1' }], l).organic, null); assert.equal(IR.life({ id: 'ig:1' }, [{ account: 'ig:1' }], l).posts, 1); });

test('the ready-made answers, ending yesterday; one that has no day yet stays in its place and says so', () => {
  const at = t => Object.fromEntries(IR.presets(Date.parse(t)).map(p => [p.v, p.none ? 'none' : p.from + ' ' + p.to])), d = at('2026-12-30T20:00:00Z'); assert.deepEqual(Object.keys(d), ['this-week', 'last-week', 'this-month', 'last-month', 'last-6m', 'this-year', 'last-year', 'last-30', 'last-90']);
  assert.deepEqual(Object.values(d), ['2026-12-28 2026-12-29', '2026-12-21 2026-12-27', '2026-12-01 2026-12-29', '2026-11-01 2026-11-30', '2026-07-01 2026-12-29', '2026-01-01 2026-12-29', '2025-01-01 2025-12-31', '2026-11-30 2026-12-29', '2026-10-01 2026-12-29']); assert.equal(at('2026-12-28T20:00:00Z')['this-week'], 'none', 'on a Monday'); const first = at('2027-01-01T20:00:00Z'); assert.deepEqual([first['this-month'], first['this-year'], first['last-month'], first['last-year']], ['none', 'none', '2026-12-01 2026-12-31', '2026-01-01 2026-12-31']);
});
test('Viewers of a month or of thirty days: Meta counts 28, so the last 28 of them stand, and it is said', () => { const s = IR.span(IR.lastDays(30, NOW), NOW), l = [...put(s.days, () => ({ reach: 5 })), ...put(s.was, () => ({ reach: 5 }))]; l.find(x => x.day === s.to).numbers.reach28 = 300; l.find(x => x.day === s.was.at(-1)).numbers.reach28 = 200; const m = IR.measure('ig:1', 'reach', s, l); assert.deepEqual([m.total, m.change, m.counted], [300, 50, 28]); assert.equal(IR.measure('ig:1', 'reach', IR.span(IR.lastDays(90, NOW), NOW), l).total, null); });
const M = (id, account, at, o = {}) => ({ id, account, platform: account.slice(0, 2), brand: 'ab', kind: 'reel', text: 'NEW ARRIVAL', posted_at: at, numbers: { organic: 10, all: 12 }, cid: '', nots: [], ...o }), ids = l => l.map(g => g.parts.map(p => p.id).join(''));
test('one platform that gave no numbers does not hide the other: it is named', () => { const [g] = IR.merge([M('a', 'ig:1', '2026-12-01T00:00:00Z'), M('b', 'fb:2', '2026-12-01T00:05:00Z', { numbers: { likes: 3 } })]); assert.deepEqual([g.numbers.all, g.numbers.organic, g.missing], [12, 10, ['fb']]); });
test('posts linked to different cards are never one, and the same words twice in a day keep their pairs', () => {
  assert.deepEqual(ids(IR.merge([M('a', 'ig:1', '2026-12-01T00:00:00Z', { cid: 'A' }), M('b', 'fb:2', '2026-12-01T00:05:00Z', { cid: 'B' })])), ['a', 'b']);
  assert.deepEqual(ids(IR.merge([M('a', 'ig:1', '2026-12-01T00:00:00Z'), M('b', 'ig:1', '2026-12-01T00:30:00Z'), M('c', 'fb:2', '2026-12-01T01:00:00Z'), M('d', 'fb:2', '2026-12-01T01:30:00Z')])), ['ac', 'bd']); assert.deepEqual(ids(IR.merge([M('a', 'ig:1', '2026-12-01T00:00:00Z'), M('b', 'ig:1', '2026-12-01T04:00:00Z'), M('c', 'fb:2', '2026-12-01T04:01:00Z')])), ['a', 'bc']);
});
test('a day without its total does not take an account out of all time', () => { const l = [line('2026-01-01', { organic: 5 }), line('2026-01-02', { organic: 5, all: 100 })]; assert.equal(IR.life({ id: 'ig:1' }, [], l).all, 105); });
test('followers that are only known since today stand for the last days', () => { const s = IR.span(IR.lastDays(28, NOW), NOW), m = IR.measure(['ig:1', 'fb:2'], 'followers', s, [line('2026-12-28', { followers: 1840 }), { account: 'fb:2', day: '2026-12-27', numbers: { followers: 960 } }]); assert.deepEqual([m.total, m.gained, m.without], [2800, null, []]); });
test('on two platforms a post is held against others on the same two', () => { const two = (id, v) => IR.merge([M(id, 'ig:1', '2026-12-01T00:00:00Z', { text: id, numbers: { organic: v, all: v } }), M(id + 'f', 'fb:2', '2026-12-01T00:01:00Z', { text: id, numbers: { organic: v, all: v } })])[0], alone = IR.merge(Array.from({ length: 9 }, (_, i) => M('s' + i, 'ig:1', '2026-11-20T00:00:00Z', { text: 's' + i, numbers: { organic: 1, all: 1 } }))); assert.equal(IR.usual(two('x', 200), [...alone, ...[1, 2, 3, 4, 5].map(i => two('p' + i, 100))], NOW), 2); });
test('the days by account say the same as all of them in one list', () => { const s = IR.span(IR.lastDays(28, NOW), NOW), l = put(s.days, 7), by = new Map([['ig:1', l]]); assert.deepEqual(IR.measure('ig:1', 'all', s, by), IR.measure('ig:1', 'all', s, l)); assert.deepEqual(IR.life({ id: 'ig:1' }, [], by), IR.life({ id: 'ig:1' }, [], l)); });
