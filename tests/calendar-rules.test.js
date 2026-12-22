/* The calendar's rules. 2026-12-21 is a Monday: Dec W3 is 21 to 27 Dec, W4 is 28 Dec to 3 Jan, Jan W1 is 4 to 10 Jan. */
const test = require('node:test'), assert = require('node:assert/strict');
const SR = require('../js/schedule-rules.js'), CR = require('../js/calendar-rules.js');

const T = (id, stage, o = {}) => SR.normTask({ id, cid: 'c1', month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: 'December - Reels - Ep 1', owner: 'personal', people: [], days: stage === 'post' ? 0 : 1, cycle: '2026-12', date: '', workDate: '', note: '', done: false, doneAt: '', shot: false, shotAt: '', ...o });
const ids = l => l.map(t => t.id), get = (p, id) => p.writes.find(t => t.id === id), TODAY = '2026-12-23';

test('a month shows whole weeks, Monday first, and knows which week of the schedule each row is', () => {
  const g = CR.grid('2027-01');
  assert.deepEqual(g.map(r => [r.ym, r.w, r.days[0], r.days[6]]), [['2026-12', 4, '2026-12-28', '2027-01-03'], ['2027-01', 1, '2027-01-04', '2027-01-10'], ['2027-01', 2, '2027-01-11', '2027-01-17'], ['2027-01', 3, '2027-01-18', '2027-01-24'], ['2027-01', 4, '2027-01-25', '2027-01-31']]);
  assert.deepEqual(CR.grid('2027-02').map(r => r.days[0]), ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22'], 'a month of exactly four weeks');
  assert.equal(CR.grid('2026-08').length, 6); assert.ok(CR.grid('2026-08').every(r => r.days.length === 7));
});

test('the day of a card: Posting its posting date, the others the day of the work', () => {
  assert.equal(CR.dayOf(T('p', 'post', { date: '2026-12-24', workDate: '2026-12-01' })), '2026-12-24');
  assert.equal(CR.dayOf(T('e', 'edit', { date: '2026-12-24', workDate: '2026-12-22' })), '2026-12-22'); assert.equal(CR.dayOf(T('e', 'edit', { date: '2026-12-24' })), '');
});

test('a row: cards with a day stand on it, the others wait at the top of their week', () => {
  const row = CR.grid('2026-12').find(r => r.w === 3), l = [T('a', 'edit', { workDate: '2026-12-22' }), T('b', 'edit'), T('c', 'post', { date: '2026-12-27' }), T('d', 'edit', { week: 4 }), T('e', 'edit', { workDate: '2026-12-28', week: 4 })];
  const r = CR.place(l, row); assert.deepEqual(ids(r.loose), ['b']); assert.deepEqual(row.days.map(d => ids(r.on[d])), [[], ['a'], [], [], [], [], ['c']]);
});

test('dropped on a day: the work gets that day and its week, nothing else of the content moves', () => {
  const D = { date: '2026-12-30' }, l = [T('s', 'shoot', D), T('e', 'edit', D), T('p', 'post', { week: 4, ...D })], p = CR.planDay(['e'], '2027-01-05', l);
  assert.deepEqual(ids(p.writes), ['e']); const e = get(p, 'e'); assert.deepEqual([e.workDate, e.month, e.week, e.date], ['2027-01-05', '2027-01', 1, '2026-12-30']);
});
test('a Posting card dropped on a day: the posting date of the whole content, and the week of that card only', () => {
  const l = [T('e', 'edit'), T('p', 'post')], p = CR.planDay(['p'], '2026-12-31', l); assert.deepEqual(ids(p.writes).sort(), ['e', 'p']);
  assert.deepEqual([get(p, 'p').date, get(p, 'p').month, get(p, 'p').week, get(p, 'p').workDate], ['2026-12-31', '2026-12', 4, '']); assert.deepEqual([get(p, 'e').date, get(p, 'e').week], ['2026-12-31', 3]);
});
test('Pre-production has no day: dropped on one it only takes that week', () => {
  const p = CR.planDay(['a'], '2026-12-30', [T('a', 'pre')]); assert.deepEqual([get(p, 'a').workDate, get(p, 'a').month, get(p, 'a').week], ['', '2026-12', 4]); assert.deepEqual(CR.planDay(['a'], '2026-12-22', [T('a', 'pre')]).writes, []);
});
test('dropped where it already is: nothing to save', () => { const D = { date: '2026-12-24' }, l = [T('e', 'edit', { workDate: '2026-12-22', ...D }), T('p', 'post', D)]; assert.deepEqual(CR.planDay(['e'], '2026-12-22', l).writes, []); assert.deepEqual(CR.planDay(['p'], '2026-12-24', l).writes, []); });
test('a shoot dropped on a day with another shoot joins it, and the days are asked again', () => {
  const l = [T('s1', 'shoot', { workDate: '2026-12-22', days: 1.5 }), T('s2', 'shoot', { cid: 'c2' })], p = CR.planDay(['s2'], '2026-12-22', l);
  assert.equal(get(p, 's2').workDate, '2026-12-22'); assert.equal(get(p, 's1').days, 0); assert.equal(get(p, 's2').days, 0); assert.equal(p.daysCleared, true);
});
test('a whole shoot day moves together and keeps its total', () => {
  const l = [T('s1', 'shoot', { workDate: '2026-12-22', days: 1.5 }), T('s2', 'shoot', { cid: 'c2', workDate: '2026-12-22', days: 1.5 })], p = CR.planDay(['s1', 's2'], '2026-12-24', l);
  assert.deepEqual(p.writes.map(t => [t.id, t.workDate, t.days]), [['s1', '2026-12-24', 1.5], ['s2', '2026-12-24', 1.5]]); assert.equal(p.daysCleared, false);
});
test('dropped at the top of a week: only the week is known again', () => {
  const D = { date: '2026-12-24' }, l = [T('e', 'edit', { workDate: '2026-12-22', ...D }), T('p', 'post', D)], e = CR.planLoose(['e'], '2026-12', 4, l), p = CR.planLoose(['p'], '2026-12', 3, l);
  assert.deepEqual([get(e, 'e').workDate, get(e, 'e').week], ['', 4]); assert.deepEqual(ids(e.writes), ['e']); assert.equal(e.dateCleared, false);
  assert.deepEqual([get(p, 'p').date, get(p, 'e').date, p.dateCleared], ['', '', true]); assert.deepEqual(CR.planLoose(['e'], '2026-12', 3, [T('e', 'edit')]).writes, []);
});

const open = (l, o = {}) => CR.agenda(l, o.boxes || [], { ym: '2026-12', today: TODAY, ...o }), show = s => [s.kind, s.date || s.w || '', ids(s.tasks)];
test('the list on a phone: what is late, today, the rest of this week, then day by day', () => {
  const l = [T('late', 'edit', { workDate: '2026-12-22' }), T('old', 'design', { week: 2 }), T('missed', 'post', { date: '2026-12-21' }), T('now', 'edit', { workDate: TODAY }), T('some', 'edit'), T('fri', 'post', { date: '2026-12-25' }), T('w4', 'edit', { week: 4 }), T('ny', 'post', { date: '2027-01-02', week: 4 })];
  const a = open(l); assert.deepEqual(a.list.map(show), [['late', '', ['old', 'missed', 'late']], ['day', TODAY, ['now']], ['week', 3, ['some']], ['day', '2026-12-25', ['fri']], ['week', 4, ['w4']], ['day', '2027-01-02', ['ny']]]); assert.deepEqual(a.earlier, []);
});
test('today is always there, also with nothing on it', () => assert.deepEqual(open([]).list.map(show), [['day', TODAY, []]]));
test('finished work of earlier days is not late: it waits behind a button', () => {
  const l = [T('d', 'edit', { workDate: '2026-12-22', done: true }), T('w', 'edit', { week: 2, done: true })], a = open(l); assert.deepEqual(a.list.map(show), [['day', TODAY, []]]); assert.deepEqual(a.earlier.map(show), [['week', 2, ['w']], ['day', '2026-12-22', ['d']]]);
});
test('near the end of a month the list goes on for two weeks', () => {
  const l = [T('a', 'post', { date: '2027-01-12', month: '2027-01', week: 2 }), T('b', 'post', { date: '2027-01-14', month: '2027-01', week: 2 }), T('c', 'edit', { month: '2027-01', week: 2 })];
  assert.deepEqual(open(l, { today: '2026-12-30' }).list.map(show), [['day', '2026-12-30', []], ['week', 2, ['c']], ['day', '2027-01-12', ['a']]]);
});
test('late work from long ago is there too, whatever month it was in', () => assert.deepEqual(open([T('x', 'edit', { month: '2026-10', week: 1 })]).list[0].tasks.map(t => t.id), ['x']));
test('another month: all its days, nothing is called late', () => {
  const l = [T('a', 'edit', { workDate: '2027-01-05', month: '2027-01', week: 1 }), T('late', 'edit', { workDate: '2026-12-22' })]; assert.deepEqual(open(l, { ym: '2027-01' }).list.map(show), [['day', '2027-01-05', ['a']]]);
});
test('assets stand on the day they are due, late ones on top', () => {
  const box = (key, due) => ({ key, due, items: [{}] }), a = open([], { boxes: [box('x', '2026-12-25'), box('y', '2026-12-18')] });
  assert.deepEqual(a.list.map(s => [s.kind, s.date || '', s.boxes.map(b => b.key)]), [['late', '', ['y']], ['day', TODAY, []], ['day', '2026-12-25', ['x']]]);
});
test('late: its day has passed, or its whole week has, and it is not finished', () => {
  const L = (o, st = 'edit') => CR.isLate(T('x', st, o), TODAY);
  assert.deepEqual([L({ workDate: '2026-12-22' }), L({ workDate: TODAY }), L({ week: 2 }), L({}), L({ week: 2, done: true })], [true, false, true, false, false]);
  assert.equal(L({ workDate: '2026-12-22', shot: true }, 'shoot'), false, 'filmed, assets not handed over: that is what the assets box is for'); assert.equal(L({ date: '2026-12-22' }, 'post'), true);
});
