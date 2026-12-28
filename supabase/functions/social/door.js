/* Insights: the numbers of the posts of each project. An admin lets Schedule look at the Pages and Instagram accounts they manage, once, and
   picks which belong to a project; from then on a timer reads them. It only looks: nothing is posted or changed at Meta.
   What lets us in stays in the database, where no page can read it. Supabase does not check anything for us (verify_jwt is off). */
import { makeRest, databaseKey, doorway, tokenOf } from './rest.js';
import { makeMeta, MetaError, metaDay, addDays, dayStart } from './meta.js';

/* The timer comes often and reads what is due: six hours after the last time, or what was not finished. LENGTH: how many days back. STEP: how many of
   them Instagram is asked for in one turn. KEPT: so long Meta keeps the numbers of a post. MONTH: so often an old post is looked at again. */
const DAY = 864e5, LIMIT = 115000, BREAK = 10 * 6e4, DUE = 5.5 * 36e5, AGAIN = 20 * 6e4, LENGTH = 729, STEP = 150, KEPT = 730 * 864e5, MONTH = 30 * 864e5, REFUSED = [403, { ok: false, error: 'Not allowed' }], WRONG = [400, { ok: false, error: 'Something is missing. Reload the page and try again.' }];
const eq = v => 'eq.' + v, str = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max, plain = msg => Object.assign(new Error(msg), { plain: true });

export function makeDoor({ env, fetch, now = Date.now, later = p => { const r = globalThis.EdgeRuntime; if (r) r.waitUntil(p); return p; } }) {
  const { ask, all, rpc, who } = makeRest({ url: env.SUPABASE_URL, key: databaseKey(env), fetch }), id = (env.META_APP_ID || '').trim(), secret = (env.META_APP_SECRET || '').trim(), ready = !!(id && secret);
  const meta = () => makeMeta({ id, secret, config: (env.META_CONFIG_ID || '').trim(), fetch }), upsert = (table, on, rows) => rows.length ? ask('POST', table, { on_conflict: on }, rows, 'resolution=merge-duplicates,return=minimal') : null, stamp = () => new Date(now()).toISOString();
  const doorOf = async email => (await ask('GET', 'sm_social_doors', { select: 'token,name,until', email: eq(email) }))[0] || null, tell = (account, patch) => ask('PATCH', 'sm_social_accounts', { id: eq(account) }, patch, 'return=minimal'), note = (account, patch) => ask('PATCH', 'sm_social_accounts', { id: eq(account), state: 'neq.off' }, patch, 'return=minimal');
  /* Organic and all belong together: when one comes anew, the other of before is not of the same moment. */
  const fresh = (was, n) => { const { organic, all: every, mixed, ...rest } = was || {}; return 'organic' in n || 'all' in n ? { ...rest, ...n } : { ...(was || {}), ...n }; }, counted = n => !!n && ('all' in n || 'organic' in n);

  /* ---------- reading ---------- */
  /* Everything of one account, however much: the database gives a thousand lines an answer. */
  async function ofAccount(table, select, account) { const out = []; for (let last = null; ;) { const l = await ask('GET', table, { select, account: eq(account), order: 'id.asc', limit: '1000', ...(last === null ? {} : { id: 'gt.' + last }) }); out.push(...l); if (!l.length) return out; last = l[l.length - 1].id; } }
  /* So many at a time, and none is begun once the time is up. */
  async function each(list, many, over, f) { const q = [...list]; await Promise.all(Array.from({ length: many }, async () => { while (q.length && !over()) await f(q.shift()); })); return q.length; }
  /* share: so much time this account has. As long as posts are without numbers, its days take only a good half of it, so that both come in the first run. */
  async function readAccount(m, a, token, over, share) {
    const half = now() + share * .6;
    const had = new Map((await ofAccount('sm_social_posts', 'id,account,kind,numbers,read_at,gone,posted_at', a.id)).map(p => [p.id, p]));
    /* The first time everything there is, after that ninety days, or back to the last time when that is longer ago: what is older hardly moves any more. */
    const since = a.listed_at ? Math.min(now() - 90 * DAY, Date.parse(a.read_at || a.listed_at) - DAY) : 0, is = await m.followers(a.id, token); let shut = '', said = '';
    /* The list of posts may be shut while the totals are open, and the other way round: what can be read is read. */
    const posts = await m.posts(a.id, token, since, over).catch(e => { if (!e.shut) throw e; shut = e.message; said = e.said; return []; }), whole = !over() && !shut, here = new Set(posts.map(p => p.id));
    await note(a.id, { note: '',  ...(is.name ? { name: is.name } : {}), ...(is.handle ? { handle: is.handle } : {}), ...(is.picture ? { picture: is.picture } : {}) });
    for (let i = 0; i < posts.length; i += 100) await upsert('sm_social_posts', 'id', posts.slice(i, i + 100).map(p => ({ ...p, gone: false, numbers: { ...((had.get(p.id) || {}).numbers || {}), ...p.numbers } })));
    if (whole && !a.listed_at) await note(a.id, { listed_at: stamp() });
    /* The days as Meta counts them, half a year back, the newest first. A day is read until it was read three days after it ended: Meta needs up to two for its
       count. After that it stands, whatever was said; only one without its total is tried again after a week. A Page tells many days at once, Instagram one. */
    const rows = new Map((await ofAccount('sm_social_days', 'id,day,numbers,read_at', a.id)).map(d => [String(d.day).slice(0, 10), d])), known = new Map([...rows].map(([d, r]) => [d, r.numbers])), today = metaDay(now());
    const due = d => { const r = rows.get(d), t = r && r.read_at ? Date.parse(r.read_at) : 0; return !t || t < dayStart(addDays(d, 4)) || (!('all' in (r.numbers || {})) && now() - t > 7 * DAY); }, wanted = Array.from({ length: LENGTH }, (_, i) => addDays(today, -1 - i)).filter(due);
    const line = (day, numbers, more = {}) => { known.set(day, fresh(known.get(day), numbers)); return { id: a.id + ' ' + day, account: a.id, day, numbers: known.get(day), ...more }; }; let left = 0, waiting = 0; const listed = whole || a.listed_at ? new Set([...[...had.values()].filter(p => !p.gone).map(p => p.id), ...here]).size : undefined, count = is.posts ?? listed, totals = () => ({ ...(a.totals || {}), ...(count === undefined ? {} : { posts: count }), more: waiting });
    if (is.followers !== undefined) await upsert('sm_social_days', 'id', [line(today, { followers: is.followers })]);
    const bare = posts.some(p => !(had.get(p.id) || {}).read_at), enough = () => over() || (bare && now() > half);
    /* The totals may be shut while the posts are open: then the account says so, and the posts are read all the same. */
    try {
      if (a.id.startsWith('fb')) { const { days: l, since: far, rest: stop } = await m.pageDays(a.id, token, wanted.at(-1), wanted[0], enough), of = []; waiting = wanted.filter(d => d < far).length; for (let d = far; d <= wanted[0]; d = addDays(d, 1)) of.push(d); for (let i = 0; i < of.length; i += 200) await upsert('sm_social_days', 'id', of.slice(i, i + 200).map(d => line(d, l.get(d) || {}, { read_at: stamp() }))); if (stop) { await note(a.id, { totals: totals() }); throw stop; } }
      else {
        waiting = Math.max(0, wanted.length - STEP); left += await each(wanted.slice(0, STEP), 4, enough, async day => { const n = await m.igDay(a.id, token, day); await upsert('sm_social_days', 'id', [line(day, n, { read_at: stamp() })]); });
        const last = addDays(today, -1), week = addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7) - 1), month = addDays(today.slice(0, 7) + '-01', -1), older = addDays(month.slice(0, 7) + '-01', -1),
          /* For the last week and month, for thirty days, and for what each is held against. */
          ends = [[last, 7], [addDays(last, -7), 7], [last, 28], [addDays(last, -28), 28], [addDays(last, -30), 28], [week, 7], [addDays(week, -7), 7], [month, 28], [older, 28], [addDays(month.slice(0, 7) + '-01', -1), 28]].filter((x, i, l) => l.findIndex(y => y[0] === x[0] && y[1] === x[1]) === i).filter(([d, n]) => d === last || !(known.get(d) || {})['reach' + n]);
        for (const [d, n] of ends) { if (over()) { left++; break; } const v = await m.igPeople(a.id, token, d, n); if (v !== undefined) await upsert('sm_social_days', 'id', [line(d, { ['reach' + n]: v })]); }
      }
    } catch (e) { if (!e.shut) throw e; shut = e.message; said = e.said; }
    /* more: so many older days are still to be read; then the next turn comes soon. */
    await note(a.id, { totals: totals() });
    const some = [...known.values()].some(counted);
    if (!some && !shut) await note(a.id, { note: a.id.startsWith('fb') ? 'Meta gives no totals for this Page. It needs 100 likes for that.' : 'Meta gives no totals for this account yet.' });
    /* The numbers of each post, those that waited longest first; those a run before listed and did not get
       to; and a few of the old ones, so that what they add up to stays true. Of what is older than two years Meta says nothing any more. */
    const kept = p => now() - Date.parse(p.posted_at) < KEPT, rest = [...had.values()].filter(p => !p.gone && !here.has(p.id) && kept(p)).map(p => ({ ...p, numbers: {} })), late = [...rest.filter(p => !p.read_at), ...rest.filter(p => p.read_at && now() - Date.parse(p.read_at) > MONTH).sort((x, y) => x.read_at < y.read_at ? -1 : 1).slice(0, 80)];
    const wait = p => { const h = had.get(p.id); return h && h.read_at ? Date.parse(h.read_at) : 0; };
    left += await each([...posts.filter(kept), ...late].sort((x, y) => wait(x) - wait(y)), 5, over, async p => {
      let n; try { n = await m.numbers(p, token); } catch (e) { if (e.again || e.away) throw e; if (e.shut) shut = e.message; return; }
      await ask('PATCH', 'sm_social_posts', { id: eq(p.id) }, { numbers: fresh({ ...((had.get(p.id) || {}).numbers || {}), ...p.numbers }, n), read_at: stamp() }, 'return=minimal');
    });
    if (shut) await note(a.id, { note: shut });
    /* Not in the list although it should be: only Meta itself can say that it is gone. */
    if (said && !whole) throw new MetaError(shut, { shut: true, said }); if (!whole) return; left += await each([...had.values()].filter(p => !p.gone && !here.has(p.id) && Date.parse(p.posted_at) >= since), 3, over, async p => { if (!await m.there(p.id, token)) await ask('PATCH', 'sm_social_posts', { id: eq(p.id) }, { gone: true }, 'return=minimal'); });
    if (!left) await note(a.id, { state: 'ok', read_at: stamp() });
  }
  /* due: which accounts have their turn now. One that was connected meanwhile is found as well, because the list is read anew after each. */
  const timed = a => a.read_at && !(a.totals || {}).more && now() - Date.parse(a.read_at) < DUE ? false : !a.tried_at || now() - Date.parse(a.tried_at) > AGAIN, asked = a => !a.tried_at || now() - Date.parse(a.tried_at) > BREAK;
  const brandsNow = async () => { const [set] = await ask('GET', 'sm_meta', { select: 'value', key: 'eq.settings' }); return (set && set.value && set.value.brands) || []; };
  /* The accounts of a project that is not worked on for now keep everything, and are left alone until it is. */
  const live = async () => { const [l, brands] = await Promise.all([all('sm_social_accounts', 'id'), brandsNow()]), rest = new Set(brands.filter(b => b.off).map(b => b.id)); return l.filter(a => a.state !== 'off' && !rest.has(a.brand)); };
  async function run(due) {
    if (!ready || !(await live()).some(due)) return { ok: true, off: true }; if ((await rpc('sm_social_lock')) !== true) return { ok: true, busy: true };
    const began = now(), over = () => now() - began > LIMIT, wrong = [], m = meta(), done = new Set();
    try {
      while (!over()) {
        /* Whoever waited longest for a turn comes first, and the time that is left is shared by all who wait: a big one does not keep the others waiting. */
        const wait = (await live()).filter(x => !done.has(x.id) && due(x)), [a] = wait.sort((x, y) => String(x.tried_at || '') < String(y.tried_at || '') ? -1 : 1); if (!a) break; done.add(a.id); const key = async () => ((await ask('GET', 'sm_social_keys', { select: 'token', account: eq(a.id) }))[0] || {}).token, token = await key(); if (!token) continue; await note(a.id, { tried_at: stamp() });
        /* One account that goes wrong does not stop the others. */
        const share = Math.max(0, began + LIMIT - now()) / wait.length, end = now() + share; try { await readAccount(m, a, token, () => now() > end, share); } catch (e) { if (e.again) { if (await key() === token) await note(a.id, { state: 'again', note: e.message }); } else { wrong.push(a.name + ': ' + (e.said || e.message)); if (!e.away) await note(a.id, { note: e.shut ? e.message : 'Schedule could not read this account. It tries again by itself.' }); } }
      }
    } catch (e) { wrong.push(e.message); } finally { await rpc('sm_social_unlock', { p_error: wrong.join('; ').slice(0, 500) }); }
    return { ok: !wrong.length, ...(wrong.length ? { error: wrong[0] } : {}) };
  }

  /* ---------- what the page may ask ---------- */
  async function mine(email) {
    const door = await doorOf(email); if (!door) throw plain('Connect Meta first.');
    try { return await meta().accounts(door.token); } catch (e) { if (e.again) { await ask('DELETE', 'sm_social_doors', { email: eq(email) }); throw plain(e.message); } throw e; }
  }
  const back = (v, origin) => { try { const u = new URL(v); return u.origin === origin && !u.search && !u.hash ? u.href : ''; } catch { return ''; } };
  const DO = {
    state: async ({ email, role }) => ({ ok: true, ready, door: role === 'admin' && ready ? ((await doorOf(email)) || { name: '' }).name : '' }),
    start: ({ body, origin }) => { const to = back(body.back, origin); return ready && to && str(body.state, 16, 100) ? { ok: true, url: meta().dialog(to, body.state) } : null; },
    async finish({ body, email, origin }) {
      const to = back(body.back, origin); if (!ready || !to || !str(body.code, 4, 2000)) return null; let d; try { d = await meta().enter(body.code, to); } catch (e) { if (e.away) throw e; throw plain('Meta was not connected. Try again.'); }
      await upsert('sm_social_doors', 'email', [{ email, token: d.token, name: d.name, until: d.until, made_at: stamp() }]); return { ok: true, ready, door: d.name };
    },
    /* What this person manages, and which project each belongs to already. */
    async accounts({ email }) { const [l, have] = await Promise.all([mine(email), all('sm_social_accounts', 'id')]), of = new Map(have.filter(a => a.state !== 'off').map(a => [a.id, a.brand])); return { ok: true, accounts: l.map(({ token, ...a }) => ({ ...a, brand: of.get(a.id) || '' })) }; },
    async connect({ body, email }) {
      const ids = body.ids; if (!str(body.brand, 1, 60) || !Array.isArray(ids) || !ids.length || ids.length > 20 || !ids.every(x => str(x, 4, 90))) return null;
      const [brands, l, have] = await Promise.all([brandsNow(), mine(email), all('sm_social_accounts', 'id')]), to = brands.find(b => b.id === body.brand); if (!to) throw plain('Save the project first, then connect its accounts.'); if (to.off) throw plain('This project is inactive. Make it active first, then connect its accounts.');
      const pick = ids.map(i => l.find(a => a.id === i)); if (pick.some(a => !a)) throw plain('You do not manage that account any more. Look again.');
      const other = have.find(a => ids.includes(a.id) && a.state !== 'off' && a.brand !== body.brand); if (other) throw plain('That belongs to another project. Take it off there first.');
      const was = new Map(have.filter(a => a.state !== 'off').map(a => [a.id, a])), kept = (i, k) => (was.get(i) || {})[k] || null;
      await upsert('sm_social_accounts', 'id', pick.map(({ token, ...a }) => ({ ...a, brand: body.brand, state: 'ok', note: '', tried_at: null, read_at: kept(a.id, 'read_at'), listed_at: kept(a.id, 'listed_at') }))); await upsert('sm_social_keys', 'account', pick.map(a => ({ account: a.id, token: a.token, email, made_at: stamp() })));
      later(run(asked).catch(() => {})); return { ok: true };
    },
    /* The key goes at once; what was read stays. */
    async disconnect({ body }) { if (!str(body.id, 4, 90)) return null; await ask('DELETE', 'sm_social_keys', { account: eq(body.id) }); await tell(body.id, { state: 'off', note: '' }); return { ok: true }; },
    async refresh() { if (!(await live()).some(asked)) throw plain('This was read a few minutes ago. Meta counts slowly, so try again later.'); later(run(asked).catch(() => {})); return { ok: true, started: true }; },
  };

  return doorway(async req => {
    const word = req.headers.get('x-cron-key'), body = await req.json().catch(() => null) || {}, a = String(body.action || '');
    if (word !== null) { if (!word || (await rpc('sm_social_cron_ok', { key: word })) !== true) return [401, { ok: false, error: 'Not allowed' }]; if (a !== 'run') return REFUSED; later(run(timed).catch(() => {})); return [200, { ok: true, started: true }]; }
    const me = await who(tokenOf(req)); if (!me) return [401, { ok: false, error: 'Sign in first' }]; if (!me.role) return REFUSED; if (!Object.hasOwn(DO, a)) return WRONG; if (a !== 'state' && me.role !== 'admin') return REFUSED;
    try { const r = await DO[a]({ body, email: me.email, role: me.role, origin: req.headers.get('Origin') }); return r ? [200, r] : WRONG; }
    catch (e) { if (!e.plain && !(e instanceof MetaError)) throw e; return [200, { ok: false, error: e.message }]; }
  });
}
