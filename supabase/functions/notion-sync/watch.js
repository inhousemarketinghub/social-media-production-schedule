/* Looks at both sides about every second and a half for a minute, and syncs as soon as something is different. The timer starts one of these every minute.
   The calendar is read once at the start and kept at hand; after that only the pages that were edited are read again. So a change costs a
   second or two instead of a whole reading. What was seen last is kept in the database, so nothing is lost between two of these. */
import { runSync } from './run.js';
import { notionSide } from './sync-rules.js';
import { jobSide } from './job-rules.js';

const SECOND = 1000, SPAN = 59 * SECOND, WINDOW = 180 * SECOND, LIST = 8 * SECOND, JOBS = 10 * SECOND, STEADY = 1000, STILL = 15 * SECOND, FULL = 300 * SECOND, RUNS = 24;
/* PACE: the pause between two looks. From eleven at night to seven nobody works, and the free plan has a limit on how much is sent. */
const PACE = SECOND, SLOW = 10 * SECOND, AHEAD = 8, asleep = ms => { const h = (new Date(ms).getUTCHours() + AHEAD) % 24; return h >= 23 || h < 7; };
/* When a content that somebody was still working on is looked at again. LATER: something was taken away; it is given more time to be filled in again. */
const SOON = 4 * SECOND, LATER = 20 * SECOND, FRESH = 12 * SECOND, TEMPLATE = 6 * SECOND;
/* A sync that began late breaks off after so long, because the cloud ends everything at 150 seconds. */
const LAST = 75 * SECOND;
/* A short number for a long text. */
function short(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
/* Only what the sync cares about: writing inside a page changes its time and nothing else. The name comes first and by itself. */
const printOf = (page, props) => { const { edited, created, url, title, ...rest } = notionSide(page, props); return short(title) + '.' + short(JSON.stringify(rest)); }, nameIn = print => print.split('.')[0];

export async function watch({ db, notion, now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms)), uid }) {
  const began = now(), first = await db.state(); let props = first.props, seen = first.seen || {};
  /* When the last whole comparison was. A sync that failed is tried again at once. */
  let full = first.last_error ? 0 : Date.parse(first.last_ok_at) || 0, due = seen.rest ? began + SOON : Infinity, wait = null, runs = 0, failed = 0;
  const moved = { ...seen.moved }, iso = ms => new Date(ms).toISOString();

  /* ---------- the calendar at hand ---------- */
  const once = f => { let p = null; const g = (...a) => p || (p = f(...a).catch(e => { p = null; throw e; })); g.again = () => { p = null; }; return g; };
  const cache = new Map(), put = p => { const was = cache.get(p.id); if (p.in_trash) cache.delete(p.id); else if (!was || p.last_edited_time >= was.last_edited_time) cache.set(p.id, was ? { ...p, properties: { ...was.properties, ...p.properties } } : p); };
  /* ---------- the tasks at hand ----------
     The same for the Task List: read once, then only what was edited. source: where it is, '' while there is none, or while it cannot be read. */
  let source = (first.tasks || {}).source || '', jobProps = (first.tasks || {}).props, lines = null, jobsAt = -Infinity; const shelf = new Map(), putJob = p => { if (p && p.properties) { if (p.in_trash) shelf.delete(p.id); else { const was = shelf.get(p.id); shelf.set(p.id, was ? { ...p, properties: { ...was.properties, ...p.properties } } : p); } } return p; }, books = new Map();
  const shelved = src => { if (!books.has(src)) { const b = notion.jobs(src), read = once(async props => { const l = await b.all(props), here = new Set(l.map(p => p.id)); [...shelf.keys()].forEach(id => { if (!here.has(id)) shelf.delete(id); }); l.forEach(putJob); }); books.set(src, { ...b, again: () => read.again(), schema: once(b.schema), templates: once(b.templates), async all(props) { await read(props); return [...shelf.values()]; }, get: async id => { const r = await b.get(id); if (r.page) putJob(r.page); else shelf.delete(id); return r; }, create: async o => putJob(await b.create(o)), update: async (...a) => putJob(await b.update(...a)), restore: async id => putJob(await b.restore(id)) }); } return books.get(src); };
  /* Does one of our tasks say something else than its line? */
  async function lookJobs() {
    jobsAt = now(); try { lines = lines || await db.jobs(); if (!lines) { source = ''; return false; } const by = new Map(lines.filter(l => l.page_id).map(l => [l.page_id, l]));
      return (await shelved(source).edited(jobProps, iso(now() - WINDOW))).filter(p => { putJob(p); const l = by.get(p.id), s = l && jobSide(p, jobProps); return s && (s.status !== l.status || s.who.join() !== (l.who || []).join() || l.state === 'gone'); }).length > 0;
    } catch { source = ''; return false; /* the next sync finds out why, and says so */ }
  }
  const calm = { ...notion, jobs: shelved, schema: once(notion.schema), members: once(notion.members), templates: once(notion.templates) }, idsOf = list => short(list.slice().sort().join());
  let ids = '', listed = -Infinity;
  const all = once(async () => { await calm.schema(); const at = now(), l = await notion.queryAll(props), here = new Set(l.map(p => p.id)); [...cache.keys()].forEach(id => { if (!here.has(id)) cache.delete(id); }); l.forEach(put); ids = idsOf(l.map(p => p.id)); listed = at; return l; });
  /* What was written comes back as it is now, so the next look does not take it for a change by somebody. */
  const written = new Map(), quick = { ...calm, queryAll: async () => { await all(); return [...cache.values()]; }, updatePage: async (id, fields) => { const p = await notion.updatePage(id, fields); if (p && p.properties) written.set(id, p); return p; } };
  /* Read ahead while nothing happens, so that the first change of the minute does not have to wait for it. */
  const warm = async () => { try { await all(); await calm.members(); await calm.templates(); if (source && jobProps) await shelved(source).all(jobProps); } catch { /* the look or the sync meets it too, and says so */ } };

  /* ---------- one look ---------- */
  /* What is different now: true, or false, also while somebody may still be typing. */
  async function look(next, edited) {
    let typing = false, other = false, jobs = false;
    for (const p of edited) {
      const print = next.pages[p.id] = printOf(p, props), old = cache.has(p.id) ? printOf(cache.get(p.id), props) : '', was = (seen.pages || {})[p.id] || (old !== print ? old : ''); put(p);
      if (print === was) continue; if (old !== print) moved[p.id] = iso(now());
      /* A name grows letter by letter, everything else is chosen in one go. */
      if (was && nameIn(was) === nameIn(print)) other = true; else typing = true;
    }
    if (now() - listed >= LIST) { const l = await notion.listIds(props); listed = now(); if (idsOf(l) !== ids) { ids = idsOf(l); if (l.some(id => !cache.has(id))) { all.again(); await all(); } else { const here = new Set(l); [...cache.keys()].forEach(id => { if (!here.has(id)) cache.delete(id); }); } } }
    if (source && jobProps && now() - jobsAt >= JOBS && await lookJobs()) other = jobs = true;
    next.ids = ids; if (jobs || next.tasks !== seen.tasks || (ids && ids !== seen.ids) || now() - full >= FULL || now() >= due) return true;
    if (!typing) { wait = null; return other; }
    /* Notion saves while somebody is still typing. So a name has to stay the same for a moment, unless that takes too long. */
    const as = JSON.stringify(next.pages), was = wait; wait = { as, since: was ? was.since : now(), same: was && was.as === as ? was.same : now() }; return now() - wait.same >= STEADY || now() - wait.since >= STILL;
  }

  let ahead = null;
  while (now() - began < SPAN) {
    const next = { tasks: null, ids, pages: {} }, asked = props ? notion.queryEdited(props, iso(now() - WINDOW)) : Promise.resolve([]); asked.catch(() => {});
    next.tasks = await db.look(); if (!next.tasks) return; let go = !props, broke = false;
    /* A look that is refused: the sync finds out why and says so, or learns the new names of the fields. */
    if (props) { try { const edited = await asked; ahead = ahead || warm(); go = await look(next, edited); } catch { go = broke = true; if (++failed > 1) return; } }
    if (go) {
      const whole = broke || !props || now() - full >= FULL; written.clear(); if (whole) books.forEach(b => b.again());
      const r = await runSync({ db, notion: broke ? notion : whole ? calm : quick, now, sleep, uid, budgetMs: Math.max(10 * SECOND, began + LAST - now()), settle: false, moved }); if (!r.ok || ++runs >= RUNS) return;
      if (!r.busy) {
        lines = null; if (!source && !r.tasksOff) { const { tasks: t } = await db.state(); if (t && t.since) { source = t.source; jobProps = t.props; } }
        if (whole) full = now(); wait = null; due = r.created || r.sent ? now() + TEMPLATE : !r.resting ? Infinity : now() + (Object.values(moved).some(at => now() - Date.parse(at) < FRESH) ? SOON : LATER);
        /* As it was before the sync: whatever changed during it, by somebody, is looked at once more. */
        if (!props || broke) { props = (await db.state()).props; all.again(); calm.schema.again(); }
        else if (!r.left) {
          written.forEach((p, id) => { put(p); next.pages[id] = printOf(cache.get(id) || p, props); }); Object.keys(moved).forEach(id => { if (now() - Date.parse(moved[id]) > WINDOW) delete moved[id]; });
          seen = { tasks: next.tasks, ids: next.ids, pages: next.pages, rest: r.resting > 0 || r.created > 0 || r.sent > 0, moved: { ...moved } }; await db.saveState({ seen });
        }
      }
    }
    await sleep(asleep(now()) ? SLOW : PACE);
  }
}
