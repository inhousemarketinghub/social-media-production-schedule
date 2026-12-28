/* One sync: read both sides, let sync-rules.js decide, write. Written so that it may break off anywhere and the next run goes on:
   the link of a content is saved last, so whatever was not finished looks the same as before and is decided again. */
import * as shared from './schedule-rules.js';
import { SyncStop, planRun, resolveProps, peopleOf, missing, toNotion, unchanged } from './sync-rules.js';
import { OutOfTime } from './notion.js';
import { runJobs } from './jobs.js';
const SR = globalThis.ScheduleRules || shared.default;

const DAY = 864e5, titleOf = page => { const p = Object.values(page.properties || {}).find(x => x.type === 'title'); return p ? p.title.map(t => t.plain_text).join('').trim().slice(0, 200) : ''; };
const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nameOf = (cid, rows, link) => { const r = rows.find(x => (x.content_id || 'c_' + x.id) === cid) || ((link && link.saved_rows) || (link && link.base && link.base.rows) || [])[0]; return r ? r.title || r.item : ''; };

/* settle: wait for the templates of new pages and look once more; whoever comes back anyway does without. moved: { pageId: when it was last seen to change }.
   action: 'run', 'dry' (only says what it would do), 'restore' or 'confirm-deletes' (with contentIds). */
export async function runSync({ db, notion, now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms)), uid = newId, action = 'run', contentIds = [], budgetMs = 100000, settle = true, moved = {} }) {
  const began = now(), dry = action === 'dry', iso = () => new Date(now()).toISOString(), late = () => now() - began > budgetMs;
  const sum = { created: 0, updated: 0, pulled: 0, deleted: 0, restored: 0, held: [], lost: [], problems: [], left: 0, resting: 0 };
  if (!dry && !(await db.lock())) return { ok: true, busy: true, ...sum };

  /* Chosen to come back, but Notion could not do it: they go on waiting, or the next run would delete them here. */
  const notBack = new Set();
  /* What the last pass read, and whether it changed anything since: the tasks of the steps go on from there. */
  let last = null, calendar = null, stale = false;
  async function pass(first) {
    last = await db.read(); stale = false; const { rows, settings, links, people, state, gone: deleted } = last, schema = calendar = (await notion.schema()).properties;
    const props = resolveProps(schema, state.props), pages = await notion.queryAll(props), members = await notion.members(), gone = {};
    for (const id of missing(links.filter(l => l.page_id), pages)) { const r = await notion.lookUp(id); if (r.page) pages.push(r.page); else gone[id] = r.gone; }
    /* Whoever no page names any more stays known, or their old tasks would show no name. */
    const seen = peopleOf(pages, members), everyone = [...seen, ...people.filter(p => !seen.some(s => s.id === p.id)).map(p => ({ id: p.id, name: p.name, uses: 0, avatar: p.avatar }))];
    const linked = new Set(links.filter(l => l.page_id).map(l => l.content_id)), named = new Map(pages.map(p => [p.id, titleOf(p)]));
    /* Templates are only asked for when one may have been laid over a page: a new page, or a page with another name. */
    const isNew = links.some(l => l.page_id && (l.state === 'new' || (l.base && named.has(l.page_id) && named.get(l.page_id) !== l.base.title))) || rows.some(r => r.stage === 'post' && !linked.has(r.content_id || 'c_' + r.id));
    const templates = isNew ? await notion.templates() : {}, chosen = a => first && action === a ? contentIds : [];
    const plan = planRun({ rows, deleted, pages, links, settings: settings && SR.withDefaults(settings), people: everyone, schema, props: state.props, templates, gone, confirmed: chosen('confirm-deletes'), restore: chosen('restore'), waiting: (state.summary && state.summary.held) || [], since: state.pages_since || '', now: iso(), uid, moved });
    sum.resting = plan.resting;
    /* Chosen to come back, but Notion does not have them any more. */
    if (first) sum.lost = chosen('restore').filter(cid => links.some(l => l.content_id === cid && l.page_id && l.page_id in gone && gone[l.page_id] !== 'trash'));
    if (first && !dry) plan.items.forEach(i => { if (i.kind === 'restore' && !i.writes.length) notBack.add(i.content_id); }); const wait = () => { sum.held = [...new Set([...plan.held, ...notBack])]; }; wait(); const link = cid => links.find(l => l.content_id === cid), title = i => (i.notion.title || i.title || nameOf(i.content_id, rows, link(i.content_id)));
    if (dry) { sum.plan = plan.items.filter(i => i.kind !== 'remember').map(i => ({ content_id: i.content_id, kind: i.kind, title: title(i), notion: i.notion, schedule: i.log.filter(l => l.side === 'schedule'), dels: i.dels.length })); return 0; }

    /* Pictures only once the database has a place for them. */
    const pics = people.some(p => 'avatar' in p), old = new Map(people.map(p => [p.id, p])), fresh = everyone.map(({ id, name, uses, avatar }) => ({ id, name, uses, ...(pics ? { avatar: avatar || '' } : {}) })).filter(p => { const o = old.get(p.id); return !o || o.name !== p.name || o.uses !== p.uses || (pics && (o.avatar || '') !== p.avatar); });
    if (fresh.length) await db.savePeople(fresh);
    if (JSON.stringify(plan.props) !== JSON.stringify(SAME(state.props, plan.props))) await db.saveState({ props: plan.props });

    const raw = new Map(rows.map(r => [r.id, r])); let made = 0;
    /* False when someone changed one of these tasks since they were read: then this content waits for the next run.
       Other contents' shoots first and the posting last, because a run that breaks off in between is decided again from those.
       New tasks go in all at once, so that never only some of them are there. */
    const save = async (list, cid) => {
      const rank = t => t.cid !== cid ? 0 : t.stage === 'post' ? 2 : 1, there = list.filter(t => raw.has(t.id)), fresh = list.filter(t => !raw.has(t.id));
      const patch = async part => {
        for (const t of part) {
          const was = raw.get(t.id), at = iso(), p = SR.rowPatch(SR.rowToTask(was), t); if (!Object.keys(p).length) continue;
          if (!(await db.patchTask(t.id, { ...p, updated_at: at }, was.updated_at))) return false;
          raw.set(t.id, { ...was, ...p, updated_at: at });
        }
        return true;
      };
      if (!(await patch(there.filter(t => rank(t) === 0)))) return false;
      if (fresh.length) { const l = SR.taskRows(fresh, iso()); await db.addTasks(l); l.forEach(r => raw.set(r.id, r)); }
      return patch(there.filter(t => rank(t) > 0).sort((a, b) => rank(a) - rank(b)));
    };
    const log = i => i.log.length ? db.addLog(i.log.map(l => ({ content_id: i.content_id, ...l }))) : null;
    async function carryOut(i) {
      const cid = i.content_id, keep = (more = {}) => db.saveLink({ content_id: cid, ...i.link, synced_at: iso(), ...more }), fields = Object.keys(i.notion).length ? toNotion(i.notion, props) : null;
      if (i.kind === 'create') {
        const t = templates[i.template]; let page;
        /* What it was goes first, so that a page that was made without anybody hearing of it is known again. */
        await keep();
        try { page = await notion.createPage({ properties: fields, template: t && t.id }); }
        catch (e) { if (!e.maybe) throw e; await sleep(3000); page = await notion.findPage(props, cid); if (!page) throw e; }
        await keep({ page_id: page.id, url: page.url }); made++; sum.created++; return;
      }
      if (i.kind === 'sync' || i.kind === 'import') {
        /* Looked at once more, right before: what somebody typed there since it was read is not written over, and what the list still
           shows from before is not taken for a change. The next run decides. */
        if ((fields || i.took.length) && !unchanged(await notion.getPage(i.pageId), i.seen, { ...i.notion, ...Object.fromEntries(i.took.map(k => [k, 1])) }, props)) return;
        if (!(await save(i.writes, cid))) return;
        if (fields) await notion.updatePage(i.pageId, fields, i.silent);
        await log(i); await keep(); if (fields) sum.updated++; if (i.writes.length) sum.pulled++; return;
      }
      /* Asked once more, right before: a content that is being saved again may have been away for a moment. */
      if (i.kind === 'trash') { if ((await db.rowsOf(cid)).length) return; await notion.trashPage(i.pageId); await keep(); sum.deleted++; return; }
      if (i.kind === 'delete') {
        await db.saveLink({ content_id: cid, saved_rows: i.link.saved_rows, trashed_by: 'notion' });
        /* What the database deleted is the last version there was. */
        const last = new Map(i.link.saved_rows.map(r => [r.id, r])); (await db.deleteContent(cid, i.dels)).forEach(r => last.set(r.id, r));
        await keep({ saved_rows: [...last.values()] }); await save(i.writes, cid); sum.deleted++; return;
      }
      if (i.kind === 'restore' || i.kind === 'putback') {
        /* The list may still show a page that is in the trash. */
        if (i.kind === 'putback' && i.pageId && !(await notion.lookUp(i.pageId)).page) return;
        if (i.kind === 'restore') { try { await notion.restorePage(i.pageId); } catch (e) { if (e.status !== 404) throw e; if (!(await save(i.writes, cid))) return; await db.saveLink({ content_id: cid, state: 'lost', error: 'The Notion page was deleted for good', saved_rows: null, trashed_by: null, trashed_at: null }); notBack.delete(cid); sum.lost.push(cid); return; } }
        notBack.delete(cid); if (!(await save(i.writes, cid))) return; await keep(); sum.restored++; return;
      }
      await keep();
    }
    for (const [k, i] of plan.items.entries()) {
      if (late()) { sum.left = plan.items.length - k; break; }
      stale = stale || !['note', 'remember'].includes(i.kind); try { await carryOut(i); } catch (e) {
        if (e instanceof SyncStop) throw e;
        if (e instanceof OutOfTime) { sum.left = plan.items.length - k; break; }
        const error = String(e.message || e).slice(0, 300); sum.problems.push({ content_id: i.content_id, title: title(i), error });
        /* What it was is kept along, so that it can be brought back even when it never got a page. */
        await db.saveLink({ content_id: i.content_id, error, ...(i.kind === 'create' ? { base: i.link.base } : {}) }).catch(() => {});
      }
    }
    wait(); if (first) await nameProjects(settings, state.projects || {});
    return made;
  }
  /* The page shows the name of each brand's project. Nice to have: nothing stops when it cannot be read. */
  async function nameProjects(settings, known) {
    const ids = [...new Set(SR.withDefaults(settings).brands.map(b => SR.notionId(b.notion || '')).filter(Boolean))], out = {}; let asked = false;
    for (const id of ids) {
      if (known[id] && now() - Date.parse(known[id].at) < DAY) { out[id] = known[id]; continue; } if (late()) return;
      try { out[id] = { name: titleOf(await notion.getPage(id)), at: iso() }; } catch (e) { if (e.status !== 404) return; out[id] = { name: '', at: iso() }; } asked = true;
    }
    if (asked || Object.keys(known).length !== ids.length) await db.saveState({ projects: out });
  }

  try {
    /* Templates arrive a few seconds after a page is made and may write over what was filled in. So look once more. */
    const made = await pass(true);
    if (settle && made && !sum.left && now() - began < budgetMs / 2) { await sleep(6000); await pass(false); }
    /* A task for each step that is planned. Time ran out: they come with the next sync, the contents come first. */
    if (sum.left || late()) { if (last.state.tasks && !sum.left) sum.left = 1; } else {
      const { plan, off, sent = 0, changed = 0, left = 0, resting = 0, problems = [] } = await runJobs({ db, notion, read: async () => stale ? db.read() : last, calendar, now, sleep, late, dry }) || {};
      if (plan) sum.plan.push(...plan); Object.assign(sum, { sent, left, resting: sum.resting + resting }); sum.problems.push(...problems); if (off) sum.tasksOff = off; sum.updated += changed;
    }
    if (!dry) await db.saveState({ last_ok_at: iso(), last_error: null, summary: { ...sum, at: iso() } });
    return { ok: true, ...sum };
  } catch (e) {
    const error = e instanceof OutOfTime ? 'Notion was too slow. The next sync tries again.' : String(e.message || e).slice(0, 300);
    if (!dry) await db.saveState({ last_error: error }).catch(() => {});
    return { ok: false, error, ...sum };
  } finally { if (!dry) await db.unlock(); }
}
/* The database gives the keys of a stored value back in another order. */
const SAME = (stored, like) => stored && Object.fromEntries(Object.keys(like).map(k => [k, stored[k] && { id: stored[k].id, name: stored[k].name, type: stored[k].type }]));
