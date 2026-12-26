/* How the sync talks to Notion: slowly enough, again when that is safe, and never saying the key. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeNotion, NotionError, OutOfTime } from '../supabase/functions/notion-sync/notion.js';
import { SyncStop, resolveProps } from '../supabase/functions/notion-sync/sync-rules.js';
import { fakeNotion, nid, DATA, KEY } from './fake-notion.mjs';

const T = v => ({ Topic: { title: [{ text: { content: v } }] } }), PAGES = /^\/v1\/pages$/, PAGE = /^\/v1\/pages\/./, QUERY = /\/query$/;
const open = (o, more = {}) => { const w = fakeNotion(o); return { w, n: makeNotion({ key: KEY, dataSource: DATA, fetch: w.fetch, sleep: w.sleep, now: w.now, ...more }) }; };
const all = async n => n.queryAll(resolveProps((await n.schema()).properties));

test('it stays under three requests a second by itself', async () => {
  const { w, n } = open(); const p = w.make(T('a')); for (let i = 0; i < 12; i++) await n.getPage(p.id);
  assert.equal(w.calls.length, 12, 'no request was refused'); assert.ok(w.calls[11].at - w.calls[0].at >= 3600);
});
test('too many requests, or Notion is overloaded: it waits as long as Notion says, also before making a page', async () => {
  for (const [status, wait] of [[429, 7], [529, 12]]) { const { w, n } = open(); w.fault({ status, headers: { 'Retry-After': String(wait) } }); const t = w.now(); await n.createPage({ properties: T('a') }); assert.ok(w.now() - t >= wait * 1000); assert.equal(w.pages.size, 1); }
});
test('Notion is broken for a moment: three more tries, then an error', async () => {
  const a = open(); const p = a.w.make(T('a')); a.w.fault({ status: 502, times: 3 }); assert.equal((await a.n.getPage(p.id)).id, p.id);
  const b = open(); const q = b.w.make(T('a')); b.w.fault({ status: 500, times: 4 }); await assert.rejects(b.n.getPage(q.id), NotionError); assert.equal(b.w.calls.length, 4);
  const c = open(); const r = c.w.make(T('a')); c.w.fault({ drop: true }); await c.n.updatePage(r.id, T('b')); assert.equal(c.w.value(r, 'Topic'), 'b', 'no answer at all is the same');
});
test('making a page is never simply tried again: the page may be there already', async () => {
  const { w, n } = open(); w.fault({ method: 'POST', path: PAGES, status: 502, after: true }); await assert.rejects(n.createPage({ properties: T('a') }), e => e instanceof NotionError && e.maybe === true); assert.equal(w.count('POST', PAGES), 1);
  const b = open(); b.w.fault({ method: 'POST', path: PAGES, status: 503, after: true, commits: true }); const p = await b.n.createPage({ properties: T('a') }); assert.ok(b.w.pages.has(p.id)); assert.equal(b.w.pages.size, 1, 'Notion says which page it made');
});
test('a key that is wrong or may not do this stops everything, in plain words and without the key', async () => {
  const wrong = makeNotion({ key: 'secret_other', dataSource: DATA, ...(w => ({ fetch: w.fetch, sleep: w.sleep, now: w.now }))(fakeNotion()) }); await assert.rejects(wrong.schema(), e => e instanceof SyncStop && /key/i.test(e.message) && !e.message.includes('secret_other'));
  const { w, n } = open(); w.fault({ status: 403, message: `no ${KEY} here` }); await assert.rejects(n.schema(), e => e instanceof SyncStop && !e.message.includes(KEY));
  const c = open(); c.w.fault({ status: 400, message: `bad ${KEY}` }); await assert.rejects(c.n.schema(), e => !JSON.stringify([e.message, e.stack, { ...e }]).includes(KEY));
});
test('every page is read, also those archived in Notion, and only the fields that are needed', async () => {
  const { w, n } = open({ size: 10 }); for (let i = 0; i < 23; i++) w.make(T('p' + i), { is_archived: i === 5 }); const l = await all(n);
  assert.equal(l.length, 23); assert.equal(w.count('POST', QUERY), 3); const names = Object.keys(l[0].properties); assert.ok(names.includes('Shoot by') && names.includes('Production Team') && !names.includes('Content Pillar'), names.join());
});
test('a list that breaks off is an error, never a short list', async () => {
  const { w, n } = open({ size: 10 }); for (let i = 0; i < 23; i++) w.make(T('p' + i)); w.fault({ path: QUERY, status: 500, skip: 1, times: 9 }); await assert.rejects(all(n));
  const c = open(); const real = c.w.fetch; const m = makeNotion({ key: KEY, dataSource: DATA, sleep: c.w.sleep, now: c.w.now, fetch: async (u, i) => { const r = await real(u, i); return QUERY.test(new URL(u).pathname) ? Response.json({ ...(await r.json()), request_status: { type: 'incomplete' } }) : r; } }); await assert.rejects(all(m), SyncStop);
});
test('a page asked for by itself: here, in the trash, moved away, or not to be seen', async () => {
  const { w, n } = open(); const a = w.make(T('a')), b = w.make(T('b'), { in_trash: true }), c = w.make(T('c'), { data: nid(1001) });
  assert.equal((await n.lookUp(a.id)).page.id, a.id); assert.equal((await n.lookUp(b.id)).gone, 'trash'); assert.match((await n.lookUp(c.id)).gone, /moved/i); assert.match((await n.lookUp(nid(77))).gone, /find/i);
});
test('into the trash and out of it', async () => {
  const { w, n } = open(); const p = w.make(T('a')); await n.trashPage(p.id); assert.equal(p.in_trash, true); await n.restorePage(p.id); assert.equal(p.in_trash, false);
});
test('members: people without an email address; a key that may not read them is no reason to stop', async () => {
  const { w, n } = open(); assert.deepEqual((await n.members()).map(p => p.name), ['yiwen', 'Sync']); w.fault({ path: /users/, status: 403 }); assert.deepEqual(await n.members(), []);
});
test('templates are found by their names, with what they fill in', async () => {
  const { w, n } = open(); const r = w.template('Mth - Reels - Topic', T('Mth - Reels - Topic')); w.template('Mth - Post - Topic', T('x')); const t = await n.templates(); assert.deepEqual([Object.keys(t), t.reels.id, t.reels.page.id], [['reels', 'post'], r.id, r.id]);
});
test('no time left: it says so at once and does not wait', async () => {
  const w = fakeNotion(), n = makeNotion({ key: KEY, dataSource: DATA, fetch: w.fetch, sleep: w.sleep, now: w.now, until: w.now() + 5000 }); w.fault({ status: 429, headers: { 'Retry-After': '30' } }); const t = w.now(); await assert.rejects(n.schema(), OutOfTime); assert.ok(w.now() - t < 5000);
});

test('a change can be made without Notion telling anybody, also when the run itself is not a quiet one', async () => {
  const sent = [], n = makeNotion({ key: 'k', dataSource: 'd', fetch: async (u, i) => { sent.push(JSON.parse(i.body)); return Response.json({ id: 'p' }); } });
  await n.updatePage('p', { A: 1 }, true); await n.updatePage('p', { A: 2 }); assert.deepEqual(sent.map(b => b.notifications), [{ mode: 'silent' }, undefined]);
});
