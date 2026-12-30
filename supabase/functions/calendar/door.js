/* Google Calendar for the shoot days. A person links a Google account of their own, once; from then on the event of a shoot day is made,
   changed and deleted here, in their calendar, and Google writes to the guests. When a shoot gets another day, a colleague may move the event
   along (move): to the day the schedule has and nowhere else, and nothing but the day. Only events made here are touched, nothing else is read.
   What lets us in stays in the database, where no page can read it. Supabase does not check anything for us (verify_jwt is off). */
import { makeRest, databaseKey, doorway, tokenOf, claimsOf } from './rest.js';
import * as ir from './invite-rules.js';
const IR = globalThis.InviteRules || ir.default;

const LINKS = 'sm_calendar_links', EVENTS = 'sm_calendar_events', API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events', SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned';
const REFUSED = [403, { ok: false, error: 'Not allowed' }], WRONG = [400, { ok: false, error: 'Something is missing. Reload the page and try again.' }], AGAIN = 'Google does not let Schedule in any more. Link your Google Calendar again in Profile.';
const eq = v => 'eq.' + v, isId = v => typeof v === 'string' && /^[a-v0-9]{5,64}$/.test(v), str = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max, list = (v, min, max, ok) => Array.isArray(v) && v.length >= min && v.length <= max && v.every(ok);
/* How long an event may be on its way to Google before we believe that it never arrived. */
const SOON = 6e4, WAIT = 'Google is still busy with this one. Look again in a minute.', waits = r => !!r.value.pending && Date.now() - Date.parse(r.updated_at) < SOON, PLACE = 1000;
/* A mistake that is meant for the person to read. */
const plain = (msg, o) => Object.assign(new Error(msg), { plain: true, ...o }), low = v => String(v || '').toLowerCase();

/* What the page sent, or null when it is not an event. */
function eventOf(b) {
  const good = (!b.id || isId(b.id)) && isId(b.fresh) && list(b.tasks, 1, 60, t => str(t, 1, 80)) && IR.isDay(b.day) && IR.isTime(b.from) && IR.isTime(b.to) && b.from < b.to && typeof b.whole === 'boolean'
    && str(b.title, 1, 300) && str(b.place, 0, PLACE) && str(b.notes, 0, 8000) && list(b.guests, 0, 50, IR.isMail) && [b.drop, b.known].every(l => l === undefined || list(l, 0, 20, isId)) && (b.sig === undefined || str(b.sig, 0, 40)) && (b.remind === undefined || b.remind === null || IR.isAlerts(b.remind)) && (b.text === undefined || str(b.text, 0, IR.MAX_NOTES)) && (b.until === undefined || (IR.isDay(b.until) && b.until > b.day && b.whole)); return good ? b : null;
}
/* The date and the time are told apart by Google by which of the two is there: the other one is emptied, for an event that had it. */
const at = (day, time) => time ? { dateTime: `${day}T${time}:00`, timeZone: IR.ZONE, date: null } : { date: day, dateTime: null, timeZone: null }, bare = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null));
const times = b => ({ start: at(b.day, b.whole ? null : b.from), end: at(b.whole ? IR.after(b.until || b.day) : b.day, b.whole ? null : b.to) });
/* The same moment so many days later. */
const later = (t, ms) => t.date ? at(new Date(Date.parse(t.date) + ms).toISOString().slice(0, 10)) : { dateTime: new Date(Date.parse(t.dateTime) + ms).toISOString(), timeZone: IR.ZONE, date: null };
/* The last day of an event over several: as many days as it was asked to take, from the day it is on now. day0: the first day it was asked for. */
const untilOf = r => { const { until, day0 } = r.value; return until ? { until: new Date(Date.parse(r.day) + Date.parse(until) - Date.parse(day0 || r.day)).toISOString().slice(0, 10) } : {}; };
/* How many days after its first one it was asked to go on. */
const long = (until, day) => until ? Math.round((Date.parse(until) - Date.parse(day)) / 864e5) : 0;
/* The reminders of the person whose calendar it is; Google gives the guests their own. null: as set in Google Calendar. Those by mail are not
   shown here, and stay. */
const own = e => e && e.reminders && e.reminders.useDefault === false ? e.reminders.overrides || [] : null, remindOf = e => own(e) && own(e).filter(o => o.method === 'popup').map(o => o.minutes);
const remindTo = (l, e) => ({ reminders: l ? { useDefault: false, overrides: [...(own(e) || []).filter(o => o.method !== 'popup'), ...l.map(minutes => ({ method: 'popup', minutes }))].slice(0, 5) } : { useDefault: true, overrides: [] } });
/* How an event stands in Google now. An hour written for another place in the world is turned into ours. */
function readOf(e, was) {
  const s = e.start || {}, t = e.end || {}, here = v => new Date(Date.parse(v) + IR.AHEAD * 36e5).toISOString(), v = { ...was.value, whole: !!s.date, place: (e.location || '').slice(0, PLACE), remind: remindOf(e) }; delete v.pending; delete v.hand;
  /* hand: its text was written over in Google. */
  if (v.notes !== undefined && v.notes !== IR.mark(e.description || '')) v.hand = true; let day = was.day;
  if (s.date) day = s.date; else if (s.dateTime) { const a = here(s.dateTime), z = here(t.dateTime || s.dateTime); day = a.slice(0, 10); const from = a.slice(11, 16), to = z.slice(0, 10) === day ? z.slice(11, 16) : '23:59'; if (to > from) Object.assign(v, { from, to }); }
  /* Whose calendar it is, and rooms, are not guests. */
  v.guests = (e.attendees || []).filter(a => a.email && !a.self && !a.organizer && !a.resource).map(a => ({ id: low(a.email), said: ['accepted', 'declined', 'tentative'].includes(a.responseStatus) ? a.responseStatus : '' }));
  return { ...was, day, value: v };
}

export function makeDoor({ env, fetch }) {
  const { ask, who } = makeRest({ url: env.SUPABASE_URL, key: databaseKey(env), fetch }), ID = (env.GOOGLE_CLIENT_ID || '').trim(), SECRET = (env.GOOGLE_CLIENT_SECRET || '').trim(), ready = !!(ID && SECRET);
  const linkOf = async email => (await ask('GET', LINKS, { select: 'email,google,refresh,linked_at', email: eq(email) }))[0] || null;
  /* Only this link: another one may have been made a second ago. */
  const cut = l => ask('DELETE', LINKS, { email: eq(l.email), linked_at: eq(l.linked_at) }), rowsAll = () => ask('GET', EVENTS, { select: '*', order: 'day.desc', limit: '500' });
  const put = (table, on, row) => ask('POST', table, { on_conflict: on }, [row], 'resolution=merge-duplicates,return=minimal'), gone = id => ask('DELETE', EVENTS, { id: eq(id) });

  /* ---------- Google ---------- */
  async function reach(url, init) { try { return await fetch(url, { ...init, signal: AbortSignal.timeout(20000) }); } catch { throw plain('Google did not answer. Try again in a moment.'); } }
  async function key(form) {
    const res = await reach('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: ID, client_secret: SECRET, ...form }).toString() }), d = await res.json().catch(() => ({}));
    if (res.ok) return d; if (d.error === 'invalid_grant') return null;
    throw plain(res.status < 500 ? `Google does not accept the keys of Schedule (${d.error || res.status}). Tell the admin.` : 'Google had a problem. Try again in a moment.');
  }
  const giveBack = async token => { try { await reach('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }).toString() }); } catch { /* thrown away here all the same */ } };
  /* The calendar of one person. undefined: there is no such event, or not any more. */
  async function calendar(link) {
    const k = await key({ grant_type: 'refresh_token', refresh_token: link.refresh }); if (!k) { await cut(link); throw plain(AGAIN); }
    /* quiet: about our own reminder only, which is nobody else's business. */
    return async (method, id, body, quiet) => {
      const res = await reach(API + (id ? '/' + id : '') + (method === 'GET' ? '' : '?sendUpdates=' + (quiet ? 'none' : 'all')), { method, headers: { Authorization: 'Bearer ' + k.access_token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (res.status === 404 || res.status === 410) return undefined; const d = res.status === 204 ? {} : await res.json().catch(() => ({})); if (res.ok) return d.status === 'cancelled' && method !== 'DELETE' ? undefined : d;
      throw plain(`Google said: ${String((d.error && d.error.message) || 'error ' + res.status).slice(0, 200)}`, { status: res.status });
    };
  }

  /* ---------- what the page is told ---------- */
  async function state(email) {
    if (!ready) return { ok: true, ready, google: '', events: [] };
    const [link, rows] = await Promise.all([linkOf(email), rowsAll()]), mine = r => !!link && r.email === email && r.google === link.google;
    /* Of an event of somebody else: whose it is, as their person in Notion, and how many come. Its name (id) only when it can be moved from here. */
    const far = rows.some(r => !mine(r)), [links, people] = far ? await Promise.all([ask('GET', LINKS, { select: 'email,google' }), ask('GET', 'sm_user_settings', { select: 'email,me:value->me' })]) : [[], []];
    const reached = r => !r.value.pending && links.some(l => l.email === r.email && l.google === r.google), by = r => String(((people.find(p => p.email === r.email) || {}).me || {}).notion || '');
    return { ok: true, ready, google: link ? link.google : '', events: rows.map(r => mine(r) ? { id: r.id, mine: true, tasks: r.tasks, day: r.day, from: r.value.from, to: r.value.to, whole: r.value.whole, ...untilOf(r), place: r.value.place, guests: r.value.guests, title: r.value.title || '', sig: r.value.sig || '', note: !!r.value.note, ...(r.value.remind ? { remind: r.value.remind } : {}), ...(r.value.text !== undefined ? { text: r.value.text } : {}), ...(r.value.hand ? { hand: true } : {}), ...(r.value.pending ? { pending: true } : {}) }
      : { mine: false, tasks: r.tasks, day: r.day, ...untilOf(r), ...(r.email === email ? { own: true } : {}), ...(reached(r) ? { id: r.id, by: by(r), n: (r.value.guests || []).length } : {}) }) };
  }
  const rowOf = async (link, id) => { if (!isId(id)) return null; const [r] = await ask('GET', EVENTS, { select: '*', id: eq(id) }); return r && r.email === link.email && r.google === link.google ? r : null; };

  const DO = {
    state: ({ email }) => state(email),
    /* The address at Google where the person says yes. It comes back to our page with the word (state) that the page made up. */
    async start({ body, origin }) {
      let to; try { to = new URL(body.back); } catch { return null; } if (!ready || to.origin !== origin || to.search || to.hash || !str(body.state, 16, 100)) return null;
      return { ok: true, url: 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: ID, redirect_uri: to.href, response_type: 'code', scope: 'openid email ' + SCOPE, access_type: 'offline', prompt: 'consent select_account', state: body.state }) };
    },
    async finish({ body, email }) {
      if (!ready || !str(body.code, 4, 2000) || !str(body.back, 8, 300)) return null;
      const k = await key({ grant_type: 'authorization_code', code: body.code, redirect_uri: body.back }); if (!k) throw plain('Google Calendar was not linked. Try again.');
      const google = low(claimsOf(k.id_token || '').email); if (!String(k.scope || '').split(' ').includes(SCOPE)) { await giveBack(k.refresh_token || k.access_token); throw plain('Google Calendar was not linked: tick the box for your calendar on the page of Google.'); }
      if (!k.refresh_token || !google) throw plain('Google Calendar was not linked. Try again.');
      await put(LINKS, 'email', { email, google, refresh: k.refresh_token, linked_at: new Date().toISOString() }); return state(email);
    },
    async unlink({ email }) { const l = await linkOf(email); if (l) { await cut(l); /* Two people may share one Google account: the other one stays linked. */ if (!(await ask('GET', LINKS, { select: 'email', google: eq(l.google) })).length) await giveBack(l.refresh); } return state(email); },
    /* Looked at before it is changed: somebody may have moved it in Google, or answered. */
    async get({ body, email, link }) {
      const r = await rowOf(link, body.id); if (!r) return null; const e = await (await calendar(link))('GET', r.id);
      if (!e && waits(r)) throw plain(WAIT);
      if (e) { const now = readOf(e, r); if (r.value.pending) Object.assign(now.value, { title: e.summary || '', notes: IR.mark(e.description || '') }); await put(EVENTS, 'id', { ...now, updated_at: new Date().toISOString() }); } else await gone(r.id); return { ...await state(email), gone: !e };
    },
    async save({ body, email, link }) {
      const b = eventOf(body); if (!b) return null; const mails = b.guests.map(low).filter(m => m !== link.google), known = [b.id, b.fresh, ...(b.known || []), ...(b.drop || [])], was = await rowOf(link, b.id || b.fresh);
      if (b.id && !was) throw plain('That event was deleted meanwhile. Look again, then press once more.'); if (!was && (await ask('GET', EVENTS, { select: 'id', id: eq(b.fresh) })).length) throw plain('That did not work. Close the window and try again.');
      if (b.id && b.id !== b.fresh && waits(was)) throw plain(WAIT);
      /* Is it there already? Another tab, a phone, or an answer that got lost: the page may not know. Nobody is invited twice. */
      const look = async () => {
        const rows = (await rowsAll()).filter(r => r.id !== b.id && r.id !== b.fresh && r.tasks.some(t => b.tasks.includes(t))), ours = r => r.email === email && r.google === link.google;
        if (rows.some(r => ours(r) && !known.includes(r.id))) throw plain('This is in your calendar already. Look again, then press once more.');
        const theirs = !was && !b.others && rows.find(r => !ours(r) && IR.span({ day: r.day, ...untilOf(r) }) === IR.span(b)); if (theirs) throw plain(theirs.email === email ? 'This is still in the other Google Calendar you had linked. Press once more to add it here too.' : 'A colleague has this in their calendar already. Press once more to add it to yours too.');
      };
      await look(); const g = await calendar(link), want = { summary: b.title, location: b.place, description: b.notes }, wrote = {}, clear = { from: b.from, to: b.to };
      /* Only what differs is sent: every change is a mail to all guests. A title or a text that was written in Google by hand stays, and so do
         the guests that were added there. Who is still invited keeps the answer they gave. A day that moves takes the real length along. */
      /* The length is compared with what was asked the last time (until), not with what Google has: days that somebody added there by hand stay. */
      const change = async (id, e, w) => {
        const is = readOf(e, { day: b.day, value: clear }), p = {}, there = e.attendees || [], has = m => there.find(x => low(x.email) === m), knew = (w.guests || []).map(x => x.id), same = is.value.whole === b.whole && long(b.until, b.day) === long(w.until, w.day0 || b.day) && (b.whole || (is.value.from === b.from && is.value.to === b.to));
        wrote.title = w.title; wrote.notes = w.notes; if (w.title === undefined || w.title === (e.summary || '')) { if (b.title !== e.summary) p.summary = b.title; } if (b.rewrite === true || w.notes === undefined || w.notes === IR.mark(e.description || '')) { if (b.notes !== (e.description || '')) p.description = b.notes; }
        if (b.place !== is.value.place) p.location = b.place;
        if (!same) Object.assign(p, times(b)); else if (is.day !== b.day) { const by = Date.parse(b.day) - Date.parse(is.day); p.start = later(e.start, by); p.end = later(e.end, by); }
        const next = [...mails.map(m => has(m) || { email: m }), ...there.filter(x => !mails.includes(low(x.email)) && !knew.includes(low(x.email)))]; if (next.length !== there.length || next.some(x => !there.includes(x))) p.attendees = next;
        /* The reminder first and by itself, without a mail: when only that differs, no guest hears of it. */
        const said = remindOf(e); if (b.remind !== undefined && JSON.stringify(b.remind) !== JSON.stringify(said)) e = await g('PATCH', id, remindTo(b.remind, e), true);
        const r = e && Object.keys(p).length ? await g('PATCH', id, p) : e; if (!r) throw plain('That event was deleted in Google meanwhile. Look again, then press once more.');
        if (p.summary !== undefined || wrote.title === undefined) wrote.title = r.summary || ''; if (p.description !== undefined || wrote.notes === undefined) wrote.notes = IR.mark(r.description || ''); return r;
      };
      const row = (id, day, value) => ({ id, email, google: link.google, day, tasks: b.tasks, value, updated_at: new Date().toISOString() });
      let id = was ? was.id : b.fresh, e = was && await g('GET', id);
      if (e) e = await change(id, e, was.value);
      else {
        /* Noted before Google is asked. When the answer gets lost on the way, there is still a trace of it and it is looked up (get). */
        id = b.fresh; const first = { ...clear, whole: b.whole, ...(b.until ? { until: b.until, day0: b.day } : {}), place: b.place, guests: mails.map(m => ({ id: m, said: '' })), pending: true }; await put(EVENTS, 'id', row(id, b.day, first)); try { await look(); } catch (x) { await gone(id); throw x; }
        const t = times(b);
        try { e = await g('POST', '', { id, ...want, start: bare(t.start), end: bare(t.end), attendees: mails.map(m => ({ email: m })), ...(b.remind ? remindTo(b.remind) : {}) }); if (e) { wrote.title = e.summary || ''; wrote.notes = IR.mark(e.description || ''); } }
        catch (x) { if (x.status !== 409) { if (x.status < 500) await gone(id); throw x; } const there = await g('GET', id); if (!there) { await gone(id); throw plain('That did not work. Close the window and try again.'); } e = await change(id, there, was ? was.value : first); }
        if (!e) { await gone(id); throw plain('Google could not find your calendar.'); } if (was && was.id !== id) await gone(was.id);
      }
      const now = readOf(e, { day: b.day, value: clear }); await put(EVENTS, 'id', row(id, now.day, { ...now.value, ...wrote, ...(b.until ? { until: b.until, day0: b.day } : { until: undefined, day0: undefined }), sig: b.sig || '', note: !!b.note, ...(b.text !== undefined ? { text: b.text } : {}) }));
      for (const x of b.drop || []) { const r = x !== id && await rowOf(link, x); if (r) { await g('DELETE', x); await gone(x); } }
      return { ...await state(email), id };
    },
    /* The shoot got another day, and whoever sees it moves the event along, also in the calendar of a colleague. The page names the event and the day it
       knows; where it goes is what the schedule says. Hours, guests, name and place stay. */
    async move({ body, email }) {
      const { id, day, until } = body; if (!isId(id) || !IR.isDay(day) || (until !== undefined && !(IR.isDay(until) && until > day))) return null;
      const [r] = await ask('GET', EVENTS, { select: '*', id: eq(id) }); if (!r) throw plain('That event is not there any more.'); if (r.value.pending) throw plain(WAIT);
      const cards = await ask('GET', 'sm_tasks', { select: 'id,stage,work_date,work_span', id: `in.(${r.tasks.map(t => `"${String(t).replace(/["\\]/g, '')}"`).join(',')})` }), at1 = t => String(t.work_date || '').slice(0, 10), here = t => at1(t) === day && Number(t.work_span || 0) === long(until, day);
      const shoots = cards.filter(t => t.stage === 'shoot'); if (!shoots.some(here)) throw plain('The shoot has another day by now. Look again.'); if (!shoots.every(here)) throw plain('This event is also for other shoots that are on another day, so it was not moved.');
      const far = r.email !== email, shut = 'Schedule cannot reach their Google Calendar any more. They have to link it again in Profile.', link = await linkOf(r.email); if (!link || link.google !== r.google) throw plain(far ? shut : AGAIN);
      let g; try { g = await calendar(link); } catch (e) { throw far && e.message === AGAIN ? plain(shut) : e; }
      const e = await g('GET', id); if (!e) { await gone(id); throw plain('That event was deleted in Google, so there is nothing to move.'); }
      const is = readOf(e, r), same = long(until, day) === long(r.value.until, r.value.day0 || r.day), by = Date.parse(day) - Date.parse(is.day), p = !same ? times({ day, until, whole: is.value.whole || !!until, from: is.value.from, to: is.value.to }) : by ? { start: later(e.start, by), end: later(e.end, by) } : null;
      if (until && !is.value.whole && is.value.remind && is.value.remind.length) Object.assign(p, remindTo(IR.alertsWhole(is.value.remind), e));
      const now = p ? await g('PATCH', id, p) : e; if (!now) throw plain('That event was deleted in Google, so there is nothing to move.');
      const n = readOf(now, r); await put(EVENTS, 'id', { ...r, day: n.day, value: { ...n.value, ...(until ? { until, day0: day } : { until: undefined, day0: undefined }) }, updated_at: new Date().toISOString() }); return state(email);
    },
    async remove({ body, email, link }) { const r = await rowOf(link, body.id); if (!r) return null; await (await calendar(link))('DELETE', r.id); await gone(r.id); return state(email); },
  };
  const EDITS = ['start', 'finish', 'get', 'save', 'remove', 'move'], NEEDS = ['get', 'save', 'remove'];

  return doorway(async req => {
    const me = await who(tokenOf(req)); if (!me) return [401, { ok: false, error: 'Sign in first' }]; if (!me.role) return REFUSED;
    const body = await req.json().catch(() => null) || {}, a = String(body.action || ''); if (!Object.hasOwn(DO, a)) return WRONG; if (EDITS.includes(a) && !['admin', 'editor'].includes(me.role)) return REFUSED;
    const { email } = me, link = NEEDS.includes(a) && ready ? await linkOf(email) : null; if (NEEDS.includes(a) && !link) return [200, { ...await state(email), ok: false, error: 'Link your Google Calendar in Profile first.' }];
    try { const r = await DO[a]({ body, email, link, origin: req.headers.get('Origin') }); return r ? [200, r] : WRONG; }
    catch (e) { if (!e.plain) throw e; const now = await state(email).catch(() => ({})); return [200, { ...now, ok: false, error: e.message }]; }
  });
}
