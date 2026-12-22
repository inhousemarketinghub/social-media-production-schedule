/* The Schedule's database, as far as the sync needs it. Uses the service key, which only the cloud function has. */
const text = v => '"' + String(v).replace(/[\\"]/g, '\\$&') + '"';

export function makeDb({ url, key, fetch }) {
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
  const rpc = (name, args = {}) => ask('POST', 'rpc/' + name, null, args), eq = v => 'eq.' + v, upsert = (table, id, rows, how = 'merge') => ask('POST', table, { on_conflict: id }, rows, `resolution=${how}-duplicates,return=minimal`);
  return {
    lock: async () => (await rpc('sm_notion_lock')) === true, unlock: () => rpc('sm_notion_unlock'), cronOk: async k => (await rpc('sm_notion_cron_ok', { key: k })) === true,
    async state() { const [s] = await ask('GET', 'sm_notion_state', { select: '*', id: 'eq.1' }); if (!s) throw new Error('The Notion sync is not set up in the database'); return s; },
    async read() {
      const [rows, links, people, meta, state] = await Promise.all([all('sm_tasks', 'id'), all('sm_notion_links', 'content_id'), all('sm_notion_people', 'id'), ask('GET', 'sm_meta', { select: 'value', key: 'eq.settings' }), this.state()]);
      return { rows, links, people, settings: meta[0] ? meta[0].value : null, state };
    },
    rowsOf: cid => ask('GET', 'sm_tasks', { select: 'id', content_id: eq(cid) }),
    patchTask: async (id, patch, stamp) => (await ask('PATCH', 'sm_tasks', { id: eq(id), updated_at: eq(stamp), select: 'id' }, patch, 'return=representation')).length > 0,
    addTasks: rows => upsert('sm_tasks', 'id', rows, 'ignore'),
    deleteContent: (cid, ids) => ask('DELETE', 'sm_tasks', { or: `(content_id.eq.${text(cid)},id.in.(${ids.map(text).join(',')}))` }, undefined, 'return=representation'),
    saveLink: link => upsert('sm_notion_links', 'content_id', [link]),
    savePeople: list => upsert('sm_notion_people', 'id', list.map(p => ({ ...p, updated_at: new Date().toISOString() }))),
    saveState: patch => ask('PATCH', 'sm_notion_state', { id: 'eq.1' }, patch, 'return=minimal'),
    addLog: list => ask('POST', 'sm_notion_log', null, list, 'return=minimal'),
    /* Who is this? Their place on the access list, '' when they are not on it, null when this is no sign-in. */
    async roleOf(token) {
      const res = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) }); if (res.status >= 500) throw new Error('Could not check who is asking'); if (!res.ok) return null;
      const email = String((await res.json()).email || '').toLowerCase(); if (!email) return null;
      const [u] = await ask('GET', 'sm_allowed_users', { select: 'role', email: eq(email) }); return u ? u.role : '';
    },
  };
}
