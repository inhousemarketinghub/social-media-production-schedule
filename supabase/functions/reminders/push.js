/* One message to one phone. Phones are reached through their maker (Apple, Google), who only passes it on: it is sealed for that one phone
   (RFC 8291) and signed with a key of our own (RFC 8292). Written with what every runtime has built in, so there is nothing to install. */
const C = globalThis.crypto.subtle, P256 = { namedCurve: 'P-256' }, utf = s => new TextEncoder().encode(s);
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...l) => { const out = new Uint8Array(l.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of l) { out.set(a, i); i += a.length; } return out; };
/* A private key only comes back together with its public one, which is 0x04, x and y in a row. */
const jwk = k => { const p = un(k.publicKey); return { kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33)), d: k.privateKey }; };

export async function newKeys() { const k = await C.generateKey({ name: 'ECDSA', ...P256 }, true, ['sign', 'verify']); return { publicKey: b64(await C.exportKey('raw', k.publicKey)), privateKey: (await C.exportKey('jwk', k.privateKey)).d }; }

/* Only the makers of phones and browsers. The address comes from the page, and the cloud must not be sent anywhere else with it. */
const MAKERS = ['push.apple.com', 'fcm.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com'];
const bytes = (s, n) => { try { const b = typeof s === 'string' ? un(s) : []; return b.length === n ? b : null; } catch { return null; } };
export function isPhone(p) {
  if (!p || typeof p.endpoint !== 'string' || p.endpoint.length > 1500) return false;
  let u; try { u = new URL(p.endpoint); } catch { return false; }
  const key = bytes(p.p256dh, 65); return u.protocol === 'https:' && !u.port && !u.username && !u.password && MAKERS.some(m => u.hostname === m || u.hostname.endsWith('.' + m)) && !!key && key[0] === 4 && !!bytes(p.auth, 16);
}

export async function seal(text, phone, { sender, salt = crypto.getRandomValues(new Uint8Array(16)) } = {}) {
  const mine = sender || await newKeys(), from = un(mine.publicKey), to = un(phone.p256dh);
  const shared = await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', to, { name: 'ECDH', ...P256 }, false, []) }, await C.importKey('jwk', jwk(mine), { name: 'ECDH', ...P256 }, false, ['deriveBits']), 256);
  const derive = async (salt, key, info, n) => new Uint8Array(await C.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await C.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));
  const both = await derive(un(phone.auth), shared, join(utf('WebPush: info\0'), to, from), 32), key = await derive(salt, both, utf('Content-Encoding: aes128gcm\0'), 16), iv = await derive(salt, both, utf('Content-Encoding: nonce\0'), 12);
  const shut = await C.encrypt({ name: 'AES-GCM', iv }, await C.importKey('raw', key, 'AES-GCM', false, ['encrypt']), join(utf(text), [2]));
  return join(salt, [0, 0, 16, 0, from.length], from, new Uint8Array(shut));
}

export async function sign(endpoint, keys, { now, subject }) {
  const part = o => b64(utf(JSON.stringify(o))), words = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject });
  const by = await C.sign({ name: 'ECDSA', hash: 'SHA-256' }, await C.importKey('jwk', jwk(keys), { name: 'ECDSA', ...P256 }, false, ['sign']), utf(words)); return `vapid t=${words}.${b64(by)}, k=${keys.publicKey}`;
}

/* { ok }, { gone } when the phone switched it off itself, or { error }. Every phone shows it through sw.js. The form that an iPhone shows by itself
   (web_push: 8030) is left out on purpose: a tap on it loads the page again, and what is half-written there would be lost. */
export async function send(phone, note, { keys, subject, fetch, now, sleep }) {
  const body = await seal(JSON.stringify({ notification: { title: note.title, body: note.body, navigate: note.open, ...(note.tag ? { tag: note.tag } : {}) } }), phone); let error = '';
  for (let tries = 0; tries < 2; tries++) {
    if (tries) await sleep(2000);
    try {
      const res = await fetch(phone.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), body, headers: { Authorization: await sign(phone.endpoint, keys, { now: now(), subject }), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high' } });
      if (res.ok) return { ok: true }; if (res.status === 404 || res.status === 410) return { ok: false, gone: true };
      error = `${res.status} ${await res.text()}`.trim().slice(0, 200); if (res.status < 500 && res.status !== 429) break;
    } catch (e) { error = String(e.message || e).slice(0, 200); }
  }
  return { ok: false, error };
}
