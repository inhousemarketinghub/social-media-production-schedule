/* What the phone says in the morning. 2026-12-21 is a Monday, so 24 Dec is a Thursday and 26 Dec a Saturday. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import SR from '../js/schedule-rules.js';
import { morning, feedbackNote, todayIn } from '../supabase/functions/reminders/rules.js';

const ME = '1a1a1a1a-0000-4000-8000-000000000001', IZ = '1a1a1a1a-0000-4000-8000-000000000004', people = [{ id: ME, name: 'yiwen' }, { id: IZ, name: 'IZZUL ISMAIL' }];
let n = 0;
const T = (stage, name, o = {}) => SR.normTask({ id: 't' + ++n, cid: 'c-' + name, month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: `December - Reels - ${name}`, owner: 'personal', people: [ME], days: 1, cycle: '2026-12', date: '', workDate: '', note: '', done: false, doneAt: '', shot: false, shotAt: '', ...o });
const say = (tasks, today = '2026-12-23', o = {}) => morning({ tasks, today, people, settings: { specialistId: ME, brands: [], assetLead: 1, workDays: 5 }, lang: 'en', ...o });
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
test('a shoot today of a content that is not planned is said once', () => assert.equal(say([T('shoot', 'A', { workDate: '2026-12-23' }), T('post', 'A', { date: '2027-01-20' })]).title, '1 at risk'));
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
  assert.equal(m.title, '今天 1 件 · 注意 1 件 · 延迟 1 件'); assert.deepEqual(lines(m), [`⚠️ 注意${G}A 明天发，剪辑没好`, `📤 发布${G}Z`, `🔴 延迟${G}B · 设计`]);
});
const plan = (tasks, today, o = {}) => say(tasks, today, { settings: { specialistId: ME, brands: [{ id: 'dc', name: 'Dream Crafter' }, { id: '2990', name: "2990's" }], assetLead: 1, workDays: 5, ...o.settings }, lang: o.lang || 'en' });
test('planning: on the Monday of the second-to-last week and a week later, even when there is nothing else', () => {
  assert.deepEqual(plan([], '2026-12-21'), { title: 'Time to plan January', body: `💡 Plan${G}January content`, open: '?open=plan' }); assert.deepEqual(plan([], '2026-12-28'), plan([], '2026-12-21'));
  for (const d of ['2026-12-14', '2026-12-20', '2026-12-22', '2026-12-24', '2026-12-29', '2027-01-04']) assert.equal(plan([], d), null, d);
});
test('planning: one project left is named, and nothing is said once all are planned', () => {
  const p = l => ({ settings: { planned: { '2027-01': l } } }); assert.deepEqual(lines(plan([], '2026-12-28', p(['dc']))), [`💡 Plan${G}January, 2990's`]); assert.equal(plan([], '2026-12-28', p(['dc', '2990'])), null);
});
test('planning has its line among the four, below what is late, and does not change the title', () => {
  const D = { workDate: '2026-12-21' }, m = plan([T('pre', 'x', { week: 2 }), T('post', 'P', { date: '2026-12-21' }), T('edit', 'E', D), T('design', 'D', D), T('shoot', 'S', D), T('design', 'W')], '2026-12-21');
  assert.equal(m.title, '4 today · 1 late · 1 this week'); assert.deepEqual(lines(m), [`📝 Not planned${G}P`, `📤 Post${G}P`, `🔴 Late${G}x · Plan`, `💡 Plan${G}January content`, `🗓️ Week${G}W`]);
});
test('something about to go wrong, today, late, this week and planning on one day: planning still has its line', () => {
  const D = { workDate: '2026-12-21' }, m = plan([T('post', 'R', { cid: 'r', date: '2026-12-22' }), T('edit', 'R', { cid: 'r' }), T('edit', 'E', D), T('pre', 'x', { week: 2 }), T('design', 'W')], '2026-12-21');
  assert.equal(lines(m).length, 5, 'the four, and what a Monday starts with'); assert.ok(lines(m).some(l => l.startsWith('💡'))); assert.ok(lines(m)[1].startsWith('⚠️'));
});
test('planning in Chinese', () => {
  assert.deepEqual(plan([], '2026-12-21', { lang: 'zh' }), { title: '该计划 1 月了', body: `💡 计划${G}1 月的内容`, open: '?open=plan' }); assert.deepEqual(lines(plan([], '2026-12-21', { lang: 'zh', settings: { planned: { '2027-01': ['dc'] } } })), [`💡 计划${G}1 月，2990's`]);
});
test('new feedback', () => { assert.deepEqual(feedbackNote({ kind: 'bug', message: 'The card\n\njumps back' }, 'en'), { title: 'New feedback: Bug', body: 'The card jumps back' }); assert.equal(feedbackNote({ kind: 'idea', message: 'x'.repeat(5000) }, 'en').body.length, 160); });
test('today is the day in Kuala Lumpur, wherever the server stands', () => { assert.equal(todayIn(Date.parse('2026-12-23T00:00:00Z')), '2026-12-23'); assert.equal(todayIn(Date.parse('2026-12-22T15:59:00Z')), '2026-12-22'); assert.equal(todayIn(Date.parse('2026-12-22T16:00:00Z')), '2026-12-23'); });
test('the cloud works with the same rules as the page', () => { for (const f of ['schedule-rules.js', 'calendar-rules.js', 'dash-rules.js']) assert.equal(readFileSync(new URL('../supabase/functions/reminders/' + f, import.meta.url), 'utf8'), readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')); });
test('planning is said once: not again as work of this week, nor as late a week after', () => {
  const card = w => T('pre', '', { item: 'Content Planning', brand: 'dc', month: '2026-12', week: w }); assert.deepEqual(plan([card(3)], '2026-12-21'), plan([], '2026-12-21')); assert.deepEqual(plan([card(3)], '2026-12-28'), plan([], '2026-12-28'));
  const one = plan([card(3)], '2026-12-28', { settings: { planned: { '2027-01': ['dc'] } } }); assert.match(one.body, /🔴/, 'planned, but its own card is still open: that is late work');
});
test('only a message about nothing but planning leads to the ticks', () => { assert.equal(plan([T('design', 'D', { workDate: '2026-12-21' })], '2026-12-21').open, undefined); });
test('what is posted is not late, not for today and not for this week any more', () => {
  const l = [T('edit', 'A', { cid: 'a', workDate: '2026-12-18' }), T('design', 'A', { cid: 'a', workDate: '2026-12-21' }), T('pre', 'A', { cid: 'a' }), T('post', 'A', { cid: 'a', done: true })]; assert.equal(say(l, '2026-12-21'), null); assert.ok(say(l.slice(0, 3), '2026-12-21'));
});

test('a shoot day that is shared: everybody who films is named, each once', () => {
  const S = { workDate: '2026-12-24', owner: 'outsource' }, m = say([T('shoot', 'A', { ...S, people: ['other:Al'] }), T('shoot', 'B', { ...S, people: ['other:Bo', 'other:Al'] })]); assert.deepEqual(lines(m), [`📞 Chase${G}A, B · Shoot due Thu (Al, Bo)`]);
  assert.deepEqual(lines(say([T('shoot', 'A', { ...S, workDate: '2026-12-23', people: ['other:Al'] }), T('shoot', 'B', { ...S, workDate: '2026-12-23', people: ['other:Bo'] })])), [`🎬 Shoot${G}A, B (Al, Bo)`]);
});
/* A content as it is on the schedule: work and a posting. at: how far it is. */
const C = (name, at = 'none', o = {}) => { const x = { cid: 'k-' + name, month: '2027-01', week: 2, ...o }; return [T('shoot', name, { ...x, shot: at === 'going' || at === 'ready' || at === 'posted' }), T('edit', name, { ...x, done: at === 'ready' || at === 'posted' }), T('post', name, { ...x, done: at === 'posted', phase: at === 'planned' ? 'planned' : '', date: o.date || '' })]; };
test('Monday starts with the contents that are not planned yet, by name, and how many of the others there are', () => {
  const l = [...C('B', 'none', { date: '2027-01-20' }), ...C('A', 'none', { date: '2027-01-12' }), ...C('P1', 'planned'), ...C('P2', 'planned'), ...C('G', 'going'), ...C('R', 'ready'), ...C('X', 'posted')], m = say(l, '2026-12-21');
  assert.deepEqual(m, { title: '2 not planned yet', body: `📝 Not planned${G}A, B\n📊 2 planned · 1 producing · 1 ready to post`, open: '?open=status' }); assert.equal(say(l, '2026-12-22'), null, 'on a Monday only'); assert.equal(say(l, '2026-12-24'), null);
  assert.deepEqual(say(l, '2026-12-21', { lang: 'zh' }), { title: '还有 2 条没计划', body: `📝 没计划${G}A、B\n📊 已计划 2 · 制作中 1 · 制作完成 1`, open: '?open=status' });
});
test('Monday: what there is none of is left out', () => {
  assert.equal(say(C('Greeting', 'none', { item: 'Festive' }), '2026-12-21').title, '1 not planned yet', 'neither Reels nor Post, but it goes out');
  assert.equal(say(C('A'), '2026-12-21').body, `📝 Not planned${G}A`); assert.deepEqual(say(C('G', 'going'), '2026-12-21'), { title: '1 in the works', body: '📊 1 producing' }); assert.equal(say(C('X', 'posted'), '2026-12-21'), null); assert.equal(say([T('pre', '', { item: 'Content Drafting', month: '2027-01' })], '2026-12-21'), null, 'no content');
});
test('Monday: many names take three lines at most, none of them wraps, and two contents of one name count as two', () => {
  const m = say(Array.from({ length: 20 }, (_, i) => C(`Sofa care number ${i + 1}`)).flat(), '2026-12-21'), l = lines(m); assert.equal(m.title, '20 not planned yet'); assert.equal(l.length, 3); assert.match(l[0], /^📝 Not planned\u2002Sofa care number 1,$/); assert.match(l[2], / and more$/); l.forEach(x => assert.ok(x.length < 44, x));
  assert.equal(say([...C('Same'), ...C('Same', 'none', { cid: 'other' })], '2026-12-21').title, '2 not planned yet');
  const long = lines(say(C('A very long name for one single reel about sofas and the people who make them'), '2026-12-21')); assert.equal(long.length, 1); assert.match(long[0], /…$/);
});
test('Monday: the work of the day still has its four lines and the title, below', () => {
  const D = { workDate: '2026-12-21' }, m = plan([...C('A'), T('edit', 'E', D), T('design', 'D', D), T('shoot', 'S', D), T('pre', 'x', { week: 2 }), T('design', 'W')], '2026-12-21');
  assert.equal(m.title, '3 today · 1 late · 1 this week'); assert.equal(m.open, undefined); assert.equal(lines(m)[0], `📝 Not planned${G}A`); assert.equal(lines(m).length, 5); assert.ok(lines(m).some(l => l.startsWith('💡')));
  assert.deepEqual(plan(C('A'), '2026-12-21'), { title: 'Time to plan January', body: `📝 Not planned${G}A\n💡 Plan${G}January content`, open: '?open=plan' });
});
test('a shoot within two days of a content that is not planned is at risk, whoever said it is planned', () => {
  const D = { date: '2027-01-20' }, soon = at => C('A', at, D).map(t => t.stage === 'shoot' ? { ...t, workDate: '2026-12-24' } : t); assert.deepEqual(lines(say(soon('none'))), [`⚠️ Risk${G}A · Planning, shoots Thu`]); assert.equal(say(soon('planned')), null);
});

/* ---------- what each person wants to hear about ---------- */
test('a kind that is switched off is left out, and the others are said as before', () => {
  const l = [T('edit', 'Now', { workDate: '2026-12-24' }), T('edit', 'Old', { workDate: '2026-12-23' }), T('design', 'Some day', { week: 3 })], on = kinds => say(l, '2026-12-24', { kinds }), all = on(undefined);
  assert.deepEqual(on({}), all); assert.deepEqual(on({ today: true, late: true }), all); assert.equal(all.title, '1 today · 1 late · 1 this week');
  assert.equal(on({ today: false }).title, '1 late · 1 this week'); assert.equal(on({ late: false }).title, '1 today · 1 this week'); assert.equal(on({ week: false }).title, '1 today · 1 late'); assert.equal(on({ today: false, late: false, week: false }), null);
});
test('at risk switched off: what is due today is still said, as the work of today', () => {
  const l = [T('post', 'A', { date: '2026-12-23' }), T('edit', 'A', { workDate: '2026-12-23' })]; assert.equal(say(l).title, '1 today · 1 at risk'); const m = say(l, '2026-12-23', { kinds: { risk: false } }); assert.equal(m.title, '2 today'); assert.ok(!m.body.includes('Risk'));
});
test('assets go with today and with late', () => {
  const l = [T('shoot', 'A', { cid: 'c1', week: 2, workDate: '2026-12-16', shot: true }), T('edit', 'A', { cid: 'c1', week: 4 })], on = (d, kinds) => (say(l, d, { kinds }) || { body: '' }).body.includes('Assets');
  assert.deepEqual([on('2026-12-25'), on('2026-12-25', { late: false }), on('2026-12-25', { today: false })], [true, true, false]); assert.deepEqual([on('2026-12-28'), on('2026-12-28', { today: false }), on('2026-12-28', { late: false })], [true, true, false]);
});
test('the Monday overview switched off: a Monday is like any other day', () => {
  const l = [T('pre', 'A', { week: 4 }), T('post', 'A', { date: '2026-12-30' }), T('edit', 'B', { workDate: '2026-12-21' })], m = say(l, '2026-12-21', { kinds: { plan: false } }); assert.ok(say(l, '2026-12-21').body.includes('Not planned')); assert.ok(!/Not planned|planned|📊|💡/.test(m.body)); assert.equal(m.title, '1 today');
});

/* ---------- a step of several days ---------- */
test('an edit of several days is said on its first day, with until when, and on its last; not in between', () => {
  const e = T('edit', 'A', { workDate: '2026-12-22', span: 2 }), on = (d, o) => lines(say([e], d, o)); assert.deepEqual(on('2026-12-22'), [`✂️ Edit${G}A (until Thu)`]); assert.equal(on('2026-12-23'), null); assert.deepEqual(on('2026-12-24'), [`✂️ Edit${G}A · last day`]);
  assert.deepEqual(on('2026-12-22', { lang: 'zh' }), [`✂️ 剪辑${G}A (到周四)`]); assert.deepEqual(on('2026-12-24', { lang: 'zh' }), [`✂️ 剪辑${G}A · 最后一天`]); assert.deepEqual(lines(say([T('edit', 'A', { workDate: '2026-12-22', span: 20 })], '2026-12-22')), [`✂️ Edit${G}A (until 11 Jan)`]); assert.deepEqual(lines(say([T('edit', 'A', { workDate: '2026-12-22', span: 20 })], '2026-12-22', { lang: 'zh' })), [`✂️ 剪辑${G}A (到1月11日)`]);
  assert.deepEqual(on('2026-12-25'), [`🔴 Late${G}A · Edit`], 'late only after the last day');
});
test('a shoot of several days is said every day, with which one it is', () => { const s = T('shoot', 'A', { workDate: '2026-12-22', span: 2 }); assert.deepEqual(['2026-12-22', '2026-12-23', '2026-12-24'].map(d => lines(say([s], d))[0]), [1, 2, 3].map(n => `🎬 Shoot${G}A (day ${n} of 3)`)); assert.deepEqual(lines(say([s], '2026-12-23', { lang: 'zh' })), [`🎬 拍摄${G}A (第 2 天，共 3 天)`]); });
test('what ends today stands on a line of its own beside what begins', () => { const m = say([T('edit', 'A', { workDate: '2026-12-22', span: 1 }), T('edit', 'B', { workDate: '2026-12-23', span: 1 }), T('edit', 'C', { workDate: '2026-12-23' })]); assert.equal(m.title, '3 today'); assert.deepEqual(lines(m), [`✂️ Edit${G}C, B`, `✂️ Edit${G}A · last day`]); });
test('outsourced work of several days is chased the day before it ends, a shoot the day before it begins', () => {
  const O = { owner: 'outsource', people: [IZ], workDate: '2026-12-22', span: 2 }; assert.deepEqual(lines(say([T('edit', 'A', O)])), [`📞 Chase${G}A · Edit due Thu`]); assert.equal(say([T('edit', 'A', O)], '2026-12-21'), null); assert.deepEqual(lines(say([T('shoot', 'A', O)], '2026-12-21')), [`📞 Chase${G}A · Shoot due Tue`]);
});

test('planning the next month: an inactive project is not asked for', () => {
  const s = brands => ({ specialistId: ME, brands, assetLead: 1, workDays: 5 }), dc = { id: 'dc', name: 'DC' }, xx = { id: 'xx', name: 'Resting', off: '2026-12-01' };
  assert.match(lines(say([], '2026-12-21', { settings: s([dc, xx]) }))[0], /January content$/, 'all that are worked on'); assert.equal(say([], '2026-12-21', { settings: s([xx]) }), null);
});
