/* A stand-in for the Notion API, only as much as the sync uses, with its bad habits: pages of results, at most three requests a second,
   templates that arrive late and write over what is there, people without an email address. Time is not real: sleep moves the clock. */
const TYPES = { Topic: 'title', 'Posting Date': 'date', Project: 'relation', Status: 'status', 'Content Type': 'select', Format: 'select', 'Shoot Date': 'date', 'Edit Date': 'date', 'Design Date': 'date',
  'Shoot by': 'people', 'Edit by': 'people', 'Design by': 'people', Others: 'rich_text', Batch: 'select', 'Schedule ID': 'rich_text', 'Production Team': 'people', 'Content Pillar': 'select' };
const STATUS = ['Planning', 'Done Planning', 'Producing', 'Done Production', 'Posted'];
export const nid = n => `1a1a1a1a-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const DATA = nid(1000), TASKS = nid(1500), KEY = 'secret_never_shown';
/* The Task List: another list, whose tasks point at pages of the calendar. */
const JOBS = { Task: 'title', Assignee: 'people', Status: 'status', 'Due Date': 'date', 'Design Task': 'checkbox', 'Posting Calendar': 'relation', Remark: 'rich_text' }, JOB_STATUS = ['Not started', 'Very Urgent', 'In progress', 'Pending FU / Discuss', 'Done', 'Archive'];

/* tasks: with a Task List beside the calendar. */
export function fakeNotion({ start = '2026-12-22T10:00:00.000Z', size = 100, templateDelay = 3000, tasks = false } = {}) {
  let clock = Date.parse(start), next = 2000; const w = { calls: [], pages: new Map(), late: [], faults: [], rest: [], users: [{ object: 'user', id: nid(1), name: 'yiwen', type: 'person', person: {} }, { object: 'user', id: nid(90), name: 'Sync', type: 'bot', bot: {} }] };
  const iso = () => new Date(clock).toISOString();
  w.now = () => clock; w.sleep = async ms => { clock += ms; };
  w.schema = Object.fromEntries(Object.entries(TYPES).map(([name, type], i) => [name, { id: type === 'title' ? 'title' : 'p%3A' + i, name, type, ...(type === 'status' ? { status: { options: STATUS.map(n => ({ name: n })) } } : { [type]: {} }) }]));
  if (tasks) w.schema['Task List'] = { id: 'p%3Atl', name: 'Task List', type: 'relation', relation: { data_source_id: TASKS } };
  w.jobs = Object.fromEntries(Object.entries(JOBS).map(([name, type], i) => [name, { id: type === 'title' ? 'title' : 'j%3A' + i, name, type, ...(type === 'status' ? { status: { options: JOB_STATUS.map(n => ({ name: n })) } } : { [type]: {} }) }]));
  const fieldsOf = p => p.data === TASKS ? w.jobs : w.schema;
  const blank = { checkbox: () => false, title: () => [], rich_text: () => [], date: () => null, relation: () => [], people: () => [], select: () => null, status: p => ({ name: p && p.data === TASKS ? 'Not started' : 'Planning' }) };
  /* What a request sends is not quite what comes back. */
  const stored = (type, v) => type === 'title' || type === 'rich_text' ? v.map(x => ({ type: 'text', plain_text: x.text.content })) : type === 'date' ? v && { start: v.start, end: v.end || null, time_zone: null } : type === 'people' ? v.map(x => ({ object: 'user', id: x.id, ...(w.names[x.id] ? { name: w.names[x.id], type: 'person', person: {} } : {}) })) : type === 'relation' ? v.map(x => ({ id: x.id.replace(/-/g, '').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') })) : v;
  w.names = { [nid(1)]: 'yiwen', [nid(2)]: 'Boon' };
  const write = (p, props) => { for (const [name, v] of Object.entries(props || {})) { const d = Object.values(fieldsOf(p)).find(x => x.name === name || x.id === name); if (!d) throw { status: 400, message: `${name} is not a property that exists.` }; p.values[d.id] = stored(d.type, v[d.type]); } p.last_edited_time = iso(); };
  const show = (p, only) => ({ object: 'page', id: p.id, url: p.url, created_time: p.created_time, last_edited_time: p.last_edited_time, in_trash: p.in_trash, is_archived: p.is_archived, parent: p.under ? { type: 'page_id', page_id: p.under } : { type: 'data_source_id', data_source_id: p.data },
    properties: Object.fromEntries(Object.values(fieldsOf(p)).filter(d => !only || only.includes(d.name) || only.includes(d.id)).map(d => [d.name, { id: d.id, type: d.type, [d.type]: p.values[d.id] ?? blank[d.type](p) }])) });
  w.make = (props, o = {}) => { const p = { id: nid(next++), values: {}, in_trash: false, is_archived: false, data: DATA, created_time: iso(), ...o }; p.url = 'https://www.notion.so/' + p.id.replace(/-/g, ''); write(p, props); w.pages.set(p.id, p); return p; };
  w.value = (p, name) => { const d = fieldsOf(p)[name], v = p.values[d.id] ?? blank[d.type](p); if (d.type === 'checkbox') return v; return d.type === 'title' || d.type === 'rich_text' ? v.map(x => x.plain_text).join('') : d.type === 'date' ? v && [v.start, v.end].filter(Boolean).join('/') : d.type === 'people' || d.type === 'relation' ? v.map(x => x.id) : v && v.name; };
  /* A template: the fields it fills in when it finally arrives, over whatever is there. */
  w.templates = []; w.template = (name, props, data = DATA) => { const p = w.make(props, { data, template: true }); w.pages.delete(p.id); w.templates.push({ id: p.id, name, is_default: false, page: p }); return p; };
  const arrive = () => { w.late = w.late.filter(l => { if (l.at > clock) return true; const p = w.pages.get(l.page), t = w.templates.find(x => x.id === l.template); if (p && t) { Object.assign(p.values, structuredClone(t.page.values)); p.last_edited_time = iso(); } return false; }); };
  /* fault({ method, path, status, times, after, headers, body }): the next matching requests go wrong. after: the change is made first. drop: no answer at all. */
  w.fault = f => w.faults.push({ times: 1, skip: 0, ...f });
  /* p.slow: the list has not noticed yet that this page is in the trash. */
  const listed = p => (!p.in_trash || p.slow) && !p.template;
  /* behind: the list shows a page as it was so many milliseconds ago; asked for by itself, it is up to date. */
  const old = new Map(), asListed = p => { if (!w.behind) return p; const l = old.get(p.id) || []; return l.filter(v => v.at <= clock - w.behind).at(-1)?.p || l[0]?.p || p; };
  const remember = () => { if (w.behind) w.pages.forEach(p => { const l = old.get(p.id) || []; if (!l.length || JSON.stringify(l.at(-1).p.values) !== JSON.stringify(p.values)) old.set(p.id, [...l, { at: clock, p: structuredClone(p) }]); }); };
  function handle(method, path, query, body) {
    let m;
    if (tasks && path === `/v1/data_sources/${TASKS}` && !w.shut) return { object: 'data_source', id: TASKS, in_trash: false, properties: w.jobs }; if (path.startsWith(`/v1/data_sources/${TASKS}`) && (!tasks || w.shut)) throw { status: 404, code: 'object_not_found', message: 'Could not find data source' };
    if (method === 'GET' && path === `/v1/data_sources/${DATA}`) return { object: 'data_source', id: DATA, in_trash: false, properties: w.schema };
    if (method === 'GET' && (m = path.match(/^\/v1\/data_sources\/([0-9a-f-]+)\/templates$/))) return { templates: w.templates.filter(t => t.page.data === m[1]).map(({ id, name, is_default }) => ({ id, name, is_default })), has_more: false, next_cursor: null };
    if (method === 'POST' && (m = path.match(/^\/v1\/data_sources\/([0-9a-f-]+)\/query$/))) {
      const src = m[1];
      const only = query.getAll('filter_properties'); let l = [...w.pages.values()].filter(p => listed(p) && p.data === src && (!p.is_archived || body.archive_status === 'all') && !(p.hidden));
      /* Notion only knows the minute of an edit. */
      const fits = (p, f) => { if (f.and) return f.and.every(x => fits(p, x)); if (f.or) return f.or.some(x => fits(p, x)); if (f.timestamp) return Math.floor(Date.parse(p[f.timestamp]) / 60000) * 60000 >= Date.parse(f[f.timestamp].on_or_after);
        const v = w.value(p, Object.values(fieldsOf(p)).find(d => d.id === f.property || d.name === f.property).name); return f.relation ? v.length > 0 : v === (f.rich_text || f.title).equals; };
      if (body.filter) l = l.filter(p => fits(p, body.filter));
      const from = Number(body.start_cursor || 0), n = Math.min(size, body.page_size || 100), out = l.slice(from, from + n).map(asListed), more = from + n < l.length;
      return { object: 'list', results: out.map(p => ({ ...show(p, only.length ? only : ['title']), ...(p.slow ? { in_trash: false } : {}) })), has_more: more, next_cursor: more ? String(from + n) : null };
    }
    /* Guests are not on the list of users; who knows their id can ask for each of them. */
    if (method === 'GET' && path === '/v1/users') return { object: 'list', results: w.users.filter(u => !u.guest), has_more: false, next_cursor: null };
    if (method === 'GET' && path.startsWith('/v1/users/')) { const u = w.users.find(x => x.id === path.slice(10)); if (!u) throw { status: 404, message: 'Could not find user' }; const { guest, ...plain } = u; return plain; }
    if (method === 'POST' && path === '/v1/pages') { if (body.parent.data_source_id === TASKS && (!tasks || w.shut)) throw { status: 404, message: 'Could not find data source' }; const p = w.make(body.properties, { data: body.parent.data_source_id }); if (body.template) w.late.push({ page: p.id, template: body.template.template_id, at: clock + templateDelay }); return show(p); }
    if ((m = path.match(/^\/v1\/pages\/([0-9a-f-]+)$/))) {
      const id = m[1].replace(/-/g, '').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'), t = w.templates.find(x => x.id === id), p = w.pages.get(id) || (t && t.page); if (!p || p.unseen) throw { status: 404, code: 'object_not_found', message: 'Could not find page with ID: ' + m[1] };
      if (method === 'PATCH') { if ('in_trash' in body) p.in_trash = body.in_trash; write(p, body.properties); }
      return show(p);
    }
    throw { status: 400, message: 'The fake does not know ' + method + ' ' + path };
  }
  w.fetch = async (url, init = {}) => {
    const u = new URL(url), method = init.method || 'GET', body = init.body ? JSON.parse(init.body) : {}; clock += 60; arrive(); remember(); w.calls.push({ method, path: u.pathname, query: u.searchParams, body, at: clock, headers: init.headers });
    const answer = (status, data, headers = {}) => new Response(JSON.stringify(data), { status, headers }), bad = (status, message, more = {}, headers) => answer(status, { object: 'error', status, code: more.code || 'x', message, ...more }, headers);
    if (init.headers.Authorization !== 'Bearer ' + KEY) return bad(401, 'API token is invalid.');
    if (init.headers['Notion-Version'] !== '2026-12-01') return bad(400, 'wrong version');
    w.rest = w.rest.filter(t => t > clock - 1000); if (w.rest.length >= 3) return bad(429, 'Slow down', { code: 'rate_limited' }, { 'Retry-After': '1' }); w.rest.push(clock);
    const f = w.faults.find(x => x.times > 0 && (!x.method || x.method === method) && (!x.path || x.path.test(u.pathname)) && (!x.when || x.when(body)) && (!x.asks || x.asks.test(u.search))); let done;
    if (f && f.skip > 0) f.skip--; else if (f) { f.times--; if (f.after) done = handle(method, u.pathname, u.searchParams, body); if (f.drop) throw new TypeError('fetch failed'); return bad(f.status, f.message || 'broken', { ...(f.body || {}), ...(f.commits ? { additional_data: { committed_resource_id: done.id } } : {}) }, f.headers); }
    try { return answer(200, handle(method, u.pathname, u.searchParams, body)); } catch (e) { if (e.status) return bad(e.status, e.message, { code: e.code }); throw e; }
  };
  w.count = (method, re) => w.calls.filter(c => c.method === method && re.test(c.path)).length;
  return w;
}
