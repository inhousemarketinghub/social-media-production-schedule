/* A step that takes several days in a row: how it is stored, moved, shown, and when it is late. span: how many days after the first one, not there for a single day.
   2026-12-21 is a Monday: Dec W3 is 21 to 27 Dec, W4 is 28 Dec to 3 Jan. */
const test = require('node:test'), assert = require('node:assert/strict');
const SR = require('../js/schedule-rules.js'), CR = require('../js/calendar-rules.js'), DR = require('../js/dash-rules.js');
const T = (id, o = {}) => SR.normTask(SR.newRow('edit', { id, cid: 'c-' + id, month: '2026-12', week: 3, item: 'Reels', title: id, brand: 'dc', cycle: '2026-12', ...o }));
const row = (o = {}) => ({ id: 'a', content_id: 'c', month: '2026-12', week: 3, stage: 'edit', brand: 'dc', item: 'Reels', title: 'A', owner: 'personal', people: [], days: 1, cycle: '2026-12', work_date: '2026-12-24', ...o });

test('a range is kept as the first day and how many days follow; a single day looks as it always did', () => {
  const t = SR.rowToTask(row({ work_span: 3 })); assert.deepEqual([t.workDate, t.span, SR.endOf(t)], ['2026-12-24', 3, '2026-12-27']); assert.equal(SR.taskToRow(t).work_span, 3);
  for (const r of [row(), row({ work_span: 0 }), row({ work_span: null })]) { const one = SR.rowToTask(r); assert.ok(!('span' in one)); assert.equal(SR.endOf(one), '2026-12-24'); assert.ok(!('work_span' in SR.taskToRow(one)), 'a database without the column still takes it'); }
  assert.equal(SR.endOf(SR.rowToTask(row({ work_date: null, work_span: 3 }))), '');
});
test('nonsense is no range: below nothing, broken, without a day, or on a step that has no days', () => {
  for (const s of [-2, 'x', 1.5, 4000]) assert.ok(!('span' in SR.normTask({ ...T('a'), workDate: '2026-12-24', span: s })), String(s));
  assert.ok(!('span' in T('a', { span: 3 }))); assert.ok(!('span' in T('p', { stage: 'post', span: 3, date: '2026-12-24' }))); assert.ok(!('span' in SR.rowToTask(row({ stage: 'pre', work_span: 2 }))));
});
test('only what changed is saved: an end that is new, another one, and one that is taken away', () => {
  const one = T('a', { workDate: '2026-12-24' }), two = SR.normTask({ ...one, span: 2 }); assert.deepEqual(SR.rowPatch(one, two), { work_span: 2 }); assert.deepEqual(SR.rowPatch(two, one), { work_span: 0 }); assert.deepEqual(SR.rowPatch(one, { ...one, note: 'x' }), { note: 'x' });
  assert.deepEqual(SR.rowPatch(two, { ...two, workDate: '' }), { work_date: null, work_span: 0 });
});
test('a page that does not know the end moves the day: the length goes along', () => {
  const now = SR.rowToTask({ ...row({ work_span: 2 }), work_date: '2026-12-30', week: 4 }); assert.equal(SR.endOf(now), '2027-01-01');
});
test('dragged to another week or day it keeps its length; without a day there is no range', () => {
  const t = T('a', { workDate: '2026-12-24', span: 5 }); assert.equal(SR.endOf(SR.moveWeek(t, '2026-12', 4)), '2027-01-05'); assert.equal(SR.endOf(CR.planDay(['a'], '2026-12-22', [t]).writes[0]), '2026-12-27');
  const loose = CR.planLoose(['a'], '2026-12', 3, [t]).writes[0]; assert.deepEqual([loose.workDate, loose.span], ['', undefined]); assert.equal(SR.endOf(CR.planDay(['a'], '2026-12-22', [loose]).writes[0]), '2026-12-22', 'the old length does not come back');
});
test('late only after the last day, and due on it', () => {
  const t = T('a', { workDate: '2026-12-24', span: 3 }), on = d => CR.dueText(t, d); assert.deepEqual(['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'].map(on), ['', '', '', 'Due tomorrow', 'Due today', '1 day late']);
  assert.equal(CR.isLate(t, '2026-12-27'), false); assert.equal(CR.isLate(t, '2026-12-28'), true);
  const s = T('s', { stage: 'shoot', workDate: '2026-12-24', span: 2 }); assert.deepEqual(['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].map(d => CR.dueText(s, d)), ['', 'Tomorrow', 'Today', 'Today', 'Today', '1 day late']);
  const p = T('p', { cid: 'c-a', stage: 'post', week: 4, date: '2027-01-02' }); assert.equal(DR.attention([t, p], '2026-12-27', { lead: 1, workDays: 5 }).some(x => x.kind === 'late'), false);
});
test('the calendar shows it across its days, in each week it touches', () => {
  const t = T('a', { workDate: '2026-12-26', span: 3 }), one = T('b', { workDate: '2026-12-26' }), rows = CR.rows('2026-12', 0, '2026-12-22'), w3 = CR.place([t, one], rows.find(r => r.w === 3 && r.ym === '2026-12')), w4 = CR.place([t, one], rows.find(r => r.w === 4 && r.ym === '2026-12'));
  assert.deepEqual(w3.on['2026-12-26'].map(x => x.id), ['b']); assert.deepEqual(w3.spans.map(s => [s.t.id, s.from, s.to, s.starts, s.ends]), [['a', 5, 6, true, false]]); assert.deepEqual(w4.spans.map(s => [s.t.id, s.from, s.to, s.starts, s.ends]), [['a', 0, 1, false, true]]);
  const each = CR.place([t], rows.find(r => r.w === 3 && r.ym === '2026-12'), true); assert.deepEqual([each.on['2026-12-25'].length, each.on['2026-12-26'].length, each.on['2026-12-27'].length, each.spans.length], [0, 1, 1, 0], 'the small month has a dot on every day');
});
test('bars that touch the same day lie below one another, the others share a line', () => {
  const b = (from, to) => ({ from, to }), l = CR.lanes([b(3, 4), b(0, 2), b(2, 5), b(6, 6)]); assert.deepEqual(l.map(x => [x.from, x.to, x.lane]), [[0, 2, 0], [2, 5, 1], [3, 4, 0], [6, 6, 0]]);
});
test('on a phone a thing stands once: today while it goes on, tomorrow when it starts', () => {
  const t = T('a', { workDate: '2026-12-23', span: 3 }), n = T('n', { workDate: '2026-12-25', span: 4 }), s = CR.soon([t, n], [], '2026-12-24'), ids = x => x.tasks.map(y => y.id); assert.deepEqual([ids(s.late), ids(s.today), ids(s.tomorrow), ids(s.week)], [[], ['a'], ['n'], []]);
  assert.deepEqual(CR.soon([t], [], '2026-12-22').tomorrow.tasks.map(x => x.id), ['a']);
});
test('only shoots with the same first and last day are one shoot', () => {
  const s = (id, o) => T(id, { stage: 'shoot', workDate: '2026-12-24', ...o }), a = s('a', { span: 2, days: 3 }), b = s('b', { span: 2, days: 3 }), c = s('c', { days: 1 }); assert.deepEqual(SR.dayMates(a, [a, b, c]).map(x => x.id), ['b']); assert.equal(SR.selfDays([a, b, c]), 4);
  const boxes = SR.dayBoxes([a, b, c]); assert.deepEqual(boxes.map(x => x.t ? x.t.id : [x.date, x.end]), [['2026-12-24', '2026-12-26'], 'c']);
});
test('the footage of a shoot of several days is not due before its last day', () => {
  const s = T('s', { cid: 'c', stage: 'shoot', workDate: '2026-12-24', span: 6 }), e = T('e', { cid: 'c', month: '2027-01', week: 1 }), opt = { lead: 1, workDays: 5, today: '2026-12-22' }; assert.equal(SR.assetPlan({ ...s, span: undefined }, [e], opt).due, '2027-01-01');
  const p = SR.assetPlan({ ...s, span: 9 }, [e], opt); assert.deepEqual([p.due, p.ym, p.w], ['2027-01-02', '2026-12', 4]); assert.equal(SR.assetPlan({ ...s, assetDate: '2026-12-26' }, [e], opt).clash, 'shoot'); assert.equal(SR.assetPlan({ ...s, assetDate: '2026-12-30' }, [e], opt).clash, '');
});
test('posted before the last day of a step: said, also when only the week of the posting is known', () => {
  const e = T('e', { cid: 'c', workDate: '2026-12-24', span: 5 }), p = o => T('p', { cid: 'c', stage: 'post', ...o }); assert.equal(SR.postTooEarly([e, p({ week: 4, date: '2026-12-28' })]), 'edit'); assert.equal(SR.postTooEarly([e, p({ week: 4, date: '2026-12-29' })]), ''); assert.equal(SR.postTooEarly([e, p({ week: 3 })]), 'edit'); assert.equal(SR.postTooEarly([e, p({ week: 4 })]), '');
});
test('undo puts the day and its end back together, and not over what somebody else did since', () => {
  const was = T('a', { workDate: '2026-12-24' }), now = SR.normTask({ ...was, workDate: '2026-12-22', span: 3 }), step = { was, now }; assert.deepEqual(SR.revert(step, now), was); assert.equal(SR.revert(step, SR.normTask({ ...now, span: 5 })), undefined);
  assert.equal(SR.replay(was, now, SR.normTask({ ...was, span: 1 })), undefined);
});
test('saving the editor: an end is written alone, another shoot joins with the same days, and one that leaves has none', () => {
  const s = T('s', { cid: 'c', stage: 'shoot', workDate: '2026-12-24' }), x = T('x', { stage: 'shoot', workDate: '2026-12-22' }), info = { item: s.item, brand: 'dc', title: 's', cycle: '2026-12', date: '', lead: '' }, draft = (rows, o) => ({ cid: 'c', info, rows, picked: null, out: [], shootId: 's', base: { info, rows: [s] }, ...o }), save = (d, all) => SR.planSave(d, all, { uid: () => 'n', brands: ['dc'] }).writes;
  const w = save(draft([SR.normTask({ ...s, span: 2 })]), [s]); assert.deepEqual(w.map(t => [t.id, SR.endOf(t)]), [['s', '2026-12-26']]);
  const j = save(draft([SR.normTask({ ...s, span: 2 })], { picked: ['x'] }), [s, x]).find(t => t.id === 'x'); assert.deepEqual([j.workDate, SR.endOf(j)], ['2026-12-24', '2026-12-26']);
});

/* ---------- a task in Notion for a step ---------- */
test('why a step has no Notion task yet, in one word; nothing when it should have one', () => {
  const ME = '1a1a1a1a-0000-4000-8000-000000000001', B = '1a1a1a1a-0000-4000-8000-000000000002', e = T('e', { cid: 'c', phase: 'planned' }), p = T('p', { cid: 'c', stage: 'post', phase: 'planned' }), why = (t, l) => SR.taskWait(t, l || [t, p], ME); assert.equal(why(e), '');
  assert.equal(why({ ...e, phase: '' }, [{ ...e, phase: '' }, { ...p, phase: '' }]), 'planning'); assert.equal(why({ ...e, owner: 'outsource', people: ['other:Ali'] }), 'nobody'); assert.equal(why({ ...e, owner: 'outsource', people: ['other:Ali', B] }), ''); assert.equal(why({ ...e, owner: 'outsource', people: [] }), 'nobody');
  const d = { ...e, done: true }; assert.equal(why(d, [d, p]), 'done'); const out = { ...p, done: true }; assert.equal(why(e, [e, out]), 'done'); assert.equal(why(p), 'step'); const job = T('j', { item: 'Brochure', phase: 'planned' }); assert.equal(why(job, [job]), 'single');
  assert.deepEqual(SR.notionPeople({ ...e, people: ['other:Ali', B] }, ME), [ME, B]);
});

/* ---------- after the review ---------- */
test('new cards go in together: when one of them takes several days every line names the length, and none does when nobody does', () => {
  const one = T('a', { workDate: '2026-12-24' }), many = T('b', { workDate: '2026-12-24', span: 2 }), keys = l => new Set(l.map(r => Object.keys(r).sort().join())).size, l = SR.taskRows([one, many], 'now'); assert.equal(keys(l), 1); assert.deepEqual(l.map(r => r.work_span), [0, 2]); assert.ok(SR.taskRows([one], 'now').every(r => !('work_span' in r)), 'a database without the column still takes them');
  const fs = require('node:fs'), path = require('node:path'); for (const f of ['js/app.js', 'supabase/functions/notion-sync/run.js', 'supabase/functions/mcp/tools.js']) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), /\.map\([a-z]+ => SR\.taskToRow\(/, f);
});
test('a step nobody is on any more is not finished by the posting: it was taken off somebody, not done by them', () => { const ME = '1a1a1a1a-0000-4000-8000-000000000001', e = T('e', { cid: 'c', owner: 'outsource', people: [] }), p = T('p', { cid: 'c', stage: 'post', done: true }); assert.equal(SR.taskWait(e, [e, p], ME), 'nobody'); });
test('what goes on today and ends later is not in the way of "all done for today"', () => {
  const BR = require('../js/buddy-rules.js'), a = T('a', { workDate: '2026-12-22' }), run = T('b', { workDate: '2026-12-21', span: 4 }), done = { ...a, done: true, doneAt: 'x' }; assert.equal(BR.eventOf([a, run], [done, run], { today: '2026-12-22', cap: 5 }).e, 'all');
});
