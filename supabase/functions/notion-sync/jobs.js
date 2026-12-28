/* The tasks in Notion's Task List, one for each Shoot, Edit or Design step: read, let job-rules.js decide, write. Part of a sync, after the contents, because a task
   hangs on the page of its content. Whatever goes wrong in here stops the tasks only, never the contents. It may break off anywhere: that Notion is being asked for a
   task is written down before it is asked, so the next run finds what was made and makes no second one. */
import * as shared from './schedule-rules.js';
import { toNotion, uuid } from './sync-rules.js';
import { JobsOff, MODELS, decide, jobSide, listOf, planJobs, resolveJobs, toAsk } from './job-rules.js';
import { OutOfTime } from './notion.js';
const SR = globalThis.ScheduleRules || shared.default;

const like = (a, b) => JSON.stringify(a) === JSON.stringify(b && a && Object.fromEntries(Object.keys(a).map(k => [k, b[k] && { id: b[k].id, name: b[k].name, type: b[k].type }]))) && Object.keys(a).length === Object.keys(b || {}).length;

/* read: gives what the database holds after the contents were done. calendar: the fields of the Content Calendar. Gives what happened, { off } with the reason when no tasks can be sent,
   or null while the database does not know tasks yet. dry: only { plan }. */
export async function runJobs({ db, notion, read, calendar, now, sleep, late, dry = false }) {
  const iso = () => new Date(now()).toISOString(), sum = { sent: 0, changed: 0, left: 0, resting: 0, problems: [] };
  try {
    let lines = await db.jobs(); if (!lines) return null; const { rows, links, people, settings: raw, state } = await read();
    const saved = state.tasks || {}, source = saved.source || listOf(calendar), book = notion.jobs(source); let schema;
    try { schema = await book.schema(); } catch (e) { if ([403, 404].includes(e.status)) throw new JobsOff('The sync may not open the Task List. Share it in Notion with the connection "Schedule Sync"'); throw e; }
    if (!schema) throw new JobsOff('The Task List is in the Notion trash');
    const props = resolveJobs(schema, saved.props), settings = { ...SR.withDefaults(raw) }; settings.specialistId = uuid(SR.specialistKey(settings, people)); let { since } = saved;
    const keep = more => db.saveState({ tasks: { source, props, since: since || null, ...more } }); if (!dry && !(like(props, saved.props) && saved.source)) await keep();

    const tasks = rows.map(SR.rowToTask), view = async () => (await book.all(props)).map(p => jobSide(p, props)), given = { tasks, links, settings };
    /* The first time: which steps go out, and which are over already. All of that is written down before the first one is sent. */
    if (!since) { const { first } = planJobs({ ...given, jobs: lines, pages: [], since: '', now: iso() }); if (!dry && first.length) await db.addJobs(first); lines = [...lines, ...first]; since = iso(); if (!dry) await keep(); }
    const pages = await view(), gone = {}; for (const id of toAsk({ ...given, jobs: lines, pages })) { const r = await book.get(id); if (r.page) pages.push(jobSide(r.page, props)); else gone[id] = r.gone; }
    const plan = planJobs({ ...given, jobs: lines, pages, gone, since, now: iso() }), lineOf = new Map(lines.map(l => [l.task_id, l])); sum.resting = plan.resting;
    if (dry) return { plan: plan.items.filter(i => i.kind !== 'note').map(i => ({ content_id: i.job.content_id, kind: 'task ' + i.kind, title: i.title, notion: i.fields })) };

    const models = plan.items.some(i => i.kind === 'make' || i.kind === 'again') ? await book.templates(Object.values(MODELS)) : {}, save = job => db.saveJob({ ...job, synced_at: iso() });
    /* A task that was made without an answer: by its name, or by that of the template when that has written over it already. Never one that belongs to another step or content. */
    const own = new Set(lines.map(l => l.page_id).filter(Boolean)), lost = async (i, since) => (await book.find(props, [i.title, MODELS[i.template]], since)).find(p => { const s = jobSide(p, props); return !own.has(p.id) && !s.removed && (!s.link.length || s.link.includes(i.want.link)); }) || null;
    async function make(i, job, fields) {
      const old = lineOf.get(i.task_id), asked = iso(); let page = null;
      /* Asked once before, and nobody knows how that went. */
      if (old && old.state === 'asked' && old.synced_at) page = await lost(i, old.synced_at);
      if (!page) {
        await db.saveJob({ ...job, state: 'asked', synced_at: asked });
        try { page = await book.create({ properties: toNotion(fields, props), template: models[MODELS[i.template]], silent: i.silent }); }
        catch (e) { if (!e.maybe) { await db.saveJob({ ...job, state: 'asked', synced_at: null }); throw e; } await sleep(3000); page = await lost(i, asked); if (!page) throw e; }
      }
      own.add(page.id); const { quiet, ...base } = job.base; await save({ ...job, page_id: page.id, url: page.url || null, state: 'new', base, status: 'Not started', sent_at: asked, error: null }); sum.sent++;
    }
    async function change(i, row, have) {
      /* Whose it is now stands in the database before anything on it is changed: broken off in between, it is still known. */
      if (i.kind === 'take') await save({ ...row, page_id: have.id, url: have.url, state: 'ok', base: {}, who: have.who, status: have.status, sent_at: have.created || iso() });
      const d = decide({ row, want: i.want, closed: i.closed, have, now: iso(), taking: i.kind === 'take' }); if (Object.keys(d.fields).length) { await book.update(d.job.page_id, toNotion(d.fields, props), i.silent); sum.changed++; } await save(d.job);
    }
    async function carryOut(i) {
      if (i.kind === 'note') { await save(i.job); return; }
      if (i.kind === 'make') { await make(i, i.job, i.fields); return; }
      if (i.kind === 'again') {
        let back = false; try { await book.restore(i.job.page_id); back = !!(await book.get(i.job.page_id)).page; } catch (e) { if (e.status !== 404 && e.status !== 400) throw e; }
        /* Deleted for good, or moved to another list: then there is no first one here any more. */
        if (!back) { const { link, design, ...f } = i.want; await make(i, { ...i.job, page_id: null, url: null, who: i.want.who, base: { ...i.want, closed: '' }, finished_at: null }, { ...f, ...(link ? { link: [link] } : {}), design }); return; }
      }
      /* Looked at once more, right before: the list may still show how it was a moment ago. Gone meanwhile: the next run sees that. */
      const r = await book.get(i.job.page_id); if (r.page) await change(i, i.row, jobSide(r.page, props));
    }
    for (const [k, i] of plan.items.entries()) {
      if (late()) { sum.left = plan.items.length - k; break; }
      try { await carryOut(i); } catch (e) {
        if (e instanceof OutOfTime) { sum.left = plan.items.length - k; break; }
        const error = String(e.message || e).slice(0, 300); sum.problems.push({ content_id: i.job.content_id, title: i.title, error });
        const is = (await db.jobs()).find(l => l.task_id === i.task_id); if (is) await db.saveJob({ ...is, error }).catch(() => {});
      }
    }
    return sum;
  } catch (e) {
    if (e instanceof OutOfTime) return { ...sum, left: 1 };
    return { ...sum, off: String(e.message || e).slice(0, 300) };
  }
}
