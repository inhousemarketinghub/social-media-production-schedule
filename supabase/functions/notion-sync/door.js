/* The door of the sync: checks who is asking and for what, then runs it. Supabase does not check anything for us here (verify_jwt is off),
   because the timer has no sign-in; it brings a word of its own instead. */
import { makeDb } from './db.js';
import { makeNotion } from './notion.js';
import { runSync } from './run.js';
import { databaseKey, doorway, tokenOf } from './rest.js';

const EDIT = ['admin', 'editor'], MAY = new Map([['run', EDIT], ['restore', EDIT], ['confirm-deletes', EDIT], ['dry', ['admin']]]), CHOOSES = ['restore', 'confirm-deletes'];
const LIMIT = 120000; /* The function is ended after 150 seconds. */

export function makeDoor({ env, fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), now = Date.now }) {
  const db = makeDb({ url: env.SUPABASE_URL, key: databaseKey(env), fetch }), key = String(env.NOTION_KEY || '').trim();
  async function ask(req) {
    const word = req.headers.get('x-cron-key'), timer = word !== null; let role = '';
    if (timer) { if (!word || !(await db.cronOk(word))) return [401, { ok: false, error: 'Not allowed' }]; }
    else {
      role = await db.roleOf(tokenOf(req));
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
  return doorway(ask);
}
