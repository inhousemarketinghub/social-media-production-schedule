/* A stand-in for Meta's Graph API: one person who manages Pages, some with an Instagram account. It answers the way Meta's guide says:
   an error has a code, a list has pages, a metric it does not know spoils the whole answer. split: how it writes the two halves of the views. */
export function fakeMeta({ split = 'values' } = {}) {
  const m = { calls: [], fail: null, dead: new Set(), split, unknown: new Set(), small: new Set(), shy: new Set(), shut: new Set(), codes: { good: 'u1' }, pages: [], ig: {}, posts: {}, media: {}, gone: new Set(), size: 2 };
  const no = (code, message, sub, status = 400) => Response.json({ error: { code, message, error_subcode: sub } }, { status });
  m.page = (id, name, ig) => { m.pages.push({ id, name, link: 'https://fb.test/' + id, access_token: 'page:' + id, picture: { data: { url: 'https://pic.test/' + id } }, ...(ig ? { instagram_business_account: { id: ig, username: 'u' + ig, name: name + ' IG', profile_picture_url: 'https://pic.test/' + ig } } : {}) }); m.posts[id] = []; if (ig) m.media[ig] = []; };
  const paged = (u, l) => { const at = Number(u.searchParams.get('after') || 0), next = at + m.size; const n = new URL(u); n.searchParams.set('after', next); n.searchParams.set('access_token', 'leaked'); return Response.json({ data: l.slice(at, next), paging: next < l.length ? { next: n.href } : {} }); };
  m.fetch = async (url, init = {}) => {
    const u = new URL(url), path = u.pathname.replace(/^\/v[\d.]+/, ''), q = u.searchParams, token = ((init.headers || {}).Authorization || '').slice(7); m.calls.push({ path, q: Object.fromEntries(q), token }); const f = m.fail && m.fail(path, q); if (f) { if (f instanceof Response) return f; throw f; }
    if (path === '/oauth/access_token') { if (q.get('client_secret') !== 'shh') return no(1, 'bad secret'); if (q.get('grant_type')) return Response.json({ access_token: 'long:' + q.get('fb_exchange_token'), expires_in: 5184000 }); const w = m.codes[q.get('code')]; return w ? Response.json({ access_token: w }) : no(100, 'This authorization code has been used.'); }
    if (!token) return no(104, 'no token'); if (!q.get('appsecret_proof')) return no(100, 'API calls from the server require an appsecret_proof argument'); if (m.dead.has(token)) return no(190, 'Session has expired', 463, 401);
    if (path === '/me') return Response.json({ id: '1', name: 'Mei Tan' }); if (path === '/me/accounts') return paged(u, m.pages);
    const [, id, edge] = path.split('/'), metric = (q.get('metric') || '').split(','), post = Object.values(m.posts).flat().concat(Object.values(m.media).flat()).find(p => p.id === id);
    if (edge === 'published_posts') return paged(u, m.posts[id] || []); if (edge === 'media') return paged(u, m.media[id] || []);
    if (!edge) { if (m.gone.has(id)) return no(100, `Object with ID '${id}' does not exist`, 33); if (post) return Response.json({ id }); return Response.json({ followers_count: 1200, name: 'Name ' + id, username: 'u' + id }); }
    if (metric.some(x => m.unknown.has(x))) return no(100, '(#100) metric is not valid'); if (m.small.has(id)) return no(100, 'not enough likes'); if (m.shy.has(id)) return no(100, 'Media posted before business account conversion'); if (m.shut.has(id)) return no(10, 'Not enough permission');
    if (!post && !q.get('metric_type')) { /* a Page: a list of days, each with the moment it ended, eight in the morning UTC */
      const P = { page_media_view: { 0: 10, 1: 4 }, page_total_media_view_unique: { day: 7, week: 30, days_28: 90 }[q.get('period')], page_post_engagements: 3, page_video_view_time: 61000, page_follows: 500, ...(m.day || {}) }, ends = []; for (let t = Math.ceil((+q.get('since') - 28800 + 1) / 86400) * 86400 + 28800; t <= +q.get('until'); t += 86400) ends.push(new Date(t * 1000).toISOString().replace('.000Z', '+0000'));
      return Response.json({ data: metric.filter(x => P[x] !== undefined).map(name => { const v = P[name]; if (typeof v !== 'object') return { name, period: q.get('period'), values: ends.map(end_time => ({ value: v, end_time })) }; if (!q.get('breakdown')) return { name, values: ends.map(end_time => ({ value: v[0] + v[1], end_time })) };
        if (m.split === 'total') return { name, total_value: { breakdowns: [{ dimension_keys: ['is_from_ads'], results: [{ dimension_values: ['0'], value: v[0] * ends.length }, { dimension_values: ['1'], value: v[1] * ends.length }] }] } };
        return { name, values: ends.flatMap(end_time => m.split === 'object' ? [{ value: { false: v[0], true: v[1] }, end_time }] : m.split === 'values' ? [{ value: v[0], is_from_ads: '0', end_time }, { value: v[1], is_from_ads: '1', end_time }] : [{ value: { purple: v[0], green: v[1] }, end_time }]) }; }) });
    }
    const n = post ? post.n : { views: 10, total_views: 14, reach: 8 + Math.round((q.get('until') - q.get('since')) / 86400) - 1, total_interactions: 2, page_media_view: { 0: 10, 1: 4 }, page_total_media_view_unique: 7 }, data = metric.filter(x => n[x] !== undefined).map(name => {
      const v = n[name]; if (v && typeof v === 'object') {
        if (q.get('breakdown') !== 'is_from_ads') return { name, values: [{ value: v[0] + v[1] }] };
        return m.split === 'values' ? { name, values: [{ value: v[0], is_from_ads: '0' }, { value: v[1], is_from_ads: '1' }] } : m.split === 'object' ? { name, values: [{ value: { false: v[0], true: v[1] } }] } : m.split === 'total' ? { name, total_value: { breakdowns: [{ dimension_keys: ['is_from_ads'], results: [{ dimension_values: ['0'], value: v[0] }, { dimension_values: ['1'], value: v[1] }] }] } } : { name, values: [{ value: { purple: v[0], green: v[1] } }] };
      } return q.get('metric_type') === 'total_value' ? { name, total_value: { value: v } } : { name, values: [{ value: v }] };
    }); return Response.json({ data });
  };
  return m;
}
