/* Reading Facebook Pages and Instagram accounts at Meta. Only looks: nothing is ever posted, changed or deleted there.
   What Meta does not say is left out, so that the page can show a dash and not a zero.
   Instagram counts in "views" what nobody paid for, on Instagram only. Its "total_views" has the ads in it, but also the plays on Facebook of what was
   shared there, so those are taken out again. Facebook tells its views apart with the breakdown is_from_ads. */
const VERSION = 'v27.0', API = `https://graph.facebook.com/${VERSION}`, DAY = 864e5;
/* business_management: without it Meta leaves out the Pages that belong to a business portfolio. Nothing here uses what else it allows. */
export const SCOPES = ['pages_show_list', 'pages_read_engagement', 'read_insights', 'instagram_basic', 'instagram_manage_insights', 'business_management'];
/* again: Meta does not let us in any more. none: that post or page is not there. what: it does not know something we asked for. */
export class MetaError extends Error { constructor(msg, o = {}) { super(msg); Object.assign(this, o); } }

const num = v => typeof v === 'number' && Number.isFinite(v) ? v : undefined, tidy = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const iso = s => { const t = Date.parse(String(s || '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); return Number.isNaN(t) ? '' : new Date(t).toISOString(); };
/* Never through the middle of a sign: the database refuses half an emoji, and everything that came with it. */
const cut = s => Array.from(String(s || '').replace(/\u0000/g, '')).slice(0, 1000).join('').toWellFormed();
/* Meta's day is the day in California, for Pages and for Instagram: that is how Business Suite shows it. dayStart: the moment it begins, in summer an hour earlier. */
const LA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
export const metaDay = ms => LA.format(new Date(ms)), addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const dayStart = d => { const t = Date.parse(d + 'T07:00:00Z'); return metaDay(t) === d ? t : t + 36e5; };
/* The last second of a day. Instagram counts the whole day that "until" falls into, so the first second of the next one would bring that day along. */
const lastOf = d => String(dayStart(addDays(d, 1)) / 1000 - 1);
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');

/* The number of one metric, whichever way Meta writes it: total_value, or the last of values. */
export function plainOf(m) { if (!m) return undefined; const t = m.total_value && num(m.total_value.value); if (t !== undefined && t !== null) return t; const v = (m.values || []).at(-1); return v ? num(v.value) : undefined; }
/* A metric that comes as a list by kind, { like: 5, comment: 3 }. null: it was not told. */
const kindsOf = m => { const v = ((m && m.values) || []).at(-1), o = v ? v.value : m && m.total_value && m.total_value.value; return o && typeof o === 'object' && !Array.isArray(o) ? o : null; };
/* A metric told apart by is_from_ads. Meta's guide does not say how it writes the two halves, so every way it uses elsewhere is understood.
   What is not understood gives null, and then nothing is claimed about ads. */
export function halvesOf(m) {
  const says = k => { const s = String(k).toLowerCase(); return ['1', 'true', 'yes', 'is_from_ads', 'from_ads', 'ads', 'paid'].includes(s) ? 'paid' : ['0', 'false', 'no', 'not_from_ads', 'organic'].includes(s) ? 'organic' : ''; }, out = {}; let bad = false;
  const put = (k, v) => { const w = says(k); if (!w || num(v) === undefined) bad = true; else out[w] = (out[w] || 0) + v; };
  ((m && m.total_value && m.total_value.breakdowns) || []).forEach(b => (b.results || []).forEach(r => put((r.dimension_values || [])[0], r.value)));
  if (!Object.keys(out).length) ((m && m.values) || []).forEach(v => { if (v.value && typeof v.value === 'object') Object.entries(v.value).forEach(([k, x]) => put(k, x)); else if ('is_from_ads' in v) put(v.is_from_ads, v.value); });
  return bad || !Object.keys(out).length ? null : { organic: out.organic || 0, all: (out.organic || 0) + (out.paid || 0) };
}

/* What is asked about the posts of a Page, and with less each time Meta wants a permission for it that Schedule does not ask people for: even the number of comments counts
   as reading what visitors wrote (pages_read_user_content, which could also delete it). The numbers that are missing then come from the insights of the post. */
const POST = 'id,message,created_time,permalink_url,full_picture', FACES = ',reactions.limit(0).summary(total_count)', KINDS = ',attachments{media_type},shares', LESS = [POST + KINDS + FACES + ',comments.limit(0).summary(total_count)', POST + KINDS + FACES, POST + KINDS, POST];

export function makeMeta({ id, secret, config = '', fetch }) {
  const seal = async token => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(token))); }, seals = new Map();
  async function get(path, params, token) {
    const u = new URL(path.startsWith('https://') ? path : API + path); Object.entries(params || {}).forEach(([k, v]) => u.searchParams.set(k, v));
    if (u.origin !== 'https://graph.facebook.com') throw new MetaError('Meta gave an address of somebody else');
    if (token) { if (!seals.has(token)) seals.set(token, await seal(token)); u.searchParams.set('appsecret_proof', seals.get(token)); u.searchParams.delete('access_token'); }
    let res; try { res = await fetch(u.href, { headers: token ? { Authorization: 'Bearer ' + token } : {}, signal: AbortSignal.timeout(20000) }); } catch { throw new MetaError('Meta did not answer. Try again in a moment.', { away: true }); }
    const d = await res.json().catch(() => ({})), e = d.error; if (res.ok && !e) return d; const code = Number(e && e.code), sub = Number(e && e.error_subcode), said = String((e && e.message) || 'error ' + res.status).slice(0, 200);
    if (code === 190 || code === 102) throw new MetaError('Meta does not let Schedule in any more. Connect it again.', { again: true });
    if (code === 100 && sub === 33) throw new MetaError(said, { none: true }); if ([4, 17, 32, 613, 80001, 80002].includes(code)) throw new MetaError('Meta asks for a break. It goes on by itself later.', { away: true, busy: true, said: `Meta asks for a break (${code}: ${said})` });
    if (code === 10 || (code >= 200 && code < 300)) throw new MetaError('Meta does not allow this account to be read. Connect it again and agree to everything it asks for.', { shut: true, said });
    throw new MetaError('Meta said: ' + said, { what: code === 100, away: res.status >= 500 || code === 1 || code === 2 });
  }
  /* Page after page, until enough says stop. */
  async function list(path, params, token, enough = () => false) { const out = []; let d = await get(path, params, token); for (let i = 0; i < 120; i++) { out.push(...(d.data || [])); const next = d.paging && d.paging.next; if (!next || !(d.data || []).length || enough(out)) break; d = await get(next, null, token); } return out; }

  /* Several metrics in one question. One that Meta refuses spoils the whole answer, so then each is asked for alone. Refused can mean this one post
     or Page only. So a metric is left out for the rest of the run when it was refused three times and never came, for this kind of post of this account. */
  const refused = new Map(), NEVER = -Infinity;
  async function insights(path, metrics, params, token, kind) {
    const want = metrics.filter(m => (refused.get(kind + ' ' + m) || 0) < 3), out = {}; if (!want.length) return out; const take = d => (d.data || []).forEach(m => { out[m.name] = m; refused.set(kind + ' ' + m.name, NEVER); });
    try { take(await get(path, { metric: want.join(','), ...params }, token)); } catch (e) {
      if (!e.what) throw e; for (const m of want) try { take(await get(path, { metric: m, ...params }, token)); } catch (x) { if (!x.what) throw x; const k = kind + ' ' + m; refused.set(k, (refused.get(k) || 0) + 1); }
    } return out;
  }

  return {
    /* ---------- letting us in ---------- */
    dialog: (back, state) => `https://www.facebook.com/${VERSION}/dialog/oauth?` + new URLSearchParams({ client_id: id, redirect_uri: back, state, response_type: 'code', ...(config ? { config_id: config } : { scope: SCOPES.join(',') }) }),
    /* The code becomes a key that lasts about sixty days. The keys of the Pages that come out of it have no end. */
    async enter(code, back) {
      const first = await get('/oauth/access_token', { client_id: id, client_secret: secret, redirect_uri: back, code }), long = await get('/oauth/access_token', { grant_type: 'fb_exchange_token', client_id: id, client_secret: secret, fb_exchange_token: first.access_token }), me = await get('/me', { fields: 'name' }, long.access_token);
      return { token: long.access_token, name: me.name || '', until: long.expires_in ? new Date(Date.now() + long.expires_in * 1000).toISOString() : null };
    },
    /* Every Page the person manages, and the Instagram account that hangs on it. */
    async accounts(token) {
      const l = await list('/me/accounts', { fields: 'id,name,link,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}', limit: '100' }, token);
      return l.filter(p => p.access_token).flatMap(p => { const ig = p.instagram_business_account; return [{ id: 'fb:' + p.id, platform: 'fb', name: p.name || '', handle: '', url: p.link || 'https://www.facebook.com/' + p.id, picture: (p.picture && p.picture.data && p.picture.data.url) || '', token: p.access_token },
        ...(ig ? [{ id: 'ig:' + ig.id, platform: 'ig', name: ig.name || ig.username || '', handle: ig.username || '', url: 'https://www.instagram.com/' + (ig.username || ''), picture: ig.profile_picture_url || '', token: p.access_token }] : [])]; });
    },

    /* ---------- posts ---------- */
    /* over: the time is up, then what came so far is given. */
    async posts(account, token, since, over = () => false) { /* A list that grows while it is read names a post twice. */ return [...new Map((await this.listed(account, token, since, over)).map(p => [p.id, p])).values()]; },
    async listed(account, token, since, over) {
      const [platform, own] = account.split(':'), old = l => { if (over()) return true; const x = l.at(-1); return !!x && Date.parse(iso(x.timestamp || x.created_time)) < since; };
      if (platform === 'ig') return (await list(`/${own}/media`, { fields: 'id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count', limit: '100' }, token, old)).filter(m => m.media_product_type !== 'STORY' && Date.parse(iso(m.timestamp)) >= since)
        .map(m => ({ id: 'ig:' + m.id, account, kind: m.media_product_type === 'REELS' ? 'reel' : m.media_type === 'VIDEO' ? 'video' : m.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : 'single', text: cut(m.caption), url: m.permalink || '', thumb: m.thumbnail_url || (m.media_type === 'VIDEO' ? '' : m.media_url || ''), posted_at: iso(m.timestamp), numbers: tidy({ likes: num(m.like_count), comments: num(m.comments_count) }) }));
      let l; for (const [i, fields] of LESS.entries()) try { l = await list(`/${own}/published_posts`, { fields, limit: '100' }, token, old); break; } catch (e) { if (!e.shut || i === LESS.length - 1) throw e; }
      return l.filter(p => Date.parse(iso(p.created_time)) >= since)
        .map(p => { const type = String((((p.attachments || {}).data || [])[0] || {}).media_type || ''), url = p.permalink_url || ''; return { id: 'fb:' + p.id, account, kind: /\/reel\//.test(url) ? 'reel' : /video/.test(type) ? 'video' : type === 'album' ? 'carousel' : 'single', text: cut(p.message), url, thumb: p.full_picture || '', posted_at: iso(p.created_time), numbers: tidy({ likes: num(((p.reactions || {}).summary || {}).total_count), comments: num(((p.comments || {}).summary || {}).total_count), shares: num((p.shares || {}).count) }) }; });
    },
    async numbers(post, token) {
      const [platform, own] = [post.id.slice(0, 2), post.id.slice(3)];
      if (platform === 'ig') {
        const m = await insights(`/${own}/insights`, ['views', 'total_views', 'reach', 'saved', 'shares', 'total_interactions', ...(post.kind === 'reel' ? ['ig_reels_avg_watch_time', 'ig_reels_video_view_total_time'] : [])], {}, token, post.account + ' ' + post.kind), w = plainOf(m.ig_reels_avg_watch_time), all = plainOf(m.ig_reels_video_view_total_time);
        /* Asked for alone and every time: Meta refuses it for whatever was not shared to Facebook, and that says nothing about the next one. */
        let total = plainOf(m.total_views), mixed; const organic = plainOf(m.views); if (total !== undefined && total > (organic || 0)) { let there = 0; try { there = plainOf(((await get(`/${own}/insights`, { metric: 'facebook_views' }, token)).data || [])[0]) || 0; } catch (e) { if (e.again || e.busy) throw e; if (!e.what || !/shared|facebook/i.test(e.message)) mixed = 1; } total = Math.max(organic || 0, total - there); if (total <= (organic || 0)) mixed = undefined; }
        return tidy({ organic, all: total, mixed, reach: plainOf(m.reach), saves: plainOf(m.saved), shares: plainOf(m.shares), interactions: plainOf(m.total_interactions), watch: w === undefined ? undefined : Math.round(w / 100) / 10, watched: all === undefined ? undefined : Math.round(all / 1000) });
      }
      const told = post.numbers || {}, extra = [...(told.comments === undefined ? ['post_activity_by_action_type'] : []), ...(told.likes === undefined ? ['post_reactions_by_type_total'] : [])], h = await insights(`/${own}/insights`, ['post_media_view'], { breakdown: 'is_from_ads', period: 'lifetime' }, token, post.account + ' split'), split = halvesOf(h.post_media_view), m = await insights(`/${own}/insights`, [...(split ? [] : ['post_media_view']), 'post_total_media_view_unique', 'post_clicks', ...extra, ...(!/reel|video/.test(post.kind) ? [] : ['post_video_avg_time_watched', 'post_video_view_time'])], { period: 'lifetime' }, token, post.account + ' ' + post.kind);
      const w = plainOf(m.post_video_avg_time_watched), all = plainOf(m.post_video_view_time);
      const acts = kindsOf(m.post_activity_by_action_type), faces = kindsOf(m.post_reactions_by_type_total);
      return tidy({ ...(split || { all: plainOf(m.post_media_view) }), comments: acts ? num(acts.comment) || 0 : undefined, likes: faces ? Object.values(faces).reduce((a, v) => a + (num(v) || 0), 0) : undefined, reach: plainOf(m.post_total_media_view_unique), clicks: plainOf(m.post_clicks), watch: w ? Math.round(w / 100) / 10 : undefined, watched: all ? Math.round(all / 1000) : undefined });
    },
    /* Is a post that is not in the list any more really gone? */
    async there(id, token) { try { await get('/' + id.slice(3), { fields: 'id' }, token); return true; } catch (e) { if (e.none) return false; throw e; } },

    /* ---------- the account, day by day ---------- */
    async followers(account, token) { const [p, own] = account.split(':'), d = await get('/' + own, { fields: p === 'ig' ? 'followers_count,media_count,username,name,profile_picture_url' : 'followers_count,name,picture{url}' }, token); /* How many posts a Page has it does not say: the number it gives beside its list was 25 for one with 180. */
      return { posts: num(d.media_count), followers: num(d.followers_count), name: d.name || d.username || '', handle: d.username || '', picture: d.profile_picture_url || (d.picture && d.picture.data && d.picture.data.url) || '' }; },
    /* What a Page did on each of its days, from first to last, in few questions: a list of values, each with the moment its day ended. Interactions, seconds
       watched and followers come along; reach7 and reach28 are people counted once over that many days up to and with the day.
       The newest first; since: so far back it came before the time was up. rest: Meta asked for a break, so the days before that wait.
       Interactions are the reactions of each day. What Meta calls engagements has every click in it, twenty times what Business Suite shows; comments and shares by day it does not tell. */
    async pageDays(account, token, first, last, over = () => false) {
      const own = account.split(':')[1], out = new Map(), put = (day, n) => { const t = tidy(n); if (Object.keys(t).length) out.set(day, { ...(out.get(day) || {}), ...t }); }, ended = v => { const t = Date.parse(iso(v.end_time)); return Number.isNaN(t) ? '' : new Date(t - DAY / 2).toISOString().slice(0, 10); };
      let since = addDays(last, 1), rest = null; for (let b = last; b >= first && !over(); b = addDays(b, -85)) try {
        const a = [addDays(b, -84), first].sort()[1], span = { since: String(dayStart(a) / 1000), until: String(dayStart(addDays(b, 1)) / 1000 + 3600) }, ask = (metrics, period, more = {}) => insights(`/${own}/insights`, metrics, { period, ...more, ...span }, token, account + ' ' + period + (more.breakdown ? ' split' : '')), each = (m, k, f = x => x) => ((m && m.values) || []).forEach(v => { const d = ended(v); if (d >= a && d <= b && num(v.value) !== undefined) put(d, { [k]: f(v.value) }); });
        const h = (await ask(['page_media_view'], 'day', { breakdown: 'is_from_ads' })).page_media_view, by = new Map(); ((h && h.values) || []).forEach(v => { const d = ended(v); if (d >= a && d <= b) by.set(d, [...(by.get(d) || []), v]); }); by.forEach((l, d) => put(d, halvesOf({ values: l }) || {}));
        /* Told as one sum for the whole stretch: then the last weeks are asked day by day. */
        if (h && h.total_value) for (let d = b; d >= a && d > addDays(last, -60); d = addDays(d, -1)) put(d, halvesOf((await insights(`/${own}/insights`, ['page_media_view'], { period: 'day', breakdown: 'is_from_ads', since: String(dayStart(d) / 1000), until: String(dayStart(addDays(d, 1)) / 1000) }, token, account + ' one split')).page_media_view) || {});
        const m = await ask(['page_media_view', 'page_total_media_view_unique', 'page_actions_post_reactions_total', 'page_video_view_time', 'page_follows'], 'day'); ((m.page_media_view && m.page_media_view.values) || []).forEach(v => { const d = ended(v); if (d >= a && d <= b && !('all' in (out.get(d) || {})) && num(v.value) !== undefined) put(d, { all: v.value }); });
        each(m.page_total_media_view_unique, 'reach'); ((m.page_actions_post_reactions_total && m.page_actions_post_reactions_total.values) || []).forEach(v => { const d = ended(v); if (d >= a && d <= b) put(d, { interactions: Object.values(v.value && typeof v.value === 'object' ? v.value : {}).reduce((t, x) => t + (num(x) || 0), 0) }); }); each(m.page_video_view_time, 'watched', x => Math.round(x / 1000)); each(m.page_follows, 'followers');
        each((await ask(['page_total_media_view_unique'], 'week')).page_total_media_view_unique, 'reach7'); each((await ask(['page_total_media_view_unique'], 'days_28')).page_total_media_view_unique, 'reach28');
        since = a;
      } catch (e) { if (!e.busy) throw e; rest = e; break; }
      return { days: out, since, rest };
    },
    /* Instagram tells one stretch at a time. */
    async igDay(account, token, day) { const m = await insights(`/${account.split(':')[1]}/insights`, ['views', 'total_views', 'reach', 'total_interactions'], { period: 'day', metric_type: 'total_value', since: String(dayStart(day) / 1000), until: lastOf(day) }, token, account + ' day'), rest = { reach: plainOf(m.reach), interactions: plainOf(m.total_interactions) };
      /* Told apart by what was shown, with ads by their name, where Meta does that. Else there is only the sum that has plays on Facebook in it: mixed. */
      const by = await insights(`/${account.split(':')[1]}/insights`, ['views'], { period: 'day', metric_type: 'total_value', breakdown: 'media_product_type', since: String(dayStart(day) / 1000), until: lastOf(day) }, token, account + ' day by'), l = (((by.views || {}).total_value || {}).breakdowns || []).flatMap(b => b.results || []), paid = l.filter(r => (r.dimension_values || [])[0] === 'AD'), sum = x => x.reduce((a, r) => a + (num(r.value) || 0), 0);
      if (l.length) return tidy({ organic: sum(l) - sum(paid), all: sum(l), ...rest }); const organic = plainOf(m.views), all = plainOf(m.total_views); return tidy({ organic, all, ...(organic !== undefined && all > organic ? { mixed: 1 } : {}), ...rest }); },
    async igPeople(account, token, last, n) { const m = await insights(`/${account.split(':')[1]}/insights`, ['reach'], { period: 'day', metric_type: 'total_value', since: String(dayStart(addDays(last, 1 - n)) / 1000), until: lastOf(last) }, token, account + ' people ' + n); return plainOf(m.reach); },
  };
}
