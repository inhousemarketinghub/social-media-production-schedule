/* A shoot day in the calendar: who is usually invited, what the event says, and how what the calendar has fits the schedule now.
   The guests, the usual time and the places are part of My view (look-rules.js), so they go with the account and only the person sees
   them. The events themselves are kept by the cloud function (supabase/functions/calendar), which uses this file too. Pure functions, so
   Node can test them. In the page this is window.InviteRules (IR). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.InviteRules = make(); })(globalThis, function () {
  /* guests: { id }, the address. The id lets two devices that each added somebody keep both (schedule-rules.js, merge).
     place: one per brand.
     alert, alertDay: the usual reminders, for an event with hours and for whole days (alertIn). Not there: the setting of Google.
     at: when any of this was last changed by hand. Empty means never: a list nobody touched is not a list that was emptied.
     since: when it was first changed by hand, which says where the list began. Two that began apart are joined, not merged (join). */
  const DEFAULT = { guests: [], from: '10:00', to: '13:00', whole: false, place: {}, at: '', since: '' };
  /* The team works in Malaysia: eight hours ahead of Greenwich all year, no summer time. */
  const ZONE = 'Asia/Kuala_Lumpur', AHEAD = 8, MAX_GUESTS = 12, MAX_MAIL = 120, MAX_PLACE = 160, MAX_PLACES = 30, MAX_TITLE = 120, MAX_NOTES = 3000, SHOWN = 20, DAY = 864e5, LAST = 23 * 60 + 59;
  /* An address as people have them: it starts with a letter or a digit, an apostrophe or a plus may follow (o'connor, mei+shoot),
     and the part after the @ is made of names with dots between them. Anything else is not guessed at. */
  const MAIL = /^[\p{L}\p{N}_][^\s@,;<>"()[\]\\:]*@[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?)+$/u, two = n => String(n).padStart(2, '0');
  const isMail = v => typeof v === 'string' && v.length <= MAX_MAIL && MAIL.test(v);
  const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
  const isTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v), mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), clock = m => two(Math.floor(m / 60)) + ':' + two(m % 60);
  const isStamp = v => typeof v === 'string' && v.length <= 40 && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v));
  const plain = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, text = (v, max) => typeof v === 'string' ? [...v.trim()].slice(0, max).join('').trim() : '';

  /* Reminders, as minutes before the event starts; whole days start at midnight. null: whatever is set in Google Calendar. []: none.
     In My view they are a short text: 'none', '1440,60', or not there. */
  const MAX_ALERT = 40320, isAlerts = v => Array.isArray(v) && v.length <= 5 && v.every((m, i) => Number.isInteger(m) && m >= 0 && m <= MAX_ALERT && v.indexOf(m) === i);
  const alertIn = s => s === undefined ? null : s === 'none' ? [] : s.split(',').map(Number), alertOut = l => !l ? undefined : l.length ? l.join(',') : 'none', isAlertText = s => typeof s === 'string' && (s === 'none' || (/^\d+(,\d+)*$/.test(s) && isAlerts(alertIn(s))));
  /* What is offered. For whole days these are hours of a day before: 360 is 18:00 and 900 is 09:00 of the day before, 2340 is 09:00 two days before. */
  const ALERTS = [10, 30, 60, 120, 1440, 2880], ALERTS_DAY = [360, 900, 2340];
  /* An hour before midnight wakes somebody up: less than a day becomes the evening before, more becomes that morning at nine. */
  const alertsWhole = l => l && [...new Set(l.map(m => m < 1440 ? 360 : Math.min(Math.floor(m / 1440) * 1440 - 540, MAX_ALERT)))].sort((a, b) => a - b);

  function clean(raw) {
    const o = plain(raw), guests = [], place = {}, good = isTime(o.from) && isTime(o.to) && mins(o.to) > mins(o.from);
    for (const g of Array.isArray(o.guests) ? o.guests : []) { const id = g && typeof g.id === 'string' ? g.id.toLowerCase() : ''; if (isMail(id) && guests.length < MAX_GUESTS && !guests.some(x => x.id === id)) guests.push({ id }); }
    for (const [k, v] of Object.entries(plain(o.place))) { const t = text(v, MAX_PLACE); if (k && k.length <= 40 && t && Object.keys(place).length < MAX_PLACES) place[k] = t; }
    return { guests, from: good ? o.from : DEFAULT.from, to: good ? o.to : DEFAULT.to, whole: o.whole === true, place, ...(isAlertText(o.alert) ? { alert: o.alert } : {}), ...(isAlertText(o.alertDay) ? { alertDay: o.alertDay } : {}), at: isStamp(o.at) ? o.at : '', since: isStamp(o.since) ? o.since : '' };
  }
  /* Every change made by hand is stamped. */
  const touch = (cal, now) => ({ ...cal, at: now, since: cal.since || now });
  /* Two lists that began at different moments: a device signed in while the account had lost the list (an older page had saved over
     it), saw nobody, and began again. Neither knows what the other took off, so nothing is taken off: everybody of both stays.
     Where both have a place, the one here counts; the time is that of whoever changed last. */
  const apart = (a, b) => !!a.since && !!b.since && a.since !== b.since;
  function join(mine, theirs) {
    const last = (theirs.at || '') > (mine.at || '') ? theirs : mine, guests = mine.guests.slice(); for (const g of theirs.guests) if (guests.length < MAX_GUESTS && !guests.some(x => x.id === g.id)) guests.push(g);
    return clean({ guests, from: last.from, to: last.to, whole: last.whole, alert: last.alert, alertDay: last.alertDay, place: { ...theirs.place, ...mine.place }, at: last.at, since: [mine.since, theirs.since].filter(Boolean).sort()[0] || '' });
  }

  /* ---------- guests ---------- */
  /* What was typed or pasted, piece by piece: "Mei <mei@example.com>, sam@example.com" gives two. A piece with an @ is an address or
     it is handed back (bad): a part of it is never taken, because that would be somebody else's address. Names are passed over. */
  function find(t) {
    const ok = [], bad = [];
    for (const p of String(t || '').split(/[\s,;<>"()[\]]+/)) { if (!p.includes('@')) continue; const id = p.toLowerCase(); if (!isMail(id)) bad.push(p); else if (!ok.includes(id)) ok.push(id); }
    return { ok, bad };
  }
  /* none: nothing in it has an @. bad: what did not look right. full: the list has no room for all of them. */
  function add(cal, typed) {
    const { ok, bad } = find(typed), guests = cal.guests.slice(); let added = 0, full = false;
    for (const id of ok) { if (guests.some(g => g.id === id)) continue; if (guests.length >= MAX_GUESTS) { full = true; break; } guests.push({ id }); added++; }
    return { cal: { ...cal, guests }, added, bad, none: !ok.length && !bad.length, full };
  }
  const drop = (cal, id) => ({ ...cal, guests: cal.guests.filter(g => g.id !== String(id).toLowerCase()) });
  /* skip: who is left out for this one event. That is never kept: next time everybody is invited again. */
  const invited = (cal, skip = []) => cal.guests.map(g => g.id).filter(id => !skip.includes(id));

  /* ---------- time and place ---------- */
  /* A new start keeps the length. An end that is not after the start is not taken, and nothing starts in the last minute of the day:
     the same object comes back. */
  function times(cal, p) {
    if ('whole' in p) return { ...cal, whole: p.whole === true };
    if ('from' in p) { if (!isTime(p.from) || mins(p.from) >= LAST) return cal; return { ...cal, from: p.from, to: clock(Math.min(mins(p.from) + mins(cal.to) - mins(cal.from), LAST)) }; }
    if ('to' in p) return isTime(p.to) && mins(p.to) > mins(cal.from) ? { ...cal, to: p.to } : cal;
    return cal;
  }
  const placeOf = (cal, brand) => (brand && cal.place[brand]) || '';
  function setPlace(cal, brand, v) { const place = { ...cal.place }, t = text(v, MAX_PLACE); if (!brand) return cal; if (t) place[brand] = t; else delete place[brand]; return { ...cal, place }; }

  /* ---------- the event ---------- */
  const cut = (s, n) => { const a = [...s]; return a.length <= n ? s : n < 1 ? '' : a.slice(0, n - 1).join('').trimEnd() + '…'; };
  /* One content is called by its name. Several shot on the same day are counted: the list is in the notes. */
  function what({ brands = [], contents = [] }) { const b = [...new Set(brands.filter(Boolean))].join(' + '), c = contents.length === 1 ? contents[0] : contents.length > 1 ? `${contents.length} contents` : ''; return cut(flat(['Shooting', b, c].filter(Boolean).join(' · ')), MAX_TITLE); }
  function notes({ contents = [], note = '', home = '' }) {
    const lines = contents.slice(0, SHOWN).map(c => `• ${cut(flat(c.name), MAX_TITLE)}${c.url ? ': ' + c.url : ''}`); if (contents.length > SHOWN) lines.push(`• and ${contents.length - SHOWN} more`);
    return [lines.length ? 'Contents:\n' + lines.join('\n') : '', note.trim() ? 'Note: ' + cut(flat(note.trim()), MAX_NOTES) : '', home ? 'Schedule: ' + home : ''].filter(Boolean).join('\n\n');
  }
  /* Google reads what stands between < and > as part of a page: a note could become a link that says something else. */
  const flat = s => s.replace(/</g, '‹').replace(/>/g, '›');
  /* A short mark of a longer text, to see whether it is still the same. */
  function mark(t) { let a = 0x811c9dc5, b = 5381; for (const c of String(t)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 16777619) >>> 0; b = (Math.imul(b, 33) + n) >>> 0; } return a.toString(36) + '-' + b.toString(36); }
  /* A whole day ends on the next day. */
  const after = day => new Date(Date.parse(day + 'T00:00:00Z') + DAY).toISOString().slice(0, 10);
  /* As a person would say it: "10:00–13:00", or "All day". */
  const when = e => e.whole ? 'All day' : `${e.from}–${e.to}`;

  /* ---------- what the calendar has ---------- */
  const alike = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  /* ids: the shoots of one day. day: '' when they have none. dayOf(id): the day a shoot has now, '' without one, undefined when it is deleted.
     main: the event that is theirs, to be changed when something does not fit. extra: more of them, from when the shoots were on days of
     their own. left: an event of another day that still names them, but belongs to the shoots that stayed there.
     state: none, same, moved (another day), changed (the same day, but others are filmed with it now), unsure (sent to Google, but no
     answer came). old: in the calendar of somebody else on a day that none of its shoots has any more. others: it is in the calendar of somebody else, and in none of our own. away: it is in another Google account of our own. */
  /* Its day, or its first and last one: '2026-12-24/2026-12-26'. A shoot is compared in the same way, so day and dayOf give that too. */
  const span = e => e.until && e.until > e.day ? e.day + '/' + e.until : e.day;
  function match(events, ids, day, dayOf) {
    const own = events.filter(e => e.mine && e.tasks.some(t => ids.includes(t))), stays = e => span(e) !== day && e.tasks.some(t => !ids.includes(t) && dayOf(t) === span(e)), use = own.filter(e => !stays(e)), left = own.filter(stays);
    const main = use.find(e => span(e) === day) || use[0] || null, extra = use.filter(e => e !== main), about = e => !e.mine && e.tasks.some(t => ids.includes(t)), others = !own.length && events.some(e => about(e) && !e.own && span(e) === day), away = own.length ? null : events.find(e => about(e) && e.own) || null;
    const old = events.filter(e => about(e) && !e.own && span(e) !== day && !e.tasks.some(t => !ids.includes(t) && dayOf(t) === span(e)));
    return { main, extra, left, others, old, away, state: main && main.pending ? 'unsure' : main ? span(main) !== day ? 'moved' : extra.length || !alike(main.tasks, ids) ? 'changed' : 'same' : left.length ? 'moved' : 'none' };
  }
  /* The events whose shoots are all deleted now. */
  const orphans = (events, ids, dayOf) => events.filter(e => e.mine && e.tasks.some(t => ids.includes(t)) && e.tasks.every(t => dayOf(t) === undefined));

  /* Our own events still to come that no shoot belongs to any more: somebody else deleted the shoot, or Notion did. */
  const strays = (events, dayOf, from) => events.filter(e => e.mine && !e.pending && e.day >= from && e.tasks.every(t => dayOf(t) === undefined)).sort((a, b) => a.day < b.day ? -1 : 1);

  return { DEFAULT, ZONE, AHEAD, MAX_GUESTS, MAX_PLACE, MAX_TITLE, MAX_NOTES, ALERTS, ALERTS_DAY, isAlerts, alertIn, alertOut, alertsWhole, clean, touch, apart, join, isMail, isDay, isTime, find, add, drop, invited, times, placeOf, setPlace, what, notes, mark, after, when, span, match, orphans, strays };
});
