/* Insights in the cloud: who may do what, what is read at Meta and kept, and what happens when something goes wrong. Made-up accounts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDoor } from '../supabase/functions/social/door.js';
import { halvesOf, plainOf } from '../supabase/functions/social/meta.js';
import { server, claudeToken } from './fake-rest.mjs';
import { fakeMeta } from './fake-meta.mjs';

const SITE = 'https://inhousemarketinghub.github.io', T0 = Date.parse('2026-12-20T04:00:00Z'), BACK = SITE + '/schedule/';
const ago = d => new Date(T0 - d * 864e5).toISOString().replace('.000Z', '+0000');
function world({ env = {}, meta = {} } = {}) {
  const g = fakeMeta(meta), s = server({ sm_allowed_users: ['admin', 'editor', 'viewer'].map(role => ({ email: role + '@x.test', role })), sm_meta: [{ key: 'settings', value: { brands: [{ id: 'ab', name: 'Alpha' }, { id: 'cd', name: 'Beta' }] } }], sm_social_state: [{ id: 1, last_try_at: null }], sm_social_accounts: [], sm_social_posts: [], sm_social_days: [], sm_social_keys: [], sm_social_doors: [] }), x = { g, s, t: T0, errors: [], jobs: [] }; let locked = false;
  s.users = { admin: 'admin@x.test', editor: 'editor@x.test', viewer: 'viewer@x.test', other: 'other@x.test' };
  s.rpc = (name, a) => { if (name === 'sm_social_cron_ok') return a.key === 'word'; if (name === 'sm_social_lock') { if (locked) return false; s.tables.sm_social_state[0].last_try_at = new Date(x.t).toISOString(); return locked = true; } locked = false; x.errors.push(a.p_error); return null; };
  g.page('100', 'Alpha', '900'); g.page('200', 'Beta');
  g.media['900'] = [{ id: 'm1', caption: 'Harbour house', media_type: 'VIDEO', media_product_type: 'REELS', permalink: 'https://ig.test/reel/m1', thumbnail_url: 'https://pic.test/m1', timestamp: ago(1), like_count: 30, comments_count: 2, n: { views: 900, total_views: 1500, reach: 700, saved: 4, shares: 5, ig_reels_avg_watch_time: 6240 } }, { id: 'm2', media_type: 'CAROUSEL_ALBUM', media_product_type: 'FEED', permalink: 'https://ig.test/p/m2', media_url: 'https://pic.test/m2', timestamp: ago(9), like_count: 3, comments_count: 0, n: { views: 80, total_views: 80, reach: 60 } }, { id: 'st', media_type: 'IMAGE', media_product_type: 'STORY', timestamp: ago(9), n: {} }, { id: 'm3', media_type: 'IMAGE', media_product_type: 'FEED', permalink: 'https://ig.test/p/m3', media_url: 'https://pic.test/m3', timestamp: ago(120), like_count: 1, comments_count: 0, n: { views: 20 } }];
  g.posts['100'] = [{ id: '100_1', message: 'Hello', created_time: ago(2), permalink_url: 'https://fb.test/reel/1', full_picture: 'https://pic.test/f1', attachments: { data: [{ media_type: 'video' }] }, shares: { count: 2 }, reactions: { summary: { total_count: 9 } }, comments: { summary: { total_count: 1 } }, n: { post_media_view: { 0: 300, 1: 200 }, post_total_media_view_unique: 350, post_clicks: 12 } }];
  const door = makeDoor({ env: { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', META_APP_ID: 'app', META_APP_SECRET: 'shh', ...env }, now: () => x.t, later: p => { x.jobs.push(p); }, fetch: (u, i) => String(u).startsWith('https://graph.facebook.com') ? g.fetch(u, i) : s.fetch(u, i) }); x.slow = 0; const real = g.fetch; g.fetch = async (...a) => { x.t += x.slow; if (x.during) await x.during(); return real(...a); };
  x.ask = async (who, body, headers = {}) => { const r = await door(new Request('https://x.supabase.co/functions/v1/social', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: SITE, ...(who ? { Authorization: 'Bearer ' + who } : {}), ...headers }, body: JSON.stringify(body) })), d = await r.json(); await Promise.all(x.jobs.splice(0)); return { status: r.status, d }; };
  x.run = () => { x.t += 6 * 36e5; return x.ask(null, { action: 'run' }, { 'x-cron-key': 'word' }); }; x.link = async (ids = ['ig:900', 'fb:100'], brand = 'ab') => { await x.ask('admin', { action: 'finish', code: 'good', back: BACK }); return x.ask('admin', { action: 'connect', brand, ids }); };
  x.post = i => s.tables.sm_social_posts.find(p => p.id === i); x.acc = i => s.tables.sm_social_accounts.find(a => a.id === i); return x;
}

test('who may do what: only an admin connects, only the timer runs it, and somebody\'s Claude gets nothing', async () => {
  const x = world(); assert.equal((await x.ask(null, { action: 'state' })).status, 401); assert.equal((await x.ask('other', { action: 'state' })).status, 403); x.s.users[claudeToken('admin')] = 'admin@x.test'; assert.equal((await x.ask(claudeToken('admin'), { action: 'state' })).status, 403);
  assert.deepEqual((await x.ask('viewer', { action: 'state' })).d, { ok: true, ready: true, door: '' }); for (const who of ['viewer', 'editor']) for (const action of ['start', 'finish', 'accounts', 'connect', 'disconnect', 'refresh']) assert.equal((await x.ask(who, { action })).status, 403, who + ' ' + action);
  assert.equal((await x.ask('admin', { action: 'run' })).status, 400); assert.equal((await x.ask(null, { action: 'run' }, { 'x-cron-key': 'no' })).status, 401); assert.equal((await x.ask(null, { action: 'connect' }, { 'x-cron-key': 'word' })).status, 403); assert.equal((await x.ask('admin', { action: 'state' }, { Origin: 'https://evil.test' })).status, 403);
});
test('without the keys of the app nothing is asked at Meta', async () => { const x = world({ env: { META_APP_SECRET: '' } }); assert.equal((await x.ask('admin', { action: 'state' })).d.ready, false); assert.equal((await x.ask('admin', { action: 'start', back: BACK, state: 'a'.repeat(32) })).status, 400); assert.deepEqual((await x.run()).d, { ok: true, started: true }); assert.equal(x.g.calls.length, 0); });
test('the way to Meta asks for looking only, and comes back to our own page', async () => {
  const x = world(), r = (await x.ask('admin', { action: 'start', back: BACK, state: 'a'.repeat(32) })).d, u = new URL(r.url); assert.equal(u.origin + u.pathname, 'https://www.facebook.com/v27.0/dialog/oauth'); assert.equal(u.searchParams.get('redirect_uri'), BACK); assert.doesNotMatch(u.searchParams.get('scope'), /manage_posts|publish|ads_management|messaging/);
  assert.equal((await x.ask('admin', { action: 'start', back: 'https://evil.test/', state: 'a'.repeat(32) })).status, 400); const y = world({ env: { META_CONFIG_ID: '77' } }), v = new URL((await y.ask('admin', { action: 'start', back: BACK, state: 'a'.repeat(32) })).d.url); assert.equal(v.searchParams.get('config_id'), '77'); assert.equal(v.searchParams.get('scope'), null);
});
test('coming back: the accounts of that person are offered with the project they belong to, and no key leaves the cloud', async () => {
  const x = world(); assert.equal((await x.ask('admin', { action: 'accounts' })).d.error, 'Connect Meta first.'); assert.equal((await x.ask('admin', { action: 'finish', code: 'used', back: BACK })).d.ok, false);
  assert.deepEqual((await x.ask('admin', { action: 'finish', code: 'good', back: BACK })).d, { ok: true, ready: true, door: 'Mei Tan' }); const r = await x.ask('admin', { action: 'accounts' });
  assert.deepEqual(r.d.accounts.map(a => [a.id, a.name, a.brand]), [['fb:100', 'Alpha', ''], ['ig:900', 'Alpha IG', ''], ['fb:200', 'Beta', '']]); assert.doesNotMatch(JSON.stringify(r.d), /page:|long:/); assert.ok(x.g.calls.every(c => !c.q.access_token), 'keys are not written into addresses');
});
test('connecting reads at once: posts with organic and paid views, stories left out, a year back', async () => {
  const x = world(); assert.deepEqual((await x.link()).d, { ok: true }); assert.equal(x.errors.at(-1), '');
  assert.deepEqual(x.s.tables.sm_social_posts.map(p => p.id).sort(), ['fb:100_1', 'ig:m1', 'ig:m2', 'ig:m3']); const p = x.post('ig:m1'); assert.deepEqual([p.kind, p.text, p.url, p.thumb, p.account], ['reel', 'Harbour house', 'https://ig.test/reel/m1', 'https://pic.test/m1', 'ig:900']);
  assert.deepEqual(p.numbers, { likes: 30, comments: 2, organic: 900, all: 1500, reach: 700, saves: 4, shares: 5, watch: 6.2 }); assert.deepEqual(x.post('fb:100_1').numbers, { likes: 9, comments: 1, shares: 2, organic: 300, all: 500, reach: 350, clicks: 12 }); assert.equal(x.post('fb:100_1').kind, 'reel'); assert.deepEqual(x.post('ig:m3').numbers, { likes: 1, comments: 0, organic: 20 });
  const a = x.acc('ig:900'); assert.equal(a.state, 'ok'); assert.ok(a.read_at); assert.equal(a.brand, 'ab'); const d = x.s.tables.sm_social_days.filter(r => r.account === 'ig:900'); assert.equal(d.length, 66, 'today, and the whole month before'); assert.deepEqual(d.find(r => r.day === '2026-12-19').numbers, { organic: 10, all: 14, reach: 8 }); assert.equal(d.find(r => r.day === '2026-12-20').numbers.followers, 1200);
});
test('however Meta writes the two halves of the views, they are read; what is not understood claims nothing about ads', async () => {
  for (const split of ['values', 'object', 'total']) { const x = world({ meta: { split } }); await x.link(['fb:100']); const n = x.post('fb:100_1').numbers; assert.deepEqual([n.organic, n.all], [300, 500], split); }
  const y = world({ meta: { split: 'odd' } }); await y.link(['fb:100']); const n = y.post('fb:100_1').numbers; assert.deepEqual([n.organic, n.all], [undefined, 500]); assert.equal(halvesOf(undefined), null); assert.equal(halvesOf({ values: [] }), null); assert.equal(plainOf({ values: [{ value: {} }] }), undefined);
});
test('reading again keeps the link to a card and what Meta does not repeat; older posts are left as they were', async () => {
  const x = world(); await x.link(); Object.assign(x.post('ig:m1'), { cid: 'c1', nots: ['c2'] }); x.g.media['900'][0].n = { views: 1000, total_views: 1700 }; x.t += 864e5; x.g.calls.length = 0; await x.run(); const p = x.post('ig:m1');
  assert.deepEqual([p.cid, p.nots, p.numbers.organic, p.numbers.all, p.numbers.saves], ['c1', ['c2'], 1000, 1700, 4]); assert.ok(!x.g.calls.some(c => c.path.includes('m3')), 'after the first time ninety days'); assert.ok(x.g.calls.filter(c => c.path === '/900/insights').length <= 5, 'only the last days again');
});
test('a post that is not in the list any more: only when Meta says it is gone', async () => {
  const x = world(); await x.link(); x.g.media['900'] = x.g.media['900'].filter(m => m.id !== 'm1'); x.g.media.other = [{ id: 'm1', n: {} }]; await x.run(); assert.equal(x.post('ig:m1').gone, false, 'still there, only not listed'); x.g.gone.add('m1'); await x.run(); assert.equal(x.post('ig:m1').gone, true); assert.equal(x.post('ig:m1').numbers.all, 1500, 'the last numbers stay');
});
test('a metric Meta does not know spoils only itself', async () => { const x = world(); x.g.unknown.add('total_views'); await x.link(['ig:900']); assert.deepEqual([x.post('ig:m1').numbers.organic, x.post('ig:m1').numbers.all, x.post('ig:m1').numbers.reach], [900, undefined, 700]); assert.equal(x.acc('ig:900').state, 'ok'); });
test('a Page too small for totals says so, and its posts are read all the same', async () => { const x = world(); x.g.small.add('100'); await x.link(['fb:100']); assert.match(x.acc('fb:100').note, /100 likes/); assert.equal(x.post('fb:100_1').numbers.all, 500); assert.equal(x.acc('fb:100').state, 'ok'); });
test('Meta does not let us in any more: that account says so, the others go on, and connecting again puts it right', async () => {
  const x = world(); await x.link(['ig:900', 'fb:100']); await x.link(['fb:200'], 'cd'); x.g.dead.add('page:100'); x.t += 864e5; await x.run(); assert.equal(x.acc('ig:900').state, 'again'); assert.equal(x.acc('fb:100').state, 'again'); assert.equal(x.acc('fb:200').state, 'ok'); assert.equal(x.post('ig:m1').numbers.all, 1500); x.g.dead.clear(); await x.link(['ig:900']); assert.equal(x.acc('ig:900').state, 'ok');
});
test('Meta is away in the middle: what was read is kept, the rest waits, and the reason is noted', async () => {
  const x = world(); x.g.fail = p => p === '/m2/insights' ? new Error('net') : null; await x.link(['ig:900']); assert.match(x.errors.at(-1), /did not answer/); assert.ok(!x.acc('ig:900').read_at); assert.equal(x.acc('ig:900').state, 'ok'); x.g.fail = null; await x.run(); assert.equal(x.post('ig:m2').numbers.all, 80); assert.ok(x.acc('ig:900').read_at);
});
test('one account belongs to one project, and only to one that is there', async () => {
  const x = world(); await x.link(['fb:100']); assert.match((await x.ask('admin', { action: 'connect', brand: 'cd', ids: ['fb:100'] })).d.error, /another project/); assert.match((await x.ask('admin', { action: 'connect', brand: 'zz', ids: ['fb:200'] })).d.error, /Save the project first/); assert.match((await x.ask('admin', { action: 'connect', brand: 'cd', ids: ['fb:999'] })).d.error, /do not manage/); assert.equal((await x.ask('admin', { action: 'connect', brand: 'cd', ids: [] })).status, 400);
});
test('taken off: the key goes at once, the numbers stay, and it can go to another project', async () => {
  const x = world(); await x.link(); await x.ask('admin', { action: 'disconnect', id: 'ig:900' }); assert.ok(!x.s.tables.sm_social_keys.some(k => k.account === 'ig:900')); assert.equal(x.acc('ig:900').state, 'off'); assert.ok(x.post('ig:m1')); x.g.calls.length = 0; await x.run(); assert.ok(!x.g.calls.some(c => c.path.startsWith('/900'))); assert.deepEqual((await x.ask('admin', { action: 'connect', brand: 'cd', ids: ['ig:900'] })).d, { ok: true }); assert.equal(x.acc('ig:900').brand, 'cd');
});
test('Refresh runs once in ten minutes', async () => { const x = world(); await x.link(); assert.match((await x.ask('admin', { action: 'refresh' })).d.error, /few minutes ago/); x.t += 11 * 6e4; x.g.calls.length = 0; assert.equal((await x.ask('admin', { action: 'refresh' })).d.started, true); });
test('the file for the database is the same as in the other functions', () => { const f = d => fs.readFileSync(new URL(`../supabase/functions/${d}/rest.js`, import.meta.url), 'utf8'); assert.equal(f('social'), f('calendar')); });

test('what Meta refuses for one post or one Page is not held against the others', async () => {
  const x = world(); x.g.media['900'] = Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, media_type: 'IMAGE', media_product_type: 'FEED', timestamp: ago(2 + i), n: { views: 5, total_views: 5 } })); x.g.shy.add('p0'); x.g.small.add('100'); await x.link(['fb:100', 'fb:200', 'ig:900']);
  assert.equal(x.s.tables.sm_social_posts.filter(p => p.account === 'ig:900' && p.numbers.all === 5).length, 11); assert.ok(x.s.tables.sm_social_days.filter(d => d.account === 'fb:200' && d.numbers.all).length > 60); assert.equal(x.acc('fb:200').note, '');
});
test('taken off while it is being read: it stays off', async () => { const x = world(); x.during = async () => { if (x.s.tables.sm_social_days.length > 5) { x.during = null; x.s.tables.sm_social_keys = []; x.acc('ig:900').state = 'off'; } }; await x.link(['ig:900']); assert.equal(x.acc('ig:900').state, 'off'); });
test('connected while another is being read: read in the same run', async () => {
  const x = world(); let done = false; x.during = async () => { if (!done && x.s.tables.sm_social_days.length > 5) { done = true; x.s.tables.sm_social_accounts.push({ id: 'fb:200', platform: 'fb', brand: 'cd', name: 'Beta', state: 'ok', note: '' }); x.s.tables.sm_social_keys.push({ account: 'fb:200', token: 'page:200' }); } }; await x.link(['ig:900']); assert.ok(x.acc('fb:200').read_at);
});
test('the timer reads what is due and leaves alone what was read less than some hours ago', async () => { const x = world(); await x.link(['ig:900']); x.g.calls.length = 0; x.t += 36e5; await x.ask(null, { action: 'run' }, { 'x-cron-key': 'word' }); assert.equal(x.g.calls.length, 0); await x.run(); assert.ok(x.g.calls.length); });
test('a day that has only the followers is read again; organic and all are always of the same moment', async () => {
  const x = world(); await x.link(['fb:100']); const day = x.s.tables.sm_social_days.find(d => d.day === '2026-12-10'); day.numbers = { followers: 7 }; x.g.split = 'odd'; x.g.posts['100'][0].n.post_media_view = { 0: 900, 1: 200 }; await x.run(); assert.deepEqual([day.numbers.followers, day.numbers.all], [7, 14]); const n = x.post('fb:100_1').numbers; assert.deepEqual([n.organic, n.all], [undefined, 1100]);
});
test('a caption is never cut through the middle of a sign', async () => { const x = world(); x.g.media['900'][0].caption = 'a'.repeat(999) + '🏡 more'; await x.link(['ig:900']); const t = x.post('ig:m1').text; assert.ok(t.isWellFormed()); assert.ok(t.endsWith('🏡')); });
test('accounts too big for one run: all get their turn, and what is read stays read', async () => {
  const x = world(); x.g.size = 50; for (const [k, l] of [['900', 'media'], ['200', 'posts']]) x.g[l][k] = Array.from({ length: 200 }, (_, i) => ({ id: k + '_' + i, media_type: 'IMAGE', timestamp: ago(100 + i), created_time: ago(100 + i), n: { views: 5, total_views: 5, post_media_view: { 0: 3, 1: 2 } } }));
  x.slow = 1000; await x.link(['ig:900', 'fb:200']); for (let i = 0; i < 12; i++) await x.run(); for (const a of ['ig:900', 'fb:200']) { assert.ok(x.acc(a).read_at, a); assert.equal(x.s.tables.sm_social_posts.filter(p => p.account === a && p.numbers.all === 5).length, 200, a); }
});
test('an account Meta keeps shut says so itself, and the others are not made to look old', async () => { const x = world(); x.g.shut.add('900'); x.g.fail = p => p === '/900' ? Response.json({ error: { code: 10, message: 'Not enough permission' } }, { status: 400 }) : null; await x.link(); assert.match(x.acc('ig:900').note, /does not allow/); assert.ok(!x.acc('ig:900').read_at); assert.ok(x.acc('fb:100').read_at); });
