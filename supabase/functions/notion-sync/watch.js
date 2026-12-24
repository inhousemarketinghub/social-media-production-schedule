/* Looks at both sides every few seconds for a minute, and syncs as soon as something is different. The timer starts one of these every minute.
   A look costs one question to each side; a sync reads everything. What was seen last is kept in the database, so nothing is lost between two of them. */
import { runSync } from './run.js';
import { notionSide } from './sync-rules.js';

const SECOND = 1000, PACE = 2 * SECOND, SPAN = 57 * SECOND, WINDOW = 180 * SECOND, LIST = 30 * SECOND, STILL = 15 * SECOND, FULL = 300 * SECOND, RUNS = 8;
/* SOON: when a content that somebody was still working on is looked at again. LAST: a sync that began late breaks off after so long, because the cloud ends everything at 150 seconds. */
const SOON = 20 * SECOND, LAST = 75 * SECOND;
/* A short number for a long text. */
function short(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
/* Only what the sync cares about: writing inside a page changes its time and nothing else. */
const printOf = (page, props) => { const { edited, created, url, ...rest } = notionSide(page, props); return short(JSON.stringify(rest)); };

export async function watch({ db, notion, now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms)), uid }) {
  /* The fields and the members hardly ever change: asked for once a minute is enough. */
  const once = f => { let p = null; return () => p || (p = f().catch(e => { p = null; throw e; })); }, calm = { ...notion, schema: once(notion.schema), members: once(notion.members) };
  const began = now(), first = await db.state(); let seen = first.seen || {}, props = first.props, full = first.last_error ? 0 : Date.parse(first.last_ok_at) || 0, due = seen.rest ? began + SOON : Infinity, ids = '', listed = -Infinity, wait = null, runs = 0, failed = 0;
  /* One look. What is different now: true, false, or 'soon' while somebody may still be typing. */
  async function look(next) {
    if (props) {
      (await notion.queryEdited(props, new Date(now() - WINDOW).toISOString())).forEach(p => { next.pages[p.id] = printOf(p, props); });
      /* A page that was deleted or moved away was not edited: it is only missing. */
      if (now() - listed >= LIST) { ids = short((await notion.listIds(props)).sort().join()); listed = now(); }
      next.ids = ids;
    }
    if (!props || next.tasks !== seen.tasks || now() - full >= FULL || now() >= due) return true;
    if (ids === seen.ids && Object.keys(next.pages).every(id => next.pages[id] === (seen.pages || {})[id])) { wait = null; return false; }
    /* Notion saves while somebody is still typing. So it has to look the same twice, unless that takes too long. */
    const as = JSON.stringify([ids, next.pages]), was = wait; wait = { as, since: was ? was.since : now() }; return !!was && (was.as === as || now() - was.since >= STILL);
  }
  while (now() - began < SPAN) {
    const next = { tasks: await db.look(), ids, pages: {} }; if (!next.tasks) return; let go, broke = false;
    /* A look that is refused: the sync finds out why and says so, or learns the new names of the fields. */
    try { go = await look(next); } catch { go = broke = true; if (++failed > 1) return; }
    if (go) {
      const r = await runSync({ db, notion: broke ? notion : calm, now, sleep, uid, budgetMs: Math.max(10 * SECOND, began + LAST - now()) }); if (!r.ok || ++runs >= RUNS) return;
      if (!r.busy) {
        full = now(); wait = null; due = r.resting ? now() + SOON : Infinity;
        /* As it was before the sync: whatever changed during it, by the sync or by somebody, is looked at once more. */
        if (!props || broke) props = (await db.state()).props; else if (!r.left) { seen = { ...next, rest: r.resting > 0 }; await db.saveState({ seen }); }
      }
    }
    await sleep(PACE);
  }
}
