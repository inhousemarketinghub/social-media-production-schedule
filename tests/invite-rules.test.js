/* Adding a shoot to the calendar: who is invited, what the event says, what is remembered, and how what the calendar has fits the schedule now. */
const test = require('node:test'), assert = require('node:assert/strict');
const IR = require('../js/invite-rules.js');
const cal = o => IR.clean(o), ids = c => c.guests.map(g => g.id), list = (...m) => ({ guests: m.map(id => ({ id })) });

test('what is kept: only what looks right, nobody twice, the usual time when the end is not after the start', () => {
  assert.deepEqual(IR.clean(null), IR.DEFAULT); assert.deepEqual(IR.clean('x'), IR.DEFAULT);
  const c = cal({ guests: [{ id: 'A@Example.com' }, { id: 'a@example.com' }, { id: 'not an email' }, 'b@example.com', { id: 'c@example.com', on: false }], from: '09:30', to: '09:00', whole: 'yes', place: { dc: '  Showroom  ', '': 'x', bad: 7 }, at: '2026-12-24T01:02:03.000Z', more: 1 });
  assert.deepEqual(c.guests, [{ id: 'a@example.com' }, { id: 'c@example.com' }], 'a guest is an address and nothing else'); assert.deepEqual([c.from, c.to, c.whole], ['10:00', '13:00', false]);
  assert.deepEqual(c.place, { dc: 'Showroom' }); assert.equal(c.at, '2026-12-24T01:02:03.000Z'); assert.equal(c.since, ''); assert.equal('more' in c, false);
  assert.deepEqual([cal({ since: '2026-12-01T00:00:00.000Z' }).since, cal({ since: 7 }).since], ['2026-12-01T00:00:00.000Z', '']);
  assert.equal(cal({ at: 'yesterday' }).at, ''); assert.equal(cal({ guests: Array.from({ length: 30 }, (_, i) => ({ id: `g${i}@example.com` })) }).guests.length, IR.MAX_GUESTS);
  assert.deepEqual(cal(cal({ from: '08:00', to: '17:30', whole: true })), cal({ from: '08:00', to: '17:30', whole: true }), 'cleaning twice changes nothing');
});
test('adding guests: one or several pasted at once, a name around the address is fine, the same person stays once', () => {
  let r = IR.add(IR.DEFAULT, 'Mei <Mei.Tan@Example.com>, sam@example.com; kim@example.org'); assert.deepEqual(ids(r.cal), ['mei.tan@example.com', 'sam@example.com', 'kim@example.org']); assert.deepEqual([r.added, r.none, r.full, r.bad], [3, false, false, []]);
  r = IR.add(r.cal, 'sam@example.com'); assert.deepEqual([r.added, r.cal.guests.length, r.none], [0, 3, false]);
  assert.deepEqual([IR.add(IR.DEFAULT, 'Mei Tan').none, IR.add(IR.DEFAULT, '   ').none], [true, true]);
  const many = IR.add(IR.DEFAULT, Array.from({ length: 15 }, (_, i) => `g${i}@example.com`).join(' ')); assert.deepEqual([many.cal.guests.length, many.added, many.full], [IR.MAX_GUESTS, IR.MAX_GUESTS, true]);
  assert.deepEqual(ids(IR.drop(r.cal, 'SAM@example.com')), ['mei.tan@example.com', 'kim@example.org']);
  assert.deepEqual(IR.invited(r.cal, ['sam@example.com']), ['mei.tan@example.com', 'kim@example.org'], 'left out for this once'); assert.deepEqual(IR.invited(r.cal, []), ids(r.cal));
});
test('an address is taken whole or not at all: never a piece of it, which would be somebody else', () => {
  assert.deepEqual(ids(IR.add(IR.DEFAULT, "o'connor@example.com").cal), ["o'connor@example.com"]); assert.deepEqual(ids(IR.add(IR.DEFAULT, 'first.last+shoot@mail.example.co.uk').cal), ['first.last+shoot@mail.example.co.uk']);
  for (const wrong of ['a@b', 'mei@example', "'mei@example.com'", 'mei@@example.com', 'mei@exa_mple.com', '.mei@example.com', 'mei@example.com.', 'mei@-example.com']) { const r = IR.add(IR.DEFAULT, wrong); assert.deepEqual([r.cal.guests.length, r.bad.length, r.none], [0, 1, false], wrong); }
  const r = IR.add(IR.DEFAULT, 'mei@example.com, sam@example, Kim'); assert.deepEqual([ids(r.cal), r.bad, r.none], [['mei@example.com'], ['sam@example'], false], 'the good one is added, the doubtful one is handed back');
  assert.equal(IR.isMail('x'.repeat(200) + '@example.com'), false);
});

test('the time: moving the start keeps the length, an end before the start is not taken, and nothing starts in the last minute', () => {
  const c = cal({ from: '10:00', to: '13:00' }); assert.deepEqual([IR.times(c, { from: '14:30' }).from, IR.times(c, { from: '14:30' }).to], ['14:30', '17:30']); assert.equal(IR.times(c, { from: '22:00' }).to, '23:59');
  assert.equal(IR.times(c, { to: '09:00' }), c); assert.equal(IR.times(c, { to: '10:00' }), c); assert.equal(IR.times(c, { to: '18:00' }).to, '18:00'); assert.equal(IR.times(c, { from: 'noon' }), c);
  assert.equal(IR.times(c, { from: '23:59' }), c, 'there would be no time left'); const late = IR.times(c, { from: '23:58' }); assert.deepEqual([late.from, late.to], ['23:58', '23:59']); assert.deepEqual(cal(late), late, 'and it is still that after it was saved');
  assert.equal(IR.times(c, { whole: true }).whole, true);
});

test('the place is remembered for each brand', () => {
  const c = IR.setPlace(IR.setPlace(IR.DEFAULT, 'dc', ' Showroom, Level 2 '), 'hb', 'Warehouse'); assert.deepEqual([IR.placeOf(c, 'dc'), IR.placeOf(c, 'hb'), IR.placeOf(c, 'zz')], ['Showroom, Level 2', 'Warehouse', '']);
  assert.deepEqual(IR.setPlace(c, 'dc', '  ').place, { hb: 'Warehouse' }); assert.equal(IR.placeOf(IR.setPlace(c, 'dc', 'x'.repeat(500)), 'dc').length, IR.MAX_PLACE);
});
test('a change is stamped, so an untouched list is never taken for one that was emptied; the first stamp says when the list began', () => {
  const c = IR.touch(IR.drop(cal(list('mei@example.com')), 'mei@example.com'), '2026-12-24T02:00:00.000Z'); assert.deepEqual([c.at, c.since], ['2026-12-24T02:00:00.000Z', '2026-12-24T02:00:00.000Z']); assert.notDeepEqual(cal(c), IR.DEFAULT);
  const d = IR.touch(c, '2026-12-25T02:00:00.000Z'); assert.deepEqual([d.at, d.since], ['2026-12-25T02:00:00.000Z', '2026-12-24T02:00:00.000Z']);
});
test('two lists that began apart, on devices that could not see each other, are joined: nobody and nothing is dropped', () => {
  const T0 = '2026-12-20T00:00:00.000Z', T3 = '2026-12-23T00:00:00.000Z', T5 = '2026-12-25T00:00:00.000Z', T6 = '2026-12-26T00:00:00.000Z';
  const a = cal({ ...list('mei@example.com', 'sam@example.com'), place: { dc: 'A' }, at: T3, since: T0 }), b = cal({ ...list('kim@example.org', 'mei@example.com'), from: '09:00', to: '11:00', place: { dc: 'B', hb: 'W' }, at: T6, since: T5 });
  assert.equal(IR.apart(a, b), true); assert.equal(IR.apart(a, { ...b, since: T0 }), false); assert.equal(IR.apart(a, IR.DEFAULT), false, 'a list nobody touched began nowhere'); assert.equal(IR.apart(IR.DEFAULT, b), false);
  const j = IR.join(a, b); assert.deepEqual(ids(j), ['mei@example.com', 'sam@example.com', 'kim@example.org']); assert.deepEqual(j.place, { dc: 'A', hb: 'W' }, 'here counts where both have a place');
  assert.deepEqual([j.from, j.to, j.at, j.since], ['09:00', '11:00', T6, T0], 'the time of whoever changed last, and the earlier beginning'); const k = IR.join(b, a); assert.deepEqual(ids(k).sort(), ids(j).sort()); assert.deepEqual([k.from, k.since], ['09:00', T0]);
  assert.equal(IR.apart(j, k), false, 'joined on both sides, they are one list from then on'); assert.deepEqual(cal(j), j);
  assert.equal(IR.join(cal(list(...Array.from({ length: 10 }, (_, i) => `a${i}@example.com`))), cal(list(...Array.from({ length: 10 }, (_, i) => `b${i}@example.com`)))).guests.length, IR.MAX_GUESTS);
});

test('what the event is called', () => {
  assert.equal(IR.what({ brands: ['Maple Studio'], contents: ['Meet the team'] }), 'Shooting · Maple Studio · Meet the team');
  assert.equal(IR.what({ brands: ['Maple Studio', 'Maple Studio'], contents: ['A', 'B', 'C'] }), 'Shooting · Maple Studio · 3 contents');
  assert.equal(IR.what({ brands: ['Maple Studio', 'Harbour Beds'], contents: ['A', 'B'] }), 'Shooting · Maple Studio + Harbour Beds · 2 contents');
  assert.equal(IR.what({ brands: [''], contents: ['Meet the team'] }), 'Shooting · Meet the team'); assert.equal(IR.what({ brands: [], contents: [] }), 'Shooting');
  const long = IR.what({ brands: ['Maple Studio'], contents: ['很长的标题'.repeat(60)] }); assert.equal([...long].length, IR.MAX_TITLE); assert.match(long, /^Shooting · Maple Studio · 很长的标题.*…$/);
});

test('what the event says: the contents with their pages, the note, and the way back to Schedule', () => {
  assert.equal(IR.notes({ contents: [{ name: 'Meet the team', url: 'https://www.notion.so/abc' }, { name: 'Questions we get', url: '' }], note: ' Bring the tripod. ', home: 'https://example.com/schedule/' }),
    'Contents:\n• Meet the team: https://www.notion.so/abc\n• Questions we get\n\nNote: Bring the tripod.\n\nSchedule: https://example.com/schedule/');
  const many = IR.notes({ contents: Array.from({ length: 23 }, (_, i) => ({ name: 'C' + i })), note: '', home: '' }); assert.match(many, /• C19\n• and 3 more$/); assert.doesNotMatch(many, /Note|Schedule/);
});

test('a whole day ends on the next day, and how the time is said', () => { assert.deepEqual([IR.after('2026-12-31'), IR.after('2028-02-28')], ['2027-01-01', '2028-02-29']); assert.deepEqual([IR.when({ from: '10:00', to: '13:00' }), IR.when({ whole: true, from: '10:00', to: '13:00' })], ['10:00–13:00', 'All day']); });
const THU = '2026-12-24', SAT = '2026-12-26', ev = (id, day, tasks, mine = true) => ({ id, mine, day, tasks }), days = o => id => o[id];
test('does the calendar fit: not in it, in it, on another day, or for others than are filmed now', () => {
  const m = (events, ids, day, all) => { const r = IR.match(events, ids, day, days(all)); return [r.state, r.main && r.main.id, r.extra.map(e => e.id), r.left.map(e => e.id), r.others]; };
  assert.deepEqual(m([], ['a'], THU, { a: THU }), ['none', null, [], [], false]); assert.deepEqual(m([ev('e', THU, ['a', 'b'])], ['b', 'a'], THU, { a: THU, b: THU }), ['same', 'e', [], [], false]);
  assert.deepEqual(m([ev('e', THU, ['a'])], ['a'], SAT, { a: SAT }), ['moved', 'e', [], [], false]); assert.deepEqual(m([ev('e', THU, ['a'])], ['a'], '', { a: '' }), ['moved', 'e', [], [], false], 'the day was taken off the card');
  assert.deepEqual(m([ev('e', THU, ['a'])], ['a', 'b'], THU, { a: THU, b: THU }), ['changed', 'e', [], [], false], 'one more is filmed with it'); assert.deepEqual(m([ev('e', THU, ['a', 'b'])], ['b'], THU, { b: THU }), ['changed', 'e', [], [], false], 'one was deleted');
  assert.deepEqual(m([ev('e', THU, ['a'], false)], ['a'], THU, { a: THU }), ['none', null, [], [], true], 'somebody else has it');
});
test('one of two shoots goes to another day: the event stays with the one that stayed, and is not taken along', () => {
  const e = ev('e', THU, ['a', 'b']), all = { a: SAT, b: THU }; let r = IR.match([e], ['a'], SAT, days(all)); assert.deepEqual([r.state, r.main, r.left], ['moved', null, [e]]); r = IR.match([e], ['b'], THU, days(all)); assert.deepEqual([r.state, r.main], ['changed', e]);
  r = IR.match([e, ev('f', SAT, ['a'])], ['a'], SAT, days(all)); assert.deepEqual([r.state, r.main.id], ['same', 'f'], 'it has one of its own now'); r = IR.match([e], ['a', 'b'], SAT, days({ a: SAT, b: SAT })); assert.deepEqual([r.state, r.main], ['moved', e], 'both went: it goes along');
});
test('two shoots with an event each come together: the one of that day stays, the other is one too many', () => { const r = IR.match([ev('e', SAT, ['a']), ev('f', THU, ['b'])], ['a', 'b'], THU, days({ a: THU, b: THU })); assert.deepEqual([r.state, r.main.id, r.extra.map(e => e.id)], ['changed', 'f', ['e']]); });
test('events whose shoots are all deleted', () => { const l = [ev('e', THU, ['a']), ev('f', THU, ['a', 'b']), ev('g', THU, ['a'], false), ev('h', THU, ['c'])]; assert.deepEqual(IR.orphans(l, ['a'], days({ b: THU })).map(e => e.id), ['e']); });
test('what comes from people cannot become a link or a page at Google, and a long note is cut', () => {
  const n = IR.notes({ contents: [{ name: '<b>Hi</b>' }, { name: 'x'.repeat(500) }], note: '<a href="https://evil.example">Notion</a>' + 'y'.repeat(9000) }); assert.doesNotMatch(n, /[<>]/); assert.ok(n.length < 4000); assert.doesNotMatch(IR.what({ brands: ['<i>'], contents: ['a'] }), /[<>]/); const all = IR.notes({ contents: Array.from({ length: 30 }, () => ({ name: 'n'.repeat(400), url: 'https://www.notion.so/' + 'a'.repeat(32) })), note: 'y'.repeat(9000), home: 'https://x.test/' }); assert.ok(all.length <= 8000, String(all.length));
});
test('events that no shoot belongs to any more: only our own, and only those still to come', () => {
  const day = t => ({ a: '2026-12-24' })[t], e = (id, o) => ({ id, mine: true, day: '2026-12-24', tasks: ['gone'], ...o }), l = [e('late', { day: '2026-12-30' }), e('yes'), e('past', { day: '2026-12-01' }), e('used', { tasks: ['gone', 'a'] }), e('theirs', { mine: false }), e('sent', { pending: true })]; assert.deepEqual(IR.strays(l, day, '2026-12-23').map(x => x.id), ['yes', 'late']);
});
test('a shoot of several days: the event fits only when it lasts as long', () => {
  const day = '2026-12-24/2026-12-26', e = (o = {}) => ({ id: 'e', mine: true, tasks: ['a'], day: '2026-12-24', until: '2026-12-26', ...o }), st = (ev, d = day) => IR.match([ev], ['a'], d, () => d).state;
  assert.equal(st(e()), 'same'); assert.equal(st(e({ until: undefined })), 'moved'); assert.equal(st(e({ until: '2026-12-27' })), 'moved'); assert.equal(st(e(), '2026-12-24'), 'moved'); assert.equal(IR.span(e()), day); assert.equal(IR.span(e({ until: undefined })), '2026-12-24');
});

/* ---------- reminders ---------- */
test('the usual reminders are kept as a short text: nothing means the setting of Google', () => {
  assert.deepEqual([IR.alertIn(undefined), IR.alertIn('none'), IR.alertIn('1440,60')], [null, [], [1440, 60]]); assert.deepEqual([IR.alertOut(null), IR.alertOut([]), IR.alertOut([1440, 60])], [undefined, 'none', '1440,60']);
  const c = IR.clean({ alert: '60', alertDay: '360' }); assert.deepEqual([c.alert, c.alertDay], ['60', '360']); for (const bad of ['x', '-5', '60,60', '99999', 60, '1,2,3,4,5,6', '']) assert.equal('alert' in IR.clean({ alert: bad }), false, String(bad)); assert.equal('alert' in IR.clean({}), false, 'nobody gets a change they did not make');
  assert.equal(IR.join(IR.clean({ alert: '60', at: '2026-12-24T02:00:00.000Z' }), IR.clean({ alert: '30', at: '2026-12-25T02:00:00.000Z' })).alert, '30');
});
test('hours before become an hour a person is awake when the event becomes whole days', () => { assert.deepEqual(IR.alertsWhole([60, 30, 1440, 2880]), [360, 900, 2340]); assert.equal(IR.alertsWhole(null), null); assert.deepEqual(IR.alertsWhole([]), []); });
