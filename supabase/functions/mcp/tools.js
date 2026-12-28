/* What Claude can do with the schedule. Looking: what is due, one content, the month. Changing: add, change, tick.
   Every change goes through the same rules as on the page (schedule-rules.js), writes only the columns that changed, and only if the card is still
   the one that was read. A tool answers { say } or, when it was not done, { bad: true, say }. */
import * as sr from './schedule-rules.js';
import * as cr from './calendar-rules.js';
import * as dr from './dash-rules.js';
const SR = globalThis.ScheduleRules || sr.default, CR = globalThis.CalendarRules || cr.default, DR = globalThis.DashRules || dr.default;

const STAGES = { pre: 'Pre-production', shoot: 'Shooting', edit: 'Editing', design: 'Designing', post: 'Posting' }, WHEN = ['this_week', 'last_week', 'next_week', 'late'], MOST = 200;
const text = description => ({ type: 'string', description }), yes = description => ({ type: 'boolean', description }), whole = description => ({ type: 'integer', description }), object = (properties, required = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: false });
const DAY = 'YYYY-MM-DD', MONTH = 'YYYY-MM', PROJECT = 'The project, as schedule_choices names it', STAGE = 'Pre-production, Shooting, Editing, Designing or Posting', PEOPLE = 'Who does it, by name. "other: Name" for somebody who is not in Notion.';
const STEP = object({ stage: text(STAGE + '. For Posting use post_date instead.'), day: text('The day it is done, ' + DAY + '. Empty: no day any more, only the week'), end_day: text('When it takes several days in a row: the last one, ' + DAY + '. Empty: a single day. When only day is given, a step of several days moves as a whole and keeps its length'), month: text('Instead of a day: the month of the week, ' + MONTH), week: whole('Instead of a day: the week of that month, 1 to 5'), done_by: { type: 'array', items: { type: 'string' }, description: PEOPLE }, days: { type: 'number', description: 'How many days it takes the specialist. For shoots on the same day: the whole day together.' }, note: text('A note on the card') }, ['stage']), STEPS = description => ({ type: 'array', items: STEP, description });
const OVER = yes('true once the person said yes to more days than a week has'), tool = (name, title, description, inputSchema, annotations) => ({ name, title, description, inputSchema, annotations: { title, openWorldHint: false, ...annotations } }), LOOK = { readOnlyHint: true };
export const TOOLS = [
  tool('show_schedule', 'See the schedule', 'The cards of a week or a month, with day, person and state. Without anything: this week, plus what is late and which assets have to be handed over.', object({ when: { type: 'string', enum: WHEN, description: 'A week seen from today, or everything that is late' }, month: text('Another month, ' + MONTH), week: whole('One week of that month, 1 to 5'), project: text(PROJECT), stage: text(STAGE), person: text('Only what this person does'), include_done: yes('Also what is done already') }), LOOK),
  tool('find_content', 'Find a content', 'Contents by a word in their name.', object({ text: text('A word or a part of the name'), project: text(PROJECT) }, ['text']), LOOK),
  tool('get_content', 'See one content', 'One content with all its steps, its notes and its Notion page. Also gives the version that change_content needs.', object({ content_id: text('From show_schedule or find_content') }, ['content_id']), LOOK),
  tool('month_progress', 'See how the month is going', 'How far every content of a month is, what needs attention, and whether the next month still has to be planned.', object({ month: text(MONTH + '. Without it: this month') }), LOOK),
  tool('schedule_choices', 'See projects, steps and people', 'The names to use for projects, steps and people, and which week it is.', object({}), LOOK),
  tool('add_content', 'Add a content', 'Adds one Reels or Post with its steps. A posting date makes its Posting card.', object({ type: { type: 'string', enum: ['Reels', 'Post'], description: 'Reels or Post' }, name: text('The name of the content'), project: text(PROJECT), post_date: text('The day it is posted, ' + DAY), batch: text('The month it was planned for, ' + MONTH + '. Without it: the month of its first step'), steps: STEPS('The steps before posting, each with a day or a week'), overtime_ok: OVER }, ['type', 'name', 'project']), { readOnlyHint: false, destructiveHint: false, idempotentHint: false }),
  tool('change_content', 'Change a content', 'Changes the name, project, posting date or batch of a content, or the day, week, people, days or note of its steps. Give only what should change. A step that is not there yet is added.', object({ content_id: text('Which content'), version: text('From get_content, so that nothing somebody else changed is written over'), name: text('A new name'), project: text(PROJECT), post_date: text('A new posting date, ' + DAY + '. Empty: no date'), batch: text('Another batch, ' + MONTH), steps: STEPS('The steps to change'), overtime_ok: OVER }, ['content_id', 'version']), { readOnlyHint: false, destructiveHint: true, idempotentHint: true }),
  tool('tick', 'Tick or untick a step', 'Marks a step as done, or as not done. stage: "Plan" says that the content is planned, before any step is done. Content Drafting is the detailed planning of a whole batch: ticked, it makes every content of that batch which is still Planning Done Planning. The Status of a content (Planning, Done Planning, Producing, Done Production, Posted) follows from this by itself. For Shooting, done means it was filmed; what: "assets" means the assets were handed over. For Posting, done means it is posted.', object({ content_id: text('Which content'), stage: text('Plan, ' + STAGE), done: yes('true: done, false: not done'), card_id: text('Only when the content has more than one card for that stage: which one'), what: { type: 'string', enum: ['step', 'assets'], description: 'assets: only for Shooting' } }, ['content_id', 'stage', 'done']), { readOnlyHint: false, destructiveHint: false, idempotentHint: true }),
];

/* A reason to stop that Claude gets to read. */
class No extends Error {}
const no = m => { throw new No(m); }, low = s => String(s).trim().toLowerCase(), todayIn = ms => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);
const str = (v, what, max = 200) => { if (v === undefined) return undefined; if (typeof v !== 'string' || [...v].length > max) no(`${what} has to be text, at most ${max} characters.`); return v.trim(); };
const day = (v, what) => { const s = str(v, what); if (s && (!/^\d{4}-\d\d-\d\d$/.test(s) || SR.addDays(s, 0) !== s)) no(`${what} has to be a day like 2026-12-24 (YYYY-MM-DD).`); return s; };
const month = (v, what) => { const s = str(v, what); if (s !== undefined && !/^20\d\d-(0[1-9]|1[0-2])$/.test(s)) no(`${what} has to be a month like 2026-12 (YYYY-MM).`); return s; };
const weekIn = (ym, w) => { if (!Number.isInteger(w) || w < 1 || !SR.weekStart(ym, w)) no(`${ym} has ${SR.weekStart(ym, 5) ? 5 : 4} weeks. Give week as one of those numbers.`); return w; };
const span = (ym, w) => { const from = SR.weekStart(ym, w); return { month: ym, week: w, from, to: SR.addDays(from, 6) }; };
/* Short, and different as soon as any card of the content is. */
const stamp = rows => { let h = 5381; for (const c of rows.map(r => r.id + '@' + r.updated_at).sort().join()) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return 'v' + h.toString(36) + rows.length; };
function known(args, schema, at = '') { if (!args || typeof args !== 'object' || Array.isArray(args)) no((at || 'The question') + ' has to be a list of names and values.'); const odd = Object.keys(args).find(k => !Object.hasOwn(schema.properties, k)); if (odd) no(`${at ? at + ': t' : 'T'}here is no "${odd.slice(0, 40)}". Possible: ${Object.keys(schema.properties).join(', ')}.`); }

export function makeTools({ rest, now, uid }) {
  const today = todayIn(now());
  async function world() {
    const [rows, people, [meta]] = await Promise.all([rest.all('sm_tasks', 'id'), rest.all('sm_notion_people', 'id'), rest.ask('GET', 'sm_meta', { select: 'value', key: 'eq.settings' })]), settings = SR.withDefaults(meta ? meta.value : null), tasks = rows.map(SR.rowToTask), specialist = SR.specialistKey(settings, people), cap = Number(settings.workDays) || 5;
    const nameOf = k => SR.personName(people, k), team = SR.teamOptions(people, tasks, specialist), opt = { lead: settings.assetLead, workDays: cap, today }, every = settings.brands || [], brands = SR.activeBrands(settings), live = SR.inUse(tasks, settings), label = b => b.short && low(b.short) === low(b.name) ? b.short : b.name || b.short;
    const projectOf = id => { const b = every.find(x => x.id === id); return b ? label(b) : id === 'all' ? 'All projects' : id || 'General'; }, stateOf = t => SR.stageDone(t) ? 'done' : CR.isLate(t, today) ? 'late' : 'open';
    const kind = t => /^reel/i.test(t.item) ? 'Reels' : /^post/i.test(t.item) ? 'Post' : t.item, of = cid => tasks.filter(t => t.cid === cid).sort((a, b) => SR.STAGE_ORDER.indexOf(a.stage) - SR.STAGE_ORDER.indexOf(b.stage) || a.id.localeCompare(b.id));
    const asleep = b => no(`${label(b)} is inactive, so it is put away and nothing in it can be seen or changed here. An admin can make it active again in Schedule: Settings, Projects.`);
    const project = v => { const s = str(v, 'project'); if (s === undefined) return undefined; if (low(s) === 'general') return ''; const b = every.find(x => [x.id, x.name, x.short].some(n => n && low(n) === low(s))); return b ? b.off ? asleep(b) : b.id : no(`There is no project "${s}". Projects: ${brands.map(label).join(', ')}.`); };
    const stage = v => { const s = low(str(v, 'stage') || ''), id = Object.keys(STAGES).find(k => k === s || low(STAGES[k]) === s); return id || no(`There is no stage "${s}". Stages: ${Object.values(STAGES).join(', ')}.`); };
    const person = v => { const s = str(v, 'A name', SR.MAX_NAME + 8) || no('A name is empty.'), m = /^other:\s*(.*)$/i.exec(s); if (m) return SR.OTHER + m[1]; const named = team.filter(p => low(p.name) === low(s)), inNotion = named.filter(p => !p.id.startsWith(SR.OTHER)), l = inNotion.length ? inNotion : named; return l.length === 1 ? l[0].id : no(`${l.length ? 'More than one person is called' : 'Nobody is called'} "${s}". People: ${team.map(p => p.name).join(', ')}. For somebody who is not in Notion write "other: ${s}".`); };
    /* One card as Claude reads it. */
    const card = t => ({ card_id: t.id, content_id: t.cid, content: t.title || t.item, type: kind(t), project: projectOf(t.brand), stage: STAGES[t.stage], week: `${t.month} week ${t.week}`, ...(CR.dayOf(t) ? { day: CR.dayOf(t) } : {}), ...(SR.spanOf(t) ? { until: SR.endOf(t) } : {}), done_by: SR.whoKeys(t, specialist).map(nameOf), ...(t.owner === 'personal' && t.stage !== 'post' ? { days: t.days || 'not said yet' } : {}), state: stateOf(t), ...(t.stage === 'shoot' && SR.isShot(t) ? { assets: t.done ? 'handed over' : 'not handed over yet' } : {}), ...(t.date && t.stage !== 'post' ? { posts_on: t.date } : {}), batch: t.cycle, ...(t.phase ? { planned: true } : {}), ...(t.note ? { note: t.note } : {}) });
    const content = cid => { const l = of(cid), t = l[0]; return { content_id: cid, content: t.title || t.item, type: kind(t), project: projectOf(t.brand), batch: t.cycle, posts_on: t.date || 'no date yet', format: SR.formatOf(l) || 'none', status: SR.STATUS[SR.stateOf(l)] }; };
    const full = cid => ({ ...content(cid), version: stamp(rows.filter(r => (r.content_id || 'c_' + r.id) === cid)), steps: of(cid).map(t => { const { content_id, content: c, type, project: p, batch, posts_on, ...rest } = card(t); return rest; }) });
    const need = v => { const id = str(v, 'content_id') || no('Say which content: content_id, from show_schedule or find_content.'); const [t] = of(id); if (!t) no('That content is not in the schedule any more.'); const b = every.find(x => x.id === t.brand); return b && b.off ? asleep(b) : id; };
    return { rows, tasks, live, people, settings, specialist, cap, opt, brands, label, team, nameOf, projectOf, of, project, stage, person, card, content, full, need };
  }
  const sorted = l => l.sort((a, b) => SR.weekStart(a.month, a.week).localeCompare(SR.weekStart(b.month, b.week)) || (CR.dayOf(a) || '9').localeCompare(CR.dayOf(b) || '9') || SR.STAGE_ORDER.indexOf(a.stage) - SR.STAGE_ORDER.indexOf(b.stage) || a.id.localeCompare(b.id));
  const cards = (w, l) => ({ cards: sorted(l).slice(0, MOST).map(w.card), ...(l.length > MOST ? { more: `${l.length - MOST} more are not shown. Ask for one week or one project.` } : {}) });

  /* ---------- writing ---------- */
  /* before and after of what a card shows, only where it differs. */
  function changes(w, writes) {
    const old = new Map(w.tasks.map(t => [t.id, t]));
    return writes.map(t => { const a = old.has(t.id) ? w.card(old.get(t.id)) : null, b = w.card(t), head = { card_id: t.id, content: b.content, stage: b.stage }; if (!a) return { ...head, added: true }; const keys = Object.keys({ ...a, ...b }).filter(k => k !== 'card_id' && JSON.stringify(a[k]) !== JSON.stringify(b[k])), pick = o => Object.fromEntries(keys.map(k => [k, o[k] ?? ''])); return { ...head, before: pick(a), after: pick(b) }; });
  }
  async function save(w, writes, cid, o) {
    const raw = new Map(w.rows.map(r => [r.id, r])), old = new Map(w.tasks.map(t => [t.id, t])), list = writes.filter(t => !old.has(t.id) || Object.keys(SR.rowPatch(old.get(t.id), t)).length); if (!list.length) return { say: 'It is already like that. Nothing was changed.' };
    const after = [...w.tasks.filter(t => !list.some(x => x.id === t.id)), ...list], over = SR.overtime(w.live, SR.inUse(after, w.settings), w.cap); if (over && !o.overtime_ok) no(`Not saved yet. ${over.ym} week ${over.w} goes from ${over.from} to ${over.to} days for ${w.nameOf(w.specialist)}, more than the ${w.cap} days of a week. Ask the person whether that is all right; if so, send the same again with overtime_ok: true.`);
    /* Days of a shoot are for everything filmed that day. When a shoot leaves such a day, nobody can work out the days that are left. */
    const bare = list.filter(t => t.stage === 'shoot' && t.owner === 'personal' && !t.days && old.has(t.id) && old.get(t.id).days > 0); if (bare.some(t => t.cid === cid)) no('Not saved yet. This was filmed together with others on that day, and the days were for all of them. Ask how many days this Shooting takes now, and give it as days on Shooting.');
    const at = new Date(now()).toISOString(), fresh = list.filter(t => !old.has(t.id)), done = []; let lost = null;
    /* The cards that are there first: if one of them changed meanwhile, nothing new is added on top of it. */
    for (const t of list.filter(t => old.has(t.id))) { const back = await rest.ask('PATCH', 'sm_tasks', { id: 'eq.' + t.id, updated_at: 'eq.' + raw.get(t.id).updated_at }, { ...SR.rowPatch(old.get(t.id), t), updated_at: at }, 'return=representation'); if (!back || !back.length) { lost = t; break; } done.push(t); }
    if (!lost && fresh.length) { await rest.ask('POST', 'sm_tasks', null, SR.taskRows(fresh, at), 'return=minimal'); done.push(...fresh); }
    if (lost) return { bad: true, say: `Somebody changed "${SR.shortTitle(lost.title) || lost.item}" (${STAGES[lost.stage]}) meanwhile, so it was left as it is. ${done.length ? 'Saved before that: ' + JSON.stringify(changes(w, done)) : 'Nothing was saved.'} Look at it again with get_content.` };
    const early = SR.postTooEarly(after.filter(t => t.cid === cid)), next = await world(), warnings = [...(early ? [`Posting is before ${STAGES[early]}.`] : []), ...bare.map(t => `"${SR.shortTitle(t.title) || t.item}" (${t.cid}) is still filmed on ${t.workDate}, but its days were for the whole day before. Ask how many days it takes now, and set them.`)];
    const more = o.more && o.more.n ? o.more : null, own = more ? list.filter(t => t.cid === cid) : list;
    return { say: { saved: true, changes: changes(w, own), ...(more ? { also: `${more.n} content${more.n === 1 ? '' : 's'} of the ${more.month} batch ${more.n === 1 ? 'is' : 'are'} ${o.on ? 'Done Planning now. One that is not planned yet can be put back: tick with stage Plan and done false' : 'back to Planning'}.` } : {}), ...(warnings.length ? { warnings } : {}), content: next.of(cid).length ? next.full(cid) : undefined } };
  }
  /* One step as it was asked for, on top of row. isNew: it needs a day or a week. all: every card, to see who else is filmed that day. */
  function step(w, row, s, isNew) {
    const name = STAGES[row.stage]; let r = { ...row }; if (row.stage === 'post' && ['day', 'end_day', 'month', 'week', 'done_by', 'days'].some(k => s[k] !== undefined)) no('For Posting use post_date: its card stands in the week of that date.');
    const d = day(s.day, `The day of ${name}`), ym = month(s.month, `The month of ${name}`); if (d && !SR.WORK_DAY_STAGES.includes(row.stage)) no(`${name} has no day, only a week. Give month and week.`); if (d && (ym || s.week !== undefined)) no(`${name}: give a day or a week, not both.`); if (!d && !ym !== (s.week === undefined)) no(`${name}: a week needs both month and week.`);
    if (d) { const k = SR.weekOf(d); r = { ...r, workDate: d, month: k.ym, week: k.w }; } else if (ym) { const wk = weekIn(ym, s.week); r = row.month && SR.weekStart(row.month, row.week) ? { ...r, month: ym, week: wk, workDate: row.workDate ? SR.addDays(SR.weekStart(ym, wk), (new Date(row.workDate + 'T00:00:00Z').getUTCDay() + 6) % 7) : '' } : { ...r, month: ym, week: wk }; } else if (isNew) no(`${name} needs a day or a week.`);
    if (s.day !== undefined && !d) r.workDate = '';
    const e = day(s.end_day, `The last day of ${name}`); if (e && !SR.WORK_DAY_STAGES.includes(row.stage)) no(`${name} has no day, only a week.`); if (e && !r.workDate) no(`${name}: a last day needs a first day. Give day too.`); if (e && e < r.workDate) no(`${name}: the last day is before the first one.`); if (s.end_day !== undefined) r.span = e ? SR.nights(r.workDate, e) : 0;
    if (s.note !== undefined) r.note = str(s.note, 'A note', 2000);
    if (s.done_by !== undefined) { if (!Array.isArray(s.done_by)) no('done_by has to be a list of names.'); r = SR.applyWho(r, s.done_by.map(w.person), w.specialist); }
    if (s.days !== undefined) { if (typeof s.days !== 'number' || !(s.days > 0) || s.days > 31) no(`The days of ${name} have to be a number above 0.`); if (r.owner !== 'personal') no(`${name} is not done by ${w.nameOf(w.specialist)}, so it has no days.`); r.days = s.days; }
    r = SR.normTask(r);
    /* Who else is filmed that day changed: the days on the card are for the whole day, and only a person knows them. */
    const mates = t => SR.dayMates(t, w.tasks), key = t => mates(t).map(x => x.id).sort().join(); if (r.stage === 'shoot' && r.owner === 'personal' && s.days === undefined && mates(r).length && !SR.isShot(r) && (isNew || key(r) !== key(row))) no(`${mates(r).map(x => `"${SR.shortTitle(x.title) || x.item}"`).join(', ')} is filmed on that day too. Ask how many days the whole day takes together, and give it as days on Shooting.`);
    return r;
  }
  const list = v => { if (v === undefined) return []; if (!Array.isArray(v) || v.length > 10) no('steps has to be a list.'); v.forEach(s => known(s, STEP, 'A step')); return v; };
  function steps(w, l, draft, type) {
    const seen = new Set(); l.forEach(s => {
      const id = w.stage(s.stage); if (seen.has(id)) no(`${STAGES[id]} is in the steps twice.`); seen.add(id); const there = draft.rows.filter(r => r.stage === id); if (there.length > 1) no(`This content has ${there.length} cards for ${STAGES[id]}. Change it in Schedule itself.`);
      if (!there.length && !SR.stagesFor(type).includes(id)) no(`A Reels has no ${STAGES[id]} step.`); if (!there.length && id === 'post') no('For Posting use post_date: that makes its card.');
      const row = there[0] || SR.newRow(id, { id: uid(), cid: draft.cid, month: '', week: 0, lead: draft.info.lead || '' }), r = step(w, row, s, !there.length); draft.rows = there.length ? draft.rows.map(x => x.id === row.id ? r : x) : [...draft.rows, r]; if (id === 'shoot') draft.shootId = s.days !== undefined ? r.id : '';
    });
  }

  const RUN = {
    async show_schedule(a) {
      const w = await world(), k = SR.weekOf(today), ym = month(a.month, 'month'), who = a.person === undefined ? null : low(w.nameOf(w.person(a.person))), brand = w.project(a.project), stage = a.stage === undefined ? '' : w.stage(a.stage); if (a.when !== undefined && !WHEN.includes(a.when)) no(`when has to be one of: ${WHEN.join(', ')}.`); if (a.when && ym) no('Give when or month, not both.'); if (a.week !== undefined && !ym) no('week needs a month.');
      const out = SR.outOf(w.live), fits = t => (brand === undefined || t.brand === brand || t.brand === 'all') && (!stage || t.stage === stage) && (!who || SR.whoKeys(t, w.specialist).some(x => low(w.nameOf(x)) === who)), late = w.live.filter(t => fits(t) && CR.isLate(t, today) && !out.has(t.cid));
      if (a.when === 'late') return { say: { today, ...cards(w, late) } };
      const mon = SR.addDays(SR.weekStart(k.ym, k.w), { last_week: -7, next_week: 7 }[a.when] || 0), at = SR.weekOf(mon), one = ym ? a.week !== undefined && { ym, w: weekIn(ym, a.week) } : at, l = w.live.filter(t => fits(t) && (one ? (t.month === one.ym && t.week === one.w) || goesInto(t, one) : t.month === ym) && (a.include_done || !SR.stageDone(t)));
      /* Several days that began before this week and are not over. */
      function goesInto(t, k1) { const from = SR.weekStart(k1.ym, k1.w); return SR.spanOf(t) > 0 && t.workDate < from && SR.endOf(t) >= from; }
      const now = !ym && (!a.when || a.when === 'this_week'), boxes = !now || stage ? [] : SR.assetBoxes(w.live, w.opt).filter(b => b.due <= SR.addDays(mon, 6)).flatMap(b => b.items.filter(i => fits(i.shoot)).map(i => ({ content_id: i.shoot.cid, content: i.shoot.title || i.shoot.item, project: w.projectOf(i.shoot.brand), due: b.due, late: b.late })));
      return { say: { today, ...(one ? { week: span(one.ym, one.w) } : { month: ym }), ...cards(w, l), ...(now ? { late: sorted(late.filter(t => !l.includes(t))).slice(0, 50).map(w.card), assets_to_hand_over: boxes } : {}) } };
    },
    async find_content(a) {
      const w = await world(), q = low(str(a.text, 'text') || no('Give a word of the name.')), brand = w.project(a.project), ids = [...new Set(w.live.filter(t => (brand === undefined || t.brand === brand) && low(t.title + ' ' + t.item).includes(q)).sort((x, y) => (y.date || y.month).localeCompare(x.date || x.month)).map(t => t.cid))]; return { say: { contents: ids.slice(0, 25).map(w.content), ...(ids.length > 25 ? { more: `${ids.length - 25} more. Use a longer word.` } : {}) } };
    },
    async get_content(a) { const w = await world(), cid = w.need(a.content_id), [l] = await rest.ask('GET', 'sm_notion_links', { select: 'page_id,state', content_id: 'eq.' + cid }), page = l && l.page_id && ['new', 'ok'].includes(l.state) ? SR.notionId(l.page_id) : ''; return { say: { ...w.full(cid), ...(page ? { notion: 'https://www.notion.so/' + page } : {}) } }; },
    async month_progress(a) {
      const w = await world(), here = SR.weekOf(today).ym, ym = month(a.month, 'month') || here, l = DR.contents(w.live, ym), plan = DR.toPlan({ tasks: w.live, settings: w.settings, today }), p = plan && DR.planning(today), counts = Object.fromEntries(DR.STATES.map(s => [SR.STATUS[s], l.filter(c => c.state === s).length]));
      return { say: { month: ym, counts, contents: l.map(c => ({ content_id: c.cid, content: c.post.title || c.post.item, project: w.projectOf(c.post.brand), posts_on: c.post.date || 'no date yet', status: SR.STATUS[c.state] })), ...(ym === here ? { needs_attention: DR.attention(w.live, today, w.opt).map(x => ({ content_id: x.t.cid, content: x.t.title || x.t.item, project: w.projectOf(x.t.brand), about: x.kind === 'plan' ? 'Not planned yet, although its batch is drafted' : x.asset ? `Assets were due ${x.due}` : `${STAGES[x.t.stage]} is ${x.kind === 'late' ? 'late' : `not done, and it is posted ${x.post.date || 'this week'}`}` })) } : {}), ...(plan && plan.length && ym === here ? { next_month_to_plan: { month: p.month, projects: plan.map(w.projectOf) } } : {}) } };
    },
    async schedule_choices() { const w = await world(), k = SR.weekOf(today), names = t => SR.stagesFor(t).map(s => STAGES[s]); return { say: { today, week: span(k.ym, k.w), projects: w.brands.map(w.label), stages: { Reels: names('reels'), Post: names('post') }, people: w.team.map(p => p.name), specialist: w.nameOf(w.specialist), days_in_a_week: w.cap } }; },
    async add_content(a) {
      const w = await world(), type = { reels: 'Reels', post: 'Post' }[low(str(a.type, 'type') || '')] || no('type has to be Reels or Post.'), title = str(a.name, 'name') || no('Give the content a name.'), brand = w.project(a.project) ?? no(`Say which project: ${w.brands.map(w.label).join(', ')}.`), date = day(a.post_date, 'post_date') || '', l = list(a.steps), batch = month(a.batch, 'batch');
      if (!l.length && !date) no('Give it at least one step, or a post_date.'); /* It belongs to the person whose Claude this is, when Notion knows them. */
      const lead = String(await rest.rpc('sm_me').catch(() => '') || ''), draft = { cid: 'c_' + uid(), info: { lead }, rows: [], picked: null, out: [], shootId: '', base: { info: {}, rows: [] } }; steps(w, l, draft, type.toLowerCase()); const first = [...draft.rows].sort((x, y) => SR.weekStart(x.month, x.week).localeCompare(SR.weekStart(y.month, y.week)))[0];
      draft.info = { item: type, brand, title, cycle: batch || (first ? first.month : SR.weekOf(date).ym), date, lead }; return save(w, SR.planSave(draft, w.tasks, { uid, brands: [] }).writes, draft.cid, a);
    },
    async change_content(a) {
      const w = await world(), cid = w.need(a.content_id), v = str(a.version, 'version') || no('version is missing. Read the content with get_content first.'), old = w.full(cid); if (v !== old.version) no('Somebody changed this content since you read it, so nothing was saved. This is how it is now: ' + JSON.stringify(old));
      const rows = w.of(cid), t = rows[0], info = { item: t.item, brand: t.brand, title: t.title, cycle: t.cycle, date: t.date, phase: t.phase, plannedAt: t.plannedAt, format: t.format, lead: SR.ownerOf(rows) }, draft = { cid, info: { ...info }, rows: rows.map(r => ({ ...r })), picked: null, out: [], shootId: '', base: { info: { ...info }, rows } };
      if (rows.some(r => r.brand === 'all')) no('This is for all projects. Change it in Schedule itself.');
      if (a.name !== undefined) draft.info.title = str(a.name, 'name') || no('The name cannot be empty.'); if (a.project !== undefined) draft.info.brand = w.project(a.project); if (a.batch !== undefined) draft.info.cycle = month(a.batch, 'batch'); if (a.post_date !== undefined) draft.info.date = day(a.post_date, 'post_date');
      /* What was asked for is compared with every card, not only the first: if only half of it was saved last time, the rest follows now. */
      Object.entries({ name: 'title', project: 'brand', batch: 'cycle', post_date: 'date' }).forEach(([k, i]) => { if (a[k] !== undefined) draft.base.info[i] = {}; });
      steps(w, list(a.steps), draft, /^reel/i.test(t.item) ? 'reels' : 'post'); return save(w, SR.planSave(draft, w.tasks, { uid, brands: [] }).writes, cid, a);
    },
    async tick(a) {
      if (low(str(a.stage, 'stage') || '') === 'plan') {
        const w = await world(), cid = w.need(a.content_id), l = w.of(cid); if (typeof a.done !== 'boolean') no('done has to be true or false.'); if (!SR.hasStatus(l)) no('Only a content that is posted can be planned.'); if (a.done && SR.phaseOf(l)) return { say: 'It is already like that. Nothing was changed.' };
        return save(w, l.map(t => SR.setPhase(t, a.done ? 'planned' : '', new Date(now()).toISOString())), cid, { overtime_ok: true });
      }
      const w = await world(), cid = w.need(a.content_id), id = w.stage(a.stage), only = str(a.card_id, 'card_id'), all = w.of(cid).filter(t => t.stage === id), l = only ? all.filter(t => t.id === only) : all, assets = a.what === 'assets'; if (typeof a.done !== 'boolean') no('done has to be true or false.'); if (a.what !== undefined && !['step', 'assets'].includes(a.what)) no('what has to be step or assets.'); if (assets && id !== 'shoot') no('Only Shooting has assets.'); if (!all.length) no(`This content has no ${STAGES[id]} step.`); if (!l.length) no(`There is no such card for ${STAGES[id]} in this content.`);
      if (l.length > 1) no(`This content has ${l.length} cards for ${STAGES[id]}. Ask which one is meant, and give its card_id: ${l.map(t => `${t.id} (${CR.dayOf(t) || `${t.month} week ${t.week}`}${SR.stageDone(t) ? ', done' : ''})`).join(', ')}.`);
      if (!a.done && !assets && id === 'shoot' && l[0].done) no('Not saved yet. The assets of this Shooting were handed over, and taking back the filming takes that back too. Ask the person whether that is meant. If so, first untick the assets (what: "assets", done: false), then the Shooting.');
      const ticked = l.map(t => SR.tick(t, assets ? 'asset' : 'stage', a.done, new Date(now()).toISOString())), more = DR.carry(w.live, ticked);
      /* The batch first, the tick last: broken off halfway, the same tick once more does the rest. */
      return save(w, [...more.writes, ...ticked], cid, { overtime_ok: true, more, on: a.done });
    },
  };
  return async (name, args) => { try { known(args, TOOLS.find(t => t.name === name).inputSchema); return await RUN[name](args); } catch (e) { if (e instanceof No) return { bad: true, say: e.message }; throw e; } };
}
