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
  const w = fakeNotion(), d = fakeDb({ rows: [...content(1), ...content(2)], settings: { specialistId: nid(1), brands: [{ id: 'dc', name: 'Dream Crafter' }] } }); let n = 0; d.now = w.now;
  const x = { w, d, at: {}, page: cid => [...w.pages.values()].find(p => w.value(p, 'Schedule ID') === cid), title: id => d.rows.find(r => r.id === id).title };
  const notion = sleep => makeNotion({ key: x.key || KEY, dataSource: DATA, fetch: w.fetch, sleep, now: w.now }), uid = () => 'n' + (++n);
  x.type = (cid, text) => { const p = x.page(cid); p.values[w.schema.Topic.id] = [{ type: 'text', plain_text: text }]; p.last_edited_time = stamp(x); };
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
  const x = await world(); await x.go(); assert.equal(x.d.runs, 0); assert.equal(x.d.writes, 0); assert.ok(x.at.took >= 55 && x.at.took < 62, x.at.took + ' s'); assert.ok(x.w.calls.length >= 15 && x.w.calls.length <= 30, x.w.calls.length + ' questions to Notion'); assert.ok(x.w.calls.every(c => /query$/.test(c.path)));
});
test('a name changed in Notion is here within ten seconds', async () => { const x = await world(); await x.go([[10, () => x.type('c1', 'New name')]], () => x.title('t1p') === 'New name'); assert.ok(x.at.done < 10, x.at.done + ' s'); assert.equal(x.title('t1s'), 'New name'); assert.ok(x.d.runs <= 2, x.d.runs + ' syncs'); });
test('a change here is in Notion within ten seconds, and does not wait for a second look', async () => { const x = await world(); await x.go([[10, () => ['t1s', 't1e', 't1p'].forEach(id => x.move(id, { title: 'From here' }))]], () => x.w.value(x.page('c1'), 'Topic') === 'From here'); assert.ok(x.at.done < 10, x.at.done + ' s'); assert.ok(x.d.runs <= 2, x.d.runs + ' syncs'); });
test('while somebody is typing in Notion it waits until they stop, so half a name is never taken', async () => {
  const x = await world(); await x.go(['N', 'New', 'New na', 'New name'].map((t, i) => [10 + i * 2, () => x.type('c1', t)]), () => x.title('t1p') === 'New name'); assert.ok(x.at.done < 10, x.at.done + ' s'); assert.deepEqual(x.d.log.filter(l => l.field === 'title').map(l => l.now), ['New name']);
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
