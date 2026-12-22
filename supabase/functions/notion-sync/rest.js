/* What every cloud function here needs: the database over its web address, who is asking, and answering our own page only.
   The same file lies in each function's folder, because each is sent to the cloud on its own; a test compares them. */
const ours = o => o === 'https://inhousemarketinghub.github.io' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(o);

/* New keys come as a list by name; the old kind is a plain one, and goes away at the end of 2026. */
export function databaseKey(env) { try { const k = JSON.parse(env.SUPABASE_SECRET_KEYS || '{}'); if (k.default) return k.default; } catch { /* not a list */ } return env.SUPABASE_SERVICE_ROLE_KEY || ''; }

export function makeRest({ url, key, fetch }) {
  /* The new kind of key is not a sign-in token and must not be sent as one. */
  const mine = { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + key }) };
  async function ask(method, path, params, body, prefer) {
    const q = new URLSearchParams(params), res = await fetch(`${url}/rest/v1/${path}${params ? '?' + q : ''}`, { method, headers: { ...mine, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000) });
    const raw = await res.text(); if (res.ok) return raw ? JSON.parse(raw) : null;
    let why = ''; try { why = JSON.parse(raw).message || ''; } catch { /* no words */ }
    throw new Error(`The database had a problem (${path.replace(/^rpc\//, '')}): ${why}`.slice(0, 300));
  }
  /* Until nothing more comes: an answer may be cut short without saying so. Each part starts after the last key, not at a number of rows,
     because rows that are deleted meanwhile would move the others up, and one that is skipped would look like it was deleted. */
  async function all(table, id) {
    const out = []; for (let last = null; ;) { const l = await ask('GET', table, { select: '*', order: id + '.asc', limit: '1000', ...(last === null ? {} : { [id]: 'gt.' + last }) }); if (!l.length) return out; out.push(...l); last = l[l.length - 1][id]; }
  }
  return {
    ask, all, mine, rpc: (name, args = {}) => ask('POST', 'rpc/' + name, null, args),
    /* Who is this? Their email and their place on the access list, '' when they are not on it. null when this is no sign-in. */
    async who(token) {
      if (!token) return null;
      const res = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) }); if (res.status >= 500) throw new Error('Could not check who is asking'); if (!res.ok) return null;
      const email = String((await res.json()).email || '').toLowerCase(); if (!email) return null;
      const [u] = await ask('GET', 'sm_allowed_users', { select: 'role', email: 'eq.' + email }); return { email, role: u ? u.role : '' };
    },
  };
}

export const tokenOf = req => (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');

/* answer(req) gives [status, data]. From a browser only our own page may ask, and only it may read the answer. */
export const doorway = answer => async req => {
  const origin = req.headers.get('Origin'), cors = origin && ours(origin) ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '3600' } : {}, head = { ...cors, Vary: 'Origin' };
  if (origin && !ours(origin)) return Response.json({ ok: false, error: 'Not allowed' }, { status: 403, headers: head });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head }); if (req.method !== 'POST') return Response.json({ ok: false, error: 'Only POST' }, { status: 405, headers: head });
  let status, data; try { [status, data] = await answer(req); } catch (e) { [status, data] = [500, { ok: false, error: String(e.message || e).slice(0, 300) }]; }
  return Response.json(data, { status, headers: head });
};
