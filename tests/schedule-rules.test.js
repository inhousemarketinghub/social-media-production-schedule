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
