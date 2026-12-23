/* What a phone needs besides the page: the file that makes it an app on the Home Screen, and the small helper that shows a message (sw.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const at = f => new URL('../' + f, import.meta.url), SCOPE = 'https://inhousemarketinghub.github.io/social-media-production-schedule/';
const size = f => { const b = fs.readFileSync(at(f)); assert.equal(b.subarray(1, 4).toString(), 'PNG', f); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };
test('on the Home Screen it is an app of its own, called Schedule, with its icons there', () => {
  const m = JSON.parse(fs.readFileSync(at('manifest.webmanifest'), 'utf8')); assert.deepEqual([m.short_name, m.display, m.start_url, m.scope], ['Schedule', 'standalone', './', './']);
  m.icons.forEach(i => assert.equal(size(i.src), i.sizes, i.src)); assert.ok(m.icons.some(i => i.sizes === '192x192') && m.icons.some(i => i.sizes === '512x512') && m.icons.some(i => i.purpose === 'maskable'));
});
function helper(windows = []) {
  const on = {}, shown = [], opened = []; const self = { addEventListener: (k, f) => { on[k] = f; }, registration: { scope: SCOPE, showNotification: async (title, o) => { shown.push({ title, ...o }); } }, clients: { matchAll: async () => windows, openWindow: async u => { opened.push(u); } } };
  vm.runInNewContext(fs.readFileSync(at('sw.js'), 'utf8'), { self, URL }); const fire = async (k, e) => { const l = []; on[k]({ waitUntil: p => l.push(p), ...e }); await Promise.all(l); };
  return { on, shown, opened, push: data => fire('push', { data }), click: open => fire('notificationclick', { notification: { data: { open }, close() { shown.push('closed'); } } }) };
}
const json = o => ({ json: () => o });
test('a message is shown as it was written', async () => { const h = helper(); await h.push(json({ web_push: 8030, notification: { title: '今天 1 件事', body: 'Post：A', navigate: SCOPE + '?open=today' } })); assert.equal(h.shown.length, 1); assert.deepEqual([h.shown[0].title, h.shown[0].body, h.shown[0].data.open], ['今天 1 件事', 'Post：A', SCOPE + '?open=today']); });
test('something unreadable still shows a line: a phone takes the permission away from an app that stays silent', async () => { for (const d of [null, { json() { throw new Error('x'); } }, json(null), json({})]) { const h = helper(); await h.push(d); assert.equal(h.shown.length, 1); assert.ok(h.shown[0].title); } });
test('a tap opens the list of today', async () => { const h = helper(); await h.click(SCOPE + '?open=today'); assert.deepEqual([h.shown, h.opened], [['closed'], [SCOPE + '?open=today']]); });
test('when Schedule is open already it comes to the front and is told where to go, so nothing half-written is lost', async () => {
  const told = []; let front = 0; const h = helper([{ url: 'https://inhousemarketinghub.github.io/other/', focus() { assert.fail(); } }, { url: SCOPE + '?x=1', focus: async () => { front++; }, postMessage: m => told.push(m) }]); await h.click(SCOPE + '?open=today'); assert.equal(front, 1); assert.equal(JSON.stringify(told), '[{"open":"today"}]'); assert.deepEqual(h.opened, []);
});
test('a tap never opens another site', async () => { for (const u of ['https://evil.example/', SCOPE.replace('schedule/', 'schedule.evil/'), 'javascript:alert(1)', undefined]) { const h = helper(); await h.click(u); assert.deepEqual(h.opened, [SCOPE], String(u)); } });
test('it keeps no copy of the page: a new version is there at once', () => { const h = helper(); assert.deepEqual(Object.keys(h.on).sort(), ['notificationclick', 'push']); });

test('a message that is sent again takes the place of the first one', async () => { const h = helper(); await h.push(json({ notification: { title: 'A', body: '', tag: 'day-2026-12-24' } })); await h.push(json({ notification: { title: 'B', body: '' } })); assert.equal(h.shown[0].tag, 'day-2026-12-24'); assert.equal('tag' in h.shown[1], false); });
