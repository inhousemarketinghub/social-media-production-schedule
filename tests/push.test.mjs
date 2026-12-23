/* Sending one message to one phone: sealed so that only that phone can read it, and signed so that the phone's maker takes it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto as c } from 'node:crypto';
import { newKeys, seal, sign, send, isPhone } from '../supabase/functions/reminders/push.js';

const b64 = b => Buffer.from(b).toString('base64url'), un = s => Buffer.from(s, 'base64url');
const PHONE = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };
const APPLE = { endpoint: 'https://web.push.apple.com/abc', ...PHONE }, NOW = Date.parse('2026-12-24T00:00:00Z'), SITE = 'https://inhousemarketinghub.github.io/social-media-production-schedule/';

test('the example of the standard (RFC 8291, section 5) comes out byte for byte', async () => {
  const sender = { publicKey: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', privateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' };
  assert.equal(b64(await seal('When I grow up, I want to be a watermelon', PHONE, { sender, salt: un('DGv6ra1nlYgDCS1FRnbzlw') })),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('the same words are sealed differently every time', async () => assert.notEqual(b64(await seal('x', PHONE)), b64(await seal('x', PHONE))));
test('signed with our own key, for this maker only, for less than a day, and without an email address', async () => {
  const keys = await newKeys(); assert.equal(un(keys.publicKey).length, 65); assert.equal(un(keys.privateKey).length, 32);
  const [, t, k] = (await sign(APPLE.endpoint, keys, { now: NOW, subject: SITE })).match(/^vapid t=([^,]+), k=(.+)$/), [h, p, s] = t.split('.'), say = JSON.parse(un(p)); assert.equal(k, keys.publicKey); assert.equal(JSON.parse(un(h)).alg, 'ES256');
  assert.equal(say.aud, 'https://web.push.apple.com'); assert.equal(say.sub, SITE); assert.ok(say.exp > NOW / 1000 && say.exp <= NOW / 1000 + 86400);
  const pub = await c.subtle.importKey('raw', un(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); assert.equal(await c.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, un(s), Buffer.from(h + '.' + p)), true);
});
test('only real phones: nothing is ever sent to another address', () => {
  for (const e of ['https://web.push.apple.com/x', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-sg2p.notify.windows.com/w/?token=x']) assert.equal(isPhone({ endpoint: e, ...PHONE }), true, e);
  for (const e of ['http://web.push.apple.com/x', 'https://web.push.apple.com.evil.example/x', 'https://evilpush.apple.com/x', 'https://a:b@web.push.apple.com/x', 'https://web.push.apple.com:8443/x', 'https://127.0.0.1/x', 'https://annzpzubmtrzmejgbqjk.supabase.co/x', 'nonsense', '', null, 5, 'https://web.push.apple.com/' + 'x'.repeat(2000)]) assert.equal(isPhone({ endpoint: e, ...PHONE }), false, String(e).slice(0, 60));
  for (const bad of [{ p256dh: 'abc' }, { p256dh: b64(Buffer.alloc(65)) }, { auth: '' }, { auth: 'abc' }, { p256dh: null }, { auth: 7 }]) assert.equal(isPhone({ ...APPLE, ...bad }), false, JSON.stringify(bad)); assert.equal(isPhone(null), false);
});
const sent = async (answers, o = {}) => { const calls = [], waits = []; const r = await send(APPLE, { title: 'T', body: 'B', open: SITE + '?open=today' }, { keys: await newKeys(), subject: SITE, now: () => NOW, sleep: async ms => { waits.push(ms); }, fetch: async (url, init) => { calls.push({ url, ...init }); const a = answers[Math.min(calls.length, answers.length) - 1]; if (a === 'down') throw new TypeError('fetch failed'); return new Response(a === 201 ? null : 'why', { status: a }); }, ...o }); return { r, calls, waits }; };
test('it goes to the address of the phone, sealed, and does not follow it elsewhere', async () => {
  const { r, calls } = await sent([201]); assert.deepEqual(r, { ok: true }); const [x] = calls; assert.equal(x.url, APPLE.endpoint); assert.equal(x.method, 'POST'); assert.equal(x.redirect, 'error'); assert.equal(x.headers['Content-Encoding'], 'aes128gcm'); assert.match(x.headers.Authorization, /^vapid t=/); assert.ok(Number(x.headers.TTL) >= 3600 && Number(x.headers.TTL) <= 86400); assert.ok(!Buffer.from(x.body).includes('"T"'));
});
test('a phone that took it back is gone, for good', async () => { for (const s of [404, 410]) { const { r, calls } = await sent([s]); assert.deepEqual(r, { ok: false, gone: true }); assert.equal(calls.length, 1); } });
test('a hiccup gets one more try; a refusal does not', async () => {
  for (const a of [500, 429, 'down']) { const { r, calls, waits } = await sent([a, 201]); assert.deepEqual(r, { ok: true }, String(a)); assert.equal(calls.length, 2); assert.equal(waits.length, 1); }
  const no = await sent([403]); assert.equal(no.calls.length, 1); assert.equal(no.r.ok, false); assert.match(no.r.error, /403.*why/); const down = await sent(['down']); assert.equal(down.calls.length, 2); assert.match(down.r.error, /fetch failed/);
});
test('the phone can read it, and every phone shows it through sw.js: a form an iPhone opens by itself would load the page again and lose what is half-written', async () => {
  const pair = await c.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = Buffer.from(await c.subtle.exportKey('raw', pair.publicKey)), auth = c.getRandomValues(new Uint8Array(16)); let body;
  await send({ endpoint: APPLE.endpoint, p256dh: b64(pub), auth: b64(auth) }, { title: '今天 1 件事', body: 'Post：A\nEdit：B', open: SITE + '?open=today' }, { keys: await newKeys(), subject: SITE, now: () => NOW, sleep: async () => {}, fetch: async (u, i) => { body = Buffer.from(i.body); return new Response(null, { status: 201 }); } });
  const salt = body.subarray(0, 16), from = body.subarray(21, 86), hk = async (salt, key, info, n) => Buffer.from(await c.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await c.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));
  const shared = await c.subtle.deriveBits({ name: 'ECDH', public: await c.subtle.importKey('raw', from, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256), ikm = await hk(auth, shared, Buffer.concat([Buffer.from('WebPush: info\0'), pub, from]), 32);
  const key = await c.subtle.importKey('raw', await hk(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']), plain = Buffer.from(await c.subtle.decrypt({ name: 'AES-GCM', iv: await hk(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12) }, key, body.subarray(86)));
  assert.equal(plain.at(-1), 2); assert.deepEqual(JSON.parse(plain.subarray(0, -1)), { notification: { title: '今天 1 件事', body: 'Post：A\nEdit：B', navigate: SITE + '?open=today' } });
});
