/* The door of the sync: checks who is asking and for what, then runs it. Supabase does not check anything for us here (verify_jwt is off),
   because the timer has no sign-in; it brings a word of its own instead. */
import { makeDb } from './db.js';
import { makeNotion } from './notion.js';
import { runSync } from './run.js';
import { watch } from './watch.js';
import { memberOf } from './sync-rules.js';
import { databaseKey, doorway, tokenOf } from './rest.js';

const EDIT = ['admin', 'editor'], MAY = new Map([['run', EDIT], ['restore', EDIT], ['confirm-deletes', EDIT], ['watch', []], ['dry', ['admin']], ['me', [...EDIT, 'viewer']]]), CHOOSES = ['restore', 'confirm-deletes'];
const LIMIT = 120000; /* The function is ended after 150 seconds. */

/* later: keeps the function alive for something that goes on after the answer. */
export function makeDoor({ env, fetch, later = () => {}, sleep = ms => new Promise(r => setTimeout(r, ms)), now = Date.now }) {
  const db = makeDb({ url: env.SUPABASE_URL, key: databaseKey(env), fetch }), key = String(env.NOTION_KEY || '').trim();
  /* Who in Notion is this? The Notion account they linked says it for sure; its number first, then its address, in case another workspace gives another number. */
  async function whoLinked(notion, linked, seen = {}) {
    const plain = v => String(v).replace(/-/g, '').toLowerCase(), one = linked.id && (await db.people()).find(p => plain(p.id) === plain(linked.id)); if (one) return one.id;
    const found = await whoIs(notion, linked.email, seen); if (found || !/^[0-9a-f]{32}$/.test(plain(linked.id))) return found;
    /* Linked, and no page has named them yet: Notion says whether this is a person of the workspace. Then the link is enough, and they are on the list from now on. */
    const p = await notion.person(linked.id), id = p && p.type !== 'bot' ? plain(p.id).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') : ''; if (!id) return '';
    await db.savePeople([{ id, name: String(p.name || '').trim(), uses: 0 }]); return id;
  }
  /* Who in Notion signs in with this address? First the members; guests are not on that list, so each one the calendar names is asked for. */
  async function whoIs(notion, email, seen = {}) {
    /* Notion may refuse the list and give none: that is no answer, and nobody is taken off for it. */
    const members = await notion.members(); seen.blind = !members.length; const here = new Set(members.map(m => String(m.id).replace(/-/g, '').toLowerCase())), found = memberOf(members, email); if (found) return found;
    for (const p of (await db.people()).filter(x => !here.has(x.id.replace(/-/g, ''))).sort((a, b) => b.uses - a.uses)) { const one = await notion.person(p.id), id = one ? memberOf([one], email) : ''; if (id) return id; }
    return '';
  }
  async function ask(req) {
    const word = req.headers.get('x-cron-key'), timer = word !== null; let role = '', email = '', linked = null;
    if (timer) { if (!word || !(await db.cronOk(word))) return [401, { ok: false, error: 'Not allowed' }]; }
    else {
      const who = await db.who(tokenOf(req)); if (!who) return [401, { ok: false, error: 'Sign in first' }];
      ({ role, email, notion: linked } = who); if (!role) return [403, { ok: false, error: 'Not allowed' }];
    }
    const b = await req.json().catch(() => null), action = b && b.action, ids = b && b.contentIds;
    const unknown = [400, { ok: false, error: 'Not a request the sync knows' }]; if (!MAY.has(action)) return unknown;
    if (timer ? !['run', 'watch'].includes(action) : !MAY.get(action).includes(role)) return [403, { ok: false, error: role === 'viewer' ? 'You can only look' : 'Not allowed' }];
    if (CHOOSES.includes(action) && !(Array.isArray(ids) && ids.length > 0 && ids.length <= 500 && ids.every(x => typeof x === 'string' && x.length <= 100))) return unknown;
    /* quiet: for the first sync, which puts people on many pages at once. */
    if (b.quiet !== undefined && !(b.quiet === true && action === 'run' && role === 'admin')) return [403, { ok: false, error: 'Not allowed' }];
    const state = await db.state(); if (!state.enabled && action !== 'dry') return [200, { ok: true, off: true }];
    const lacks = !key ? 'The Notion key is not in Supabase yet' : !state.data_source_id ? 'The sync does not know which Notion calendar to use yet' : '';
    if (lacks) { if (state.enabled) await db.saveState({ last_error: lacks }); return [200, { ok: false, error: lacks }]; }
    const notion = makeNotion({ key, dataSource: state.data_source_id, quiet: b.quiet === true, fetch, sleep, now, until: now() + LIMIT, api: env.NOTION_API || undefined });
    /* What goes wrong in a sync is kept by the sync itself; a look that goes wrong is simply done again by the next one. */
    if (action === 'watch') { later(watch({ db, notion, sleep, now }).catch(() => {})); return [200, { ok: true, watching: true }]; }
    /* Somebody who signs in with the address Notion knows does not have to link anything. The addresses stay here. */
    /* The answer is kept too: with it the database knows who may come in when everyone has to be known in Notion. */
    if (action === 'me') { const seen = {}, person = linked ? await whoLinked(notion, linked, seen) : await whoIs(notion, email, seen); if (person || !seen.blind) await db.saveWho(email, person, !!linked); return [200, { ok: true, person, linked: !!linked }]; }
    return [200, await runSync({ db, notion, sleep, now, action, contentIds: CHOOSES.includes(action) ? ids : [] })];
  }
  return doorway(ask);
}
