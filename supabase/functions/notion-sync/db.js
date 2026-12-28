/* The Schedule's database, as far as the sync needs it. Uses the service key, which only the cloud function has. */
import { makeRest } from './rest.js';

const text = v => '"' + String(v).replace(/[\\"]/g, '\\$&') + '"';

export function makeDb({ url, key, fetch }) {
  const { ask, all, rpc, who } = makeRest({ url, key, fetch });
  const eq = v => 'eq.' + v, upsert = (table, id, rows, how = 'merge') => ask('POST', table, { on_conflict: id }, rows, `resolution=${how}-duplicates,return=minimal`);
  return {
    lock: async () => (await rpc('sm_notion_lock')) === true, unlock: () => rpc('sm_notion_unlock'), cronOk: async k => (await rpc('sm_notion_cron_ok', { key: k })) === true,
    /* In one word how the Schedule stands: another word means that something changed. null while the sync is switched off. */
    look: () => rpc('sm_notion_look'),
    async state() { const [s] = await ask('GET', 'sm_notion_state', { select: '*', id: 'eq.1' }); if (!s) throw new Error('The Notion sync is not set up in the database'); return s; },
    async read() {
      /* The deleted ones are read last: a card deleted in between is then in both lists, and the one that is there counts. */
      const [rows, links, people, meta, state] = await Promise.all([all('sm_tasks', 'id'), all('sm_notion_links', 'content_id'), all('sm_notion_people', 'id'), ask('GET', 'sm_meta', { select: 'value', key: 'eq.settings' }), this.state()]), gone = await all('sm_notion_gone', 'id');
      return { rows, links, people, settings: meta[0] ? meta[0].value : null, state, gone };
    },
    people: () => all('sm_notion_people', 'id'),
    rowsOf: cid => ask('GET', 'sm_tasks', { select: 'id', content_id: eq(cid) }),
    patchTask: async (id, patch, stamp) => (await ask('PATCH', 'sm_tasks', { id: eq(id), updated_at: eq(stamp), select: 'id' }, patch, 'return=representation')).length > 0,
    addTasks: rows => upsert('sm_tasks', 'id', rows, 'ignore'),
    deleteContent: (cid, ids) => ask('DELETE', 'sm_tasks', { or: `(content_id.eq.${text(cid)},id.in.(${ids.map(text).join(',')}))` }, undefined, 'return=representation'),
    saveLink: link => upsert('sm_notion_links', 'content_id', [link]),
    /* The tasks in Notion, one line for each step. null while the database does not have them yet: then none are sent. */
    async jobs() { try { return await all('sm_notion_tasks', 'task_id'); } catch (e) { if (e.status === 404) return null; throw e; } },
    addJobs: rows => upsert('sm_notion_tasks', 'task_id', rows, 'ignore'), saveJob: row => upsert('sm_notion_tasks', 'task_id', [row]),
    savePeople: list => upsert('sm_notion_people', 'id', list.map(p => ({ ...p, updated_at: new Date().toISOString() }))),
    saveState: patch => ask('PATCH', 'sm_notion_state', { id: 'eq.1' }, patch, 'return=minimal'),
    addLog: list => ask('POST', 'sm_notion_log', null, list, 'return=minimal'),
    /* Who an account is in Notion, for the rules of the database. Nobody: no line. */
    saveWho: (email, person, linked) => person ? upsert('sm_who', 'email', [{ email, person, linked: !!linked, seen_at: new Date().toISOString() }]) : ask('DELETE', 'sm_who', { email: eq(email) }, undefined, 'return=minimal'),
    /* Who is asking: their address and their place on the access list, '' when they are not on it. null when this is no sign-in. */
    who,
  };
}
