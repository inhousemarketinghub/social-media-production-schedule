/* The database files, run on a small Postgres inside this folder (PGlite). Nothing here talks to the live project.
   First time only: npm install --prefix tests --ignore-scripts */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = f => fs.readFileSync(fileURLToPath(new URL('../supabase/' + f, import.meta.url)), 'utf8');
const PGlite = await import('@electric-sql/pglite').then(m => m.PGlite, () => null), skip = PGlite ? false : 'PGlite is not installed: npm install --prefix tests --ignore-scripts';
const passes = (db, f) => assert.rejects(db.exec(read('tests/' + f)), e => { assert.equal(e.message, 'ALL PASS'); return true; });
let db;

test('the database files run in order on top of the live tables, and the open ones can run again', { skip }, async () => {
  db = await PGlite.create(); await db.exec(read('tests/base.sql'));
  const tasks = async () => (await db.query('select id, content_id, month, week, stage, brand, item, title, owner, days, post_date, updated_at from public.sm_tasks order by id')).rows, before = await tasks();
  await db.exec(read('migrations/20261221_sm_feedback.sql'));
  for (const f of ['20261222_sm_tasks_foundation.sql', '20261223_sm_notion.sql', '20261224_sm_reminders.sql', '20261225_sm_user_settings.sql', '20261226_sm_people.sql', '20261227_sm_notion_look.sql', '20261228_sm_settings_admin.sql', '20261229_sm_calendar.sql', '20261230_sm_asset_date.sql', '20261231_sm_plan_log.sql', '20270101_sm_status_format.sql', '20270102_sm_team.sql', '20270103_sm_notion_tasks.sql', '20270104_sm_people_avatar.sql', '20270105_sm_social.sql', '20270106_sm_backgrounds.sql']) { await db.exec(read('migrations/' + f)); await db.exec(read('migrations/' + f)); }
  assert.equal(before.length, 2); assert.deepEqual(await tasks(), before);
  assert.deepEqual((await db.query('select id, enabled, running_since from public.sm_notion_state')).rows, [{ id: 1, enabled: false, running_since: null }]);
});
for (const f of ['sm_feedback_rls.sql', 'sm_tasks_foundation.sql', 'sm_notion.sql', 'sm_reminders.sql', 'sm_user_settings.sql', 'sm_people.sql', 'sm_settings_admin.sql', 'sm_calendar.sql']) test('access rules: ' + f, { skip }, () => passes(db, f));

test('the hand-over day of a shoot: an editor writes it, and a page that does not know it still saves', { skip }, async () => {
  assert.deepEqual((await db.query("select data_type, is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'sm_tasks' and column_name = 'asset_date'")).rows, [{ data_type: 'date', is_nullable: 'YES' }]);
  await db.exec(`begin; insert into public.sm_allowed_users(email, role) values ('hand@example.test', 'editor'); select set_config('request.jwt.claims', '{"email":"hand@example.test","role":"authenticated"}', true); set local role authenticated;
    insert into public.sm_tasks(id, month, week, stage, item, asset_date) values ('hand-1', '2026-12', 3, 'shoot', 'Reels 1', '2026-12-24'); insert into public.sm_tasks(id, month, week, stage, item) values ('hand-2', '2026-12', 3, 'shoot', 'Reels 2')`);
  assert.deepEqual((await db.query("select id, asset_date::text as d from public.sm_tasks where id like 'hand-%' order by id")).rows, [{ id: 'hand-1', d: '2026-12-24' }, { id: 'hand-2', d: null }]); await db.exec('rollback');
});
test('a plan that is moved leaves a trace: whoever moves it, and nobody can read or change the trace from the page', { skip }, async () => {
  const log = async () => (await db.query("select stage, content_id, was, now, done from public.sm_plan_log where task_id = 'plan-1' order by id")).rows;
  await db.exec(`begin; insert into public.sm_allowed_users(email, role) values ('plan@example.test', 'editor'); select set_config('request.jwt.claims', '{"email":"plan@example.test","role":"authenticated"}', true); set local role authenticated;
    insert into public.sm_tasks(id, content_id, month, week, stage, item, work_date) values ('plan-1', 'c-plan', '2026-12', 3, 'edit', 'Reels 1', '2026-12-24')`);
  await db.exec("update public.sm_tasks set note = 'x', done = true, done_at = now(), updated_at = now() where id = 'plan-1'; update public.sm_tasks set work_date = '2026-12-28', week = 4, updated_at = now() where id = 'plan-1'; update public.sm_tasks set work_date = null, updated_at = now() where id = 'plan-1'");
  for (const q of ['select * from public.sm_plan_log', "insert into public.sm_plan_log(task_id, content_id, stage, was, now) values ('a', 'b', 'edit', '{}', '{}')"]) { await db.exec('savepoint s'); await assert.rejects(db.query(q), /permission denied/); await db.exec('rollback to s'); }
  await db.exec('reset role'); const day = (work_date, week) => ({ month: '2026-12', week, work_date, work_span: 0, post_date: null, asset_date: null });
  assert.deepEqual(await log(), [{ stage: 'edit', content_id: 'c-plan', was: day('2026-12-24', 3), now: day('2026-12-28', 4), done: true }, { stage: 'edit', content_id: 'c-plan', was: day('2026-12-28', 4), now: day(null, 4), done: true }], 'a note or a tick is not a new plan');
  await db.exec("delete from public.sm_tasks where id = 'plan-1'"); assert.equal((await log()).length, 2, 'it stays when the task is gone'); await db.exec('rollback');
});
test('how the Schedule stands, in one word: another one after every change, also from a computer whose clock is behind', { skip }, async () => {
  const look = async () => (await db.query('select public.sm_notion_look() as w')).rows[0].w, id = (await db.query('select id from public.sm_tasks order by id limit 1')).rows[0].id; assert.equal(await look(), null, 'switched off: nothing to look for');
  await db.exec('begin; update public.sm_notion_state set enabled = true'); const seen = [await look()]; assert.equal(await look(), seen[0]); const next = async sql => { await db.exec(sql); const w = await look(); assert.ok(!seen.includes(w), sql); seen.push(w); };
  await next(`update public.sm_tasks set title = 'Another', updated_at = '2020-01-01' where id = '${id}'`); await next("insert into public.sm_meta(key, value) values ('settings', '{}') on conflict (key) do update set updated_at = '2020-01-01'"); await next(`delete from public.sm_tasks where id = '${id}'`); assert.ok(seen.every(w => w.length < 80)); await db.exec('rollback');
  for (const who of ['anon', 'authenticated']) assert.equal((await db.query(`select has_function_privilege('${who}', 'public.sm_notion_look()', 'execute') as ok`)).rows[0].ok, false, who);
});
test('open pages hear when a sync ends, and when somebody asks to link Claude', { skip }, async () => {
  const { rows } = await db.query("select tablename from pg_publication_tables where pubname = 'supabase_realtime' and (tablename like 'sm_notion%' or tablename like 'sm_claude%' or tablename = 'sm_allowed_users') order by 1"); assert.deepEqual(rows.map(r => r.tablename), ['sm_claude_access', 'sm_notion_state']);
});
test('the timer makes its own key, sends it along only while the sync is on, and the key is accepted', { skip }, async () => {
  const sql = read('ops/notion-cron.sql'); assert.doesNotMatch(sql, /eyJ|ntn_|secret_/);
  await db.exec(`create schema cron; create table cron.job(jobid serial, jobname text unique, schedule text, command text);
    create function cron.schedule(n text, s text, c text) returns bigint language sql as $f$ insert into cron.job(jobname, schedule, command) values (n, s, c) on conflict (jobname) do update set schedule = s, command = c returning jobid $f$;
    create schema net; create table net.sent(url text, headers jsonb, body jsonb);
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $f$ insert into net.sent values (url, headers, body); select 1::bigint $f$;`);
  const run = sql.replace(/^create extension.*$/gm, ''); await db.exec(run); await db.exec(run);
  const jobs = (await db.query('select * from cron.job')).rows, keys = (await db.query('select * from vault.secrets')).rows; assert.deepEqual(jobs.map(j => j.jobname), ['notion-sync', 'timer-history']); assert.equal(keys.length, 1);
  assert.equal(jobs[0].schedule, '* * * * *'); assert.ok(keys[0].secret.length >= 48); assert.ok(!jobs[0].command.includes(keys[0].secret), 'the key itself is not in the job');
  await db.exec(jobs[0].command); assert.equal((await db.query('select * from net.sent')).rows.length, 0);
  await db.exec('update public.sm_notion_state set enabled = true'); await db.exec(jobs[0].command);
  const [sent] = (await db.query('select * from net.sent')).rows; assert.match(sent.url, /^https:\/\/annzpzubmtrzmejgbqjk\.supabase\.co\/functions\/v1\/notion-sync$/); assert.deepEqual(sent.body, { action: 'watch' });
  const ok = async k => (await db.query('select public.sm_notion_cron_ok($1) as ok', [k])).rows[0].ok; assert.equal(await ok(sent.headers['x-cron-key']), true); assert.equal(await ok(keys[0].secret + 'x'), false); assert.equal(await ok(''), false);
});
/* Runs after the test above, which sets up the stand-ins for the timer and for sending. */
test('the reminders: their own key, every ten minutes from 6:00 to 12:50 in Kuala Lumpur, and only when a phone is switched on', { skip }, async () => {
  const sql = read('ops/reminders-cron.sql').replace(/^create extension.*$/gm, ''), q = async (t, a) => (await db.query(t, a)).rows, feedback = (say = 'Hello') => db.exec(`insert into public.sm_feedback(submitted_by, kind, message) values ('x', 'idea', '${say}')`); await db.exec('delete from net.sent');
  await feedback(); assert.equal((await q('select * from net.sent')).length, 0, 'no key and no phone yet'); await db.exec(sql); await db.exec(sql);
  const [job] = await q("select * from cron.job where jobname = 'reminders'"), [key] = await q("select secret from vault.secrets where name = 'reminders_cron_key'"); assert.equal(job.schedule, '*/10 22,23,0-4 * * *'); assert.ok(key.secret.length >= 48); assert.ok(!job.command.includes(key.secret));
  await db.exec(job.command); await feedback(); assert.equal((await q('select * from net.sent')).length, 0, 'no phone yet');
  await db.exec("insert into public.sm_push_phones(email, label, endpoint, p256dh, auth) values ('a@x.test', 'iPhone', 'https://web.push.apple.com/1', 'x', 'y')"); assert.equal((await q("select said_on < current_date as due from public.sm_push_phones"))[0].due, true, 'a new phone waits for its first message'); await db.exec(job.command); await feedback('Third');
  const sent = await q('select * from net.sent'), last = (await q("select id from public.sm_feedback where message = 'Third'"))[0].id; assert.deepEqual(sent.map(s => s.body), [{ action: 'daily' }, { action: 'feedback', id: last }]);
  for (const s of sent) { assert.match(s.url, /^https:\/\/annzpzubmtrzmejgbqjk\.supabase\.co\/functions\/v1\/reminders$/); assert.equal(s.headers['x-cron-key'], key.secret); }
  const ok = async k => (await q('select public.sm_push_cron_ok($1) as ok', [k]))[0].ok; assert.equal(await ok(key.secret), true); const [other] = await q("select secret from vault.secrets where name = 'notion_cron_key'"); assert.equal(await ok(other.secret), false);
});
test('feedback is saved even when sending the note breaks', { skip }, async () => {
  const count = async () => (await db.query('select count(*)::int as n from public.sm_feedback')).rows[0].n, was = await count(); await db.exec('alter table net.sent rename to away'); await db.exec("insert into public.sm_feedback(submitted_by, kind, message) values ('x', 'bug', 'Hello')"); await db.exec('alter table net.away rename to sent'); assert.equal(await count(), was + 1);
});
test('Status and Format: an editor writes them, a page that does not know them still saves, and the moment new Notion pages count from is kept', { skip }, async () => {
  await db.exec(`begin; insert into public.sm_allowed_users(email, role) values ('st@example.test', 'editor'); select set_config('request.jwt.claims', '{"email":"st@example.test","role":"authenticated"}', true); set local role authenticated;
    insert into public.sm_tasks(id, month, week, stage, item, phase, planned_at, format) values ('st-1', '2026-12', 3, 'edit', 'Post', 'planned', '2026-12-24T01:00:00Z', 'Static Post - Single Image'); insert into public.sm_tasks(id, month, week, stage, item) values ('st-2', '2026-12', 3, 'edit', 'Post')`);
  assert.deepEqual((await db.query("select id, phase, planned_at is not null as at, format from public.sm_tasks where id like 'st-%' order by id")).rows, [{ id: 'st-1', phase: 'planned', at: true, format: 'Static Post - Single Image' }, { id: 'st-2', phase: '', at: false, format: '' }]); await db.exec('rollback');
  const since = async () => (await db.query('select pages_since::text as s from public.sm_notion_state')).rows[0].s, was = await since(); assert.ok(was); await db.exec(read('migrations/20270101_sm_status_format.sql')); assert.equal(await since(), was, 'running it again does not move it');
});

/* ---------- the PIC of a content, and who an account is in Notion ---------- */
const as = (email) => `select set_config('request.jwt.claims', '{"email":"${email}","role":"authenticated"}', true); set local role authenticated;`;
test('a card has a PIC; a page that does not know the column still saves, and the cards that were there get the Specialist once', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('lead@example.test', 'editor'); ${as('lead@example.test')}
    insert into public.sm_tasks(id, month, week, stage, item) values ('lead-1', '2026-12', 3, 'edit', 'Reels 1'); insert into public.sm_tasks(id, month, week, stage, item, lead) values ('lead-2', '2026-12', 3, 'edit', 'Reels 2', 'p-2')`);
  const leads = async () => (await db.query("select id, lead from public.sm_tasks where id like 'lead-%' order by id")).rows; assert.deepEqual(await leads(), [{ id: 'lead-1', lead: '' }, { id: 'lead-2', lead: 'p-2' }]);
  await db.exec("reset role; insert into public.sm_notion_people(id, name, uses) values ('p-9', 'Yiwen', 3) on conflict (id) do nothing"); await db.exec(read('migrations/20270102_sm_team.sql'));
  assert.deepEqual(await leads(), [{ id: 'lead-1', lead: 'p-9' }, { id: 'lead-2', lead: 'p-2' }], 'by name, when Settings has nobody chosen');
  await db.exec(`update public.sm_tasks set lead = '' where id = 'lead-1'; insert into public.sm_meta(key, value) values ('settings', '{"specialistId":"p-7"}') on conflict (key) do update set value = public.sm_meta.value || excluded.value`); await db.exec(read('migrations/20270102_sm_team.sql'));
  assert.deepEqual(await leads(), [{ id: 'lead-1', lead: 'p-7' }, { id: 'lead-2', lead: 'p-2' }], 'the one chosen in Settings first'); await db.exec('rollback');
});
test('who an account is in Notion: everyone reads their own line, an admin all, and nobody writes it from the page', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('a@example.test', 'admin'), ('e@example.test', 'editor'), ('f@example.test', 'editor'); insert into public.sm_who(email, person, linked) values ('e@example.test', 'p-1', true), ('a@example.test', 'p-0', false); ${as('e@example.test')}`);
  const mine = async () => (await db.query('select email from public.sm_who order by email')).rows.map(r => r.email); assert.deepEqual(await mine(), ['e@example.test']); assert.equal((await db.query('select public.sm_me() as p')).rows[0].p, 'p-1');
  for (const q of ["insert into public.sm_who(email, person) values ('f@example.test', 'p-3')", "update public.sm_who set person = 'p-9'", 'delete from public.sm_who']) { await db.exec('savepoint s'); await assert.rejects(db.query(q), /permission denied/); await db.exec('rollback to s'); }
  await db.exec(`reset role; ${as('f@example.test')}`); assert.deepEqual(await mine(), []); assert.equal((await db.query('select public.sm_me() as p')).rows[0].p, '');
  await db.exec(`reset role; ${as('a@example.test')}`); assert.deepEqual(await mine(), ['a@example.test', 'e@example.test']);
  assert.deepEqual((await db.query("select email, notion from public.sm_people() where email like '%@example.test' order by email")).rows, [{ email: 'a@example.test', notion: true }, { email: 'e@example.test', notion: true }, { email: 'f@example.test', notion: false }]); await db.exec('rollback');
});
test('with the rule on, somebody Notion does not know gets nothing; an admin always gets in, and the page is told why', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('a@example.test', 'admin'), ('e@example.test', 'editor'), ('f@example.test', 'viewer'); insert into public.sm_who(email, person) values ('e@example.test', 'p-1');
    insert into public.sm_meta(key, value) values ('settings', '{"brands":[]}') on conflict (key) do nothing`);
  const role = async who => { await db.exec(`reset role; ${as(who)}`); const r = (await db.query('select public.sm_current_role() as r, public.sm_gate() as g, (select count(*)::int from public.sm_tasks) as n')).rows[0]; await db.exec('reset role'); return r; };
  assert.deepEqual((await role('f@example.test')).g, { role: 'viewer', must: false, known: false }); assert.equal((await role('f@example.test')).r, 'viewer');
  await db.exec(`update public.sm_meta set value = value || '{"mustLink":true}' where key = 'settings'`);
  const f = await role('f@example.test'); assert.deepEqual([f.r, f.g, f.n], [null, { role: 'viewer', must: true, known: false }, 0]);
  const e = await role('e@example.test'); assert.deepEqual([e.r, e.g], ['editor', { role: 'editor', must: true, known: true }]); assert.ok(e.n > 0);
  const a = await role('a@example.test'); assert.deepEqual([a.r, a.g], ['admin', { role: 'admin', must: true, known: false }]); assert.ok(a.n > 0);
  assert.deepEqual((await role('nobody@example.test')).g, { role: '', must: true, known: false }); await db.exec('rollback');
});
test('the rule is switched on only by an admin Notion knows, and switched off by any admin', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('a@example.test', 'admin'), ('b@example.test', 'admin'), ('e@example.test', 'editor'); insert into public.sm_who(email, person) values ('b@example.test', 'p-1'), ('e@example.test', 'p-2');
    insert into public.sm_meta(key, value) values ('settings', '{"brands":[]}') on conflict (key) do nothing`);
  const on = `update public.sm_meta set value = value || '{"mustLink":true}' where key = 'settings'`, off = `update public.sm_meta set value = value - 'mustLink' where key = 'settings'`, must = async () => (await db.query('select public.sm_must_link() as m')).rows[0].m;
  await db.exec(as('a@example.test')); await db.exec('savepoint s'); await assert.rejects(db.query(on), /Link Notion yourself first/); await db.exec('rollback to s');
  await db.exec(`reset role; ${as('e@example.test')}`); await db.exec(on); assert.equal(await must(), false, 'an editor changes nothing but the ticks');
  await db.exec(`reset role; ${as('b@example.test')}`); await db.exec(on); assert.equal(await must(), true);
  await db.exec(`reset role; ${as('a@example.test')}`); await db.exec(off); assert.equal(await must(), false); await db.exec('rollback');
});

test('the cloud\'s own key may write who an account is, by a right of its own and not by a default of the project', { skip }, async () => {
  assert.match(read('migrations/20270102_sm_team.sql'), /grant select, insert, update, delete on public\.sm_who to service_role;/);
  assert.deepEqual((await db.query("select has_table_privilege('service_role', 'public.sm_who', 'insert') as i, has_table_privilege('service_role', 'public.sm_who', 'delete') as d, has_table_privilege('authenticated', 'public.sm_who', 'insert') as a")).rows, [{ i: true, d: true, a: false }]);
});

/* ---------- several days, and the tasks in Notion ---------- */
test('a step of several days: an old page still saves and takes the length along, nonsense is refused, and a new length is a new plan', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('span@example.test', 'editor'); ${as('span@example.test')}
    insert into public.sm_tasks(id, month, week, stage, item, work_date, work_span) values ('span-1', '2026-12', 3, 'edit', 'Reels 1', '2026-12-24', 2); insert into public.sm_tasks(id, month, week, stage, item, work_date) values ('span-2', '2026-12', 3, 'edit', 'Reels 1', '2026-12-24');
    update public.sm_tasks set work_date = '2026-12-29', week = 4 where id = 'span-1'`);
  assert.deepEqual((await db.query("select id, work_date::text as d, work_span as n from public.sm_tasks where id like 'span-%' order by id")).rows, [{ id: 'span-1', d: '2026-12-29', n: 2 }, { id: 'span-2', d: '2026-12-24', n: 0 }]);
  await db.exec("update public.sm_tasks set work_date = null where id = 'span-1'"); assert.equal((await db.query("select work_span as n from public.sm_tasks where id = 'span-1'")).rows[0].n, 0, 'an old page takes the day away: the length goes too, or it would come back with the next day'); await db.exec("update public.sm_tasks set work_date = '2026-12-29' where id = 'span-1'");
  for (const n of [-1, 367]) { await db.exec('savepoint s'); await assert.rejects(db.query(`update public.sm_tasks set work_span = ${n} where id = 'span-1'`), /check constraint/); await db.exec('rollback to s'); }
  await db.exec("update public.sm_tasks set work_span = 4 where id = 'span-2'; reset role"); assert.deepEqual((await db.query("select was->>'work_span' as a, now->>'work_span' as b from public.sm_plan_log where task_id = 'span-2'")).rows, [{ a: '0', b: '4' }]); await db.exec('rollback');
});
test('the tasks in Notion: everyone on the list reads them, nobody writes them from the page, a stranger sees nothing, and only the cloud writes', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('nt-a@example.test', 'admin'), ('nt-v@example.test', 'viewer'); set local role service_role; insert into public.sm_notion_tasks(task_id, content_id, state) values ('nt-1', 'c', 'ok'); reset role`);
  for (const [who, n] of [['nt-a@example.test', 1], ['nt-v@example.test', 1], ['nobody@example.test', 0]]) {
    await db.exec(as(who)); assert.equal((await db.query("select count(*)::int as n from public.sm_notion_tasks where task_id = 'nt-1'")).rows[0].n, n, who);
    for (const q of ["insert into public.sm_notion_tasks(task_id, content_id) values ('x', 'c')", "update public.sm_notion_tasks set status = 'Done'", 'delete from public.sm_notion_tasks']) { await db.exec('savepoint s'); await assert.rejects(db.query(q), /permission denied/); await db.exec('rollback to s'); } await db.exec('reset role');
  }
  await db.exec('savepoint s'); await db.exec("insert into public.sm_notion_tasks(task_id, content_id, page_id) values ('nt-2', 'c', 'page')"); await assert.rejects(db.query("insert into public.sm_notion_tasks(task_id, content_id, page_id) values ('nt-3', 'c', 'page')"), /unique|duplicate/, 'one task in Notion belongs to one step'); await db.exec('rollback');
});

/* ---------- Insights ---------- */
test('Insights: everybody on the list reads accounts, posts and numbers; what lets us in at Meta is read by nobody, and nobody writes from the page', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('v@example.test', 'viewer'), ('a@example.test', 'admin'); insert into public.sm_social_accounts(id, platform, brand) values ('ig:1', 'ig', 'ab'); insert into public.sm_social_posts(id, account, posted_at) values ('ig:p1', 'ig:1', now()); insert into public.sm_social_days(id, account, day) values ('ig:1 2026-12-01', 'ig:1', '2026-12-01');
    insert into public.sm_social_keys(account, token, email) values ('ig:1', 'secret', 'a@example.test'); insert into public.sm_social_doors(email, token) values ('a@example.test', 'secret')`);
  const refused = async q => { await db.exec('savepoint s'); await assert.rejects(db.query(q), /permission denied/, q); await db.exec('rollback to s'); };
  for (const who of ['v@example.test', 'a@example.test']) {
    await db.exec(`reset role; ${as(who)}`); for (const t of ['accounts', 'posts', 'days', 'state']) assert.equal((await db.query(`select count(*)::int as n from public.sm_social_${t}`)).rows[0].n, 1, t);
    for (const t of ['keys', 'doors']) await refused(`select * from public.sm_social_${t}`); await refused("update public.sm_social_posts set numbers = '{}'"); await refused("delete from public.sm_social_accounts"); await refused("select public.sm_social_lock()"); await refused("select public.sm_social_cron_ok('x')");
  }
  await db.exec(`reset role; ${as('stranger@example.test')}`); assert.equal((await db.query('select count(*)::int as n from public.sm_social_posts')).rows[0].n, 0); await db.exec('rollback');
});
test('Insights: whoever may edit links a post to a card that is there, takes it off, or says it is another one; a viewer does not', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('v@example.test', 'viewer'), ('e@example.test', 'editor'); insert into public.sm_tasks(id, content_id, month, week, stage, item) values ('soc-1', 'c-soc', '2026-12', 3, 'post', 'Reels 1');
    insert into public.sm_social_accounts(id, platform, brand) values ('ig:1', 'ig', 'ab'); insert into public.sm_social_posts(id, account, posted_at, numbers) values ('ig:p1', 'ig:1', now(), '{"organic":5}')`);
  const link = (...a) => db.query('select public.sm_social_card($1, $2, $3)', a), row = async () => (await db.query("select cid, nots, numbers from public.sm_social_posts where id = 'ig:p1'")).rows[0], no = async (re, ...a) => { await db.exec('savepoint s'); await assert.rejects(link(...a), re); await db.exec('rollback to s'); };
  await db.exec(as('v@example.test')); await no(/Not allowed/, 'ig:p1', 'c-soc', '');
  await db.exec(`reset role; ${as('e@example.test')}`); await link('ig:p1', 'c-soc', ''); assert.deepEqual(await row(), { cid: 'c-soc', nots: [], numbers: { organic: 5 } });
  await no(/not there any more/, 'ig:p1', 'c-none', ''); await no(/not there any more/, 'ig:zz', 'c-soc', '');
  await link('ig:p1', '', 'c-soc'); assert.deepEqual(await row(), { cid: '', nots: ['c-soc'], numbers: { organic: 5 } }); await link('ig:p1', 'c-soc', ''); assert.deepEqual((await row()).nots, [], 'linked by hand after all');
  for (let i = 0; i < 30; i++) await link('ig:p1', '', 'c-' + i); assert.ok((await row()).nots.length <= 20); assert.equal((await row()).nots.at(-1), 'c-29'); await db.exec('rollback');
});
test('Insights: an account that is taken away takes its key along; one run at a time', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_social_accounts(id, platform, brand) values ('fb:1', 'fb', 'ab'); insert into public.sm_social_keys(account, token, email) values ('fb:1', 's', 'a@example.test'); delete from public.sm_social_accounts`);
  assert.equal((await db.query('select count(*)::int as n from public.sm_social_keys')).rows[0].n, 0); const lock = async () => (await db.query('select public.sm_social_lock() as l')).rows[0].l, st = async () => (await db.query('select running_since is null as free, last_ok_at is not null as ok, last_error from public.sm_social_state')).rows[0];
  assert.equal(await lock(), true); assert.equal(await lock(), false); await db.query("select public.sm_social_unlock('Meta was away')"); assert.deepEqual(await st(), { free: true, ok: false, last_error: 'Meta was away' });
  assert.equal(await lock(), true); await db.query("select public.sm_social_unlock('')"); assert.deepEqual(await st(), { free: true, ok: true, last_error: null }); await db.exec('rollback');
});
test('Insights: somebody who is no admin any more loses the way to their accounts at Meta; the linked accounts stay', { skip }, async () => {
  await db.exec(`rollback; begin; insert into public.sm_allowed_users(email, role) values ('a@example.test', 'admin'); insert into public.sm_social_doors(email, token) values ('a@example.test', 's'); insert into public.sm_social_accounts(id, platform, brand) values ('fb:1', 'fb', 'ab'); insert into public.sm_social_keys(account, token, email) values ('fb:1', 's', 'a@example.test')`);
  const n = async t => (await db.query(`select count(*)::int as n from public.sm_social_${t}`)).rows[0].n; await db.exec("update public.sm_allowed_users set role = 'admin' where email = 'a@example.test'"); assert.equal(await n('doors'), 1);
  await db.exec("update public.sm_allowed_users set role = 'off' where email = 'a@example.test'"); assert.deepEqual([await n('doors'), await n('keys'), await n('accounts')], [0, 1, 1]); await db.exec('rollback');
});

test('a picture behind the page: everybody has a folder of their own, sees no other, not even an admin, and nobody outside the list can put anything there', { skip }, async () => {
  const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', as = (id, email) => db.exec(`reset role; select set_config('request.jwt.claims', '{"sub":"${id}","email":"${email}","role":"authenticated"}', true); set local role authenticated`);
  const add = async name => { await db.exec('savepoint s'); try { await db.query("insert into storage.objects(bucket_id, name) values ('sm-backgrounds', $1)", [name]); return true; } catch (e) { await db.exec('rollback to s'); return false; } }, seen = async () => (await db.query("select name from storage.objects where bucket_id = 'sm-backgrounds' order by name")).rows.map(r => r.name);
  await db.exec("begin; insert into public.sm_allowed_users(email, role) values ('pic-a@example.test', 'editor'), ('pic-b@example.test', 'admin')");
  await as(A, 'pic-a@example.test'); assert.equal(await add(`${A}/one.webp`), true); assert.equal(await add(`${B}/one.webp`), false); assert.equal(await add('one.webp'), false);
  await as(B, 'pic-b@example.test'); assert.deepEqual(await seen(), []); await db.query("delete from storage.objects where bucket_id = 'sm-backgrounds'"); await as(A, 'pic-a@example.test'); assert.deepEqual(await seen(), [`${A}/one.webp`]);
  await as('00000000-0000-4000-8000-00000000000c', 'stranger@example.test'); assert.equal(await add('00000000-0000-4000-8000-00000000000c/x.webp'), false);
  await as(A, 'pic-a@example.test'); await db.query("delete from storage.objects where bucket_id = 'sm-backgrounds'"); assert.deepEqual(await seen(), []); await db.exec('rollback');
});
