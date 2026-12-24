/* Opening the editor from a day of the calendar, run with stand-ins for the page: what the new card starts with. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/editor.js'), 'utf8');

function page(tasks = []) {
  let n = 0; const node = { addEventListener() {}, querySelector: () => ({ scrollTop: 0 }), querySelectorAll: () => [] }, list = tasks.map(t => SR.normTask(SR.newRow(t.stage, { cid: 'c' + t.id, brand: 'dc', item: 'Reels', title: t.id, cycle: '2026-12', ...t })));
  const ctx = { SR, $: () => node, clone: v => JSON.parse(JSON.stringify(v)), uid: () => 'new' + ++n, cidOf: () => 'cid' + ++n, stageIdx: s => ['pre', 'shoot', 'edit', 'design', 'post'].indexOf(s), itemType: i => /^reel/i.test(i) ? 'reels' : /^post/i.test(i) ? 'post' : 'general', addMonths: m => m, toast() {}, ask: async () => null, openOv() {}, closeOv() {}, closeMenu() {}, matchMedia: () => ({ matches: false }),
    GENERAL: { id: '' }, NOW: { ym: '2026-12', w: 3 }, canWrite: true, ui: { brand: 'all', owner: 'all', type: 'all', months: [], month: '2026-12' }, state: { tasks: Object.fromEntries(list.map(t => [t.id, t])), settings: { brands: [{ id: 'dc' }] }, template: { tasks: [] }, people: [] }, allTasks: () => list, siblings: t => list.filter(x => x.cid === t.cid && x.id !== t.id), specialist: () => 'me', document: { querySelectorAll: () => [] }, setTimeout };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(code, ctx); vm.runInContext('drawEditor = () => {}', ctx);
  const get = js => JSON.parse(JSON.stringify(vm.runInContext(js, ctx) ?? null)); return { ctx, fresh: () => ctx.openTask(null), rows: () => get('ed.rows.map(r => [r.stage, r.month, r.week])'), open: preset => ctx.openTask(null, { preset }), edit: id => ctx.openTask(id), type: v => ctx.setType(v), row: () => get('curRow()'), dirty: () => get('isDirty()'), clear: () => get("setDay(curRow(), '')"), run: get };
}
const FRI = '2026-12-25', on = (id, o) => ({ id, stage: 'shoot', month: '2026-12', week: 3, workDate: FRI, days: 1.5, ...o });

test('a shoot added on a day that has one already: how long the day takes together is asked again', () => {
  const p = page([on('a')]); p.open({ day: FRI }); assert.deepEqual([p.row().stage, p.row().workDate, p.row().days], ['shoot', FRI, 0]); assert.equal(p.dirty(), false, 'nothing was typed yet, so closing asks nothing');
});
test('the first shoot of a day starts with the usual days, and so does one beside a shoot of others', () => { const p = page([on('a', { workDate: '2026-12-24' })]); p.open({ day: FRI }); assert.equal(p.row().days, SR.DEFAULT_DAYS.shoot); });
test('opening a shoot that is there already keeps its days', () => { const p = page([on('a'), on('b')]); p.edit('a'); assert.equal(p.row().days, 1.5); assert.equal(p.dirty(), false); });
test('the day stays when the type is changed, also over a type that has no day', () => {
  const p = page(); p.open({ day: FRI }); p.type('post'); assert.deepEqual([p.row().stage, p.row().workDate], ['design', FRI]); p.type('plan'); assert.deepEqual([p.row().stage, p.row().workDate, p.row().week], ['pre', '', 3]); p.type('reels'); assert.deepEqual([p.row().stage, p.row().workDate], ['shoot', FRI]);
});
test('a day that was taken out does not come back with another type', () => { const p = page(); p.open({ day: FRI }); p.clear(); p.type('post'); assert.equal(p.row().workDate, ''); });
test('changing to a shoot on a day that has one asks for the days too', () => { const p = page([on('a')]); p.open({ day: FRI, type: 'post' }); assert.equal(p.row().stage, 'design'); p.type('reels'); assert.deepEqual([p.row().stage, p.row().workDate, p.row().days], ['shoot', FRI, 0]); });

test('a shoot that was filmed and moves to another day: the days of the old day do not come along, those of a day that is there already count', () => {
  const shot = { shot: true, shotAt: '2026-12-25T08:00:00Z', days: 2 }, move = (p, d) => p.run(`setDay(curRow(), '${d}')`), p = page([on('a', shot), on('b', shot)]); p.edit('a'); move(p, '2026-12-24'); assert.equal(p.row().days, 0, 'asked again, or the 2 days would count twice'); move(p, FRI); assert.equal(p.row().days, 2);
  const q = page([on('a', { ...shot, days: 1, workDate: '2026-12-24' }), on('b', shot)]); q.edit('a'); move(q, FRI); assert.equal(q.row().days, 2); const r = page([on('a', shot)]); r.edit('a'); move(r, '2026-12-24'); assert.equal(r.row().days, 2, 'alone before and after: it keeps its own');
});

/* ---------- a whole new content ---------- */
const FLOW3 = [['shoot', '2026-12', 3], ['edit', '2026-12', 4], ['post', '2027-01', 1]];
test('Add task makes the whole content: every stage of its type, a week apart; the plus of a week or a day still makes one', () => {
  const p = page(); p.fresh(); assert.deepEqual(p.rows(), FLOW3); assert.equal(p.dirty(), false); p.type('post'); assert.deepEqual(p.rows().map(r => r[0]), ['design', 'post']); p.type('plan'); assert.deepEqual(p.rows(), [['pre', '2026-12', 3]]); p.type('reels'); assert.deepEqual(p.rows(), FLOW3);
  p.open({ week: 4, month: '2026-12' }); assert.deepEqual(p.rows(), [['shoot', '2026-12', 4]]); p.open({ stage: 'edit', week: 4, month: '2026-12' }); assert.deepEqual(p.rows(), [['edit', '2026-12', 4]]);
});
test('one stage instead of the whole content, and back', () => { const p = page(); p.fresh(); p.run('setFlow(false)'); assert.deepEqual(p.rows(), [FLOW3[0]]); p.run('setFlow(true)'); assert.deepEqual(p.rows(), FLOW3); });
test('the first stage moves: the ones after it follow, except where somebody chose the week', () => {
  const p = page(); p.fresh(); p.run("setWeek(ed.rows[0], '2026-12', 4), follow(ed.rows[0])"); assert.deepEqual(p.rows(), [['shoot', '2026-12', 4], ['edit', '2027-01', 1], ['post', '2027-01', 2]]);
  p.run("setWeek(ed.rows[1], '2027-01', 3), follow(ed.rows[1])"); p.run("setWeek(ed.rows[0], '2026-12', 3), follow(ed.rows[0])"); assert.deepEqual(p.rows(), [['shoot', '2026-12', 3], ['edit', '2027-01', 3], ['post', '2027-01', 1]]);
});
test('a type changed after something was written: what is there of the same stage stays', () => { const p = page(); p.fresh(); p.run("ed.rows[2].note = 'mine', 1"); p.type('post'); assert.equal(p.run('ed.rows[1].note'), 'mine'); });
test('too much for a week is said in numbers, and the buttons say what they do', async () => {
  const p = page([on('a', { days: 6 })]), said = []; p.ctx.ask = async (t, m, b) => { said.push(t, m, b.map(x => x.label)); return 'yes'; }; Object.assign(p.ctx, { capDays: () => 5, weekName: (m, w) => 'W' + w, SR });
  assert.equal(await p.ctx.willOvertime([], [SR.normTask(SR.newRow('edit', { id: 'x', month: '2026-12', week: 3, days: 6.5 }))]), true); assert.match(said[0], /W3 would be 1\.5 days over/); assert.match(said[1], /5 days available, 6\.5 days planned/); assert.deepEqual(JSON.parse(JSON.stringify(said[2])), ['Choose another week', 'Save anyway']);
});
test('without its first stage the line still goes on from what is left, and the day just chosen stays', () => {
  const p = page(); p.fresh(); p.run("dropRow(ed.rows[0].id), 1"); assert.deepEqual(p.rows().map(r => r[0]), ['edit', 'post']); p.run("setDay(ed.rows[0], '2026-12-22'), follow(ed.rows[0]), 1");
  assert.deepEqual(p.rows(), [['edit', '2026-12', 3], ['post', '2026-12', 4]]); assert.equal(p.run('ed.rows[0].workDate'), '2026-12-22');
});
test('a shoot that joins another one takes the stages after it along', () => { const p = page([on('a', { week: 4, workDate: '2026-12-29' })]); p.fresh(); p.run("joinShoot(ed.rows[0], 'a'), 1"); assert.deepEqual(p.rows(), [['shoot', '2026-12', 4], ['edit', '2027-01', 1], ['post', '2027-01', 2]]); });
test('who does it stays when the type changes, and from one stage back to all', () => {
  const p = page(), who = () => p.run('ed.rows.map(r => [r.stage, r.owner])'); p.ctx.ui.owner = 'outsource'; p.fresh(); p.type('post'); assert.deepEqual(who(), [['design', 'outsource'], ['post', 'personal']]); p.type('reels'); p.run('setFlow(false), 1'); p.run('setFlow(true), 1'); assert.deepEqual(who(), [['shoot', 'outsource'], ['edit', 'outsource'], ['post', 'personal']]);
});
test('Posting taken out of a new content takes its date along, and the button counts what will really be made', () => {
  const p = page(); p.fresh(); p.run("setPostDate('2026-12-30'), 1"); p.run("dropRow(ed.rows[2].id), 1"); assert.equal(p.run('ed.info.date'), ''); assert.equal(p.run('toMake()'), 2); p.run("setPostDate('2026-12-30'), 1"); assert.equal(p.run('toMake()'), 3, 'a posting date makes its card');
  const q = page(); q.fresh(); q.run("setPostDate('2026-12-30'), 1"); q.run('setFlow(false), 1'); assert.deepEqual([q.run('ed.info.date'), q.run('toMake()')], ['', 1]);
});

/* ---------- saved and into the calendar with one press ---------- */
function saving(tasks, o = {}) {
  const p = page(tasks), did = [], all = p.ctx.allTasks(); p.ctx.document.querySelector = () => o.other ? {} : null; p.ctx.$().querySelector = () => ({ scrollTop: 0, focus() {}, scrollIntoView() {} });
  Object.assign(p.ctx, { capDays: () => 5, stageOf: s => ({ name: s, short: s }), weekName: (m, w) => 'W' + w, toast: m => did.push(m), openOv: id => did.push('open ' + id), Invite: { open: t => did.push(['calendar', t.id, t.workDate]) },
    Moves: { mark: () => 1, undoToast: m => did.push('undo ' + m) }, commit: async (l, writes) => { if (o.fail) return false; writes.forEach(w => { const t = SR.normTask(w), at = all.findIndex(x => x.id === w.id); if (at < 0) all.push(t); else all[at] = t; p.ctx.state.tasks[w.id] = t; }); return true; } });
  return { ...p, did, all, save: cal => p.ctx.saveEditor(cal) };
}
test('Create & add to Calendar: the content is made first, then the calendar opens on its shoot', async () => {
  const p = saving([]); p.fresh(); p.run(`ed.info.title = 'Hello', setDay(ed.rows[0], '${FRI}'), 1`); const id = p.row().id; p.did.length = 0; await p.save(id);
  assert.deepEqual(p.all.map(t => t.stage).sort(), ['edit', 'post', 'shoot']); assert.deepEqual(p.did, [['calendar', id, FRI], 'Added · Hello']); assert.equal(p.run('ed'), null);
});
test('plain Create and Save stay as they were: the message with Undo, and no calendar', async () => { const p = saving([]); p.fresh(); p.run(`ed.info.title = 'Hello', setDay(ed.rows[0], '${FRI}'), 1`); p.did.length = 0; await p.save(); assert.deepEqual(p.did, ['undo Added · Hello']); });
test('another day for a shoot that is there: saved, then the calendar', async () => { const p = saving([on('a')]); p.edit('a'); p.run("setDay(curRow(), '2026-12-24'), 1"); p.did.length = 0; await p.save('a'); assert.deepEqual(p.did, [['calendar', 'a', '2026-12-24'], 'Saved · a']); });
test('what cannot be saved does not reach the calendar: no topic, no answer, or another window came up', async () => {
  const p = saving([]); p.fresh(); p.run(`setDay(ed.rows[0], '${FRI}'), 1`); p.did.length = 0; await p.save(p.row().id); assert.deepEqual(p.did, ['Fill in the Topic']); assert.equal(p.all.length, 0);
  const q = saving([], { fail: true }); q.fresh(); q.run(`ed.info.title = 'Hello', setDay(ed.rows[0], '${FRI}'), 1`); q.did.length = 0; await q.save(q.row().id); assert.deepEqual(q.did, ['open #taskOv'], 'the editor is back with everything in it');
  const r = saving([], { other: true }); r.fresh(); r.run(`ed.info.title = 'Hello', setDay(ed.rows[0], '${FRI}'), 1`); r.did.length = 0; await r.save(r.row().id); assert.deepEqual(r.did, ['undo Added · Hello']);
});
