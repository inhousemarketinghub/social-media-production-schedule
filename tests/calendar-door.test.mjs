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
  for (const a of ['start', 'finish', 'get', 'save', 'remove', 'move']) assert.equal((await x.ask('viewer', a, shoot({ id: 'abc123', state: STATE, back: BACK, code: 'good' }))).status, 403, a); assert.equal(x.g.calls.length, 0);
});
test('before the Google keys are there it says so and does nothing else', async () => { const x = world({ env: { GOOGLE_CLIENT_SECRET: '' } }), r = await x.ask('editor', 'state'); assert.deepEqual([r.ok, r.ready], [true, false]); assert.equal((await x.ask('editor', 'start', { state: STATE, back: BACK })).ok, false); assert.equal(x.g.calls.length, 0); });

test('a key pasted with a line break or a space around it works all the same; only blanks count as no key', async () => {
  const x = world({ linked: false, env: { GOOGLE_CLIENT_ID: ' cid\n', GOOGLE_CLIENT_SECRET: 'csecret\r\n' } }), r = await x.ask('editor', 'start', { state: STATE, back: BACK }); assert.equal(new URL(r.url).searchParams.get('client_id'), 'cid');
  assert.equal((await x.ask('editor', 'finish', { code: 'good', back: BACK })).ok, true, 'Google takes both'); assert.equal((await world({ env: { GOOGLE_CLIENT_SECRET: ' \n' } }).ask('editor', 'state')).ready, false);
});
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
  assert.deepEqual(x.g.mails, [['new', 'mei@example.com'], ['new', 'sam@example.com']]); assert.deepEqual(r.events, [{ id: 'abc123', mine: true, tasks: ['t1'], day: '2026-12-24', from: '10:00', to: '13:00', whole: false, place: 'Showroom', guests: [{ id: 'mei@example.com', said: '' }, { id: 'sam@example.com', said: '' }], title: 'Shooting · Maple Studio · Hello', sig: '', note: false }]);
  assert.deepEqual([x.rows()[0].email, x.rows()[0].google], ['editor@x.test', G]);
  const y = world(); await y.ask('editor', 'save', shoot({ whole: true, guests: [], day: '2026-12-31' })); assert.deepEqual([y.event('abc123').start, y.event('abc123').end], [{ date: '2026-12-31' }, { date: '2027-01-01' }], 'a whole day ends on the next day'); assert.deepEqual(y.g.mails, []);
});
test('what others see of it: that there is one, not who comes or what it is called at Google', async () => { const x = world(); await x.ask('editor', 'save', shoot()); const r = await x.ask('admin', 'state'); assert.deepEqual(r.events, [{ mine: false, tasks: ['t1'], day: '2026-12-24', id: 'abc123', by: '', n: 2 }]); assert.doesNotMatch(JSON.stringify(r), /@/); });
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
  let r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual(r.events[0], { id: 'abc123', mine: true, tasks: ['t1'], day: '2026-12-25', from: '14:30', to: '16:00', whole: false, place: 'Rooftop', guests: [{ id: 'mei@example.com', said: '' }, { id: 'sam@example.com', said: 'declined' }], title: 'Shooting · Maple Studio · Hello', sig: '', note: false }); assert.equal(x.rows()[0].day, '2026-12-25');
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
  const x = world(); await x.ask('editor', 'save', shoot()); x.links().push({ email: 'admin@x.test', google: 'boss@example.test', refresh: 'r:boss@example.test' });
  for (const [a, o] of [['remove', { id: 'abc123' }], ['get', { id: 'abc123' }], ['save', shoot({ id: 'abc123', fresh: 'zz' })]]) assert.equal((await x.ask('admin', a, o)).ok, false, a);
  await x.ask('admin', 'save', shoot({ fresh: 'def456', drop: ['abc123'], others: true })); assert.equal(x.event('abc123').status, 'confirmed'); assert.equal(x.rows().length, 2);
  x.links()[0].google = 'new@gmail.com'; assert.equal((await x.ask('editor', 'remove', { id: 'abc123' })).ok, false); assert.equal((await x.ask('editor', 'state')).events.some(e => e.id === 'abc123'), false);
});
test('Google does not let us in any more: it says to link again, and the dead key is gone', async () => { const x = world(); x.g.dead.add('r:' + G); const r = await x.ask('editor', 'save', shoot()); assert.deepEqual([r.ok, r.google], [false, '']); assert.match(r.error, /[Ll]ink/); assert.deepEqual(x.links(), []); assert.equal((await x.ask('editor', 'save', shoot())).ok, false); });
test('Google has trouble: said in plain words, the link stays, nothing is noted as done', async () => {
  const x = world(); x.g.fail = (m, p) => p.startsWith('/calendar') ? Response.json({ error: { message: 'Calendar usage limits exceeded.' } }, { status: 403 }) : null; let r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, false); assert.match(r.error, /usage limits/); assert.equal(x.rows().length, 0); assert.equal(x.links().length, 1);
  x.g.fail = () => new Error('connect ECONNREFUSED'); r = await x.ask('editor', 'save', shoot()); assert.match(r.error, /Google did not answer/); assert.equal(x.links().length, 1); x.g.fail = (m, p) => p === '/token' ? new Response('{}', { status: 503 }) : null; r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, false); assert.equal(x.links().length, 1);
});
/* ---------- found by the independent review ---------- */
test('the same shoot is never put in twice: another tab, a phone, or a window that was opened again', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); const r = await x.ask('editor', 'save', shoot({ fresh: 'def456', tasks: ['t1', 't2'] })); assert.equal(r.ok, false); assert.match(r.error, /in your calendar already/); assert.deepEqual(r.events.map(e => e.id), ['abc123'], 'and the page learns of it');
  assert.equal(x.g.events.size, 1); assert.equal(x.g.mails.length, 2); assert.equal((await x.ask('editor', 'save', shoot({ fresh: 'def456', known: ['abc123'] }))).ok, true, 'the page knows of the other one: it belongs to the shoots that stayed');
});
test('both at the same moment: one event at most', async () => { const x = world(); await Promise.all([x.ask('editor', 'save', shoot()), x.ask('editor', 'save', shoot({ fresh: 'def456' }))]); assert.ok(x.g.events.size <= 1, String(x.g.events.size)); });
test('a colleague added it a moment ago: said first, and added all the same when pressed once more', async () => {
  const x = world(); x.links().push({ email: 'admin@x.test', google: 'boss@example.test', refresh: 'r:boss@example.test' }); await x.ask('admin', 'save', shoot()); x.g.mails.length = 0; let r = await x.ask('editor', 'save', shoot({ fresh: 'def456' })); assert.equal(r.ok, false); assert.match(r.error, /colleague/i); assert.equal(x.g.mails.length, 0);
  r = await x.ask('editor', 'save', shoot({ fresh: 'def456', others: true })); assert.equal(r.ok, true); assert.equal(x.g.events.size, 2);
});
test('Google made it but the answer got lost: there is a trace, it is looked up, and no guest hears of it twice', async () => {
  const x = world(); x.g.lose = true; let r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, false); assert.equal(x.event('abc123').status, 'confirmed'); assert.deepEqual([r.events[0].id, r.events[0].pending], ['abc123', true]);
  assert.match((await x.ask('editor', 'save', shoot({ fresh: 'def456' }))).error, /already/); r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual([r.ok, r.gone, r.events[0].pending, r.events.length], [true, false, undefined, 1]); r = await x.ask('editor', 'save', shoot()); assert.equal(r.ok, true); assert.equal(x.g.mails.length, 2); assert.equal(x.g.events.size, 1);
});
test('it never reached Google: forgotten after a minute, not at once', async () => {
  const x = world(); x.g.fail = (m, p) => m === 'POST' && p.startsWith('/calendar') ? new Error('down') : null; await x.ask('editor', 'save', shoot()); x.g.fail = null; let r = await x.ask('editor', 'get', { id: 'abc123' }); assert.equal(r.ok, false); assert.match(r.error, /in a minute/); assert.equal(x.rows().length, 1);
  x.rows()[0].updated_at = new Date(Date.now() - 12e4).toISOString(); r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual([r.ok, r.gone, r.events], [true, true, []]);
});
test('Google says no: nothing stays behind that looks like an event', async () => { const x = world(); x.g.fail = (m, p) => m === 'POST' && p.startsWith('/calendar') ? Response.json({ error: { message: 'No.' } }, { status: 403 }) : null; const r = await x.ask('editor', 'save', shoot()); assert.deepEqual([r.ok, r.events], [false, []]); });
test('pressed again after a lost answer, with one guest left out: they are left out', async () => {
  const x = world(); x.g.lose = true; await x.ask('editor', 'save', shoot()); const r = await x.ask('editor', 'save', shoot({ guests: ['mei@example.com'] })); assert.equal(r.ok, true); assert.deepEqual(x.event('abc123').attendees.map(a => a.email), ['mei@example.com']); assert.deepEqual(r.events[0].guests.map(g => g.id), ['mei@example.com']);
});
test('nothing differs: Google is not told to change anything, and nobody gets a mail', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); x.g.mails.length = 0; x.g.calls.length = 0; assert.equal((await x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'def456' }))).ok, true); assert.equal(x.g.calls.some(c => c.method === 'PATCH'), false); assert.deepEqual(x.g.mails, []);
});
test('the extra event could not be deleted: pressing again does not mail everybody a second time', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); await x.ask('editor', 'save', shoot({ fresh: 'def456', tasks: ['t2'], guests: [] })); const both = shoot({ id: 'abc123', fresh: 'q1q1q1', tasks: ['t1', 't2'], title: 'Both', drop: ['def456'] }); x.g.fail = m => m === 'DELETE' ? new Error('down') : null; x.g.mails.length = 0;
  assert.equal((await x.ask('editor', 'save', both)).ok, false); assert.equal(x.g.mails.length, 2); x.g.fail = null; const r = await x.ask('editor', 'save', both); assert.deepEqual([r.ok, r.events.length], [true, 1]); assert.equal(x.g.mails.length, 2);
});
test('nobody takes over the event of a colleague by naming it as a new one', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); x.links().push({ email: 'admin@x.test', google: 'boss@example.test', refresh: 'r:boss@example.test' }); const r = await x.ask('admin', 'save', shoot({ tasks: ['t9'], others: true })); assert.equal(r.ok, false); assert.equal(x.rows().length, 1); assert.equal(x.rows()[0].email, 'editor@x.test'); assert.equal(x.g.events.size, 1);
});
test('what was written in Google by hand stays: a title, a text, an end after midnight, several days', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); const e = x.event('abc123'), again = o => x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'def456', ...o }));
  e.summary = 'Big shoot'; e.description = 'Bring the tripod\nParking: gate 3'; await again({ place: 'Rooftop', title: 'New name', notes: 'New note' }); assert.deepEqual([e.summary, e.description, e.location], ['Big shoot', 'Bring the tripod\nParking: gate 3', 'Rooftop']); await again({ place: 'Rooftop', title: 'Newer name', notes: 'Newer note' }); assert.equal(e.description, 'Bring the tripod\nParking: gate 3', 'not the second time either');
  e.start = { dateTime: '2026-12-24T20:00:00+08:00' }; e.end = { dateTime: '2026-12-25T02:00:00+08:00' }; await again({ from: '20:00', to: '23:59', place: 'Hall' }); assert.equal(e.end.dateTime, '2026-12-25T02:00:00+08:00'); await again({ day: '2026-12-26', from: '20:00', to: '23:59', place: 'Hall' }); assert.deepEqual([Date.parse(e.start.dateTime), Date.parse(e.end.dateTime)], ['2026-12-26T20:00:00+08:00', '2026-12-27T02:00:00+08:00'].map(Date.parse), 'another day takes the real length along');
  e.start = { date: '2026-12-24' }; e.end = { date: '2026-12-27' }; await again({ whole: true, place: 'Hall' }); assert.deepEqual([e.start, e.end], [{ date: '2026-12-24' }, { date: '2026-12-27' }]); await again({ whole: true, place: 'Hall', day: '2026-12-28' }); assert.deepEqual([e.start.date, e.end.date], ['2026-12-28', '2026-12-31']);
  await again({ day: '2026-12-28', from: '09:00', to: '10:00' }); assert.deepEqual([e.start.dateTime, e.end.dateTime], ['2026-12-28T09:00:00', '2026-12-28T10:00:00'], 'a time that was chosen here counts');
});
test('a new name reaches the guests when nobody wrote another one in Google', async () => { const x = world(); await x.ask('editor', 'save', shoot()); await x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'def456', title: 'New name', notes: 'New note', sig: 's2', note: true })); const e = x.event('abc123'); assert.deepEqual([e.summary, e.description], ['New name', 'New note']); const [r] = (await x.ask('editor', 'state')).events; assert.deepEqual([r.title, r.sig, r.note], ['New name', 's2', true]); });
test('an event in another Google account of their own is called theirs, not a colleague\'s', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); x.links()[0].google = 'new@gmail.com'; x.links()[0].refresh = 'r:new@gmail.com'; let r = await x.ask('editor', 'state'); assert.deepEqual(r.events, [{ mine: false, own: true, tasks: ['t1'], day: '2026-12-24' }]); r = await x.ask('editor', 'save', shoot({ fresh: 'def456' })); assert.match(r.error, /other Google Calendar/);
});
test('a long place that was written in Google does not block the next change', async () => { const x = world(); await x.ask('editor', 'save', shoot()); x.event('abc123').location = 'x'.repeat(1500); const [e] = (await x.ask('editor', 'get', { id: 'abc123' })).events; assert.equal((await x.ask('editor', 'save', shoot({ id: 'abc123', fresh: 'def456', place: e.place, title: 'Other' }))).ok, true); assert.equal(x.event('abc123').location.length, 1500); });
test('two people share one Google account: one unlinks, the other stays linked', async () => { const x = world(); x.links().push({ email: 'admin@x.test', google: G, refresh: 'r:' + G }); await x.ask('editor', 'unlink'); assert.equal(x.g.dead.size, 0); assert.equal((await x.ask('admin', 'save', shoot())).ok, true); await x.ask('admin', 'unlink'); assert.equal(x.g.dead.size, 1); });
test('a dead key takes only its own link away, not the one that was made a second ago', async () => {
  const x = world(); x.links()[0].linked_at = 'old'; x.links()[0].refresh = 'r:dead@gmail.com'; x.g.dead.add('r:dead@gmail.com'); x.g.fail = (m, p) => { if (p === '/token') { x.g.fail = null; Object.assign(x.links()[0], { refresh: 'r:' + G, linked_at: 'new' }); } return null; }; await x.ask('editor', 'save', shoot()); assert.equal(x.links().length, 1); assert.equal(x.links()[0].linked_at, 'new');
});
test('whose calendar it is does not become a guest', async () => { const x = world(); const r = await x.ask('editor', 'save', shoot({ guests: [G, 'mei@example.com'] })); assert.deepEqual(r.events[0].guests.map(g => g.id), ['mei@example.com']); assert.deepEqual(x.event('abc123').attendees.map(a => a.email), ['mei@example.com']); });
test('nonsense is not sent on', async () => {
  const x = world(); for (const o of [{ fresh: 'ABC-1' }, { fresh: '' }, { day: '2026-02-30' }, { from: '13:00', to: '10:00' }, { from: 'noon' }, { title: '' }, { title: 'x'.repeat(400) }, { guests: ['nobody'] }, { guests: Array(60).fill('a@b.co') }, { tasks: [] }, { tasks: 'x' }, { notes: 'x'.repeat(9000) }, { drop: 'x' }]) assert.equal((await x.ask('editor', 'save', shoot(o))).status, 400, JSON.stringify(o).slice(0, 60)); assert.equal(x.g.calls.length, 0);
});
test('its copies are the same as the originals', () => { const f = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), d = 'supabase/functions/'; assert.equal(f(d + 'calendar/rest.js'), f(d + 'reminders/rest.js')); assert.equal(f(d + 'calendar/invite-rules.js'), f('js/invite-rules.js')); assert.match(f('supabase/config.toml'), /\[functions\.calendar\]\nverify_jwt = false/); });

/* ---------- a shoot of several days ---------- */
test('a shoot of several days is one event over all of them, whole days, and a longer or shorter one is changed', async () => {
  const x = world(), many = o => shoot({ whole: true, until: '2026-12-26', ...o }); let r = await x.ask('editor', 'save', many()); assert.equal(r.ok, true, r.error); const e = () => x.event('abc123'); assert.deepEqual([e().start.date, e().end.date], ['2026-12-24', '2026-12-27']); assert.deepEqual([r.events[0].day, r.events[0].until], ['2026-12-24', '2026-12-26']);
  r = await x.ask('editor', 'save', many({ id: 'abc123', until: '2026-12-28' })); assert.equal(e().end.date, '2026-12-29'); assert.equal(r.events[0].until, '2026-12-28'); r = await x.ask('editor', 'save', many({ id: 'abc123', day: '2026-12-25', until: '2026-12-26' })); assert.deepEqual([e().start.date, e().end.date], ['2026-12-25', '2026-12-27']);
  r = await x.ask('editor', 'save', shoot({ id: 'abc123' })); assert.equal(e().start.dateTime, '2026-12-24T10:00:00'); assert.equal(r.events[0].until, undefined);
  for (const o of [{ until: '2026-12-24' }, { until: '2026-12-20' }, { until: 'x' }, { whole: false }]) assert.equal((await world().ask('editor', 'save', many(o))).status, 400, JSON.stringify(o));
});
test('moved in Google by hand, it is seen to be on other days; days that were added there stay when only the place changes', async () => {
  const x = world(), many = o => shoot({ whole: true, until: '2026-12-26', ...o }); await x.ask('editor', 'save', many()); Object.assign(x.event('abc123'), { start: { date: '2026-12-28' }, end: { date: '2026-12-31' } }); const r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual([r.events[0].day, r.events[0].until], ['2026-12-28', '2026-12-30']);
  await x.ask('editor', 'save', many({ id: 'abc123' })); assert.deepEqual([x.event('abc123').start.date, x.event('abc123').end.date], ['2026-12-24', '2026-12-27']); x.event('abc123').end = { date: '2026-12-29' }; await x.ask('editor', 'save', many({ id: 'abc123', place: 'Studio' })); assert.deepEqual([x.event('abc123').location, x.event('abc123').end.date], ['Studio', '2026-12-29']);
});

test('a colleague has the same shoot with another length: that is another event, and adding ours is not refused', async () => {
  const x = world(); x.s.tables.sm_calendar_events.push({ id: 'theirs', email: 'admin@x.test', google: 'boss@example.test', day: '2026-12-24', tasks: ['t1'], value: { from: '10:00', to: '13:00' }, updated_at: new Date().toISOString() });
  assert.equal((await x.ask('editor', 'save', shoot({ whole: true, until: '2026-12-26' }))).ok, true); const y = world(); y.s.tables.sm_calendar_events.push({ id: 'theirs', email: 'admin@x.test', google: 'boss@example.test', day: '2026-12-24', tasks: ['t1'], value: { from: '10:00', to: '13:00', until: '2026-12-26', day0: '2026-12-24' }, updated_at: new Date().toISOString() }); assert.match((await y.ask('editor', 'save', shoot({ whole: true, until: '2026-12-26' }))).error, /colleague/);
});

/* ---------- the shoot got another day, and the event is in the calendar of a colleague ---------- */
const FRI = '2026-12-25', card = (id, o = {}) => ({ id, stage: 'shoot', work_date: FRI, work_span: 0, ...o });
async function apart(o = {}, cards = [card('t1')]) { const x = world(); x.s.tables.sm_tasks = cards; x.s.tables.sm_user_settings = [{ email: 'editor@x.test', value: { me: { notion: 'n-1' } } }]; await x.ask('editor', 'save', shoot(o)); x.g.mails.length = 0; x.g.calls.length = 0; return x; }
test('somebody else moves the event along: another day, the same hours, guests, name and place, and Google writes to the guests', async () => {
  const x = await apart(), was = { ...x.event('abc123') }, seen = (await x.ask('admin', 'state')).events[0]; assert.deepEqual([seen.id, seen.by, seen.n], ['abc123', 'n-1', 2]); assert.doesNotMatch(JSON.stringify(seen), /@/);
  const r = await x.ask('admin', 'move', { id: 'abc123', day: FRI }), e = x.event('abc123'); assert.equal(r.ok, true, r.error); assert.equal(Date.parse(e.start.dateTime) - Date.parse('2026-12-25T10:00:00+08:00'), 0); assert.equal(Date.parse(e.end.dateTime) - Date.parse('2026-12-25T13:00:00+08:00'), 0);
  assert.deepEqual([e.summary, e.location, e.description], [was.summary, was.location, was.description]); assert.deepEqual(e.attendees.map(a => a.email), ['mei@example.com', 'sam@example.com']); assert.equal(x.g.mails.length, 2); assert.equal(r.events[0].day, FRI); assert.equal(x.rows()[0].email, 'editor@x.test'); assert.equal(x.rows()[0].value.sig, ''); assert.equal(x.rows().length, 1);
  x.g.calls.length = 0; x.g.mails.length = 0; await x.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.equal(x.g.mails.length, 0, 'there already: nobody gets a mail');
});
test('it goes only to the day the schedule has, and only when all its shoots went there', async () => {
  const x = await apart(); let r = await x.ask('admin', 'move', { id: 'abc123', day: '2026-12-28' }); assert.equal(r.ok, false); assert.match(r.error, /another day by now/); assert.equal(x.g.mails.length, 0);
  const two = await apart({ tasks: ['t1', 't2'] }, [card('t1'), card('t2', { work_date: '2026-12-24' })]); r = await two.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.equal(r.ok, false); assert.match(r.error, /other shoots/); assert.equal(two.g.mails.length, 0);
  const left = await apart({ tasks: ['t1', 't2'] }, [card('t1')]); assert.equal((await left.ask('admin', 'move', { id: 'abc123', day: FRI })).ok, true, 'the other one is deleted'); for (const o of [{ id: 'abc123' }, { id: 'X!', day: FRI }, { id: 'abc123', day: 'soon' }, { id: 'abc123', day: FRI, until: '2026-12-24' }]) assert.equal((await x.ask('admin', 'move', o)).status, 400);
});
test('their calendar cannot be reached: said about them, not about whoever asked', async () => {
  const x = await apart(); x.g.dead.add('r:' + G); let r = await x.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.equal(r.ok, false); assert.match(r.error, /[Tt]hey have to link/); const y = await apart(); y.links().length = 0; r = await y.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.match(r.error, /[Tt]hey have to link/); assert.equal('id' in (await y.ask('admin', 'state')).events[0], false, 'and it is not offered');
  const z = await apart(); z.event('abc123').status = 'cancelled'; r = await z.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.match(r.error, /deleted in Google/); assert.equal(r.events.length, 0);
});
test('longer or shorter than before: whole days, and a day somebody moved by hand in Google is where it starts from', async () => {
  const x = await apart({}, [card('t1', { work_span: 1 })]); let r = await x.ask('admin', 'move', { id: 'abc123', day: FRI, until: '2026-12-26' }); assert.equal(r.ok, true, r.error); assert.deepEqual([x.event('abc123').start.date, x.event('abc123').end.date], [FRI, '2026-12-27']); assert.deepEqual([r.events[0].day, r.events[0].until], [FRI, '2026-12-26']);
  x.s.tables.sm_tasks[0].work_span = 0; r = await x.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.deepEqual([x.event('abc123').start.date, x.event('abc123').end.date, r.events[0].until], [FRI, '2026-12-26', undefined]);
  const y = await apart(); y.event('abc123').start = { dateTime: '2026-12-28T02:00:00Z' }; y.event('abc123').end = { dateTime: '2026-12-28T06:00:00Z' }; await y.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.deepEqual([y.event('abc123').start.dateTime, y.event('abc123').end.dateTime].map(v => new Date(v).toISOString()), ['2026-12-25T02:00:00.000Z', '2026-12-25T06:00:00.000Z']);
});

/* ---------- reminders and the note ---------- */
const pop = (...m) => ({ useDefault: false, overrides: m.map(minutes => ({ method: 'popup', minutes })) });
test('reminders go in with the event, and nothing is said about them when the setting of Google is meant', async () => {
  const x = world(); let r = await x.ask('editor', 'save', shoot({ remind: [1440, 60] })); assert.equal(r.ok, true, r.error); assert.deepEqual(x.event('abc123').reminders, pop(1440, 60)); assert.deepEqual(r.events[0].remind, [1440, 60]);
  const y = world(); r = await y.ask('editor', 'save', shoot({ remind: null })); assert.equal(y.event('abc123').reminders, undefined); assert.equal(r.events[0].remind, undefined); const z = world(); await z.ask('editor', 'save', shoot({ remind: [] })); assert.deepEqual(z.event('abc123').reminders, pop());
  for (const remind of [[-1], [50000], ['60'], [1, 2, 3, 4, 5, 6], 'x', [1.5]]) assert.equal((await x.ask('editor', 'save', shoot({ remind }))).status, 400, JSON.stringify(remind));
});
test('only the reminder is changed: the guests get no mail; with something else they get one', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); x.g.mails.length = 0; await x.ask('editor', 'save', shoot({ id: 'abc123', remind: [30] })); assert.deepEqual(x.event('abc123').reminders, pop(30)); assert.equal(x.g.mails.length, 0);
  await x.ask('editor', 'save', shoot({ id: 'abc123', remind: null })); assert.equal(x.event('abc123').reminders.useDefault, true); assert.equal(x.g.mails.length, 0); await x.ask('editor', 'save', shoot({ id: 'abc123', remind: [60], place: 'Warehouse' })); assert.equal(x.g.mails.length, 2, 'one for each guest'); assert.deepEqual(x.event('abc123').reminders, pop(60));
});
test('a reminder chosen in Google is seen, stays when nothing is said about it, and a mail reminder is never lost', async () => {
  const x = world(); await x.ask('editor', 'save', shoot()); x.event('abc123').reminders = { useDefault: false, overrides: [{ method: 'email', minutes: 1440 }, { method: 'popup', minutes: 15 }] }; const r = await x.ask('editor', 'get', { id: 'abc123' }); assert.deepEqual(r.events[0].remind, [15]);
  await x.ask('editor', 'save', shoot({ id: 'abc123', place: 'Warehouse' })); assert.equal(x.event('abc123').reminders.overrides.length, 2); await x.ask('editor', 'save', shoot({ id: 'abc123', place: 'Warehouse', remind: [60] })); assert.deepEqual(x.event('abc123').reminders.overrides, [{ method: 'email', minutes: 1440 }, { method: 'popup', minutes: 60 }]);
});
test('moved along by a colleague: the reminder stays, and becomes one for whole days when the shoot does', async () => {
  const x = await apart({ remind: [60] }); await x.ask('admin', 'move', { id: 'abc123', day: FRI }); assert.deepEqual(x.event('abc123').reminders, pop(60)); const y = await apart({ remind: [60] }, [card('t1', { work_span: 1 })]); await y.ask('admin', 'move', { id: 'abc123', day: FRI, until: '2026-12-26' }); assert.deepEqual(y.event('abc123').reminders, pop(360));
});
test('the note that was written for the event is kept with it, and only its owner gets it back', async () => {
  const x = world(); let r = await x.ask('editor', 'save', shoot({ text: 'Gate 3' })); assert.equal(r.events[0].text, 'Gate 3'); assert.doesNotMatch(JSON.stringify(await x.ask('admin', 'state')), /Gate 3/); assert.equal((await x.ask('editor', 'save', shoot({ text: 'x'.repeat(3001) }))).status, 400);
});
test('a text written in Google by hand: said, kept, and replaced only by a note that was written on purpose', async () => {
  const x = world(); await x.ask('editor', 'save', shoot({ text: 'Gate 3' })); x.event('abc123').description = 'By hand'; let r = await x.ask('editor', 'get', { id: 'abc123' }); assert.equal(r.events[0].hand, true);
  await x.ask('editor', 'save', shoot({ id: 'abc123', text: 'Gate 3', notes: 'New list' })); assert.equal(x.event('abc123').description, 'By hand'); r = await x.ask('editor', 'save', shoot({ id: 'abc123', text: 'Gate 5', notes: 'Note: Gate 5', rewrite: true })); assert.equal(x.event('abc123').description, 'Note: Gate 5'); assert.equal(r.events[0].hand, undefined);
});
