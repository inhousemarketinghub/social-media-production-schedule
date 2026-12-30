/* A stand-in for Google: letting somebody in, keeping them in, and one calendar for each account. It behaves as Google's own guide says:
   an id that was used stays used, a deleted event is still there as cancelled, a list of guests that is sent replaces the whole list. */
const SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned';
export function fakeGoogle() {
  const g = { codes: { good: { mail: 'Mei.Studio@gmail.com' } }, scope: 'openid email ' + SCOPE, dead: new Set(), events: new Map(), calls: [], mails: [], fail: null, id: 'cid', secret: 'csecret' };
  const token = mail => 'h.' + Buffer.from(JSON.stringify({ email: mail, email_verified: true })).toString('base64url') + '.s', no = (status, error) => Response.json({ error }, { status });
  const zoned = t => t && t.dateTime && !/(Z|[+-]\d\d:\d\d)$/.test(t.dateTime) ? { ...t, dateTime: t.dateTime + '+08:00' } : t, out = e => Response.json({ ...structuredClone(e), start: zoned(e.start), end: zoned(e.end) });
  g.fetch = async (url, init = {}) => {
    const u = new URL(url), method = init.method || 'GET', form = typeof init.body === 'string' && !init.body.startsWith('{') ? Object.fromEntries(new URLSearchParams(init.body)) : null, body = form || (init.body ? JSON.parse(init.body) : null);
    g.calls.push({ method, path: u.host + u.pathname, q: Object.fromEntries(u.searchParams), body, headers: init.headers }); const f = g.fail && g.fail(method, u.pathname); if (f) { if (f instanceof Response) return f; throw f; }
    if (u.href === 'https://oauth2.googleapis.com/revoke') { g.dead.add(body.token); return Response.json({}); }
    if (u.href === 'https://oauth2.googleapis.com/token') {
      if (body.client_id !== g.id || body.client_secret !== g.secret) return no(401, 'invalid_client');
      if (body.grant_type === 'refresh_token') return g.dead.has(body.refresh_token) || !body.refresh_token.startsWith('r:') ? no(400, 'invalid_grant') : Response.json({ access_token: 'a:' + body.refresh_token.slice(2), expires_in: 3599 });
      const c = g.codes[body.code]; if (!c) return no(400, 'invalid_grant'); delete g.codes[body.code]; g.back = body.redirect_uri; g.dead.delete('r:' + c.mail);
      return Response.json({ access_token: 'a:' + c.mail, ...(c.once ? {} : { refresh_token: 'r:' + c.mail }), scope: g.scope, id_token: token(c.mail) });
    }
    const who = (init.headers.Authorization || '').replace('Bearer a:', ''); if (!who.includes('@')) return no(401, { message: 'Invalid Credentials' });
    const m = u.pathname.match(/^\/calendar\/v3\/calendars\/primary\/events(?:\/(\w+))?$/); if (!m || u.host !== 'www.googleapis.com') return no(404, { message: 'Not Found' });
    const mail = (kind, e) => { if (u.searchParams.get('sendUpdates') === 'all') (e.attendees || []).forEach(a => g.mails.push([kind, a.email])); }, key = who + '/' + (m[1] || body.id), e = g.events.get(key);
    const rem = body && body.reminders; if (rem && ((rem.useDefault && (rem.overrides || []).length) || (rem.overrides || []).length > 5)) return no(400, { message: 'Invalid reminders' });
    if (method === 'POST') { if (e) return no(409, { message: 'The requested identifier already exists.' }); const n = { status: 'confirmed', ...body, attendees: (body.attendees || []).map(a => ({ responseStatus: 'needsAction', ...a })) }; g.events.set(key, n); mail('new', n); if (g.lose) { g.lose = false; throw new Error('lost'); } return out(n); }
    if (!e) return no(404, { message: 'Not Found' });
    if (method === 'GET') return out(e);
    if (method === 'PATCH') { for (const [k, v] of Object.entries(body)) e[k] = ['start', 'end'].includes(k) ? Object.fromEntries(Object.entries({ ...e[k], ...v }).filter(([, x]) => x !== null)) : k === 'attendees' ? v.map(a => ({ responseStatus: 'needsAction', ...a })) : v; mail('changed', e); return out(e); }
    if (method === 'DELETE') { if (e.status === 'cancelled') return no(410, { message: 'Resource has been deleted' }); e.status = 'cancelled'; mail('off', e); return new Response(null, { status: 204 }); }
  };
  return g;
}
