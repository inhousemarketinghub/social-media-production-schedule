/* Insights in the cloud: who may do what, what is read at Meta and kept, and what happens when something goes wrong. Made-up accounts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDoor } from '../supabase/functions/social/door.js';
import { halvesOf, plainOf, dayStart } from '../supabase/functions/social/meta.js';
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
  const a = x.acc('ig:900'); assert.equal(a.state, 'ok'); assert.ok(a.read_at); assert.equal(a.brand, 'ab'); const d = x.s.tables.sm_social_days.filter(r => r.account === 'ig:900'); assert.equal(d.length, 151, 'today, and the last hundred and fifty'); assert.deepEqual(d.find(r => r.day === '2026-12-18').numbers, { organic: 10, all: 14, mixed: 1, reach: 8, interactions: 2, reach7: 14, reach28: 35 }); assert.equal(d.find(r => r.day === '2026-12-19').numbers.followers, 1200, 'it is still the 19th in California');
  const f = x.s.tables.sm_social_days.filter(r => r.account === 'fb:100'); assert.equal(f.length, 730, 'two years'); assert.deepEqual(f.find(r => r.day === '2026-12-18').numbers, { organic: 10, all: 14, reach: 7, reach7: 30, reach28: 90, interactions: 3, watched: 61, followers: 500 });
});
test('however Meta writes the two halves of the views, they are read; what is not understood claims nothing about ads', async () => {
  for (const split of ['values', 'object', 'total']) { const x = world({ meta: { split } }); await x.link(['fb:100']); const n = x.post('fb:100_1').numbers; assert.deepEqual([n.organic, n.all], [300, 500], split); const d = x.s.tables.sm_social_days.find(r => r.day === '2026-12-18').numbers; assert.deepEqual([d.organic, d.all], [10, 14], split + ' of a day'); }
  const y = world({ meta: { split: 'odd' } }); await y.link(['fb:100']); const n = y.post('fb:100_1').numbers; assert.deepEqual([n.organic, n.all], [undefined, 500]); assert.equal(halvesOf(undefined), null); assert.equal(halvesOf({ values: [] }), null); assert.equal(plainOf({ values: [{ value: {} }] }), undefined);
});
test('reading again keeps the link to a card and what Meta does not repeat; older posts are left as they were', async () => {
  const x = world(); await x.link(); Object.assign(x.post('ig:m1'), { cid: 'c1', nots: ['c2'] }); x.g.media['900'][0].n = { views: 1000, total_views: 1700 }; x.t += 864e5; x.g.calls.length = 0; await x.run(); const p = x.post('ig:m1');
  assert.deepEqual([p.cid, p.nots, p.numbers.organic, p.numbers.all, p.numbers.saves], ['c1', ['c2'], 1000, 1700, 4]); assert.ok(!x.g.calls.some(c => c.path.includes('m3')), 'after the first time ninety days'); const again = [...new Set(x.g.calls.filter(c => c.path === '/900/insights' && +c.q.until - +c.q.since < 1e5).map(c => new Date(c.q.since * 1000).toISOString().slice(0, 10)))]; assert.equal(again.length, 150); assert.deepEqual(again.sort().slice(-5), ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'], 'the last days again'); assert.ok(again.includes('2026-07-20'), 'and older ones that were never read');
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
test('the timer reads what is due and leaves alone what was read less than some hours ago', async () => { const x = world(); await x.link(['fb:100']); x.g.calls.length = 0; x.t += 36e5; await x.ask(null, { action: 'run' }, { 'x-cron-key': 'word' }); assert.equal(x.g.calls.length, 0); await x.run(); assert.ok(x.g.calls.length); });
test('a day that has only the followers is read again; organic and all are always of the same moment', async () => {
  const x = world(); await x.link(['fb:100']); const day = x.s.tables.sm_social_days.find(d => d.day === '2026-12-10'); day.numbers = { followers: 7 }; day.read_at = null; x.g.split = 'odd'; x.g.posts['100'][0].n.post_media_view = { 0: 900, 1: 200 }; await x.run(); assert.deepEqual([day.numbers.followers, day.numbers.all], [500, 14]); const n = x.post('fb:100_1').numbers; assert.deepEqual([n.organic, n.all], [undefined, 1100]);
});
test('a caption is never cut through the middle of a sign', async () => { const x = world(); x.g.media['900'][0].caption = 'a'.repeat(999) + '🏡 more'; await x.link(['ig:900']); const t = x.post('ig:m1').text; assert.ok(t.isWellFormed()); assert.ok(t.endsWith('🏡')); });
test('accounts too big for one run: all get their turn, and what is read stays read', async () => {
  const x = world(); x.g.size = 50; for (const [k, l] of [['900', 'media'], ['200', 'posts']]) x.g[l][k] = Array.from({ length: 200 }, (_, i) => ({ id: k + '_' + i, media_type: 'IMAGE', timestamp: ago(100 + i), created_time: ago(100 + i), n: { views: 5, total_views: 5, post_media_view: { 0: 3, 1: 2 } } }));
  x.slow = 1000; await x.link(['ig:900', 'fb:200']); for (let i = 0; i < 24; i++) await x.run(); for (const a of ['ig:900', 'fb:200']) { assert.ok(x.acc(a).read_at, a); assert.equal(x.s.tables.sm_social_posts.filter(p => p.account === a && p.numbers.all === 5).length, 200, a); }
});
test('an account Meta keeps shut says so itself, and the others are not made to look old', async () => { const x = world(); x.g.shut.add('900'); x.g.fail = p => p === '/900' ? Response.json({ error: { code: 10, message: 'Not enough permission' } }, { status: 400 }) : null; await x.link(); assert.match(x.acc('ig:900').note, /does not allow/); assert.ok(!x.acc('ig:900').read_at); assert.ok(x.acc('fb:100').read_at); });

test('Meta keeps the totals shut: the posts are read all the same, and the account says why', async () => {
  for (const [id, path, post, all] of [['ig:900', '/900/insights', 'ig:m1', 1500], ['fb:100', '/100/insights', 'fb:100_1', 500]]) { const x = world(); x.g.fail = p => p === path ? Response.json({ error: { code: 10, message: 'no' } }, { status: 400 }) : null; await x.link([id]); assert.equal(x.post(post).numbers.all, all, id); assert.match(x.acc(id).note, /does not allow/); assert.ok(x.acc(id).read_at); }
});
test('a day is read until Meta is done with it, also after a break; then it is left alone', async () => {
  for (const id of ['ig:900', 'fb:100']) { const x = world(); await x.link([id]); const day = x.s.tables.sm_social_days.find(d => d.account === id && d.day === '2026-12-18'); day.numbers = { ...day.numbers, organic: 1, all: 1 }; x.t += 6 * 864e5; await x.run(); assert.equal(day.numbers.all, 14, id); for (let i = 0; i < 4; i++) await x.run(); x.g.calls.length = 0; await x.run(); assert.ok(x.g.calls.filter(c => c.path.endsWith('/insights') && !/m\d|_/.test(c.path)).length <= 10, id); }
});
test('days Meta knows nothing of are not asked for on every run', async () => {
  const x = world(), old = Date.parse('2026-11-20T08:00:00Z') / 1000; x.g.fail = (p, q) => p === '/900/insights' && +q.get('since') < old && q.get('until') - q.get('since') < 1e5 ? Response.json({ error: { code: 100, message: 'too old' } }, { status: 400 }) : null; await x.link(['ig:900']); for (let i = 0; i < 8; i++) await x.run(); x.g.calls.length = 0; await x.run(); assert.ok(x.g.calls.filter(c => c.path === '/900/insights').length <= 16, String(x.g.calls.length));
});
test('without the total of a day organic stands alone, and the total is asked for again after a week', async () => { const x = world(); x.g.unknown.add('total_views'); await x.link(['ig:900']); const day = x.s.tables.sm_social_days.find(d => d.day === '2026-12-01'); assert.deepEqual([day.numbers.organic, day.numbers.all], [10, undefined]); x.g.unknown.clear(); x.t += 8 * 864e5; await x.run(); assert.equal(day.numbers.all, 14); });
test('Meta names a post twice in its list: it is kept once', async () => { const x = world(); x.g.media['900'].splice(1, 0, x.g.media['900'][0]); await x.link(['ig:900']); assert.equal(x.s.tables.sm_social_posts.filter(p => p.id === 'ig:m1').length, 1); assert.ok(x.acc('ig:900').read_at); });
test('the day of California begins an hour earlier in summer', () => { assert.equal(new Date(dayStart('2026-07-01')).toISOString(), '2026-07-01T07:00:00.000Z'); assert.equal(new Date(dayStart('2026-12-01')).toISOString(), '2026-12-01T08:00:00.000Z'); assert.equal(dayStart('2026-11-02') - dayStart('2026-11-01'), 25 * 36e5); });

test('a Reels that was shared to Facebook: its plays there are not taken for ads', async () => {
  const x = world(); x.g.media['900'][0].n.facebook_views = 400; await x.link(['ig:900']); assert.deepEqual([x.post('ig:m1').numbers.organic, x.post('ig:m1').numbers.all], [900, 1100]); assert.deepEqual([x.post('ig:m2').numbers.organic, x.post('ig:m2').numbers.all], [80, 80], 'one that was not shared');
});
test('the days of an Instagram account: ads as Meta names them, and marked when it only gives a sum with Facebook in it', async () => { const x = world(); x.g.ads = true; await x.link(['ig:900']); const n = x.s.tables.sm_social_days.find(d => d.day === '2026-12-18').numbers; assert.deepEqual([n.organic, n.all, n.mixed], [10, 13, undefined]); });
test('the formats of the cards: Reels, a single picture, a carousel', async () => {
  const x = world(); x.g.media['900'].push({ id: 'one', media_type: 'IMAGE', media_product_type: 'FEED', timestamp: ago(3), n: {} }); x.g.posts['100'].push({ id: 'al', created_time: ago(3), attachments: { data: [{ media_type: 'album' }] }, n: {} }, { id: 'ph', created_time: ago(3), attachments: { data: [{ media_type: 'photo' }] }, n: {} }); await x.link();
  assert.deepEqual(['ig:m1', 'ig:m2', 'ig:one', 'fb:al', 'fb:ph'].map(i => x.post(i).kind), ['reel', 'carousel', 'single', 'carousel', 'single']);
});
test('everything ever posted is listed once, with how many there are; what is old is looked at again once a month', async () => {
  const x = world(); x.g.media['900'].push({ id: 'old', media_type: 'IMAGE', media_product_type: 'FEED', timestamp: ago(500), like_count: 9, n: { views: 30, total_views: 30 } }, { id: 'older', media_type: 'IMAGE', media_product_type: 'FEED', timestamp: ago(900), like_count: 7, n: {} }); await x.link();
  assert.equal(x.post('ig:old').numbers.all, 30); assert.deepEqual(x.post('ig:older').numbers, { likes: 7 }); assert.ok(!x.g.calls.some(c => c.path === '/older/insights'), 'Meta keeps numbers for two years'); assert.ok(x.acc('ig:900').read_at); assert.deepEqual([x.acc('ig:900').totals, x.acc('fb:100').totals], [{ posts: 340, more: 579 }, { posts: 1, more: 0 }]);
  x.g.calls.length = 0; await x.run(); assert.ok(!x.g.calls.some(c => c.path === '/old/insights')); x.t += 31 * 864e5; await x.run(); assert.ok(x.g.calls.some(c => c.path === '/old/insights'));
});

test('more than a thousand posts: all are read, and none loses its views', async () => {
  const x = world(); x.g.size = 100; x.g.media['900'] = Array.from({ length: 1300 }, (_, i) => ({ id: 'z' + i, media_type: 'IMAGE', media_product_type: 'FEED', timestamp: ago(1 + i / 3), like_count: 1, n: { views: 5, total_views: 5 } })); await x.link(['ig:900']); const known = () => x.s.tables.sm_social_posts.filter(p => p.numbers.all === 5).length; assert.equal(known(), 1300); assert.ok(x.acc('ig:900').read_at);
  x.g.fail = p => /^\/z\d+\/insights/.test(p) ? Response.json({ error: { code: 4, message: 'slow down' } }, { status: 400 }) : null; await x.run(); assert.equal(known(), 1300);
});
test('an Instagram account with two years to read is not called finished: it goes on soon, and says how much is left', async () => { const x = world(); await x.link(['ig:900']); assert.equal(x.acc('ig:900').totals.more, 579); let n = 0; while (x.acc('ig:900').totals.more && n < 12) { x.t += 30 * 6e4; await x.ask(null, { action: 'run' }, { 'x-cron-key': 'word' }); n++; } assert.equal(x.acc('ig:900').totals.more, 0); assert.ok(n <= 5, n + ' turns of half an hour'); });
test('a day without any ads has none: what was played on Facebook is not taken for them', async () => { const x = world(); x.g.ads = true; const real = x.g.fetch; x.g.fetch = async (u, i) => { const r = await real(u, i); if (!String(u).includes('breakdown=media_product_type')) return r; const d = await r.json(); d.data[0].total_value.breakdowns[0].results.pop(); return Response.json(d); }; await x.link(['ig:900']); const n = x.s.tables.sm_social_days.find(d => d.day === '2026-12-18').numbers; assert.deepEqual([n.organic, n.all, n.mixed], [10, 10, undefined]); });
test('the plays on Facebook cannot be asked for: the numbers of the post stay, marked as mixed', async () => {
  for (const [code, message] of [[10, 'no permission'], [1, 'an unknown error'], [100, 'something else']]) { const x = world(); x.g.fail = (p, q) => q.get('metric') === 'facebook_views' ? Response.json({ error: { code, message } }, { status: 400 }) : null; await x.link(['ig:900']); const n = x.post('ig:m1').numbers; assert.deepEqual([n.organic, n.all, n.mixed, x.acc('ig:900').note], [900, 1500, 1, ''], message); assert.ok(x.acc('ig:900').read_at); }
});
test('a slow Page: what the time allowed is kept, the newest days first', async () => { const x = world(); x.slow = 9000; await x.link(['fb:100']); const l = x.s.tables.sm_social_days.filter(d => d.numbers.all).map(d => d.day).sort(); assert.equal(l.at(-1), '2026-12-18'); assert.ok(l.length < 700); assert.ok(x.acc('fb:100').totals.more > 0); });

/* ---------- what Meta wants more for ---------- */
test('a Page whose comments may not be asked for: its posts are read all the same, and comments and likes come from the numbers of the post', async () => {
  const x = world(); x.g.needs = ['comments']; Object.assign(x.g.posts['100'][0].n, { post_activity_by_action_type: { like: 5, comment: 3, share: 2 } }); await x.link(['fb:100']);
  const p = x.post('fb:100_1'); assert.deepEqual([p.numbers.all, p.numbers.likes, p.numbers.comments, p.numbers.shares], [500, 9, 3, 2]); assert.equal(x.acc('fb:100').note, ''); assert.ok(x.acc('fb:100').read_at); assert.deepEqual(x.errors, ['']);
  assert.ok(!x.g.calls.some(c => /user_content|content_publish/.test(JSON.stringify(c.q))), 'no more is asked for than before');
});
test('neither comments nor reactions: both come from the numbers, and what Meta does not say stays a dash', async () => {
  const x = world(); x.g.needs = ['comments', 'reactions']; Object.assign(x.g.posts['100'][0].n, { post_reactions_by_type_total: { like: 5, love: 2 } }); await x.link(['fb:100']);
  const p = x.post('fb:100_1'); assert.equal(p.numbers.likes, 7); assert.ok(!('comments' in p.numbers)); assert.equal(p.kind, 'reel');
});
test('the posts of a Page stay shut: its days are read all the same, the account says so, and the reason is noted', async () => {
  const x = world(); x.g.needs = ['id']; await x.link(['fb:100']); assert.ok(x.s.tables.sm_social_days.filter(d => d.numbers.all === 14).length > 600); assert.match(x.acc('fb:100').note, /does not allow/); assert.match(x.errors[0], /pages_read_user_content/);
});

/* ---------- a project that is not worked on ---------- */
const asleep = (x, off = '2026-12-20') => { x.s.tables.sm_meta[0].value.brands[0] = { id: 'ab', name: 'Alpha', ...(off ? { off } : {}) }; };
test('an inactive project: its accounts are not read, their keys and numbers stay, and they go on when it is active again', async () => {
  const x = world(); await x.link(); const n = x.s.tables.sm_social_posts.length, days = x.s.tables.sm_social_days.length; asleep(x); x.g.calls.length = 0; await x.run(); assert.equal(x.g.calls.length, 0); assert.equal(x.s.tables.sm_social_keys.length, 2); assert.equal(x.s.tables.sm_social_posts.length, n); assert.equal(x.s.tables.sm_social_days.length, days);
  assert.equal(x.acc('ig:900').state, 'ok'); asleep(x, ''); await x.run(); assert.ok(x.g.calls.length > 0);
});
test('an inactive project gets no new accounts, and the other projects are read as always', async () => {
  const x = world(); await x.link(['fb:200'], 'cd'); asleep(x); const r = await x.ask('admin', { action: 'connect', brand: 'ab', ids: ['fb:100'] }); assert.equal(r.d.ok, false); assert.match(r.d.error, /inactive/); x.g.calls.length = 0; await x.run(); assert.ok(x.g.calls.some(c => c.path.startsWith('/200')));
});
test('back after half a year: what was posted meanwhile is listed too, not only the last ninety days', async () => {
  const x = world(); await x.link(['ig:900']); asleep(x); x.t += 180 * 864e5; x.g.media['900'].unshift({ id: 'mid', media_type: 'IMAGE', media_product_type: 'FEED', permalink: 'https://ig.test/p/mid', timestamp: new Date(T0 + 40 * 864e5).toISOString().replace('.000Z', '+0000'), n: { views: 5 } }); asleep(x, ''); await x.run(); assert.ok(x.post('ig:mid'));
});

test('a day of an Instagram account is that day alone, not the next one as well, and so are seven and twenty-eight', async () => {
  const x = world(); await x.link(['ig:900']); const days = x.s.tables.sm_social_days, l = days.filter(d => 'all' in d.numbers); assert.ok(l.length > 100); l.forEach(d => assert.deepEqual([d.numbers.organic, d.numbers.all, d.numbers.reach, d.numbers.interactions], [10, 14, 8, 2], d.day));
  const last = days.find(d => 'reach7' in d.numbers && 'reach28' in d.numbers); assert.deepEqual([last.numbers.reach7, last.numbers.reach28], [14, 35]); const y = world(); y.g.ads = true; await y.link(['ig:900']); assert.deepEqual(y.s.tables.sm_social_days.filter(d => 'all' in d.numbers).map(d => d.numbers.all).filter(v => v !== 13), []);
});

test('several accounts connected at once: each gets its share of the first run, days and posts, and none waits for a big one', async () => {
  const x = world(); x.g.page('300', 'Gamma', '901'); x.g.media['901'] = [{ id: 'g1', media_type: 'IMAGE', media_product_type: 'FEED', permalink: 'https://ig.test/p/g1', timestamp: ago(1), n: { views: 7, total_views: 7 } }]; x.slow = 400; await x.link(['ig:900', 'ig:901', 'fb:100']);
  for (const id of ['ig:900', 'ig:901', 'fb:100']) { assert.ok(x.acc(id).tried_at, id); assert.ok(x.s.tables.sm_social_days.some(d => d.account === id && 'all' in d.numbers), id + ' days'); assert.ok(x.s.tables.sm_social_posts.some(p => p.account === id && 'all' in p.numbers), id + ' posts'); }
  assert.ok(x.t - T0 < 13e4);
});

test('the interactions of a Page are what people did, not every click, and its posts are counted, not taken from the number Meta gives', async () => {
  const x = world(); await x.link(['fb:100']); const l = x.s.tables.sm_social_days.filter(d => d.numbers.interactions !== undefined); assert.ok(l.length > 700); assert.ok(l.every(d => d.numbers.interactions === 3)); assert.ok(!x.g.calls.some(c => /page_post_engagements/.test(c.q.metric || ''))); assert.equal(x.acc('fb:100').totals.posts, 1);
});
test('Meta asks for a break in the middle of the days of a Page: what came is kept, the next run goes on from there, and the kind of break is noted', async () => {
  const x = world(); let n = 0; x.g.fail = (p, q) => p === '/100/insights' && ++n > 8 ? Response.json({ error: { code: 80001, message: 'too many calls to this Page account' } }, { status: 400 }) : null; await x.link(['fb:100']);
  const had = x.s.tables.sm_social_days.filter(d => 'all' in d.numbers).length; assert.ok(had >= 85 && had < 400, String(had)); assert.match(x.errors[0], /80001/); assert.ok(!x.acc('fb:100').read_at); x.g.fail = null; await x.run(); assert.equal(x.s.tables.sm_social_days.filter(d => 'all' in d.numbers).length, 729); assert.ok(x.acc('fb:100').read_at);
});
