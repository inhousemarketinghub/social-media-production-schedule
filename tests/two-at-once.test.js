/* Two people at the same card, a connection that breaks off, a page that slept: nothing somebody typed may get lost, and the page says what really happened. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), read = f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8'), app = read('app.js');
const T = (id, o) => SR.normTask(SR.newRow('edit', { id, cid: 'c1', brand: 'dc', item: 'Reels', title: 'A', cycle: '2027-01', month: '2027-01', week: 1, date: '', ...o })), infoOf = t => ({ item: t.item, brand: t.brand, title: t.title, cycle: t.cycle, date: t.date });
let n = 0; const uid = () => 'n' + ++n, draftOf = l => ({ cid: 'c1', info: infoOf(l[0]), rows: structuredClone(l), picked: null, out: [], shootId: '', base: { info: infoOf(l[0]), rows: structuredClone(l) } });

/* ---------- the draft was opened before somebody else saved ---------- */
test('a content is made for all brands: what somebody else changed since it was opened goes along', () => {
  const was = [T('e'), T('p', { stage: 'post' })], d = draftOf(was); d.info.brand = 'all'; d.rows[0].note = 'mine';
  const now = [T('e', { title: 'B', week: 2 }), T('p', { stage: 'post', title: 'B' }), T('s', { stage: 'shoot', title: 'B' })], r = SR.planSave(d, now, { uid, brands: ['dc', 'hq'] });
  assert.deepEqual([...new Set(r.writes.map(t => t.title))], ['B']); assert.deepEqual(r.writes.filter(t => t.stage === 'edit').map(t => [t.week, t.note]), [[2, 'mine'], [2, 'mine']]);
  assert.equal(r.writes.filter(t => t.stage === 'shoot').length, 2, 'the step added meanwhile too'); assert.deepEqual(r.dels.sort(), ['e', 'p', 's']);
  const gone = SR.planSave(d, [now[0]], { uid, brands: ['dc'] }); assert.deepEqual(gone.writes.map(t => t.stage), ['edit'], 'a step deleted meanwhile does not come back');
});
test('a new step takes the name, brand and date the content has by now', () => {
  const d = draftOf([T('e')]); d.rows.push(SR.newRow('shoot', { id: 'x', month: '2027-01', week: 1 })); d.info.cycle = '2027-02';
  const r = SR.planSave(d, [T('e', { title: 'B', date: '2027-01-20' })], { uid, brands: [] }), x = r.writes.find(t => t.id === 'x'); assert.deepEqual([x.title, x.date, x.cycle], ['B', '2027-01-20', '2027-02']);
});

/* ---------- undo ---------- */
test('undo of something added: what somebody else worked on since stays, with all its steps', () => {
  const a = T('a', { cid: 'c1' }), b = T('b', { cid: 'c1', stage: 'post' }), c = T('c', { cid: 'c2' }), ops = [a, b, c].map(t => ({ kind: 'task', id: t.id, was: null, now: t }));
  assert.equal(SR.revert(ops[0], SR.rowToTask(SR.taskToRow(a))), null, 'untouched: it goes, also after a trip to the database'); assert.equal(SR.revert(ops[0], { ...a, note: 'theirs' }), undefined);
  assert.deepEqual([...SR.takenOver(ops, [{ ...a, note: 'theirs' }, b, c])], ['c1']); assert.deepEqual([...SR.takenOver(ops, [a, b, c])], []);
  assert.deepEqual(SR.revertList([], [a, c], [{ ...a, week: 3 }, c]), [{ ...a, week: 3 }], 'the same in the template');
});

/* ---------- saving, with a small database ---------- */
function page(rows, { role = 'editor', fail = () => false } = {}) {
  const db = new Map(rows.map(t => [t.id, SR.taskToRow(t, 't0')])), said = [], sent = [], asked = []; let calls = 0;
  const table = () => { let what = '', body, ids, opt = {}; const q = { upsert: (b, o) => { what = 'upsert'; body = b; opt = o || {}; return q; }, update: b => { what = 'update'; body = b; return q; }, delete: () => { what = 'delete'; return q; }, in: (k, v) => { ids = v; return q; }, select: () => q,
    then: (f, g) => (async () => { sent.push(what); if (fail(what, ++calls)) return { data: null, error: { message: 'Failed to fetch' } }; if (role === 'viewer') return { data: [], error: null }; const out = [];
      if (what === 'upsert') body.forEach(r => { if (db.has(r.id) && opt.ignoreDuplicates) return; db.set(r.id, r); out.push(r); }); else ids.forEach(id => { if (!db.has(id)) return; if (what === 'delete') { out.push(db.get(id)); db.delete(id); } else { db.set(id, { ...db.get(id), ...body }); out.push(db.get(id)); } }); return { data: structuredClone(out), error: null }; })().then(f, g) }; return q; };
  const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, a); return app.slice(i, j); }, ctx = { SR, sb: { from: table }, state: { tasks: Object.fromEntries(rows.map(t => [t.id, t])), settings: {}, template: { tasks: [] } }, canWrite: true, notice: () => {}, practising: () => false, clone: v => v == null ? v : JSON.parse(JSON.stringify(v)), $: () => ({}), setTimeout: () => 0, clearTimeout() {}, toast: (t, ms, act) => { said.push(t); if (act) said.act = act; }, buddy() {}, Invite: { after: e => asked.push(e.ops.length) }, render() {}, renderSoon() {}, setSync() {}, saveLocal() {}, console };
  ctx.allTasks = () => Object.values(ctx.state.tasks); vm.createContext(ctx); vm.runInContext(cut('const undoStack = []', 'function loadLocal()') + ';this.api = { commit, undo, stack: undoStack, onServer };', ctx);
  ctx.reload = async () => { if (ctx.gone) return false; ctx.api.onServer.clear(); db.forEach((r, id) => ctx.api.onServer.set(id, SR.rowToTask(r))); Object.keys(ctx.state.tasks).forEach(id => { if (!db.has(id)) delete ctx.state.tasks[id]; }); db.forEach((r, id) => { ctx.state.tasks[id] = SR.rowToTask(r); }); return true; };
  rows.forEach(t => ctx.api.onServer.set(t.id, t)); const plain = v => JSON.parse(JSON.stringify(v));
  return { db, said, sent, asked, commit: (...a) => ctx.api.commit(...a), undo: () => ctx.api.undo(), stack: ctx.api.stack, there: () => plain(ctx.state.tasks), sync: () => ctx.reload(), away: v => { ctx.gone = v; } };
}
test('the connection breaks off halfway: the page says that only part was saved, and Undo takes that part back', async () => {
  const a = T('a'), b = T('b', { stage: 'post' }), p = page([a, b], { fail: (w, i) => i === 2 }); assert.equal(await p.commit('Edit', [{ ...a, title: 'B', note: 'x' }, { ...b, title: 'B' }]), false);
  assert.match(p.said.at(-1), /Only part/); assert.equal(p.stack.length, 1); assert.deepEqual([p.db.get('a').title, p.db.get('b').title], ['B', 'A']); await p.undo(); assert.deepEqual([p.db.get('a').title, p.db.get('a').note], ['A', '']);
});
test('nothing arrived: taken back, and no step to undo', async () => { const a = T('a'), p = page([a], { fail: () => true }); assert.equal(await p.commit('Edit', [{ ...a, title: 'B' }]), false); assert.match(p.said.at(-1), /taken back/); assert.equal(p.stack.length, 0); assert.equal(p.there().a.title, 'A'); });
test('bringing back what somebody else brought back already never writes over it', async () => {
  const a = T('a', { note: 'old' }), p = page([]); p.db.set('a', SR.taskToRow({ ...a, note: 'theirs' }, 't1')); assert.equal(await p.commit('Restore', [a]), false); assert.equal(p.db.get('a').note, 'theirs'); assert.match(p.said.at(-1), /brought this back/); assert.equal(p.there().a.note, 'theirs');
});
test('one of the cards is gone meanwhile: nothing else is deleted on top of that', async () => { const a = T('a'), b = T('b', { cid: 'c2' }), p = page([a, b]); p.db.delete('a'); assert.equal(await p.commit('Delete', [{ ...a, days: 3 }], ['b']), false); assert.ok(p.db.has('b')); assert.match(p.said.at(-1), /deleted/); });
test('somebody who may only look: a delete that did nothing is not called deleted', async () => { const a = T('a'), p = page([a], { role: 'viewer' }); assert.equal(await p.commit('Delete', [], ['a']), false); assert.match(p.said.at(-1), /view-only/); assert.ok(p.there().a); });
test('deleting what somebody else deleted a moment ago is fine', async () => { const a = T('a'), p = page([a]); p.db.delete('a'); assert.equal(await p.commit('Delete', [], ['a']), true); assert.equal(p.there().a, undefined); });
test('undo right after waking up, before the page heard what somebody else did: it looks first', async () => {
  const p = page([]), l = [T('a', { cid: 'c1' }), T('c', { cid: 'c2' })]; await p.commit('Generate', l); p.db.set('a', { ...p.db.get('a'), title: 'Filled in' }); await p.undo(); assert.deepEqual([...p.db.keys()], ['a']); assert.equal(p.db.get('a').title, 'Filled in');
});
test('undo of something added while the schedule cannot be reached: nothing happens, and it can be pressed again', async () => {
  const p = page([]); await p.commit('Generate', [T('a')]); p.away(true); await p.undo(); assert.ok(p.db.has('a')); assert.equal(p.stack.length, 1); assert.match(p.said.at(-1), /Could not reach/); p.away(false); assert.equal(p.asked.length, 0); await p.undo(); assert.equal(p.db.size, 0); assert.deepEqual(p.asked, [1], 'a shoot that went back is asked about in the calendar, once it is saved');
});
test('made for all brands, but the connection broke off before the old one was gone: doing it again makes no second set', async () => {
  const was = [T('e'), T('p', { stage: 'post' })], d = draftOf(was), p = page(was, { fail: (w, i) => w === 'delete' && i < 3 }), same = {}; d.info.brand = 'all'; const go = () => { const r = SR.planSave(d, Object.values(p.there()), { uid, brands: ['dc', 'hq'], same }); return p.commit('Edit', r.writes, r.dels); };
  assert.equal(await go(), false); assert.equal(p.db.size, 6); assert.equal(await go(), true); assert.equal(p.db.size, 4); assert.deepEqual([...p.db.values()].map(r => r.brand).sort(), ['dc', 'dc', 'hq', 'hq']);
});
test('made for all brands with a posting date, and somebody else added the Posting step meanwhile: it stands in the week of that date', () => {
  const d = draftOf([T('e')]); d.info.brand = 'all'; d.info.date = '2027-01-27'; const r = SR.planSave(d, [T('e'), T('p', { stage: 'post' })], { uid, brands: ['dc', 'hq'] }); assert.deepEqual(r.writes.filter(t => t.stage === 'post').map(t => [t.date, t.month, t.week]), [['2027-01-27', '2027-01', 4], ['2027-01-27', '2027-01', 4]]);
});
test('undo of a month made here: the content somebody filled in stays, the rest goes', async () => {
  const p = page([]), l = [T('a', { cid: 'c1' }), T('b', { cid: 'c1', stage: 'post' }), T('c', { cid: 'c2' })]; await p.commit('Generate', l); await p.commit('x', [{ ...l[2], note: 'own' }]); await p.undo();
  p.db.set('a', { ...p.db.get('a'), title: 'Filled in' }); await p.sync(); await p.undo(); assert.deepEqual([...p.db.keys()].sort(), ['a', 'b']); assert.match(p.said.at(-1), /someone else/i);
});

/* ---------- small windows of time ---------- */
test('right-click delete takes only the steps the question was about', async () => {
  const code = read('editor.js'), i = code.indexOf('async function deleteTask'), src = code.slice(i, code.indexOf('\n}', i) + 2), tasks = { a: T('a') }, gone = [];
  const run = new Function('state', 'canWrite', 'allTasks', 'nameOf', 'stageOf', 'Notion', 'askDelete', 'toast', 'removeTasks', src + ' return deleteTask;')({ tasks }, true, () => Object.values(tasks), t => t.title, () => ({ name: 'Editing' }), { fate: () => '' }, async () => { tasks.b = T('b', { stage: 'post' }); return 'all'; }, () => {}, async ids => gone.push(...ids));
  await run('a'); assert.deepEqual(gone, ['a']);
});
test('a posting date decides the week of a copied Posting card', () => {
  assert.deepEqual([SR.postWeek(T('p', { stage: 'post', date: '2027-01-27', week: 3 }))].map(t => [t.month, t.week]), [['2027-01', 4]]); assert.equal(SR.postWeek(T('e', { date: '2027-01-27' })).week, 1); assert.equal(SR.postWeek(T('p', { stage: 'post', week: 3 })).week, 3);
  assert.match(app.slice(app.indexOf("$('#copyBtn').onclick")), /SR\.postWeek\(SR\.normTask\(/);
});
test('a month somebody else filled while the window was open is asked about again', () => { const t = read('template.js'); assert.match(t, /TR\.already\(liveTasks\(\), to\) !== had/); });

test('a save that did not arrive offers the same change once more, on top of what others did meanwhile', async () => {
  let down = true; const p = page([T('e'), T('p', { stage: 'post' })], { fail: () => down }), e = () => p.there().e; assert.equal(await p.commit('Edit A', [{ ...e(), note: 'mine' }]), false);
  assert.equal(p.said.act.label, 'Try again'); assert.match(p.said.at(-1), /taken back/); p.db.set('e', { ...p.db.get('e'), week: 2 }); await p.sync(); down = false; p.said.act.run(); await new Promise(r => setTimeout(r, 20)); assert.deepEqual([e().note, e().week], ['mine', 2]);
  down = true; p.said.act = null; await p.commit('Edit A', [{ ...e(), note: 'more' }], [], null, true); assert.equal(p.said.act, null, 'the editor keeps what was typed and is still open, so it needs no second way');
});
test('a new card whose answer got lost on the way is not called deleted by the second try', async () => {
  let down = true; const p = page([T('e')], { fail: () => down }); await p.commit('Add B', [T('b')]); p.db.set('b', { ...p.db.get('e'), id: 'b' }); await p.sync(); down = false; p.said.act.run(); await new Promise(r => setTimeout(r, 20));
  assert.match(p.said.at(-1), /It was saved after all/); assert.equal(p.db.size, 2);
});
test('the second try never goes over what somebody else changed in the same place, and reads the schedule first', async () => {
  const wait = () => new Promise(r => setTimeout(r, 20)); let down = true; const p = page([T('e')], { fail: () => down }), e = () => p.there().e;
  await p.commit('Move A', [{ ...e(), week: 3 }]); p.db.set('e', { ...p.db.get('e'), week: 2 }); down = false; p.said.act.run(); await wait(); assert.equal(p.db.get('e').week, 2); assert.equal(e().week, 2, 'and shows it'); assert.match(p.said.at(-1), /Someone else changed this meanwhile/);
  down = true; await p.commit('Delete A', [], ['e']); p.db.set('e', { ...p.db.get('e'), note: 'just filled in' }); down = false; p.said.act.run(); await wait(); assert.ok(p.db.has('e')); assert.match(p.said.at(-1), /Someone else changed this meanwhile/);
  down = true; await p.commit('Delete A', [], ['e']); down = false; p.said.act.run(); await wait(); assert.equal(p.db.has('e'), false, 'nobody touched it: it goes');
});
test('still no connection at the second try: nothing changes, and it can be tried again', async () => {
  let down = true; const p = page([T('e')], { fail: () => down }); await p.commit('Edit A', [{ ...p.there().e, note: 'mine' }]); p.away(true); const first = p.said.act; first.run(); await new Promise(r => setTimeout(r, 20)); assert.match(p.said.at(-1), /Still no connection/); assert.notEqual(p.said.act, first); assert.equal(p.said.act.label, 'Try again');
  p.away(false); down = false; p.said.act.run(); await new Promise(r => setTimeout(r, 20)); assert.equal(p.db.get('e').note, 'mine');
});
test('a message that comes after the save still takes back its own step', () => {
  const ed = read('editor.js'), tpl = read('template.js'); assert.equal((ed.match(/step = Moves\.mark\(\)/g) || []).length, 2); assert.match(ed, /4500, step\)/); assert.match(ed, /7000, step\)/); assert.match(tpl, /step = Moves\.mark\(\)/); assert.match(tpl, /9000, step\)/);
});
