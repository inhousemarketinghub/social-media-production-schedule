/* Who is signed in: name, picture, birthday and who they are in Notion. What is stored of it, and what follows from it.
   Part of My view (look-rules.js), so it goes with the account and only the person sees it. Pure functions, so Node can test them.
   In the page this is window.ProfileRules (PR). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./buddy-rules.js'), () => require('./schedule-rules.js')); else root.ProfileRules = make(root.BuddyRules, () => root.ScheduleRules); })(globalThis, function (BR, schedule) {
  /* notion: who they are there, by the address of the sign-in. wished: the year of the birthday they were last congratulated on. */
  const DEFAULT = { name: '', pic: '', day: 0, month: 0, year: 0, notion: '', only: false, wished: '' };
  /* The years somebody can be born in, the latest first. The year is not needed: the birthday is the day and the month. */
  const OLDEST = 100, years = now => Array.from({ length: OLDEST + 1 }, (_, i) => now.getFullYear() - i), bornIn = v => { const n = Number(v); return Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : 0; };
  const NAME = 24, MAX_PIC = 60000, LAST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], LATE = 3, DAY = 864e5;
  const text = (v, max) => typeof v === 'string' ? [...v.trim()].slice(0, max).join('').trim() : '', whole = (v, max) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= max ? n : 0; };
  /* A photo is a small JPEG the page drew itself. */
  const isPhoto = v => typeof v === 'string' && v.length <= MAX_PIC && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v), buddyOf = v => typeof v === 'string' && v.startsWith('b:') && BR.KINDS.includes(v.slice(2)) ? v.slice(2) : '';
  function clean(raw) {
    const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, month = whole(o.month, 12), day = whole(o.day, 31), notion = typeof o.notion === 'string' && o.notion.length <= 64 ? o.notion : '';
    return { name: text(o.name, NAME), pic: isPhoto(o.pic) || buddyOf(o.pic) ? o.pic : '', day: month ? Math.min(day, LAST[month - 1]) : day, month, year: bornIn(o.year), notion, only: o.only === true && !!notion, wished: /^\d{4}$/.test(o.wished) ? String(o.wished) : '' };
  }

  /* ---------- name and letters ---------- */
  const nameOf = (me, google) => me.name || text(google, 60), wide = s => [...s].reduce((n, c) => n + (c > '\u2E7F' ? 2 : 1), 0);
  /* What the buddies say. A Google account may carry the name of a whole department: too long to call anybody. */
  const callOf = (me, google) => { const n = nameOf(me, google); return me.name || wide(n) <= 17 ? n : ''; };
  function letters(name, mail) {
    const n = name.trim(); if (!n) return ([...mail][0] || '').toUpperCase(); if (/^[\u2E80-\u9FFF]+$/.test(n)) return [...n].slice(-2).join('');
    const w = n.split(/\s+/); return ([...w[0]][0] + (w.length > 1 ? [...w[w.length - 1]][0] : '')).toUpperCase();
  }

  /* ---------- the birthday ---------- */
  /* In that year, as a day. Born on 29 February: the 28th when there is no 29th. */
  const inYear = (me, y) => new Date(y, me.month - 1, me.month === 2 && me.day === 29 && new Date(y, 1, 29).getMonth() !== 1 ? 28 : me.day);
  /* How many days ago the last one was, and in which year. */
  function lastOne(me, now) { if (!me.day || !me.month) return null; const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let d = inYear(me, day.getFullYear()); if (d > day) d = inYear(me, day.getFullYear() - 1); return { ago: Math.round((day - d) / DAY), year: String(d.getFullYear()) }; }
  const isBirthday = (me, now) => { const l = lastOne(me, now); return !!l && l.ago === 0; }, yearOf = (me, now) => (lastOne(me, now) || { year: '' }).year;
  /* 'bday' on the day, 'bdlate' within three days when nobody was here, once a year. */
  const wish = (me, now) => { const l = lastOne(me, now); return !l || l.ago > LATE || me.wished === l.year ? '' : l.ago ? 'bdlate' : 'bday'; };

  /* ---------- whose work ---------- */
  const mine = (t, specialist, who) => !!who && schedule().whoKeys(t, specialist).some(k => k.toLowerCase() === who.toLowerCase());

  return { DEFAULT, NAME, MAX_PIC, LAST, years, clean, isPhoto, buddyOf, nameOf, callOf, letters, isBirthday, yearOf, wish, mine };
});
