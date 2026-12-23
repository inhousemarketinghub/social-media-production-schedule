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
const lines = m => m && m.body.split('\n'), G = '\u2002';

test('nothing to say: nothing is sent', () => { assert.equal(say([]), null); assert.equal(say([T('edit', 'A', { workDate: '2026-12-24' }), T('edit', 'B', { workDate: '2026-12-23', done: true }), T('edit', 'C')]), null); });
test('today: the work planned for today and what is posted today, Post first, each once', () => {
  const m = say([T('edit', 'A', { workDate: '2026-12-23' }), T('post', 'B', { date: '2026-12-23' }), T('design', 'C', { workDate: '2026-12-23', done: true })]);
  assert.equal(m.title, '2 today'); assert.deepEqual(lines(m), [`📤 Post${G}B`, `✂️ Edit${G}A`]);
});
test('things of one kind share a line, and long names get shorter before one is left out', () => {
  const day = { workDate: '2026-12-23' }, names = l => lines(say(l.map(x => T('edit', x, day))))[0];
  assert.equal(names(['Ep 1: Sofa Process (RnD)']), `✂️ Edit${G}Ep 1: Sofa Process (RnD)`, 'one alone keeps its name'); assert.equal(names(['Ep 1: Sofa Process (RnD)', 'Ep 2: Sofa Process (Cutting)', 'Mattress (storytelling)']), `✂️ Edit${G}Ep 1, Ep 2, Mattress`);
  const many = say(['A', 'B', 'C', 'D', 'E', 'F'].map(x => T('edit', 'Sofa ' + x, day))); assert.equal(many.title, '6 today'); assert.deepEqual(lines(many), [`✂️ Edit${G}Sofa A, Sofa B and more`]);
});
test('a line never wraps, whatever the names are', () => {
  const day = { workDate: '2026-12-23' }, long = ['A very long name for one single reel about sofas', '沙发是怎么做出来的从木架到布料完整过程', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW'], wide = s => [...s].reduce((n, c) => n + (c > '\u2E80' ? 15 : /[A-Z]/.test(c) ? 9.8 : 6), 0);
  for (const lang of ['en', 'zh']) for (const x of long) for (const l of [[T('edit', x, day)], [T('edit', x, day), T('edit', x + ' 2', day)], [T('edit', x, { workDate: '2026-12-22' })], [T('post', x, { cid: 'r', date: '2026-12-25' }), T('edit', x, { cid: 'r', date: '2026-12-25' })], [T('edit', x, { workDate: '2026-12-24', owner: 'outsource', people: [IZ] })]]) lines(say(l, '2026-12-23', { lang })).forEach(t => assert.ok(wide(t) < 330, `${t} ${wide(t)}`));
});
test('outsourced work says who does it, when there is room for both names', () => {
  const O = { workDate: '2026-12-23', owner: 'outsource', people: [IZ] }; assert.deepEqual(lines(say([T('edit', 'A', O)])), [`✂️ Edit${G}A (IZZUL ISMAIL)`]);
  assert.deepEqual(lines(say([T('edit', 'Sofa Process start to end', O)])), [`✂️ Edit${G}Sofa Process start to end`]);
});
test('shoots of one day are one thing', () => { const S = { workDate: '2026-12-23', days: 1.5 }, m = say([T('shoot', 'A', S), T('shoot', 'B', S)]); assert.equal(m.title, '1 today'); assert.deepEqual(lines(m), [`🎬 Shoot${G}A, B`]); });
test('posted within two days while an earlier stage is not finished: at risk, and before everything else', () => {
  const P = { cid: 'c1', date: '2026-12-25' }, m = say([T('edit', 'X', { workDate: '2026-12-23' }), T('post', 'A', P), T('edit', 'A', { ...P, date: P.date }), T('shoot', 'A', { ...P, shot: true })]);
  assert.equal(m.title, '1 today · 1 at risk'); assert.deepEqual(lines(m), [`⚠️ Risk${G}A · no Edit, posts Fri`, `✂️ Edit${G}X`]);
  assert.equal(say([T('post', 'A', { cid: 'c1', date: '2026-12-26' }), T('edit', 'A', { cid: 'c1', date: '2026-12-26' })]), null, 'three days is still time');
  assert.equal(say([T('post', 'A', P), T('edit', 'A', { ...P, done: true })]), null);
});
test('posted today and not finished: at risk, not counted twice', () => { const P = { cid: 'c1', date: '2026-12-23' }, m = say([T('post', 'A', P), T('edit', 'A', P)]); assert.equal(m.title, '1 at risk'); assert.deepEqual(lines(m), [`⚠️ Risk${G}A · no Edit, posts today`]); });
test('a shoot within two days while Notion still says Planning: at risk', () => {
  const s = T('shoot', 'A', { workDate: '2026-12-24' }); assert.deepEqual(lines(say([s], '2026-12-23', { status: { 'c-A': 'Planning' } })), [`⚠️ Risk${G}A · Planning, shoots Thu`]); assert.equal(say([s], '2026-12-23', { status: { 'c-A': 'Assign to Production' } }), null); assert.equal(say([s]), null, 'no page, nothing known');
});
test('a shoot today that is still in Planning is said once', () => assert.equal(say([T('shoot', 'A', { workDate: '2026-12-23' })], '2026-12-23', { status: { 'c-A': 'Planning' } }).title, '1 at risk'));
test('outsourced work for tomorrow: a word to the person who does it', () => {
  const O = { workDate: '2026-12-24', owner: 'outsource' }; assert.deepEqual(lines(say([T('edit', 'A', { ...O, people: [IZ] })])), [`📞 Chase${G}A · Edit due Thu`]); assert.deepEqual(lines(say([T('edit', 'A', { ...O, people: [IZ] })], '2026-12-23', { lang: 'zh' })), [`📞 催交${G}A · 剪辑明天交 (IZZUL ISMAIL)`]);
  assert.deepEqual(lines(say([T('edit', "2990's mattress", { ...O, people: [IZ] })], '2026-12-23', { lang: 'zh' })), [`📞 催交${G}2990's mattress · 剪辑明天交`], 'no room for the person: what it is about comes first'); assert.deepEqual(lines(say([T('edit', 'A', { ...O, people: [] })])), [`📞 Chase${G}A · Edit due Thu`]);
});
test('late is said the morning after; what is late for longer only on Monday and Thursday', () => {
  const l = [T('edit', 'A', { workDate: '2026-12-22' }), T('design', 'B', { week: 2 })], wed = say(l); assert.equal(wed.title, '1 late'); assert.deepEqual(lines(wed), [`🔴 Late${G}A · Edit`]);
  const thu = say(l, '2026-12-24'); assert.equal(thu.title, '2 late'); assert.deepEqual(lines(thu), [`🔴 Late${G}A, B`], 'the newest first'); assert.equal(say(l, '2026-12-25'), null);
});
test('Monday looks back to Friday: a week that ended is new then', () => {
  assert.equal(say([T('edit', 'A', { week: 2 })], '2026-12-21').title, '1 late'); assert.equal(say([T('edit', 'A', { week: 2 })], '2026-12-22'), null); assert.equal(say([T('post', 'A', { date: '2026-12-18' })], '2026-12-21').title, '1 late');
});
test('every kind gets a line before one kind takes them all', () => {
  const D = { workDate: '2026-12-24' }, m = say([T('pre', 'x', { week: 2 }), T('post', 'P', { date: '2026-12-24' }), T('edit', 'E', D), T('design', 'D', D), T('shoot', 'S', D), T('design', 'W')], '2026-12-24');
  assert.equal(m.title, '4 today · 1 late · 1 this week'); assert.deepEqual(lines(m), [`📤 Post${G}P`, `🎬 Shoot${G}S`, `🔴 Late${G}x · Plan`, `🗓️ Week${G}W`]);
});
test('work with only a week: on Monday, and again on Thursday when it is still open', () => {
  const l = [T('edit', 'A'), T('pre', 'B'), T('edit', 'C', { done: true }), T('edit', 'D', { week: 4 })];
  assert.equal(say(l, '2026-12-21').title, '2 this week'); assert.deepEqual(lines(say(l, '2026-12-21')), [`🗓️ Week${G}B, A`]); assert.equal(say(l, '2026-12-22'), null); assert.equal(say(l, '2026-12-24').title, '2 this week'); assert.equal(say(l, '2026-12-25'), null);
});
test('assets that are due today or late', () => {
  const l = [T('shoot', 'A', { cid: 'c1', week: 2, workDate: '2026-12-16', shot: true }), T('edit', 'A', { cid: 'c1', week: 4 })], box = SR.assetBoxes(l, { lead: 1, workDays: 5, today: '2026-12-23' })[0]; assert.equal(box.due, '2026-12-25');
  assert.deepEqual(lines(say(l, '2026-12-25')), [`📦 Assets${G}A`]); assert.equal(say(l, '2026-12-24'), null); const late = say(l, '2026-12-28'); assert.equal(late.title, '1 late · 1 this week'); assert.equal(lines(late)[0], `🔴 Late${G}A · Assets`);
});
test('on a weekend only what is really for that day, or about to go wrong', () => {
  const late = T('edit', 'A', { workDate: '2026-12-22' }); assert.equal(say([late], '2026-12-26'), null); const m = say([late, T('post', 'B', { date: '2026-12-26' })], '2026-12-26'); assert.equal(m.title, '1 today'); assert.deepEqual(lines(m), [`📤 Post${G}B`]);
});
test('four lines at most; the title still counts everything', () => {
  const D = { workDate: '2026-12-23' }, m = say([T('pre', 'x', { week: 1 }), T('post', 'P', { date: '2026-12-23' }), ...['shoot', 'edit', 'design'].map(s => T(s, s, D)), ...['1', '2', '3'].flatMap(x => [T('post', x, { cid: 'r' + x, date: '2026-12-24' }), T('edit', x, { cid: 'r' + x, date: '2026-12-24' })])]); assert.equal(m.title, '4 today · 3 at risk'); assert.equal(lines(m).length, 4);
});
test('a very long name does not make the message too big', () => assert.ok(new TextEncoder().encode(JSON.stringify(say(Array.from({ length: 5 }, (_, i) => T('shoot', '沙发'.repeat(200) + i, { workDate: '2026-12-23' }))))).length < 2500));
test('a content without a name is called what it is', () => assert.deepEqual(lines(say([T('edit', '', { title: '', workDate: '2026-12-23' })])), [`✂️ Edit${G}Reels 1`]));
test('in Chinese', () => {
  const P = { cid: 'c1', date: '2026-12-24' }, m = say([T('post', 'A', P), T('edit', 'A', P), T('design', 'B', { workDate: '2026-12-22' }), T('post', 'Z', { date: '2026-12-23' })], '2026-12-23', { lang: 'zh' });
  assert.equal(m.title, '今天 1 件 · 注意 1 件 · 迟了 1 件'); assert.deepEqual(lines(m), [`⚠️ 注意${G}A 明天发，剪辑没好`, `📤 发布${G}Z`, `🔴 迟了${G}B · 设计`]);
});
test('new feedback', () => { assert.deepEqual(feedbackNote({ kind: 'bug', message: 'The card\n\njumps back' }, 'en'), { title: 'New feedback: Bug', body: 'The card jumps back' }); assert.equal(feedbackNote({ kind: 'idea', message: 'x'.repeat(5000) }, 'en').body.length, 160); });
test('today is the day in Kuala Lumpur, wherever the server stands', () => { assert.equal(todayIn(Date.parse('2026-12-23T00:00:00Z')), '2026-12-23'); assert.equal(todayIn(Date.parse('2026-12-22T15:59:00Z')), '2026-12-22'); assert.equal(todayIn(Date.parse('2026-12-22T16:00:00Z')), '2026-12-23'); });
test('the cloud works with the same rules as the page', () => { for (const f of ['schedule-rules.js', 'calendar-rules.js']) assert.equal(readFileSync(new URL('../supabase/functions/reminders/' + f, import.meta.url), 'utf8'), readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')); });
