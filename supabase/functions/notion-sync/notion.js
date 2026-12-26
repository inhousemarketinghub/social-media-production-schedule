/* Talks to the Notion API: one request at a time, not too fast, and again when Notion is busy. Nothing here knows about the Schedule.
   The key is used for the request and nowhere else: not in an error, not in a log. */
import { SyncStop } from './sync-rules.js';

const VERSION = '2026-12-01', API = 'https://api.notion.com/v1', GAP = 350, TRIES = 3;
/* Fields the sync does not write but reads names of people from, while they exist. */
const ALSO = ['Production Team'];
/* maybe: the request may have worked although there was no proper answer. */
export class NotionError extends Error { constructor(message, { status = 0, maybe = false } = {}) { super(message); this.status = status; this.maybe = maybe; } }
export class OutOfTime extends Error { constructor() { super('Out of time'); } }

/* quiet: Notion does not tell people that a page was changed or that they were put on it. */
export function makeNotion({ key, dataSource, quiet = false, fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), now = Date.now, until = Infinity, api = API }) {
  let last = -Infinity;
  const clean = s => String(s || '').split(key).join('…').slice(0, 300), wait = async ms => { if (now() + ms > until) throw new OutOfTime(); if (ms > 0) await sleep(ms); };
  const hush = quiet ? { notifications: { mode: 'silent' } } : {};
  /* again: may the same request be sent twice? Reading and setting values, yes. Making a page, no. */
  async function call(method, path, body, { again = true, optional = false } = {}) {
    for (let broken = 0, busy = 0; ;) {
      await wait(Math.max(0, last + GAP - now())); last = now();
      let res, data = {};
      try {
        res = await fetch(api + path, { method, headers: { Authorization: 'Bearer ' + key, 'Notion-Version': VERSION, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(Math.max(1000, Math.min(30000, until - now()))) });
        data = await res.json().catch(() => null); if (!data && res.ok) throw 0;
      } catch { /* No answer, or half of one. */
        if (!again || ++broken > TRIES) throw new NotionError('Notion did not answer', { maybe: true });
        await wait(1000 * 2 ** (broken - 1)); continue;
      }
      if (res.ok) return data;
      data = data || {}; const s = res.status, more = data.additional_data || {};
      if ((s === 429 || s === 529) && more.rate_limit_reason !== 'public_api_request_blocked' && ++busy <= 8) { await wait(Math.max(1, Number(res.headers.get('Retry-After')) || 2 ** busy) * 1000); continue; }
      if (s === 401) throw new SyncStop('Notion does not accept the key any more');
      if (s === 403 && optional) return null;
      if (s === 403) throw new SyncStop('Notion does not allow this: ' + clean(data.message));
      if (s >= 500 || s === 409) {
        /* Saved, but Notion had no time left to say so. It names the page it made. */
        if (more.committed_resource_id) return { id: more.committed_resource_id, url: 'https://www.notion.so/' + String(more.committed_resource_id).replace(/-/g, '') };
        if (again && ++broken <= TRIES) { await wait(1000 * 2 ** (broken - 1)); continue; }
        throw new NotionError('Notion had a problem: ' + clean(data.message), { status: s, maybe: s !== 409 });
      }
      throw new NotionError('Notion said: ' + clean(data.message), { status: s });
    }
  }
  /* A list to its very end, or an error. */
  async function list(ask, key = 'results') {
    const out = []; let cursor;
    do {
      const r = await ask(cursor); if (!r) return out;
      if (r.request_status && r.request_status.type === 'incomplete') throw new SyncStop('The Content Calendar has too many pages to read');
      out.push(...r[key]); if (r.has_more && !r.next_cursor) throw new NotionError('Notion broke off a list'); cursor = r.has_more ? r.next_cursor : null;
    } while (cursor);
    return out;
  }
  const query = (body, names) => list(cursor => call('POST', `/data_sources/${dataSource}/query?` + names.map(n => 'filter_properties=' + encodeURIComponent(n)).join('&'), { page_size: 100, archive_status: 'all', result_type: 'page', ...body, ...(cursor ? { start_cursor: cursor } : {}) }));
  const page = c => '?page_size=100' + (c ? '&start_cursor=' + encodeURIComponent(c) : ''), same = (a, b) => String(a || '').replace(/-/g, '') === String(b || '').replace(/-/g, '');
  let extra = [];

  return {
    async schema() { const d = await call('GET', '/data_sources/' + dataSource); if (d.in_trash) throw new SyncStop('The Content Calendar is in the Notion trash'); extra = ALSO.filter(n => d.properties[n] && d.properties[n].type === 'people'); return d; },
    queryAll: props => query({}, [...Object.values(props).map(p => p.name), ...extra]),
    /* For the look every few seconds: only what was edited lately, and only which pages there are. */
    queryEdited: (props, since) => query({ filter: { timestamp: 'last_edited_time', last_edited_time: { on_or_after: since } } }, [...Object.values(props).map(p => p.name), ...extra]),
    listIds: async props => (await query({}, [props.title.name])).map(p => p.id),
    /* The page that carries this Schedule ID, for when making it gave no answer. */
    findPage: async (props, contentId) => (await query({ filter: { property: props.scheduleId.name, rich_text: { equals: contentId } } }, [props.scheduleId.name]))[0] || null,
    members: () => list(c => call('GET', '/users' + page(c), null, { optional: true })),
    /* One person, guests too, who are not on the list of members. null when they left or may not be read. */
    async person(id) { try { return await call('GET', '/users/' + id, null, { optional: true }); } catch (e) { if (e.status === 404) return null; throw e; } },
    async templates() {
      const l = await list(c => call('GET', `/data_sources/${dataSource}/templates` + page(c)), 'templates'), out = {};
      for (const [k, re] of [['reels', /\breels?\b/i], ['post', /\bposts?\b/i]]) { const t = l.find(x => re.test(x.name)); if (t) out[k] = { id: t.id, page: await call('GET', '/pages/' + t.id) }; }
      return out;
    },
    getPage: id => call('GET', '/pages/' + id),
    /* { page } when it is still in the calendar, else { gone: 'trash' or why }. */
    async lookUp(id) {
      let p; try { p = await call('GET', '/pages/' + id); } catch (e) { if (e.status === 404) return { gone: 'Notion cannot find this page, or the sync may not see it' }; throw e; }
      const up = p.parent || {}, at = up.data_source_id, MOVED = { gone: 'This page was moved out of the Content Calendar' }; if (at ? !same(at, dataSource) : up.page_id || up.block_id || up.workspace) return MOVED;
      return p.in_trash ? { gone: 'trash' } : at ? { page: p } : MOVED;
    },
    createPage: ({ properties, template }) => call('POST', '/pages', { parent: { type: 'data_source_id', data_source_id: dataSource }, properties, ...hush, ...(template ? { template: { type: 'template_id', template_id: template, timezone: 'Asia/Kuala_Lumpur' } } : {}) }, { again: false }),
    /* silent: this one change is told to nobody, whatever the run is. */
    updatePage: (id, properties, silent) => call('PATCH', '/pages/' + id, { properties, ...(silent ? { notifications: { mode: 'silent' } } : hush) }),
    trashPage: id => call('PATCH', '/pages/' + id, { in_trash: true }),
    restorePage: id => call('PATCH', '/pages/' + id, { in_trash: false }),
  };
}
