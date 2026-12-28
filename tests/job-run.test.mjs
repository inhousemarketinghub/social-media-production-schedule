/* The tasks in Notion in whole syncs, with a fake Notion and a fake database: sent once and never twice, whatever breaks off, comes late or is changed there. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { runSync } from '../supabase/functions/notion-sync/run.js';
import { watch } from '../supabase/functions/notion-sync/watch.js';
import { makeNotion } from '../supabase/functions/notion-sync/notion.js';
import { fakeNotion, nid, DATA, TASKS, KEY } from './fake-notion.mjs';
import { fakeDb } from './fake-db.mjs';

const ME = nid(1), BOON = nid(2), DANA = nid(3), T0 = '2026-12-22T09:00:00.000Z', PAGES = /^\/v1\/pages$/, PAGE = /^\/v1\/pages\/./;
const settings = { specialistId: ME, brands: [{ id: 'dc', name: 'Dream Crafter' }] }, title = v => ({ title: [{ text: { content: v } }] });
const row = (id, cid, o = {}) => ({ id, content_id: cid, month: '2026-12', week: 4, stage: 'post', brand: 'dc', item: 'Reels', title: 'Title ' + cid, owner: 'personal', people: [], days: 0, cycle: '2026-12', post_date: null, work_date: null, note: '', done: false, done_at: null, shot: false, shot_at: null, phase: 'planned', planned_at: T0, lead: ME, updated_at: T0, ...o });
const content = (n, o = {}) => [row(`t${n}s`, 'c' + n, { stage: 'shoot', days: 1, ...o }), row(`t${n}e`, 'c' + n, { stage: 'edit', owner: 'outsource', people: [BOON], ...o }), row(`t${n}p`, 'c' + n, { month: '2027-01', week: 1, ...o })], many = (k, o) => Array.from({ length: k }, (_, i) => content(i + 1, o)).flat();
/* since: tasks began long ago. Without it this is the first time. */
function world({ rows = content(1), since = T0, notion = {}, jobs = [], ...o } = {}) {
  const w = fakeNotion({ tasks: true, ...notion }), d = fakeDb({ rows, settings, jobs, ...o }); let n = 0; d.now = w.now; if (since) d.state.tasks = { source: TASKS, props: null, since }; w.names[DANA] = 'Dana';
  ['Reels', 'Post'].forEach(k => w.template(`Mth - ${k} - Topic`, { Topic: title(`Mth - ${k} - Topic`), Status: { status: { name: 'Planning' } } })); ['SMP Reels Task', 'SMP Design Task', 'New Task'].forEach(k => w.template(k, { Task: title(k), Assignee: { people: [] }, 'Posting Calendar': { relation: [] } }, TASKS));
  const api = until => makeNotion({ key: KEY, dataSource: DATA, fetch: w.fetch, sleep: w.sleep, now: w.now, until: until ? w.now() + until : Infinity }), go = (more = {}) => runSync({ db: d.api, notion: api(more.until), now: w.now, sleep: w.sleep, uid: () => 'n' + (++n), ...more });
  const tasks = () => [...w.pages.values()].filter(p => p.data === TASKS && !p.template), show = p => [w.value(p, 'Task'), w.value(p, 'Assignee'), w.value(p, 'Due Date'), w.value(p, 'Status')], find = t => tasks().find(p => w.value(p, 'Task').startsWith(t)), line = id => d.jobs.find(j => j.task_id === id);
  const set = (id, p) => Object.assign(d.rows.find(r => r.id === id), p, { updated_at: new Date(w.now()).toISOString() }), hand = (p, name, v) => { const f = w.jobs[name]; p.values[f.id] = v; p.last_edited_time = new Date(w.now()).toISOString(); };
  return { w, d, go, api, tasks, show, find, line, set, hand, later: m => w.sleep(m * 60e3), page: cid => [...w.pages.values()].find(p => p.data === DATA && w.value(p, 'Schedule ID') === cid) };
}
async function settled(o) { const x = world(o); await x.go(); x.later(5); await x.go(); x.later(5); await x.go(); x.w.calls.length = 0; x.d.writes = 0; return x; }
const WEEK = '2026-12-28/2027-01-03';

test('a planned content: its page first, then a task for each step, with the right template, and the late template does not win', async () => {
  const x = world(), r = await x.go(); assert.deepEqual([r.ok, r.created, r.sent, r.problems, r.tasksOff], [true, 1, 2, [], undefined]); await x.w.sleep(6000); await x.go(); x.later(5); await x.go();
  assert.deepEqual(x.tasks().map(x.show).sort(), [['Title c1 · Edit', [BOON], WEEK, 'Not started'], ['Title c1 · Shoot', [ME], WEEK, 'Not started']]); assert.ok(x.tasks().every(p => x.w.value(p, 'Posting Calendar')[0] === x.page('c1').id)); assert.deepEqual(x.d.jobs.map(j => j.state), ['ok', 'ok']); assert.equal(x.line('t1e').page_id, x.find('Title c1 · Edit').id);
  const made = x.w.calls.filter(c => c.method === 'POST' && PAGES.test(c.path) && c.body.parent.data_source_id === TASKS); assert.equal(made.length, 2); assert.ok(made.every(c => x.w.templates.find(t => t.id === c.body.template.template_id).name === 'SMP Reels Task' && !c.body.notifications), 'the person hears of it');
});
test('nothing more to do: nothing is written, on either side', async () => { const x = await settled(), r = await x.go(); assert.deepEqual([r.sent, r.updated], [0, 0]); assert.equal(x.w.count('POST', PAGES) + x.w.count('PATCH', PAGE), 0); assert.equal(x.d.writes, 1, 'only how it went'); });
test('Planning: no task; planned: they go out by themselves, a whole batch at once', async () => {
  const x = await settled({ rows: many(8, { phase: '', planned_at: null }) }); assert.equal(x.tasks().length, 0); x.d.rows.forEach(r => x.set(r.id, { phase: 'planned' })); const r = await x.go(); assert.equal(r.sent, 16); assert.equal(x.tasks().length, 16); assert.deepEqual(r.problems, []);
});
test('somebody else, another date, a tick: the same task follows, and is never a second one', async () => {
  const x = await settled(); x.set('t1e', { people: [DANA], work_date: '2026-12-29', work_span: 3 }); await x.go(); assert.deepEqual(x.show(x.find('Title c1 · Edit')), ['Title c1 · Edit', [DANA], '2026-12-29/2027-01-01', 'Not started']); assert.deepEqual(x.line('t1e').who, [DANA]);
  x.set('t1e', { done: true, done_at: T0 }); await x.go(); assert.equal(x.w.value(x.find('Title c1 · Edit'), 'Status'), 'Done'); x.set('t1e', { done: false, done_at: null }); await x.go(); assert.equal(x.w.value(x.find('Title c1 · Edit'), 'Status'), 'Not started'); assert.equal(x.tasks().length, 2);
});
test('the content is deleted and brought back: archived, then as it was; the page in the trash does no harm', async () => {
  const x = await settled(), gone = x.d.remove('t1s', 't1e', 't1p'); x.d.rows.push(...content(2)); await x.go(); assert.deepEqual(['Title c1 · Edit', 'Title c1 · Shoot'].map(t => x.w.value(x.find(t), 'Status')), ['Archive', 'Archive']);
  x.d.rows.push(...gone); await x.go(); await x.go(); assert.deepEqual(['Title c1 · Edit', 'Title c1 · Shoot'].map(t => x.w.value(x.find(t), 'Status')), ['Not started', 'Not started']); assert.equal(x.tasks().length, 4);
});
test('marked Done in Notion: the step here is not ticked, and the line says so', async () => { const x = await settled(); x.hand(x.find('Title c1 · Edit'), 'Status', { name: 'Done' }); await x.go(); assert.equal(x.d.rows.find(r => r.id === 't1e').done, false); assert.equal(x.line('t1e').status, 'Done'); assert.ok(x.line('t1e').finished_at); });

/* ---------- the first time ---------- */
test('the first time after the release: marked first, quietly sent, what is over stays, and later ones are news again', async () => {
  const x = world({ rows: [...content(1), ...content(2, { week: 2 })], since: null }); await x.go(); const made = () => x.w.calls.filter(c => c.method === 'POST' && PAGES.test(c.path) && c.body.parent.data_source_id === TASKS);
  assert.deepEqual(made().map(c => c.body.notifications), [{ mode: 'silent' }, { mode: 'silent' }]); assert.deepEqual(x.d.jobs.map(j => [j.task_id, j.state]).sort(), [['t1e', 'new'], ['t1s', 'new'], ['t2e', 'skip'], ['t2s', 'skip']]); assert.ok(x.d.state.tasks.since); assert.equal(x.d.state.tasks.source, TASKS);
  x.d.rows.push(...content(3)); await x.go(); assert.equal(made().length, 4); assert.equal(made()[3].body.notifications, undefined);
});
test('the first time breaks off halfway: the rest goes out next time, still quietly', async () => { const x = world({ rows: many(6), since: null }); await x.go(); x.d.jobs.length = 0; x.w.pages.forEach(p => { if (p.data === TASKS) x.w.pages.delete(p.id); }); x.d.state.tasks.since = null; x.w.calls.length = 0; const r = await x.go({ budgetMs: 6000 }); assert.ok(r.left > 0 && r.sent > 0, JSON.stringify(r)); for (let i = 0; i < 14; i++) await x.go({ budgetMs: 6000 }); assert.equal(x.tasks().length, 12); assert.ok(x.w.calls.filter(c => c.method === 'POST' && PAGES.test(c.path)).every(c => c.body.notifications)); });

/* ---------- things that go wrong ---------- */
test('no answer after a task was made: it is found again; the database breaks off right after: found by the next sync', async () => {
  const x = await settled({ rows: content(1, { phase: '' }) }); x.d.rows.forEach(r => x.set(r.id, { phase: 'planned' })); x.w.fault({ method: 'POST', path: PAGES, drop: true, after: true }); const r = await x.go(); assert.deepEqual([r.sent, r.problems], [2, []]); assert.equal(x.tasks().length, 2);
  const y = await settled({ rows: content(1, { phase: '' }) }); y.d.rows.forEach(r2 => y.set(r2.id, { phase: 'planned' })); let k = 0; y.d.before.saveJob = j => { if (j.page_id && ++k === 1) throw new Error('database gone'); }; await y.go(); delete y.d.before.saveJob; await y.go(); y.later(2); await y.go(); assert.equal(y.tasks().length, 2); assert.equal(new Set(y.d.jobs.map(j => j.page_id)).size, 2); assert.ok(y.d.jobs.every(j => !j.error));
});
test('two syncs at the same moment make one task each, not two', async () => { const x = await settled({ rows: content(1, { phase: '' }) }); x.d.rows.forEach(r => x.set(r.id, { phase: 'planned' })); const l = await Promise.all([x.go(), x.go()]); assert.deepEqual(l.map(r => !!r.busy).sort(), [false, true]); assert.equal(x.tasks().length, 2); });
test('Notion refuses one: the others go out, the reason stands on that step, and it is tried again', async () => {
  const x = await settled({ rows: many(2, { phase: '' }) }); x.d.rows.forEach(r => x.set(r.id, { phase: 'planned' })); x.w.fault({ method: 'POST', path: PAGES, status: 400, message: 'Could not find user' }); const r = await x.go(); assert.equal(r.sent, 3); assert.equal(r.problems.length, 1); assert.match(x.d.jobs.find(j => j.error).error, /Could not find user/); await x.go(); assert.equal(x.tasks().length, 4); assert.ok(x.d.jobs.every(j => !j.error));
});
test('no Task List, not shared, or a field is gone: the contents are synced, no task is sent, and the reason is kept', async () => {
  const check = async (x, re) => { const r = await x.go(); assert.equal(r.ok, true); assert.equal(r.created, 1); assert.equal(x.tasks().length, 0); assert.match(r.tasksOff, re); assert.match(x.d.state.summary.tasksOff, re); assert.equal(x.d.state.last_error, null); };
  const a = world({ since: null }); delete a.w.schema['Task List']; await check(a, /"Task List"/); const b = world(); b.w.shut = true; await check(b, /Share it/); const c = world(); delete c.w.jobs.Assignee; await check(c, /"Assignee"/); c.w.shut = false;
  const e = world(); e.w.fault({ path: new RegExp(TASKS), status: 500, times: 4 }); await check(e, /problem/); const r = await e.go(); assert.equal(r.tasksOff, undefined); assert.equal(e.tasks().length, 2);
});
test('a field of the Task List gets another name: it is still known', async () => { const x = await settled(); x.w.jobs.Who = { ...x.w.jobs.Assignee, name: 'Who' }; delete x.w.jobs.Assignee; x.set('t1e', { people: [DANA] }); const r = await x.go(); assert.equal(r.tasksOff, undefined); assert.deepEqual(x.w.value(x.find('Title c1 · Edit'), 'Who'), [DANA]); assert.equal(x.d.state.tasks.props.who.name, 'Who'); });
test('a database from before the tasks: nothing is sent, nothing breaks', async () => { const x = world({ jobs: null }), r = await x.go(); assert.deepEqual([r.ok, r.created, r.sent, r.tasksOff], [true, 1, 0, undefined]); assert.equal(x.tasks().length, 0); });
test('deleted in Notion: it stays so; another person: asked back out of the trash; deleted for good: a new one', async () => {
  const x = await settled(), p = x.find('Title c1 · Edit'); p.in_trash = true; await x.go(); assert.equal(x.line('t1e').state, 'gone'); await x.go(); assert.equal(x.tasks().length, 2); x.set('t1e', { people: [DANA] }); await x.go(); assert.deepEqual([p.in_trash, x.w.value(p, 'Assignee'), x.line('t1e').state], [false, [DANA], 'ok']); assert.equal(x.tasks().length, 2);
  p.unseen = p.hidden = true; await x.go(); assert.equal(x.line('t1e').state, 'gone'); x.set('t1e', { people: [BOON] }); await x.go(); assert.equal(x.tasks().filter(q => !q.hidden).length, 2); assert.notEqual(x.line('t1e').page_id, p.id);
});
test('somebody changed the task at that very moment: what is written is decided from how it is now', async () => { const x = await settled(), p = x.find('Title c1 · Edit'); x.w.behind = 60e3; x.hand(p, 'Status', { name: 'In progress' }); x.set('t1e', { done: true, done_at: T0 }); await x.go(); assert.equal(x.w.value(p, 'Status'), 'Done'); assert.equal(x.line('t1e').base.before, 'In progress'); });
test('a dry run says what would be sent and writes nothing', async () => { const x = world({ since: null }); await x.go(); const y = await settled({ since: null, rows: content(1, { phase: '' }) }); y.d.rows.forEach(r => y.set(r.id, { phase: 'planned' })); y.d.writes = 0; const r = await y.go({ action: 'dry' }); assert.deepEqual(r.plan.filter(p => /^task/.test(p.kind)).map(p => [p.kind, p.title]).sort(), [['task make', 'Title c1 · Edit'], ['task make', 'Title c1 · Shoot']]); assert.equal(y.d.writes, 0); assert.equal(y.tasks().length, 0); });

/* ---------- the old button ---------- */
test('the task of the old button is taken over: another name, the same page, and only one more is made', async () => {
  const x = await settled({ rows: content(1, { phase: '' }) }), p = x.w.make({ Task: title('Title c1'), Assignee: { people: [{ id: BOON }] }, Status: { status: { name: 'In progress' } }, 'Posting Calendar': { relation: [{ id: x.page('c1').id }] }, 'Due Date': { date: { start: '2026-12-20' } } }, { data: TASKS });
  x.d.rows.forEach(r => x.set(r.id, { phase: 'planned' })); await x.go(); assert.equal(x.tasks().length, 2); assert.deepEqual(x.show(p), ['Title c1 · Edit', [BOON], WEEK, 'In progress']); assert.equal(x.line('t1e').page_id, p.id);
});

/* ---------- looking every second ---------- */
const look = x => watch({ db: x.d.api, notion: x.api(), now: x.w.now, sleep: x.w.sleep, uid: () => 'u' + Math.random() });
test('planned on the page: the tasks are in Notion within a few seconds, and right after the template too', async () => {
  const x = await settled({ rows: content(1, { phase: '' }) }); await look(x); const at = x.w.now(); let once = true; x.d.before.look = () => { if (once && x.w.now() - at > 9000) { once = false; x.d.rows.forEach(r => x.set(r.id, { phase: 'planned' })); } }; await look(x);
  const made = x.w.calls.filter(c => c.method === 'POST' && PAGES.test(c.path)); assert.equal(made.length, 2); assert.ok(made[1].at - at < 16000, String(made[1].at - at)); assert.deepEqual(x.tasks().map(x.show).sort().map(t => t.slice(0, 2)), [['Title c1 · Edit', [BOON]], ['Title c1 · Shoot', [ME]]]);
});
test('marked Done in Notion: known here within a quarter of a minute, and then it is quiet again', async () => {
  const x = await settled(); await look(x); const p = x.find('Title c1 · Edit'), at = x.w.now(); let once = true, seen = 0; x.d.before.look = () => { if (once && x.w.now() - at > 5000) { once = false; x.hand(p, 'Status', { name: 'Done' }); } if (!seen && x.line('t1e').status === 'Done') seen = x.w.now(); }; const runs = x.d.runs; await look(x); assert.ok(seen && seen - at < 21000, String(seen - at)); assert.ok(x.d.runs - runs <= 2, 'no sync after sync: ' + (x.d.runs - runs));
});
test('a minute in which nothing happens costs a few requests and no sync', async () => { const x = await settled(); await look(x); x.w.calls.length = 0; const runs = x.d.runs; await look(x); assert.equal(x.d.runs, runs); assert.ok(x.w.calls.filter(c => c.path.includes(TASKS)).length <= 8, String(x.w.calls.filter(c => c.path.includes(TASKS)).length)); });

/* ---------- after the review ---------- */
test('Notion keeps something else than was sent: it is put right for a moment, not for ever', async () => {
  const x = await settled({ rows: content(1, { phase: '' }) }); x.d.rows.forEach(r => x.set(r.id, { phase: 'planned', people: [BOON, DANA], owner: 'outsource' })); const f = x.w.fetch; x.w.fetch = async (u, i) => { const r = await f(u, i); x.tasks().forEach(p => { const k = x.w.jobs.Assignee.id; if (p.values[k] && p.values[k].length > 1) p.values[k] = p.values[k].slice(0, 1); }); return r; };
  for (let i = 0; i < 6; i++) await look(x); const runs = x.d.runs; x.w.calls.length = 0; await look(x); assert.equal(x.w.count('PATCH', PAGE), 0); assert.ok(x.d.runs - runs <= 1, String(x.d.runs - runs));
});
test('the table of the tasks cannot be read: the contents are synced and the sync did not fail', async () => { const x = world(); x.d.before.jobs = () => { throw new Error('canceling statement due to statement timeout'); }; const r = await x.go(); assert.deepEqual([r.ok, r.created], [true, 1]); assert.match(r.tasksOff, /timeout/); assert.equal(x.d.state.last_error, null); assert.ok(x.d.state.last_ok_at); });
test('moved to another list in Notion, and now somebody else has to do it: they get a task of their own', async () => {
  const x = await settled(), p = x.find('Title c1 · Edit'); p.data = 'elsewhere'; await x.go(); assert.equal(x.line('t1e').state, 'gone'); x.set('t1e', { people: [DANA] }); await x.go(); assert.notEqual(x.line('t1e').page_id, p.id); assert.deepEqual(x.w.value(x.w.pages.get(x.line('t1e').page_id), 'Assignee'), [DANA]); await x.go(); assert.equal(x.tasks().length, 2);
});
test('a task of the old button is taken over and the database breaks off right after: no second one', async () => {
  const x = await settled({ rows: content(1, { phase: '' }) }), p = x.w.make({ Task: title('Title c1'), Assignee: { people: [{ id: BOON }] }, 'Posting Calendar': { relation: [{ id: x.page('c1').id }] } }, { data: TASKS }); x.d.rows.forEach(r => x.set(r.id, { phase: 'planned' }));
  let k = 0; x.d.before.saveJob = j => { if (j.page_id === p.id && ++k === 2) throw new Error('database gone'); }; await x.go(); delete x.d.before.saveJob; await x.go(); assert.equal(x.tasks().length, 2); assert.equal(x.line('t1e').page_id, p.id); assert.equal(x.w.value(p, 'Task'), 'Title c1 · Edit');
});
test('a content with a range on one step is brought back whole', async () => { const x = await settled({ rows: content(1).map(r => r.id === 't1e' ? { ...r, work_date: '2026-12-29', work_span: 2 } : r) }); x.page('c1').in_trash = true; x.d.rows.push(...content(2)); await x.go(); assert.equal(x.d.rows.filter(r => r.content_id === 'c1').length, 0); x.page('c1').in_trash = false; x.later(5); await x.go(); const l = x.d.rows.filter(r => r.content_id === 'c1'); assert.deepEqual([l.length, l.find(r => r.stage === 'edit').work_span], [3, 2]); });
