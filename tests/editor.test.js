/* Opening the editor from a day of the calendar, run with stand-ins for the page: what the new card starts with. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/editor.js'), 'utf8');

function page(tasks = []) {
  let n = 0; const node = { addEventListener() {}, querySelector: () => ({ scrollTop: 0 }), querySelectorAll: () => [] }, list = tasks.map(t => SR.normTask(SR.newRow(t.stage, { cid: 'c' + t.id, brand: 'dc', item: 'Reels', title: t.id, cycle: '2026-12', ...t })));
  const ctx = { SR, $: () => node, clone: v => JSON.parse(JSON.stringify(v)), uid: () => 'new' + ++n, cidOf: () => 'cid' + ++n, stageIdx: s => ['pre', 'shoot', 'edit', 'design', 'post'].indexOf(s), itemType: i => /^reel/i.test(i) ? 'reels' : /^post/i.test(i) ? 'post' : 'general', addMonths: m => m, toast() {}, ask: async () => null, openOv() {}, closeOv() {}, closeMenu() {}, matchMedia: () => ({ matches: false }),
    GENERAL: { id: '' }, NOW: { ym: '2026-12', w: 3 }, canWrite: true, ui: { brand: 'all', owner: 'all', type: 'all', months: [], month: '2026-12' }, state: { tasks: Object.fromEntries(list.map(t => [t.id, t])), settings: { brands: [{ id: 'dc' }] }, template: { tasks: [] }, people: [] }, allTasks: () => list, siblings: t => list.filter(x => x.cid === t.cid && x.id !== t.id), specialist: () => 'me', document: { querySelectorAll: () => [] }, setTimeout };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(code, ctx); vm.runInContext('drawEditor = () => {}', ctx);
  const get = js => JSON.parse(JSON.stringify(vm.runInContext(js, ctx) ?? null)); return { open: preset => ctx.openTask(null, { preset }), edit: id => ctx.openTask(id), type: v => ctx.setType(v), row: () => get('curRow()'), dirty: () => get('isDirty()'), clear: () => get("setDay(curRow(), '')"), run: get };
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
