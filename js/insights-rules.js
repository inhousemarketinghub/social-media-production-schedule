/* Insights: what the numbers of a post mean, and which card a post probably belongs to. Pure functions, tested in Node.
   A post: { id, account, brand, platform, kind: 'reel' | 'post' | 'video', text, posted_at, numbers, cid: the content it is linked to, nots: contents somebody said it is not }.
   numbers: organic (views nobody paid for), all (views with those from ads), reach, likes, comments, shares, saves, clicks, watch (seconds).
   What the platform did not say is left out; it is never a zero. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./schedule-rules.js')); else root.InsightsRules = make(root.ScheduleRules); })(globalThis, function (SR) {
  const DAY = 864e5, NEAR = 2, FAR = 4, num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;

  /* The two numbers are counted at different moments, so the one with ads can be a little smaller for a while. */
  function views(n) {
    const o = num(n && n.organic), a = num(n && n.all); if (o === null) return { total: a, organic: null, paid: null };
    return { total: a === null ? o : Math.max(a, o), organic: o, paid: a === null ? null : Math.max(0, a - o) };
  }
  function short(v) {
    if (num(v) === null) return '—'; const cut = (x, l) => String(Math.round(x * 10) / 10) + l;
    return v < 1000 ? String(Math.round(v)) : v < 999950 ? cut(v / 1000, 'K') : cut(v / 1e6, 'M');
  }
  /* The day in Kuala Lumpur, eight hours ahead of UTC all year. */
  const dayOf = at => { const t = Date.parse(String(at || '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); return Number.isNaN(t) ? '' : new Date(t + 8 * 36e5).toISOString().slice(0, 10); };

  /* ---------- which card ---------- */
  /* The words of a name: letters and digits from three on, and Chinese in pairs, which has no spaces. */
  function wordsOf(s) {
    const t = String(s || '').normalize('NFKC').toLowerCase(), han = [...t.matchAll(/[\u3400-\u9fff]+/g)].flatMap(m => m[0].length < 2 ? [] : Array.from({ length: m[0].length - 1 }, (_, i) => m[0].slice(i, i + 2)));
    return [...new Set([...(t.replace(/[\u3400-\u9fff]+/g, ' ').match(/[\p{L}\p{N}]{3,}/gu) || []), ...han])];
  }
  /* One line for each content that has a posting: when it was due, or else when it was ticked. */
  function contentsOf(tasks) {
    const out = new Map(); (tasks || []).forEach(t => { if (t.stage !== 'post' || out.has(t.cid)) return; const day = t.date || dayOf(t.doneAt), kind = /^reel/i.test(t.item) ? 'reel' : /^post/i.test(t.item) ? 'post' : ''; if (day && kind) out.set(t.cid, { cid: t.cid, brand: t.brand, kind, day, title: t.title, words: wordsOf(SR.shortTitle(t.title)) }); });
    return [...out.values()];
  }
  /* How well a post and a content go together: smaller is better, null when they do not. */
  function fit(post, c) {
    if (post.brand !== c.brand || (post.kind !== 'video' && post.kind !== c.kind) || (post.nots || []).includes(c.cid)) return null;
    const off = Math.abs(Date.parse(dayOf(post.posted_at)) - Date.parse(c.day)) / DAY; if (!(off <= FAR)) return null;
    const text = String(post.text || '').normalize('NFKC').toLowerCase(), hit = c.words.length ? c.words.filter(w => text.includes(w)).length / c.words.length : 0;
    return off > NEAR && !hit ? null : off - 2.5 * hit;
  }
  /* Best pairs first, one card for one post of an account. The same content on another platform is another account and may have it too. */
  function suggest(posts, tasks) {
    const list = contentsOf(tasks), there = new Set((tasks || []).map(t => t.cid)), linked = p => !!p.cid && there.has(p.cid), used = new Set(posts.filter(linked).map(p => p.account + ' ' + p.cid)), pairs = [], out = new Map();
    posts.forEach(p => { if (!linked(p) && !p.gone) list.forEach(c => { const s = fit(p, c); if (s !== null) pairs.push({ p, c, s }); }); });
    pairs.sort((a, b) => a.s - b.s || (a.p.id < b.p.id ? -1 : 1)).forEach(({ p, c }) => { const k = p.account + ' ' + c.cid; if (!out.has(p.id) && !used.has(k)) { out.set(p.id, c.cid); used.add(k); } });
    return out;
  }

  /* ---------- a month ---------- */
  const inMonth = (d, ym) => d.slice(0, 7) === ym, last = ym => { const d = new Date(ym + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };
  const total = (l, k) => { const v = l.map(d => num(d.numbers[k])).filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) : undefined; }, sum = l => views({ organic: total(l, 'organic'), all: total(l, 'all') });
  /* before: the month before, up to the same day while this one is not over (same: true). Left out when most of those days were never read. */
  function month(account, ym, days, posts) {
    const mine = (days || []).filter(d => d.account === account).sort((a, b) => a.day < b.day ? -1 : 1), now = mine.filter(d => inMonth(d.day, ym)), was = mine.filter(d => inMonth(d.day, last(ym))), f = l => l.map(d => num(d.numbers.followers)).filter(x => x !== null), at = f(now).pop() ?? null, from = f(was).pop() ?? null;
    const end = n => new Date(Date.UTC(+n.slice(0, 4), +n.slice(5), 0)).getUTCDate(), upTo = now.length ? +now[now.length - 1].day.slice(8) : 0, same = upTo > 0 && upTo < end(ym), then = same ? was.filter(d => +d.day.slice(8) <= upTo) : was, enough = then.length >= .9 * Math.min(same ? upTo : 31, end(last(ym)));
    return { views: sum(now), before: sum(enough ? then : []), same, days: now.length, followers: at, gained: at === null || from === null ? null : at - from, posts: (posts || []).filter(p => p.account === account && !p.gone && inMonth(dayOf(p.posted_at), ym)).length };
  }
  const by = { date: p => Date.parse(p.posted_at) || 0, views: p => views(p.numbers).total, reach: p => num(p.numbers.reach), likes: p => num(p.numbers.likes) };
  const sorted = (l, how) => [...l].sort((a, b) => { const f = by[how] || by.date, x = f(a), y = f(b); return x === null || y === null ? (x === null) - (y === null) : y - x || by.date(b) - by.date(a); });

  return { views, short, dayOf, contentsOf, suggest, month, sorted };
});
