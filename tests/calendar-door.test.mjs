/* The door of the calendar function: linking a Google account, and making, changing and deleting the event of a shoot day in it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDoor } from '../supabase/functions/calendar/door.js';
import { server, claudeToken } from './fake-rest.mjs';
import { fakeGoogle } from './fake-google.mjs';

const SITE = 'https://inhousemarketinghub.github.io', BACK = SITE + '/social-media-production-schedule/', STATE = 'a'.repeat(32), G = 'mei.studio@gmail.com';
function world({ env = {}, linked = true } = {}) {
  const s = server({ sm_allowed_users: [...['admin', 'editor', 'viewer', 'off'].map(role => ({ email: role + '@x.test', role }))], sm_calendar_links: linked ? [{ email: 'editor@x.test', google: G, refresh: 'r:' + G }] : [], sm_calendar_events: [] }), g = fakeGoogle();
  s.users = { admin: 'admin@x.test', editor: 'Editor@x.test', viewer: 'viewer@x.test', off: 'off@x.test', other: 'other@x.test', [claudeToken('editor')]: 'editor@x.test' };
  const door = makeDoor({ env: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'csecret', ...env }, fetch: (u, i) => /google(apis|\.com)/.test(new URL(u).host) ? g.fetch(u, i) : s.fetch(u, i) });
  const ask = async (who, action, o = {}, origin = SITE) => { const r = await door(new Request('https://x.supabase.co/functions/v1/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...(who ? { Authorization: 'Bearer ' + who } : {}) }, body: JSON.stringify({ action, ...o }) })); return { status: r.status, ...(await r.json()) }; };
  return { s, g, ask, links: () => s.tables.sm_calendar_links, rows: () => s.tables.sm_calendar_events, event: (id, mail = 'mei.studio@gmail.com') => g.events.get(mail + '/' + id) };
}
const shoot = o => ({ fresh: 'abc123', tasks: ['t1'], day: '2026-12-24', from: '10:00', to: '13:00', whole: false, title: 'Shooting · Maple Studio · Hello', place: 'Showroom', notes: 'Bring the tripod', guests: ['mei@example.com', 'sam@example.com'], ...o });

test('only people of the schedule, and only our own page; Claude does not come in here', async () => {
  const x = world(); assert.equal((await x.ask(null, 'state')).status, 401); assert.equal((await x.ask('nonsense', 'state')).status, 401); for (const w of ['other', 'off', claudeToken('editor')]) assert.equal((await x.ask(w, 'state')).status, 403, w);
  assert.equal((await x.ask('editor', 'state', {}, 'https://evil.example')).status, 403); assert.equal((await x.ask('editor', 'nothing')).status, 400);
  for (const a of ['start', 'finish', 'get', 'save', 'remove']) assert.equal((await x.ask('viewer', a, shoot({ id: 'abc123', state: STATE, back: BACK, code: 'good' }))).status, 403, a); assert.equal(x.g.calls.length, 0);
});
test('before the Google keys are there it says so and does nothing else', async () => { const x = world({ env: { GOOGLE_CLIENT_SECRET: '' } }), r = await x.ask('editor', 'state'); assert.deepEqual([r.ok, r.ready], [true, false]); assert.equal((await x.ask('editor', 'start', { state: STATE, back: BACK })).ok, false); assert.equal(x.g.calls.length, 0); });

test('linking: Google is asked for as little as possible, and for a key that lasts', async () => {
  const x = world({ linked: false }); let r = await x.ask('editor', 'state'); assert.deepEqual([r.ready, r.google, r.events], [true, '', []]);
  r = await x.ask('editor', 'start', { state: STATE, back: BACK }); const u = new URL(r.url), q = Object.fromEntries(u.searchParams); assert.equal(u.origin + u.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.deepEqual(q, { client_id: 'cid', redirect_uri: BACK, response_type: 'code', scope: 'openid email https://www.googleapis.com/auth/calendar.events.owned', access_type: 'offline', prompt: 'consent select_account', state: STATE }); assert.doesNotMatch(r.url, /csecret/);
  for (const back of ['https://evil.example/', 'http://localhost:9/x', 'nonsense', BACK + '?a=1#b']) assert.equal((await x.ask('editor', 'start', { state: STATE, back })).status, 400, back); assert.equal((await x.ask('editor', 'start', { state: 'short', back: BACK })).status, 400);
  r = await x.ask('editor', 'finish', { code: 'good', back: BACK }); assert.deepEqual([r.ok, r.google], [true, G]); assert.equal(x.g.back, BACK); assert.deepEqual(x.links(), [{ email: 'editor@x.test', google: G, refresh: 'r:Mei.Studio@gmail.com', linked_at: x.links()[0].linked_at }]);
  assert.doesNotMatch(JSON.stringify(r), /r:|a:Mei|csecret/, 'the key never reaches the page');
});
test('linking goes wrong: an old code, the calendar not ticked at Google, or no lasting key: nothing is kept', async () => {
  const x = world({ linked: false }); let r = await x.ask('editor', 'finish', { code: 'stale', back: BACK }); assert.equal(r.ok, false); assert.match(r.error, /Try again/);
  x.g.scope = 'openid email'; r = await x.ask('editor', 'finish', { code: 'good', back: BACK }); assert.match(r.error, /[Tt]ick/); assert.ok(x.g.dead.has('r:Mei.Studio@gmail.com'), 'what is not used is given back');
  x.g.scope += ' https://www.googleapis.com/auth/calendar.events.owned'; x.g.codes.once = { mail: 'a@b.co', once: true }; r = await x.ask('editor', 'finish', { code: 'once', back: BACK }); assert.equal(r.ok, false); assert.deepEqual(x.links(), []);
});
test('unlinking gives the key back to Google; when Google does not answer it is thrown away all the same', async () => {
  const x = world(); let r = await x.ask('editor', 'unlink'); assert.deepEqual([r.ok, r.google], [true, '']); assert.deepEqual(x.links(), []); assert.ok(x.g.dead.has('r:' + G));
  const y = world(); y.g.fail = () => new Error('down'); r = await y.ask('editor', 'unlink'); assert.equal(r.ok, true); assert.deepEqual(y.links(), []); assert.equal((await world({ linked: false }).ask('viewer', 'unlink')).ok, true);
});

test('a new event: in their own calendar, in our time, and Google writes to the guests', async () => {
  const x = world(), r = await x.ask('editor', 'save', shoot()), e = x.event('abc123'); assert.equal(r.ok, true); assert.equal(r.id, 'abc123');
  assert.deepEqual(e.start, { dateTime: '2026-12-24T10:00:00', timeZone: 'Asia/Kuala_Lumpur' }); assert.deepEqual(e.end, { dateTime: '2026-12-24T13:00:00', timeZone: 'Asia/Kuala_Lumpur' }); assert.deepEqual([e.summary, e.location, e.description], ['Shooting · Maple Studio · Hello', 'Showroom', 'Bring the tripod']);
  assert.deepEqual(x.g.mails, [['new', 'mei@example.com'], ['new', 'sam@example.com']]); assert.deepEqual(r.events, [{ id: 'abc123', mine: true, tasks: ['t1'], day: '2026-12-24', from: '10:00', to: '13:00', whole: false, place: 'Showroom', guests: [{ id: 'mei@example.com', said: '' }, { id: 'sam@example.com', said: '' }] }]);
  assert.deepEqual([x.rows()[0].email, x.rows()[0].google], ['editor@x.test', G]);
  const y = world(); await y.ask('editor', 'save', shoot({ whole: true, guests: [], day: '2026-12-31' })); assert.deepEqual([y.event('abc123').start, y.event('abc123').end], [{ date: '2026-12-31' }, { date: '2027-01-01' }], 'a whole day ends on the next day'); assert.deepEqual(y.g.mails, []);
});
test('what others see of it: that there is one, not who comes', async () => { const x = world(); await x.ask('editor', 'save', shoot()); const r = await x.ask('admin', 'state'); assert.deepEqual(r.events, [{ id: 'abc123', mine: false, tasks: ['t1'], day: '2026-12-24' }]); assert.doesNotMatch(JSON.stringify(r), /@/); });
test('pressed again after the answer got lost: one event, one invitation', async () => {
  const x = world(); x.s.fail = (m, n) => m === 'POST' && n === 'sm_calendar_events'; let r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, false); assert.equal(x.rows().length, 0); x.s.fail = null;
  r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, true); assert.equal(x.g.events.size, 1); assert.equal(x.rows().length, 1); assert.equal(x.g.mails.filter(m => m[0] === 'new').length, 2);
});
test('changing one: day, time and guests; who is still invited keeps the answer they gave, and who was added in Google stays', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); const e = x.event('abc123'); e.attendees[0].responseStatus = 'accepted'; e.attendees.push({ email: 'driver@example.com', responseStatus: 'accepted' }); e.colorId = '5'; x.g.mails.length = 0;
  const r = await x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'def456', day: '2026-12-26', whole: true, tasks: ['t1', 't2'], guests: ['mei@example.com', 'kim@example.com'] }));
  assert.equal(r.id, 'abc123'); assert.deepEqual([e.start, e.end], [{ date: '2026-12-26' }, { date: '2026-12-27' }]); assert.equal(e.colorId, '5'); assert.deepEqual(e.attendees.map(a => [a.email, a.responseStatus]), [['mei@example.com', 'accepted'], ['kim@example.com', 'needsAction'], ['driver@example.com', 'accepted']]);
  assert.deepEqual([x.rows().length, x.rows()[0].day, x.rows()[0].tasks], [1, '2026-12-26', ['t1', 't2']]); assert.ok(x.g.mails.every(m => m[0] === 'changed')); await x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'q1q1q1' })); assert.equal(e.start.date, undefined); assert.equal(e.start.dateTime, '2026-12-24T10:00:00');
});
test('looked at before it is changed: what was changed in Google by hand counts, and one that is gone is forgotten', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); const e = x.event('abc123'); e.start = { dateTime: '2026-12-25T06:30:00Z' }; e.end = { dateTime: '2026-12-25T17:00:00+09:00' }; e.location = 'Rooftop'; e.attendees[1].responseStatus = 'declined';
  let r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual(r.events[0], { id: 'abc123', mine: true, tasks: ['t1'], day: '2026-12-25', from: '14:30', to: '16:00', whole: false, place: 'Rooftop', guests: [{ id: 'mei@example.com', said: '' }, { id: 'sam@example.com', said: 'declined' }] }); assert.equal(x.rows()[0].day, '2026-12-25');
  e.start = { date: '2026-12-28' }; e.end = { date: '2026-12-29' }; r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual([r.events[0].day, r.events[0].whole, r.events[0].from], ['2026-12-28', true, '14:30']);
  e.status = 'cancelled'; r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual([r.ok, r.gone, r.events], [true, true, []]); assert.equal((await x.ask('admin', 'get', { id: 'abc123' })).ok, false);
});
test('deleted in Google meanwhile: saving makes a new one instead', async () => { const x = world(); await x.ask('editor', 'save', shoot()); x.event('abc123').status = 'cancelled'; const r = await x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'def456' })); assert.deepEqual([r.ok, r.id, r.events.length], [true, 'def456', 1]); assert.equal(x.event('def456').status, 'confirmed'); });
test('deleting: the guests hear of it, and one that is gone already is no mistake', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); x.g.mails.length = 0; let r = await x.ask('editor', 'remove', { id: 'abc123' }); assert.deepEqual([r.ok, r.events, x.event('abc123').status], [true, [], 'cancelled']); assert.deepEqual(x.g.mails, [['off', 'mei@example.com'], ['off', 'sam@example.com']]);
  await x.ask('editor', 'save', shoot({ fresh: 'def456' })); x.event('def456').status = 'cancelled'; r = await x.ask('editor', 'remove', { id: 'def456' }); assert.deepEqual([r.ok, r.events], [true, []]);
});
test('two events that became one shoot day: one is changed, the other goes', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); await x.ask('editor', 'save', shoot({ fresh: 'def456', tasks: ['t2'], day: '2026-12-25' })); const r = await x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'q1q1q1', tasks: ['t1', 't2'], drop: ['def456'] }));
  assert.deepEqual(r.events.map(e => e.id), ['abc123']); assert.equal(x.event('def456').status, 'cancelled');
});
test('nobody reaches an event of somebody else, or one in a calendar that is not linked now', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); x.links().push({ email: 'admin@x.test', google: 'boss@gmail.com', refresh: 'r:boss@gmail.com' });
  for (const [a, o] of [['remove', { id: 'abc123' }], ['get', { id: 'abc123' }], ['save', shoot({ id: 'abc123', fresh: 'zz' })]]) assert.equal((await x.ask('admin', a, o)).ok, false, a);
  await x.ask('admin', 'save', shoot({ fresh: 'def456', drop: ['abc123'] })); assert.equal(x.event('abc123').status, 'confirmed'); assert.equal(x.rows().length, 2);
  x.links()[0].google = 'new@gmail.com'; assert.equal((await x.ask('editor', 'remove', { id: 'abc123' })).ok, false); assert.equal((await x.ask('editor', 'state')).events.find(e => e.id === 'abc123').mine, false);
});
test('Google does not let us in any more: it says to link again, and the dead key is gone', async () => { const x = world(); x.g.dead.add('r:' + G); const r = await x.ask('editor', 'save', shoot()); assert.deepEqual([r.ok, r.google], [false, '']); assert.match(r.error, /[Ll]ink/); assert.deepEqual(x.links(), []); assert.equal((await x.ask('editor', 'save', shoot())).ok, false); });
test('Google has trouble: said in plain words, the link stays, nothing is noted as done', async () => {
  const x = world(); x.g.fail = (m, p) => p.startsWith('/calendar') ? Response.json({ error: { message: 'Calendar usage limits exceeded.' } }, { status: 403 }) : null; let r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, false); assert.match(r.error, /usage limits/); assert.equal(x.rows().length, 0); assert.equal(x.links().length, 1);
  x.g.fail = () => new Error('connect ECONNREFUSED'); r = await x.ask('editor', 'save', shoot()); assert.match(r.error, /Google did not answer/); assert.equal(x.links().length, 1); x.g.fail = (m, p) => p === '/token' ? new Response('{}', { status: 503 }) : null; r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, false); assert.equal(x.links().length, 1);
});
test('nonsense is not sent on', async () => {
  const x = world(); for (const o of [{ fresh: 'ABC-1' }, { fresh: '' }, { day: '2026-02-30' }, { from: '13:00', to: '10:00' }, { from: 'noon' }, { title: '' }, { title: 'x'.repeat(400) }, { guests: ['nobody'] }, { guests: Array(60).fill('a@b.co') }, { tasks: [] }, { tasks: 'x' }, { notes: 'x'.repeat(9000) }, { drop: 'x' }]) assert.equal((await x.ask('editor', 'save', shoot(o))).status, 400, JSON.stringify(o).slice(0, 60)); assert.equal(x.g.calls.length, 0);
});
test('its copies are the same as the originals', () => { const f = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), d = 'supabase/functions/'; assert.equal(f(d + 'calendar/rest.js'), f(d + 'reminders/rest.js')); assert.equal(f(d + 'calendar/invite-rules.js'), f('js/invite-rules.js')); assert.match(f('supabase/config.toml'), /\[functions\.calendar\]\nverify_jwt = false/); });
