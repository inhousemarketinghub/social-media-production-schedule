/* The phone reminders. A signed-in person switches their own phones on and off, tries one, and gets a code to sign in with on the phone.
   The timer sends the message of the day at the time each person chose, and new feedback goes to the admin. Supabase does not check anything for us (verify_jwt is off). */
import { makeRest, databaseKey, doorway, tokenOf } from './rest.js';
import { newKeys, isPhone, send } from './push.js';
import { morning, feedbackNote, quietNote, todayIn, timeIn } from './rules.js';
import * as sr from './schedule-rules.js';
const SR = globalThis.ScheduleRules || sr.default;

const SITE = 'https://inhousemarketinghub.github.io/social-media-production-schedule/';
/* The language somebody chose in Settings; English for who never did, as on the page. */
const langOf = o => o && o.lang === 'zh' ? 'zh' : 'en';
const isId = v => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v), eq = v => 'eq.' + v, REFUSED = [403, { ok: false, error: 'Not allowed' }];

/* "09:30" -> 570. Anything else is 8:00. */
const minutes = t => { const [, h, m] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(t)) || [0, 8, 0]; return h * 60 + Number(m); };

/* The name of a message. When nobody knows whether it arrived and it is sent again, the phone shows it once. */
export const dayTag = ms => 'day-' + todayIn(ms), feedbackTag = id => 'feedback-' + id;

export function makeDoor({ env, fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), now = Date.now }) {
  const url = env.SUPABASE_URL, { ask, all, mine, rpc, who } = makeRest({ url, key: databaseKey(env), fetch }), PHONES = 'sm_push_phones';
  const add = (table, on, row) => ask('POST', table, { on_conflict: on }, [row], 'resolution=ignore-duplicates,return=minimal'), show = p => ({ id: p.id, label: p.label, since: todayIn(Date.parse(p.created_at)) });
  const phonesOf = email => ask('GET', PHONES, { select: '*', email: eq(email), order: 'created_at.asc' });

  /* Made on first use, so nobody has to handle it. Of two that make one at once, the first one stays. */
  async function keys() {
    const read = async () => { const [k] = await ask('GET', 'sm_push_keys', { select: '*', id: eq(1) }); return k && { publicKey: k.public_key, privateKey: k.private_key }; }, was = await read(); if (was) return was;
    const k = await newKeys(); await add('sm_push_keys', 'id', { id: 1, public_key: k.publicKey, private_key: k.privateKey }); return read();
  }
  /* The message of the day for one person, by the kinds they chose, or null when there is nothing to say to them. The schedule is read once for all. */
  async function ofToday() {
    const [rows, people, [meta]] = await Promise.all([all('sm_tasks', 'id'), all('sm_notion_people', 'id'), ask('GET', 'sm_meta', { select: 'value', key: 'eq.settings' })]);
    const settings = SR.withDefaults(meta ? meta.value : null), base = { tasks: SR.inUse(rows.map(SR.rowToTask), settings), today: todayIn(now()), people, settings }; return own => morning({ ...base, kinds: own && own.kinds, lang: langOf(own) });
  }
  /* What each person chose: { email, remind, kinds, lang }. */
  const chosen = q => ask('GET', 'sm_user_settings', { select: 'email,remind:value->>remind,kinds:value->notify,lang:value->>lang', ...q });
  /* note: the message, or what makes the one for a phone. missed: what else to write down for a phone that could not be reached. */
  async function deliver(phones, note, open, missed = () => ({}), had) {
    const k = had || await keys(), out = { sent: 0, gone: 0, failed: 0 };
    await Promise.all(phones.map(async p => {
      const n = typeof note === 'function' ? note(p) : note, r = await send(p, { ...n, open: SITE + (n.open || open) }, { keys: k, subject: SITE, fetch, now, sleep }); out[r.ok ? 'sent' : r.gone ? 'gone' : 'failed']++;
      /* What cannot be written down stops nobody else. */
      try { if (r.gone) await ask('DELETE', PHONES, { id: eq(p.id) }); else await ask('PATCH', PHONES, { id: eq(p.id) }, r.ok ? { last_ok_at: new Date(now()).toISOString(), last_error: null } : { last_error: r.error, ...missed(p) }, 'return=minimal'); } catch { /* said again with the next message */ }
    }));
    return out;
  }
  /* Someone taken off the access list hears nothing more. */
  async function phonesFor(roles) { const [phones, users] = await Promise.all([all(PHONES, 'id'), all('sm_allowed_users', 'email')]), may = new Set(users.filter(u => roles ? roles.includes(u.role) : u.role !== 'off').map(u => u.email.toLowerCase())); return phones.filter(p => may.has(p.email)); }

  const PERSON = {
    key: async () => ({ key: (await keys()).publicKey }),
    phones: async (b, me) => ({ phones: (await phonesOf(me)).map(show) }),
    async save(b, me) {
      const s = b.subscription, p = s && { endpoint: s.endpoint, p256dh: s.keys && s.keys.p256dh, auth: s.keys && s.keys.auth }; if (!isPhone(p) || typeof b.label !== 'string' || !b.label.trim() || b.label.length > 40) return null;
      const row = { ...p, email: me, label: b.label.trim(), last_error: null }, [own] = await ask('GET', 'sm_user_settings', { select: 'remind:value->>remind', email: eq(me) });
      /* Switched on after the time they chose: today was said already, or is over. */
      const over = minutes(timeIn(now())) >= minutes(own && own.remind); await add(PHONES, 'endpoint', { ...row, id: crypto.randomUUID(), said_on: over ? todayIn(now()) : '2000-01-01', created_at: new Date(now()).toISOString() });
      const [saved] = await ask('PATCH', PHONES, { endpoint: eq(p.endpoint) }, row, 'return=representation'); return { phone: show(saved) };
    },
    async remove(b, me) { if (!isId(b.id)) return null; await ask('DELETE', PHONES, { id: eq(b.id), email: eq(me) }); return {}; },
    /* The mail of Supabase only reaches members of its own team, so the code is shown on the computer. It is the one that such a mail would hold. */
    async code(b, me) {
      const res = await fetch(url + '/auth/v1/admin/generate_link', { method: 'POST', headers: { ...mine, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', email: me }), signal: AbortSignal.timeout(10000) }), l = res.ok ? await res.json() : {};
      if (!l.email_otp) throw new Error('Could not make a code. Try again in a minute.'); return { code: String(l.email_otp) };
    },
    async test(b, me) {
      if (!isId(b.id)) return null; const phones = (await phonesOf(me)).filter(p => p.id === b.id), [own] = await chosen({ email: eq(me) }), r = phones.length ? await deliver(phones, (await ofToday())(own) || quietNote(langOf(own)), '?open=today') : { gone: 1 };
      return r.sent ? {} : { ok: false, error: r.gone ? 'This phone is not switched on any more. Turn it off and on again.' : 'The phone could not be reached. Try again in a minute.' };
    },
  };
  const TIMER = {
    /* The timer comes every ten minutes of the morning. A phone hears it at the time its owner chose, and is tried again for half an hour.
       It is marked before it gets the message, so nobody gets it twice, and unmarked when it could not be reached. */
    async daily() {
      const today = todayIn(now()), at = minutes(timeIn(now())), [phones, own] = await Promise.all([phonesFor(), chosen()]), of = new Map(own.map(o => [o.email, o]));
      const late = p => at - minutes((of.get(p.email) || {}).remind), near = phones.filter(p => late(p) >= 0 && late(p) <= 30 && !(p.said_on >= today)); if (!near.length) return { quiet: true };
      const say = await ofToday(), notes = new Map([...new Set(near.map(p => p.email))].map(e => [e, say(of.get(e))])), ready = near.filter(p => notes.get(p.email)); if (!ready.length) return { quiet: true };
      /* Read before anybody is marked: without the key nobody gets anything, and the next round tries again. */
      const k = await keys();
      const mark = p => ask('PATCH', PHONES, { id: eq(p.id), said_on: 'lt.' + today }, { said_on: today }, 'return=representation');
      const due = await Promise.all(ready.map(async p => { try { return (await mark(p)).length ? p : null; } catch { return null; } })); return deliver(due.filter(Boolean), p => ({ ...notes.get(p.email), tag: dayTag(now()) }), '?open=today', p => ({ said_on: p.said_on }), k);
    },
    async feedback(b) { if (!isId(b.id)) return null; const [f] = await ask('GET', 'sm_feedback', { select: 'kind,message', id: eq(b.id) }); if (!f) return { quiet: true };
      const own = new Map((await chosen()).map(o => [o.email, o])), wants = p => ((own.get(p.email) || {}).kinds || {}).feedback !== false; return deliver((await phonesFor(['admin'])).filter(wants), p => ({ ...feedbackNote(f, langOf(own.get(p.email))), tag: feedbackTag(b.id) }), '?open=feedback'); },
  };
  return doorway(async req => {
    const word = req.headers.get('x-cron-key'), timer = word !== null, me = timer ? null : await who(tokenOf(req));
    if (timer ? !word || (await rpc('sm_push_cron_ok', { key: word })) !== true : !me) return [401, { ok: false, error: timer ? 'Not allowed' : 'Sign in first' }]; if (me && !me.role) return REFUSED;
    const b = await req.json().catch(() => null), action = b && b.action, may = timer ? TIMER : PERSON, other = timer ? PERSON : TIMER;
    if (Object.hasOwn(other, String(action))) return REFUSED; const out = Object.hasOwn(may, String(action)) ? await may[action](b, me && me.email) : null;
    return out ? [200, { ok: true, ...out }] : [400, { ok: false, error: 'Not a request the reminders know' }];
  });
}
