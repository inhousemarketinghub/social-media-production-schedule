/* How the sync reads and writes the database over its web address: every row, or an error; and never over someone else's change. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb } from '../supabase/functions/notion-sync/db.js';
import { server } from './fake-rest.mjs';

const db = s => makeDb({ url: 'https://x.supabase.co', key: 'service', fetch: s.fetch }), pad = n => String(n).padStart(5, '0');

test('1,200 tasks: all of them are read, also when rows come and go meanwhile', async () => {
  for (const cap of [1000, 400]) {
    const s = server({ sm_tasks: Array.from({ length: 1200 }, (_, i) => ({ id: 't' + pad(i), content_id: 'c' })), sm_meta: [{ key: 'settings', value: { brands: [] } }], sm_notion_state: [{ id: 1, props: null }] }, cap);
    let once = true; s.during = name => { if (name === 'sm_tasks' && once) { once = false; s.tables.sm_tasks.splice(0, 5); } };
    const w = await db(s).read(), got = new Set(w.rows.map(r => r.id)); assert.ok(s.tables.sm_tasks.every(r => got.has(r.id)), 'nobody is skipped because someone before them was deleted'); assert.equal(w.rows.length, 1200); assert.deepEqual(w.settings, { brands: [] }); assert.equal(w.state.id, 1);
  }
});
test('one part cannot be read: an error, not an empty list', async () => {
  for (const bad of ['sm_tasks', 'sm_notion_links', 'sm_meta', 'sm_notion_people', 'sm_notion_state']) { const s = server({ sm_tasks: [{ id: 'a' }], sm_notion_state: [{ id: 1 }] }); s.fail = (m, name) => name === bad; await assert.rejects(db(s).read(), /database/i, bad); }
  await assert.rejects(db(server({ sm_tasks: [{ id: 'a' }] })).read(), /Notion sync is not set up/);
});
test('a task is written only when nobody changed it since', async () => {
  const s = server({ sm_tasks: [{ id: 'a', title: 'x', updated_at: '2026-12-22T09:00:00.123456+00:00' }] }), d = db(s); assert.equal(await d.patchTask('a', { title: 'y' }, '2026-12-22T09:00:00.123456+00:00'), true); assert.equal(s.tables.sm_tasks[0].title, 'y');
  s.tables.sm_tasks[0].updated_at = 'later'; assert.equal(await d.patchTask('a', { title: 'z' }, '2026-12-22T09:00:00.123456+00:00'), false); assert.equal(s.tables.sm_tasks[0].title, 'y');
});
test('a content is deleted with every stage it has now, and gives them back', async () => {
  const s = server({ sm_tasks: [{ id: 'a', content_id: 'c1' }, { id: 'b', content_id: null }, { id: 'new', content_id: 'c1' }, { id: 'z', content_id: 'c2' }] }); assert.deepEqual((await db(s).deleteContent('c1', ['a', 'b'])).map(r => r.id), ['a', 'b', 'new']); assert.deepEqual(s.tables.sm_tasks.map(r => r.id), ['z']);
});
test('a task that is there already is not written over when a content is brought back', async () => {
  const s = server({ sm_tasks: [{ id: 'a', title: 'now' }] }); await db(s).addTasks([{ id: 'a', title: 'old' }, { id: 'b', title: 'old' }]); assert.deepEqual(s.tables.sm_tasks.map(r => r.title), ['now', 'old']); assert.equal(s.calls.length, 1, 'all of them at once, so never only some');
});
test('links, people, state and the log', async () => {
  const s = server({ sm_notion_links: [{ content_id: 'c1', page_id: 'p', state: 'new' }], sm_notion_state: [{ id: 1 }] }), d = db(s); await d.saveLink({ content_id: 'c1', state: 'ok' }); await d.saveLink({ content_id: 'c2', state: 'new' }); await d.savePeople([{ id: 'u', name: 'Boon', uses: 2 }]); await d.saveState({ last_error: null }); await d.addLog([{ content_id: 'c1', field: 'title', side: 'notion', was: 'a', now: 'b' }]);
  assert.deepEqual(s.tables.sm_notion_links, [{ content_id: 'c1', page_id: 'p', state: 'ok' }, { content_id: 'c2', state: 'new' }]); assert.equal(s.tables.sm_notion_people.length, 1); assert.equal(s.tables.sm_notion_log.length, 1); assert.equal(s.tables.sm_notion_state[0].last_error, null);
});
test('the lock, the way back, and whose turn it is', async () => {
  const s = server(); s.rpc = (name, a) => name === 'sm_notion_lock' ? false : name === 'sm_notion_cron_ok' ? a.key === 'k' : null; const d = db(s); assert.equal(await d.lock(), false); await d.unlock(); assert.equal(await d.cronOk('k'), true); assert.equal(await d.cronOk('x'), false); assert.deepEqual(s.calls.map(c => c.name), ['rpc/sm_notion_lock', 'rpc/sm_notion_unlock', 'rpc/sm_notion_cron_ok', 'rpc/sm_notion_cron_ok']);
});
test('names with quotes and commas in them do not change what is asked', async () => {
  const s = server({ sm_tasks: [] }); await db(s).deleteContent('c"),id.neq.(x', ['a,b']); assert.equal(s.calls[0].q.get('or'), '(content_id.eq."c\\"),id.neq.(x",id.in.("a,b"))');
});
test('the new kind of key is no sign-in token: it goes along as apikey only', async () => {
  for (const [key, bearer] of [['sb_secret_x', undefined], ['eyJold.key', 'Bearer eyJold.key']]) { const s = server(); await makeDb({ url: 'https://x.supabase.co', key, fetch: s.fetch }).lock(); assert.deepEqual([s.calls[0].headers.apikey, s.calls[0].headers.Authorization], [key, bearer]); }
});
test('who is asking: their address and their place on the list, no place when they are not on it, null when not signed in', async () => {
  const s = server({ sm_allowed_users: [{ email: 'a@x.test', role: 'admin' }] }); s.users = { t1: 'A@x.test', t2: 'b@x.test' }; const d = db(s); assert.deepEqual([await d.who('t1'), await d.who('t2'), await d.who('t3')].map(w => w && [w.email.toLowerCase(), w.role]), [['a@x.test', 'admin'], ['b@x.test', ''], null]);
});
test('the service key is not in an error', async () => { const s = server(); s.fail = () => true; await assert.rejects(db(s).lock(), e => !String(e.stack).includes('service')); });
