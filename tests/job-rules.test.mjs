/* Which task in Notion's Task List each Shoot, Edit or Design step has, and what has to be written on it. Decisions: docs/superpowers/specs/2026-12-28-notion-tasks-and-date-range-design.md
   2026-12-21 is a Monday: Dec W3 is 21 to 27 Dec, W4 is 28 Dec to 3 Jan. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../supabase/functions/notion-sync/job-rules.js';
import SR from '../js/schedule-rules.js';

const id = n => `1a1a1a1a-0000-4000-8000-${String(n).padStart(12, '0')}`, ME = id(1), BOON = id(2), DANA = id(3), PAGE = id(901), CAL = id(1000), NOW = '2026-12-22T10:00:00.000Z', SINCE = '2026-12-20T00:00:00.000Z';
const T = (tid, o = {}) => SR.normTask(SR.newRow(o.stage || 'edit', { id: tid, cid: 'c1', month: '2026-12', week: 3, item: 'Reels', title: 'Ep 1', brand: 'dc', cycle: '2026-12', lead: ME, phase: 'planned', ...o }));
const reel = (o = {}, e = {}) => [T('s', { stage: 'shoot', workDate: '2026-12-22', ...o }), T('e', { owner: 'outsource', people: [BOON], ...o, ...e }), T('p', { stage: 'post', week: 4, ...o })];
/* A task as it stands in Notion. */
const job = (n, o = {}) => ({ id: id(n), url: 'https://www.notion.so/' + id(n).replace(/-/g, ''), title: 'Ep 1 · Edit', who: [BOON], status: 'Not started', due: '2026-12-21/2026-12-27', link: [PAGE], design: false, removed: false, created: '2026-12-21T00:00:00.000Z', edited: '2026-12-21T09:00:00.000Z', ...o });
const LINK = { content_id: 'c1', page_id: PAGE, state: 'ok' };
const plan = o => J.planJobs({ tasks: reel(), links: [LINK], jobs: [], pages: [], gone: {}, settings: { specialistId: ME, brands: [] }, since: SINCE, now: NOW, ...o });
/* The line of the edit step after it was sent and settled. */
const want = l => J.wanted(l.find(t => t.id === 'e'), l, { specialistId: ME, page: PAGE }), sent = (o = {}, l = reel()) => ({ task_id: 'e', content_id: 'c1', page_id: id(50), url: job(50).url, state: 'ok', who: [BOON], status: 'Not started', base: { ...want(l), closed: '' }, sent_at: '2026-12-21T00:00:00.000Z', finished_at: null, error: null, synced_at: NOW, ...o });
const shootSent = { ...sent(), task_id: 's', page_id: id(49), url: job(49).url, base: { ...J.wanted(reel()[0], reel(), { specialistId: ME, page: PAGE }), closed: '' }, who: [ME] }, shootJob = job(49, { title: 'Ep 1 · Shoot', who: [ME], due: '2026-12-22' });
/* Only what happens to the edit step. */
const after = (l, o = {}, has = {}) => { const r = plan({ tasks: l, jobs: [sent(o), shootSent], pages: [job(50, has), shootJob] }); return r.items.find(i => i.task_id === 'e') || null; };

/* ---------- the fields ---------- */
const TYPES = { Task: 'title', Assignee: 'people', Status: 'status', 'Due Date': 'date', 'Design Task': 'checkbox', 'Posting Calendar': 'relation', Tick: 'checkbox' };
const schema = (o = {}) => Object.fromEntries(Object.entries({ ...TYPES, ...o }).filter(([, t]) => t).map(([name, type], i) => [name, { id: 'f' + i, name, type, ...(type === 'status' ? { status: { options: ['Not started', 'In progress', 'Done', 'Archive'].map(n => ({ name: n })) } } : {}) }]));
test('the fields are found by name, later by their id, and what is missing is said in words', () => {
  const p = J.resolveJobs(schema()); assert.deepEqual(Object.keys(p).sort(), ['design', 'due', 'link', 'status', 'title', 'who']); const s = schema(); s.Owner = { ...s.Assignee, name: 'Owner' }; delete s.Assignee; assert.equal(J.resolveJobs(s, p).who.name, 'Owner', 'renamed');
  assert.throws(() => J.resolveJobs(schema({ Assignee: null })), e => e instanceof J.JobsOff && /"Assignee"/.test(e.message)); assert.throws(() => J.resolveJobs(schema({ 'Due Date': 'rich_text' })), /"Due Date"/); assert.ok(!J.resolveJobs(schema({ 'Design Task': null })).design, 'the tick for designers is nice to have');
  const no = schema(); no.Status.status.options = [{ name: 'Not started' }, { name: 'Done' }]; assert.throws(() => J.resolveJobs(no), /"Archive"/);
});
test('where the Task List is, the calendar itself says', () => {
  assert.equal(J.listOf({ 'Task List': { type: 'relation', relation: { data_source_id: id(7) } } }), id(7)); assert.throws(() => J.listOf({}), e => e instanceof J.JobsOff && /"Task List"/.test(e.message)); assert.throws(() => J.listOf({ 'Task List': { type: 'rich_text' } }), J.JobsOff);
});

/* ---------- sending ---------- */
test('a planned content: one task for each step with people, the PIC included, with name, person, date and page', () => {
  const r = plan(), m = Object.fromEntries(r.items.map(i => [i.task_id, i])); assert.deepEqual(Object.keys(m).sort(), ['e', 's']); assert.ok(r.items.every(i => i.kind === 'make' && i.template === 'reels' && !i.silent));
  assert.deepEqual(m.s.fields, { title: 'Ep 1 · Shoot', who: [ME], due: '2026-12-22', link: [PAGE], design: false }); assert.deepEqual(m.e.fields, { title: 'Ep 1 · Edit', who: [BOON], due: '2026-12-21/2026-12-27', link: [PAGE], design: false });
});
test('nothing while it is Planning, for a step that is done, for a content that is out, for nobody and for a name that is only typed', () => {
  assert.deepEqual(plan({ tasks: reel({ phase: '' }) }).items, []); const kinds = l => plan({ tasks: l }).items.map(i => i.task_id);
  assert.deepEqual(kinds(reel({}, { done: true })), ['s']); assert.deepEqual(kinds(reel().map(t => t.stage === 'post' ? { ...t, done: true } : t)), []); assert.deepEqual(kinds(reel({}, { people: [] })), ['s']); assert.deepEqual(kinds(reel({}, { people: ['other:Ali'] })), ['s']);
});
test('two people on a step share one task; with a typed name beside them only they get it', () => { const i = plan({ tasks: reel({}, { owner: 'personal', people: [BOON, 'other:Ali'] }) }).items.find(x => x.task_id === 'e'); assert.deepEqual(i.fields.who, [ME, BOON].sort()); });
test('a Post: the designers\' template and their tick; a range is the due date; the content has no page yet: sent without the link, which follows', () => {
  const d = T('d', { stage: 'design', item: 'Post', workDate: '2026-12-24', span: 3 }), p = T('p', { stage: 'post', item: 'Post' }), i = plan({ tasks: [d, p], links: [] }).items[0]; assert.equal(i.template, 'post'); assert.deepEqual(i.fields, { title: 'Ep 1 · Design', who: [ME], due: '2026-12-24/2026-12-27', design: true });
  const row = { ...sent(), task_id: 'd', base: { ...J.wanted(d, [d, p], { specialistId: ME, page: '' }), closed: '' }, who: [ME] }, r = plan({ tasks: [d, p], jobs: [row], pages: [job(50, { title: 'Ep 1 · Design', who: [ME], due: '2026-12-24/2026-12-27', link: [], design: true })] }); assert.deepEqual(r.items[0].fields, { link: [PAGE] });
});
test('a content without a name is called by its month and kind, as in the calendar', () => assert.deepEqual(plan({ tasks: reel({ title: '' }) }).items.map(i => i.fields.title).sort(), ['Dec - Reels · Edit', 'Dec - Reels · Shoot']));
test('settled: nothing to do', () => assert.equal(after(reel()), null));

/* ---------- the first time ---------- */
test('the first time: what is open and not over is marked to go out quietly, what is over is marked to stay', () => {
  const l = [...reel(), ...reel().map(t => ({ ...t, id: 'x' + t.id, cid: 'c2', week: 2, workDate: '' }))], r = plan({ tasks: l, since: '' }); assert.deepEqual(r.items, []); assert.deepEqual(r.first.map(j => [j.task_id, j.state]).sort(), [['e', 'first'], ['s', 'first'], ['xe', 'skip'], ['xs', 'skip']]);
  const then = plan({ tasks: l, jobs: r.first, since: NOW }); assert.deepEqual(then.items.map(i => [i.task_id, i.kind, i.silent]).sort(), [['e', 'make', true], ['s', 'make', true]]);
  assert.ok(plan({ tasks: l, jobs: r.first, since: SINCE }).items.every(i => !i.silent), 'days later somebody is told');
  const moved = l.map(t => t.id === 'xe' ? SR.normTask({ ...t, workDate: '2026-12-23' }) : t); assert.deepEqual(plan({ tasks: moved, jobs: r.first, since: NOW }).items.map(i => i.task_id).sort(), ['e', 's', 'xe'], 'another day or person: it goes out after all');
});
test('on the last day of a range it is not over yet', () => { const l = reel({ workDate: '2026-12-19', span: 3 }), r = plan({ tasks: l, since: '' }); assert.ok(r.first.every(j => j.state === 'first')); });

/* ---------- kept in step ---------- */
test('another person, day or name here: the same task is changed, and only that', () => {
  assert.deepEqual(after(reel({}, { people: [DANA] })).fields, { who: [DANA] }); assert.deepEqual(after(reel({}, { workDate: '2026-12-24' })).fields, { due: '2026-12-24' }); assert.deepEqual(after(reel({ title: 'Ep 2' })).fields, { title: 'Ep 2 · Edit' });
  assert.deepEqual(after(reel({ title: 'Ep 2' }), {}, { title: 'Ep 1 · Edit ✅' }).fields, { title: 'Ep 2 · Edit ✅' }); assert.equal(after(reel(), {}, { title: 'Ep 1 · Edit ✅' }), null);
});
test('changed by hand in Notion: it stays, the page here says who has it, and it is written again only when that very thing changes here', () => {
  const i = after(reel(), {}, { who: [DANA], due: '2026-12-30', title: 'Mine' }); assert.deepEqual([i.kind, i.fields, i.job.who], ['note', {}, [DANA]]); assert.deepEqual(after(reel({}, { workDate: '2026-12-24' }), {}, { who: [DANA], title: 'Mine' }).fields, { due: '2026-12-24' });
});
test('ticked here: Done; unticked: as it was before; it was Done already: in progress, because it is to be done again', () => {
  const l = reel({}, { done: true }), i = after(l, {}, { status: 'In progress' }); assert.deepEqual([i.fields, i.job.base.closed, i.job.base.before], [{ status: 'Done' }, 'done', 'In progress']); const row = { ...i.job };
  assert.equal(after(l, row, { status: 'Done' }), null); assert.deepEqual(after(reel(), row, { status: 'Done' }).fields, { status: 'In progress' });
  const mine = after(l, { status: 'Done' }, { status: 'Done' }); assert.deepEqual([mine.kind, mine.fields], ['note', {}]); assert.deepEqual(after(reel(), mine.job, { status: 'Done' }).fields, { status: 'In progress' }); assert.deepEqual(after(reel(), { ...mine.job, base: { ...mine.job.base, before: 'Not started' } }, { status: 'Done' }).fields, { status: 'Not started' });
});
test('a done step is history: what changes on it afterwards is not written until it is open again', () => { const row = after(reel({}, { done: true })).job, l = reel({ title: 'Ep 9' }, { done: true }); assert.equal(after(l, row, { status: 'Done' }), null); assert.deepEqual(after(reel({ title: 'Ep 9' }), row, { status: 'Done' }).fields, { title: 'Ep 9 · Edit', status: 'Not started' }); });
test('nobody any more, the step gone, or back to Planning: Archive, never deleted; back again: the same task as before', () => {
  for (const l of [reel({}, { people: [] }), reel().filter(t => t.id !== 'e'), reel({ phase: '' })]) { const i = after(l, {}, { status: 'Very Urgent' }); assert.deepEqual([i.kind, i.fields, i.job.base.closed], ['change', { status: 'Archive' }, 'away']); assert.equal(after(l, i.job, { status: 'Archive' }), null); assert.deepEqual(after(reel(), i.job, { status: 'Archive' }).fields, { status: 'Very Urgent' }); }
  const i = after(reel({}, { people: [] })); assert.deepEqual(after(reel({}, { people: [DANA] }), i.job, { status: 'Archive' }).fields, { who: [DANA], status: 'Not started' });
});
test('the content is out although the step was never ticked: Done, or it would stay in somebody\'s list for ever', () => { const l = reel().map(t => t.stage === 'post' ? { ...t, done: true } : t); assert.deepEqual(after(l).fields, { status: 'Done' }); });

/* ---------- done, archived or deleted by somebody in Notion ---------- */
test('marked Done in Notion: noted with the time, nothing is ticked, and the note goes when it is not Done any more', () => {
  const i = after(reel(), {}, { status: 'Done', edited: '2026-12-22T09:00:00.000Z' }); assert.deepEqual([i.kind, i.fields, i.job.status, i.job.finished_at], ['note', {}, 'Done', '2026-12-22T09:00:00.000Z']); assert.equal(after(reel(), i.job, { status: 'Done', edited: '2026-12-22T09:30:00.000Z' }), null, 'the first time counts');
  assert.equal(after(reel(), i.job, { status: 'In progress' }).job.finished_at, null);
});
test('Done or archived in Notion, and now somebody else has to do it: open again for them; for the same person it stays', () => {
  for (const status of ['Done', 'Archive']) { assert.deepEqual(after(reel({}, { people: [DANA] }), { status }, { status }).fields, { who: [DANA], status: 'Not started' }); assert.deepEqual(after(reel({}, { workDate: '2026-12-24' }), { status }, { status }).fields, { due: '2026-12-24' }); }
});
test('deleted in Notion: it stays deleted; for another person the same one is asked back', () => {
  const g = (l, o, gone = { [id(50)]: 'trash' }) => plan({ tasks: l, jobs: [sent(o), shootSent], pages: [shootJob], gone }).items.find(i => i.task_id === 'e') || null; const i = g(reel()); assert.deepEqual([i.kind, i.job.state], ['note', 'gone']); assert.equal(g(reel(), { state: 'gone' }, {}), null);
  assert.equal(g(reel({}, { workDate: '2026-12-24' }), { state: 'gone' }, {}), null); assert.deepEqual([g(reel({}, { people: [DANA] }), { state: 'gone' }, {}).kind], ['again']); assert.equal(g(reel({}, { people: [] }), { state: 'gone' }, {}), null);
  assert.equal(after(reel(), { state: 'gone' }).job.state, 'ok', 'somebody took it out of the trash');
});
test('only pages that matter are asked for one by one', () => {
  const ask = (l, o) => J.toAsk({ tasks: l, jobs: [sent(o)], pages: [], settings: { specialistId: ME } }); assert.deepEqual(ask(reel()), [id(50)]); assert.deepEqual(ask(reel(), { state: 'gone' }), []); assert.deepEqual(ask(reel({}, { done: true }), { base: { ...want(reel()), closed: 'done' } }), []); assert.deepEqual(ask(reel({}, { done: true })), [id(50)]);
});

/* ---------- a new one ---------- */
test('a template that arrives late and writes over it is put right; quiet for two minutes, it is settled', () => {
  const row = { state: 'new' }, i = after(reel(), row, { title: 'SMP Reels Task', who: [], link: [], created: NOW }); assert.deepEqual(i.fields, { title: 'Ep 1 · Edit', who: [BOON], link: [PAGE] }); assert.equal(i.job.state, 'new'); assert.equal(after(reel(), row, { created: NOW }), null, 'too early to say'); assert.equal(after(reel(), row).job.state, 'ok');
  assert.deepEqual(after(reel(), {}, { title: 'SMP Reels Task', who: [] }).fields, { title: 'Ep 1 · Edit', who: [BOON] }, 'also when it was settled already');
});
test('Notion was asked, and nobody knows whether it is there: found by its page, waited for, or asked once more', () => {
  const asked = at => ({ ...sent(), page_id: null, url: null, state: 'asked', who: [], sent_at: null, synced_at: at }), go = (at, pages) => plan({ jobs: [asked(at), shootSent], pages: [shootJob, ...pages] });
  const f = go('2026-12-22T09:59:30.000Z', [job(60, { created: '2026-12-22T09:59:00.000Z', title: 'SMP Reels Task', who: [] })]).items[0]; assert.deepEqual([f.kind, f.job.page_id, f.fields.title], ['change', id(60), 'Ep 1 · Edit']);
  const w = go('2026-12-22T09:59:30.000Z', []); assert.deepEqual([w.items, w.resting], [[], 1]); assert.equal(go('2026-12-22T09:50:00.000Z', []).items[0].kind, 'make'); assert.equal(go(null, []).items[0].kind, 'make', 'Notion said no: nothing can be there');
});

/* ---------- the tasks of the old button ---------- */
const old = (n, o = {}) => job(n, { title: 'Ep 1', created: '2026-12-10T00:00:00.000Z', due: '2026-12-20', ...o });
test('a task of the old button is taken over by the step of the person who has it, the other steps get their own', () => {
  const r = plan({ pages: [old(70)] }), m = Object.fromEntries(r.items.map(i => [i.task_id, i])); assert.deepEqual([m.e.kind, m.e.job.page_id, m.e.fields], ['take', id(70), { title: 'Ep 1 · Edit', due: '2026-12-21/2026-12-27' }]); assert.equal(m.s.kind, 'make'); assert.equal(m.e.job.sent_at, '2026-12-10T00:00:00.000Z');
  assert.equal(plan({ pages: [old(70, { who: [ME] })] }).items.find(i => i.kind === 'take').task_id, 's'); assert.equal(plan({ pages: [old(70, { who: [] })] }).items.find(i => i.kind === 'take').task_id, 'e', 'nobody has it: the main step');
});
test('one that is finished is only taken by the step of the same person, and then nothing is opened again', () => {
  const same = plan({ pages: [old(70, { status: 'Done', title: 'Ep 1 ✅' })] }).items.find(i => i.task_id === 'e'); assert.deepEqual([same.kind, same.fields.status, same.fields.title, !!same.job.finished_at], ['take', undefined, 'Ep 1 · Edit ✅', true]);
  assert.ok(plan({ pages: [old(70, { status: 'Done', who: [DANA] })] }).items.every(i => i.kind === 'make'));
});
test('a task somebody wrote by hand is left alone; one with the name of the content is the old button pressed by mistake', () => {
  const late = { created: '2026-12-21T00:00:00.000Z' }; assert.ok(plan({ pages: [old(70, { ...late, title: 'Buy props' })] }).items.every(i => i.kind === 'make')); assert.ok(plan({ pages: [old(70, late)] }).items.some(i => i.kind === 'take')); assert.ok(plan({ pages: [old(70, { title: 'Christmas' })] }).items.some(i => i.kind === 'take'), 'the content was renamed since');
  assert.ok(plan({ pages: [old(70, { link: [id(902)] })] }).items.every(i => i.kind === 'make'), 'another content\'s'); assert.equal(plan({ tasks: reel({ phase: '' }), pages: [old(70)] }).items.length, 0);
});

/* ---------- after the review ---------- */
test('changed by hand in Notion minutes after it was sent: it stays, also when no quiet sync came in between', () => {
  const o = { state: 'new' }, i = after(reel(), o, { who: [DANA], due: '2026-12-30', created: '2026-12-22T09:57:00.000Z' }); assert.deepEqual([i.fields, i.job.state, i.job.who], [{}, 'ok', [DANA]]); assert.deepEqual(after(reel(), o, { who: [], created: '2026-12-22T09:59:00.000Z' }).fields, { who: [BOON] }, 'within the first moments it is the template');
});
test('archived by somebody in Notion, then Planning and planned again: it stays archived', () => { const i = after(reel({ phase: '' }), { status: 'Archive' }, { status: 'Archive' }), back = after(reel(), i ? i.job : { status: 'Archive' }, { status: 'Archive' }); assert.deepEqual(back ? back.fields : {}, {}); });

/* ---------- a project that is not worked on ---------- */
const OFF = { specialistId: ME, brands: [{ id: 'dc', off: '2026-12-21' }] }, ON = { specialistId: ME, brands: [{ id: 'dc' }] };
test('an inactive project sends nobody a new task, and what is in Notion already stays as it is', () => {
  assert.equal(plan({ settings: ON }).items.filter(i => i.kind === 'make').length, 2); assert.deepEqual(plan({ settings: OFF }).items, []);
  const l = reel(), have = { jobs: [sent({}, l), shootSent], pages: [job(50), shootJob], tasks: l }; assert.deepEqual(plan({ ...have, settings: OFF }).items, []);
  assert.deepEqual(plan({ settings: OFF, since: '' }).first, []); assert.ok(plan({ settings: ON, since: '' }).first.length);
});
test('a task deleted in Notion is not made again for an inactive project', () => {
  const l = reel({}, { people: [DANA] }), given = { tasks: l, jobs: [sent(), shootSent], pages: [shootJob], gone: { [id(50)]: 'deleted' } }; assert.ok(plan({ ...given, settings: ON }).items.some(i => i.kind === 'again')); assert.ok(!plan({ ...given, settings: OFF }).items.some(i => i.kind === 'again'));
});

test('two shoots of one content are two tasks, told apart by their number', () => {
  const l = [...reel({ }, {}).map(t => t.id === 's' ? { ...t, shot: true, shotAt: '2026-12-22T09:00:00Z' } : t), T('s2', { stage: 'shoot', week: 4, workDate: '2026-12-30' })], r = plan({ tasks: l }).items.filter(i => i.kind === 'make');
  assert.deepEqual(r.map(i => [i.task_id, i.title, i.want.due]).filter(x => x[0] !== 'e'), [['s2', 'Ep 1 · Shoot 2', '2026-12-30']]);
});
