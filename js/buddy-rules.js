/* Working Buddy, how it thinks: what is stored of a person's choice, what just happened to the schedule, which line comes next,
   and when it is time to look after somebody. Pure functions, so Node can test them. In the page this is window.BuddyRules (BR in js/buddy.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./schedule-rules.js'), () => require('./calendar-rules.js')); else root.BuddyRules = make(root.ScheduleRules, () => root.CalendarRules); })(globalThis, function (SR, calendar) {
  /* The twelve, in the order of the years. */
  const KINDS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'], MAX = 3, NAME = 12, MIN = 60000;
  const EVENTS = ['hi', 'add', 'done', 'all', 'late', 'del', 'undo', 'later', 'sooner', 'edit', 'heavy', 'poke', 'pick', 'land', 'wake', 'well', 'idle', 'chat'];
  /* These are said even to somebody who wants to hear little. */
  const BIG = ['hi', 'add', 'done', 'all', 'late', 'heavy', 'del', 'poke', 'pick', 'land', 'wake', 'well', 'idle'];
  /* What it reminds of, and after how many minutes each is wanted again: only the order comes from this, not how often something is said. */
  const NEED = { water: 100, walk: 120, far: 110, eyes: 170, stretch: 130, wrist: 140, lunch: 0, breath: 120, home: 0 }, CARES = Object.keys(NEED);

  /* ---------- what is stored ---------- */
  const DEFAULT = { on: true, who: ['tiger'], talk: 'all', care: 'hour', skip: [], names: {} };
  const some = (l, of) => Array.isArray(l) ? [...new Set(l)].filter(k => of.includes(k)) : null;
  const nameOf = v => typeof v === 'string' ? [...v.trim()].slice(0, NAME).join('').trim() : '';
  function clean(raw) {
    const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, who = some(o.who, KINDS), names = o.names && typeof o.names === 'object' ? o.names : {};
    return { on: o.on !== false, who: who && (who.length || !o.who.length) ? who.slice(0, MAX) : [...DEFAULT.who], talk: o.talk === 'big' ? 'big' : 'all', care: ['half', 'off'].includes(o.care) ? o.care : 'hour', skip: some(o.skip, CARES) || [],
      names: Object.fromEntries(KINDS.map(k => [k, Object.hasOwn(names, k) ? nameOf(names[k]) : '']).filter(([, n]) => n)) };
  }

  /* ---------- what just happened ----------
     Told from the schedule before and after, so it does not matter which button it was. o: {today, cap: days in a week} */
  function eventOf(before, after, o) {
    const CR = calendar(), was = new Map(before.map(t => [t.id, t])), now = new Set(after.map(t => t.id)), done = SR.stageDone, same = JSON.stringify;
    const added = after.filter(t => !was.has(t.id)), gone = before.filter(t => !now.has(t.id)), both = after.filter(t => was.has(t.id) && was.get(t.id) !== t && same(was.get(t.id)) !== same(t)), ticked = both.filter(t => done(t) && !done(was.get(t.id)));
    if (ticked.length) { const open = l => l.filter(t => !done(t) && CR.dayOf(t) && CR.dayOf(t) <= o.today).length; return { e: open(before) && !open(after) ? 'all' : ticked.some(t => CR.isLate(was.get(t.id), o.today)) ? 'late' : 'done', t: ticked[0] }; }
    const over = (added.length || both.length) && SR.overtime(before, after, o.cap); if (over && over.from <= o.cap) return { e: 'heavy', t: added[0] || both[0], d: over.to };
    if (added.length) return { e: 'add', t: added[0] }; if (gone.length) return { e: 'del', t: gone[0] };
    const again = both.find(t => done(was.get(t.id)) && !done(t)); if (again) return { e: 'undo', t: again };
    const moved = both.find(t => CR.until(t) !== CR.until(was.get(t.id))); if (moved) return { e: CR.until(moved) > CR.until(was.get(moved.id)) ? 'later' : 'sooner', t: moved };
    return both.length ? { e: 'edit', t: both[0] } : null;
  }

  /* ---------- which line ----------
     had: those said before. A line comes back only when all the others had their turn. named: there is a content to put in for {n}. */
  function pick(lines, had, named, random) {
    const fits = lines.filter(s => named || !s.includes('{n}')), any = l => l[Math.floor(random() * l.length)]; let old = had, l = fits.filter(s => !old.includes(s));
    if (!l.length) { old = old.slice(-1); l = fits.filter(s => !old.includes(s)); }
    const line = any(l.length ? l : fits.length ? fits : lines); return { line, had: [...old, line] };
  }

  /* ---------- when to look after somebody ----------
     What the device remembers: start: since when it counts at all, since: at work without a real break, touched: the last sign of life,
     shown: the last time something was said, last: when each thing was, snooze: what comes back in a moment, lunch and home: the day they were said. */
  const BREAK = 10 * MIN, AGAIN = 10 * MIN, HERE = MIN, SETTLE = 2 * MIN, GAP = { hour: 60 * MIN, half: 30 * MIN };
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, clock = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
  function touch(m, now) { return now - m.touched >= BREAK || now < m.touched ? { ...m, since: now, touched: now, snooze: null } : { ...m, touched: now }; }
  function arrive(raw, now) {
    const o = raw && typeof raw === 'object' ? raw : {}, time = v => Number.isFinite(v) && v > 0 && v <= now, last = o.last && typeof o.last === 'object' ? o.last : {}, s = o.snooze;
    if (![o.start, o.since, o.touched].every(time)) return { start: now, since: now, touched: now, shown: 0, last: {}, snooze: null, lunch: '', home: '' };
    return touch({ start: o.start, since: o.since, touched: o.touched, shown: time(o.shown) ? o.shown : 0, last: Object.fromEntries(CARES.filter(k => time(last[k])).map(k => [k, last[k]])), snooze: s && CARES.includes(s.k) && Number.isFinite(s.at) && s.at <= now + AGAIN ? { k: s.k, at: s.at } : null, lunch: String(o.lunch || ''), home: String(o.home || '') }, now);
  }
  /* set: the person's choice. o.full: this week holds more than fits. Nothing for somebody who is not there right now. */
  function careDue(m, now, set, o) {
    const wants = k => !set.skip.includes(k); if (set.care === 'off' || now - m.touched > HERE) return null;
    if (m.snooze && wants(m.snooze.k)) return now >= m.snooze.at ? m.snooze.k : null;
    const h = clock(now), today = dayKey(now); if (now - m.since >= SETTLE) { if (h >= 13 && h < 15 && m.lunch !== today && wants('lunch')) return 'lunch'; if (h >= 18 && m.home !== today && wants('home')) return 'home'; }
    if (now - Math.max(m.since, m.shown) < GAP[set.care]) return null;
    const l = CARES.filter(k => NEED[k] && wants(k) && (k !== 'breath' || o.full)), before = l.reduce((a, k) => (m.last[k] || 0) > (m.last[a] || 0) ? k : a, l[0]), waits = k => (now - (m.last[k] || m.start)) / NEED[k];
    const turn = l.length > 1 && m.last[before] ? l.filter(k => k !== before) : l; return turn.length ? turn.reduce((a, k) => waits(k) > waits(a) ? k : a) : null;
  }
  const cared = (m, k, now) => ({ ...m, shown: now, last: { ...m.last, [k]: now }, snooze: null, ...(k === 'lunch' || k === 'home' ? { [k]: dayKey(now) } : {}) });
  const later = (m, k, now) => ({ ...m, snooze: { k, at: now + AGAIN } });

  return { KINDS, MAX, NAME, EVENTS, BIG, CARES, DEFAULT, clean, eventOf, pick, arrive, touch, careDue, cared, later };
});
