/* Schedule rules: rows and tasks, who does what, weeks and days, same-day shoots,
   when assets are due, and what saving, moving or deleting has to write.
   Pure functions, no page or network access, so Node can test them.
   In the page this is window.ScheduleRules (SR in js/app.js). */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.ScheduleRules = m; })(globalThis, function () {
  const STAGE_ORDER = ['pre', 'shoot', 'edit', 'design', 'post'];
  /* Stages that can be given a day. Pre-production has none; Posting uses its posting date. */
  const WORK_DAY_STAGES = ['shoot', 'edit', 'design'];
  /* Stages that are made from what was shot. */
  const ASSET_STAGES = ['edit', 'design'];
  const DEFAULT_DAYS = { pre: 0.5, shoot: 0.5, edit: 1, design: 0.5, post: 0 };
  const DEFAULT_SPECIALIST = 'Yiwen';
  const DEFAULT_NOTION = { dc: '16a7ce8e74e18000b10ecfddbe7e1655', '2990': '29c7ce8e74e1807198d0fb297f821fcd' };
  const UNASSIGNED = 'Not assigned', OTHER = 'other:';
  const MAX_NAME = 50, MAX_PEOPLE = 20, MAX_SPAN = 366;
  /* How far a content is, in the words Notion has for it. */
  const STATES = ['none', 'planned', 'going', 'ready', 'posted'], STATUS = { none: 'Planning', planned: 'Done Planning', going: 'Producing', ready: 'Done Production', posted: 'Posted' };
  /* What somebody said about it that no step tells: planned, or, in Notion only, further than its steps are. */
  const PHASES = ['', 'planned', 'producing', 'ready'], SINGLE = 'Static Post - Single Image', FORMATS = ['Meta Reels', 'Static Post - Carousel', SINGLE];

  const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');
  const changed = (a, b) => Object.keys({ ...a, ...b }).some(k => !same(a[k], b[k]));
  /* What b holds that a does not. */
  const diff = (a, b) => { const p = {}; Object.keys({ ...a, ...b }).forEach(k => { if (!same(a[k], b[k])) p[k] = b[k]; }); return p; };
  const nameOf = t => String(t.title || t.item || '');
  const stageIdx = s => STAGE_ORDER.indexOf(s);
  /* Reels are shot and edited, never designed. */
  const stagesFor = type => STAGE_ORDER.filter(s => type !== 'reels' || s !== 'design');
  const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || nameOf(a).localeCompare(nameOf(b)) || String(a.id).localeCompare(String(b.id));

  /* ---------- days and weeks ----------
     Days are 'YYYY-MM-DD' text. A week runs Monday to Sunday and belongs to the month its Monday is in. */
  const parse = ds => { const [y, m, d] = String(ds).split('-').map(Number); return new Date(y, m - 1, d); };
  const pad = n => String(n).padStart(2, '0');
  const text = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function addDays(ds, n) { const d = parse(ds); d.setDate(d.getDate() + n); return text(d); }
  const weekday = ds => (parse(ds).getDay() + 6) % 7;
  function weekStart(ym, w) {
    const [y, m] = String(ym).split('-').map(Number); if (!y || !m || !(w > 0)) return '';
    const first = text(new Date(y, m - 1, 1)), ds = addDays(first, (7 - weekday(first)) % 7 + 7 * (w - 1));
    return ds.slice(0, 7) === ym ? ds : '';
  }
  function weekOf(ds) { const mon = addDays(ds, -weekday(ds)); return { ym: mon.slice(0, 7), w: Math.ceil(Number(mon.slice(8)) / 7) }; }
  const inWeek = (ds, ym, w) => { const r = weekOf(ds); return r.ym === ym && r.w === Number(w); };
  const dayShort = ds => ds ? parse(ds).toLocaleString('en', { weekday: 'short' }) + ' ' + parse(ds).getDate() : '';
  const dayLong = ds => ds ? dayShort(ds) + ' ' + parse(ds).toLocaleString('en', { month: 'short' }) : '';

  /* ---------- several days in a row ----------
     workDate is the first day, span how many days follow it. A step of a single day has no span at all. The length is kept and not the last day, so
     whoever moves the first day, a page from before this included, takes the length along and never makes an end before the start. */
  const spanOf = t => { const n = Number(t.span); return t.workDate && WORK_DAY_STAGES.includes(t.stage) && Number.isInteger(n) && n > 0 && n <= MAX_SPAN ? n : 0; };
  /* The last day, '' without a day. */
  const endOf = t => t.workDate ? addDays(t.workDate, spanOf(t)) : '';
  const nights = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const fitSpan = o => { const n = spanOf(o); if (n) o.span = n; else delete o.span; return o; };

  /* ---------- rows ---------- */
  /* People as they are stored: a Notion id, or 'other:' and a name that may be empty. Once each, whatever the capitals. */
  function cleanPeople(list) {
    const seen = new Set(), out = [], cut = v => Array.from(v.trim()).slice(0, MAX_NAME).join('').trim();
    (Array.isArray(list) ? list : []).forEach(x => {
      const v = String(x ?? '').trim(), n = v.startsWith(OTHER) ? OTHER + cut(v.slice(OTHER.length)) : cut(v), k = n.toLowerCase();
      if (n && !seen.has(k)) { seen.add(k); out.push(n); }
    });
    return out.slice(0, MAX_PEOPLE);
  }
  /* The live channel cuts a list of names at every comma and leaves the database's quotes in. */
  function namesIn(v) {
    if (Array.isArray(v) && !v.some(x => /^\s*"/.test(x))) return v;
    const text = Array.isArray(v) ? v.join(',') : String(v || '').replace(/^\{|\}$/g, '');
    return [...text.matchAll(/"((?:[^"\\]|\\.)*)"|[^,"]+/g)].map(m => m[1] === undefined ? m[0] : m[1].replace(/\\(.)/g, '$1'));
  }
  function rowToTask(r) {
    const t = {
      id: r.id, cid: r.content_id || ('c_' + r.id), month: r.month, week: Number(r.week), stage: r.stage, brand: r.brand || '',
      item: r.item, title: r.title || '', owner: r.owner, people: cleanPeople(namesIn(r.people)), days: Number(r.days) || 0, cycle: r.cycle || r.month,
      date: r.post_date || '', note: r.note || '', done: !!r.done, shot: r.stage === 'shoot' && (!!r.shot || !!r.done),
      doneAt: r.done_at || '', shotAt: r.shot_at || '', workDate: r.work_date || '', assetDate: r.stage === 'shoot' ? r.asset_date || '' : '',
      phase: r.phase || '', plannedAt: r.planned_at || '', format: r.format || '', lead: r.lead || '',
    };
    /* The week was moved by a page that does not know days: the week wins. */
    if (t.workDate && !inWeek(t.workDate, t.month, t.week)) t.workDate = '';
    t.span = r.work_span; return fitSpan(t);
  }
  /* On a shoot, done means the assets were handed over; shot means it was filmed. */
  function taskToRow(t, now) {
    const span = spanOf(t); return {
      id: t.id, content_id: t.cid || ('c_' + t.id), month: t.month, week: Number(t.week), stage: t.stage, brand: t.brand || '',
      item: t.item, title: t.title || '', owner: t.owner, days: Number(t.days) || 0, cycle: t.cycle || t.month,
      post_date: t.date || null, note: t.note || '', done: !!t.done, done_at: t.doneAt || null,
      shot: !!t.shot, shot_at: t.shotAt || null, work_date: t.workDate || null, ...(span ? { work_span: span } : {}), asset_date: t.assetDate || null, people: t.people || [], phase: t.phase || '', planned_at: t.plannedAt || null, format: t.format || '', lead: t.lead || '', updated_at: now || new Date().toISOString(),
    };
  }
  /* New cards that are stored together. The database wants the same columns on every line of one list, so when one of them takes several days, all of them say how many. */
  const taskRows = (list, now) => { const l = list.map(t => taskToRow(t, now)); return l.some(r => r.work_span) ? l.map(r => ({ work_span: 0, ...r })) : l; };
  /* Only the columns that changed, so saving never writes over what someone else changed on the same card. */
  const rowPatch = (was, now) => { const full = t => ({ work_span: 0, ...taskToRow(t, '-') }); return diff(full(was), full(now)); };
  /* The rules every saved task keeps. Returns a copy. A day decides the week. */
  function normTask(t) {
    const o = { ...t, people: cleanPeople(t.people), days: Number(t.days) || 0, workDate: WORK_DAY_STAGES.includes(t.stage) ? (t.workDate || '') : '', assetDate: t.stage === 'shoot' ? t.assetDate || '' : '' };
    if (o.stage === 'post') { o.owner = 'personal'; o.people = []; o.days = 0; }
    if (o.owner === 'outsource') o.days = 0;
    if (o.stage !== 'shoot') { o.shot = false; o.shotAt = ''; }
    if (o.workDate) { const r = weekOf(o.workDate); o.month = r.ym; o.week = r.w; }
    return fitSpan(o);
  }

  /* ---------- who ----------
     owner 'personal' means the Specialist takes part; people holds everyone else.
     people here and below: what Notion knows, [{ id, name, uses }]. */
  const isId = k => /^[0-9a-f]{8}(-?[0-9a-f]{4}){3}-?[0-9a-f]{12}$/i.test(k), alikeKey = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  /* Exactly as Notion writes it. */
  function personName(people, key) {
    const k = String(key || ''); if (k.startsWith(OTHER)) return k.slice(OTHER.length).trim() || 'Others';
    const p = (people || []).find(x => alikeKey(x.id, k)), n = String((p && p.name) || '').trim();
    if (!n) return p || isId(k) ? 'Unknown person' : k;
    return n;
  }
  /* The one chosen in Settings. Nobody chosen: the Yiwen that Notion knows, or the plain word before Notion is connected. */
  function specialistKey(settings, people) {
    const id = settings && settings.specialistId; if (id) return id;
    const p = (people || []).find(x => alikeKey(personName(people, x.id), DEFAULT_SPECIALIST)); return p ? p.id : DEFAULT_SPECIALIST;
  }
  /* lead: the PIC of the content, on each of its cards. It is who "does it myself" means there; a card without one means the Specialist.
     A card that is done keeps its lead, so what was done stays under the name it was done under. */
  function whoKeys(t, specialist) {
    const me = t.lead || specialist; if (t.stage === 'post') return [me];
    const p = t.people || []; return t.owner === 'personal' ? [me, ...p.filter(k => !alikeKey(k, me))] : p.slice();
  }
  /* The task with these people on it. mates: the others filmed that day. A shoot that joins them has no days of its own
     until someone says the new total. */
  function applyWho(row, keys, specialist, { mates = [] } = {}) {
    const me = row.lead || specialist, list = cleanPeople(keys), self = list.some(k => alikeKey(k, me)), o = { ...row, owner: self ? 'personal' : 'outsource', people: list.filter(k => !alikeKey(k, me)) };
    if (!self) o.days = 0; else if (row.owner !== 'personal') o.days = mates.length ? 0 : Number(row.days) || DEFAULT_DAYS[row.stage] || 0;
    return o;
  }
  /* Whoever of them is in Notion: a name that was typed under Others is nobody there. */
  const notionPeople = (t, specialist) => whoKeys(t, specialist).filter(isId);
  /* Empty when only the Specialist does it: that is the usual case and needs no words. */
  function whoLabel(t, specialist, nameOf) {
    const l = whoKeys(t, specialist); if (t.stage === 'post' || (t.owner === 'personal' && l.length < 2)) return '';
    return l.map(nameOf).join(' + ') || UNASSIGNED;
  }
  /* Who can be picked: the Specialist, then the ones used most, then whoever is only in the tasks. */
  function teamOptions(people, tasks, specialist) {
    const one = id => ({ id, name: personName(people, id) }), seen = new Set([specialist.toLowerCase()]), byName = (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    const take = l => l.filter(x => { const k = x.id.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    const known = take((people || []).map(p => ({ ...one(p.id), uses: Number(p.uses) || 0 }))).sort((a, b) => b.uses - a.uses || byName(a, b)).map(({ id, name }) => ({ id, name }));
    /* Not a name-less Others, and not an id Notion does not know any more: neither says who it is. */
    return [one(specialist), ...known, ...take((tasks || []).flatMap(t => t.people || []).filter(k => k !== OTHER && !isId(k)).map(one)).sort(byName)];
  }

  /* The unfinished stage that comes after the posting, '' when none does. rows: the tasks of one content.
     Days are compared when both have one, otherwise weeks. */
  function postTooEarly(rows) {
    const p = (rows || []).find(r => r.stage === 'post'); if (!p || p.done) return '';
    const wk = r => { const k = spanOf(r) ? weekOf(endOf(r)) : { ym: r.month, w: r.week }; return weekStart(k.ym, k.w) || ''; }, late = rows.filter(r => WORK_DAY_STAGES.includes(r.stage) && !stageDone(r) && (r.workDate && p.date ? endOf(r) > p.date : wk(r) > wk(p)));
    return late.map(r => r.stage).sort((a, b) => stageIdx(b) - stageIdx(a))[0] || '';
  }

  /* ---------- names and ticks ---------- */
  const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const PREFIX = new RegExp('^[^\\p{L}\\p{N}]*(?:(?:' + MONTHS + '|campaign)\\s*[-–—|]\\s*(?:(?:reels?|posts?)\\s*[-–—|]\\s*)?|(?:reels?|posts?)\\s*[-–—|]\\s*)', 'iu');
  /* "October- Reels - Ep 2: Sofa" -> "Ep 2: Sofa". The month and type are shown elsewhere. */
  function shortTitle(title) { const s = String(title || '').trim(); return s.replace(PREFIX, '').trim() || s; }

  const isShot = t => !!(t.shot || t.done);
  const stageDone = t => t.stage === 'shoot' ? isShot(t) : !!t.done;
  /* The PIC of a content: the lead of its open cards, the last one in the order of the stages. All done: of the last card. list: one content. */
  function ownerOf(list) {
    const l = [...(list || [])].sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage)), open = l.filter(t => !stageDone(t));
    return ((open.length ? open : l).pop() || {}).lead || '';
  }
  /* Another PIC: the open cards go along, and only those are returned. */
  const setOwner = (list, id) => (list || []).filter(t => !stageDone(t) && (t.lead || '') !== id).map(t => ({ ...t, lead: id }));
  /* ---------- Status and Format ----------
     Both are about the whole content, so they stand on all of its cards. One that knows it is enough: an older page may have added a card without. */
  const phaseOf = l => PHASES[Math.max(0, ...l.map(t => PHASES.indexOf(t.phase || '')))];
  /* l: all cards of one content. The steps say it; what was said by hand only fills in what they cannot tell. */
  function stateOf(l) {
    const posts = l.filter(t => t.stage === 'post'), pre = l.filter(t => t.stage === 'pre'), work = l.filter(t => t.stage !== 'post' && t.stage !== 'pre'), done = work.filter(stageDone).length, said = phaseOf(l);
    if (posts.length && posts.every(stageDone)) return 'posted';
    if (work.length ? done === work.length : said === 'ready') return 'ready';
    if (done || said === 'producing' || said === 'ready') return 'going';
    return said || (pre.length && pre.every(stageDone)) ? 'planned' : 'none';
  }
  /* A content can be filmed more than once: it was not finished, or something was missing. The shoots in the order they happen: what was shot, then by day; without a day,
     at the end of its week. no: 1, 2, … and 0 for one that is alone or for another step. */
  const shootsOf = l => { const at = t => t.workDate || addDays(weekStart(t.month, t.week) || '', 6) || ''; return l.filter(t => t.stage === 'shoot').sort((a, b) => isShot(b) - isShot(a) || at(a).localeCompare(at(b)) || a.id.localeCompare(b.id)); };
  function shootNo(t, l) { if (t.stage !== 'shoot') return 0; const s = shootsOf(l); return s.length > 1 ? s.findIndex(x => x.id === t.id) + 1 : 0; }
  /* Which of them the content is about now: those still to come, else the last one. */
  function shootsNow(l) { const s = shootsOf(l), open = s.filter(t => !isShot(t)); return open.length === s.length ? s : open.length ? open : s.slice(-1); }
  /* The open steps after a shoot that are over before it begins, although they may need what is filmed. */
  function beforeShoot(s, l) {
    const from = s.workDate || weekStart(s.month, s.week), last = t => (t.stage === 'post' ? t.date : endOf(t)) || addDays(weekStart(t.month, t.week) || '', 6);
    return !from ? [] : l.filter(t => (t.stage === 'post' || ASSET_STAGES.includes(t.stage)) && !stageDone(t) && last(t) && last(t) < from).sort((a, b) => stageIdx(a.stage) - stageIdx(b.stage));
  }
  const setPhase = (t, phase, now) => ({ ...t, phase, plannedAt: phase ? t.plannedAt || now : '' });
  /* What has a Status: whatever is a Reels or a Post, or goes out. */
  const hasStatus = l => !!formatOf(l) || l.some(t => t.stage === 'post');
  const formatOf = l => { const item = String((l[0] || {}).item || ''); return /^reel/i.test(item) ? FORMATS[0] : !/^post/i.test(item) ? '' : l.some(t => t.format === SINGLE) ? SINGLE : FORMATS[1]; };
  /* Why a step has no task in Notion. '': it should have one. step: only Shoot, Edit and Design get one. single: a job that is no content, so nobody ever says it is planned.
     done: it is finished, or the content is out. nobody: no one in Notion does it. planning: the content is not planned yet. l: all cards of its content. */
  function taskWait(t, l, specialist) {
    if (!WORK_DAY_STAGES.includes(t.stage)) return 'step'; if (stageDone(t)) return 'done'; const state = stateOf(l);
    return !hasStatus(l) ? 'single' : !notionPeople(t, specialist).length ? 'nobody' : state === 'posted' ? 'done' : state === 'none' ? 'planning' : '';
  }
  /* what: 'stage' (done, or shot for a shoot) or 'asset' (assets handed over, on a shoot).
     A tick that was already on keeps its time. Handing over assets means it was shot; not shot means no assets. */
  function tick(t, what, on, now) {
    const o = { ...t };
    if (t.stage !== 'shoot') { o.done = !!on; o.doneAt = on ? (t.done ? (t.doneAt || '') : now) : ''; return o; }
    if (on || what === 'asset') { o.shot = isShot(t) || !!on; o.shotAt = isShot(t) ? (t.shotAt || '') : on ? now : ''; }
    else { o.shot = false; o.shotAt = ''; o.done = false; o.doneAt = ''; }
    if (what === 'asset') { o.done = !!on; o.doneAt = on ? (t.done ? (t.doneAt || '') : now) : ''; }
    return o;
  }

  /* ---------- same day, one shoot ----------
     Shoots on the same day are filmed together, and so are those with the same first and last day. The Specialist's and fully outsourced ones are two shoots.
     days on each of them holds the total for that day, so it counts once. */
  const dayKey = t => t.stage === 'shoot' && t.workDate ? t.workDate + (spanOf(t) ? '/' + endOf(t) : '') + '|' + t.owner : '';
  function dayMates(t, tasks) { const k = dayKey(t); return k ? (tasks || []).filter(x => x.id !== t.id && dayKey(x) === k) : []; }

  /* One cell's cards. list is what a filter lets through, all is everything: a box keeps acting for the whole day. */
  function dayBoxes(list, all) {
    const out = [], placed = new Set();
    list.forEach(t => {
      const k = dayKey(t);
      if (k && placed.has(k)) return;
      const whole = k ? (all || list).filter(x => dayKey(x) === k) : [];
      if (whole.length < 2) { out.push({ t }); return; }
      placed.add(k);
      out.push({ key: k, date: t.workDate, ...(spanOf(t) ? { end: endOf(t) } : {}), members: list.filter(x => dayKey(x) === k).sort(byDate), all: whole.sort(byDate) });
    });
    return out;
  }
  /* How long a shoot day takes: one number for all of its shoots. They hold the same one; should they not, the longest counts,
     so that no two places on the page add up differently. dayUnsure: they do not agree, somebody has to say it. */
  const dayTotal = list => (list || []).reduce((m, t) => Math.max(m, Number(t.days) || 0), 0), dayUnsure = list => new Set((list || []).map(t => Number(t.days) || 0)).size > 1;
  function selfDays(list) {
    const shoots = new Map();
    const rest = (list || []).reduce((s, t) => {
      if (t.owner !== 'personal' || t.stage === 'post') return s;
      const k = dayKey(t); if (k) { shoots.set(k, Math.max(shoots.get(k) || 0, Number(t.days) || 0)); return s; }
      return s + (Number(t.days) || 0);
    }, 0);
    return [...shoots.values()].reduce((s, n) => s + n, rest);
  }
  /* What a whole new content goes through, one week after another. Nothing for what is a single task. */
  const FLOW = { reels: ['shoot', 'edit', 'post'], post: ['design', 'post'] };
  function flow(type, ym, w) { const mon = weekStart(ym, w); return (FLOW[type] || []).map((stage, i) => { const k = weekOf(addDays(mon, 7 * i)); return { stage, month: k.ym, week: k.w }; }); }

  const overlay = (writes, dels, tasks) => { const m = new Map((tasks || []).map(t => [t.id, t])); writes.forEach(w => m.set(w.id, w)); dels.forEach(id => m.delete(id)); return [...m.values()]; };
  const mateIds = (t, tasks) => [t.id, ...dayMates(t, tasks).map(x => x.id)].sort().join(',');
  /* After writes and dels: a day whose people changed loses its total, because nobody has said what it is now.
     A total typed on typedId goes to its whole day. A day that is all shot keeps its total: it happened.
     A shoot taken out of such a day has none of its own yet, or the total would count twice.
     Returns writes plus every other shoot that changes. */
  function settleDays(writes, dels, tasks, typedId) {
    const gone = new Set(dels || []), before = new Map((tasks || []).map(t => [t.id, t]));
    const after = overlay(writes, [...gone], tasks), out = new Map(writes.map(w => [w.id, w]));
    const put = (t, days) => { if ((Number(t.days) || 0) !== days) out.set(t.id, { ...t, days }); };
    const typed = after.find(t => t.id === typedId && t.stage === 'shoot'), typedKey = typed ? dayKey(typed) : '';
    after.filter(t => t.stage === 'shoot' && t.owner === 'personal').forEach(t => {
      if (typed && t.id === typed.id) return;
      if (typedKey && dayKey(t) === typedKey) { put(t, Number(typed.days) || 0); return; }
      const was = before.get(t.id), mates = [t, ...dayMates(t, after)];
      /* A new shoot changes the people of a day only when somebody was here already. */
      if (was ? mateIds(was, tasks) === mateIds(t, after) : !mates.some(m => before.has(m.id))) return;
      if (!mates.every(isShot)) { put(t, 0); return; }
      const kept = mates.find(m => before.get(m.id) && dayKey(before.get(m.id)) === dayKey(t) && Number(m.days) > 0); put(t, kept ? Number(kept.days) : 0);
    });
    return [...out.values()];
  }

  /* Another week, same weekday. */
  function moveWeek(t, ym, w) { return { ...t, month: ym, week: Number(w), workDate: t.workDate ? addDays(weekStart(ym, w), weekday(t.workDate)) : '' }; }
  /* A posting date decides the week of its Posting card. */
  const postWeek = t => { const k = t.stage === 'post' && t.date ? weekOf(t.date) : null; return k ? { ...t, month: k.ym, week: k.w } : t; };
  /* A Posting card in another week no longer matches its posting date, so the date is cleared on every stage. */
  function planMove(ids, ym, w, tasks) {
    const moving = tasks.filter(t => ids.includes(t.id) && !(t.month === ym && t.week === Number(w))), writes = new Map();
    let dateCleared = false;
    moving.forEach(t => {
      const m = moveWeek(t, ym, w); writes.set(t.id, m);
      if (t.stage === 'post' && t.date && !inWeek(t.date, ym, w)) { dateCleared = true; m.date = ''; tasks.filter(x => x.cid === t.cid && x.id !== t.id).forEach(x => writes.set(x.id, { ...(writes.get(x.id) || x), date: '' })); }
    });
    const out = settleDays([...writes.values()], [], tasks), old = new Map(tasks.map(t => [t.id, t]));
    return { writes: out, dateCleared, daysCleared: out.some(x => Number(old.get(x.id).days) > 0 && !(Number(x.days) > 0)) };
  }
  function planDelete(ids, tasks) { return { writes: settleDays([], ids, tasks), dels: ids.slice() }; }

  /* Shoots that can join this one: other contents, not shot yet, same brand first. Without a day of its own,
     only shoots that already have one, because joining means taking a day. */
  function shotWithOptions(self, tasks) {
    return (tasks || []).filter(x => x.stage === 'shoot' && x.id !== self.id && x.cid !== self.cid && !isShot(x) && (self.workDate || x.workDate))
      .sort((a, b) => ((a.brand === self.brand ? 0 : 1) - (b.brand === self.brand ? 0 : 1)) || byDate(a, b));
  }

  /* The contents that are out: every posting of them is done. A step nobody ticked is then forgotten, not late. */
  function outOf(tasks) { const m = new Map(); (tasks || []).forEach(t => { if (t.stage === 'post') m.set(t.cid, m.get(t.cid) !== false && !!t.done); }); return new Set([...m].filter(([, all]) => all).map(([cid]) => cid)); }

  /* The last shoot of its content, when there is one after this one: what was not handed over yet goes with it, all at once. null: this is the last, or the only one. */
  function lastShoot(shoot, sibs) { const l = shootsOf([shoot, ...(sibs || []).filter(x => x.cid === shoot.cid && x.id !== shoot.id)]).pop(); return l.id === shoot.id ? null : l; }

  /* ---------- assets ----------
     What was shot is handed over before the first edit or design that comes after the shoot.
     The day is worked out, unless somebody chose one (assetDate): that one counts as it is, also when it cannot be right, which clash says:
     'shoot', it is before the shoot; 'use', the stage that needs them has started. auto: the day that is worked out.
     opt: lead (weeks before), workDays, today. null: nothing uses the assets, or it is finished already. */
  function assetPlan(shoot, sibs, opt) {
    const s0 = weekStart(shoot.month, shoot.week); if (!s0 || outOf(sibs).has(shoot.cid) || (!opt.alone && lastShoot(shoot, sibs))) return null;
    let uses = (sibs || []).filter(u => ASSET_STAGES.includes(u.stage) && weekStart(u.month, u.week) >= s0 && !(u.workDate && shoot.workDate && u.workDate < shoot.workDate));
    /* A stage finished before the shoot cannot have used it (a storyboard, say). */
    if (isShot(shoot)) { if (uses.some(u => u.done)) return null; } else uses = uses.filter(u => !u.done);
    uses.sort((a, b) => weekStart(a.month, a.week).localeCompare(weekStart(b.month, b.week)) || (a.workDate || '9').localeCompare(b.workDate || '9') || stageIdx(a.stage) - stageIdx(b.stage));
    /* Filmed once more: what is new has to be handed over as well, although the step that uses it is planned earlier, or was finished without it. */
    if (!uses.length && (sibs || []).some(x => x.stage === 'shoot' && x.id !== shoot.id)) { const all = (sibs || []).filter(x => ASSET_STAGES.includes(x.stage)), open = all.filter(x => !x.done); uses = open.length ? open : isShot(shoot) ? [] : all; }
    const u = uses[0]; if (!u) return null;
    /* A shoot of several days is over on its last one: nothing is handed over before that. */
    const last = endOf(shoot), lastWeek = last ? weekOf(last) : null, s1 = lastWeek ? weekStart(lastWeek.ym, lastWeek.w) : s0, u0 = weekStart(u.month, u.week), early = addDays(u0, -7 * opt.lead), start = early > s1 ? early : s1;
    let due = addDays(start, Math.min(7, Math.max(1, Math.ceil(Number(opt.workDays) || 5))) - 1);
    if (u.workDate && u.workDate < due && u.workDate >= s1) due = u.workDate;
    if (last > due) due = last;
    const auto = due, own = shoot.assetDate || ''; if (own) due = own;
    const late = !shoot.done && opt.today > due, wk = weekOf(own || start), clash = !own ? '' : own < (last || s0) ? 'shoot' : (u.workDate ? own > u.workDate : weekStart(wk.ym, wk.w) > u0) ? 'use' : '';
    return { ym: wk.ym, w: wk.w, due, auto, own: !!own, clash, late, missing: late && opt.today >= u0, use: u };
  }
  /* The same day also after it was ticked: until when it was planned. sibs: the other tasks of the content. */
  const assetDue = (shoot, sibs, opt) => !shoot.done && lastShoot(shoot, sibs) ? null : assetPlan({ ...shoot, done: false }, (sibs || []).map(x => ({ ...x, done: false })), { ...opt, alone: true });
  /* One box per week and due day, with only what is not handed over yet. */
  function assetBoxes(tasks, opt) {
    const kin = new Map(), out = new Map();
    (tasks || []).forEach(t => { if (!kin.has(t.cid)) kin.set(t.cid, []); kin.get(t.cid).push(t); });
    (tasks || []).filter(t => t.stage === 'shoot' && !t.done).forEach(shoot => {
      const plan = assetPlan(shoot, kin.get(shoot.cid), opt); if (!plan) return;
      const k = plan.ym + '|' + plan.w + '|' + plan.due;
      if (!out.has(k)) out.set(k, { key: k, ym: plan.ym, w: plan.w, due: plan.due, late: plan.late, items: [] });
      out.get(k).items.push({ shoot, plan });
    });
    const boxes = [...out.values()].sort((a, b) => a.due.localeCompare(b.due)); boxes.forEach(b => b.items.sort((a, c) => byDate(a.shoot, c.shoot)));
    return boxes;
  }

  /* ---------- saving the editor ----------
     draft: { cid, info, rows, picked, shootId, base: { info, rows } }. base is what the editor opened with:
     only the differences are written, on top of what the schedule holds now, so a change made elsewhere meanwhile stays.
     picked: ids put on the day of shootId here, or null when that was not touched. out: ids taken off it here.
     gone in the result: someone deleted the content meanwhile and nothing was changed here, so it stays deleted. */
  const halfRound = n => Math.round(n * 2) / 2;
  /* Undo inside a draft that is not saved yet. d: the draft, v: what is being looked at, which is no step of its own.
     Typing in one field counts as one step until a pause. */
  function draftSteps(d0, v0) {
    const pack = (d, v) => ({ d: JSON.stringify(d), v: JSON.stringify(v) }), open = s => ({ ...JSON.parse(s.d), ...JSON.parse(s.v) });
    let now = pack(d0, v0), past = [], next = [], last = '', at = 0;
    const go = (from, to) => { if (!from.length) return null; to.push(now); now = from.pop(); last = ''; return open(now); };
    return {
      note(d, v, field = '', ms = 0) {
        const s = pack(d, v); if (s.d === now.d) { now = s; return; }
        if (!field || field !== last || ms - at > 1200) past.push(now);
        now = s; last = field; at = ms; next = [];
      },
      back: () => go(past, next), forward: () => go(next, past),
    };
  }
  const newRow = (stage, o) => ({ id: '', cid: '', stage, owner: 'personal', people: [], workDate: '', assetDate: '', days: DEFAULT_DAYS[stage] || 0, note: '', done: false, shot: false, doneAt: '', shotAt: '', lead: '', ...o });
  function planSave(draft, tasks, o) {
    const live = new Map((tasks || []).map(t => [t.id, t])), base = new Map(draft.base.rows.map(t => [t.id, t]));
    const all = [...live.values()], infoPatch = diff(draft.base.info, draft.info), others = all.filter(t => t.cid === draft.cid && !base.has(t.id));
    const gone = base.size > 0 && !others.length && ![...base.keys()].some(id => live.has(id));
    /* What all steps share, as the schedule has it by now, with what was changed here on top. */
    const here = [...base.keys()].map(id => live.get(id)).find(Boolean) || others[0], info = { ...draft.info, ...(here ? Object.fromEntries(Object.keys(draft.base.info).map(k => [k, k === 'lead' ? ownerOf(all.filter(t => t.cid === here.cid)) : here[k]])) : {}), ...infoPatch };
    /* Another PIC is for the open cards: a done one keeps the name it was done under. */
    const restPatch = Object.fromEntries(Object.entries(infoPatch).filter(([k]) => k !== 'lead')), patchFor = t => 'lead' in infoPatch && !stageDone(t) ? infoPatch : restPatch;
    /* same: what the new cards were called the last time, so that saving once more after a break makes no second set. */
    if (info.brand === 'all') {
      const patchOf = r => base.has(r.id) ? diff(base.get(r.id), r) : null, rows = [...draft.rows.filter(r => gone || !base.has(r.id) || live.has(r.id) || Object.keys(patchOf(r)).length).map(r => live.has(r.id) ? { ...live.get(r.id), ...patchOf(r) } : r), ...others];
      const each = (o.brands || []), ids = o.same || {}, id = k => ids[k] = ids[k] || o.uid(), wk = info.date && weekOf(info.date), at = r => r.stage === 'post' && wk ? { month: wk.ym, week: wk.w } : {}, writes = each.flatMap(b => { const cid = 'c_' + id(b); return rows.map(r => normTask({ ...r, ...info, ...at(r), workDate: '', brand: b, id: id(b + ' ' + r.id), cid, days: halfRound((Number(r.days) || 0) / each.length) })); });
      const old = [...[...base.keys()].filter(id => live.has(id)), ...others.map(t => t.id)];
      return { writes: settleDays(writes, old, tasks), dels: old };
    }
    if (gone && !Object.keys(infoPatch).length && !draft.picked && draft.rows.every(r => base.has(r.id) && !changed(base.get(r.id), r))) return { writes: [], dels: [], gone };
    const writes = new Map(), put = (now, patch) => { const next = normTask({ ...now, ...patch, ...patchFor({ ...now, ...patch }) }); if (changed(now, next)) writes.set(now.id, next); };
    draft.rows.forEach(r => {
      const b = base.get(r.id), now = live.get(r.id), patch = b ? diff(b, r) : {};
      if (b && now) put(now, patch);
      else if (!b || gone || Object.keys(patch).length) writes.set(r.id, normTask({ ...r, ...info, cid: draft.cid }));
    });
    /* Stages someone else added meanwhile belong to the same content. */
    if (Object.keys(infoPatch).length) others.forEach(t => put(t, {}));
    /* A posting date decides the week of the Posting card, and a new one makes sure there is a card. */
    const p = draft.rows.find(r => r.stage === 'post' && (writes.has(r.id) || live.has(r.id))) || others.find(t => t.stage === 'post');
    if (p) {
      const t = writes.get(p.id) || live.get(p.id), wk = t.date && weekOf(t.date);
      if (wk && writes.has(p.id) && (t.month !== wk.ym || t.week !== wk.w)) writes.set(p.id, { ...t, month: wk.ym, week: wk.w });
    } else if (info.date && 'date' in infoPatch) {
      const wk = weekOf(info.date), c = normTask(newRow('post', { ...info, id: o.uid(), cid: draft.cid, month: wk.ym, week: wk.w })); writes.set(c.id, c);
    }
    const S = draft.shootId && (writes.get(draft.shootId) || live.get(draft.shootId));
    if (S && S.stage === 'shoot' && draft.picked) {
      const pick = new Set(draft.picked), out = new Set(draft.out), key = dayKey(S);
      (tasks || []).filter(x => x.stage === 'shoot' && x.cid !== S.cid).forEach(x => {
        if (S.workDate && pick.has(x.id)) { const n = normTask({ ...x, workDate: S.workDate, span: S.span, owner: S.owner, people: S.people }); if (dayKey(x) !== key && changed(x, n)) writes.set(x.id, n); }
        else if (key && dayKey(x) === key && out.has(x.id)) writes.set(x.id, normTask({ ...x, workDate: '' }));
      });
    }
    return { writes: settleDays([...writes.values()], [], tasks, S && S.stage === 'shoot' ? S.id : ''), dels: [] };
  }

  /* ---------- undo ----------
     A step remembers each thing before (was) and after (now). Undo puts back only what the step changed, and only where
     nobody changed it again since. What belongs together goes back together or not at all. */
  const TICKS = ['done', 'doneAt', 'shot', 'shotAt'], WHO = ['owner', 'people'], WHEN = ['month', 'week', 'workDate', 'span'], PLANNED = ['phase', 'plannedAt'];
  /* The database writes the same moment differently than the page does. */
  const alike = (k, a, b) => same(a, b) || (/At$/.test(k) && Date.parse(a) === Date.parse(b));
  function revertFields(step, cur, together) {
    const { was, now } = step, out = { ...cur };
    Object.keys({ ...was, ...now }).filter(k => !alike(k, was[k], now[k])).forEach(k => { if (((together || []).find(g => g.includes(k)) || [k]).every(x => alike(x, cur[x], now[x]))) out[k] = was[k]; });
    return out;
  }
  /* Did somebody work on it since it was added? added: how the page sent it, cur: how it is now. */
  const touched = (added, cur) => { const a = rowToTask(taskToRow(added)); return Object.keys({ ...a, ...cur }).some(k => !alike(k, a[k], cur[k])); };
  /* The contents this step added that somebody else worked on since: they stay, with all their steps. */
  const takenOver = (ops, tasks) => { const now = new Map((tasks || []).map(t => [t.id, t])); return new Set(ops.filter(o => o.kind === 'task' && !o.was && o.now && now.has(o.id) && touched(o.now, now.get(o.id))).map(o => o.now.cid)); };
  /* The task to write, null to delete it, undefined when there is nothing to put back. */
  function revert(step, cur) {
    if (!step.was) return cur && !touched(step.now, cur) ? null : undefined;
    if (!step.now) return cur ? undefined : step.was;
    if (!cur) return undefined;
    const out = normTask(revertFields(step, cur, [TICKS, WHO, PLANNED, cur.stage === 'post' ? [...WHEN, 'date'] : WHEN]));
    return changed(cur, out) ? out : undefined;
  }
  /* The same change once more, after a save that did not arrive, on what is there by now. null: it is there already. undefined: somebody else
     changed the same thing, or something that belongs to it, so it is not for this page to decide. */
  function replay(was, want, cur) {
    const mine = Object.keys({ ...was, ...want }).filter(k => !alike(k, was[k], want[k])), near = new Set(mine.flatMap(k => [TICKS, WHO, PLANNED, [...WHEN, 'date']].find(g => g.includes(k)) || [k]));
    if (mine.every(k => alike(k, cur[k], want[k]))) return null; if ([...near].some(k => !alike(k, cur[k], was[k]))) return undefined;
    return { ...cur, ...Object.fromEntries(mine.map(k => [k, want[k]])) };
  }
  function revertList(was, now, cur) {
    const W = new Map(was.map(t => [t.id, t])), N = new Map(now.map(t => [t.id, t])), here = new Set(cur.map(t => t.id));
    const kept = cur.filter(t => W.has(t.id) || !N.has(t.id) || changed(N.get(t.id), t)).map(t => W.has(t.id) && N.has(t.id) ? revertFields({ was: W.get(t.id), now: N.get(t.id) }, t) : t);
    return [...kept, ...was.filter(t => !N.has(t.id) && !here.has(t.id))];
  }

  /* ---------- two people at once ----------
     base: what both started from, mine: what was made of it here, theirs: what is there by now. Only what changed here goes in. Where both
     changed the same thing, mine counts, or with keep theirs. Things with an id are compared one by one, plain lists as sets. */
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const equal = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => equal(x, b[i])) : isObj(a) && isObj(b) && Object.keys({ ...a, ...b }).every(k => equal(a[k], b[k])));
  function merge(base, mine, theirs, keep) {
    if (equal(base, mine) || equal(mine, theirs)) return theirs; if (equal(base, theirs)) return mine;
    const all = [base, mine, theirs].filter(v => v !== undefined);
    if (all.every(isObj)) { const [b, m, t] = [base || {}, mine || {}, theirs || {}], out = {}; Object.keys({ ...t, ...m }).forEach(k => { const v = merge(b[k], m[k], t[k], keep); if (v !== undefined) out[k] = v; }); return out; }
    if (all.every(v => Array.isArray(v) && v.every(x => !isObj(x) || x.id))) {
      const id = x => isObj(x) ? x.id : x, [B, M, T] = [base, mine, theirs].map(l => new Map((l || []).map(x => [id(x), x]))), moved = !equal([...B.keys()].filter(k => M.has(k)), [...M.keys()].filter(k => B.has(k)));
      /* Gone on one side and untouched on the other: gone. Gone here and changed there, or the other way round: the side that counts. */
      const one = k => { const b = B.get(k), m = M.get(k), t = T.get(k); return b === undefined ? m === undefined ? t : t === undefined ? m : merge(b, m, t, keep) : m === undefined ? keep && !equal(b, t) ? t : undefined : t === undefined ? keep || equal(b, m) ? undefined : m : merge(b, m, t, keep); };
      return [...new Set(moved ? [...M.keys(), ...T.keys()] : [...T.keys(), ...M.keys()])].map(one).filter(x => x !== undefined);
    }
    return keep ? theirs : mine;
  }

  /* The first week that grows past the limit, or null. */
  function overtime(before, after, cap) {
    const week = l => { const m = new Map(); l.forEach(t => { const k = t.month + '|' + t.week; if (!m.has(k)) m.set(k, []); m.get(k).push(t); }); return m; };
    const a = week(before), b = week(after);
    for (const [k, list] of b) { const to = selfDays(list), from = selfDays(a.get(k) || []); if (to > cap && to > from) { const [ym, w] = k.split('|'); return { ym, w: Number(w), from, to }; } }
    return null;
  }

  /* ---------- Notion and settings ---------- */
  /* The Notion page id in a link, or a bare id.
     A page opened as a side peek carries it in p=; otherwise it ends the link's last part, either as
     32 hex characters or dashed, after the page name and a '-'. A name can hold hex letters too, so the
     id must start the part or follow a '-'. */
  function notionId(s) {
    const raw = String(s || '').trim();
    const p = raw.match(/[?&]p=([0-9a-f]{32})(?:[&#]|$)/i);
    if (p) return p[1].toLowerCase();
    const seg = raw.split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop();
    const u = seg.match(/(?:^|-)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
    if (u) return u[1].replace(/-/g, '').toLowerCase();
    const m = seg.match(/(?:^|-)([0-9a-f]{32})$/i);
    return m ? m[1].toLowerCase() : '';
  }
  /* A whole table, however many rows the database gives at once. ask(last key or null) -> { data, count, error };
     count is how many there are after that key. Parts start after the last key, so rows deleted meanwhile hide nobody. */
  async function readAll(ask, key = 'id') {
    const out = [];
    for (let last = null; ;) {
      const { data, count, error } = await ask(last); if (error) throw error;
      out.push(...data); if (count != null && data.length >= count) return out;
      if (!data.length) { if (count) throw new Error('The list broke off'); return out; }
      last = data[data.length - 1][key];
    }
  }
  /* A project that is not worked on for now carries off, the day it was made inactive, and offBy, who did it. Its cards stay as they are; whatever shows, counts, reminds or
     makes something new goes by these two. Whatever saves goes on knowing all of them. */
  const activeBrands = settings => ((settings || {}).brands || []).filter(b => !b.off);
  function inUse(tasks, settings) { const off = new Set(((settings || {}).brands || []).filter(b => b.off).map(b => b.id)); return off.size ? tasks.filter(t => !off.has(t.brand)) : tasks; }
  /* A brand's Notion project is filled in only when the key is missing: '' means it was cleared on purpose. */
  function withDefaults(settings) {
    const s = { ...(settings || {}) };
    delete s.specialist; delete s.team;
    s.specialistId = String(s.specialistId || '');
    /* Everyone has to be known in Notion: there only when it is on. */
    if (s.mustLink !== true) delete s.mustLink;
    s.assetLead = [0, 1, 2].includes(s.assetLead) ? s.assetLead : 1;
    /* Which projects have a month planned, from the dashboard: { '2027-01': ['dc'] }. */
    const planned = s.planned && typeof s.planned === 'object' ? Object.entries(s.planned).filter(([m, l]) => /^\d{4}-\d\d$/.test(m) && Array.isArray(l)) : [];
    if (planned.length) s.planned = Object.fromEntries(planned.map(([m, l]) => [m, [...new Set(l.filter(b => typeof b === 'string'))]])); else delete s.planned;
    s.brands = (s.brands || []).map(b => (!('notion' in b) && DEFAULT_NOTION[b.id]) ? { ...b, notion: DEFAULT_NOTION[b.id] } : b)
      .map(b => { const { off, offBy, ...rest } = b; return /^\d{4}-\d\d-\d\d$/.test(off || '') ? { ...rest, off, ...(offBy ? { offBy: String(offBy) } : {}) } : rest; });
    return s;
  }

  return {
    STAGE_ORDER, stagesFor, draftSteps, WORK_DAY_STAGES, ASSET_STAGES, DEFAULT_DAYS, DEFAULT_SPECIALIST, DEFAULT_NOTION, UNASSIGNED, OTHER, MAX_NAME, MAX_PEOPLE,
    rowToTask, taskToRow, taskRows, normTask, newRow, cleanPeople, personName, specialistKey, whoKeys, applyWho, whoLabel, teamOptions, ownerOf, setOwner, postTooEarly, readAll,
    STATES, STATUS, FORMATS, SINGLE, stateOf, phaseOf, setPhase, formatOf, hasStatus, shortTitle, isShot, stageDone, tick, addDays, weekStart, weekOf, inWeek, dayShort, dayLong, moveWeek, spanOf, endOf, nights, notionPeople, taskWait,
    dayKey, dayMates, dayBoxes, dayTotal, dayUnsure, selfDays, flow, settleDays, planMove, planDelete, shotWithOptions,
    outOf, merge, equal, assetPlan, assetDue, assetBoxes, planSave, postWeek, rowPatch, revert, replay, touched, takenOver, revertFields, revertList, overtime, halfRound, notionId, withDefaults, activeBrands, inUse, shootsOf, shootNo, shootsNow, beforeShoot, lastShoot,
  };
});
