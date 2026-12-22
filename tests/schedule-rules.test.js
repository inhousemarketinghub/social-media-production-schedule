const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/schedule-rules.js');

const row = { id: 't1', content_id: 'c1', month: '2026-12', week: 3, stage: 'shoot', brand: 'dc', item: 'Reels 1', title: 'Ep 1',
  owner: 'outsource', days: 0, cycle: '2026-12', post_date: '2027-01-05', note: '', done: false, shot: true,
  shot_at: '2026-12-22T01:00:00Z', done_at: null, work_date: '2026-12-23', assignee: 'Ali', shoot_group: 'g1' };
const task = o => ({ ...R.rowToTask(row), ...o });

test('a row becomes a task with its day, name and shoot group', () => {
  const t = R.rowToTask(row);
  assert.equal(t.workDate, '2026-12-23'); assert.equal(t.assignee, 'Ali'); assert.equal(t.shootGroup, 'g1');
  assert.equal(t.cid, 'c1'); assert.equal(t.date, '2027-01-05'); assert.equal(t.shot, true); assert.equal(t.shotAt, '2026-12-22T01:00:00Z');
});
test('a row from before the new columns reads them as empty', () => {
  const t = R.rowToTask({ ...row, work_date: null, assignee: undefined, shoot_group: null });
  assert.equal(t.workDate, ''); assert.equal(t.assignee, ''); assert.equal(t.shootGroup, '');
});
test('a task becomes a row with the new columns; empty ones are null', () => {
  const r = R.taskToRow(R.rowToTask(row), { shotCols: true, now: 'N' });
  assert.equal(r.work_date, '2026-12-23'); assert.equal(r.assignee, 'Ali'); assert.equal(r.shoot_group, 'g1');
  assert.equal(r.updated_at, 'N'); assert.equal(r.shot_at, '2026-12-22T01:00:00Z'); assert.equal(r.post_date, '2027-01-05');
  const e = R.taskToRow(task({ workDate: '', assignee: '', shootGroup: '' }), { shotCols: false, now: 'N' });
  assert.equal(e.work_date, null); assert.equal(e.assignee, ''); assert.equal(e.shoot_group, null); assert.equal('shot' in e, false);
});
test('Posting is always Self, with no day and no name', () => {
  const t = R.normTask(task({ stage: 'post', owner: 'outsource', assignee: 'Ali', workDate: '2026-12-23', shootGroup: 'g1' }));
  assert.deepEqual([t.owner, t.assignee, t.workDate, t.shootGroup], ['personal', '', '', '']);
});
test('only Design, Shoot and Edit keep a day', () => {
  for (const s of ['design', 'shoot', 'edit']) assert.equal(R.normTask(task({ stage: s })).workDate, '2026-12-23');
  assert.equal(R.normTask(task({ stage: 'pre' })).workDate, '');
});
test('a name is kept only when outsourced, trimmed and cut to 100 characters', () => {
  assert.equal(R.normTask(task({ assignee: '  Ali  ' })).assignee, 'Ali');
  assert.equal(R.normTask(task({ owner: 'personal' })).assignee, '');
  assert.equal(R.normTask(task({ assignee: 'x'.repeat(130) })).assignee.length, 100);
});
test('only Shooting keeps a shoot group', () => {
  assert.equal(R.normTask(task({})).shootGroup, 'g1');
  assert.equal(R.normTask(task({ stage: 'edit' })).shootGroup, '');
});
test('normTask does not change the task it is given', () => {
  const t = task({ stage: 'post' }); R.normTask(t); assert.equal(t.owner, 'outsource');
});
test('who does it: the Specialist, the outsourced name, or Outsource; Posting shows nothing', () => {
  assert.equal(R.whoLabel(task({ owner: 'personal' }), 'Mei'), 'Mei');
  assert.equal(R.whoLabel(task({ owner: 'personal' }), ''), 'Yiwen');
  assert.equal(R.whoLabel(task({}), 'Mei'), 'Ali');
  assert.equal(R.whoLabel(task({ assignee: '' }), 'Mei'), 'Outsource');
  assert.equal(R.whoLabel(task({ stage: 'post' }), 'Mei'), '');
});
test('known names are the outsourced names already used, once each, A to Z', () => {
  const ts = [task({ assignee: 'ben' }), task({ assignee: 'Ali' }), task({ assignee: ' Ali ' }), task({ assignee: '' })];
  assert.deepEqual(R.knownNames(ts), ['Ali', 'ben']);
});
test('a work day reads as weekday, day and month', () => {
  assert.equal(R.workDayLabel('2026-12-16'), 'Wed 16 Dec');
  assert.equal(R.workDayLabel('2027-01-01'), 'Fri 1 Jan');
  assert.equal(R.workDayLabel(''), '');
});
test('the Notion page id comes out of links and ids, never the view id', () => {
  const id = '29c7ce8e74e1807198d0fb297f821fcd';
  assert.equal(R.notionId('https://www.notion.so/ws/2990-s-29c7ce8e74e1807198d0fb297f821fcd?pvs=4'), id);
  assert.equal(R.notionId('29c7ce8e-74e1-8071-98d0-fb297f821fcd'), id);
  assert.equal(R.notionId('29C7CE8E74E1807198D0FB297F821FCD'), id);
  assert.equal(R.notionId('https://app.notion.com/p/2737ce8e74e1808d975ae0f002a8adf5?v=3f47ce8e74e1803886a5000c3369eca2'), '2737ce8e74e1808d975ae0f002a8adf5');
  assert.equal(R.notionId('https://www.notion.so/ws/Cafe-29c7ce8e74e1807198d0fb297f821fcd'), id);
  assert.equal(R.notionId('hello'), ''); assert.equal(R.notionId(''), '');
});
test('settings get the Specialist and the two known Notion projects, once', () => {
  const s = R.withDefaults({ brands: [{ id: 'dc' }, { id: '2990', notion: '' }, { id: 'b1' }], workDays: 5 });
  assert.equal(s.specialist, 'Yiwen'); assert.equal(s.workDays, 5);
  assert.equal(s.brands[0].notion, '16a7ce8e74e18000b10ecfddbe7e1655');
  assert.equal(s.brands[1].notion, '');
  assert.equal('notion' in s.brands[2], false);
  assert.equal(R.withDefaults({ brands: [], specialist: '  Mei ' }).specialist, 'Mei');
});

const sh = (id, o) => ({ id, cid: 'c' + id, stage: 'shoot', brand: 'dc', item: 'Reels 1', title: id, month: '2026-12', week: 3,
  owner: 'personal', assignee: '', workDate: '', days: 0.5, date: '', note: '', done: false, shot: false, doneAt: '', shotAt: '', shootGroup: '', ...o });
const ids = l => l.map(x => x.id).sort();

test('spread copies week, day and Done by to the other members only', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1', days: 1, note: 'n' }), C = sh('C');
  const out = R.spread({ ...A, week: 4, workDate: '2026-12-29', owner: 'outsource', assignee: 'Ali' }, [A, B, C]);
  assert.deepEqual(ids(out), ['B']);
  assert.deepEqual([out[0].week, out[0].workDate, out[0].owner, out[0].assignee, out[0].days, out[0].note], [4, '2026-12-29', 'outsource', 'Ali', 1, 'n']);
});
test('shot spreads with the same time; asset passed does not', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' });
  const [b] = R.spread({ ...A, shot: true, shotAt: 'T1' }, [A, B]);
  assert.deepEqual([b.shot, b.shotAt, b.done], [true, 'T1', false]);
  const A2 = sh('A', { shootGroup: 'g1', shot: true, shotAt: 'T1' }), B2 = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1' });
  assert.deepEqual(R.spread({ ...A2, done: true, doneAt: 'T2' }, [A2, B2]), []);
});
test('back to to-shoot takes the whole group back, asset passed included', () => {
  const A = sh('A', { shootGroup: 'g1', shot: true }), B = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1', done: true, doneAt: 'T2' });
  const [b] = R.spread({ ...A, shot: false, shotAt: '' }, [A, B]);
  assert.deepEqual([b.done, b.shot, b.doneAt, b.shotAt], [false, false, '', '']);
});
test('a task with no group spreads nothing', () => {
  assert.deepEqual(R.spread(sh('A', { week: 4 }), [sh('A'), sh('B')]), []);
});
test('ticking two contents makes a new group that takes this shoot\'s week, day and Done by', () => {
  const S = sh('S', { owner: 'outsource', assignee: 'Ali', workDate: '2026-12-23' }), B = sh('B', { week: 2 }), C = sh('C', { week: 2 });
  const r = R.applyShotWith(S, ['B', 'C'], [S, B, C], 'gN');
  assert.equal(r.self.shootGroup, 'gN'); assert.deepEqual(ids(r.writes), ['B', 'C']);
  r.writes.forEach(w => assert.deepEqual([w.shootGroup, w.week, w.workDate, w.owner, w.assignee], ['gN', 3, '2026-12-23', 'outsource', 'Ali']));
});
test('unticking everyone splits the whole group', () => {
  const S = sh('S', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1' });
  const r = R.applyShotWith(S, [], [S, B, C], 'gN');
  assert.equal(r.self.shootGroup, ''); assert.deepEqual(ids(r.writes), ['B', 'C']); r.writes.forEach(w => assert.equal(w.shootGroup, ''));
});
test('unticking one keeps the others together', () => {
  const S = sh('S', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1' });
  const r = R.applyShotWith(S, ['B'], [S, B, C], 'gN');
  assert.equal(r.self.shootGroup, 'g1'); assert.deepEqual(ids(r.writes), ['C']); assert.equal(r.writes[0].shootGroup, '');
});
test('a content taken from another group leaves it, and a group left with one ends', () => {
  const S = sh('S'), D = sh('D', { shootGroup: 'g2' }), E = sh('E', { shootGroup: 'g2' });
  const r = R.applyShotWith(S, ['D'], [S, D, E], 'gN');
  const byId = Object.fromEntries(r.writes.map(w => [w.id, w]));
  assert.equal(byId.D.shootGroup, 'gN'); assert.equal(byId.E.shootGroup, '');
});
test('joining a shoot that is already shot makes the newcomer shot too', () => {
  const S = sh('S', { shootGroup: 'g1', shot: true, shotAt: 'T1' }), B = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1' }), C = sh('C');
  const r = R.applyShotWith(S, ['B', 'C'], [S, B, C], 'gN');
  assert.deepEqual(ids(r.writes), ['C']); assert.deepEqual([r.writes[0].shot, r.writes[0].shotAt], [true, 'T1']);
});
test('deleting one of two ends the group; one of three keeps it', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1' });
  assert.deepEqual(R.leaveOnDelete(['A'], [A, B, C]), []);
  const out = R.leaveOnDelete(['A', 'C'], [A, B, C]);
  assert.deepEqual(ids(out), ['B']); assert.equal(out[0].shootGroup, '');
  assert.deepEqual(R.leaveOnDelete(['A', 'B', 'C'], [A, B, C]), []);
});
test('the lead is the earliest posting date, undated last, then name, then id', () => {
  assert.equal(R.groupLead([sh('B', { date: '2027-01-19' }), sh('A', { date: '2027-01-05' })]).id, 'A');
  assert.equal(R.groupLead([sh('A'), sh('B', { date: '2027-01-19' })]).id, 'B');
  assert.equal(R.groupLead([sh('Z', { title: 'b' }), sh('Y', { title: 'a' })]).id, 'Y');
});
test('unshot members in one cell become one card, at the first one\'s place', () => {
  const B = sh('B', { shootGroup: 'g1', date: '2027-01-19' }), X = sh('X'), A = sh('A', { shootGroup: 'g1', date: '2027-01-05' });
  const out = R.collapse([B, X, A]);
  assert.equal(out.length, 2); assert.equal(out[0].t.id, 'A'); assert.deepEqual(out[0].members.map(m => m.id), ['A', 'B']);
  assert.equal(out[1].t.id, 'X'); assert.equal(out[1].members, null);
});
test('shot members, and a lone member, are drawn one by one', () => {
  const A = sh('A', { shootGroup: 'g1', shot: true }), B = sh('B', { shootGroup: 'g1', shot: true });
  assert.deepEqual(R.collapse([A, B]).map(e => e.members), [null, null]);
  assert.deepEqual(R.collapse([sh('A', { shootGroup: 'g1' })]).map(e => e.members), [null]);
});
test('a group whose states disagree still shows every card', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' }), C = sh('C', { shootGroup: 'g1', shot: true });
  const out = R.collapse([A, B, C]);
  assert.equal(out.length, 2); assert.deepEqual(out[0].members.map(m => m.id), ['A', 'B']); assert.equal(out[1].t.id, 'C');
});
test('Shot with lists unshot shoots of other contents, same brand first, then by posting date', () => {
  const S = sh('S', { shootGroup: 'g1' }), own = sh('O', { cid: 'cS' });
  const m = sh('M', { shootGroup: 'g1', shot: true }), late = sh('L', { date: '2027-01-26' }), early = sh('E', { date: '2027-01-05' });
  const other = sh('P', { brand: '2990', date: '2027-01-01' }), shot = sh('D', { shot: true }), edit = sh('T', { stage: 'edit' });
  const out = R.candidates(S, [S, own, m, late, early, other, shot, edit], 'dc');
  assert.deepEqual(out.map(c => c.id), ['E', 'L', 'M', 'P']);
  assert.deepEqual(out.map(c => c.checked), [false, false, true, false]);
  assert.equal(out[0].name, 'E'); assert.equal(out[0].date, '2027-01-05');
});
test('after the shoot, a member\'s tick only switches asset passed', () => {
  const A = sh('A', { shootGroup: 'g1', shot: true }), B = sh('B', { shootGroup: 'g1', shot: true });
  assert.equal(R.groupTick(A, [A, B]), 1);
  assert.equal(R.groupTick({ ...A, done: true }, [A, B]), 's');
  assert.equal(R.groupTick(sh('A', { shootGroup: 'g1' }), [A, B]), null);
  assert.equal(R.groupTick(sh('A', { shot: true }), [A, B]), null);
  assert.equal(R.groupTick(A, [A]), null);
});

test('an unrelated change does not touch another member\'s shot or asset passed', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1', done: true, doneAt: 'T2' });
  const out = R.spread({ ...A, week: 4 }, [A, B], A);
  assert.equal(out.length, 1);
  assert.deepEqual([out[0].week, out[0].done, out[0].shot, out[0].shotAt, out[0].doneAt], [4, true, true, 'T1', 'T2']);
  const A2 = sh('A', { shootGroup: 'g1', shot: true, shotAt: 'T1' }), C = sh('C', { shootGroup: 'g1' });
  assert.deepEqual(R.spread({ ...A2, note: 'x' }, [A2, C], A2), []);
});
test('a change of shot state still spreads when the previous version is given', () => {
  const A = sh('A', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1' });
  const [b] = R.spread({ ...A, shot: true, shotAt: 'T1' }, [A, B], A);
  assert.deepEqual([b.shot, b.shotAt], [true, 'T1']);
});
test('saving with the same ticks leaves a member\'s asset passed alone; only newcomers take the shot state', () => {
  const S = sh('S', { shootGroup: 'g1' }), B = sh('B', { shootGroup: 'g1', shot: true, shotAt: 'T1', done: true, doneAt: 'T2' });
  assert.deepEqual(R.applyShotWith(S, ['B'], [S, B], 'gN').writes, []);
});
test('a link to a page opened as a side peek gives the page, not the database', () => {
  assert.equal(R.notionId('https://www.notion.so/ws/2737ce8e74e1808d975ae0f002a8adf5?v=3f47ce8e74e1803886a5000c3369eca2&p=29c7ce8e74e1807198d0fb297f821fcd&pm=s'), '29c7ce8e74e1807198d0fb297f821fcd');
});
test('a link with a missing character is not a Notion link', () => {
  assert.equal(R.notionId('https://www.notion.so/ws/Cafe-29c7ce8e74e1807198d0fb297f821fc'), '');
});
test('a filtered card still counts the whole group in its cell, days included', () => {
  const A = sh('A', { shootGroup: 'g1', date: '2027-01-05' }), B = sh('B', { shootGroup: 'g1', date: '2027-01-12', days: 1 });
  const P = sh('P', { shootGroup: 'g1', brand: '2990' }), far = sh('F', { shootGroup: 'g1', week: 4 }), done = sh('D', { shootGroup: 'g1', shot: true });
  const all = [A, B, P, far, done];
  const out = R.collapse([A, B], all);
  assert.equal(out.length, 1); assert.equal(out[0].t.id, 'A');
  assert.deepEqual(out[0].members.map(m => m.id), ['A', 'B']); assert.deepEqual(out[0].all.map(m => m.id).sort(), ['A', 'B', 'P']);
  const lone = R.collapse([P], all);
  assert.equal(lone.length, 1); assert.equal(lone[0].t.id, 'P');
  assert.deepEqual(lone[0].members.map(m => m.id), ['P']); assert.equal(lone[0].all.length, 3);
});
