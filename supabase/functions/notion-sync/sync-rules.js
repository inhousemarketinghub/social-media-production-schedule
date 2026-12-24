/* What the Notion sync has to write, and whose change wins. Pure functions, no network and no database, so Node can test them.
   Words used here: "rows" are the Schedule's database rows, "tasks" the same as the page knows them (schedule-rules.js),
   a "content" is every row with one content_id, a "link" says which page it is, "base" is how both sides looked after the last sync.
   Dates are '2026-12-24' or a range '2026-12-21/2026-12-27'; '' is no date. */
import * as shared from './schedule-rules.js';
const SR = globalThis.ScheduleRules || shared.default;

/* Thrown when what was read cannot be right. Nothing at all is written then. The message is for people. */
export class SyncStop extends Error {}

const FIELDS = {
  title: ['Topic', 'title'], post: ['Posting Date', 'date'], project: ['Project', 'relation'], status: ['Status', 'status'], type: ['Content Type', 'select'], batch: ['Batch', 'select'],
  shootDate: ['Shoot Date', 'date'], editDate: ['Edit Date', 'date'], designDate: ['Design Date', 'date'], shootBy: ['Shoot by', 'people'], editBy: ['Edit by', 'people'], designBy: ['Design by', 'people'],
  others: ['Others', 'rich_text'], scheduleId: ['Schedule ID', 'rich_text'],
  assetsDate: ['Assets Date', 'date'], assetsDone: ['Assets Handed Over', 'date'],
};
/* Until when the footage has to be handed over, and when it was. A calendar without these two fields is synced all the same. */
const EXTRA = ['assetsDate', 'assetsDone'];
const STATUS = ['Planning', 'Done Planning', 'Producing', 'Done Production', 'Posted'], POSTED = 'Posted';
const STAGES = [['shoot', 'shootDate', 'shootBy', 'Shoot'], ['edit', 'editDate', 'editBy', 'Edit'], ['design', 'designDate', 'designBy', 'Design']];
const DATES = ['post', 'shootDate', 'editDate', 'designDate', ...EXTRA], BYS = ['shootBy', 'editBy', 'designBy'], WORDS = ['title', 'batch', 'project'];
const MANY = 5, MINUTE = 60e3, LATELY = 10 * MINUTE, REST = 90e3, PAUSE = 8e3;

/* ---------- small things ---------- */
const deep = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => deep(a[k], b[k])));
const compact = s => String(s || '').replace(/-/g, '').toLowerCase();
/* A Notion id the way Notion writes it, or '' for anything else. */
const uuid = s => { const c = compact(s); return /^[0-9a-f]{32}$/.test(c) ? c.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') : ''; };
const uniq = l => [...new Set(l)].sort();
const isDay = v => /^\d{4}-\d\d-\d\d$/.test(v), start = v => v.slice(0, 10);
const weekFrom = mon => mon ? mon + '/' + SR.addDays(mon, 6) : '';
const weekAt = ds => { const w = SR.weekOf(ds); return weekFrom(SR.weekStart(w.ym, w.w)); };
const nights = v => { const [a, b] = v.split('/'); return b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : 0; };
/* What a date in Notion means here: a day, or a whole week when it is a week or longer. A short range means its first day. */
const meaning = v => nights(v) >= 6 ? weekAt(SR.addDays(start(v), Math.floor(nights(v) / 2))) : start(v);
const typeOf = item => { const s = String(item || '').toLowerCase(); return s.startsWith('reel') ? 'Reels' : s.startsWith('post') ? 'Post' : ''; };

/* ---------- the calendar's fields ---------- */
/* saved: the field ids of earlier runs. A field that was deleted and made again has a new id and is empty everywhere, which would look
   like every page was cleared, so that stops the sync too. */
export function resolveProps(schema, saved) {
  const all = Object.values(schema || {}), out = {};
  for (const [key, [name, type]] of Object.entries(FIELDS)) {
    const known = saved && saved[key], p = known ? all.find(x => x.id === known.id) : schema && schema[name];
    if (!p && EXTRA.includes(key)) continue;
    if (!p) throw new SyncStop(`The Content Calendar has no field "${known ? known.name : name}" any more`);
    if (p.type !== type) throw new SyncStop(`The field "${p.name}" in Notion was changed to another type`);
    if (key === 'status') { const has = ((p.status && p.status.options) || []).map(o => o.name), no = STATUS.find(s => !has.includes(s)); if (no) throw new SyncStop(`The field "${p.name}" in Notion has no option "${no}" any more`); }
    out[key] = { id: p.id, name: p.name, type: p.type };
  }
  return out;
}

/* ---------- what each side says ---------- */
/* Notion can hold a time. The team is in Malaysia, eight hours ahead of UTC, all year. */
const local = s => /T.*([zZ]|[+-]\d\d:?\d\d)$/.test(s) ? new Date(Date.parse(s) + 8 * 60 * MINUTE).toISOString() : s;
const rawDate = d => { if (!d || !d.start) return ''; const a = start(local(d.start)), b = d.end ? start(local(d.end)) : a; return b > a ? a + '/' + b : a; };
const words = l => (l || []).map(x => x.plain_text ?? (x.text && x.text.content) ?? '').join('').trim();
export function notionSide(page, props) {
  const all = Object.values(page.properties || {}), at = k => { const p = all.find(x => x.id === props[k].id); return p ? p[props[k].type] : undefined; };
  const out = { pageId: page.id, url: page.url || '', removed: !!(page.in_trash || page.archived), edited: page.last_edited_time || '', created: page.created_time || '', hour: {} };
  out.title = words(at('title')); out.others = words(at('others')); out.scheduleId = words(at('scheduleId'));
  out.status = (at('status') || {}).name || ''; out.type = (at('type') || {}).name || ''; out.batch = (at('batch') || {}).name || '';
  out.project = (at('project') || []).map(x => compact(x.id));
  DATES.filter(k => props[k]).forEach(k => { const d = at(k); out[k] = rawDate(d); if (d && d.start && d.start.length > 10) out.hour[k] = local(d.start).slice(11, 19); });
  BYS.forEach(k => { out[k] = uniq((at(k) || []).map(x => uuid(x.id)).filter(Boolean)); });
  return out;
}

const weekOfTask = t => weekFrom(SR.weekStart(t.month, t.week));
function span(list, day) {
  const l = list.map(t => day(t) || weekOfTask(t)).filter(Boolean); if (!l.length) return '';
  const a = l.map(start).sort()[0], b = l.map(v => v.slice(-10)).sort().pop(); return a === b ? a : a + '/' + b;
}
const monthShort = ym => { const m = Number(String(ym || '').slice(5, 7)); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] || ''; };
/* tasks: all of one content. */
export function scheduleSide(tasks, settings) {
  const posts = tasks.filter(t => t.stage === 'post'), head = posts[0] || tasks[0], work = tasks.filter(t => t.stage !== 'post'), out = {}, others = [];
  const brand = (settings.brands || []).find(b => b.id === head.brand);
  out.title = head.title.trim() || [monthShort(head.cycle), head.item].filter(Boolean).join(' - ');
  out.batch = head.cycle || ''; out.project = brand && brand.notion ? SR.notionId(brand.notion) : ''; out.type = typeOf(head.item);
  out.post = span(posts, t => t.date);
  STAGES.forEach(([stage, date, by, label]) => {
    const l = tasks.filter(t => t.stage === stage), keys = l.flatMap(t => SR.whoKeys(t, settings.specialistId)), rest = [...new Set(keys.filter(k => !uuid(k)))];
    out[date] = span(l, t => t.workDate); out[by] = l.length ? uniq(keys.map(uuid).filter(Boolean)) : null;
    if (rest.length) others.push(label + ': ' + rest.map(k => SR.personName([], k)).join(', '));
  });
  out.others = others.join('; ');
  /* Several shoots: the last one counts, and handed over is only what is there from all of them. */
  const shoots = tasks.filter(t => t.stage === 'shoot'), last = l => l.sort().pop() || '';
  out.assetsDate = last(shoots.map(t => (SR.assetDue(t, tasks.filter(x => x.id !== t.id), { lead: settings.assetLead, workDays: settings.workDays, today: '' }) || {}).due || t.assetDate || ''));
  out.assetsDone = shoots.every(t => t.done && t.doneAt) ? last(shoots.map(t => start(local(t.doneAt)))) : '';
  out.status = posts.length && posts.every(t => t.done) ? POSTED : work.length && work.every(SR.stageDone) ? 'Done Production' : work.some(SR.stageDone) ? 'Producing' : '';
  return out;
}

/* The memory of a sync. rows: the tasks as they were, so a content deleted in the Schedule can still be brought back.
   status: what Notion showed, ticks: what the ticks said, wrote: the Status the sync itself put there, or ''. */
const instant = v => v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : v;
const keep = t => { const r = SR.taskToRow(t, '-'); delete r.updated_at; r.done_at = instant(r.done_at); r.shot_at = instant(r.shot_at); return r; };
export function baseOf(s, st, tasks) {
  const out = { status: st.status, ticks: st.ticks, wrote: st.wrote, rows: tasks.map(keep).sort((a, b) => SR.STAGE_ORDER.indexOf(a.stage) - SR.STAGE_ORDER.indexOf(b.stage) || (a.id < b.id ? -1 : 1)) };
  [...WORDS, ...DATES, ...BYS].filter(k => k in s).forEach(k => { out[k] = s[k]; }); return out;
}

/* ---------- comparing ---------- */
const known = (l, settings) => l.find(x => (settings.brands || []).some(b => b.notion && SR.notionId(b.notion) === x)) || '';
/* Does Notion's value say the same as a Schedule value? */
function says(k, n, v, settings) {
  if (DATES.includes(k)) return n === (v || '') || meaning(n) === (v || '');
  if (BYS.includes(k)) return deep(n, v || []);
  if (k === 'project') return v ? n.includes(v) : !known(n, settings);
  return n === (v || '');
}
const usable = (k, n, settings) => k === 'title' ? !!n : k === 'batch' ? /^\d{4}-(0[1-9]|1[0-2])$/.test(n) : k === 'project' ? !!known(n, settings) : true;

/* Somebody may be in the middle of it: a name, batch or project is empty that was not, a date was taken away, or a stage would be made that the
   content does not have. Answered at once, the old value would come back under their fingers, or a slip would leave a stage behind. So the
   content is left alone until nobody has touched the page for a while: longer for what was taken away. Notion only says the minute; moved is
   when the page was seen to change, if somebody was looking. */
function halfway({ n, base, has, type, now, settings, moved }) {
  if (!base) return false; const ago = Date.parse(now) - Date.parse(n.edited), still = moved ? Date.parse(now) - Date.parse(moved) : 0;
  if (ago <= REST && (WORDS.some(k => !usable(k, n[k], settings) && !says(k, n[k], base[k], settings)) || DATES.some(k => k in n && !n[k] && base[k]))) return true;
  return (moved ? still < PAUSE : ago <= REST) && STAGES.some(([stage, date, by]) => !has(stage) && !(stage === 'design' && type === 'Reels') && ((n[date] && !says(date, n[date], base[date], settings)) || (n[by].length && !says(by, n[by], base[by], settings))));
}
/* What the Schedule takes over from Notion. fresh: a page that was just made, where a template may still be filling in fields. */
function takeOver({ s, n, base, fresh, template, newer, settings, has, type }) {
  const b = base || s, change = {};
  const blank = k => !n[k].length || (template && deep(template[k], n[k]));
  [...WORDS, ...DATES, ...BYS].filter(k => k in n).forEach(k => {
    if (says(k, n[k], s[k], settings) || says(k, n[k], b[k], settings) || !usable(k, n[k], settings)) return;
    if ((fresh || !base) && blank(k)) return;
    /* Without a memory nobody knows which side changed it: the later one counts. */
    if ((!base || !deep(s[k], b[k])) && !newer) return;
    change[k] = k === 'project' ? known(n[k], settings) : DATES.includes(k) ? n[k] && meaning(n[k]) : n[k];
  });
  STAGES.forEach(([stage, date, by]) => {
    if (has(stage) || !(date in change || by in change)) return;
    if (stage === 'design' && type === 'Reels') { delete change[date]; delete change[by]; return; }
    if (n[by].length) change[by] = n[by]; else delete change[by];
  });
  return change;
}

/* Status goes forward with the ticks, and Posted goes both ways. Returns a tick for Posting, or a Status to write. */
function statusStep({ s, n, base, fresh }) {
  const rank = v => STATUS.indexOf(v), inN = n === POSTED, inS = s === POSTED;
  /* On a page that was just made, a Status that is not Posted comes from the template, not from a person. */
  if (inN !== inS && (inN || !fresh) && (base ? inN !== (base.status === POSTED) && inS === (base.ticks === POSTED) : inN)) return { tick: inN };
  if (base && !fresh && s === base.ticks) return {};
  if (rank(s) > rank(n)) return { write: s };
  if (base && s !== base.ticks && n === base.wrote && rank(s) < rank(n)) return { write: s || STATUS[1] };
  return {};
}

/* ---------- writing to the Schedule ---------- */
/* change: fields taken over from Notion, and posted (true or false). tasks: the content's own, all: everybody's.
   Returns every task that changes, also other contents' shoots of the same day. */
export function applyToSchedule(change, tasks, all, { settings, now, uid }) {
  const map = new Map(tasks.map(t => [t.id, t])), of = stage => [...map.values()].filter(t => t.stage === stage), set = (t, p) => map.set(t.id, SR.normTask({ ...map.get(t.id), ...p }));
  const at = v => { const w = SR.weekOf(start(v)); return { month: w.ym, week: w.w }; }, info = {};
  if ('title' in change) info.title = change.title;
  if ('batch' in change) info.cycle = change.batch;
  if ('project' in change) info.brand = settings.brands.find(b => b.notion && SR.notionId(b.notion) === change.project).id;
  if ('post' in change) info.date = isDay(change.post) ? change.post : '';
  if (Object.keys(info).length) tasks.forEach(t => set(t, info));
  /* A new stage starts in the week of the stage before it, like in the editor. */
  const add = (stage, v) => {
    const before = [...map.values()].filter(t => SR.STAGE_ORDER.indexOf(t.stage) < SR.STAGE_ORDER.indexOf(stage)).pop() || [...map.values()][0], { item, brand, title, cycle, date } = before;
    const t = SR.newRow(stage, { id: uid(), cid: before.cid, item, brand, title, cycle, date, month: before.month, week: before.week, ...(v ? at(v) : {}) }); map.set(t.id, t);
  };
  if (change.post) { if (!of('post').length) add('post', change.post); of('post').forEach(t => set(t, at(change.post))); }
  if ('posted' in change) of('post').forEach(t => map.set(t.id, SR.tick(t, 'stage', change.posted, now)));
  STAGES.forEach(([stage, date, by]) => {
    if (!(date in change || by in change)) return;
    if (!of(stage).length) add(stage, change[date]);
    if (date in change) of(stage).forEach(t => set(t, isDay(change[date]) ? { workDate: change[date] } : { workDate: '', ...(change[date] ? at(change[date]) : {}) }));
    if (by in change) of(stage).forEach(t => {
      const keys = [...change[by], ...t.people.filter(k => !uuid(k))], self = change[by].includes(uuid(settings.specialistId));
      set(t, SR.applyWho(t, keys, settings.specialistId, { mates: SR.dayMates({ ...t, owner: self ? 'personal' : 'outsource' }, all.filter(x => x.id !== t.id)) }));
    });
  });
  /* Planned until: a day somebody chose, or empty and so automatic again. Handed over on: ticks it, on that day. */
  if ('assetsDate' in change) of('shoot').forEach(t => set(t, { assetDate: change.assetsDate.slice(-10) }));
  if ('assetsDone' in change) of('shoot').forEach(t => { const at = change.assetsDone && new Date(change.assetsDone.slice(-10) + 'T12:00:00+08:00').toISOString(); map.set(t.id, { ...SR.tick(t, 'asset', !!at, at), ...(at ? { doneAt: at } : {}) }); });
  const old = new Map(tasks.map(t => [t.id, t]));
  return SR.settleDays([...map.values()].filter(t => !old.has(t.id) || Object.keys(SR.rowPatch(old.get(t.id), t)).length), [], all);
}

/* Is what is about to be written over still what was read? */
export const unchanged = (page, seen, fields, props) => { const n = notionSide(page, props); return Object.keys(fields).every(k => deep(n[k], seen[k]) && (!DATES.includes(k) || n.hour[k] === seen.hour[k])); };

/* ---------- writing to Notion ---------- */
/* s: the Schedule after taking over change. */
function toWrite({ s, n, base, change, cid }) {
  const out = {};
  if (n.title !== s.title) out.title = s.title;
  if (n.batch !== s.batch) out.batch = s.batch;
  if (s.project && !n.project.includes(s.project)) out.project = s.project;
  DATES.filter(k => k in n).forEach(k => {
    if (n[k] === s[k]) return;
    /* The content has no such stage: clear it when the Schedule had one, else it is none of our business. */
    if (!s[k]) { if (base && base[k]) out[k] = ''; return; }
    /* Same meaning, other words: a long range is tidied, a short one stays unless the Schedule has moved. */
    const moved = base && !deep(s[k], base[k]) && !(k in change);
    if (meaning(n[k]) === s[k] && nights(n[k]) < 6 && !moved) return;
    out[k] = isDay(s[k]) && n.hour[k] ? `${s[k]}T${n.hour[k]}+08:00` : s[k];
  });
  BYS.forEach(k => { if (s[k] ? !deep(n[k], s[k]) : n[k].length && base && base[k]) out[k] = s[k] || []; });
  if (n.others !== s.others) out.others = s.others;
  if (n.scheduleId !== cid) out.scheduleId = cid;
  return out;
}
const TO = {
  title: v => ({ title: [{ text: { content: v.slice(0, 2000) } }] }), rich_text: v => ({ rich_text: v ? [{ text: { content: v.slice(0, 2000) } }] : [] }),
  date: v => { if (!v) return { date: null }; const [a, b] = v.split('/'); return { date: b ? { start: a, end: b } : { start: a } }; },
  people: v => ({ people: v.map(id => ({ id })) }), relation: v => ({ relation: v ? [{ id: v }] : [] }), select: v => ({ select: v ? { name: v } : null }), status: v => ({ status: { name: v } }),
};
export const toNotion = (fields, props) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [props[k].name, TO[props[k].type](v)]));

/* ---------- people ---------- */
/* Everyone some page names in a people field, and every member. Guests are only in the pages. uses: on how many pages. No email addresses. */
export function peopleOf(pages, members) {
  const out = new Map(), see = (p, uses) => { const id = uuid(p.id), name = String(p.name || '').trim(), was = out.get(id); if (!id || p.type === 'bot') return; out.set(id, { id, name: name || (was ? was.name : ''), uses: (was ? was.uses : 0) + uses }); };
  (members || []).forEach(p => see(p, 0));
  (pages || []).forEach(page => { const on = new Map(); Object.values(page.properties || {}).forEach(p => { if (p.type === 'people') (p.people || []).forEach(x => on.set(uuid(x.id), x)); }); on.forEach(x => see(x, 1)); });
  return [...out.values()].filter(p => p.name).sort((a, b) => a.id < b.id ? -1 : 1);
}
/* Which member signs in with this address? Only the id leaves here, '' when nobody does or Notion does not say. */
export const memberOf = (members, email) => { const p = email && (members || []).find(x => x.person && String(x.person.email || '').toLowerCase() === email.toLowerCase()); return p ? uuid(p.id) : ''; };

/* ---------- one run ---------- */
/* Linked pages the calendar did not list. Each has to be asked for by itself: in the trash, or just not to be seen? */
export const missing = (links, pages) => { const here = new Set(pages.map(p => p.id)); return links.filter(l => l.state !== 'trashed' && l.page_id && !here.has(l.page_id)).map(l => l.page_id); };

/* Everything there is to do, one item for each content, so that one that fails does not stop the others.
   deleted: the last version of every deleted card, as the database kept it. gone: { pageId: 'trash' or why it cannot be found }. confirmed and restore: contents someone chose. waiting: those a choice is still open for.
   An item: { kind, content_id, pageId, template, notion, writes, dels, link, log }. took: the fields that come from Notion. resting: how many were left alone because somebody is still at it.
   kind: create, sync, trash and restore (the page), delete and putback (the tasks), note (only the link is updated),
   remember (the same for a content without a page). */
export function planRun({ rows, deleted = [], pages, links: allLinks, settings, people, schema, props: saved, templates, gone = {}, confirmed = [], restore = [], waiting = [], now, uid, moved = {} }) {
  if (!rows || !rows.length) throw new SyncStop('The Schedule came back empty');
  if (!settings || !Array.isArray(settings.brands)) throw new SyncStop('The settings could not be read');
  /* A page that could not be made leaves a link without a page, only to show why. */
  const links = allLinks.filter(l => l.page_id), props = resolveProps(schema, saved), specialistId = uuid(SR.specialistKey(settings, people));
  if (!specialistId) throw new SyncStop('Choose the Specialist in Settings first');
  const lost = missing(links, pages).filter(id => !(id in gone)); if (lost.length) throw new SyncStop('Notion could not check every page');
  const set = { ...settings, specialistId }, raw = new Map(rows.map(r => [r.id, r])), live = new Map(rows.map(r => [r.id, SR.rowToTask(r)])), all = () => [...live.values()];
  const order = t => SR.STAGE_ORDER.indexOf(t.stage), mine = cid => all().filter(t => t.cid === cid).sort((a, b) => order(a) - order(b));
  const pageById = new Map(pages.filter(p => !p.in_trash).map(p => [p.id, p])), linkOf = new Map(links.map(l => [l.content_id, l])), taken = new Set(links.map(l => l.page_id)); let resting = 0;
  const model = {}; Object.entries(templates || {}).forEach(([k, t]) => { if (t && t.page) model[k] = notionSide(t.page, props); });
  /* Only what this calendar has a field for. */
  const sideOf = l => { const s = scheduleSide(l, set); EXTRA.forEach(k => { if (!props[k]) delete s[k]; }); return s; };
  const items = [], held = [], add = i => { i.writes.forEach(t => live.set(t.id, t)); i.dels.forEach(id => live.delete(id)); items.push(i); };
  const item = (kind, cid, o) => ({ kind, content_id: cid, pageId: '', template: '', notion: {}, writes: [], dels: [], link: {}, log: [], ...o });
  const ALIVE = { state: 'ok', saved_rows: null, trashed_by: null, trashed_at: null, error: null };
  /* Contents without a page are only remembered, so that they too can be brought back once deleted. */
  const plain = new Map(allLinks.filter(l => !l.page_id).map(l => [l.content_id, l])), backOf = l => l && l.state === 'trashed' ? (l.saved_rows || []).filter(r => !raw.has(r.id)) : [];
  /* What a deleted content looked like at the end: as the last sync saw it, with what was changed and added after that. */
  const lastly = (cid, list, since) => { const out = new Map((list || []).map(r => [r.id, r])); deleted.forEach(d => { if (d.content_id === cid && !raw.has(d.id) && (out.has(d.id) || Date.parse(d.gone_at) > (Date.parse(since) || 0))) out.set(d.id, d.row); }); return out.size ? [...out.values()] : null; };
  /* Brought back here, changed, and deleted again before anybody noticed: what is kept is the last version, and its 30 days start again. */
  const again = (kept, l) => kept && !deep(kept, l.saved_rows) ? { saved_rows: kept, trashed_by: 'schedule', trashed_at: now } : null;
  const putBack = l => SR.settleDays(l.map(SR.rowToTask), [], all());

  /* Pages in the Notion trash whose tasks are still here. A handful is deleted here too; more than that, somebody has to say so.
     So has one that could not be found before: it may be one that was chosen to come back. */
  const inTrash = links.filter(l => l.state !== 'trashed' && gone[l.page_id] === 'trash' && mine(l.content_id).length && !restore.includes(l.content_id));
  const open = inTrash.filter(l => !confirmed.includes(l.content_id) && !(l.saved_rows && l.trashed_by === 'notion'));
  /* One after the other is many as well, so the ones that went in the last minutes count too. */
  const lately = links.filter(l => l.state === 'trashed' && l.trashed_by === 'notion' && Date.parse(now) - Date.parse(l.trashed_at || 0) < LATELY).length;
  open.forEach(l => { if (open.length + lately > MANY || waiting.includes(l.content_id) || l.state === 'lost') held.push(l.content_id); });

  const contents = [...new Set([...links.map(l => l.content_id), ...all().filter(t => t.stage === 'post').map(t => t.cid)])], create = [];
  for (const cid of contents) {
    const mineNow = mine(cid); let link = linkOf.get(cid), page = link && pageById.get(link.page_id);
    if (!link) {
      const back = backOf(plain.get(cid)); if (back.length) { add(item('putback', cid, { writes: putBack(back), link: { ...ALIVE } })); continue; }
      page = pages.filter(p => !p.in_trash && !taken.has(p.id) && notionSide(p, props).scheduleId === cid).sort((a, b) => a.created_time < b.created_time ? -1 : 1)[0];
      /* It was asked for a moment ago and nobody knows whether it is there: the list needs a while to show a new page. */
      const asked = plain.get(cid); if (!page) { if (!asked || asked.state !== 'new' || Date.parse(now) - (Date.parse(asked.synced_at) || 0) > MINUTE) create.push(cid); continue; }
      link = { content_id: cid, page_id: page.id, state: 'new', base: (asked && asked.base) || null, isNew: true }; taken.add(page.id);
    }
    /* Out of the trash again, but too early to be sure: looked at once more soon. */
    if (link.state === 'trashed' && link.trashed_by === 'notion' && page && Date.parse(now) - Date.parse(link.trashed_at || 0) <= MINUTE) resting++;
    const saved_rows = link.saved_rows && link.saved_rows.length ? lastly(cid, link.saved_rows, link.synced_at) : null;

    /* A delete that broke off after the tasks were gone, and the page is out of the trash again: the same as a deleted one that comes back. */
    const cut = link.state !== 'trashed' && page && !mineNow.length && saved_rows && link.trashed_by === 'notion';
    if (link.state === 'trashed' || cut) {
      /* It comes back as a whole: seeing one task here does not mean that the others are, and what was saved is let go only when they all are.
         For a minute the list may still show a page that is in the trash, so until then the page is asked to come back as well. */
      const back = (saved_rows || []).filter(r => !raw.has(r.id)), listed = page && (cut || Date.parse(now) - Date.parse(link.trashed_at || 0) > MINUTE);
      const come = kind => add(item(kind, cid, { pageId: link.page_id, writes: putBack(back), link: { ...ALIVE } }));
      if (mineNow.length) { if (!listed) { come('restore'); continue; } if (back.length) { come('putback'); continue; } }
      else { if (restore.includes(cid)) { if (saved_rows) come('restore'); } else if (listed && saved_rows) come('putback'); else { const more = link.state === 'trashed' && again(saved_rows, link); if (more) add(item('note', cid, { pageId: link.page_id, link: more })); } continue; }
    } else if (!page) {
      const why = gone[link.page_id];
      if (why !== 'trash') { if (link.state !== 'lost' || link.error !== why) add(item('note', cid, { pageId: link.page_id, link: { state: 'lost', error: why } })); continue; }
      const bin = { state: 'trashed', trashed_at: now, error: null };
      if (!mineNow.length) add(item('note', cid, { pageId: link.page_id, link: { ...bin, trashed_by: link.trashed_by || 'schedule', saved_rows: saved_rows || lastly(cid, link.base && link.base.rows, link.synced_at) } }));
      else if (restore.includes(cid)) add(item('restore', cid, { pageId: link.page_id, link: { ...ALIVE } }));
      else if (!held.includes(cid)) {
        /* A delete that broke off halfway has saved everything already: keep what is gone, take what is here as it is now. */
        const kept = new Map((link.trashed_by === 'notion' && saved_rows || []).map(x => [x.id, x])); mineNow.forEach(t => kept.set(t.id, raw.get(t.id) || SR.taskToRow(t, now)));
        add(item('delete', cid, { pageId: link.page_id, ...SR.planDelete(mineNow.map(t => t.id), all()), link: { ...bin, trashed_by: 'notion', saved_rows: [...kept.values()] } }));
      }
      continue;
    } else if (!mineNow.length) {
      add(item('trash', cid, { pageId: page.id, link: { state: 'trashed', trashed_by: 'schedule', trashed_at: now, error: null, saved_rows: lastly(cid, link.base && link.base.rows, link.synced_at) } })); continue;
    }

    /* Both are there. */
    const n = notionSide(page, props), s = sideOf(mineNow), base = link.base || null, type = s.type;
    /* The page suddenly has the name of a template: the template was laid over it, late or again. Then nothing on it is a choice somebody made. */
    const over = base && n.title !== base.title && Object.values(model).find(m => m.title && m.title === n.title), fresh = link.state === 'new' || !!over;
    const edited = mineNow.map(t => (raw.get(t.id) || {}).updated_at || '').map(v => Date.parse(v) || 0), newer = Date.parse(n.edited) > Math.max(...edited);
    if (!fresh && halfway({ n, base, has: stage => mineNow.some(t => t.stage === stage), type, now, settings: set, moved: moved[page.id] })) { resting++; continue; }
    const change = takeOver({ s, n, base, fresh, template: over || model[type.toLowerCase()], newer, settings: set, has: stage => mineNow.some(t => t.stage === stage), type }), step = statusStep({ s: s.status, n: n.status, base, fresh });
    if ('tick' in step && mineNow.some(t => t.stage === 'post')) change.posted = step.tick;
    const writes = Object.keys(change).length ? applyToSchedule(change, mineNow, all(), { settings: set, now, uid }) : [];
    const after = [...new Map([...mineNow, ...writes.filter(t => t.cid === cid)].map(t => [t.id, t])).values()].sort((a, b) => order(a) - order(b)), s2 = sideOf(after);
    const notion = toWrite({ s: s2, n, base: base || s, change, cid }); if (step.write) notion.status = step.write;
    const showing = notion.status || n.status, wrote = notion.status || ('posted' in change ? (change.posted ? POSTED : '') : n.status === POSTED && s2.status === POSTED ? POSTED : base && base.wrote === n.status ? base.wrote : '');
    const next = baseOf(s2, { status: showing, ticks: s2.status, wrote }, after), log = [];
    Object.keys(change).forEach(k => { const [f, was, is] = k === 'posted' ? ['status', s.status, s2.status] : [k, s[k], s2[k]]; if (!deep(was, is)) log.push({ field: f, side: 'schedule', was, now: is }); });
    Object.keys(notion).forEach(k => log.push({ field: k, side: 'notion', was: k === 'project' ? n[k][0] || '' : n[k], now: notion[k] }));
    /* A new page is settled once nothing is left to fill in and the template has had time to arrive. */
    const quiet = !Object.keys(notion).length && !writes.length, state = fresh && !(quiet && Date.parse(now) - Date.parse(n.created) > 2 * MINUTE) ? 'new' : 'ok';
    const patch = { state, base: next, error: null }; if (link.isNew) Object.assign(patch, { page_id: page.id, url: n.url }); if (link.state === 'trashed' || saved_rows) Object.assign(patch, ALIVE, { state });
    if (!quiet || link.isNew || state !== link.state || !deep(next, base) || link.error || saved_rows) add(item(quiet ? 'note' : 'sync', cid, { pageId: page.id, notion, seen: n, took: Object.keys(change).map(k => k === 'posted' ? 'status' : k), writes, link: patch, log }));
  }
  for (const cid of new Set([...plain.keys(), ...all().map(t => t.cid)])) {
    if (linkOf.has(cid) || contents.includes(cid)) continue; const l = plain.get(cid), here = mine(cid), back = backOf(l);
    if (here.length) {
      const base = baseOf(sideOf(here), { status: '', ticks: '', wrote: '' }, here);
      if (back.length) add(item('putback', cid, { writes: putBack(back), link: { ...ALIVE } })); else if (!l || l.state !== 'ok' || l.error || !deep(base, l.base)) add(item('remember', cid, { link: { ...ALIVE, base } }));
    } else if (l.state !== 'trashed' && l.base && l.base.rows.length) add(item('remember', cid, { link: { state: 'trashed', trashed_by: 'schedule', trashed_at: now, saved_rows: lastly(cid, l.base.rows, l.synced_at), error: null } }));
    else if (l.state === 'trashed' && (l.saved_rows || []).length) { const more = again(lastly(cid, l.saved_rows, l.synced_at), l); if (more) add(item('remember', cid, { link: more })); }
  }
  /* New pages last: they are the slowest, and what is left over is made in the next run. */
  for (const cid of create) {
    const own = mine(cid), s = sideOf(own), { status, type, ...rest } = s, notion = Object.fromEntries(Object.entries(rest).filter(([k, v]) => v !== null && (v !== '' || k === 'others')));
    if (type) notion.type = type; if (status) notion.status = status; notion.scheduleId = cid;
    add(item('create', cid, { template: type.toLowerCase(), notion, link: { ...ALIVE, state: 'new', base: baseOf(s, { status: status || STATUS[0], ticks: status, wrote: status }, own) } }));
  }
  return { props, items, held, resting, specialistId };
}
