/* Whole syncs, from reading to writing, with a fake Notion and a fake database: what happens when things break off, change meanwhile or come late. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { runSync } from '../supabase/functions/notion-sync/run.js';
import { makeNotion } from '../supabase/functions/notion-sync/notion.js';
import { fakeNotion, nid, DATA, KEY } from './fake-notion.mjs';
import { fakeDb } from './fake-db.mjs';

const YIWEN = nid(1), BOON = nid(2), DC = '16a7ce8e-74e1-8000-b10e-cfddbe7e1655', T0 = '2026-12-22T09:00:00.000Z';
const settings = { specialistId: YIWEN, brands: [{ id: 'dc', name: 'Dream Crafter' }] }; /* the brand's project comes from the defaults */
const row = (id, cid, o = {}) => ({ id, content_id: cid, month: '2026-12', week: 3, stage: 'post', brand: 'dc', item: 'Reels 1', title: 'Title ' + cid, owner: 'personal', people: [], days: 0, cycle: '2026-12', post_date: null, work_date: null,
  note: '', done: false, done_at: null, shot: false, shot_at: null, updated_at: T0, ...o });
const content = (n, o = {}) => ['shoot', 'edit', 'post'].map((stage, i) => row(`t${n}${stage[0]}`, 'c' + n, { stage, item: 'Reels ' + n, week: stage === 'post' ? 4 : 3, days: i < 2 ? 1 : 0, ...o }));
const many = k => Array.from({ length: k }, (_, i) => content(i + 1)).flat();
const PAGES = /^\/v1\/pages$/, PAGE = /^\/v1\/pages\/./, QUERY = /\/query$/;
const title = v => ({ title: [{ text: { content: v } }] });

function world({ rows = content(1), notion = {}, templates = true, ...o } = {}) {
  const w = fakeNotion(notion), d = fakeDb({ rows, settings, ...o }); let n = 0; d.now = w.now;
  if (templates) ['Reels', 'Post'].forEach(k => w.template(`Mth - ${k} - Topic`, { Topic: title(`Mth - ${k} - Topic`), 'Posting Date': { date: null }, 'Shoot by': { people: [] }, Status: { status: { name: 'Planning' } }, 'Content Pillar': { select: { name: 'Lifestyle' } } }));
  const go = (more = {}) => runSync({ db: d.api, notion: makeNotion({ key: KEY, dataSource: DATA, fetch: w.fetch, sleep: w.sleep, now: w.now, until: more.until ? w.now() + more.until : Infinity }), now: w.now, sleep: w.sleep, uid: () => 'n' + (++n), ...more });
  const page = cid => { const l = [...w.pages.values()].filter(p => w.value(p, 'Schedule ID') === cid); return l[0]; }, later = m => w.sleep(m * 60e3);
  return { w, d, go, page, later, link: cid => d.links.find(l => l.content_id === cid) };
}
/* Synced and settled. */
async function settled(o) { const x = world(o); await x.go(); x.later(5); await x.go(); x.later(5); x.w.calls.length = 0; x.d.log.length = 0; x.d.writes = 0; return x; }
const edit = (x, cid, props) => { const p = x.page(cid); for (const [name, v] of Object.entries(props)) { const type = x.w.schema[name].type; p.values[x.w.schema[name].id] = v[type] && type === 'title' ? v.title.map(y => ({ plain_text: y.text.content })) : v[type]; } p.last_edited_time = new Date(x.w.now()).toISOString(); return p; };

test('sixteen new contents: one page each, and the late template does not win', async () => {
  const x = world({ rows: many(16) }), r = await x.go(); assert.deepEqual([r.ok, r.created, r.problems], [true, 16, []]); assert.equal(x.w.pages.size, 16);
  for (let i = 1; i <= 16; i++) { const p = x.page('c' + i); assert.deepEqual([x.w.value(p, 'Topic'), x.w.value(p, 'Posting Date'), x.w.value(p, 'Shoot by'), x.w.value(p, 'Format'), x.w.value(p, 'Project'), x.w.value(p, 'Content Pillar')], ['Title c' + i, '2026-12-28/2027-01-03', [YIWEN], 'Meta Reels', [DC], 'Lifestyle']); assert.equal(x.link('c' + i).page_id, p.id); }
  assert.equal(x.w.calls.filter(c => c.headers.Authorization !== 'Bearer ' + KEY).length, 0); assert.equal(x.d.state.running_since, null);
});
test('a second sync writes nothing, on either side', async () => {
  const x = await settled({ rows: many(3) }), r = await x.go(); assert.deepEqual([r.created, r.updated, r.pulled], [0, 0, 0]); assert.equal(x.w.count('POST', PAGES) + x.w.count('PATCH', PAGE), 0); assert.ok(x.d.links.every(l => l.state === 'ok')); assert.equal(x.d.writes, 1, 'only how it went');
});
test('one change on each side ends up on both', async () => {
  const x = await settled(); edit(x, 'c1', { Topic: title('Named in Notion'), 'Edit by': { people: [{ id: BOON }] } }); Object.assign(x.d.rows[0], { work_date: '2026-12-24', updated_at: '2026-12-22T10:09:00.000Z' });
  const r = await x.go(); assert.deepEqual([r.updated, r.pulled], [1, 1]); assert.ok(x.d.rows.every(t => t.title === 'Named in Notion')); const e = x.d.rows.find(t => t.stage === 'edit'); assert.deepEqual([e.owner, e.people, e.days], ['outsource', [BOON], 0]); assert.equal(x.w.value(x.page('c1'), 'Shoot Date'), '2026-12-24');
  assert.deepEqual(x.d.log.map(l => [l.content_id, l.field, l.side]).sort(), [['c1', 'editBy', 'schedule'], ['c1', 'shootDate', 'notion'], ['c1', 'title', 'schedule']]);
  assert.deepEqual(x.w.calls.filter(c => c.method === 'PATCH').map(c => Object.keys(c.body.properties)), [['Shoot Date']], 'only what changed is sent');
});
test('only the columns that changed are written to the Schedule', async () => {
  const x = await settled(), seen = []; x.d.before.patchTask = (id, p) => { seen.push([id, Object.keys(p).sort()]); }; edit(x, 'c1', { 'Edit Date': { date: { start: '2026-12-23', end: null } } }); await x.go(); assert.deepEqual(seen, [['t1e', ['updated_at', 'work_date']]]);
});

/* ---------- things that go wrong ---------- */
test('the list of pages breaks off: nothing is written anywhere', async () => {
  const x = await settled({ rows: many(12), notion: { size: 5 } }); edit(x, 'c1', { Topic: title('New') }); const before = JSON.stringify([x.d.rows, x.d.links]); x.w.fault({ path: QUERY, status: 500, skip: 1, times: 9 });
  const r = await x.go(); assert.equal(r.ok, false); assert.equal(JSON.stringify([x.d.rows, x.d.links]), before); assert.equal(x.w.count('PATCH', PAGE), 0); assert.ok(x.d.state.last_error); assert.equal(x.d.state.running_since, null, 'the lock is given back');
});
test('making pages breaks off halfway: the next sync goes on, without a second page for anyone', async () => {
  const x = world({ rows: many(6) }); let k = 0; x.d.before.saveLink = l => { if (l.page_id && ++k === 3) throw new Error('database gone'); }; await x.go(); delete x.d.before.saveLink; x.later(5); await x.go();
  assert.equal(x.w.pages.size, 6); const ids = x.d.links.map(l => l.page_id); assert.equal(new Set(ids).size, 6); assert.ok(ids.every(Boolean)); assert.ok(x.d.links.every(l => !l.error));
});
test('a template that arrives long after the page was settled does not win: name, dates, people and status stay, on both sides', async () => {
  const rows = [...content(1, { shot: true, shot_at: T0 }), ...content(2)]; Object.assign(rows[0], { work_date: '2026-12-23' }); rows.slice(0, 3).forEach(t => { t.post_date = '2026-12-30'; });
  const x = world({ rows, notion: { templateDelay: 7 * 60e3 } }), before = JSON.stringify(x.d.rows.map(t => [t.id, t.title, t.post_date, t.work_date, t.week])); await x.go(); x.later(5); await x.go(); assert.equal(x.link('c1').state, 'ok'); x.later(5); await x.go(); assert.equal(x.w.late.length, 0, 'the template has arrived');
  for (let i = 0; i < 2; i++) { x.later(5); await x.go(); } assert.equal(JSON.stringify(x.d.rows.map(t => [t.id, t.title, t.post_date, t.work_date, t.week])), before); const p = x.page('c1');
  assert.deepEqual([x.w.value(p, 'Topic'), x.w.value(p, 'Posting Date'), x.w.value(p, 'Shoot Date'), x.w.value(p, 'Shoot by'), x.w.value(p, 'Status')], ['Title c1', '2026-12-30', '2026-12-23', [YIWEN], 'Producing']); assert.equal(x.link('c1').state, 'ok'); x.w.calls.length = 0; x.later(5); await x.go(); assert.equal(x.w.count('PATCH', PAGE), 0);
});
test('a real new name in Notion still comes over, also one that starts like the template', async () => { const x = await settled(); edit(x, 'c1', { Topic: title('Mth - Reels - Topic about sofas') }); await x.go(); assert.ok(x.d.rows.every(t => t.title === 'Mth - Reels - Topic about sofas')); });
test('no answer after making a page: the page is found again', async () => {
  const x = world({ rows: many(2) }); x.w.fault({ method: 'POST', path: PAGES, drop: true, after: true }); const r = await x.go(); assert.deepEqual([r.created, r.problems], [2, []]); assert.equal(x.w.pages.size, 2);
});
test('time runs out: the rest is done next time', async () => {
  const x = world({ rows: many(30) }), r = await x.go({ budgetMs: 8000 }); assert.equal(r.ok, true); assert.ok(r.left > 0 && r.created > 0, JSON.stringify(r)); for (let i = 0; i < 6; i++) { x.later(5); await x.go({ budgetMs: 8000 }); } assert.equal(x.w.pages.size, 30);
});
test('one content that fails does not stop the others, and says why', async () => {
  const x = await settled({ rows: many(3) }); [1, 2, 3].forEach(i => x.d.rows.filter(t => t.content_id === 'c' + i).forEach(t => Object.assign(t, { title: 'New ' + i, updated_at: '2026-12-22T10:09:00.000Z' })));
  x.w.fault({ method: 'PATCH', path: new RegExp(x.page('c2').id), status: 400, message: 'Too long', times: 1 }); const r = await x.go(); assert.deepEqual([r.updated, r.problems.map(p => [p.content_id, p.title])], [2, [['c2', 'New 2']]]); assert.match(x.link('c2').error, /Too long/);
  x.later(5); await x.go(); assert.equal(x.w.value(x.page('c2'), 'Topic'), 'New 2'); assert.equal(x.link('c2').error, null);
});
test('someone changes the same card in the middle of a sync: their change stays, and the rest comes next time', async () => {
  const x = await settled(); edit(x, 'c1', { 'Edit Date': { date: { start: '2026-12-23', end: null } } }); let once = true;
  x.d.before.patchTask = id => { if (once) { once = false; Object.assign(x.d.rows.find(t => t.id === id), { note: 'mine', updated_at: '2026-12-22T10:10:05.000Z' }); } };
  const r = await x.go(); assert.equal(r.pulled, 0); assert.deepEqual([x.d.rows[1].note, x.d.rows[1].work_date], ['mine', null]); x.later(5); await x.go(); assert.deepEqual([x.d.rows[1].note, x.d.rows[1].work_date], ['mine', '2026-12-23']);
});
test('a sync is running already: the second one leaves', async () => { const x = world(); x.d.state.running_since = 'now'; const r = await x.go(); assert.deepEqual([r.ok, r.busy], [true, true]); assert.equal(x.w.calls.length, 0); assert.equal(x.d.state.running_since, 'now'); });
test('the key is refused halfway: it stops there and says so, without the key', async () => {
  const x = await settled({ rows: many(4) }); x.d.rows.forEach(t => Object.assign(t, { title: t.title + '!', updated_at: '2026-12-22T10:09:00.000Z' })); x.w.fault({ method: 'PATCH', path: PAGE, status: 401, skip: 1, times: 9 });
  const r = await x.go(); assert.equal(r.ok, false); assert.equal(x.w.count('PATCH', PAGE), 2); assert.match(x.d.state.last_error, /key/); assert.ok(!JSON.stringify([r, x.d.state, x.d.links]).includes(KEY));
});

/* ---------- deleting ---------- */
test('deleted in Notion: gone here, and kept for Restore; out of the trash again: back here', async () => {
  const x = await settled({ rows: many(2) }), p = x.page('c1'); p.in_trash = true; const r = await x.go(); assert.equal(r.deleted, 1); assert.deepEqual(x.d.rows.map(t => t.content_id), ['c2', 'c2', 'c2']); assert.deepEqual([x.link('c1').state, x.link('c1').saved_rows.length], ['trashed', 3]);
  p.in_trash = false; x.later(5); await x.go(); assert.deepEqual([x.d.rows.length, x.link('c1').state, x.link('c1').saved_rows], [6, 'ok', null]); x.later(5); x.w.calls.length = 0; await x.go(); assert.equal(x.w.count('PATCH', PAGE), 0);
});
test('changed here at the very moment it is deleted: the changed version is the one that is kept', async () => {
  const x = await settled({ rows: many(2) }); x.page('c1').in_trash = true; x.d.before.deleteContent = () => { x.d.rows[0].note = 'last words'; }; await x.go(); assert.equal(x.link('c1').saved_rows.find(t => t.id === 't1s').note, 'last words');
});
test('it breaks off in the middle of a delete: nothing is lost, and the next sync finishes it', async () => {
  for (const name of ['deleteContent', 'saveLink']) {
    const x = await settled({ rows: many(2) }); x.page('c1').in_trash = true; let k = 0; x.d.before[name] = () => { if (name === 'deleteContent' || ++k === 2) throw new Error('database gone'); }; await x.go(); delete x.d.before[name]; assert.equal(x.link('c1').saved_rows.length, 3);
    x.later(5); await x.go(); assert.deepEqual([x.link('c1').state, x.link('c1').trashed_by, x.link('c1').saved_rows.length, x.d.rows.length], ['trashed', 'notion', 3, 3], name); assert.equal(x.page('c1').in_trash, true);
  }
});
test('deleted here: the page goes to the trash; undone: it comes back', async () => {
  const x = await settled({ rows: many(2) }), mine = x.d.rows.filter(t => t.content_id === 'c1'); x.d.rows = x.d.rows.filter(t => t.content_id !== 'c1'); const p = x.page('c1'); await x.go(); assert.deepEqual([p.in_trash, x.link('c1').state, x.link('c1').trashed_by, x.link('c1').saved_rows.length], [true, 'trashed', 'schedule', 3]);
  x.d.rows.push(...mine); x.later(5); const r = await x.go(); assert.equal(r.restored, 1); assert.deepEqual([p.in_trash, x.link('c1').state], [false, 'ok']); assert.equal(x.w.pages.size, 2);
});
test('it is back here before the page was trashed: the page stays', async () => {
  const x = await settled({ rows: many(2) }), mine = x.d.rows.filter(t => t.content_id === 'c1'); x.d.rows = x.d.rows.filter(t => t.content_id !== 'c1'); x.d.before.rowsOf = () => { if (x.d.rows.length === 3) x.d.rows.push(...mine); }; await x.go(); assert.equal(x.page('c1').in_trash, false); assert.equal(x.link('c1').state, 'ok');
});
test('six deleted in Notion at once: nothing goes until someone chooses, for each one', async () => {
  const x = await settled({ rows: many(8) }); for (let i = 1; i <= 6; i++) x.page('c' + i).in_trash = true; let r = await x.go(); assert.equal(r.held.length, 6); assert.equal(x.d.rows.length, 24); assert.deepEqual(x.d.state.summary.held.sort(), ['c1', 'c2', 'c3', 'c4', 'c5', 'c6']);
  x.later(5); r = await x.go({ action: 'confirm-deletes', contentIds: ['c1', 'c2'] }); assert.equal(r.deleted, 2); assert.equal(x.d.rows.length, 18); r = await x.go({ action: 'restore', contentIds: ['c3'] }); assert.equal(x.page('c3').in_trash, false);
  x.later(5); r = await x.go(); assert.deepEqual([r.held.sort(), x.d.rows.length], [['c4', 'c5', 'c6'], 18], 'three left for later stay');
});
test('Restore from the list: tasks and page come back', async () => {
  const x = await settled({ rows: many(2) }), p = x.page('c1'); p.in_trash = true; await x.go(); x.later(5); const r = await x.go({ action: 'restore', contentIds: ['c1'] }); assert.deepEqual([r.restored, p.in_trash, x.d.rows.length, x.link('c1').state], [1, false, 6, 'ok']);
});
/* A content comes back as a whole or stays in Recently deleted. Its saved tasks are only let go when every one of them is here. */
const stages = (x, cid) => x.d.rows.filter(t => t.content_id === cid).map(t => t.stage).sort().join(' '), ALL3 = 'edit post shoot';
const whole = (x, cid, why) => { const p = x.page(cid); assert.deepEqual([stages(x, cid), x.link(cid).state, x.link(cid).saved_rows, p.in_trash], [ALL3, 'ok', null, false], why); assert.deepEqual([x.w.value(p, 'Posting Date'), x.w.value(p, 'Edit by')], ['2026-12-28/2027-01-03', [YIWEN]], why); };
const twice = async x => { for (let i = 0; i < 2; i++) { x.later(5); await x.go(); } };
const failing = (x, at) => { let k = 0; x.d.before.addTasks = () => { if (++k === at) throw new Error('database gone'); }; };
test('Restore breaks off, whatever was written by then: the next one brings back every stage', async () => {
  for (const here of [[], ['t1s'], ['t1p'], ['t1s', 't1e']]) {
    const x = await settled({ rows: many(2) }), p = x.page('c1'), mine = structuredClone(x.d.rows.filter(t => t.content_id === 'c1')); p.in_trash = true; await x.go(); x.later(5);
    failing(x, 1); await x.go({ action: 'restore', contentIds: ['c1'] }); x.d.before = {}; assert.equal(x.link('c1').saved_rows.length, 3); x.d.rows.push(...mine.filter(t => here.includes(t.id)));
    x.later(5); await x.go({ action: 'restore', contentIds: ['c1'] }); await twice(x); whole(x, 'c1', 'already here: ' + here);
  }
});
test('put back from the Notion trash and it breaks off: every stage comes back, and Notion keeps its dates and people', async () => {
  for (const here of [[], ['t1s'], ['t1p']]) {
    const x = await settled({ rows: many(2) }), p = x.page('c1'), mine = structuredClone(x.d.rows.filter(t => t.content_id === 'c1')); p.in_trash = true; await x.go(); p.in_trash = false; x.later(5);
    failing(x, 1); await x.go(); x.d.before = {}; x.d.rows.push(...mine.filter(t => here.includes(t.id))); await twice(x); whole(x, 'c1', 'already here: ' + here);
  }
});
test('one stage deleted here, then the page in Notion, then the first is undone: the others come back too', async () => {
  const x = await settled({ rows: many(2) }), shoot = structuredClone(x.d.rows.find(t => t.id === 't1s')); x.d.rows = x.d.rows.filter(t => t.id !== 't1s'); await x.go(); x.later(5); x.page('c1').in_trash = true; await x.go(); assert.equal(stages(x, 'c1'), '');
  x.d.rows.push({ ...shoot, updated_at: new Date(x.w.now()).toISOString() }); await twice(x); whole(x, 'c1');
});
test('a page that slept saves one card of a content deleted meanwhile: the whole content is back, with that change', async () => {
  const x = await settled({ rows: many(2) }), e = structuredClone(x.d.rows.find(t => t.id === 't1e')); x.page('c1').in_trash = true; await x.go(); x.later(5); x.d.rows.push({ ...e, done: true, updated_at: new Date(x.w.now()).toISOString() }); await twice(x); whole(x, 'c1'); assert.equal(x.d.rows.find(t => t.id === 't1e').done, true);
});
test('a content that comes back is written in one go, so that never only some stages are there', async () => { const x = await settled({ rows: many(2) }); x.page('c1').in_trash = true; await x.go(); x.later(5); const seen = []; x.d.before.addTasks = l => { seen.push(l.length); }; await x.go({ action: 'restore', contentIds: ['c1'] }); assert.deepEqual(seen, [3]); });
test('the delete did not happen and the page is back: what was set aside for it is let go', async () => {
  const x = await settled({ rows: many(2) }), p = x.page('c1'); p.in_trash = true; x.d.before.deleteContent = () => { throw new Error('database gone'); }; await x.go(); x.d.before = {}; assert.equal(x.link('c1').saved_rows.length, 3); p.in_trash = false; await twice(x); whole(x, 'c1'); assert.equal(x.link('c1').trashed_by, null);
});
test('someone changes another shoot of the same day during a Restore: nothing is let go, the next one finishes it', async () => {
  const day = { work_date: '2026-12-23' }, rows = many(2); rows.filter(t => t.stage === 'shoot').forEach(t => Object.assign(t, day, { days: 2 })); const x = await settled({ rows }); x.page('c1').in_trash = true; await x.go(); x.later(5);
  Object.assign(x.d.rows.find(t => t.id === 't2s'), { days: 1, updated_at: '2026-12-22T10:09:00.000Z' }); let once = true; x.d.before.patchTask = id => { if (once) { once = false; x.d.rows.find(t => t.id === id).updated_at = '2026-12-22T10:10:05.000Z'; } };
  await x.go({ action: 'restore', contentIds: ['c1'] }); assert.equal(once, false, 'the other shoot had to change'); assert.equal(x.link('c1').saved_rows && x.link('c1').saved_rows.length, 3); await x.go({ action: 'restore', contentIds: ['c1'] }); await twice(x); whole(x, 'c1');
});
test('deleted here and undone within the minute, while the list still shows the page: tasks and page both stay', async () => {
  const x = await settled({ rows: many(2) }), mine = structuredClone(x.d.rows.filter(t => t.content_id === 'c1')), p = x.page('c1'); x.d.rows = x.d.rows.filter(t => t.content_id !== 'c1'); await x.go(); assert.equal(p.in_trash, true);
  x.d.rows.push(...mine); p.slow = true; await x.w.sleep(8000); await x.go(); p.slow = false; await twice(x); whole(x, 'c1');
});
test('a delete breaks off and the page is taken out of the trash before the next sync: back as it last was', async () => {
  const x = await settled({ rows: many(2) }), p = x.page('c1'); x.d.rows[0].note = 'last words'; p.in_trash = true; let k = 0; x.d.before.saveLink = () => { if (++k === 2) throw new Error('database gone'); }; await x.go(); x.d.before = {}; assert.equal(stages(x, 'c1'), '');
  p.in_trash = false; await twice(x); whole(x, 'c1'); assert.equal(x.d.rows.find(t => t.id === 't1s').note, 'last words');
});
test('the sync may see no page at all any more: nothing is deleted, and it says why', async () => {
  const x = await settled({ rows: many(7) }); x.w.pages.forEach(p => { p.unseen = p.hidden = true; }); const r = await x.go(); assert.equal(r.deleted, 0); assert.equal(x.d.rows.length, 21); assert.ok(x.d.links.every(l => l.state === 'lost' && l.error)); assert.equal(x.w.count('POST', PAGES), 0, 'no new pages either');
  x.w.pages.forEach(p => { p.unseen = p.hidden = false; }); x.later(5); await x.go(); assert.ok(x.d.links.every(l => l.state === 'ok' && !l.error));
});

test('shoot days: whoever joins a day, or comes back to one, leaves its total open for everybody', async () => {
  const day = { work_date: '2026-12-23' }, days = x => x.d.rows.filter(t => t.stage === 'shoot').map(t => Number(t.days)), rows = [...content(1), ...content(2).filter(t => t.stage !== 'shoot')]; Object.assign(rows[0], day, { days: 1 });
  const x = await settled({ rows }); edit(x, 'c2', { 'Shoot Date': { date: { start: '2026-12-23', end: null } } }); assert.equal((await x.go()).resting, 1, 'a new stage waits until nobody is at the page any more'); await x.later(2); await x.go(); assert.deepEqual(days(x), [0, 0]);
  const two = many(2); two.filter(t => t.stage === 'shoot').forEach(t => Object.assign(t, day, { days: 2 })); const y = await settled({ rows: two }); y.page('c1').in_trash = true; await y.go(); y.page('c1').in_trash = false; await twice(y); assert.deepEqual(days(y), [0, 0]);
});

/* ---------- contents that have no page ---------- */
const plain = () => [...content(1), row('t9e', 'c9', { stage: 'edit', item: 'Reels 9', days: 1 }), row('t9s', 'c9', { stage: 'shoot', item: 'Reels 9', days: 1 })];
test('a content without a Posting stage has no page, but once deleted it can be brought back too', async () => {
  const x = await settled({ rows: plain() }); assert.equal(x.w.pages.size, 1); assert.deepEqual([x.link('c9').page_id, x.link('c9').state, x.link('c9').error], [null, 'ok', null]); await x.go(); assert.equal(x.d.writes, 1, 'nothing changed: only how it went'); x.d.rows.find(t => t.id === 't9e').note = 'last words'; x.later(5); await x.go();
  const mine = structuredClone(x.d.rows.filter(t => t.content_id === 'c9')); x.d.rows = x.d.rows.filter(t => t.content_id !== 'c9'); x.later(5); x.w.calls.length = 0; await x.go(); const l = x.link('c9'); assert.deepEqual([l.state, l.trashed_by, l.saved_rows.map(t => t.id).sort(), l.saved_rows.find(t => t.id === 't9e').note], ['trashed', 'schedule', ['t9e', 't9s'], 'last words']); assert.ok(l.trashed_at); assert.equal(x.w.count('PATCH', PAGE) + x.w.count('POST', PAGES), 0);
  x.d.rows.push(mine[0]); x.later(5); await x.go(); assert.deepEqual([stages(x, 'c9'), x.link('c9').state, x.link('c9').saved_rows], ['edit shoot', 'ok', null], 'back as a whole'); assert.equal(x.w.pages.size, 1);
});
test('it gets a Posting stage later: then it gets its page', async () => { const x = await settled({ rows: plain() }); x.d.rows.push(row('t9p', 'c9', { item: 'Reels 9', week: 4 })); await x.go(); await twice(x); assert.equal(x.w.pages.size, 2); assert.equal(x.link('c9').page_id, x.page('c9').id); assert.equal(x.link('c9').state, 'ok'); });
test('its page could not be made, and it is deleted: it can be brought back, and one stage brings all', async () => {
  const x = await settled({ rows: many(1) }); x.d.rows.push(...content(3)); x.w.fault({ method: 'POST', path: PAGES, status: 400, message: 'No', times: 1 }); await x.go(); assert.match(x.link('c3').error, /No/); const post = structuredClone(x.d.rows.find(t => t.id === 't3p')); x.d.rows = x.d.rows.filter(t => t.content_id !== 'c3'); x.later(5); await x.go();
  assert.deepEqual([x.link('c3').state, x.link('c3').saved_rows.length, x.link('c3').error, x.w.pages.size], ['trashed', 3, null, 1]); x.d.rows.push(post); await twice(x); await twice(x); whole(x, 'c3');
});

/* ---------- looking first, and people ---------- */
test('dry: the list of what would happen, and nothing written', async () => {
  const x = world({ rows: many(2) }), before = JSON.stringify(x.d.state), r = await x.go({ action: 'dry' }); assert.deepEqual(r.plan.map(i => [i.kind, i.title]), [['create', 'Title c1'], ['create', 'Title c2']]); assert.equal(x.d.writes, 0); assert.equal(x.w.pages.size, 0); assert.equal(JSON.stringify(x.d.state), before);
});
test('the names of the brands\' projects come along, once a day, and a project that cannot be seen does no harm', async () => {
  const x = world(), P = DC, asked = () => x.w.count('GET', new RegExp(DC.replace(/-/g, '-?'))); x.w.make({ Topic: title('Dream Crafter HQ') }, { id: P, data: nid(500) }); await x.go(); assert.deepEqual(Object.values(x.d.state.projects).map(p => p.name), ['Dream Crafter HQ']); assert.deepEqual(Object.keys(x.d.state.projects), [DC.replace(/-/g, '')]);
  x.w.calls.length = 0; x.later(5); await x.go(); assert.equal(asked(), 0); x.later(25 * 60); await x.go(); assert.equal(asked(), 1);
  const y = world(), r = await y.go(); assert.equal(r.ok, true); assert.deepEqual(Object.values(y.d.state.projects).map(p => p.name), ['']);
});
test('people: names from the pages and the members, never an email address', async () => {
  const x = world(); x.w.make({ Topic: title('old'), 'Production Team': { people: [{ id: BOON }] } }); x.w.users[0].person = { email: 'someone@example.com' }; await x.go(); assert.deepEqual(x.d.people.map(p => [p.name, p.uses]).sort(), [['Boon', 1], ['yiwen', 1]]); assert.ok(!JSON.stringify(x.d).includes('@')); assert.deepEqual(Object.keys(x.d.people[0]).sort(), ['id', 'name', 'uses']);
});

/* ---------- found by the check before the launch ---------- */
const change = (x, id, o) => Object.assign(x.d.rows.find(r => r.id === id), { ...o, updated_at: new Date(x.w.now()).toISOString() });
test('deleted in the Schedule: what was changed after the last sync comes back too', async () => {
  const x = await settled({ rows: many(2) }); change(x, 't1e', { note: 'last words', work_date: '2026-12-24' }); x.d.rows.push(row('new', 'c1', { stage: 'design', note: 'added late' })); x.later(1); x.d.remove('t1s', 't1e', 't1p', 'new'); await x.go();
  const l = x.link('c1'); assert.equal(l.state, 'trashed'); assert.deepEqual(l.saved_rows.map(r => [r.id, r.note]).sort(), [['new', 'added late'], ['t1e', 'last words'], ['t1p', ''], ['t1s', '']]); assert.equal(l.saved_rows.find(r => r.id === 't1e').work_date, '2026-12-24');
});
test('the same for a content without a page, and when the page was in the trash already', async () => {
  const x = await settled({ rows: [...many(2), row('solo', 'c9', { stage: 'pre', item: 'Meeting' })] }); change(x, 'solo', { note: 'late' }); change(x, 't1e', { note: 'late' }); x.d.remove('solo', 't1s', 't1e', 't1p'); x.page('c1').in_trash = true; await x.go();
  assert.equal(x.link('c9').saved_rows[0].note, 'late'); assert.equal(x.link('c1').saved_rows.find(r => r.id === 't1e').note, 'late');
});
test('a step deleted long before the content does not come back with it', async () => { const x = await settled({ rows: many(2) }); x.d.remove('t1e'); await x.go(); x.later(5); x.d.remove('t1s', 't1p'); await x.go(); assert.deepEqual(x.link('c1').saved_rows.map(r => r.id).sort(), ['t1p', 't1s']); });
test('deleted in Notion while somebody writes, and the sync dies before it could note that down: nothing is lost', async () => {
  const x = await settled({ rows: many(2) }); x.page('c1').in_trash = true; let k = 0; x.d.before.deleteContent = () => { change(x, 't1e', { note: 'last words' }); x.d.rows.push(row('new', 'c1', { stage: 'design' })); }; x.d.before.saveLink = () => { if (++k >= 2) throw new Error('database gone'); };
  await x.go(); x.d.before = {}; x.later(5); await x.go(); const l = x.link('c1'); assert.equal(l.saved_rows.length, 4); assert.equal(l.saved_rows.find(r => r.id === 't1e').note, 'last words');
});
test('many were deleted in Notion and are put back, but one of them fails: it keeps waiting and is not deleted here', async () => {
  const x = await settled({ rows: many(8) }), ids = [1, 2, 3, 4, 5, 6].map(i => 'c' + i); ids.forEach(c => { x.page(c).in_trash = true; }); let r = await x.go(); assert.equal(r.held.length, 6); x.later(5);
  x.w.fault({ method: 'PATCH', path: new RegExp(x.page('c6').id), status: 503, times: 99 }); r = await x.go({ action: 'restore', contentIds: ids }); assert.deepEqual([r.restored, r.held], [5, ['c6']]); assert.deepEqual(x.d.state.summary.held, ['c6']);
  x.w.faults.length = 0; x.later(5); r = await x.go(); assert.deepEqual([r.deleted, r.held], [0, ['c6']]); assert.equal(x.d.rows.length, 24); x.later(5); r = await x.go({ action: 'restore', contentIds: ['c6'] }); assert.deepEqual([r.restored, r.held], [1, []]);
});
test('somebody types on the page between reading and writing: that is not written over, the next sync decides', async () => {
  const x = await settled(); change(x, 't1p', { title: 'From here' }); x.d.rows.filter(r => r.id !== 't1p').forEach(r => { r.title = 'From here'; }); let once = 0; const f = x.w.fetch; x.w.fetch = async (u, o) => { const a = await f(u, o); if (/\/query/.test(String(u)) && !once++) edit(x, 'c1', { Topic: title('Typed just now') }); return a; };
  x.later(2); await x.go(); assert.equal(x.w.value(x.page('c1'), 'Topic'), 'Typed just now'); x.later(2); await x.go(); assert.ok(x.d.rows.every(r => r.title === 'Typed just now'), 'the later change wins, on both sides');
});
test('the page was made but the database could not note it: what was changed here meanwhile is not taken back', async () => {
  const x = world({ templates: false }); let bad = false; x.d.before.saveLink = l => { if (l.page_id) bad = true; if (bad) throw new Error('database gone'); }; await x.go(); assert.equal(x.w.pages.size, 1); x.d.before = {}; x.later(5); x.d.rows.forEach(r => change(x, r.id, { title: 'Renamed here' })); await x.go(); x.later(5); await x.go();
  assert.equal(x.w.pages.size, 1); assert.ok(x.d.rows.every(r => r.title === 'Renamed here'), x.d.rows[0].title); assert.equal(x.w.value(x.page('c1'), 'Topic'), 'Renamed here');
});
test('nobody knows whether the page was made: it is not made again at once, but looked for a while later', async () => {
  const x = world({ rows: many(2) }); x.w.fault({ method: 'POST', path: PAGES, drop: true, after: true }); const hide = () => { const p = x.page('c1'); if (p) p.hidden = x.w.now() < Date.parse(p.created_time) + 20e3; }, f = x.w.fetch; x.w.fetch = async (u, i) => { hide(); return f(u, i); };
  await x.go(); assert.equal([...x.w.pages.values()].filter(p => x.w.value(p, 'Schedule ID') === 'c1').length, 1); await x.go(); x.later(5); await x.go(); assert.equal(x.w.pages.size, 2); assert.equal(x.link('c1').page_id, x.page('c1').id);
});
test('moved to another calendar and deleted there: the content stays here', async () => { const x = await settled({ rows: many(2) }), p = x.page('c1'); p.data = nid(77); p.in_trash = true; const r = await x.go(); assert.equal(r.deleted, 0); assert.equal(x.d.rows.length, 6); assert.match(x.link('c1').error, /moved out/); });

test('moved under an ordinary page and deleted there: the content stays here', async () => { const x = await settled({ rows: many(2) }), p = x.page('c1'); p.under = nid(78); p.in_trash = true; const r = await x.go(); assert.equal(r.deleted, 0); assert.equal(x.d.rows.length, 6); assert.match(x.link('c1').error, /moved out/); });
test('one of those to be put back cannot be found: it says so, and when it turns up in the trash later it is asked about, not deleted here', async () => {
  const x = await settled({ rows: many(8) }), ids = [1, 2, 3, 4, 5, 6].map(i => 'c' + i); ids.forEach(c => { x.page(c).in_trash = true; }); await x.go(); x.later(5); const p = x.page('c6'); p.unseen = p.hidden = true;
  let r = await x.go({ action: 'restore', contentIds: ids }); assert.deepEqual([r.restored, r.held, r.lost], [5, [], ['c6']]); x.later(5); p.unseen = p.hidden = false; p.in_trash = true; r = await x.go(); assert.deepEqual([r.deleted, r.held], [0, ['c6']]); assert.equal(x.d.rows.length, 24);
  x.later(5); r = await x.go({ action: 'confirm-deletes', contentIds: ['c6'] }); assert.deepEqual([r.deleted, r.held], [1, []]); assert.equal(x.d.rows.length, 21);
});
test('deleted for good in the very moment it is put back: that one is named too', async () => {
  const x = await settled({ rows: many(8) }), ids = [1, 2, 3, 4, 5, 6].map(i => 'c' + i); ids.forEach(c => { x.page(c).in_trash = true; }); await x.go(); x.later(5); x.w.fault({ method: 'PATCH', path: new RegExp(x.page('c6').id), status: 404, times: 9 });
  const r = await x.go({ action: 'restore', contentIds: ids }); assert.deepEqual([r.restored, r.held, r.lost], [5, [], ['c6']]);
});
test('somebody sets the hour on the page between reading and writing: the day from here does not take it away', async () => {
  const x = await settled(); edit(x, 'c1', { 'Shoot Date': { date: { start: '2026-12-24T10:00:00.000+08:00', end: null } } }); await x.go(); x.later(5); await x.go(); x.later(5); change(x, 't1s', { work_date: '2026-12-25' });
  let once = 0; const f = x.w.fetch; x.w.fetch = async (u, o) => { const a = await f(u, o); if (/\/query/.test(String(u)) && !once++) edit(x, 'c1', { 'Shoot Date': { date: { start: '2026-12-24T15:00:00.000+08:00', end: null } } }); return a; };
  await x.go(); assert.match(JSON.stringify(x.w.value(x.page('c1'), 'Shoot Date')), /15:00/); x.later(5); change(x, 't1s', { work_date: '2026-12-25' }); await x.go(); assert.match(JSON.stringify(x.w.value(x.page('c1'), 'Shoot Date')), /2026-12-25T15:00/);
});
test('brought back here, changed, and deleted again before the next sync: Restore has the last version', async () => {
  const x = await settled({ rows: [...many(2), row('solo', 'c9', { stage: 'pre', item: 'Meeting' })] }), all = ['solo', 't1s', 't1e', 't1p'], was = x.d.rows.filter(r => all.includes(r.id)).map(r => ({ ...r })); x.d.remove(...all); await x.go(); x.later(5); await x.go(); x.later(5);
  x.d.rows.push(...was.map(r => ({ ...r }))); change(x, 't1e', { note: 'second time' }); change(x, 'solo', { note: 'second time' }); x.d.remove(...all); await x.go(); assert.equal(x.link('c1').saved_rows.find(r => r.id === 't1e').note, 'second time'); assert.equal(x.link('c9').saved_rows[0].note, 'second time');
  assert.equal(x.link('c1').state, 'trashed'); x.d.writes = 0; x.later(5); await x.go(); x.w.calls.length = 0; const n = x.d.writes; x.later(5); await x.go(); assert.equal(x.w.count('PATCH', PAGE), 0); assert.ok(x.d.writes - n <= n + 1, 'and then it is quiet');
});

/* ---------- made in Notion, Status and Format ---------- */
const newPage = (x, more = {}) => x.w.make({ Topic: title('From Notion'), 'Posting Date': { date: { start: '2027-01-06' } }, Project: { relation: [{ id: DC }] }, Format: { select: { name: 'Meta Reels' } }, ...more });
test('a page made in Notion is a content here after a moment, once, and from then on both sides are one', async () => {
  const x = await settled({ state: { pages_since: '2026-12-22T09:30:00.000Z' } }), p = newPage(x); let r = await x.go(); assert.deepEqual([r.pulled, r.resting], [0, 1]); x.later(3); r = await x.go(); assert.deepEqual([r.pulled, r.problems], [1, []]);
  const cid = x.w.value(p, 'Schedule ID'), mine = () => x.d.rows.filter(t => t.content_id === cid); assert.deepEqual(mine().map(t => t.stage).sort(), ['edit', 'post', 'shoot']); assert.equal(x.link(cid).page_id, p.id); assert.equal(x.w.pages.size, 2);
  x.w.calls.length = 0; x.later(3); r = await x.go(); assert.deepEqual([r.pulled, r.updated, x.w.count('PATCH', PAGE)], [0, 0, 0]); edit(x, cid, { Status: { status: { name: 'Done Planning' } } }); await x.go(); assert.ok(mine().every(t => t.phase === 'planned' && t.planned_at)); assert.equal(mine().length, 3);
});
test('it breaks off right after the steps are written: the next sync finishes it, without a second page or second steps', async () => {
  const x = await settled({ state: { pages_since: '2026-12-22T09:30:00.000Z' } }), p = newPage(x); x.later(3); x.w.fault({ method: 'PATCH', path: PAGE, status: 400, message: 'No', times: 1 }); let r = await x.go(); assert.equal(r.problems.length, 1); assert.equal(r.problems[0].title, 'From Notion');
  x.later(3); await x.go(); x.later(3); await x.go(); const cid = x.w.value(p, 'Schedule ID'); assert.equal(x.d.rows.filter(t => t.content_id === cid).length, 3); assert.equal(x.w.pages.size, 2); assert.equal(x.link(cid).page_id, p.id); assert.equal(x.link(cid).error, null);
});
test('without a moment to count from no page comes in', async () => { const x = await settled(); newPage(x); x.later(5); const r = await x.go(); assert.equal(r.pulled, 0); assert.equal(x.d.rows.length, 3); });
test('Done Production in Notion and back: the steps are as they were', async () => {
  const x = await settled(), set = async name => { edit(x, 'c1', { Status: { status: { name } } }); x.later(3); await x.go(); return x.d.rows.map(t => t.done || t.shot); }; assert.deepEqual(await set('Done Production'), [true, true, false]); assert.deepEqual(await set('Producing'), [false, false, false]);
  assert.equal(x.w.value(x.page('c1'), 'Status'), 'Producing'); x.later(3); x.w.calls.length = 0; await x.go(); assert.equal(x.w.count('PATCH', PAGE), 0); assert.deepEqual(await set('Planning'), [false, false, false]); assert.ok(x.d.rows.every(t => !t.phase));
});

test('pictures of people: kept when the database has a place for them, renewed when they change, and gone when Notion has none', async () => {
  const x = await settled({ people: [{ id: BOON, name: 'Boon', uses: 0, avatar: '' }] }), pic = v => { x.w.users[0].avatar_url = v; }, mine = () => x.d.people.find(p => p.id === YIWEN).avatar; pic('https://pics.example/1.png'); await x.go(); assert.equal(mine(), 'https://pics.example/1.png'); pic('https://pics.example/2.png'); await x.go(); assert.equal(mine(), 'https://pics.example/2.png'); x.d.writes = 0; await x.go(); assert.equal(x.d.writes, 1, 'the same picture is not written again'); pic(null); await x.go(); assert.equal(mine(), '');
  const old = await settled({ people: [{ id: BOON, name: 'Boon', uses: 0 }] }); old.w.users[0].avatar_url = 'https://pics.example/1.png'; assert.equal((await old.go()).ok, true); assert.ok(old.d.people.every(p => !('avatar' in p)), 'a database from before');
});
