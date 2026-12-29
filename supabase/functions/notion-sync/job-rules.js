/* The task in Notion's Task List that every Shoot, Edit or Design step gets by itself: when there is one, what stands on it, and what is written when either side
   changes. Pure functions, no network and no database, so Node can test them.
   Words used here: a "step" is one card of the Schedule, its "line" is the row of sm_notion_tasks that says which task in Notion is its own, "have" is that task as Notion
   shows it (jobSide), "want" is what the Schedule says it should be. closed: '' while the step wants a task that is open, 'done' when the step is finished, 'away' when
   it needs none: nobody does it, it is gone, or its content is Planning again. */
import * as shared from './schedule-rules.js';
import { dateOf, topicOf, uuid, words } from './sync-rules.js';
const SR = globalThis.ScheduleRules || shared.default;

/* No tasks for now, and why, for people to read. The contents are synced all the same. */
export class JobsOff extends Error {}

const FIELDS = { who: ['Assignee', 'people'], status: ['Status', 'status'], due: ['Due Date', 'date'], link: ['Posting Calendar', 'relation'], design: ['Design Task', 'checkbox'] }, OPTIONAL = ['design'];
const OPEN = 'Not started', DOING = 'In progress', DONE = 'Done', AWAY = 'Archive', MINUTE = 60e3;
/* The templates the button "Assign" used, by the kind of content. */
export const MODELS = { reels: 'SMP Reels Task', post: 'SMP Design Task' };
const MARK = /\s*✅\s*$/u, bare = s => String(s || '').replace(MARK, '').trim(), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), WORD = { shoot: 'Shoot', edit: 'Edit', design: 'Design' };
/* A database gives the keys of a stored value back in another order. */
const alike = (a, b) => { const k = o => JSON.stringify(Object.entries(o || {}).filter(([, v]) => v !== undefined).sort(([x], [y]) => x < y ? -1 : 1)); return k(a) === k(b); };

/* ---------- where the tasks are ---------- */
export function listOf(calendar) { const p = (calendar || {})['Task List'], id = p && p.type === 'relation' && p.relation && p.relation.data_source_id; if (!id) throw new JobsOff('The Content Calendar has no field "Task List" that leads to the tasks'); return id; }
/* saved: the field ids of earlier runs, so that a field somebody renamed is still known. */
export function resolveJobs(schema, saved) {
  const all = Object.values(schema || {}), title = all.find(p => p.type === 'title'), out = {}; if (title) out.title = { id: title.id, name: title.name, type: 'title' };
  for (const [key, [name, type]] of Object.entries(FIELDS)) {
    const known = saved && saved[key], p = (known && all.find(x => x.id === known.id)) || (schema || {})[name], fits = p && p.type === type; if (!fits && OPTIONAL.includes(key)) continue;
    if (!p) throw new JobsOff(`The Task List has no field "${known ? known.name : name}" any more`); if (!fits) throw new JobsOff(`The field "${p.name}" of the Task List was changed to another type`);
    if (key === 'status') { const has = ((p.status && p.status.options) || []).map(o => o.name), no = [OPEN, DONE, AWAY].find(s => !has.includes(s)); if (no) throw new JobsOff(`The field "${p.name}" of the Task List has no option "${no}" any more`); }
    out[key] = { id: p.id, name: p.name, type: p.type };
  }
  return out;
}
export function jobSide(page, props) {
  const all = Object.values(page.properties || {}), at = k => { const p = props[k] && all.find(x => x.id === props[k].id); return p ? p[props[k].type] : undefined; };
  return { id: page.id, url: page.url || '', title: words(at('title')), who: ids(at('who')), status: (at('status') || {}).name || '', due: dateOf(at('due')), link: ids(at('link')), design: !!at('design'), removed: !!(page.in_trash || page.archived), created: page.created_time || '', edited: page.last_edited_time || '' };
}
const ids = l => [...new Set((l || []).map(x => uuid(x.id)).filter(Boolean))].sort();

/* ---------- what the Schedule wants ---------- */
/* list: all cards of its content. page: the content in Notion, '' when it has none. */
export function wanted(t, list, { specialistId, page = '' }) {
  const mon = SR.weekStart(t.month, t.week), end = SR.endOf(t);
  const no = SR.shootNo(t, list);
  return { title: `${topicOf(list)} · ${WORD[t.stage]}${no > 1 ? ' ' + no : ''}`.slice(0, 2000), who: [...new Set(SR.notionPeople(t, specialistId).map(uuid))].sort(), due: t.workDate ? t.workDate + (end > t.workDate ? '/' + end : '') : mon ? mon + '/' + SR.addDays(mon, 6) : '', link: uuid(page), design: t.stage === 'design' };
}
const closedOf = why => !why ? '' : why === 'done' ? 'done' : 'away';
const lastDay = t => SR.endOf(t) || SR.addDays(SR.weekStart(t.month, t.week), 6), typeOf = item => /^reel/i.test(item) ? 'reels' : 'post';

/* What has to be written on one task, and its line afterwards. want: null when the step is gone. taking: it was made by the old button, and this step takes it over. */
export function decide({ row, want, closed, have, now, taking = false }) {
  const b = taking ? {} : row.base || {}, was = b.closed || '', base = { ...b, closed }, fields = {}; delete base.quiet;
  /* Just made, or a template was laid over it later: then nothing on it is a choice somebody made. Two minutes, not longer: after that people have it, and what they change stays. */
  const young = Date.parse(now) - Date.parse(have.created) <= 2 * MINUTE, fresh = !taking && (['asked', 'first'].includes(row.state) || (row.state === 'new' && young) || Object.values(MODELS).includes(have.title)); let status = have.status; const set = s => { if (s !== status) { fields.status = s; status = s; } };
  /* What was changed by hand in Notion stays until the same thing changes here. A finished step is history: nothing but its Status is touched. */
  if (!closed && want) {
    const turned = k => taking || fresh || !same(b[k], want[k]);
    if (bare(have.title) !== bare(want.title) && turned('title')) fields.title = want.title + (MARK.test(have.title) && !MARK.test(want.title) ? ' ✅' : '');
    for (const k of ['who', 'due', 'design']) if (!same(have[k], want[k]) && turned(k)) fields[k] = want[k];
    if (want.link && !have.link.includes(want.link) && turned('link')) fields.link = [...have.link, want.link];
    Object.assign(base, want);
  }
  if (closed !== was) {
    /* before: how it stood when the step was closed, so that it can go back to that. */
    if (closed) { if (!was) base.before = have.status; if (closed === 'away') set(AWAY); else if (have.status !== AWAY || was === 'away') set(DONE); }
    else if (was === 'done' ? have.status === DONE : have.status === AWAY) if (b.before !== AWAY) { const to = b.before || OPEN; set(was === 'done' && to === DONE ? DOING : to); }
  }
  /* Finished or put away by somebody there, and now another person has to do it: they would never see it. */
  if (!closed && want && !taking && b.who && want.who.some(p => !b.who.includes(p)) && [DONE, AWAY].includes(status)) set(OPEN);
  const quiet = !Object.keys(fields).length, state = fresh && !(quiet && !young) ? 'new' : 'ok';
  const job = { task_id: row.task_id, content_id: row.content_id, page_id: have.id, url: have.url, state, who: fields.who || have.who, status, base, sent_at: row.sent_at || have.created || now, finished_at: !closed && status === DONE ? row.finished_at || have.edited || now : null, error: null };
  return { fields, job };
}
const KEEP = ['content_id', 'page_id', 'url', 'state', 'who', 'status', 'finished_at', 'error'], stamp = v => v && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : v;
const differs = (row, job) => KEEP.some(k => !same(/_at$/.test(k) ? stamp(row[k]) : row[k], /_at$/.test(k) ? stamp(job[k]) : job[k])) || !alike(row.base, job.base);

/* ---------- one look at everything ---------- */
function survey({ tasks, jobs, settings }) {
  const by = new Map(), line = new Map((jobs || []).map(j => [j.task_id, j])), live = new Map(tasks.map(t => [t.id, t])); tasks.forEach(t => { if (by.has(t.cid)) by.get(t.cid).push(t); else by.set(t.cid, [t]); });
  const why = t => SR.taskWait(t, by.get(t.cid), settings.specialistId); return { by, line, live, why, closed: id => live.has(id) ? closedOf(why(live.get(id))) : 'away' };
}
/* The tasks the list did not show, and that have to be asked for one by one: deleted, or only not to be seen? */
export function toAsk({ tasks, jobs, pages, settings }) {
  const s = survey({ tasks, jobs, settings }), here = new Set(pages.map(p => p.id)); return jobs.filter(j => { const c = s.closed(j.task_id); return j.page_id && !here.has(j.page_id) && j.state !== 'gone' && (!c || c !== ((j.base || {}).closed || '')); }).map(j => j.page_id);
}
/* links: which content is which page. jobs: the lines. pages: the tasks in Notion that belong to a content, as jobSide gives them. gone: { pageId: why } for those that are not
   there any more. since: when tasks began, '' before the first time. An item: { kind, task_id, title, fields, template, silent, row, want, closed, job }
   kind: make, take (one of the old button), change, again (it was deleted there, and somebody else has to do it now), note (only the line). first: the lines of the first time. */
export function planJobs({ tasks, links, jobs, pages, gone = {}, settings, since, now }) {
  const s = survey({ tasks, jobs, settings }), pageOf = cid => { const l = links.find(x => x.content_id === cid); return l && l.page_id && ['new', 'ok'].includes(l.state) ? l.page_id : ''; }, ctx = t => ({ specialistId: settings.specialistId, page: pageOf(t.cid) });
  /* A project that is not worked on for now sends nobody anything new. What they have already goes on as before. */
  const rest = t => !SR.inUse([t], settings).length, steps = tasks.filter(t => SR.WORK_DAY_STAGES.includes(t.stage) && !rest(t)), want = t => wanted(t, s.by.get(t.cid), ctx(t)), today = new Date(Date.parse(now) + 8 * 60 * MINUTE).toISOString().slice(0, 10);
  const blank = (t, o) => ({ task_id: t.id, content_id: t.cid, page_id: null, url: null, state: 'asked', who: [], status: '', base: null, sent_at: null, finished_at: null, error: null, ...o });
  if (!since) return { items: [], resting: 0, first: steps.filter(t => !s.why(t) && !s.line.has(t.id)).map(t => blank(t, { state: lastDay(t) < today ? 'skip' : 'first', base: { ...want(t), closed: '', quiet: true } })) };

  const items = [], byId = new Map(pages.map(p => [p.id, p])), taken = new Set(jobs.map(j => j.page_id).filter(Boolean)), busy = new Set(), open = []; let resting = 0;
  const add = (kind, id, o) => items.push({ kind, task_id: id, title: '', fields: {}, template: '', silent: false, ...o });
  const go = (row, have, taking) => {
    const t = s.live.get(row.task_id), w = t && want(t), closed = s.closed(row.task_id), line = t ? { ...row, content_id: t.cid } : row, d = decide({ row: line, want: w, closed, have, now, taking }), quiet = !Object.keys(d.fields).length;
    if (taking || !quiet || differs(row, d.job)) add(taking ? 'take' : quiet ? 'note' : 'change', row.task_id, { title: w ? w.title : (row.base || {}).title || '', fields: d.fields, row: line, want: w, closed, job: d.job, silent: !!taking && early(row) });
  };
  /* The first time nobody is told; whatever is left of it an hour later is news like any other. */
  const early = row => !!(row && row.base && row.base.quiet) && Date.parse(now) - Date.parse(since) < 60 * MINUTE;

  for (const row of jobs) {
    if (row.page_id) {
      const have = byId.get(row.page_id); if (have && !have.removed) { go(row, have); continue; }
      const t = s.live.get(row.task_id); if (s.closed(row.task_id)) { if (row.page_id in gone && row.state !== 'gone') add('note', row.task_id, { job: { ...row, state: 'gone', finished_at: null, error: null } }); continue; }
      const w = want(t); if (!rest(t) && w.who.some(p => !((row.base || {}).who || []).includes(p)) && (row.state === 'gone' || row.page_id in gone)) { add('again', row.task_id, { title: w.title, template: typeOf(t.item), row: { ...row, state: 'ok' }, want: w, closed: '', job: row }); continue; }
      if (row.page_id in gone && row.state !== 'gone') add('note', row.task_id, { title: w.title, job: { ...row, state: 'gone', finished_at: null, error: null } }); continue;
    }
    /* Asked for, and no answer came: is it there? Notion only knows the minute. */
    if (row.state !== 'asked' || !row.synced_at) continue; const at = Date.parse(row.synced_at), link = row.base && row.base.link;
    const found = link && pages.find(p => !taken.has(p.id) && !p.removed && p.link.includes(link) && Date.parse(p.created) >= at - MINUTE); if (found) { taken.add(found.id); go(row, found); busy.add(row.task_id); continue; }
    if (Date.parse(now) - at <= MINUTE && !s.closed(row.task_id)) { resting++; busy.add(row.task_id); }
  }
  for (const t of steps) {
    const row = s.line.get(t.id); if (s.why(t) || (row && row.page_id) || busy.has(t.id)) continue; const w = want(t);
    if (row && row.state === 'skip' && same(row.base.who, w.who) && same(row.base.due, w.due)) continue; open.push({ t, row, w });
  }
  /* What the old button made is one task for the whole content, so one step takes it over: that of the person who has it, else the main one. */
  const pairs = open.flatMap(o => !o.w.link ? [] : pages.filter(p => !taken.has(p.id) && !p.removed && p.link.includes(o.w.link) && (Date.parse(p.created) < Date.parse(since) || bare(p.title) === bare(topicOf(s.by.get(o.t.cid))))).map(p => {
    const his = p.who.some(x => o.w.who.includes(x)), main = o.t.stage === (typeOf(o.t.item) === 'reels' ? 'edit' : 'design'); return { o, p, ok: his || ![DONE, AWAY].includes(p.status), score: (his ? 2 : 0) + (main ? 1 : 0) };
  })).filter(x => x.ok).sort((a, b) => b.score - a.score);
  for (const { o, p } of pairs) { if (o.done || taken.has(p.id)) continue; o.done = true; taken.add(p.id); go(blank(o.t, { base: o.row ? o.row.base : null }), p, true); }
  open.filter(o => !o.done).sort((a, b) => a.w.due < b.w.due ? -1 : a.w.due > b.w.due ? 1 : 0).forEach(({ t, row, w }) => {
    const { link, design, ...f } = w, quiet = early(row); add('make', t.id, { title: w.title, template: typeOf(t.item), silent: quiet, want: w, closed: '', fields: { ...f, ...(link ? { link: [link] } : {}), design }, job: blank(t, { base: { ...w, closed: '', ...(quiet ? { quiet: true } : {}) }, who: w.who }) });
  });
  return { items, resting, first: null };
}
