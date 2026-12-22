/* The door of the sync: checks who is asking and for what, then runs it. Supabase does not check anything for us here (verify_jwt is off),
   because the timer has no sign-in; it brings a word of its own instead. */
import { makeDb } from './db.js';
import { makeNotion } from './notion.js';
import { runSync } from './run.js';

const EDIT = ['admin', 'editor'], MAY = new Map([['run', EDIT], ['restore', EDIT], ['confirm-deletes', EDIT], ['dry', ['admin']]]), CHOOSES = ['restore', 'confirm-deletes'];
const ours = o => o === 'https://inhousemarketinghub.github.io' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(o);
const LIMIT = 120000; /* The function is ended after 150 seconds. */

/* New keys come as a list by name; the old kind is a plain one, and goes away at the end of 2026. */
function databaseKey(env) { try { const k = JSON.parse(env.SUPABASE_SECRET_KEYS || '{}'); if (k.default) return k.default; } catch { /* not a list */ } return env.SUPABASE_SERVICE_ROLE_KEY || ''; }

export function makeDoor({ env, fetch, sleep, now = Date.now }) {
  const db = makeDb({ url: env.SUPABASE_URL, key: databaseKey(env), fetch }), key = String(env.NOTION_KEY || '').trim();
  async function ask(req) {
    if (req.method !== 'POST') return [405, { ok: false, error: 'Only POST' }];
    const word = req.headers.get('x-cron-key'), timer = word !== null; let role = '';
    if (timer) { if (!word || !(await db.cronOk(word))) return [401, { ok: false, error: 'Not allowed' }]; }
    else {
      const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''); role = token ? await db.roleOf(token) : null;
      if (role === null) return [401, { ok: false, error: 'Sign in first' }]; if (!EDIT.includes(role)) return [403, { ok: false, error: 'You can only look' }];
    }
    const b = await req.json().catch(() => null), action = b && b.action, ids = b && b.contentIds;
    if (!MAY.has(action) || (CHOOSES.includes(action) && !(Array.isArray(ids) && ids.length > 0 && ids.length <= 500 && ids.every(x => typeof x === 'string' && x.length <= 100)))) return [400, { ok: false, error: 'Not a request the sync knows' }];
    if (timer ? action !== 'run' : !MAY.get(action).includes(role)) return [403, { ok: false, error: 'Not allowed' }];
    const state = await db.state(); if (!state.enabled && action !== 'dry') return [200, { ok: true, off: true }];
    const lacks = !key ? 'The Notion key is not in Supabase yet' : !state.data_source_id ? 'The sync does not know which Notion calendar to use yet' : '';
    if (lacks) { if (state.enabled) await db.saveState({ last_error: lacks }); return [200, { ok: false, error: lacks }]; }
    const notion = makeNotion({ key, dataSource: state.data_source_id, fetch, sleep, now, until: now() + LIMIT, api: env.NOTION_API || undefined });
    return [200, await runSync({ db, notion, sleep, now, action, contentIds: CHOOSES.includes(action) ? ids : [] })];
  }
  return async req => {
    const origin = req.headers.get('Origin'), cors = origin && ours(origin) ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '3600' } : {}, head = { ...cors, Vary: 'Origin' };
    if (origin && !ours(origin)) return Response.json({ ok: false, error: 'Not allowed' }, { status: 403, headers: head });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    let status, data; try { [status, data] = await ask(req); } catch (e) { [status, data] = [500, { ok: false, error: String(e.message || e).slice(0, 300) }]; }
    return Response.json(data, { status, headers: head });
  };
}
