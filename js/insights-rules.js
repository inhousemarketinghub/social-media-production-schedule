/* Insights: what the numbers of a post mean, and which card a post probably belongs to. Pure functions, tested in Node.
   A post: { id, account, brand, platform, kind: 'reel' | 'single' | 'carousel' | 'video', text, posted_at, numbers, cid: the content it is linked to, nots: contents somebody said it is not }.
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
    const out = new Map(); (tasks || []).forEach(t => { if (t.stage !== 'post' || out.has(t.cid)) return; const day = t.date || dayOf(t.doneAt), kind = /^reel/i.test(t.item) ? 'reel' : !/^post/i.test(t.item) ? '' : t.format === SR.SINGLE ? 'single' : 'carousel'; if (day && kind) out.set(t.cid, { cid: t.cid, brand: t.brand, kind, day, title: t.title, words: wordsOf(SR.shortTitle(t.title)) }); });
    return [...out.values()];
  }
  /* How well a post and a content go together: smaller is better, null when they do not. */
  function fit(post, c) {
    if (post.brand !== c.brand || (post.kind !== 'video' && (post.kind === 'reel') !== (c.kind === 'reel')) || (post.nots || []).includes(c.cid)) return null;
    const off = Math.abs(Date.parse(dayOf(post.posted_at)) - Date.parse(c.day)) / DAY; if (!(off <= FAR)) return null;
    const text = String(post.text || '').normalize('NFKC').toLowerCase(), hit = c.words.length ? c.words.filter(w => text.includes(w)).length / c.words.length : 0;
    /* A carousel may have gone out as one picture after all: then it only fits a little less. */
    return off > NEAR && !hit ? null : off - 2.5 * hit + (post.kind === 'video' || post.kind === c.kind ? 0 : 1);
  }
  /* Best pairs first, one card for one post of an account. The same content on another platform is another account and may have it too. */
  function suggest(posts, tasks) {
    const by = new Map(); contentsOf(tasks).forEach(c => { c.at = Date.parse(c.day); by.set(c.brand, [...(by.get(c.brand) || []), c]); }); const there = new Set((tasks || []).map(t => t.cid)), linked = p => !!p.cid && there.has(p.cid), used = new Set(posts.filter(linked).map(p => p.account + ' ' + p.cid)), pairs = [], out = new Map();
    posts.forEach(p => { const l = by.get(p.brand); if (!l || linked(p) || p.gone) return; const day = Date.parse(dayOf(p.posted_at)); l.forEach(c => { if (Math.abs(day - c.at) > FAR * DAY) return; const s = fit(p, c); if (s !== null) pairs.push({ p, c, s }); }); });
    pairs.sort((a, b) => a.s - b.s || (a.p.id < b.p.id ? -1 : 1)).forEach(({ p, c }) => { const k = p.account + ' ' + c.cid; if (!out.has(p.id) && !used.has(k)) { out.set(p.id, c.cid); used.add(k); } });
    return out;
  }

  /* ---------- a stretch of days ---------- */
  /* Meta's day is the day in California, on Facebook and on Instagram alike. The numbers of a day are kept under that day, so that they are the same
     as in Business Suite. When a post went out is told in our own time. */
  const LA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }), metaDay = ms => LA.format(new Date(ms)), add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const between = (a, b) => { const l = []; for (let d = a; d <= b; d = add(d, 1)) l.push(d); return l; };
  /* A stretch of days up to yesterday, and was: the one it is held against, just before it and as long unless another is asked for. */
  const done = now => add(metaDay(now), -1), lastDays = (n, now = Date.now()) => ({ from: add(done(now), 1 - n), to: done(now) }), before = (from, to) => { const n = between(from, to).length; return { from: add(from, -n), to: add(from, -1) }; };
  function span({ from: first, to: final, was = null }, now = Date.now()) { const end = done(now), to = final > end ? end : final, from = first > to ? to : first, w = was || before(from, to); return { latest: to === end, today: dayOf(new Date(now).toISOString()), from, to, days: between(from, to), was: between(w.from, w.to) }; }
  /* The ready-made answers, chosen by the user: this and last week and month, half a year, this and last year, and 30 or 90 days. Weeks begin on Monday.
     none: it has no day yet, as this week has not on a Monday. */
  function presets(now = Date.now()) {
    const end = done(now), t = add(end, 1), monday = d => add(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7)), m = monday(t), first = ym => ym + '-01', back = n => { const d = new Date(t.slice(0, 7) + '-15T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };
const y = +t.slice(0, 4); return [['this-week', m, end], ['last-week', add(m, -7), add(m, -1)], ['this-month', first(t.slice(0, 7)), end], ['last-month', first(back(1)), add(first(t.slice(0, 7)), -1)], ['last-6m', first(back(5)), end], ['this-year', y + '-01-01', end], ['last-year', (y - 1) + '-01-01', (y - 1) + '-12-31'], ['last-30', add(end, -29), end], ['last-90', add(end, -89), end]].map(([v, from, to]) => ({ v, from, to, ...(from > to ? { none: true } : {}) }));
  }
  /* What people did with a post or an account, in one number. */
  function acts(n) { if (num(n && n.interactions) !== null) return n.interactions; const l = ['likes', 'comments', 'shares', 'saves'].map(k => num(n && n[k])).filter(v => v !== null); return l.length ? l.reduce((a, b) => a + b, 0) : null; }
  const READ = { all: n => num(n.all) === null ? null : views(n).total, organic: n => views(n).organic, paid: n => views(n).paid, reach: n => num(n.reach), interactions: n => num(n.interactions), watched: n => num(n.watched), followers: n => num(n.followers) };
  /* Which of the two measures of views stand for a day at all. */
  const seen = n => views(n).total !== null, VIEWS = ['all', 'organic', 'paid'];
  /* One measure of one account over a stretch. line, before: day by day, null where nothing is known. total: of the days that are known; views only when
     every day with views knows this kind of them. change: percent, only when nearly all days are known on both sides. */
  /* days: all of them, or a Map from an account to its own, which is much quicker with many accounts. */
  const own = (days, id) => days && days.get ? days.get(id) || [] : (days || []).filter(d => d.account === id);
  function measure1(account, key, s, days) {
    const mine = new Map(own(days, account).map(d => [d.day, d.numbers || {}])), late = s.latest ? s.days.slice(-2) : [], empty = (d, n) => late.includes(d) && !views(n).total,
      /* No views at all on one of the last two days: Meta has not counted it yet. */
      get = (d, k = key) => { const n = mine.get(d); return !n || (VIEWS.includes(k) && empty(d, n)) ? null : READ[k](n); }, line = s.days.map(d => get(d)), before = s.was.map(d => get(d)), sum = l => { const v = l.filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) : null; }, known = l => l.filter(x => x !== null).length;
    const whole = (l, at) => !VIEWS.includes(key) || l.every((v, i) => { const n = mine.get(at[i]); return v !== null || !n || !seen(n) || empty(at[i], n); }), out = { line, before, days: known(line), of: s.days.length };
    /* Instagram tells its followers only from the day it was connected on: then the count of today stands for the last days. */
    if (key === 'followers') { const a = [...line].reverse().find(v => v !== null) ?? (s.latest ? get(add(s.to, 1)) ?? get(s.today) : null), known1 = a !== null && !out.days; if (known1) out.days = 1; const b = before.at(-1) ?? null, first = line.find(v => v !== null) ?? null, from = b !== null ? b : line[0] === null ? null : first; return { ...out, total: a, gained: a === null || from === null ? null : a - from, change: null }; }
    /* People are counted once however often they looked, so days cannot be added up. Meta tells it for seven and for
       twenty-eight days; a month or thirty days show their last twenty-eight (counted). The newest day may still wait for its figure, then the one before it stands. */
    if (key === 'reach') { const n28 = s.days.length >= 28 && s.days.length <= 31 ? 28 : s.days.length, k = 'reach' + n28, at = d => { const n = mine.get(d); return n ? num(n[k]) : null; }, back = [0, 1, 2].find(i => at(add(s.to, -i)) !== null), a = back === undefined || !s.days.length ? null : at(add(s.to, -back)), b = a === null || !s.was.length ? null : at(add(s.was.at(-1), -back)); return { ...out, counted: n28, total: a, change: a !== null && b ? Math.round((a - b) / b * 1000) / 10 : null }; }
    const total = whole(line, s.days) ? sum(line) : null, old = whole(before, s.was) ? sum(before) : null, fair = s.days.length >= 7 && known(line) >= .9 * line.length && known(before) >= .9 * before.length && total !== null && old > 0;
    /* A day missing on one side is left out on the other, where the days stand side by side. Months of different length are held against each other by the day. */
    let x = fair ? total / known(line) : 0, y = fair ? old / known(before) : 0; if (fair && line.length === before.length) { x = y = 0; line.forEach((v, i) => { if (v !== null && before[i] !== null) { x += v; y += before[i]; } }); } return { ...out, total, change: fair && y > 0 ? Math.round((x - y) / y * 1000) / 10 : null };
  }

  /* The same for one account or for several together. An account nothing is known of is left out and named in without; people cannot be added up, because the
     same person may follow both. mixed: Meta gave some of these days only with plays on Facebook in the total. */
  function measure(ids, key, s, days) {
    const list = [].concat(ids), l = list.map(id => ({ id, ...measure1(id, key, s, days) })), on = l.filter(x => x.days > 0), base = on.length ? on : l.slice(0, 1), at = new Set([...s.days, ...s.was]), mixed = (key === 'all' || key === 'paid') && list.some(id => own(days, id).some(d => d.numbers && d.numbers.mixed && at.has(d.day))), without = on.length ? l.filter(x => !x.days).map(x => x.id) : []; if (base.length < 2) return { ...(base[0] || measure1('', key, s, [])), mixed, without };
    const plus = (k, i) => base.every(x => x[k][i] !== null && x[k][i] !== undefined) ? base.reduce((t, x) => t + x[k][i], 0) : null, all = k => base.every(x => x[k] !== null && x[k] !== undefined) ? base.reduce((t, x) => t + x[k], 0) : null, line = s.days.map((_, i) => plus('line', i)), before = s.was.map((_, i) => plus('before', i)), out = { line, before, days: line.filter(v => v !== null).length, of: s.days.length, mixed, without };
    if (key === 'followers') return { ...out, total: all('total'), gained: all('gained'), change: null }; if (key === 'reach') return { ...out, total: null, change: null };
    const known = v => v.filter(x => x !== null).length, total = all('total'); let x = 0, y = 0; if (line.length === before.length) line.forEach((v, i) => { if (v !== null && before[i] !== null) { x += v; y += before[i]; } }); else { x = line.reduce((t, v) => t + (v || 0), 0) / (known(line) || 1); y = before.reduce((t, v) => t + (v || 0), 0) / (known(before) || 1); }
    return { ...out, total, change: total !== null && base.every(b => b.change !== null) && y > 0 ? Math.round((x - y) / y * 1000) / 10 : null };
  }

  /* ---------- posts ---------- */
  const line1 = t => String(t || '').split('\n').map(x => x.trim()).find(Boolean) || '';
  /* The same content sent to several accounts is one content: the same card within a week, or the same words within a day. Two that are linked to different cards never
     are. What each platform counted is added up, because each counts only what was seen on it; one that gave no numbers is named in missing. People and the average
     length are left out: they cannot be added. */
  function merge(posts) {
    const groups = [], at = p => Date.parse(p.posted_at); [...posts].sort((a, b) => at(a) - at(b) || (a.id < b.id ? 1 : -1)).forEach(p => {
      const can = []; for (let i = groups.length - 1; i >= 0 && at(p) - at(groups[i][0]) < 9 * DAY; i--) { const l = groups[i]; if (l[0].brand !== p.brand || l.some(q => q.account === p.account || (q.cid && p.cid && q.cid !== p.cid))) continue; const off = Math.min(...l.map(q => at(p) - at(q))), card = off < 7 * DAY && p.cid && l.some(q => q.cid === p.cid); if (card || (off < DAY && line1(p.text) && l.some(q => line1(q.text) === line1(p.text)))) can.push({ l, off, card }); }
      /* Sent to both at once: the nearest. Sent on later: in the order they first went out. */
      const card = can.filter(c => c.card), near = (card.length ? card : can).sort((a, b) => a.off - b.off), g = near.length ? (near[0].off < 9e5 || card.length ? near[0] : near[near.length - 1]).l : null; if (g) g.push(p); else groups.push([p]);
    });
    return groups.map(l => { const first = l[0], base = { ...first, own: first.account, account: 'all ' + first.brand, parts: l, missing: [] }; if (l.length < 2) return base;
      const v = l.map(p => views(p.numbers)), on = v.filter(x => x.total !== null), some = k => l.some(p => num(p.numbers[k]) !== null) ? l.reduce((t, p) => t + (num(p.numbers[k]) || 0), 0) : undefined, plus = f => on.length && on.every(x => f(x) !== null) ? on.reduce((t, x) => t + f(x), 0) : undefined;
      const n = { organic: plus(x => x.organic), all: plus(x => x.total), interactions: l.some(p => acts(p.numbers) !== null) ? l.reduce((t, p) => t + (acts(p.numbers) || 0), 0) : undefined, watched: some('watched'), mixed: l.some(p => p.numbers.mixed) ? 1 : undefined }; ['likes', 'comments', 'shares', 'saves', 'clicks'].forEach(k => { n[k] = some(k); });
      return { ...base, missing: on.length ? l.filter((_, i) => v[i].total === null).map(p => p.platform) : [], cid: (l.find(p => p.cid) || first).cid, thumb: (l.find(p => p.thumb) || first).thumb, gone: l.every(p => p.gone), numbers: Object.fromEntries(Object.entries(n).filter(([, x]) => x !== undefined)) }; });
  }
  /* Everything one account brought, all its days together, so that it is never less than any stretch of them. since: the first day that is known.
     posts: how many the platform says there are, else those that are known. */
  function life(a, posts, days) {
    const l = [...own(days, a.id)].sort((x, y) => x.day < y.day ? -1 : 1), n = l.map(d => d.numbers || {}), on = n.filter(x => views(x).total !== null), sum = f => { const v = on.map(f); return v.length && v.every(x => x !== null) ? v.reduce((t, x) => t + x, 0) : null; }, act = n.map(x => num(x.interactions)).filter(x => x !== null), first = l.find(d => views(d.numbers).total !== null);
    return { posts: num((a.totals || {}).posts) ?? posts.filter(p => p.account === a.id && !p.gone).length, followers: n.map(x => num(x.followers)).filter(x => x !== null).pop() ?? null, all: sum(x => views(x).total), organic: sum(x => views(x).organic), acts: act.length ? act.reduce((t, x) => t + x, 0) : null, mixed: n.some(x => x.mixed), since: first ? first.day : '' };
  }
  const inside = (p, s) => { const d = dayOf(p.posted_at); return d >= s.from && d <= (s.latest ? s.today : s.to); };
  const by = { date: p => Date.parse(p.posted_at) || 0, organic: p => views(p.numbers).organic, views: p => views(p.numbers).total, reach: p => num(p.numbers.reach), acts: p => acts(p.numbers), watch: p => num(p.numbers.watch) };
  const sorted = (l, how) => [...l].sort((a, b) => { const f = by[how] || by.date, x = f(a), y = f(b); return x === null || y === null ? (x === null) - (y === null) : y - x || by.date(b) - by.date(a); });
  const middle = l => { const v = l.filter(x => x !== null).sort((a, b) => a - b), n = v.length; return n ? n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2 : null; };
  /* How often the usual a post did: against the middle of the others of its kind on the same account, by the views nobody paid for. Not in its first
     three days, and only when there are five to compare with. */
  /* The accounts whose views stand in it: a post on two platforms is held against others on the same two. */
  const where = p => p.parts ? p.parts.filter(q => views(q.numbers).total !== null).map(q => q.account).sort().join() : p.account;
  function usual(p, posts, now = Date.now()) {
    const old = q => now - Date.parse(q.posted_at) > 3 * DAY, mine = views(p.numbers).organic; if (mine === null || !old(p)) return null; const l = posts.filter(q => q.id !== p.id && where(q) === where(p) && q.kind === p.kind && old(q) && now - Date.parse(q.posted_at) < 180 * DAY).map(q => views(q.numbers).organic).filter(v => v !== null); const m = middle(l); return l.length < 5 || !m ? null : mine / m;
  }
  /* What each format brought for one post, in the middle, so that one lucky post and the number of posts do not decide it. */
  function formats(posts) { return ['reel', 'carousel', 'single', 'video'].map(kind => { const l = posts.filter(p => p.kind === kind); return { kind, posts: l.length, organic: middle(l.map(by.organic)), acts: middle(l.map(by.acts)) }; }).filter(f => f.posts); }
  /* The table for a spreadsheet. A cell that begins like a formula is made harmless, because captions are written by anybody. */
  const csv = rows => '\ufeff' + rows.map(r => r.map(c => { let t = c === null || c === undefined ? '' : String(c); if (typeof c === 'string' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join(',')).join('\r\n');
  /* A round top for the scale of a chart. */
  function top(v) { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(m => m * p).find(m => m >= v); }
  const length = s => { if (num(s) === null) return '—'; const v = Math.round(s), h = Math.floor(v / 3600), m = Math.floor(v % 3600 / 60); return h ? `${h}h ${m}m` : m ? `${m}m ${v % 60}s` : `${v < 60 && s % 1 ? Math.round(s * 10) / 10 : v}s`; };

  return { views, short, dayOf, metaDay, contentsOf, suggest, span, lastDays, before, presets, measure, merge, life, line1, acts, inside, sorted, usual, formats, csv, top, length };
});
