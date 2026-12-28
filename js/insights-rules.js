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

  /* ---------- a stretch of days ---------- */
  /* Meta's day is the day in California, on Facebook and on Instagram alike. The numbers of a day are kept under that day, so that they are the same
     as in Business Suite. When a post went out is told in our own time. */
  const LA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }), metaDay = ms => LA.format(new Date(ms)), add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const between = (a, b) => { const l = []; for (let d = a; d <= b; d = add(d, 1)) l.push(d); return l; }, last = ym => { const d = new Date(ym + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); }, end = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).toISOString().slice(0, 10);
  /* kind: '7', '28' or '90' days that end yesterday, back: so many times earlier; or 'month', ym. was: the stretch before it, day for day; for a month
     that is not over the same days of the month before. */
  function span(kind, { back = 0, ym = '' } = {}, now = Date.now()) {
    const done = add(metaDay(now), -1); if (kind !== 'month') { const n = Number(kind), to = add(done, -n * back), days = between(add(to, 1 - n), to); return { kind, latest: !back, today: dayOf(new Date(now).toISOString()), from: days[0], to, days, was: days.map(d => add(d, -n)), over: true }; }
    const over = end(ym) <= done, to = over ? end(ym) : done, from = ym + '-01', before = between(last(ym) + '-01', end(last(ym))), days = to < from ? [] : between(from, to); return { kind, latest: !over, from, to: to < from ? from : to, days, was: over ? before : before.slice(0, days.length), over };
  }
  /* What people did with a post or an account, in one number. */
  function acts(n) { if (num(n && n.interactions) !== null) return n.interactions; const l = ['likes', 'comments', 'shares', 'saves'].map(k => num(n && n[k])).filter(v => v !== null); return l.length ? l.reduce((a, b) => a + b, 0) : null; }
  const READ = { all: n => num(n.all) === null ? null : views(n).total, organic: n => views(n).organic, paid: n => views(n).paid, reach: n => num(n.reach), interactions: n => num(n.interactions), watched: n => num(n.watched), followers: n => num(n.followers) };
  /* Which of the two measures of views stand for a day at all. */
  const seen = n => views(n).total !== null, VIEWS = ['all', 'organic', 'paid'];
  /* One measure of one account over a stretch. line, before: day by day, null where nothing is known. total: of the days that are known; views only when
     every day with views knows this kind of them. change: percent, only when nearly all days are known on both sides. */
  function measure(account, key, s, days) {
    const mine = new Map((days || []).filter(d => d.account === account).map(d => [d.day, d.numbers || {}])), late = s.latest ? s.days.slice(-2) : [], empty = (d, n) => late.includes(d) && !views(n).total,
      /* No views at all on one of the last two days: Meta has not counted it yet. */
      get = (d, k = key) => { const n = mine.get(d); return !n || (VIEWS.includes(k) && empty(d, n)) ? null : READ[k](n); }, line = s.days.map(d => get(d)), before = s.was.map(d => get(d)), sum = l => { const v = l.filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) : null; }, known = l => l.filter(x => x !== null).length;
    const whole = (l, at) => !VIEWS.includes(key) || l.every((v, i) => { const n = mine.get(at[i]); return v !== null || !n || !seen(n) || empty(at[i], n); }), out = { line, before, days: known(line), of: s.days.length };
    if (key === 'followers') { const a = [...line].reverse().find(v => v !== null) ?? null, b = before.at(-1) ?? null, first = line.find(v => v !== null) ?? null, from = b !== null ? b : line[0] === null ? null : first; return { ...out, total: a, gained: a === null || from === null ? null : a - from, change: null }; }
    /* People are counted once however often they looked, so days cannot be added up. Meta tells it for seven and for
       twenty-eight days. The newest day may still wait for its figure, then the one before it stands. */
    if (key === 'reach') { const k = 'reach' + s.kind, at = d => { const n = mine.get(d); return n ? num(n[k]) : null; }, back = [0, 1, 2].find(i => at(add(s.to, -i)) !== null), a = back === undefined || !s.days.length ? null : at(add(s.to, -back)), b = a === null || !s.was.length ? null : at(add(s.was.at(-1), -back)); return { ...out, total: a, change: a !== null && b ? Math.round((a - b) / b * 1000) / 10 : null }; }
    const total = whole(line, s.days) ? sum(line) : null, old = whole(before, s.was) ? sum(before) : null, fair = s.days.length >= 7 && known(line) >= .9 * line.length && known(before) >= .9 * before.length && total !== null && old > 0;
    /* A day missing on one side is left out on the other, where the days stand side by side. Months of different length are held against each other by the day. */
    let x = fair ? total / known(line) : 0, y = fair ? old / known(before) : 0; if (fair && line.length === before.length) { x = y = 0; line.forEach((v, i) => { if (v !== null && before[i] !== null) { x += v; y += before[i]; } }); } return { ...out, total, change: fair && y > 0 ? Math.round((x - y) / y * 1000) / 10 : null };
  }

  /* ---------- posts ---------- */
  const inside = (p, s) => { const d = dayOf(p.posted_at); return d >= s.from && d <= (s.kind === 'month' ? end(s.from.slice(0, 7)) : s.latest ? s.today : s.to); };
  const by = { date: p => Date.parse(p.posted_at) || 0, organic: p => views(p.numbers).organic, views: p => views(p.numbers).total, reach: p => num(p.numbers.reach), acts: p => acts(p.numbers), watch: p => num(p.numbers.watch) };
  const sorted = (l, how) => [...l].sort((a, b) => { const f = by[how] || by.date, x = f(a), y = f(b); return x === null || y === null ? (x === null) - (y === null) : y - x || by.date(b) - by.date(a); });
  const middle = l => { const v = l.filter(x => x !== null).sort((a, b) => a - b), n = v.length; return n ? n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2 : null; };
  /* How often the usual a post did: against the middle of the others of its kind on the same account, by the views nobody paid for. Not in its first
     three days, and only when there are five to compare with. */
  function usual(p, posts, now = Date.now()) {
    const old = q => now - Date.parse(q.posted_at) > 3 * DAY, mine = views(p.numbers).organic; if (mine === null || !old(p)) return null; const l = posts.filter(q => q.id !== p.id && q.account === p.account && q.kind === p.kind && old(q) && now - Date.parse(q.posted_at) < 180 * DAY).map(q => views(q.numbers).organic).filter(v => v !== null); const m = middle(l); return l.length < 5 || !m ? null : mine / m;
  }
  /* What each format brought for one post, in the middle, so that one lucky post and the number of posts do not decide it. */
  function formats(posts) { return ['reel', 'post', 'video'].map(kind => { const l = posts.filter(p => p.kind === kind); return { kind, posts: l.length, organic: middle(l.map(by.organic)), acts: middle(l.map(by.acts)) }; }).filter(f => f.posts); }
  /* The table for a spreadsheet. A cell that begins like a formula is made harmless, because captions are written by anybody. */
  const csv = rows => '\ufeff' + rows.map(r => r.map(c => { let t = c === null || c === undefined ? '' : String(c); if (typeof c === 'string' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join(',')).join('\r\n');
  /* A round top for the scale of a chart. */
  function top(v) { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(m => m * p).find(m => m >= v); }
  const length = s => { if (num(s) === null) return '—'; const v = Math.round(s), h = Math.floor(v / 3600), m = Math.floor(v % 3600 / 60); return h ? `${h}h ${m}m` : m ? `${m}m ${v % 60}s` : `${v < 60 && s % 1 ? Math.round(s * 10) / 10 : v}s`; };

  return { views, short, dayOf, metaDay, contentsOf, suggest, span, measure, acts, inside, sorted, usual, formats, csv, top, length };
});
