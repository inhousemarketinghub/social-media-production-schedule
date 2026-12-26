/* The door of the cloud function: who may ask for what, from where, and what happens when the sync is off or already running. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { makeDoor } from '../supabase/functions/notion-sync/door.js';
import { server, claudeToken } from './fake-rest.mjs';
import { fakeNotion, DATA, KEY } from './fake-notion.mjs';

const SITE = 'https://inhousemarketinghub.github.io', T0 = '2026-12-22T09:00:00.000Z';
const task = (id, stage) => ({ id, content_id: 'c1', month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: 'Hello', owner: 'personal', people: [], days: 1, cycle: '2026-12', post_date: null, work_date: null, note: '', done: false, done_at: null, shot: false, shot_at: null, updated_at: T0 });
const three = () => [task('a', 'shoot'), task('b', 'edit'), task('c', 'post')];
function world({ state = {}, rows = three(), env = {} } = {}) {
  const s = server({ sm_tasks: rows, sm_meta: [{ key: 'settings', value: { specialistId: '1a1a1a1a-0000-4000-8000-000000000001', brands: [{ id: 'dc', name: 'Dream Crafter' }] } }], sm_allowed_users: ['admin', 'editor', 'viewer'].map(role => ({ email: role + '@x.test', role })), sm_notion_state: [{ id: 1, enabled: true, data_source_id: DATA, props: null, summary: null, ...state }] }), n = fakeNotion(); let locked = false;
  s.users = { admin: 'admin@x.test', editor: 'Editor@x.test', viewer: 'viewer@x.test', other: 'other@x.test' }; s.rpc = (name, a) => { if (name === 'sm_notion_cron_ok') return a.key === 'word'; if (name === 'sm_notion_lock') return s.locked || locked ? false : (locked = true); locked = false; return null; };
  const secrets = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', NOTION_KEY: KEY, ...env };
  const later = [], door = makeDoor({ later: p => later.push(p), env: secrets, fetch: (u, i) => String(u).startsWith('https://api.notion.com') ? n.fetch(u, i) : s.fetch(u, i), sleep: n.sleep, now: n.now });
  const ask = async (who, body = { action: 'run' }, o = {}) => { const r = await door(new Request('https://x.supabase.co/functions/v1/notion-sync', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: 'Bearer ' + who } : {}), ...o.headers }, body: typeof body === 'string' ? body : JSON.stringify(body), ...o.init })); const text = await r.text(); return { status: r.status, headers: r.headers, text, data: text ? JSON.parse(text) : null }; };
  return { s, n, door, ask, later };
}

test('not signed in, or with something that is no sign-in: 401, and Notion is not asked', async () => {
  const x = world(); for (const who of [null, 'nonsense', 'sb_publishable_x']) assert.equal((await x.ask(who)).status, 401); assert.equal(x.n.calls.length, 0); assert.ok(!x.s.calls.some(c => c.name.startsWith('sm_notion') || c.name === 'sm_tasks'));
});
test('a guest is not on the list of members: found by asking for each person the calendar names', async () => {
  const x = world(), id = n => `1a1a1a1a-0000-4000-8000-${String(n).padStart(12, '0')}`, u = (n, email, guest) => ({ object: 'user', id: id(n), name: 'N' + n, type: 'person', person: { email }, guest }), who = async w => { await x.n.sleep(1000); const r = await x.ask(w, { action: 'me' }); return [r.status, r.data]; }, asked = () => x.n.calls.splice(0).map(c => c.path.replace(/^\/v1/, ''));
  x.n.users = [u(1, 'boss@x.test'), u(2, 'someone@x.test', true), u(3, 'Editor@x.test', true), u(4, 'admin@x.test', true), u(5, 'viewer@x.test')]; x.s.tables.sm_notion_people = [{ id: id(1), name: 'N1', uses: 9 }, { id: id(2), name: 'N2', uses: 1 }, { id: id(3), name: 'N3', uses: 7 }, { id: id(9), name: 'Left', uses: 8 }];
  assert.deepEqual(await who('editor'), [200, { ok: true, person: id(3), linked: false }]); assert.deepEqual(asked(), ['/users', '/users/' + id(9), '/users/' + id(3)], 'the most used first, members not again, somebody who left is no reason to stop');
  assert.deepEqual(await who('viewer'), [200, { ok: true, person: id(5), linked: false }]); assert.deepEqual(asked(), ['/users'], 'a member: nobody else is asked for');
  assert.deepEqual(await who('admin'), [200, { ok: true, person: '', linked: false }], 'a guest no page names cannot be found'); assert.ok(x.s.calls.every(c => c.method === 'GET' || c.name.startsWith('rpc/') || c.name === 'sm_who'), 'nothing is written but who they are');
});
test('a linked Notion account says who somebody is, whatever address they sign in with; only the calendar decides who is found', async () => {
  const x = world(), id = n => `1a1a1a1a-0000-4000-8000-${String(n).padStart(12, '0')}`, u = (n, email) => ({ object: 'user', id: id(n), name: 'N' + n, type: 'person', person: { email } }), me = async () => { await x.n.sleep(1000); return (await x.ask('viewer', { action: 'me' })).data; }, asked = () => x.n.calls.splice(0).map(c => c.path.replace(/^\/v1/, ''));
  const link = (sub, email) => { x.s.users.viewer = { email: 'viewer@x.test', user_metadata: { sub: id(1) }, identities: [{ provider: 'google', identity_data: { sub: '77', email: 'viewer@x.test' } }, { provider: 'notion', identity_data: { sub, email } }] }; };
  x.n.users = [u(1, 'boss@x.test'), u(2, 'viewer@x.test'), u(3, 'guest@x.test')]; x.s.tables.sm_notion_people = [{ id: id(3), name: 'N3', uses: 7 }, { id: id(1), name: 'N1', uses: 2 }];
  assert.deepEqual(await me(), { ok: true, person: id(2), linked: false }, 'not linked: by the address, as before'); asked();
  link(id(3).replace(/-/g, '').toUpperCase(), 'other@else.test'); assert.deepEqual(await me(), { ok: true, person: id(3), linked: true }); assert.deepEqual(asked(), [], 'already on a page: Notion is not asked');
  link(id(8), 'BOSS@x.test'); assert.deepEqual(await me(), { ok: true, person: id(1), linked: true }, 'another number for the same person: found by the address Notion gave');
  link(id(8), 'nobody@x.test'); assert.deepEqual(await me(), { ok: true, person: '', linked: true }, 'linked, but on no page: not somebody else who shares the sign-in address');
  assert.deepEqual(asked().slice(-1), ['/users/' + id(8)], 'Notion is asked whether the linked account is a person of this workspace');
  link(id(2), 'else@else.test'); assert.deepEqual(await me(), { ok: true, person: id(2), linked: true }, 'a person of the workspace no page has named yet: the link is enough'); assert.deepEqual(x.s.tables.sm_notion_people.find(p => p.id === id(2)), { id: id(2), name: 'N2', uses: 0, updated_at: x.s.tables.sm_notion_people.find(p => p.id === id(2)).updated_at });
  x.n.users.push({ object: 'user', id: id(6), name: 'Robot', type: 'bot', bot: {} }); link(id(6), 'bot@else.test'); assert.equal((await me()).person, '', 'a robot is nobody');
});
test('a sign-in that Claude holds opens nothing here, not even for the admin; nor does one that was taken off the list', async () => {
  const x = world(), t = claudeToken('admin'); x.s.users[t] = 'admin@x.test'; for (const action of ['run', 'dry', 'me']) assert.equal((await x.ask(t, { action })).status, 403, action);
  x.s.tables.sm_allowed_users.find(u => u.role === 'editor').role = 'off'; for (const action of ['run', 'me']) assert.equal((await x.ask('editor', { action })).status, 403, action); assert.equal(x.n.calls.length, 0);
});
test('someone who may only look, or is not on the list: 403', async () => { const x = world(); for (const who of ['viewer', 'other']) for (const action of ['run', 'dry', 'restore', 'confirm-deletes']) assert.equal((await x.ask(who, { action })).status, 403, who + action); assert.equal(x.n.calls.length, 0); });
test('an editor may sync, but the list of what would happen is for the admin', async () => {
  const x = world(); assert.equal((await x.ask('editor', { action: 'dry' })).status, 403); const d = await x.ask('admin', { action: 'dry' }); assert.deepEqual([d.status, d.data.ok, d.data.plan.map(i => i.kind)], [200, true, ['create']]); assert.equal(x.n.pages.size, 0);
  const r = await x.ask('editor'); assert.deepEqual([r.status, r.data.ok, r.data.created], [200, true, 1]); assert.equal(x.n.pages.size, 1);
});
test('the timer brings its own word; a wrong one is 401; it can only sync', async () => {
  const x = world(), t = (key, body) => x.ask(null, body, { headers: { 'x-cron-key': key } }); assert.equal((await t('wrong')).status, 401); assert.equal((await t('')).status, 401); assert.equal((await t('word')).data.created, 1); assert.deepEqual([(await t('word', { action: 'dry' })).status, (await t('word', { action: 'confirm-deletes', contentIds: ['c1'] })).status], [403, 403]);
});
test('the first sync can be quiet: Notion tells nobody that they were put on a page; only the admin may ask for that, and every other sync is as usual', async () => {
  const writes = x => x.n.calls.filter(c => (c.method === 'POST' && c.path === '/v1/pages') || c.method === 'PATCH'), x = world(); assert.equal((await x.ask('admin', { action: 'run', quiet: true })).data.created, 1);
  assert.ok(writes(x).length > 0); writes(x).forEach(c => assert.deepEqual(c.body.notifications, { mode: 'silent' }, c.method + ' ' + c.path));
  x.s.tables.sm_tasks.forEach(t => { t.title = 'Another name'; t.updated_at = '2026-12-22T11:00:00.000Z'; }); x.n.calls.length = 0; assert.equal((await x.ask('admin', { action: 'run', quiet: true })).data.updated, 1); assert.deepEqual(writes(x).map(c => c.body.notifications), [{ mode: 'silent' }]);
  const y = world(); await y.ask('admin', { action: 'run' }); assert.ok(writes(y).length > 0); writes(y).forEach(c => assert.equal('notifications' in c.body, false));
  for (const [who, body] of [['editor', { action: 'run', quiet: true }], ['admin', { action: 'restore', contentIds: ['c1'], quiet: true }], ['admin', { action: 'run', quiet: 'yes' }]]) { const z = world(), r = await z.ask(who, body); assert.equal(r.status, 403, JSON.stringify(body)); assert.equal(writes(z).length, 0); }
});
test('the timer starts a look at both sides: it gets its answer at once, and the look goes on by itself; nobody else may start one', async () => {
  const x = world(), t = () => x.ask(null, { action: 'watch' }, { headers: { 'x-cron-key': 'word' } }), rpc = x.s.rpc; let looks = 0; x.s.rpc = (name, a) => name === 'sm_notion_look' ? (++looks > 3 ? null : 'as it was') : rpc(name, a);
  for (const who of ['admin', 'editor', 'viewer']) assert.equal((await x.ask(who, { action: 'watch' })).status, 403, who); assert.equal(x.later.length, 0);
  const r = await t(); assert.deepEqual([r.status, r.data], [200, { ok: true, watching: true }]); assert.equal(x.later.length, 1); await x.later[0]; assert.equal(looks, 4); assert.equal(x.n.pages.size, 1);
  x.s.fail = (m, name) => name === 'rpc/sm_notion_look'; await t(); await x.later[1]; x.s.fail = null; /* a look that goes wrong ends quietly */
  x.s.tables.sm_notion_state[0].enabled = false; assert.deepEqual((await t()).data, { ok: true, off: true }); assert.equal(x.later.length, 2);
});
test('switched off: nobody syncs, neither the timer nor a person; only the admin may look what would happen', async () => {
  const x = world({ state: { enabled: false } }), off = [await x.ask(null, undefined, { headers: { 'x-cron-key': 'word' } }), await x.ask('admin'), await x.ask('editor', { action: 'restore', contentIds: ['c1'] })]; assert.ok(off.every(r => r.status === 200 && r.data.off === true && r.data.ok === true)); assert.equal(x.n.calls.length, 0); assert.ok(x.s.calls.every(c => c.method === 'GET' || c.name.startsWith('rpc/sm_notion_cron'))); assert.equal((await x.ask('admin', { action: 'dry' })).data.ok, true);
});
test('who am I in Notion: found by the address of the sign-in, for everyone on the list, and only the id comes back', async () => {
  const x = world(), me = (id, email, type = 'person') => ({ object: 'user', id, name: 'N', type, person: email ? { email } : {} }), who = async w => { const r = await x.ask(w, { action: 'me' }); return [r.status, r.data]; };
  x.n.users = [me('1a1a1a1a-0000-4000-8000-000000000001', 'EDITOR@x.test'), me('1A1A1A1A000040008000000000000002', 'viewer@x.test'), me('1a1a1a1a-0000-4000-8000-000000000003', '')];
  assert.deepEqual(await who('editor'), [200, { ok: true, person: '1a1a1a1a-0000-4000-8000-000000000001', linked: false }]); assert.deepEqual(await who('viewer'), [200, { ok: true, person: '1a1a1a1a-0000-4000-8000-000000000002', linked: false }]); assert.deepEqual(await who('admin'), [200, { ok: true, person: '', linked: false }]);
  assert.equal((await x.ask('other', { action: 'me' })).status, 403); assert.equal((await x.ask(null, { action: 'me' })).status, 401); assert.equal((await x.ask(null, { action: 'me' }, { headers: { 'x-cron-key': 'word' } })).status, 403);
  assert.ok(x.s.calls.every(c => c.method === 'GET' || c.name.startsWith('rpc/') || c.name === 'sm_who'), 'nothing is written but who they are'); assert.ok(x.n.calls.every(c => /\/users/.test(c.path)), 'only the list of members is read');
});
test('who am I, when Notion does not say addresses, or the sync is off', async () => {
  const x = world(); assert.deepEqual((await x.ask('editor', { action: 'me' })).data, { ok: true, person: '', linked: false }); x.n.fault({ path: /users/, status: 403 }); assert.deepEqual((await x.ask('editor', { action: 'me' })).data, { ok: true, person: '', linked: false });
  const off = world({ state: { enabled: false } }); assert.deepEqual((await off.ask('viewer', { action: 'me' })).data, { ok: true, off: true }); assert.equal(off.n.calls.length, 0);
});
test('a sync is running: busy', async () => { const x = world(); x.s.locked = true; const r = await x.ask('editor'); assert.deepEqual([r.status, r.data.ok, r.data.busy], [200, true, true]); });
test('only our own page may ask from a browser, and only it may read the answer', async () => {
  const x = world(); for (const o of [SITE, 'http://127.0.0.1:8765', 'http://localhost:3000']) { const r = await x.ask('editor', undefined, { headers: { Origin: o } }); assert.deepEqual([r.status, r.headers.get('access-control-allow-origin'), r.headers.get('vary')], [200, o, 'Origin']); }
  for (const o of ['https://evil.example', SITE + '.evil.example', 'http://localhost.evil.example', 'http://inhousemarketinghub.github.io', 'null']) { const r = await x.ask('editor', undefined, { headers: { Origin: o } }); assert.deepEqual([r.status, r.headers.get('access-control-allow-origin')], [403, null], o); }
  const p = await x.door(new Request('https://x.supabase.co/functions/v1/notion-sync', { method: 'OPTIONS', headers: { Origin: SITE } })); assert.equal(p.status, 204); const allowed = p.headers.get('access-control-allow-headers'); ['authorization', 'apikey', 'content-type', 'x-client-info'].forEach(h => assert.ok(allowed.includes(h), h)); assert.ok(!allowed.includes('x-cron-key'));
});
test('nonsense is refused before anything is read', async () => {
  const x = world(); for (const b of ['', 'x', '[]', 'null', { action: 'delete-all' }, {}, { action: 'constructor' }, { action: 'restore' }, { action: 'restore', contentIds: 'c1' }, { action: 'restore', contentIds: [1] }, { action: 'confirm-deletes', contentIds: Array(501).fill('c') }]) assert.equal((await x.ask('admin', b)).status, 400, JSON.stringify(b).slice(0, 60));
  const r = await x.door(new Request('https://x.supabase.co/functions/v1/notion-sync', { headers: { Authorization: 'Bearer admin' } })); assert.equal(r.status, 405); assert.equal(x.n.calls.length, 0);
});
test('no key or no calendar yet: it says which, and keeps it where the page can show it', async () => {
  const a = world({ env: { NOTION_KEY: '' } }), r = await a.ask('editor'); assert.equal(r.data.ok, false); assert.match(r.data.error, /key/i); assert.match(a.s.tables.sm_notion_state[0].last_error, /key/i); const b = await world({ state: { data_source_id: null } }).ask('editor'); assert.equal(b.data.ok, false); assert.match(b.data.error, /calendar/i);
});
test('a key with a line end or spaces around it still works', async () => { const r = await world({ env: { NOTION_KEY: ' ' + KEY + '\n' } }).ask('editor'); assert.equal(r.data.ok, true, r.text); });
test('the database is away: a plain error, without keys', async () => { const x = world(); x.s.fail = (m, name) => name === 'sm_notion_state'; const r = await x.ask('editor'); assert.equal(r.status, 500); assert.equal(r.data.ok, false); assert.ok(!r.text.includes('sb_secret') && !r.text.includes(KEY)); });
test('the old kind of database key works while there is no new one', async () => { const x = world({ env: { SUPABASE_SECRET_KEYS: '', SUPABASE_SERVICE_ROLE_KEY: 'eyJold' } }); assert.equal((await x.ask('editor')).data.ok, true); assert.ok(x.s.calls.every(c => c.headers.apikey === 'eyJold'));
  const y = world({ env: { SUPABASE_SERVICE_ROLE_KEY: 'eyJold' } }); await y.ask('editor'); assert.ok(y.s.calls.every(c => c.headers.apikey === 'sb_secret_x'), 'the new one comes first'); });

/* The real thing: index.ts in Deno, as Supabase runs it, with both sides played by small local servers. */
const deno = ['deno', '/opt/homebrew/bin/deno'].find(p => spawnSync(p, ['--version']).status === 0);
test('it runs in Deno', { skip: !deno && 'Deno is not installed', timeout: 40000 }, async t => {
  const x = world(), wrap = f => new Promise(res => { const h = createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; const a = await f('http://local' + q.url, { method: q.method, headers: { ...q.headers, Authorization: q.headers.authorization, Prefer: q.headers.prefer, 'Notion-Version': q.headers['notion-version'] }, ...(b ? { body: b } : {}) }); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(await a.text()); }).listen(0, '127.0.0.1', () => res(h)); });
  const db = await wrap(x.s.fetch), nt = await wrap(async (u, i) => { await x.n.sleep(400); return x.n.fetch(u, i); }), free = await wrap(() => {}), port = free.address().port; await new Promise(r => free.close(r));
  const p = spawn(deno, ['run', '--no-lock', '--allow-net=127.0.0.1', '--allow-env', new URL('../supabase/functions/notion-sync/index.ts', import.meta.url).pathname], { env: { PATH: process.env.PATH, HOME: process.env.HOME, DENO_SERVE_ADDRESS: 'tcp:127.0.0.1:' + port, SUPABASE_URL: 'http://127.0.0.1:' + db.address().port, SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', NOTION_KEY: KEY, NOTION_API: `http://127.0.0.1:${nt.address().port}/v1` } }); let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  t.after(() => { p.kill(); db.close(); nt.close(); });
  const ask = (who, action) => fetch('http://127.0.0.1:' + port, { method: 'POST', headers: { Authorization: 'Bearer ' + who, 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) }); let r; for (let i = 0; i < 100 && !r; i++) r = await ask('nobody', 'run').catch(() => new Promise(z => setTimeout(z, 100)));
  assert.equal(r && r.status, 401, out); const d = await (await ask('admin', 'dry')).json(); assert.deepEqual([d.ok, d.plan && d.plan.map(i => [i.kind, i.notion.title])], [true, [['create', 'Hello']]], JSON.stringify(d) + out); assert.ok(!out.includes(KEY));
});

test('who somebody is in Notion is kept for the database: written when found, taken away when not, left alone when Notion gives no answer', async () => {
  const x = world(), u = (n, email) => ({ object: 'user', id: `1a1a1a1a-0000-4000-8000-${String(n).padStart(12, '0')}`, name: 'N' + n, type: 'person', person: { email } }), who = () => (x.s.tables.sm_who || []).map(r => [r.email, r.person, r.linked]);
  x.n.users = [u(1, 'editor@x.test')]; await x.n.sleep(1000); await x.ask('editor', { action: 'me' }); assert.deepEqual(who(), [['editor@x.test', u(1).id, false]]);
  await x.ask('viewer', { action: 'me' }); assert.deepEqual(who(), [['editor@x.test', u(1).id, false]], 'somebody Notion does not know gets no line');
  x.n.users = [u(2, 'someone@x.test')]; await x.n.sleep(100000); x.n.fault({ status: 500, times: 99, path: /users/ }); const r = await x.ask('editor', { action: 'me' }); assert.notEqual(r.data && r.data.person, ''); assert.deepEqual(who(), [['editor@x.test', u(1).id, false]], 'no answer from Notion throws nobody out');
  x.n.faults.length = 0; await x.n.sleep(100000); await x.ask('editor', { action: 'me' }); assert.deepEqual(who(), [], 'Notion says they are gone');
});

test('Notion refuses to list its people: nobody is taken off, because that is no answer', async () => {
  const x = world(), u = (n, email) => ({ object: 'user', id: `1a1a1a1a-0000-4000-8000-${String(n).padStart(12, '0')}`, name: 'N' + n, type: 'person', person: { email } }), who = () => (x.s.tables.sm_who || []).map(r => r.email);
  x.n.users = [u(1, 'editor@x.test')]; await x.n.sleep(1000); await x.ask('editor', { action: 'me' }); assert.deepEqual(who(), ['editor@x.test']);
  await x.n.sleep(100000); x.n.fault({ status: 403, times: 99, path: /users$/ }); const r = await x.ask('editor', { action: 'me' }); assert.deepEqual(who(), ['editor@x.test'], JSON.stringify(r.data));
});
