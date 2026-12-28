/* The Schedule's database for tests: the same calls as supabase/functions/notion-sync/db.js, on plain lists. */
const copy = v => structuredClone(v);
export function fakeDb({ rows = [], settings, links = [], people = [], state = {}, jobs = null } = {}) {
  const d = { rows: copy(rows), settings, links: copy(links), people: copy(people), jobs: copy(jobs), state: { id: 1, enabled: true, props: null, summary: null, running_since: null, ...state }, log: [], writes: 0, before: {}, gone: [], now: () => Date.now() };
  /* What the database does by itself whenever a card is deleted, whoever deletes it. */
  d.remove = (...ids) => { const out = d.rows.filter(r => ids.includes(r.id)); d.rows = d.rows.filter(r => !out.includes(r)); d.gone = [...d.gone.filter(g => !out.some(r => r.id === g.id)), ...out.map(r => ({ id: r.id, content_id: r.content_id, row: copy(r), gone_at: new Date(d.now()).toISOString() }))]; return out; };
  /* before.name: something that happens, or goes wrong, just before that call. */
  const call = (name, f, writes) => async (...a) => { if (d.before[name]) await d.before[name](...a); if (writes) d.writes++; return copy(await f(...copy(a))); };
  d.api = {
    state: call('state', () => d.state), look: call('look', () => d.state.enabled ? JSON.stringify(d.rows.map(r => [r.id, r.updated_at])) : null),
    lock: call('lock', () => { if (d.state.running_since) return false; d.runs = (d.runs || 0) + 1; d.state.running_since = 'now'; return true; }), unlock: call('unlock', () => { d.state.running_since = null; }),
    read: call('read', () => ({ rows: d.rows, settings: d.settings, links: d.links, people: d.people, state: d.state, gone: d.gone })),
    rowsOf: call('rowsOf', cid => d.rows.filter(r => r.content_id === cid)),
    patchTask: call('patchTask', (id, patch, stamp) => { const r = d.rows.find(x => x.id === id && x.updated_at === stamp); if (r) Object.assign(r, patch); return !!r; }, 1),
    addTasks: call('addTasks', rows => { if (new Set(rows.map(r => Object.keys(r).sort().join())).size > 1) throw new Error('All object keys must match'); rows.filter(n => !d.rows.some(r => r.id === n.id)).forEach(n => d.rows.push(n)); }, 1),
    deleteContent: call('deleteContent', (cid, ids) => { return d.remove(...d.rows.filter(r => r.content_id === cid || ids.includes(r.id)).map(r => r.id)); }, 1),
    saveLink: call('saveLink', l => { const was = d.links.find(x => x.content_id === l.content_id); if (was) Object.assign(was, l); else d.links.push({ page_id: null, url: null, state: 'new', base: null, saved_rows: null, trashed_by: null, trashed_at: null, error: null, ...l }); }, 1),
    /* null: a database from before the tasks. */
    jobs: call('jobs', () => d.jobs), addJobs: call('addJobs', l => { l.filter(n => !d.jobs.some(j => j.task_id === n.task_id)).forEach(n => d.jobs.push({ synced_at: null, ...n })); }, 1),
    saveJob: call('saveJob', j => { if (j.page_id && d.jobs.some(x => x.page_id === j.page_id && x.task_id !== j.task_id)) throw new Error('duplicate key'); const was = d.jobs.find(x => x.task_id === j.task_id); if (was) Object.assign(was, j); else d.jobs.push({ synced_at: null, ...j }); }, 1),
    savePeople: call('savePeople', l => { l.forEach(p => { d.people = [...d.people.filter(x => x.id !== p.id), p]; }); }, 1),
    saveState: call('saveState', p => { Object.assign(d.state, p); }, 1), addLog: call('addLog', l => { d.log.push(...l); }, 1),
  };
  return d;
}
