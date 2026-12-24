/* The look every few seconds: how soon a change on one side is on the other, and that nothing is asked or written for nothing. Time is not real, see fake-notion.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { runSync } from '../supabase/functions/notion-sync/run.js';
import { watch } from '../supabase/functions/notion-sync/watch.js';
import { makeNotion } from '../supabase/functions/notion-sync/notion.js';
import { fakeNotion, nid, DATA, KEY } from './fake-notion.mjs';
import { fakeDb } from './fake-db.mjs';

const row = (id, cid, o = {}) => ({ id, content_id: cid, month: '2026-12', week: 3, stage: 'post', brand: 'dc', item: 'Reels 1', title: 'Title ' + cid, owner: 'personal', people: [], days: 0, cycle: '2026-12', post_date: null, work_date: null, note: '', done: false, done_at: null, shot: false, shot_at: null, updated_at: '2026-12-22T09:00:00.000Z', ...o });
const content = n => ['shoot', 'edit', 'post'].map((stage, i) => row(`t${n}${stage[0]}`, 'c' + n, { stage, item: 'Reels ' + n, week: stage === 'post' ? 4 : 3, days: i < 2 ? 1 : 0 }));
const stamp = x => new Date(x.w.now()).toISOString();

/* Two contents, synced and settled, and already looked at once. go(plan) looks for a minute; plan: [[after so many seconds, what happens]]. */
async function world(o = {}) {
  const w = fakeNotion(), d = fakeDb({ rows: o.rows || [...content(1), ...content(2)], settings: { specialistId: nid(1), brands: [{ id: 'dc', name: 'Dream Crafter' }] } }); let n = 0; d.now = w.now;
  const x = { w, d, at: {}, page: cid => [...w.pages.values()].find(p => w.value(p, 'Schedule ID') === cid), title: id => d.rows.find(r => r.id === id).title };
  const notion = sleep => makeNotion({ key: x.key || KEY, dataSource: DATA, fetch: w.fetch, sleep, now: w.now }), uid = () => 'n' + (++n);
  x.type = (cid, text) => { const p = x.page(cid); p.values[w.schema.Topic.id] = [{ type: 'text', plain_text: text }]; p.last_edited_time = stamp(x); };
  x.set = (cid, name, value) => { const p = x.page(cid); p.values[w.schema[name].id] = value; p.last_edited_time = stamp(x); };
  x.minutes = async (n, plan, until) => { let at = null; for (let i = 0; i < n; i++) { await x.go(i ? [] : plan, until); if (at === null && x.at.done !== undefined) at = i * 60 + x.at.done; } return at; };
  x.move = (id, more) => Object.assign(d.rows.find(r => r.id === id), more, { updated_at: stamp(x) });
  /* until: what is waited for; at.done is how many seconds after the last event it came true. */
  x.go = async (plan = [], until) => {
    const began = w.now(), left = [...plan]; let last = began; x.at = {}; w.calls.length = 0; d.runs = 0; d.writes = 0;
    const tick = () => { while (left.length && w.now() - began >= left[0][0] * 1000) { left.shift()[1](); last = w.now(); } if (until && !left.length && x.at.done === undefined && until()) x.at.done = (w.now() - last) / 1000; }, sleep = async ms => { for (let t = ms; t > 0; t -= 250) { await w.sleep(Math.min(250, t)); tick(); } };
    const r = await watch({ db: d.api, notion: notion(sleep), now: w.now, sleep, uid }); tick(); x.at.took = (w.now() - began) / 1000; return r;
  };
  for (const wait of [5, 5]) { await runSync({ db: d.api, notion: notion(w.sleep), now: w.now, sleep: w.sleep, uid }); await w.sleep(wait * 60e3); }
  if (!o.fresh) { await x.go(); await x.go(); d.log.length = 0; } return x;
}

test('nothing changes: a look every few seconds for a minute, no sync and nothing written', async () => {
  const x = await world(); await x.go(); assert.equal(x.d.runs, 0); assert.equal(x.d.writes, 0); assert.ok(x.at.took >= 55 && x.at.took < 62, x.at.took + ' s'); assert.ok(x.w.calls.length >= 40 && x.w.calls.length <= 90, x.w.calls.length + ' questions to Notion'); assert.ok(x.w.calls.every(c => c.method === 'GET' || /query$/.test(c.path)));
});
test('a name changed in Notion is here within six seconds', async () => { const x = await world(); await x.go([[10, () => x.type('c1', 'New name')]], () => x.title('t1p') === 'New name'); assert.ok(x.at.done < 6, x.at.done + ' s'); assert.equal(x.title('t1s'), 'New name'); assert.ok(x.d.runs <= 2, x.d.runs + ' syncs'); });
test('a change here is in Notion within four seconds, and does not wait for a second look', async () => { const x = await world(); await x.go([[10, () => ['t1s', 't1e', 't1p'].forEach(id => x.move(id, { title: 'From here' }))]], () => x.w.value(x.page('c1'), 'Topic') === 'From here'); assert.ok(x.at.done < 4, x.at.done + ' s'); assert.equal(x.d.runs, 1, 'what the sync wrote itself is not taken for another change'); });
test('while somebody is typing in Notion it waits until they stop, so half a name is never taken', async () => {
  const x = await world(); await x.go(['N', 'New', 'New na', 'New name'].map((t, i) => [10 + i, () => x.type('c1', t)]), () => x.title('t1p') === 'New name'); assert.ok(x.at.done < 10, x.at.done + ' s'); assert.deepEqual(x.d.log.filter(l => l.field === 'title').map(l => l.now), ['New name']);
});
test('somebody who does not stop typing does not hold it up for long', async () => { const x = await world(); let first = 0; await x.go(Array.from({ length: 20 }, (_, i) => [5 + i * 2, () => { x.type('c1', 'Name ' + i); if (!first && x.title('t1p') !== 'Title c1') first = i * 2; }])); assert.ok(first > 0 && first <= 26, first + ' s'); });
test('a change between two rounds is not lost', async () => { const x = await world(); x.type('c2', 'In between'); await x.w.sleep(20000); await x.go([], () => x.title('t2p') === 'In between'); assert.ok(x.at.done < 10, x.at.done + ' s'); x.move('t1p', { note: 'Hello' }); await x.w.sleep(3000); await x.go(); assert.ok(x.d.runs >= 1); });
test('a page deleted in Notion is gone here within a minute', async () => { const x = await world(); await x.go([[5, () => { x.page('c2').in_trash = true; }]], () => !x.d.rows.some(r => r.content_id === 'c2')); assert.ok(x.at.done < 45, x.at.done + ' s'); assert.ok(x.d.rows.some(r => r.content_id === 'c1')); });
test('writing inside a page, which the Schedule does not show, does not start one sync after the other', async () => { const x = await world(); await x.go(Array.from({ length: 20 }, (_, i) => [2 + i * 2, () => { x.page('c1').last_edited_time = stamp(x); }])); assert.ok(x.d.runs <= 1, x.d.runs + ' syncs'); });
test('another sync is running: the change is not ticked off, and comes through once that one is done', async () => { const x = await world(); x.d.state.running_since = 'now'; await x.go([[5, () => x.type('c1', 'New name')], [20, () => { x.d.state.running_since = null; }]], () => x.title('t1p') === 'New name'); assert.ok(x.at.done < 10, x.at.done + ' s'); });
test('both sides are compared in full every five minutes all the same', async () => { const x = await world(); await x.w.sleep(5 * 60e3); await x.go(); assert.equal(x.d.runs, 1); });
test('the very first time, nothing is known yet: it syncs and goes on looking', async () => { const x = await world({ fresh: true }); await x.go([[30, () => x.type('c1', 'New name')]], () => x.title('t1p') === 'New name'); assert.ok(x.at.done < 10, x.at.done + ' s'); });
test('switched off meanwhile: it stops', async () => { const x = await world(); await x.go([[10, () => { x.d.state.enabled = false; }]]); assert.ok(x.at.took < 15, x.at.took + ' s'); });
test('the key does not work any more: one try a minute, and the reason is kept', async () => { const x = await world(); x.move('t1p', { note: 'Hello' }); x.w.fault({ status: 401, times: 99, path: /data_sources\/[^/]*$/ }); await x.go(); assert.equal(x.d.runs, 1); assert.ok(x.at.took < 15); assert.match(x.d.state.last_error, /key/); x.w.faults.length = 0; await x.go(); assert.equal(x.d.state.last_error, null, 'and tried again the minute after'); });

/* ---------- somebody is not finished yet ---------- */
test('a name that is being typed anew: the old one is not put back while the field is empty, and is after a while', async () => {
  const x = await world(), name = () => x.w.value(x.page('c1'), 'Topic'); let after = null; await x.go([[5, () => x.type('c1', '')], [25, () => { after = name(); x.type('c1', 'New name'); }]], () => x.title('t1p') === 'New name'); assert.equal(after, ''); assert.ok(x.at.done < 10, x.at.done + ' s'); assert.equal(name(), 'New name');
  const y = await world(), back = await y.minutes(4, [[5, () => y.type('c1', '')]], () => y.w.value(y.page('c1'), 'Topic') === 'Title c1'); assert.ok(back > 25 && back < 150, back + ' s'); assert.equal(y.title('t1p'), 'Title c1');
});
test('a date set by mistake and cleared again leaves no new stage behind; one that stays makes the stage', async () => {
  const day = { start: '2026-12-24', end: null }, stages = x => x.d.rows.filter(r => r.content_id === 'c1').map(r => r.stage).sort().join(), post = [{ ...content(1)[2], item: 'Post 1' }, ...content(2)];
  const x = await world({ rows: post }); await x.minutes(3, [[5, () => x.set('c1', 'Edit Date', day)], [15, () => x.set('c1', 'Edit Date', null)]]); assert.equal(stages(x), 'post'); assert.equal(x.w.value(x.page('c1'), 'Edit Date'), null);
  const y = await world({ rows: post }), came = await y.minutes(4, [[5, () => y.set('c1', 'Edit Date', day)]], () => stages(y) === 'edit,post'); assert.ok(came !== null && came < 150, came + ' s');
});
test('a date that is cleared to pick another one: nothing is written into it meanwhile', async () => {
  const x = await world(); let after = ''; await x.go([[5, () => x.set('c1', 'Shoot Date', null)], [25, () => { after = x.w.value(x.page('c1'), 'Shoot Date'); x.set('c1', 'Shoot Date', { start: '2026-12-23', end: null }); }]], () => x.d.rows.find(r => r.id === 't1s').work_date === '2026-12-23'); assert.equal(after, null); assert.ok(x.at.done < 10, x.at.done + ' s');
});
test('many pages deleted one after the other are still many: after five it asks first', async () => {
  const rows = Array.from({ length: 12 }, (_, i) => content(i + 1)).flat(), x = await world({ rows }), pages = Array.from({ length: 12 }, (_, i) => x.page('c' + (i + 1))); await x.minutes(4, pages.slice(0, 7).map((p, i) => [2 + i * 8, () => { p.in_trash = true; }])); for (const p of pages.slice(7)) { p.in_trash = true; await x.go(); }
  const left = new Set(x.d.rows.map(r => r.content_id)).size; assert.ok(left >= 7, left + ' left'); assert.ok(x.d.state.summary.held.length >= 6, x.d.state.summary.held.length + ' asked about');
});
test('taken out of the trash again right after it was gone here: back within two minutes', async () => {
  const x = await world(), p = x.page('c2'); let done = false; const came = await x.minutes(4, [[2, () => { p.in_trash = true; }], [50, () => { done = !x.d.rows.some(r => r.content_id === 'c2'); p.in_trash = false; p.last_edited_time = stamp(x); }]], () => x.d.rows.filter(r => r.content_id === 'c2').length === 3); assert.equal(done, true); assert.ok(came !== null && came < 160, came + ' s');
});

/* ---------- the look itself goes wrong ---------- */
test('the look is refused: the reason is kept, and once a minute it is tried again', async () => { const x = await world(); x.w.fault({ status: 401, times: 99 }); await x.go(); assert.match(x.d.state.last_error, /key/); assert.ok(x.at.took < 15); x.w.faults.length = 0; await x.go(); assert.equal(x.d.state.last_error, null); });
test('a field gets another name in Notion: the sync learns it and goes on', async () => {
  const x = await world(), f = x.w.schema.Batch; delete x.w.schema.Batch; f.name = 'Month'; x.w.schema.Month = f; x.w.fault({ status: 400, times: 99, path: /query$/, asks: /filter_properties=Batch/ }); await x.go([[10, () => x.type('c1', 'New name')]], () => x.title('t1p') === 'New name'); assert.ok(x.at.done < 10, x.at.done + ' s');
});
test('the list of Notion is behind: what was just written there is not taken for a change by somebody', async () => {
  const x = await world(), p = x.page('c1'), names = []; x.w.behind = 6000; await x.go([[5, () => ['t1s', 't1e', 't1p'].forEach(id => x.move(id, { title: 'One' }))], [9, () => x.move('t1p', { note: 'a' })], [13, () => x.move('t1p', { note: 'b' })]], () => { if (names.at(-1) !== x.title('t1p')) names.push(x.title('t1p')); return false; });
  assert.deepEqual(names, ['One']); assert.equal(x.w.value(p, 'Topic'), 'One');
});

/* ---------- as fast as it goes ---------- */
test('a day chosen in Notion does not wait for a second look, only a name does', async () => { const x = await world(); await x.go([[10, () => x.set('c1', 'Shoot Date', { start: '2026-12-23', end: null })]], () => x.d.rows.find(r => r.id === 't1s').work_date === '2026-12-23'); assert.ok(x.at.done < 4, x.at.done + ' s'); });
test('one change reads one page again, not the whole calendar', async () => {
  const x = await world(); let from = 0; await x.go([[20, () => { from = x.w.calls.length; ['t1s', 't1e', 't1p'].forEach(id => x.move(id, { title: 'One' })); }]], () => x.w.value(x.page('c1'), 'Topic') === 'One'); assert.ok(x.at.done < 4, x.at.done + ' s');
  const l = x.w.calls.slice(from).map(c => c.method + ' ' + c.path.replace(/[0-9a-f-]{32,36}/g, '#')); assert.equal(l.filter(c => c === 'GET /data_sources/#').length + l.filter(c => /users|templates/.test(c)).length, 0, l.join()); assert.equal(l.filter(c => c.startsWith('PATCH')).length, 1);
});
test('ten changes within one minute all arrive, none waits for the next minute', async () => {
  const x = await world(), late = []; await x.go(Array.from({ length: 10 }, (_, i) => [4 + i * 5, () => { if (i) late.push(x.w.value(x.page('c1'), 'Topic') === 'Name ' + (i - 1)); ['t1s', 't1e', 't1p'].forEach(id => x.move(id, { title: 'Name ' + i })); }]), () => x.w.value(x.page('c1'), 'Topic') === 'Name 9'); assert.deepEqual(late, Array(9).fill(true)); assert.ok(x.at.done < 5, x.at.done + ' s');
});
test('a new stage from Notion is there soon after the day was chosen', async () => {
  const x = await world({ rows: [{ ...content(1)[2], item: 'Post 1' }, ...content(2)] }), came = await x.minutes(2, [[5, () => x.set('c1', 'Edit Date', { start: '2026-12-24', end: null })]], () => x.d.rows.some(r => r.content_id === 'c1' && r.stage === 'edit')); assert.ok(came !== null && came >= 8 && came < 20, came + ' s');
});
test('a page deleted in Notion is gone here within fifteen seconds', async () => { const x = await world(), p = x.page('c2'); await x.go([[10, () => { p.in_trash = true; }]], () => !x.d.rows.some(r => r.content_id === 'c2')); assert.ok(x.at.done < 15, x.at.done + ' s'); });
test('a new content has its page within a few seconds, filled in again after the template came', async () => {
  const x = await world(), at = () => x.page('c3'); await x.go([[10, () => x.d.rows.push(...content(3).map(r => ({ ...r, updated_at: stamp(x) })))]], () => !!at()); assert.ok(x.at.done < 6, x.at.done + ' s'); await x.go(); assert.equal([...x.w.pages.values()].filter(p => x.w.value(p, 'Schedule ID') === 'c3').length, 1); assert.equal(x.w.value(at(), 'Topic'), 'Title c3');
});
test('at night it looks less often', async () => { const x = await world(); await x.w.sleep(((23 + 24 - (new Date(x.w.now()).getUTCHours() + 8) % 24) % 24) * 3600e3 + 600e3); await x.go(); await x.go(); assert.ok(x.w.calls.length < 30, x.w.calls.length + ' questions'); });
test('a page made in Notion is here within a quarter of a minute after somebody stopped filling it in', async () => {
  const x = await world(); x.d.state.pages_since = '2026-12-22T09:30:00.000Z'; let p; const ready = () => x.d.rows.some(r => r.title === 'Made there');
  await x.go([[5, () => { p = x.w.make({ Topic: { title: [{ text: { content: 'Made there' } }] } }); }], [15, () => { p.values[x.w.schema['Posting Date'].id] = { start: '2027-01-06', end: null }; p.values[x.w.schema.Project.id] = [{ id: '16a7ce8e74e18000b10ecfddbe7e1655' }]; p.values[x.w.schema.Format.id] = { name: 'Meta Reels' }; p.last_edited_time = stamp(x); }]], ready);
  assert.ok(x.at.done <= 15, x.at.done + ' s'); assert.ok(x.w.value(p, 'Schedule ID')); assert.equal(x.d.rows.filter(r => r.title === 'Made there').length, 3);
});
