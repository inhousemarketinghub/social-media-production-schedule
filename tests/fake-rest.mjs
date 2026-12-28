import assert from 'node:assert/strict';

/* A stand-in for the database's web address: at most a thousand rows an answer, whatever is asked for. */
export function server(tables = {}, cap = 1000) {
  const s = { tables, calls: [], during: null, fail: null };
  s.fetch = async (url, init = {}) => {
    const u = new URL(url), q = u.searchParams, method = init.method || 'GET', name = u.pathname.replace('/rest/v1/', ''), body = init.body ? JSON.parse(init.body) : null; s.calls.push({ method, name, q, body, headers: init.headers });
    if (name === '/auth/v1/user') { const e = (s.users || {})[init.headers.Authorization.slice(7)]; return e ? Response.json(typeof e === 'string' ? { email: e } : e) : new Response('{}', { status: 401 }); }
    if (s.fail && s.fail(method, name)) return new Response(JSON.stringify({ message: 'broken' }), { status: 500 });
    if (name.startsWith('rpc/')) return Response.json(s.rpc ? await s.rpc(name.slice(4), body) : true);
    const t = s.tables[name] = s.tables[name] || [], word = v => v.replace(/^"|"$/g, ''), test1 = (r, col, op, v) => op === 'eq' ? String(r[col]) === word(v) : op === 'neq' ? String(r[col]) !== word(v) : op === 'gt' ? String(r[col]) > word(v) : op === 'lt' ? r[col] != null && String(r[col]) < word(v) : op === 'in' ? v.slice(1, -1).split(',').map(word).includes(String(r[col])) : assert.fail(op);
    const fits = r => [...q].every(([k, v]) => { if (['select', 'order', 'limit', 'on_conflict'].includes(k)) return true; if (k === 'or') return v.slice(1, -1).match(/[a-z_]+\.(?:eq\."[^"]*"|in\.\([^)]*\))/g).some(x => { const [, c, op, y] = x.match(/^([a-z_]+)\.(eq|in)\.(.*)$/); return test1(r, c, op, y); }); const [, op, y] = v.match(/^([a-z]+)\.(.*)$/); return test1(r, k, op, y); });
    if (method === 'GET') { let l = t.filter(fits); if (q.get('order')) { const k = q.get('order').split('.')[0]; l = [...l].sort((a, b) => a[k] < b[k] ? -1 : 1); } l = l.slice(0, Math.min(cap, Number(q.get('limit') || Infinity))); if (s.during) s.during(name, s.calls.length); const picks = (q.get('select') || '').split(',').map(x => x.match(/^(\w+):(\w+)->>?(\w+)$/)).filter(Boolean); if (picks.length) l = l.map(r => ({ ...r, ...Object.fromEntries(picks.map(([, as, c, k]) => [as, (r[c] || {})[k] ?? null])) })); return Response.json(structuredClone(l)); }
    if (method === 'PATCH') { const l = t.filter(fits); l.forEach(r => Object.assign(r, body)); return Response.json(l); }
    if (method === 'DELETE') { const l = t.filter(fits); s.tables[name] = t.filter(r => !l.includes(r)); return Response.json(l); }
    /* A list whose lines do not all have the same columns is refused, as the real one does. */
    if (method === 'POST' && Array.isArray(body) && new Set(body.map(b => Object.keys(b).sort().join())).size > 1) return new Response(JSON.stringify({ code: 'PGRST102', message: 'All object keys must match' }), { status: 400 });
    /* The same line twice in one go is refused too. */
    if (method === 'POST' && q.get('on_conflict') && Array.isArray(body) && new Set(body.map(b => b[q.get('on_conflict')])).size < body.length) return new Response(JSON.stringify({ code: '21000', message: 'ON CONFLICT DO UPDATE command cannot affect row a second time' }), { status: 500 });
    if (method === 'POST') { const key = q.get('on_conflict'), merge = /merge/.test(init.headers.Prefer); body.forEach(b => { const was = key && t.find(r => r[key] === b[key]); if (was) { if (merge) Object.assign(was, b); } else t.push(b); }); return new Response('', { status: 201 }); }
  };
  return s;
}
/* A sign-in that Claude holds for somebody: it says so inside. */
export const claudeToken = who => ['h', Buffer.from(JSON.stringify({ client_id: 'claude-1', who })).toString('base64url'), 's'].join('.');
