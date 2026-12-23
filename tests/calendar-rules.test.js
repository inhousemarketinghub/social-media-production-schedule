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

test('how many weeks: the whole month, or a few from this week on', () => {
  const mon = (ym, n, today = TODAY) => CR.rows(ym, n, today).map(r => r.days[0]);
  assert.deepEqual(mon('2026-12', 0), CR.grid('2026-12').map(r => r.days[0])); assert.deepEqual(mon('2026-12', 3), ['2026-12-21', '2026-12-28', '2027-01-04']); assert.deepEqual(CR.rows('2026-12', 3, TODAY).map(r => [r.ym, r.w]), [['2026-12', 3], ['2026-12', 4], ['2027-01', 1]]);
  assert.deepEqual(mon('2027-02', 2), ['2027-02-01', '2027-02-08'], 'another month starts at its first week'); assert.deepEqual(mon('2026-12', 1, '2026-12-27'), ['2026-12-21'], 'Sunday still belongs to its week');
});
test('a week of which nothing has begun is a later one', () => { const later = CR.rows('2026-12', 0, TODAY).filter(r => CR.isLater(r, TODAY)); assert.deepEqual(later.map(r => r.days[0]), ['2026-12-28']); assert.equal(CR.isLater(CR.rows('2026-12', 1, '2026-12-21')[0], '2026-12-21'), false); });
test('the lines of a week come out even', () => {
  const lines = (n, max) => { const k = CR.even(n, max), out = []; for (let i = n; i > 0; i -= k) out.push(Math.min(i, k)); return out; };
  assert.deepEqual([6, 7, 8, 9, 10, 12, 13].map(n => lines(n, 6)), [[6], [4, 3], [4, 4], [5, 4], [5, 5], [6, 6], [5, 5, 3]]); assert.deepEqual([1, 3].map(n => CR.even(n, 6)), [4, 4], 'a few do not get stretched'); assert.deepEqual([CR.even(5, 3), CR.even(1, 3), CR.even(0, 6)], [3, 3, 4]);
});

const soon = (l, o = {}) => CR.soon(l, o.boxes || [], o.today || TODAY), all = s => [s.late, s.today, s.tomorrow, s.week].map(x => ids(x.tasks));
test('first on a phone: late, today, tomorrow, and what is left of this week', () => {
  const l = [T('fri', 'post', { date: '2026-12-25' }), T('some', 'edit'), T('late', 'edit', { workDate: '2026-12-22' }), T('old', 'design', { week: 2 }), T('missed', 'post', { date: '2026-12-21' }), T('now', 'edit', { workDate: TODAY }), T('thu', 'edit', { workDate: '2026-12-24' }), T('w4', 'edit', { week: 4 }), T('ny', 'post', { date: '2027-01-02' })];
  assert.deepEqual(all(soon(l)), [['old', 'missed', 'late'], ['now'], ['thu'], ['fri', 'some']]); assert.deepEqual([soon(l).today.date, soon(l).tomorrow.date, soon(l).week.w], [TODAY, '2026-12-24', 3]);
});
test('finished work is never late; done today it still stands on today', () => assert.deepEqual(all(soon([T('d', 'edit', { workDate: '2026-12-22', done: true }), T('t', 'edit', { workDate: TODAY, done: true })])), [[], ['t'], [], []]));
test('late work from long ago is there too, whatever month it was in', () => assert.deepEqual(all(soon([T('x', 'edit', { month: '2026-10', week: 1 })]))[0], ['x']));
test('at the end of a week tomorrow is already the next one, and nothing is said twice', () => {
  const l = [T('mon', 'edit', { workDate: '2026-12-28', week: 4 }), T('w4', 'edit', { week: 4 }), T('w3', 'edit')]; assert.deepEqual(all(soon(l, { today: '2026-12-27' })), [[], [], ['mon'], ['w3']]);
});
test('assets stand where they are due', () => {
  const box = (key, due) => ({ key, due, items: [{}] }), s = soon([], { boxes: [box('a', '2026-12-18'), box('b', TODAY), box('c', '2026-12-24'), box('d', '2026-12-25'), box('e', '2026-12-29')] }); assert.deepEqual([s.late, s.today, s.tomorrow, s.week].map(x => x.boxes.map(b => b.key)), [['a'], ['b'], ['c'], ['d']]);
});
test('late: its day has passed, or its whole week has, and it is not finished', () => {
  const L = (o, st = 'edit') => CR.isLate(T('x', st, o), TODAY);
  assert.deepEqual([L({ workDate: '2026-12-22' }), L({ workDate: TODAY }), L({ week: 2 }), L({}), L({ week: 2, done: true })], [true, false, true, false, false]);
  assert.equal(L({ workDate: '2026-12-22', shot: true }, 'shoot'), false, 'filmed, assets not handed over: that is what the assets box is for'); assert.equal(L({ date: '2026-12-22' }, 'post'), true);
});
/* "This week" on a phone: what is in it already may have a day, and keeps it. */
test('let go in the week it is in already, under This week: nothing changes, the day stays', () => {
  const l = [T('p', 'post', { date: '2026-12-25' }), T('e', 'edit', { workDate: '2026-12-25' })]; assert.deepEqual(CR.planWeek(['p'], '2026-12', 3, l).writes, []); assert.deepEqual(CR.planWeek(['e'], '2026-12', 3, l).writes, []);
});
test('late work dragged to This week goes there, without a day', () => { const l = [T('e', 'edit', { workDate: '2026-12-16', week: 2 })], [w] = CR.planWeek(['e'], '2026-12', 3, l).writes; assert.deepEqual([w.week, w.workDate], [3, '']); });

test('how late, said the same everywhere: days late, due today, due tomorrow, or nothing', () => {
  const T = (o = {}) => ({ id: 'x', cid: 'c', stage: 'post', month: '2026-12', week: 3, date: '2026-12-22', workDate: '', done: false, ...o }), on = (t, d = '2026-12-24') => CR.dueText(t, d);
  assert.equal(on(T()), '2 days late'); assert.equal(on(T({ date: '2026-12-23' })), '1 day late'); assert.equal(on(T({ date: '2026-12-24' })), 'Due today'); assert.equal(on(T({ date: '2026-12-25' })), 'Due tomorrow'); assert.equal(on(T({ date: '2026-12-26' })), '');
  assert.equal(on(T({ done: true })), ''); assert.equal(on(T({ stage: 'shoot', workDate: '2026-12-24' })), 'Today', 'a shoot is not due, it happens'); assert.equal(on(T({ stage: 'shoot', workDate: '2026-12-25' })), 'Tomorrow');
  assert.equal(on(T({ stage: 'edit', date: '2026-12-22', week: 2 })), '4 days late', 'without a day the whole week counts, until its Sunday'); assert.equal(on(T({ stage: 'edit', week: 3 })), '', 'its week is not over');
});
test('only what is late: the weeks it is in, each once, oldest first', () => { assert.deepEqual(CR.rowsOf(['2026-12-23', '2026-12-01', '2026-12-21']).map(r => [r.ym, r.w, r.days[0]]), [['2026-11', 5, '2026-11-30'], ['2026-12', 3, '2026-12-21']]); });
