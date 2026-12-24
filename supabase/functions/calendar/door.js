/* Google Calendar for the shoot days. A person links a Google account of their own, once; from then on the event of a shoot day is made,
   changed and deleted here, in their calendar, and Google writes to the guests. Only events made here are touched, nothing else is read.
   What lets us in stays in the database, where no page can read it. Supabase does not check anything for us (verify_jwt is off). */
import { makeRest, databaseKey, doorway, tokenOf, claimsOf } from './rest.js';
import * as ir from './invite-rules.js';
const IR = globalThis.InviteRules || ir.default;

const LINKS = 'sm_calendar_links', EVENTS = 'sm_calendar_events', API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events', SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned';
const REFUSED = [403, { ok: false, error: 'Not allowed' }], WRONG = [400, { ok: false, error: 'Something is missing. Reload the page and try again.' }], AGAIN = 'Google does not let Schedule in any more. Link your Google Calendar again in Profile.';
const eq = v => 'eq.' + v, isId = v => typeof v === 'string' && /^[a-v0-9]{5,64}$/.test(v), str = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max, list = (v, min, max, ok) => Array.isArray(v) && v.length >= min && v.length <= max && v.every(ok);
/* A mistake that is meant for the person to read. */
const plain = (msg, o) => Object.assign(new Error(msg), { plain: true, ...o }), low = v => String(v || '').toLowerCase();

/* What the page sent, or null when it is not an event. */
function eventOf(b) {
  const good = (!b.id || isId(b.id)) && isId(b.fresh) && list(b.tasks, 1, 60, t => str(t, 1, 80)) && IR.isDay(b.day) && IR.isTime(b.from) && IR.isTime(b.to) && b.from < b.to && typeof b.whole === 'boolean'
    && str(b.title, 1, 300) && str(b.place, 0, 300) && str(b.notes, 0, 8000) && list(b.guests, 0, 50, IR.isMail) && (b.drop === undefined || list(b.drop, 0, 10, isId)); return good ? b : null;
}
/* The date and the time are told apart by Google by which of the two is there: the other one is emptied, for an event that had it. */
const at = (day, time) => time ? { dateTime: `${day}T${time}:00`, timeZone: IR.ZONE, date: null } : { date: day, dateTime: null, timeZone: null }, bare = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null));
/* How an event stands in Google now. An hour written for another place in the world is turned into ours. */
function readOf(e, was) {
  const s = e.start || {}, t = e.end || {}, here = v => new Date(Date.parse(v) + IR.AHEAD * 36e5).toISOString(), v = { ...was.value, whole: !!s.date, place: e.location || '' }; let day = was.day;
  if (s.date) day = s.date; else if (s.dateTime) { const a = here(s.dateTime), z = here(t.dateTime || s.dateTime); day = a.slice(0, 10); const from = a.slice(11, 16), to = z.slice(0, 10) === day ? z.slice(11, 16) : '23:59'; if (to > from) Object.assign(v, { from, to }); }
  /* Whose calendar it is, and rooms, are not guests. */
  v.guests = (e.attendees || []).filter(a => a.email && !a.self && !a.organizer && !a.resource).map(a => ({ id: low(a.email), said: ['accepted', 'declined', 'tentative'].includes(a.responseStatus) ? a.responseStatus : '' }));
  return { ...was, day, value: v };
}

export function makeDoor({ env, fetch }) {
  const { ask, who } = makeRest({ url: env.SUPABASE_URL, key: databaseKey(env), fetch }), ID = env.GOOGLE_CLIENT_ID || '', SECRET = env.GOOGLE_CLIENT_SECRET || '', ready = !!(ID && SECRET);
  const linkOf = async email => (await ask('GET', LINKS, { select: 'email,google,refresh', email: eq(email) }))[0] || null, cut = email => ask('DELETE', LINKS, { email: eq(email) });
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
    const k = await key({ grant_type: 'refresh_token', refresh_token: link.refresh }); if (!k) { await cut(link.email); throw plain(AGAIN); }
    return async (method, id, body) => {
      const res = await reach(API + (id ? '/' + id : '') + (method === 'GET' ? '' : '?sendUpdates=all'), { method, headers: { Authorization: 'Bearer ' + k.access_token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (res.status === 404 || res.status === 410) return undefined; const d = res.status === 204 ? {} : await res.json().catch(() => ({})); if (res.ok) return d.status === 'cancelled' && method !== 'DELETE' ? undefined : d;
      throw plain(`Google said: ${String((d.error && d.error.message) || 'error ' + res.status).slice(0, 200)}`, { status: res.status });
    };
  }

  /* ---------- what the page is told ---------- */
  async function state(email) {
    if (!ready) return { ok: true, ready, google: '', events: [] };
    const [link, rows] = await Promise.all([linkOf(email), ask('GET', EVENTS, { select: '*', order: 'day.desc', limit: '500' })]), mine = r => !!link && r.email === email && r.google === link.google;
    return { ok: true, ready, google: link ? link.google : '', events: rows.map(r => mine(r) ? { id: r.id, mine: true, tasks: r.tasks, day: r.day, from: r.value.from, to: r.value.to, whole: r.value.whole, place: r.value.place, guests: r.value.guests } : { id: r.id, mine: false, tasks: r.tasks, day: r.day }) };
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
    async unlink({ email }) { const l = await linkOf(email); if (l) { await cut(email); await giveBack(l.refresh); } return state(email); },
    /* Looked at before it is changed: somebody may have moved it in Google, or answered. */
    async get({ body, email, link }) {
      const r = await rowOf(link, body.id); if (!r) return null; const e = await (await calendar(link))('GET', r.id);
      if (e) await put(EVENTS, 'id', { ...readOf(e, r), updated_at: new Date().toISOString() }); else await gone(r.id); return { ...await state(email), gone: !e };
    },
    async save({ body, email, link }) {
      const b = eventOf(body); if (!b) return null; const was = b.id ? await rowOf(link, b.id) : null; if (b.id && !was) return null;
      const g = await calendar(link), mails = b.guests.map(low), day = b.whole ? null : b.day, start = at(b.day, day && b.from), end = at(b.whole ? IR.after(b.day) : b.day, day && b.to), say = { summary: b.title, location: b.place, description: b.notes };
      /* The whole list of guests is written anew. Who was there keeps the answer they gave, and who was added in Google by hand stays. */
      const patch = (id, e, knew) => { const there = e.attendees || [], old = m => there.find(a => low(a.email) === m); return g('PATCH', id, { ...say, start, end, attendees: [...mails.map(m => old(m) || { email: m }), ...there.filter(a => !mails.includes(low(a.email)) && !knew.includes(low(a.email)))] }); };
      let id = was ? was.id : '', e = was && await g('GET', id); if (e) e = await patch(id, e, (was.value.guests || []).map(x => x.id));
      if (!e) {
        /* The page chose the id: when it asks again because our answer got lost, it is the same event and nobody is invited twice. */
        id = b.fresh; try { e = await g('POST', '', { id, ...say, start: bare(start), end: bare(end), attendees: mails.map(m => ({ email: m })) }); } catch (x) { if (x.status !== 409) throw x; const there = await g('GET', id); if (!there) throw plain('That did not work. Close the window and try again.'); e = await patch(id, there, []); }
        if (!e) throw plain('Google could not find your calendar.'); if (was) await gone(was.id);
      }
      const seen = readOf(e, { day: b.day, value: { from: b.from, to: b.to } }).value.guests; await put(EVENTS, 'id', { id, email, google: link.google, day: b.day, tasks: b.tasks, value: { from: b.from, to: b.to, whole: b.whole, place: b.place, guests: seen }, updated_at: new Date().toISOString() });
      for (const x of b.drop || []) { const r = x !== id && await rowOf(link, x); if (r) { await g('DELETE', x); await gone(x); } }
      return { ...await state(email), id };
    },
    async remove({ body, email, link }) { const r = await rowOf(link, body.id); if (!r) return null; await (await calendar(link))('DELETE', r.id); await gone(r.id); return state(email); },
  };
  const EDITS = ['start', 'finish', 'get', 'save', 'remove'], NEEDS = ['get', 'save', 'remove'];

  return doorway(async req => {
    const me = await who(tokenOf(req)); if (!me) return [401, { ok: false, error: 'Sign in first' }]; if (!me.role) return REFUSED;
    const body = await req.json().catch(() => null) || {}, a = String(body.action || ''); if (!Object.hasOwn(DO, a)) return WRONG; if (EDITS.includes(a) && !['admin', 'editor'].includes(me.role)) return REFUSED;
    const { email } = me, link = NEEDS.includes(a) && ready ? await linkOf(email) : null; if (NEEDS.includes(a) && !link) return [200, { ...await state(email), ok: false, error: 'Link your Google Calendar in Profile first.' }];
    try { const r = await DO[a]({ body, email, link, origin: req.headers.get('Origin') }); return r ? [200, r] : WRONG; }
    catch (e) { if (!e.plain) throw e; const now = await state(email).catch(() => ({})); return [200, { ...now, ok: false, error: e.message }]; }
  });
}
