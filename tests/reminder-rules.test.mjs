/* What the phone says in the morning. 2026-12-21 is a Monday, so 24 Dec is a Thursday and 26 Dec a Saturday. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import SR from '../js/schedule-rules.js';
import { morning, feedbackNote, todayIn } from '../supabase/functions/reminders/rules.js';

const ME = '1a1a1a1a-0000-4000-8000-000000000001', IZ = '1a1a1a1a-0000-4000-8000-000000000004', people = [{ id: ME, name: 'yiwen' }, { id: IZ, name: 'IZZUL ISMAIL' }];
let n = 0;
const T = (stage, name, o = {}) => SR.normTask({ id: 't' + ++n, cid: 'c-' + name, month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: `December - Reels - ${name}`, owner: 'personal', people: [ME], days: 1, cycle: '2026-12', date: '', workDate: '', note: '', done: false, doneAt: '', shot: false, shotAt: '', ...o });
const say = (tasks, today = '2026-12-23', o = {}) => morning({ tasks, today, people, settings: { specialistId: ME, brands: [], assetLead: 1, workDays: 5 }, status: {}, lang: 'en', ...o });
const lines = m => m && m.body.split('\n');

test('nothing to say: nothing is sent', () => { assert.equal(say([]), null); assert.equal(say([T('edit', 'A', { workDate: '2026-12-24' }), T('edit', 'B', { workDate: '2026-12-23', done: true }), T('edit', 'C')]), null); });
test('today: the work planned for today and what is posted today, each once', () => {
  const m = say([T('edit', 'A', { workDate: '2026-12-23' }), T('post', 'B', { date: '2026-12-23' }), T('design', 'C', { workDate: '2026-12-23', done: true })]);
  assert.equal(m.title, '2 today'); assert.deepEqual(lines(m), ['Edit: A', 'Post: B']);
});
test('outsourced work says who does it', () => assert.deepEqual(lines(say([T('edit', 'A', { workDate: '2026-12-23', owner: 'outsource', people: [IZ] })])), ['Edit: A (IZZUL ISMAIL)']));
test('shoots of one day are one thing', () => { const S = { workDate: '2026-12-23', days: 1.5 }, m = say([T('shoot', 'A', S), T('shoot', 'B', S)]); assert.equal(m.title, '1 today'); assert.deepEqual(lines(m), ['Shoot: A, B']); });
test('posted within two days while an earlier stage is not finished: at risk, and before everything else', () => {
  const P = { cid: 'c1', date: '2026-12-25' }, m = say([T('edit', 'X', { workDate: '2026-12-23' }), T('post', 'A', P), T('edit', 'A', { ...P, date: P.date }), T('shoot', 'A', { ...P, shot: true })]);
  assert.equal(m.title, '1 today · 1 at risk'); assert.deepEqual(lines(m), ['Post on Fri 25: A. Edit is not done yet', 'Edit: X']);
  assert.equal(say([T('post', 'A', { cid: 'c1', date: '2026-12-26' }), T('edit', 'A', { cid: 'c1', date: '2026-12-26' })]), null, 'three days is still time');
  assert.equal(say([T('post', 'A', P), T('edit', 'A', { ...P, done: true })]), null);
});
test('posted today and not finished: at risk, not counted twice', () => { const P = { cid: 'c1', date: '2026-12-23' }, m = say([T('post', 'A', P), T('edit', 'A', P)]); assert.equal(m.title, '1 at risk'); assert.deepEqual(lines(m), ['Post today: A. Edit is not done yet']); });
test('a shoot within two days while Notion still says Planning: at risk', () => {
  const s = T('shoot', 'A', { workDate: '2026-12-24' }); assert.deepEqual(lines(say([s], '2026-12-23', { status: { 'c-A': 'Planning' } })), ['Shoot tomorrow: A. Still in Planning in Notion']); assert.equal(say([s], '2026-12-23', { status: { 'c-A': 'Assign to Production' } }), null); assert.equal(say([s]), null, 'no page, nothing known');
});
test('a shoot today that is still in Planning is said once', () => assert.equal(say([T('shoot', 'A', { workDate: '2026-12-23' })], '2026-12-23', { status: { 'c-A': 'Planning' } }).title, '1 at risk'));
test('outsourced work for tomorrow: a word to the person who does it', () => {
  const O = { workDate: '2026-12-24', owner: 'outsource' }; assert.deepEqual(lines(say([T('edit', 'A', { ...O, people: [IZ] })])), ['Check with IZZUL ISMAIL: Edit of A is for tomorrow']); assert.deepEqual(lines(say([T('edit', 'A', { ...O, people: [] })])), ['Check with the outsourced team: Edit of A is for tomorrow']);
});
test('late is said the morning after; what is late for longer only on Monday and Thursday', () => {
  const l = [T('edit', 'A', { workDate: '2026-12-22' }), T('design', 'B', { week: 2 })], wed = say(l); assert.equal(wed.title, '1 late'); assert.deepEqual(lines(wed), ['Late: Edit, A (Tue 22)']);
  const thu = say(l, '2026-12-24'); assert.equal(thu.title, '2 late'); assert.deepEqual(lines(thu), ['Late: Design, B (Dec W2)', 'Late: Edit, A (Tue 22)']); assert.equal(say(l, '2026-12-25'), null);
});
test('Monday looks back to Friday: a week that ended is new then', () => {
  assert.equal(say([T('edit', 'A', { week: 2 })], '2026-12-21').title, '1 late'); assert.equal(say([T('edit', 'A', { week: 2 })], '2026-12-22'), null); assert.equal(say([T('post', 'A', { date: '2026-12-18' })], '2026-12-21').title, '1 late');
});
test('every kind gets a line before one kind takes them all', () => {
  const l = [...['A', 'B', 'C', 'D', 'E'].map(x => T('edit', x, { workDate: '2026-12-23' })), T('post', 'P', { date: '2026-12-24' }), T('design', 'W')]; const m = say(l, '2026-12-24');
  assert.equal(m.title, '1 today · 5 late · 1 still open this week'); assert.deepEqual(lines(m), ['Post: P', 'Late: Edit, A (Wed 23)', 'Late: Edit, B (Wed 23)', 'This week: Design, W']);
});
test('work with only a week: on Monday, and again on Thursday when it is still open', () => {
  const l = [T('edit', 'A'), T('pre', 'B'), T('edit', 'C', { done: true }), T('edit', 'D', { week: 4 })];
  assert.equal(say(l, '2026-12-21').title, '2 this week'); assert.deepEqual(lines(say(l, '2026-12-21')), ['This week: Pre-prod, B', 'This week: Edit, A']); assert.equal(say(l, '2026-12-22'), null); assert.equal(say(l, '2026-12-24').title, '2 still open this week'); assert.equal(say(l, '2026-12-25'), null);
});
test('assets that are due today or late', () => {
  const l = [T('shoot', 'A', { cid: 'c1', week: 2, workDate: '2026-12-16', shot: true }), T('edit', 'A', { cid: 'c1', week: 4 })], box = SR.assetBoxes(l, { lead: 1, workDays: 5, today: '2026-12-23' })[0]; assert.equal(box.due, '2026-12-25');
  assert.deepEqual(lines(say(l, '2026-12-25')), ['Assets due today: A']); assert.equal(say(l, '2026-12-24'), null); const late = say(l, '2026-12-28'); assert.equal(late.title, '1 late · 1 this week'); assert.equal(lines(late)[0], 'Assets late: A (Fri 25)');
});
test('on a weekend only what is really for that day, or about to go wrong', () => {
  const late = T('edit', 'A', { workDate: '2026-12-22' }); assert.equal(say([late], '2026-12-26'), null); const m = say([late, T('post', 'B', { date: '2026-12-26' })], '2026-12-26'); assert.equal(m.title, '1 today'); assert.deepEqual(lines(m), ['Post: B']);
});
test('four lines at most; the title still counts everything', () => {
  const m = say(['A', 'B', 'C', 'D', 'E', 'F'].map(x => T('edit', x, { workDate: '2026-12-23' }))); assert.equal(m.title, '6 today'); assert.equal(lines(m).length, 4);
});
test('a very long name does not make the message too big', () => assert.ok(new TextEncoder().encode(JSON.stringify(say(Array.from({ length: 5 }, (_, i) => T('shoot', '沙发'.repeat(200) + i, { workDate: '2026-12-23' }))))).length < 2500));
test('a content without a name is called what it is', () => assert.deepEqual(lines(say([T('edit', '', { title: '', workDate: '2026-12-23' })])), ['Edit: Reels 1']));
test('in Chinese', () => {
  const P = { cid: 'c1', date: '2026-12-24' }, m = say([T('edit', 'X', { workDate: '2026-12-24', owner: 'outsource', people: [IZ] }), T('post', 'A', P), T('edit', 'A', P), T('design', 'B', { workDate: '2026-12-22' }), T('post', 'Z', { date: '2026-12-23' })], '2026-12-23', { lang: 'zh' });
  assert.equal(m.title, '今天 1 件事 · 2 件快来不及 · 1 件过期'); assert.deepEqual(lines(m), ['明天发 A，Edit 还没做完', '记得催 IZZUL ISMAIL：X 的 Edit 明天要交', 'Post：Z', '过期：Design，B（Tue 22）']);
});
test('new feedback', () => { assert.deepEqual(feedbackNote({ kind: 'bug', message: 'The card\n\njumps back' }, 'en'), { title: 'New feedback: Bug', body: 'The card jumps back' }); assert.equal(feedbackNote({ kind: 'idea', message: 'x'.repeat(5000) }, 'en').body.length, 160); });
test('today is the day in Kuala Lumpur, wherever the server stands', () => { assert.equal(todayIn(Date.parse('2026-12-23T00:00:00Z')), '2026-12-23'); assert.equal(todayIn(Date.parse('2026-12-22T15:59:00Z')), '2026-12-22'); assert.equal(todayIn(Date.parse('2026-12-22T16:00:00Z')), '2026-12-23'); });
test('the cloud works with the same rules as the page', () => { for (const f of ['schedule-rules.js', 'calendar-rules.js']) assert.equal(readFileSync(new URL('../supabase/functions/reminders/' + f, import.meta.url), 'utf8'), readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')); });
