/* The cloud function behind the phone reminders: who may ask for what, which phones get which message, and what happens to phones that are gone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { makeDoor } from '../supabase/functions/reminders/door.js';
import { server, claudeToken } from './fake-rest.mjs';

const SITE = 'https://inhousemarketinghub.github.io', T8 = Date.parse('2026-12-24T00:00:00Z');
const SUB = n => ({ endpoint: 'https://web.push.apple.com/' + n, keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } });
const phone = (id, email, n = id) => ({ id: `00000000-0000-4000-8000-00000000000${id}`, email, label: 'iPhone', endpoint: SUB(n).endpoint, ...SUB(n).keys, created_at: '2026-12-20T01:00:00Z', said_on: '2026-01-01', last_ok_at: null, last_error: null });
const task = (id, stage, o = {}) => ({ id, content_id: 'c1', month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: 'Hello', owner: 'personal', people: [], days: 1, cycle: '2026-12', post_date: '2026-12-24', work_date: null, note: '', done: stage !== 'post', done_at: null, shot: false, shot_at: null, updated_at: '2026-12-20T00:00:00Z', ...o });
function world({ remind = {}, off = {}, lang = {}, phones = [], tasks = [task('p', 'post')], links = [], now = T8, clock = () => now, push = () => 201 } = {}) {
  const s = server({ sm_push_phones: phones, sm_user_settings: [...new Set([...Object.keys(remind), ...Object.keys(off), ...Object.keys(lang)])].map(who => ({ email: who + '@x.test', value: { ...(lang[who] ? { lang: lang[who] } : {}), ...(who in remind ? { remind: remind[who] } : {}), ...(off[who] ? { notify: Object.fromEntries(off[who].map(k => [k, false])) } : {}) } })), sm_push_keys: [], sm_tasks: tasks, sm_notion_people: [], sm_notion_links: links, sm_meta: [{ key: 'settings', value: { brands: [{ id: 'dc', name: 'Dream Crafter' }] } }], sm_allowed_users: ['admin', 'editor', 'viewer'].map(role => ({ email: role + '@x.test', role })), sm_feedback: [{ id: '11111111-0000-4000-8000-000000000001', kind: 'bug', message: 'It jumps', submitted_by: 'editor@x.test' }] });
  s.users = { admin: 'admin@x.test', editor: 'Editor@x.test', viewer: 'viewer@x.test', other: 'other@x.test' }; s.rpc = (name, a) => name === 'sm_push_cron_ok' && a.key === 'word';
  const pushed = [], bodies = new Map(), links2 = []; let codes = '481205';
  const door = makeDoor({ env: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}' }, now: clock, sleep: async () => {}, fetch: async (u, i) => {
    if (String(u).startsWith('https://web.push.apple.com/')) { const n = String(u).split('/').pop(); pushed.push(n); bodies.set(n, Buffer.from(i.body)); return new Response(null, { status: push(n) }); }
    if (String(u).endsWith('/auth/v1/admin/generate_link')) { links2.push({ body: JSON.parse(i.body), headers: i.headers }); return codes ? Response.json({ email_otp: codes, action_link: 'https://secret.example' }) : new Response('{}', { status: 422 }); } return s.fetch(u, i); } });
  const ask = async (who, body, headers = {}) => { const r = await door(new Request('https://x.supabase.co/functions/v1/reminders', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: 'Bearer ' + who } : {}), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })), text = await r.text(); return { status: r.status, headers: r.headers, text, data: text ? JSON.parse(text) : null }; };
  return { s, pushed, bodies, codes: links2, noCode() { codes = ''; }, ask, door, timer: (body, key = 'word') => ask(null, body, { 'x-cron-key': key }) };
}
const id = n => `00000000-0000-4000-8000-00000000000${n}`;

test('the files that lie in both functions are the same', () => { const f = (d, n) => fs.readFileSync(new URL(`../supabase/functions/${d}/${n}`, import.meta.url), 'utf8'); for (const n of ['rest.js', 'schedule-rules.js']) assert.equal(f('reminders', n), f('notion-sync', n), n); });
test('no sign-in is 401; signed in but not on the access list is 403; nothing is sent', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test')] }); for (const a of ['key', 'phones', 'save', 'remove', 'code', 'test', 'daily', 'feedback']) { assert.equal((await x.ask(null, { action: a })).status, 401, a); assert.equal((await x.ask('nonsense', { action: a })).status, 401, a); assert.equal((await x.ask('other', { action: a })).status, 403, a); } assert.deepEqual([x.pushed, x.codes], [[], []]);
});
test('a person cannot start the round for everyone, and the timer cannot do what a person does', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test')] }); for (const a of ['daily', 'feedback']) assert.equal((await x.ask('admin', { action: a })).status, 403, a); for (const a of ['key', 'phones', 'save', 'remove', 'code', 'test']) assert.equal((await x.timer({ action: a })).status, 403, a);
  for (const k of ['wrong', '']) assert.equal((await x.timer({ action: 'daily' }, k)).status, 401); assert.deepEqual([x.pushed, x.codes], [[], []]);
});
test('a sign-in that Claude holds gets no code and no phone, and somebody taken off the list hears nothing more', async () => {
  const x = world({ phones: [phone(1, 'editor@x.test')] }), t = claudeToken('admin'); x.s.users[t] = 'admin@x.test'; for (const action of ['key', 'phones', 'code']) assert.equal((await x.ask(t, { action })).status, 403, action);
  x.s.tables.sm_allowed_users.find(u => u.role === 'editor').role = 'off'; assert.equal((await x.ask('editor', { action: 'code' })).status, 403); await x.timer({ action: 'daily' }); assert.deepEqual(x.pushed, []);
});
test('nonsense is refused', async () => { const x = world(); for (const b of ['', 'x', '[]', 'null', {}, { action: 'constructor' }, { action: 'remove' }, { action: 'remove', id: 'x' }, { action: 'test', id: 5 }, { action: 'save' }, { action: 'save', label: 'iPhone', subscription: { ...SUB(1), endpoint: 'https://evil.example/x' } }, { action: 'save', label: 'iPhone', subscription: { endpoint: SUB(1).endpoint } }, { action: 'save', label: '', subscription: SUB(1) }, { action: 'save', label: 'x'.repeat(41), subscription: SUB(1) }]) assert.equal((await x.ask('admin', b)).status, 400, JSON.stringify(b).slice(0, 80)); assert.equal(x.s.tables.sm_push_phones.length, 0); });
test('only our own page may ask from a browser', async () => { const x = world(); assert.equal((await x.ask('admin', { action: 'phones' }, { Origin: SITE })).headers.get('access-control-allow-origin'), SITE); assert.equal((await x.ask('admin', { action: 'phones' }, { Origin: 'https://evil.example' })).status, 403); });

test('the key is made on first use, stays the same, and only its public half leaves', async () => {
  const x = world(), a = await x.ask('viewer', { action: 'key' }), b = await x.ask('admin', { action: 'key' }), [k] = x.s.tables.sm_push_keys; assert.equal(x.s.tables.sm_push_keys.length, 1); assert.deepEqual(a.data, { ok: true, key: k.public_key }); assert.deepEqual(b.data, a.data); assert.ok(k.private_key && !a.text.includes(k.private_key));
});
test('two that ask for the first time at once get the same key', async () => { const x = world(), l = await Promise.all([1, 2, 3].map(() => x.ask('admin', { action: 'key' }))); assert.equal(new Set(l.map(r => r.data.key)).size, 1); assert.equal(x.s.tables.sm_push_keys.length, 1); });
test('switching a phone on: saved under the one who is signed in, once, however often the page says so', async () => {
  const x = world(), save = () => x.ask('editor', { action: 'save', label: 'iPhone', subscription: { ...SUB('n'), expirationTime: null }, email: 'admin@x.test' }), a = await save(), b = await save(), l = x.s.tables.sm_push_phones; assert.equal(l.length, 1); assert.equal(l[0].email, 'editor@x.test'); assert.deepEqual(a.data, b.data); assert.deepEqual(a.data, { ok: true, phone: { id: l[0].id, label: 'iPhone', since: '2026-12-24' } });
});
test('another person signs in on the same phone: from then on it is theirs', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test')] }); await x.ask('editor', { action: 'save', label: 'iPhone', subscription: SUB(1) }); assert.deepEqual(x.s.tables.sm_push_phones.map(p => p.email), ['editor@x.test']); assert.deepEqual((await x.ask('admin', { action: 'phones' })).data.phones, []);
});
test('everyone sees and removes only their own phones', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test')] }), l = await x.ask('editor', { action: 'phones' }); assert.deepEqual(l.data, { ok: true, phones: [{ id: id(2), label: 'iPhone', since: '2026-12-20' }] }); assert.ok(!l.text.includes('push.apple.com'));
  assert.equal((await x.ask('editor', { action: 'remove', id: id(1) })).status, 200); assert.equal(x.s.tables.sm_push_phones.length, 2); await x.ask('editor', { action: 'remove', id: id(2) }); assert.deepEqual(x.s.tables.sm_push_phones.map(p => p.id), [id(1)]);
});
test('a code: only for the one who asks, and nothing but the code comes back', async () => {
  const x = world(), r = await x.ask('editor', { action: 'code', email: 'admin@x.test' }); assert.deepEqual(r.data, { ok: true, code: '481205' }); assert.deepEqual(x.codes[0].body, { type: 'magiclink', email: 'editor@x.test' }); assert.equal(x.codes[0].headers.apikey, 'sb_secret_x'); x.noCode(); const no = await x.ask('editor', { action: 'code' }); assert.equal(no.status, 500); assert.match(no.data.error, /code/i);
});

test('every morning: each phone of someone on the access list gets the message of the day', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test'), phone(3, 'gone@x.test')] }), r = await x.timer({ action: 'daily' }); assert.deepEqual(r.data, { ok: true, sent: 2, gone: 0, failed: 0 }); assert.deepEqual(x.pushed.sort(), ['1', '2']); assert.equal(x.s.tables.sm_push_phones[0].last_ok_at, '2026-12-24T00:00:00.000Z');
});
test('the round runs again: whoever has the message of today does not get it twice, whoever missed it gets it then, and tomorrow everyone does', async () => {
  let ok = false, day = T8; const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test')], clock: () => day, push: n => n === '1' || ok ? 201 : 500 }), run = async () => { x.pushed.length = 0; const r = (await x.timer({ action: 'daily' })).data; return [r.sent || 0, r.failed || 0, [...new Set(x.pushed)].sort().join()]; };
  assert.deepEqual(await run(), [1, 1, '1,2']); ok = true; assert.deepEqual(await run(), [1, 0, '2']); assert.deepEqual(await run(), [0, 0, '']); day += 864e5; assert.deepEqual(await run(), [2, 0, '1,2']);
});
test('two rounds at the same moment: still one message a phone', async () => { const x = world({ phones: [phone(1, 'admin@x.test')] }); await Promise.all([x.timer({ action: 'daily' }), x.timer({ action: 'daily' })]); assert.deepEqual(x.pushed, ['1']); });
test('Send one now does not count as the message of the day', async () => { const x = world({ phones: [phone(1, 'admin@x.test')] }); await x.ask('admin', { action: 'test', id: id(1) }); assert.equal((await x.timer({ action: 'daily' })).data.sent, 1); });
test('nothing to say: nothing is sent', async () => { const x = world({ phones: [phone(1, 'admin@x.test')], tasks: [] }), r = await x.timer({ action: 'daily' }); assert.deepEqual(r.data, { ok: true, quiet: true }); assert.deepEqual(x.pushed, []); });
const KL = t => Date.parse(`2026-12-24T${t}:00+08:00`);
test('everyone at their own time: 8:00 unless they chose another one', async () => {
  let at = KL('07:30'); const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test'), phone(3, 'viewer@x.test')], remind: { admin: '07:30', editor: '09:30' }, clock: () => at }), run = async t => { at = KL(t); x.pushed.length = 0; await x.timer({ action: 'daily' }); return x.pushed.join(); };
  assert.deepEqual([await run('07:20'), await run('07:30'), await run('07:40'), await run('08:00'), await run('09:30'), await run('09:40')], ['', '1', '', '3', '2', '']);
});
test('a phone that was missed is tried for half an hour, and one switched on later in the day waits for tomorrow', async () => {
  let at = 0, ok = false; const x = world({ phones: [phone(1, 'admin@x.test')], clock: () => at, push: () => ok ? 201 : 500 }), run = async t => { at = KL(t); x.pushed.length = 0; return (await x.timer({ action: 'daily' })).data.sent || 0; };
  assert.equal(await run('08:00'), 0); assert.ok(x.pushed.length); ok = true; assert.equal(await run('08:30'), 1); const y = world({ phones: [phone(1, 'admin@x.test')], now: KL('08:40') }); assert.equal((await y.timer({ action: 'daily' })).data.quiet, true); assert.deepEqual(y.pushed, []);
});
test('each person hears only the kinds they chose: nothing left to say to one of them does not stop the others', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test'), phone(3, 'viewer@x.test')], off: { editor: ['today'], viewer: ['late', 'plan'] } }); assert.equal((await x.timer({ action: 'daily' })).data.sent, 2); assert.deepEqual(x.pushed.sort(), ['1', '3']);
  assert.equal(x.s.tables.sm_push_phones.find(p => p.email === 'editor@x.test').said_on, '2026-01-01', 'who got nothing is not marked as told'); const one = world({ phones: [phone(1, 'admin@x.test')] }), reads = w => w.s.calls.filter(c => c.name === 'sm_tasks').length; await one.timer({ action: 'daily' }); assert.equal(reads(x), reads(one), 'the schedule is read once for all');
});
test('everything switched off: the morning is quiet, and a test still arrives', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test')], off: { admin: ['today', 'risk', 'late', 'week', 'plan', 'feedback'] } }); assert.deepEqual((await x.timer({ action: 'daily' })).data, { ok: true, quiet: true }); assert.deepEqual(x.pushed, []); assert.equal((await x.ask('admin', { action: 'test', id: id(1) })).data.ok, true); assert.deepEqual(x.pushed, ['1']);
});
test('new feedback: not to an admin who switched it off; the other kinds have no say in it', async () => {
  const f = { action: 'feedback', id: '11111111-0000-4000-8000-000000000001' }; let x = world({ phones: [phone(1, 'admin@x.test')], off: { admin: ['feedback'] } }); await x.timer(f); assert.deepEqual(x.pushed, []); x = world({ phones: [phone(1, 'admin@x.test')], off: { admin: ['today', 'late'] } }); await x.timer(f); assert.deepEqual(x.pushed, ['1']);
});
test('a time that makes no sense counts as 8:00', async () => { for (const t of ['soon', '25:00', 7, null, '8:00 or so']) { const x = world({ phones: [phone(1, 'admin@x.test')], remind: { admin: t } }); assert.equal((await x.timer({ action: 'daily' })).data.sent, 1, String(t)); } });
test('it is the day in Kuala Lumpur, and a content that is not planned counts', async () => {
  const of = o => world({ phones: [phone(1, 'admin@x.test')], tasks: [task('s', 'shoot', { done: false, work_date: '2026-12-27', post_date: null }), task('p', 'post', { month: '2027-01', post_date: '2027-01-20', ...o })], remind: { admin: '07:00' }, now: Date.parse('2026-12-24T23:00:00Z') });
  assert.equal((await of({}).timer({ action: 'daily' })).data.sent, 1); assert.equal((await of({ phase: 'planned' }).timer({ action: 'daily' })).data.quiet, true);
});
test('a phone that is gone is taken off the list; one that fails stays, with the reason, and does not stop the others', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'admin@x.test'), phone(3, 'admin@x.test')], push: n => ({ 1: 410, 2: 403, 3: 201 })[n] }), r = await x.timer({ action: 'daily' }); assert.deepEqual(r.data, { ok: true, sent: 1, gone: 1, failed: 1 }); const l = x.s.tables.sm_push_phones; assert.deepEqual(l.map(p => p.id), [id(2), id(3)]); assert.match(l[0].last_error, /403/); assert.equal(l[1].last_error, null);
});
test('Send one now: to that phone only, also on a quiet day, and never to someone else’s', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test')], tasks: [] }); assert.equal((await x.ask('editor', { action: 'test', id: id(2) })).data.ok, true); assert.deepEqual(x.pushed, ['2']); const no = await x.ask('editor', { action: 'test', id: id(1) }); assert.equal(no.data.ok, false); assert.deepEqual(x.pushed, ['2']);
  const y = world({ phones: [phone(1, 'admin@x.test')], push: () => 410 }), r = await y.ask('admin', { action: 'test', id: id(1) }); assert.equal(r.data.ok, false); assert.match(r.data.error, /turn/i); assert.equal(y.s.tables.sm_push_phones.length, 0);
});
test('new feedback goes to the phones of the admin only', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test')] }); assert.equal((await x.timer({ action: 'feedback', id: '11111111-0000-4000-8000-000000000001' })).data.sent, 1); assert.deepEqual(x.pushed, ['1']); assert.equal((await x.timer({ action: 'feedback', id: '11111111-0000-4000-8000-000000000002' })).data.quiet, true); assert.equal((await x.timer({ action: 'feedback', id: 'x' })).status, 400);
});
test('the database is away: a plain error, without keys', async () => { const x = world(); x.s.fail = (m, name) => name === 'sm_push_phones'; const r = await x.ask('admin', { action: 'phones' }); assert.equal(r.status, 500); assert.ok(!r.text.includes('sb_secret')); });

const deno = ['deno', '/opt/homebrew/bin/deno'].find(p => spawnSync(p, ['--version']).status === 0);
test('it runs in Deno', { skip: !deno && 'Deno is not installed', timeout: 40000 }, async t => {
  const x = world(), db = await new Promise(res => { const h = createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; const a = await x.s.fetch('http://local' + q.url, { method: q.method, headers: { ...q.headers, Authorization: q.headers.authorization, Prefer: q.headers.prefer }, ...(b ? { body: b } : {}) }); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(await a.text()); }).listen(0, '127.0.0.1', () => res(h)); });
  const free = await new Promise(res => { const h = createServer(() => {}).listen(0, '127.0.0.1', () => res(h)); }), port = free.address().port; await new Promise(r => free.close(r));
  const p = spawn(deno, ['run', '--no-lock', '--allow-net=127.0.0.1', '--allow-env', new URL('../supabase/functions/reminders/index.ts', import.meta.url).pathname], { env: { PATH: process.env.PATH, HOME: process.env.HOME, DENO_SERVE_ADDRESS: 'tcp:127.0.0.1:' + port, SUPABASE_URL: 'http://127.0.0.1:' + db.address().port, SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}' } }); let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; }); t.after(() => { p.kill(); db.close(); });
  const go = body => fetch(`http://127.0.0.1:${port}`, { method: 'POST', headers: { Authorization: 'Bearer admin' }, body: JSON.stringify(body) }).then(r => r.json()); let r = null; for (let i = 0; i < 100 && !r; i++) { r = await go({ action: 'key' }).catch(() => null); if (!r) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(r && r.ok && Buffer.from(r.key, 'base64url').length === 65, out); assert.deepEqual((await go({ action: 'phones' })).phones, []);
});
test('a message that knows where a tap should lead is not sent to the list of today', async () => {
  const src = fs.readFileSync(new URL('../supabase/functions/reminders/door.js', import.meta.url), 'utf8'), page = fs.readFileSync(new URL('../js/reminders.js', import.meta.url), 'utf8');
  assert.match(src, /open: SITE \+ \(n\.open \|\| open\)/); assert.match(page, /if \(where === 'plan'\) \{[^\n]*scrollIntoView/); assert.match(page, /if \(where === 'status'\) \{[^\n]*Find\.open\(null, SR\.STATUS\.none\)/);
});

/* ---------- found by the check before the launch ---------- */
/* What is sent is sealed, so the names of the messages are read where they are handed over. */
async function tags(run) {
  const seen = [], real = JSON.stringify, x = world({ phones: [phone(1, 'admin@x.test')] }); JSON.stringify = (v, ...a) => { if (v && v.notification) seen.push(v.notification.tag); return real(v, ...a); };
  try { await run(x); } finally { JSON.stringify = real; } return seen;
}
test('the message of the day and each feedback have a name of their own, so sending one again puts it in the place of the first; Send one now has none', async () => {
  const door = await import('../supabase/functions/reminders/door.js'); assert.deepEqual([door.dayTag(T8), door.feedbackTag('abc')], ['day-2026-12-24', 'feedback-abc']);
  const l = await tags(async say => { await say.timer({ action: 'daily' }); await say.timer({ action: 'feedback', id: '11111111-0000-4000-8000-000000000001' }); await say.ask('admin', { action: 'test', id: id(1) }); }); assert.deepEqual(l, ['day-2026-12-24', 'feedback-11111111-0000-4000-8000-000000000001', undefined]);
});
test('the key cannot be read just then: nobody is marked as told, and the next round reaches everyone', async () => {
  const x = world({ phones: [phone(1, 'admin@x.test')] }); x.s.fail = (m, name) => name === 'sm_push_keys'; assert.notEqual((await x.timer({ action: 'daily' })).status, 200); assert.equal(x.s.tables.sm_push_phones[0].said_on, '2026-01-01'); x.s.fail = null; assert.equal((await x.timer({ action: 'daily' })).data.sent, 1);
});
test('one phone that cannot be marked, or written down afterwards, does not stop the others', async () => {
  let n = 0; const x = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test')] }); x.s.fail = (m, name) => m === 'PATCH' && name === 'sm_push_phones' && ++n === 1; const r = await x.timer({ action: 'daily' }); assert.equal(r.status, 200); assert.deepEqual(x.pushed, ['2']); x.s.fail = null; assert.equal((await x.timer({ action: 'daily' })).data.sent, 1); assert.deepEqual(x.pushed, ['2', '1']);
  let k = 0; const y = world({ phones: [phone(1, 'admin@x.test'), phone(2, 'editor@x.test')] }); y.s.fail = (m, name) => m === 'PATCH' && name === 'sm_push_phones' && ++k === 3; const q = await y.timer({ action: 'daily' }); assert.deepEqual([q.status, q.data.sent], [200, 2]);
});
test('a phone switched on after the time of the day: today is over for it; before that time it still gets today', async () => {
  let at = KL('08:10'); const x = world({ clock: () => at }), save = () => x.ask('admin', { action: 'save', label: 'iPhone', subscription: SUB(1) }); await save(); await x.timer({ action: 'daily' }); assert.deepEqual(x.pushed, []); at += 864e5; await x.timer({ action: 'daily' }); assert.deepEqual(x.pushed, ['1']);
  let to = KL('08:10'); const y = world({ remind: { admin: '09:00' }, clock: () => to }); await y.ask('admin', { action: 'save', label: 'iPhone', subscription: SUB(1) }); to = KL('09:00'); await y.timer({ action: 'daily' }); assert.deepEqual(y.pushed, ['1']);
});

/* ---------- the language ---------- */
/* A phone with keys of its own, which can read what it gets. */
async function reader() {
  const c = globalThis.crypto.subtle, b64 = b => Buffer.from(b).toString('base64url'), curve = { name: 'ECDH', namedCurve: 'P-256' }, pair = await c.generateKey(curve, true, ['deriveBits']), pub = Buffer.from(await c.exportKey('raw', pair.publicKey)), auth = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const hk = async (salt, key, info, n) => Buffer.from(await c.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await c.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));
  return { keys: { p256dh: b64(pub), auth: b64(auth) }, async read(body) {
    const salt = body.subarray(0, 16), from = body.subarray(21, 86), shared = await c.deriveBits({ name: 'ECDH', public: await c.importKey('raw', from, curve, false, []) }, pair.privateKey, 256), ikm = await hk(auth, shared, Buffer.concat([Buffer.from('WebPush: info\0'), pub, from]), 32);
    const key = await c.importKey('raw', await hk(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']); return JSON.parse(Buffer.from(await c.decrypt({ name: 'AES-GCM', iv: await hk(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12) }, key, body.subarray(86))).subarray(0, -1)).notification; } };
}
test('each phone is told in the language its owner chose; English for who never chose', async () => {
  const r = await reader(), on = (n, who) => ({ ...phone(n, who + '@x.test'), ...r.keys }), x = world({ phones: [on(1, 'admin'), on(2, 'editor'), on(3, 'viewer')], lang: { editor: 'zh', viewer: 'fr' } }), title = async n => (await r.read(x.bodies.get(n))).title;
  await x.timer({ action: 'daily' }); assert.deepEqual([await title('1'), await title('2'), await title('3')], ['1 today', '今天 1 件', '1 today']);
  await x.ask('editor', { action: 'test', id: id(2) }); assert.equal(await title('2'), '今天 1 件');
  const f = world({ phones: [on(1, 'admin')], lang: { admin: 'zh' } }); await f.timer({ action: 'feedback', id: '11111111-0000-4000-8000-000000000001' }); assert.equal((await r.read(f.bodies.get('1'))).title, '新反馈：问题');
  const q = world({ phones: [on(1, 'admin')], lang: { admin: 'zh' }, off: { admin: ['today', 'risk', 'late', 'week', 'plan'] } }); await q.ask('admin', { action: 'test', id: id(1) }); assert.equal((await r.read(q.bodies.get('1'))).title, '提醒开好了');
});
