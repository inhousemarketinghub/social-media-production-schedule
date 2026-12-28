/* Working Buddy, how it thinks: what is stored of a person's choice, what just happened to the schedule, which line comes next,
   and when it is time to look after somebody. Pure functions, so Node can test them. In the page this is window.BuddyRules (BR in js/buddy.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./schedule-rules.js'), () => require('./calendar-rules.js')); else root.BuddyRules = make(root.ScheduleRules, () => root.CalendarRules); })(globalThis, function (SR, calendar) {
  /* The twelve, in the order of the years. */
  const KINDS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'], MAX = 3, NAME = 12, MIN = 60000;
  const EVENTS = ['hi', 'add', 'done', 'all', 'late', 'del', 'undo', 'later', 'sooner', 'edit', 'heavy', 'poke', 'pick', 'fly', 'land', 'wake', 'well', 'idle', 'chat', 'bday', 'bdlate', 'noted', 'eat', 'love', 'envy'];
  /* These are said even to somebody who wants to hear little. */
  /* Said with the words of buddy-moods.js: poked too often (poked, below), and a festival (festival.js). */
  const MOODS = ['cross', 'mad', 'dance', 'sulk', 'peace', 'fest'];
  const BIG = [...MOODS, 'hi', 'add', 'done', 'all', 'late', 'heavy', 'del', 'poke', 'pick', 'fly', 'land', 'wake', 'well', 'idle', 'bday', 'bdlate', 'noted', 'eat', 'love', 'envy'];
  /* What the mouse can rest on that wants attention (data-say in the page): not planned, late, due soon, no days given, assets missing, posting before the work is done,
     another day in the calendar, a week too full, posting soon and not ready, a month to plan. And fine: nothing wrong. */
  const TIPS = ['plan', 'late', 'soon', 'days', 'asset', 'early', 'cal', 'full', 'risk', 'month', 'fine'];
  /* What it reminds of, and after how many minutes each is wanted again: only the order comes from this, not how often something is said. */
  const NEED = { water: 100, walk: 120, far: 110, eyes: 170, stretch: 130, wrist: 140, lunch: 0, breath: 120, home: 0 }, CARES = Object.keys(NEED);

  /* ---------- what is stored ---------- */
  /* speak: which language their lines are in. app: the app's own. This page has one language and no choice of it, and the buddies have
     spoken Chinese in it from the start, so that is what app means here (APP): nothing changes for anybody who never chose.
     SPEAK is what may be stored, the same three as in the sister product. SPOKEN is what this page offers: "Same as the app" says nothing
     where the app has no language to choose, so the row shows the two they have, and speaks() tells which one is on. */
  const SPEAK = ['app', 'en', 'zh'], SPOKEN = ['en', 'zh'], APP = 'zh', speaks = set => SPOKEN.includes(set.speak) ? set.speak : APP;
  /* help: they leap up and lend a hand (buddy-chores.js). */
  const DEFAULT = { on: true, who: ['tiger'], talk: 'all', speak: 'app', help: true, care: 'hour', skip: [], names: {} };
  const some = (l, of) => Array.isArray(l) ? [...new Set(l)].filter(k => of.includes(k)) : null;
  const nameOf = v => typeof v === 'string' ? [...v.trim()].slice(0, NAME).join('').trim() : '';
  function clean(raw) {
    const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, who = some(o.who, KINDS), names = o.names && typeof o.names === 'object' ? o.names : {};
    return { on: o.on !== false, who: who && (who.length || !o.who.length) ? who.slice(0, MAX) : [...DEFAULT.who], talk: o.talk === 'big' ? 'big' : 'all', speak: SPEAK.includes(o.speak) ? o.speak : 'app', help: o.help !== false, care: ['half', 'off'].includes(o.care) ? o.care : 'hour', skip: some(o.skip, CARES) || [],
      names: Object.fromEntries(KINDS.map(k => [k, Object.hasOwn(names, k) ? nameOf(names[k]) : '']).filter(([, n]) => n)) };
  }

  /* ---------- what just happened ----------
     Told from the schedule before and after, so it does not matter which button it was. o: {today, cap: days in a week} */
  function eventOf(before, after, o) {
    const CR = calendar(), was = new Map(before.map(t => [t.id, t])), now = new Set(after.map(t => t.id)), done = SR.stageDone, same = JSON.stringify;
    const added = after.filter(t => !was.has(t.id)), gone = before.filter(t => !now.has(t.id)), both = after.filter(t => was.has(t.id) && was.get(t.id) !== t && same(was.get(t.id)) !== same(t)), ticked = both.filter(t => done(t) && !done(was.get(t.id)));
    if (ticked.length) { const open = l => l.filter(t => !done(t) && CR.lastOf(t) && CR.lastOf(t) <= o.today).length; return { e: open(before) && !open(after) ? 'all' : ticked.some(t => CR.isLate(was.get(t.id), o.today)) ? 'late' : 'done', t: ticked[0] }; }
    const over = (added.length || both.length) && SR.overtime(before, after, o.cap); if (over && over.from <= o.cap) return { e: 'heavy', t: added[0] || both[0], d: over.to };
    if (added.length) return { e: 'add', t: added[0] }; if (gone.length) return { e: 'del', t: gone[0] };
    const again = both.find(t => done(was.get(t.id)) && !done(t)); if (again) return { e: 'undo', t: again };
    const moved = both.find(t => CR.until(t) !== CR.until(was.get(t.id))); if (moved) return { e: CR.until(moved) > CR.until(was.get(moved.id)) ? 'later' : 'sooner', t: moved };
    return both.length ? { e: 'edit', t: both[0] } : null;
  }

  /* ---------- which line ----------
     had: those said before. A line comes back only when all the others had their turn. named: there is a content to put in for {n}.
     me: there is a name to call the person by for {me}; 'first': now, if there is a line for it. */
  function pick(lines, had, named, random, me) {
    const can = lines.filter(s => (named || !s.includes('{n}')) && (me || !s.includes('{me}'))), call = me === 'first' ? can.filter(s => s.includes('{me}')) : [], fits = call.length ? call : can, any = l => l[Math.floor(random() * l.length)]; let old = had, l = fits.filter(s => !old.includes(s));
    if (!l.length) { old = old.slice(-1); l = fits.filter(s => !old.includes(s)); }
    const line = any(l.length ? l : fits.length ? fits : lines); return { line, had: [...old, line] };
  }

  /* The person's name in a line: Latin letters keep a gap to the Chinese characters around them. */
  const latin = c => /[A-Za-z0-9]/.test(c || ''), han = c => /[\u4E00-\u9FFF]/.test(c || ''), gap = (a, b) => (latin(a) && han(b)) || (han(a) && latin(b)) ? ' ' : '';
  const withName = (line, name) => { const l = [...name]; return line.replace(/\{me\}/g, (m, at) => gap(line[at - 1], l[0]) + name + gap(l[l.length - 1], line[at + m.length])); };

  /* ---------- poked too often ----------
     n: pokes in a row, at: the last one, mad: it sulks until then (0 = it does not), from: since when. In a row = no more than ROW apart. So many until it is
     cross, and until it is mad. SULK: how long it is angry (it blows up and dances for the first eleven to thirteen seconds, then turns its back), MORE: how much longer after one more poke, MOST: never longer than this in all. */
  const EVEN = { n: 0, at: 0, mad: 0, from: 0 }, ROW = 1000, CROSS = 6, MAD = 12, SULK = 20000, MORE = 6000, MOST = 30000;
  /* One more poke. what: poke (it likes that), cross (enough, said once), grr (a jolt, no words), mad (it blows up, dances, then turns its back),
     sulk (poked while it sulks), hmph (the same, but it has only just said so). */
  function poked(t, now) {
    if (now < t.mad) return { t: { ...t, at: now, mad: Math.max(t.mad, Math.min(now + MORE, t.from + MOST)) }, what: now - t.at > 2500 ? 'sulk' : 'hmph' };
    const n = now - t.at <= ROW ? t.n + 1 : 1; if (n >= MAD) return { t: { n: 0, at: now, mad: now + SULK, from: now }, what: 'mad' };
    return { t: { n, at: now, mad: 0, from: 0 }, what: n === CROSS ? 'cross' : n > CROSS ? 'grr' : 'poke' };
  }

  /* ---------- when to look after somebody ----------
     What the device remembers: start: since when it counts at all, since: at work without a real break, back: here again since,
     touched: the last sign of life, shown: the last time something was said, last: when each thing was, snooze: what comes back in a moment, lunch and home: the day they were said. */
  const BREAK = 10 * MIN, AWAY = 180 * MIN, AGAIN = 10 * MIN, HERE = MIN, SETTLE = 20000, GAP = { hour: 60 * MIN, half: 30 * MIN };
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, clock = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
  /* A sign of life. Ten minutes without one, with the page open in front of them: that was a break, and around one o'clock it was lunch. */
  function touch(m, now) {
    const gap = now - m.touched, h = clock(now); if (gap >= 0 && gap < BREAK) return { ...m, touched: now };
    return { ...m, since: now, back: now, touched: now, snooze: null, ...(gap >= 20 * MIN && gap <= 150 * MIN && h > 13 && h < 15 ? { lunch: dayKey(now) } : {}) };
  }
  /* Here again from another program or another tab, or the page was loaded. Most of the work happens elsewhere, so that was no break,
     unless it took half a day. */
  function arrive(raw, now) {
    const o = raw && typeof raw === 'object' ? raw : {}, time = v => Number.isFinite(v) && v > 0 && v <= now, last = o.last && typeof o.last === 'object' ? o.last : {}, s = o.snooze;
    if (![o.start, o.since, o.touched].every(time)) return { start: now, since: now, back: now, touched: now, shown: 0, last: {}, snooze: null, lunch: '', home: '' };
    const m = { start: o.start, since: o.since, back: time(o.back) ? o.back : o.since, touched: now, shown: time(o.shown) ? o.shown : 0, last: Object.fromEntries(CARES.filter(k => time(last[k])).map(k => [k, last[k]])), snooze: s && CARES.includes(s.k) && Number.isFinite(s.at) && s.at <= now + AGAIN ? { k: s.k, at: s.at } : null, lunch: String(o.lunch || ''), home: String(o.home || '') }, gap = now - o.touched;
    return gap < BREAK ? m : gap < AWAY && dayKey(o.touched) === dayKey(now) ? { ...m, back: now } : { ...m, since: now, back: now, snooze: null };
  }
  /* set: the person's choice. o.full: this week holds more than fits. Nothing for somebody who is not there right now. */
  function careDue(m, now, set, o) {
    const wants = k => !set.skip.includes(k); if (set.care === 'off' || now - m.touched > HERE || now - m.back < SETTLE) return null;
    const h = clock(now), today = dayKey(now), s = m.snooze, stale = s && !NEED[s.k] && dayKey(s.at - AGAIN) !== today; if (s && !stale && wants(s.k)) return now >= s.at ? s.k : null;
    if (h >= 13 && h < 15 && m.lunch !== today && wants('lunch')) return 'lunch'; if (h >= 18 && m.home !== today && wants('home')) return 'home';
    if (now - Math.max(m.since, m.shown) < GAP[set.care]) return null;
    const l = CARES.filter(k => NEED[k] && wants(k) && (k !== 'breath' || o.full)), before = l.reduce((a, k) => (m.last[k] || 0) > (m.last[a] || 0) ? k : a, l[0]), waits = k => (now - (m.last[k] || m.start)) / NEED[k];
    const turn = l.length > 1 && m.last[before] ? l.filter(k => k !== before) : l; return turn.length ? turn.reduce((a, k) => waits(k) > waits(a) ? k : a) : null;
  }
  const cared = (m, k, now) => ({ ...m, shown: now, last: { ...m.last, [k]: now }, snooze: null, ...(k === 'lunch' || k === 'home' ? { [k]: dayKey(now) } : {}) });
  const later = (m, k, now) => ({ ...m, snooze: { k, at: now + AGAIN } });

  /* ---------- moving about, in px and seconds ----------
     Nobody stands in the way of the work: a stroll is short, and from anywhere else they run home. walk: a buddy's own speed, back: on the way home. */
  const stroll = (walk, r) => { const far = Math.max(40, Math.min(90, walk * 1.6)); return far * (.5 + .5 * r); };
  const pace = (d, o) => d > 100 || o.fast ? Math.max(o.run, d / 1.3) : o.back ? Math.max(o.walk, 110) : o.walk;
  /* How far in dt seconds. It slows down before it is there. */
  const stride = (rest, top, dt) => Math.min(rest, Math.min(top, 60 + rest * 3.2) * dt);

  /* ---------- the take-off ----------
     Held for longer than a click (HOLD, ms) it gets ready, and goes when it is let go: push is how hard, 0 to 1. */
  const HOLD = 380, push = ms => ms < HOLD ? 0 : Math.min(1, .4 + .6 * (ms - HOLD) / 1200), UP = .8;
  /* Where it is s seconds later, and how far the parachute is open. high: the top, in the buddies' own measure. */
  function flight(s, high) {
    if (s < UP) return { y: high * (1 - (1 - s / UP) ** 3), up: true, open: 0, done: false };
    const long = Math.min(3.6, 1.5 + high / 8), u = Math.min(1, (s - UP) / long), k = .12, fall = x => x - k * (1 - Math.exp(-x / k));
    return { y: Math.max(0, high * (1 - fall(u) / fall(1))), up: false, open: Math.min(1, (s - UP) / .35), done: u >= 1 };
  }
  /* Is the mouse at one of these boxes, or nearly? off: how far they are out of their place right now; where they belong is what counts. */
  const ROOM = 60, near = (p, boxes, off = { x: 0, y: 0 }) => !!p && boxes.some(r => p.x > r.left - off.x - ROOM && p.x < r.right - off.x + ROOM && p.y > r.top - off.y - ROOM && p.y < r.bottom - off.y + ROOM);
  return { MOODS, EVEN, CROSS, poked, HOLD, near, stroll, pace, stride, push, flight, KINDS, MAX, NAME, EVENTS, BIG, TIPS, CARES, SPEAK, SPOKEN, DEFAULT, clean, speaks, eventOf, pick, withName, arrive, touch, careDue, cared, later };
});
