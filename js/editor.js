/* The editor: one draft of a whole content with all its stages. Every field changes only the draft and the sheet is
   drawn again from it; Save works out the differences (SR.planSave) and writes them in one go.
   ed: { isNew, cid, info, rows, cur, asset, picked, out, shootId, base, first, type, infoOpen, crew, crew0, steps, field, practice }
   practice: a sample of the tutorial. It is drawn like any other, but nothing of it is saved, deleted or copied, and it knows nothing of the real cards.
   base: what the schedule held when it opened. first: the draft as it opened, to know whether something changed. */
let ed = null;
const sheet = $('#taskSheet');
/* What is picked under Format, by the names of Notion. single is a Post too, only its Format differs. ITEM: the short word on the cards. */
const TYPES = [['reels', SR.FORMATS[0]], ['post', SR.FORMATS[1]], ['single', SR.SINGLE], ['plan', 'Content Planning'], ['draft', 'Content Drafting'], ['other', 'Other']];
const ITEM = { reels: 'Reels', post: 'Post' }, itemFor = type => ITEM[type] || TYPES.find(x => x[0] === type)[1];
const typeOf = item => { const t = itemType(item); return t !== 'general' ? t : item === 'Content Planning' ? 'plan' : item === 'Content Drafting' ? 'draft' : 'other'; };
const isContent = () => ed.type === 'reels' || ed.type === 'post', typeKey = () => ed.type === 'post' && ed.info.format === SR.SINGLE ? 'single' : ed.type;
const isFormat = key => key === 'single' || key in ITEM;
const FIRST_STAGE = { reels: 'shoot', post: 'design', plan: 'pre', draft: 'pre', other: 'design' };
const curRow = () => ed.rows.find(r => r.id === ed.cur) || ed.rows[0];
const inLine = l => { const s = SR.shootsOf(l); return [...l].sort((a, b) => stageIdx(a.stage) - stageIdx(b.stage) || s.indexOf(a) - s.indexOf(b) || a.id.localeCompare(b.id)); };
/* Shoot, and from the second on Shoot 2. */
const wordOf = (r, s) => { const n = SR.shootNo(r, ed.rows); return n > 1 ? _t`Shoot ${n}` : s.short; };
const isSaved = r => !!state.tasks[r.id] || !!(ed && ed.practice && !ed.isNew);
/* The PIC of the content: whoever makes it, until somebody picks another. A card that is done keeps the name it was done under.
   selfOf: who "does it myself" means on a card while it is being edited. */
const meNow = () => (window.Profile && Profile.person && Profile.person()) || '';
const selfOf = r => (isSaved(r) && SR.stageDone(r) ? r.lead : ed.info.lead) || specialist(), asSelf = r => ({ ...r, lead: selfOf(r) });
const isDirty = () => JSON.stringify([ed.info, ed.rows, ed.picked]) !== JSON.stringify([ed.first.info, ed.first.rows, null]);
const draftOf = () => ({ info: ed.info, rows: ed.rows, picked: ed.picked, out: ed.out, type: ed.type, flow: !!ed.flow, own: ed.own || [] }), lookOf = () => ({ cur: ed.cur, asset: ed.asset, infoOpen: ed.infoOpen, shootId: ed.shootId, crew: ed.crew, crew0: ed.crew0 });
const startSteps = () => { ed.steps = SR.draftSteps(draftOf(), lookOf()); };
/* The type of a new content: what the filters say, unless that type has no such stage. */
const typeFor = p => { const v = p.type === 'single' ? 'post' : p.type || 'reels'; return p.stage && !SR.stagesFor(v).includes(p.stage) ? 'post' : v; };
const timed = r => r.owner === 'personal' && r.stage !== 'post';

/* ---------- open and close ---------- */
/* phase: planned or not, format: which kind of Post. They are about the whole content, so one card that knows is enough. */
const infoOf = t => { const l = [t, ...siblings(t)]; return { item: t.item, brand: t.brand, title: t.title, cycle: t.cycle, date: t.date, phase: SR.phaseOf(l), plannedAt: (l.find(x => x.plannedAt) || {}).plannedAt || '', format: l.some(x => x.format === SR.SINGLE) ? SR.SINGLE : '', lead: SR.ownerOf(l) }; };
const newInfo = (type, p, month, date) => ({ item: itemFor(type), brand: firstBrand(p), title: '', cycle: p.cycle || month, date, phase: '', plannedAt: '', format: p.type === 'single' && type === 'post' ? SR.SINGLE : '', lead: meNow() });
function openTask(id, o = {}) {
  const t = id && state.tasks[id]; if (id && !t) return;
  if (t) { startEditor({ cid: t.cid, cur: t.id, info: infoOf(t), rows: [t, ...siblings(t)], asset: !!o.asset }, o.from); return; }
  const p = { ...filterPreset(), ...o.preset }, type = typeFor(p), at = p.day ? SR.weekOf(p.day) : null, month = at ? at.ym : p.month || ui.month, stage = p.stage || FIRST_STAGE[type];
  const week = at ? at.w : p.week || (month === NOW.ym ? NOW.w : 1), who = p.owner || 'personal', whole = o.preset ? [] : flowRows(type, month, week, p.owner);
  /* From the toolbar: the whole content, stage after stage. From the plus of a week or a day: one stage, for a single job. */
  if (whole.length) { startEditor({ isNew: true, flow: true, who, info: newInfo(type, p, month, ''), rows: whole }, o.from); return; }
  const row = SR.newRow(stage, { id: uid(), month, week, workDate: p.day && SR.WORK_DAY_STAGES.includes(stage) ? p.day : '', owner: stage === 'post' ? 'personal' : p.owner || 'personal' });
  startEditor({ isNew: true, fixed: !!p.stage, flow: !o.preset, who, info: newInfo(type, p, month, p.day && stage === 'post' ? p.day : ''), rows: [row] }, o.from);
}
/* The stages of a whole content, from the week it starts in. */
const flowRows = (type, ym, w, owner) => SR.flow(type, ym, w).map(f => SR.newRow(f.stage, { id: uid(), month: f.month, week: f.week, owner: f.stage === 'post' ? 'personal' : owner || 'personal' }));
/* on: every stage of its type, off: only the first. What is there of the same stage stays as it is. */
function setFlow(on) {
  ed.flow = on; const a = ed.rows[0], keep = r => { const x = ed.rows.find(y => y.stage === r.stage); return !x ? r : (ed.own || []).includes(x.id) || x === a ? x : { ...x, month: r.month, week: r.week }; }, who = a.stage === 'post' ? ed.who : a.owner, posts = ed.rows.some(r => r.stage === 'post'), want = on ? flowRows(ed.type, a.month, a.week, who) : [];
  ed.rows = want.length ? want.map(keep) : [ed.rows.find(r => r.stage === FIRST_STAGE[ed.type]) || SR.newRow(FIRST_STAGE[ed.type], { id: uid(), month: a.month, week: a.week, owner: FIRST_STAGE[ed.type] === 'post' ? 'personal' : who || 'personal', note: a.note })];
  if (!ed.rows.some(r => r.id === ed.cur)) ed.cur = ed.rows[0].id; if (posts) noPosting(); watchCrew(true);
}
/* A posting date makes a Posting card when it is saved. Whoever took that stage out did not want one. */
function noPosting() { if (!ed.info.date || ed.rows.some(r => r.stage === 'post')) return; ed.info.date = ''; toast(_t('Posting Date cleared too'), 3000); }
/* How many cards a new content will really have. */
const toMake = () => ed.rows.length + (ed.info.date && ed.info.brand !== 'all' && !ed.rows.some(r => r.stage === 'post') ? 1 : 0);
/* A whole content is planned a week apart. When its first stage moves the others follow, but not one whose week somebody chose. */
function follow(r) {
  if (!ed.flow || !ed.isNew) return; if (r !== ed.rows[0]) { ed.own = [...(ed.own || []), r.id]; return; }
  /* The first one here need not be the first of its type: that one may have been taken out. */
  const f = SR.flow(ed.type, r.month, r.week), k = f.findIndex(x => x.stage === r.stage); if (k < 0) return;
  f.slice(k + 1).forEach(({ stage }, i) => { const to = f[i + 1], x = ed.rows.find(y => y.stage === stage); if (x && !(ed.own || []).includes(x.id) && !(x.stage === 'post' && ed.info.date)) { x.month = to.month; x.week = to.week; x.workDate = ''; delete x.span; } });
}
const filterPreset = () => ({ ...(ui.brand !== 'all' && { brand: ui.brand }), ...(ui.owner !== 'all' && { owner: ui.owner }), ...(ui.type !== 'all' && { type: ui.type }), ...(ui.months.length === 1 && { cycle: ui.months[0] }) });
const firstBrand = p => p.brand || (brandsNow()[0] || GENERAL).id;

function startEditor(o, from) {
  /* A sample never takes the place of what somebody is working on. */
  if (o.practice && ed && !ed.practice) return;
  const rows = inLine(clone(o.rows));
  ed = { isNew: false, cid: cidOf(), cur: rows[0].id, asset: false, picked: null, out: [], infoOpen: !!o.isNew, ...o, rows };
  ed.type = typeOf(ed.info.item);
  ed.base = ed.isNew ? { info: {}, rows: [] } : { info: clone(ed.info), rows: clone(rows) };
  watchCrew(ed.isNew); ed.first = { info: clone(ed.info), rows: clone(ed.rows) }; startSteps(); drawEditor(false); openOv('#taskOv', from); sheet.querySelector('.sh-b').scrollTop = 0;
  if (ed.isNew && matchMedia('(pointer:fine)').matches) setTimeout(() => { const f = sheet.querySelector('#eTitle,#eItem'); if (f && ed && ed.isNew) { f.focus({ preventScroll: true }); if (ed.copy) f.select(); } }, 60);
}
function shutEditor() { ed = null; closeMenu(); closeOv('#taskOv'); }
async function closeEditor() {
  if (!ed) return;
  if (canWrite && !ed.practice && isDirty() && await ask(_t('Discard changes?'), _t('This task has changes that are not saved yet.'), [{ label: _t('Keep editing'), value: null, cls: 'ink' }, { label: _t('Discard'), value: 'go', cls: 'danger' }]) !== 'go') return;
  shutEditor();
}

/* ---------- the shoot day ----------
   The others filmed on this day: whoever the schedule has on the same day, plus picked, without out. */
const crewNow = r => { if (ed.practice) return []; const on = SR.dayMates(r, allTasks()); if (!ed.picked || r.id !== ed.shootId) return on; const add = ed.picked.filter(id => !on.some(x => x.id === id)).map(id => state.tasks[id]).filter(Boolean); return [...on.filter(x => !ed.out.includes(x.id)), ...add]; };
const crewOf = r => r.stage !== 'shoot' || ed.info.brand === 'all' ? [] : crewNow(r);
const crewKey = r => crewOf(r).map(x => x.id).sort().join(',');
/* fresh: a new shoot. When its day has others already, it does not bring its usual days along: how long the day takes together is asked. */
function watchCrew(fresh) { const s = curRow().stage === 'shoot' ? curRow() : ed.rows.find(r => r.stage === 'shoot'); ed.shootId = s ? s.id : ''; ed.crew = s ? crewKey(s) : ''; ed.crew0 = { key: fresh ? '' : ed.crew, days: s ? s.days : 0, on: s ? SR.dayKey(s) : '' }; if (fresh && ed.crew) s.days = 0; }
const asSaved = () => { ed.picked = null; ed.out = []; };
/* Other people on the day: its total is not known any more. The same people again: the old total is back. All shot: it happened. But a shoot that
   leaves such a day has no days of its own yet, or they would count twice, and one that joins such a day takes the total that is there. */
function recount(r) {
  if (r.stage !== 'shoot') return; ed.shootId = r.id;
  const key = crewKey(r); if (key === ed.crew) return; ed.crew = key;
  const now = crewOf(r); if (key === ed.crew0.key && (key || SR.dayKey(r) === ed.crew0.on || !ed.crew0.key)) r.days = ed.crew0.days; else if (![r, ...now].every(SR.isShot)) r.days = 0;
  else if (SR.dayKey(r) !== ed.crew0.on) r.days = (now.find(x => x.days > 0) || { days: 0 }).days;
}
/* span: how many days follow it, for what takes several. */
function setDay(r, ds, span) { r.workDate = ds; if (ds && span > 0) r.span = span; else delete r.span; if (ds) { const w = SR.weekOf(ds); r.month = w.ym; r.week = w.w; } if (r.stage === 'shoot') { asSaved(); recount(r); } }
/* The days wait here while a stage is outsourced, so putting the Specialist back brings them back too. */
function setWho(r, keys) {
  const was = r.owner, kept = ed.kept = ed.kept || {}; if (was === 'personal') kept[r.id] = r.days;
  Object.assign(r, { ...SR.applyWho({ ...asSelf(r), days: was === 'personal' ? r.days : kept[r.id] }, keys, specialist(), { mates: crewOf({ ...r, owner: 'personal' }) }), lead: r.lead });
  if (r.owner !== was && r.stage === 'shoot') { asSaved(); recount(r); }
}
function joinShoot(r, id) {
  const x = state.tasks[id]; if (!x) return;
  /* No day here yet: this shoot joins the other one, with its day and its people. */
  if (!r.workDate) { r.owner = x.owner; r.people = x.people.slice(); setDay(r, x.workDate, SR.spanOf(x)); follow(r); }
  else { ed.picked = [...(ed.picked || []), id]; ed.out = ed.out.filter(o => o !== id); recount(r); }
}
function setPostDate(ds) { ed.info.date = ds; const p = ed.rows.find(r => r.stage === 'post'); if (p && ds) { const w = SR.weekOf(ds); p.month = w.ym; p.week = w.w; } }
function setWeek(r, ym, w) {
  Object.assign(r, SR.moveWeek(r, ym, w));
  if (r.stage === 'shoot') { asSaved(); recount(r); }
  if (r.stage === 'post' && ed.info.date && !SR.inWeek(ed.info.date, ym, w)) { ed.info.date = ''; toast(_t('Posting Date cleared, set it again')); }
}

/* ---------- drawing ---------- */
const opt = (v, l, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
const line = (key, label, body, id) => `<div class="gr" data-key="${key}" data-leave>${id ? `<label for="${id}">${label}</label>` : `<span class="gl">${label}</span>`}<div class="gv">${body}</div></div>`;
const seg = (what, items, cur, label) => `<div class="seg" role="group" aria-label="${label}"><i class="thumb" data-live></i>${items.map(([v, l]) => `<button type="button" data-e="${what}" data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
/* A day in words, like on the cards. Pressing it opens the small month (day-pick.js). The year only when it is far away. */
const dayWords = (v, end) => !v ? _t('Choose a day') : daysText(v, end, true) + (Math.abs(Date.parse(v) - Date.parse(today())) > 180 * 864e5 ? ' ' + v.slice(0, 4) : '');
const dayPill = (id, name, v, end) => `<button type="button" class="plain dpill${v ? '' : ' none'}" id="${id}" data-e="pickday" data-v="${id}" aria-haspopup="dialog" aria-label="${name}, ${dayWords(v, end)}">${dayWords(v, end)}</button>`;
const dateField = (id, name, v, end) => `${dayPill(id, name, v, end)}${v ? `<button type="button" class="round x sm" data-e="nodate" data-v="${id}" aria-label="${_t('Clear the date')}" title="${_t('Clear the date')}"></button>` : ''}`;
function weekOpts(ym, w) {
  const months = new Set([ym]); for (let m = addMonths(NOW.ym, -4), end = addMonths(NOW.ym, 9); m <= end; m = addMonths(m, 1)) months.add(m);
  return [...months].sort().map(m => `<optgroup label="${monthLabel(m)}">${Array.from({ length: weeksIn(m) }, (_, i) => opt(m + '|' + (i + 1), `${weekName(m, i + 1)} · ${weekRange(m, i + 1)}`, ym + '|' + w)).join('')}</optgroup>`).join('');
}
/* Other contents with the same topic, one card of each. Capitals, blanks and the kind of apostrophe make no difference, and neither does
   the month in front. Two that share a topic already are left alone: it is said about a new content, or when the topic is changed. */
function sameTopic() {
  if (isJob()) return [];
  const key = t => SR.shortTitle(String(t || '').normalize('NFKC')).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim(), k = key(ed.info.title); if (!k || k === key(ed.base.info.title)) return [];
  const seen = new Set([ed.cid]); return liveTasks().filter(t => key(t.title) === k && !seen.has(t.cid) && seen.add(t.cid));
}
/* What the title at the top is: the topic, or the name of a task that has none. Content Planning and Drafting are called that until somebody
   types another name; what they are stays in item, so their tick keeps its meaning. */
const isJob = () => ed.type === 'plan' || ed.type === 'draft', named = () => isContent() || isJob() || ed.info.title || ed.base.info.title ? 'title' : 'item';
function typeName(v) { ed.bare = !v; ed.info.title = isJob() && v.trim() === ed.info.item ? '' : v; }
/* A new one belongs to the batch people work on by then, until somebody picks one. */
function autoBatch() { if (ed.isNew && !ed.copy && !ed.ownBatch) ed.info.cycle = isJob() ? window.DashRules.batchFor(ed.rows[0]) : ed.first.info.cycle; }
/* It is typed right there. data-t: the same words once more behind it, so the box is as high as they need (app.css). */
function titleBox() {
  const k = named(), v = ed.info[k] || (isJob() && !ed.bare ? ed.info.item : ''); if (!canWrite) return esc(v || ed.info.item);
  const [id, label, hint, max] = isJob() ? ['eTitle', _t('Name'), ed.info.item, 300] : k === 'title' ? ['eTitle', _t('Topic'), _t('Type the topic here'), 300] : ['eItem', _t('Task'), _t('Name of the task'), 200];
  return `<span class="ed-t" data-t="${esc(v || hint)}"><textarea id="${id}" data-i="${k}" rows="1" aria-label="${label}" placeholder="${hint}" maxlength="${max}" enterkeyhint="done">${esc(v)}</textarea></span>`;
}
const oneLine = v => v.replace(/\s*[\r\n]+\s*/g, ' ');
function topicNote() {
  const l = sameTopic(); return l.length ? `<p class="gf late ed-same" data-key="i:same" role="status">${_t`Topic already used: ${esc(metaLine(l[0]))}${l.length > 1 ? ` ${_t`and ${l.length - 1} more`}` : ''}`}</p>` : '';
}
/* Everyone Notion knows can be the PIC. Without one the Specialist is shown, and nothing is written until somebody picks. */
function ownerLine() {
  const now = ed.info.lead || specialist(), fixed = !canWrite || (!ed.isNew && ed.rows.length > 0 && ed.rows.every(r => isSaved(r) && SR.stageDone(r)));
  const list = SR.teamOptions(state.people.filter(p => p.name), [], now);
  return line('i:lead', 'PIC', `<select id="eLead" data-i="lead" data-say="${_t('The PIC looks after this content and posts it. It starts as whoever made it.')}"${fixed ? ` disabled title="${_t('Every step is done, so the name stays')}"` : ''}>${list.map(p => opt(p.id, p.name, now)).join('')}</select>`, 'eLead');
}
function infoHtml() {
  const i = ed.info, brands = [...brandsNow(), GENERAL, ALLB]; if (!brands.some(b => b.id === i.brand)) brands.push(brandOf(i.brand));
  return `<div data-key="info" data-leave><div class="grp">${line('i:brand', _t('Project'), `<select id="eBrand" data-i="brand">${brands.map(b => opt(b.id, b.name, i.brand)).join('')}</select>`, 'eBrand')}`
    + line('i:kind', _t('Kind'), seg('kind', [['content', _t('Content')], ['task', _t('Task')]], isContent() ? 'content' : 'task', _t('Kind')))
    + line('i:type', !isContent() ? _t('Task') : _t('Format'), `<select id="eType" data-i="type">${TYPES.filter(x => isFormat(x[0]) === isContent()).map(([v, l]) => opt(v, v === 'other' ? _t('Other') : l, typeKey())).join('')}</select>`, 'eType')
    + (ed.isNew && !ed.copy && !ed.fixed && isContent() ? line('i:flow', _t('Make'), seg('flow', [[1, _t('All stages')], [0, _t('One stage')]], ed.flow ? 1 : 0, _t('How much to make'))) : '')
    + (ed.type === 'other' && named() !== 'item' ? line('i:item', _t('Name'), `<input class="plain" id="eItem" data-i="item" value="${esc(i.item)}" placeholder="${_t('Name of the task')}" maxlength="200">`, 'eItem') : '')
    + line('i:cycle', _t('Batch'), `<select id="eCycle" data-i="cycle">${monthOpts(addMonths(NOW.ym, -8), addMonths(NOW.ym, 14), i.cycle)}</select>`, 'eCycle') + line('i:date', _t('Posting Date'), dateField('eDate', _t('Posting Date'), i.date), 'eDate') + ownerLine()
    + `</div><p class="gf">${_t('Shared by every stage of this content.')}</p></div>`;
}
/* The Status follows from the steps. Only that a content is planned has to be said, with the first circle; a step that is done says it too. */
const hasStatus = () => isContent() || ed.rows.some(r => r.stage === 'post');
const stateWith = phase => SR.stateOf(ed.rows.map(r => ({ ...r, phase }))), statusNow = () => stateWith(ed.info.phase);
const planTab = () => { const on = statusNow() !== 'none', at = on && stampText(ed.info.plannedAt); return `<button type="button" class="${on ? 'ok' : ''}" data-key="tab:plan" data-e="plan" aria-pressed="${on}" title="${on ? _t('Planned') + (at ? ' · ' + at : '') : _t('Press when the content is planned')}"><i>${on ? ICON.check : Look.icon('pre')}</i>${_t('Plan')}</button>`; };
function pressPlan() {
  if (stateWith('') !== 'none') { toast(_t('A step is done already, so it counts as planned.'), 3200); return; }
  Object.assign(ed.info, ed.info.phase ? { phase: '', plannedAt: '' } : { phase: 'planned', plannedAt: new Date().toISOString() }); drawEditor();
}
/* Assets are no card of their own: they are ticked on the shoot they come from. But they have a page here, with only what is about them. */
const hasAssets = r => r.stage === 'shoot' && ed.info.brand !== 'all' && (r.done || !!assetInfo(r, ed.rows.filter(x => x.id !== r.id))), onAsset = () => !!ed.asset && hasAssets(curRow());
function tabsHtml() {
  const mid = onAsset();
  return `<div class="stabs" data-key="tabs" role="group" aria-label="${_t('Stages')}">${STAGES.map(s => {
    const l = s.id === 'shoot' ? SR.shootsOf(ed.rows) : ed.rows.filter(r => r.stage === s.id), plan = s.id !== 'pre' || !hasStatus() ? '' : !l.length || (ed.info.phase && !l.every(SR.stageDone)) ? planTab() : ''; if (plan && !l.length) return plan;
    /* Handing over the footage is no stage of its own, but it stands between them, so the line shows it too. */
    const asset = at => { const lit = mid && at.id === ed.cur; return hasAssets(at) ? `<button type="button" class="mid${lit ? ' on' : ''}${at.done ? ' ok' : ''}" data-key="tab:asset" data-asset="${esc(at.id)}" aria-pressed="${lit}" aria-label="${_t`Assets, ${at.done ? _t('handed over') : _t('not handed over yet')}`}"><i>${at.done ? ICON.check : Look.icon('asset')}</i>${_t('Assets')}</button>` : ''; };
    /* A Pre-production card says it as well. Said in Notion while that card is still open, the circle is there too, to take it back. */
    return plan + l.map(r => `<button type="button" data-key="tab:${esc(r.id)}" data-row="${esc(r.id)}" class="${r.id === ed.cur && !mid ? 'on' : ''}${SR.stageDone(r) ? ' ok' : ''}" aria-pressed="${r.id === ed.cur && !mid}"><i>${SR.stageDone(r) ? ICON.check : Look.icon(s.id)}</i>${wordOf(r, s)}</button>${asset(r)}`).join('') || (canWrite && SR.stagesFor(ed.type).includes(s.id) ? `<button type="button" class="add" data-key="add:${s.id}" data-addst="${s.id}" aria-label="${_t`Add ${s.name}`}" title="${_t`Add ${s.name}`}"><i>+</i>${s.short}</button>` : '');
  }).join('')}</div>`;
}
function whoHtml(r) {
  const keys = SR.whoKeys(asSelf(r), specialist());
  return (keys.map(k => `<span class="chip${k === selfOf(r) ? ' self' : ''} pic">${personPic(k)}<span>${esc(personName(k))}</span><button type="button" data-e="unwho" data-v="${esc(k)}" aria-label="${_t`Remove ${esc(personName(k))}`}">×</button></span>`).join('') || `<span class="chip tbd"><span>${_t(SR.UNASSIGNED)}</span></span>`) + `<button type="button" class="addb" data-e="who">${_t('+ Add')}</button>`;
}
/* Someone without a Notion account: a line for the name, which may stay empty. */
const othersHtml = r => r.people.map((k, n) => k.startsWith(SR.OTHER) ? line('r:oth' + n, _t('Others'), `<input class="plain" id="eOth${n}" data-r="oth" data-n="${n}" value="${esc(k.slice(SR.OTHER.length))}" placeholder="${_t('Name (optional)')}" maxlength="${SR.MAX_NAME}" autocomplete="off">`, 'eOth' + n) : '').join('');
function openWho(b, r) {
  const now = SR.whoKeys(asSelf(r), specialist()), inNotion = new Set(state.people.map(p => p.id)), hint = id => id === selfOf(r) ? 'PIC' : inNotion.has(id) ? '' : _t('Not in Notion');
  const list = SR.teamOptions(state.people, allTasks(), selfOf(r)).filter(p => !now.includes(p.id)).map(p => ({ v: p.id, l: p.name, ic: personPic(p.id), hint: hint(p.id) }));
  openMenu(b, [...list, ...(now.includes(SR.OTHER) ? [] : [{ v: SR.OTHER, l: _t('Others'), ic: '<i class="pav none" aria-hidden="true">+</i>', hint: _t('Not in Notion'), keep: true, cls: list.length ? 'sep' : '' }])], { tall: true, find: _t('Search a name'), pick: k => {
    setWho(r, [...now, k]); drawEditor(); const f = k === SR.OTHER && matchMedia('(pointer:fine)').matches && sheet.querySelector('#eOth' + r.people.indexOf(k)); if (f) setTimeout(() => f.focus(), 40);
  } });
}
function assetLine(r) {
  const p = assetInfo(r, ed.rows.filter(x => x.id !== r.id)), later = !r.done && SR.lastShoot(r, ed.rows);
  /* One hand-over for all: said here, ticked there. */
  if (later && assetInfo(later, ed.rows.filter(x => x.id !== later.id))) return line('r:asset', _t('Assets'), `<span>${_t`Handed over together, after Shoot ${SR.shootNo(later, ed.rows)}`}</span>`);
  if (!p && !r.done) return '';
  let txt = `${_t('Handed over ·')} ` + (stampText(r.doneAt) || _t('Time not recorded')), late = false;
  if (!r.done) {
    const gap = Math.round((new Date(SR.weekStart(p.use.month, p.use.week)) - new Date(SR.weekStart(p.ym, p.w))) / 6048e5), use = stageOf(p.use.stage).short.toLowerCase(); late = today() > p.due || p.clash === 'shoot';
    txt = `${today() > p.due ? _t('Was due') : _t('Hand over by')} ${SR.dayLong(p.due)} · ${p.clash === 'shoot' ? _t('Before the shoot') : p.own ? _t('Date chosen by hand') : gap < 0 ? _t`For ${use}, planned earlier` : (gap ? _t`${gap} week${gap > 1 ? 's' : ''} before ${use}` : `${_t('Same week as')} ` + use) + ` (${weekName(p.use.month, p.use.week)})`}`;
  }
  return line('r:asset', _t('Assets'), `<label class="ack"><span class="${late ? 'late' : ''}">${txt}</span><input type="checkbox" class="tick lg" data-r="asset" ${r.done ? 'checked' : ''} aria-label="${_t('Assets handed over')}"></label>`);
}
/* The page of the assets: handed over or not, until when, for which step, and from which day. The day is worked out until somebody picks one. */
function assetPage(r) {
  const p = assetInfo(r, ed.rows.filter(x => x.id !== r.id)), late = !r.done && !!p && today() > p.due, gap = p ? Math.round((new Date(SR.weekStart(p.use.month, p.use.week)) - new Date(SR.weekStart(p.ym, p.w))) / 6048e5) : 0;
  return `<div class="grp">${line('a:status', _t('This step'), `${r.done ? stampBtn(r, true) : ''}${seg('ast', [[0, _t('To do')], [1, _t('Handed over')]], r.done ? 1 : 0, _t('This step'))}`)}`
    + (p ? line('a:due', _t('Assets Date'), `${late ? `<small class="late">${_t('Late')}</small>` : ''}${dayPill('eHand', _t('Assets Date'), p.due)}`, 'eHand') + line('a:for', _t('Needed for'), `<span>${stageOf(p.use.stage).name} · ${weekName(p.use.month, p.use.week)}${gap > 0 ? _t`, ${gap} week${gap > 1 ? 's' : ''} later` : gap ? '' : _t(', same week')}</span>`) : '')
    + line('a:shoot', _t('Shoot Date'), `<span>${r.workDate ? stepDays(r, true) : _t('No day yet')} · ${SR.isShot(r) ? _t('Shot') : _t('Not shot yet')}</span>`)
    + `</div>${p && p.clash ? `<p class="gf late">${p.clash === 'shoot' ? SR.spanOf(r) ? _t('This is before the shoot is over.') : _t('This is before the shoot.') : _t`This is after ${stageOf(p.use.stage).name} starts.`}</p>` : ''}<p class="gf">${_t`The raw files from this shoot. Handed over means the next person has them.${p && !p.own ? ` ${_t('The date is worked out for you. Pick another one to set it yourself.')}` : ''}`}</p>`;
}
/* The task this step has in Notion: sent by itself, so there is nothing to press but the way there. */
function jobLine(r) {
  if (ed.practice || ed.info.brand === 'all') return ''; const as = x => ({ ...asSelf(x), item: ed.info.item, title: ed.info.title, phase: ed.info.phase, format: ed.info.format }), now = isSaved(r) ? state.tasks[r.id] : null, j = Notion.job(as(r), ed.rows.map(as), now);
  return j ? line('r:job', _t('Notion task'), `<small class="job ${j.cls || ''}">${esc(j.text)}</small>${j.id ? Notion.openJob(j.id) : ''}`) : '';
}
function stageHtml(r) {
  const post = r.stage === 'post', shoot = r.stage === 'shoot', on = SR.stageDone(r), crew = crewOf(r), all = ed.info.brand === 'all';
  let b = '', a = line('r:status', _t('This step'), `${on ? stampBtn(r, false) : ''}${seg('st', stepWords(r), stepNow(r), _t('This step'))}`)
    + line('r:week', _t('Week'), `<select id="eWeek" data-r="week">${weekOpts(r.month, r.week)}</select>`, 'eWeek');
  if (post) a += line('r:pdate', _t('Posting Date'), dateField('ePost', _t('Posting Date'), ed.info.date), 'ePost');
  else if (SR.WORK_DAY_STAGES.includes(r.stage) && !all) a += line('r:day', _t`${stageOf(r.stage).short} Date`, `${r.workDate ? '' : `<small>${_t('Optional')}</small>`}${dateField('eDay', _t`${stageOf(r.stage).short} Date`, r.workDate, SR.endOf(r))}`, 'eDay');
  /* A shoot with a day can go into the calendar, with the usual guests. */
  const cal = shoot && !all ? Invite.row(r) : ''; if (cal) a += line('r:cal', _t('Calendar'), cal);
  if (!post) {
    b = `<div class="gr" data-key="r:who"><span class="gl">${_t`${stageOf(r.stage).short} by`}</span><div class="gv chips">${whoHtml(r)}</div></div>` + othersHtml(r);
    if (timed(r)) b += line('r:days', _t('Days'), `<small>${shoot ? crew.length ? _t`Total for the day · ${crew.length + 1} contents` : _t('This shoot') : ''}</small><span class="step"><button type="button" data-step="-0.5" aria-label="${_t('Less')}">−</button><input id="eDays" data-r="days" class="${ed.need === r.id && !r.days ? 'need' : ''}" inputmode="decimal" value="${r.days || ''}" placeholder="0"><button type="button" data-step="0.5" aria-label="${_t('More')}">+</button></span>`, 'eDays');
    if (shoot && !all) b += `<div class="gr" data-key="r:crew"><span class="gl">${_t('Same-day shoots')}</span><div class="gv chips">${crew.length ? '' : `<small>${_t('Other contents filmed that day')}</small>`}${crew.map(x => `<span class="chip"><span>${esc(nameOf(x))}</span><button type="button" data-e="uncrew" data-v="${esc(x.id)}" aria-label="${_t`Remove ${esc(nameOf(x))}`}">×</button></span>`).join('')}<button type="button" class="addb" data-e="crew">${_t('+ Add')}</button></div></div>` + (timed(r) && crew.length && SR.dayUnsure([r, ...crew]) ? `<div class="gr" data-key="r:unsure"><span class="late">${_t('The shoots of this day say different numbers. Fill in the total.')}</span></div>` : '') + assetLine(r);
    b += jobLine(r);
  }
  /* What a tick here does to the contents of its batch, and how far they are. */
  if (ed.type === 'draft' && r.stage === 'pre') { const f = Batch.far({ ...r, ...ed.info }); a += line('r:batch', _t`${monthShort(f.month)} contents`, `<small>${f.text}</small>${f.n && canWrite && !(r.done && !(state.tasks[r.id] || {}).done) ? `<button type="button" class="addb" data-e="batch">${_t('Check')}</button>` : ''}`); }
  const hint = post ? '' : r.owner === 'personal' ? _t`${esc(personName(selfOf(r)))} takes part · Solid card, days count` : _t('Outsourced · Dashed card, no days');
  const soon = post ? SR.postTooEarly(ed.rows.map(x => x.stage === 'post' ? { ...x, date: ed.info.date } : x)) : '';
  return `<div class="grp">${a}</div>${shoot ? aheadHtml(r) : ''}${post && isSaved(r) ? Insights.rows(ed.cid) : ''}${b ? `<div class="grp">${b}</div>` : ''}${soon ? `<p class="gf late">${earlyText(soon)}</p>` : ''}${hint ? `<p class="gf">${hint}</p>` : ''}<div class="grp nt"><div class="gr col"><textarea id="eNote" data-r="note" rows="2" placeholder="${_t('Note')}" aria-label="${_t('Note')}" maxlength="5000">${esc(r.note)}</textarea></div></div>${againHtml(r)}`;
}
/* Only on a shoot that is saved: a new content has its first one still to come. */
function againHtml(r) {
  return r.stage === 'shoot' && ed.info.brand !== 'all' && canWrite && !ed.practice && !ed.isNew && isSaved(r) ? `<div class="grp" data-key="again"><button type="button" class="gr act" data-e="reshoot">${_t('Add another shoot')}</button></div><p class="gf" data-key="again2">${_t('When it could not be finished, or more footage is needed. This one stays as it is.')}</p>` : '';
}
function drawEditor(move = true) {
  ed.steps.note(draftOf(), lookOf(), ed.field, Date.now()); ed.field = '';
  const r = curRow(), i = ed.info, saved = isSaved(r);
  const meta = metaLine({ ...i, cid: ed.cid }) + (i.date ? ` ${_t('· Posting')} ` + SR.dayLong(i.date) : '');
  const mid = onAsset();
  Motion.morph(sheet, `<header class="sh-h ed-h">${logoHtml(brandOf(i.brand))}<h3 id="taskTitle">${titleBox()}</h3>${hasStatus() ? `<span class="stp s-${statusNow()}" data-key="stp" title="${_t('Status')}">${SR.STATUS[statusNow()]}</span>` : ''}<button type="button" class="round x" data-close aria-label="${_t('Close')}"></button></header>`
    + topicNote()
    + `<div class="ed-m"><span>${ed.copy ? `<b>${_t('Copy, not saved yet')}</b> · ` : ''}${esc(meta)}</span>${!ed.isNew ? Notion.link(ed.cid) : ''}<button type="button" class="link" data-e="info" aria-expanded="${ed.infoOpen}">${ed.infoOpen ? _t('Hide info') : _t('Edit info')}</button></div>`
    + `<div class="sh-b">${ed.infoOpen ? infoHtml() : ''}${tabsHtml()}<div data-key="row:${esc(r.id)}:${mid ? 'asset' : r.stage}" class="${ed.swap ? 'swap-in' : ''}">${mid ? assetPage(r) : stageHtml(r)}</div></div>`
    + `<footer class="sh-f">${canWrite && saved ? `<button type="button" class="btn danger" data-e="del">${_t('Delete')}</button>` : canWrite && !mid && ed.rows.length > 1 ? `<button type="button" class="btn danger" data-e="del">${_t('Remove stage')}</button>` : ''}${canWrite && !ed.isNew ? `<button type="button" class="btn" data-e="dup">${_t('Duplicate')}</button>` : ''}<span class="sp"></span>${canWrite ? `<button type="button" class="btn" data-close>${_t('Cancel')}</button><button type="button" class="btn ink" data-e="save">${ed.isNew && !ed.copy && toMake() > 1 ? _t`Create ${toMake()} stages` : ed.isNew ? _t('Create') : _t('Save')}</button>` : `<span class="ro-t">${_t('View only')}</span><button type="button" class="btn ink" data-close>${_t('Close')}</button>`}</footer>`, move);
  readOnly(); Motion.thumbs(sheet);
}
/* For somebody who may only look, nothing looks as if it could be changed. */
function readOnly() {
  sheet.classList.toggle('ro', !canWrite); if (canWrite) return;
  sheet.querySelectorAll('input,select').forEach(n => { n.disabled = true; });
  /* A long note can still be read to its end, and copied, with the keyboard too. */
  sheet.querySelectorAll('textarea').forEach(n => { n.readOnly = true; }); sheet.querySelectorAll('[data-e]:not([data-e="info"]),[data-step]').forEach(n => { n.disabled = true; n.tabIndex = -1; });
}
/* The undo keys while the editor is open: one change of the draft back, or forward again. */
function stepEditor(fwd) {
  if (!ed || ed.busy) return true;
  const s = fwd ? ed.steps.forward() : ed.steps.back(); if (!s) return false;
  const f = document.activeElement, typing = sheet.contains(f) && f.matches('input,textarea'); if (typing) f.blur();
  Object.assign(ed, s, { bare: false }); drawEditor(); if (typing && f.isConnected) f.focus({ preventScroll: true });
  return true;
}
/* The small month for a day in the editor: of the stage, of the posting, or until when the footage is handed over. That one is worked out
   unless somebody chose it, and the way back to the automatic day is in here too. */
function pickDate(id, at) {
  const mine = ed, r = curRow(), day = id === 'eDay', hand = id === 'eHand', p = hand && assetInfo(r, ed.rows.filter(x => x.id !== r.id)), value = day ? r.workDate : hand ? p.due : ed.info.date;
  DayPick.open({ title: day ? _t`${stageOf(r.stage).short} Date` : hand ? _t('Assets Date') : _t('Posting Date'), value, ...(day ? { range: canSpan, end: SR.spanOf(r) ? SR.endOf(r) : '' } : {}), near: SR.weekStart(r.month, r.week), none: hand ? p.own ? `${_t('Use automatic ·')} ` + SR.dayLong(p.auto) : '' : value ? _t('No date') : '', pick: (ds, who, end) => {
    const x = ed === mine && ed.rows.find(y => y.id === r.id); if (!x) return;
    if (day) { setDay(x, ds, end ? SR.nights(ds, end) : 0); follow(x); } else if (hand) x.assetDate = ds; else setPostDate(ds); drawEditor(); const f = $('#' + id); if (f) f.focus({ preventScroll: true });
  } }, at);
}
/* When it was finished: the moment it was ticked. Somebody who ticked it later presses it and picks the real day; the clock time stays.
   The planned day is something else and is not touched. */
const stampKey = (r, asset) => r.stage === 'shoot' && !asset ? 'shotAt' : 'doneAt', stampDay = iso => { const d = new Date(iso); return !iso || isNaN(d) ? '' : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const stampBtn = (r, asset) => { const t = stampText(r[stampKey(r, asset)]) || _t('Time not recorded'); return `<button type="button" class="stamp" id="eStamp" data-e="stamp" aria-haspopup="dialog" title="${_t('Change the day')}" aria-label="${_t`Finished: ${t}. Change the day`}">${t}</button>`; };
function pickStamp(at) {
  const mine = ed, r = curRow(), asset = onAsset(), key = stampKey(r, asset);
  DayPick.open({ title: asset ? _t('Handed over on') : key === 'shotAt' ? _t('Shot on') : _t('Done on'), value: stampDay(r[key]), near: today(), pick: ds => {
    const x = ed === mine && ed.rows.find(y => y.id === r.id); if (!x || !ds) return; if (ds > today()) { toast(_t('That day has not come yet.')); return; }
    const [y, m, d] = ds.split('-').map(Number), old = stampDay(x[key]) ? new Date(x[key]) : new Date(y, m - 1, d, 12); old.setFullYear(y, m - 1, d);
    x[key] = new Date(Math.min(old, Date.now())).toISOString(); drawEditor(); const f = $('#eStamp'); if (f) f.focus({ preventScroll: true });
  } }, at);
}
/* A tap on one of the circles. */
function showRow(id, asset = false) {
  if (id === ed.cur && asset === onAsset()) return; if (held(id)) return;
  const to = ed.rows.find(r => r.id === id), from = ed.shootId; ed.cur = id; if (to && to.stage === 'shoot' && from && from !== id && ed.rows.some(r => r.id === from)) watchCrew();
  ed.asset = asset; ed.swap = true; drawEditor(); ed.swap = false;
}

/* ---------- typing and tapping ---------- */
function setAsset(r, on) { if (on && !SR.isShot(r)) toast(_t('Ticked as shot too: what is handed over was filmed.'), 3200); Object.assign(r, SR.tick(r, 'asset', on, new Date().toISOString())); }
function setType(v) {
  const single = v === 'single'; if (single) v = 'post'; ed.info.format = single ? SR.SINGLE : ''; if (v === ed.type) return;
  ed.type = v; ed.info.item = v === 'other' ? '' : itemFor(v);
  /* A stage this type does not have goes, unless it is saved already. */
  if (ed.isNew && ed.flow && !ed.copy) { setFlow(true); return; }
  const fits = r => SR.stagesFor(v).includes(r.stage) || isSaved(r), left = ed.rows.filter(fits);
  if (left.length && left.length < ed.rows.length) { ed.rows = left; if (!left.some(r => r.id === ed.cur)) ed.cur = left[0].id; }
  /* A new content with one stage nobody chose starts at the stage that suits its type. */
  if (ed.isNew && ed.rows.length === 1 && (!ed.fixed || !fits(ed.rows[0]))) { const r = ed.rows[0], s = FIRST_STAGE[v], dated = x => SR.WORK_DAY_STAGES.includes(x); if (dated(r.stage)) ed.day = r.workDate; if (r.stage !== s) { ed.rows = [SR.newRow(s, { id: r.id, month: r.month, week: r.week, workDate: dated(s) && ed.day || '', owner: r.owner, people: r.people, note: r.note })]; watchCrew(true); } }
}
/* A content has a Format, a task like Content Planning has none. The other kind remembers what was picked there. */
function pressKind(v) {
  const content = v === 'content'; if (content === isContent()) return; const back = ed.other, was = typeKey(); setType(back && isFormat(back) === content ? back : content ? 'reels' : 'plan'); ed.other = was;
}
/* Where the only step to produce stands: with nothing before or after it that could be ticked, "Doing" is what makes the content Producing.
   With two of them the first one done says it. */
const soleStep = r => { const l = ed.rows.filter(x => x.stage !== 'pre' && x.stage !== 'post'); return hasStatus() && l.length === 1 && l[0] === r; };
const stepNow = r => SR.stageDone(r) ? 1 : soleStep(r) && statusNow() === 'going' ? 2 : 0;
const stepWords = r => [[0, _t('To do')], ...(soleStep(r) ? [[2, _t('Doing')]] : []), [1, r.stage === 'shoot' ? _t('Shot') : _t('Done')]];
function pressStep(r, v) {
  const now = new Date().toISOString(), i = ed.info, far = i.phase === 'producing' || i.phase === 'ready'; if (v === '0' && r.stage === 'shoot' && r.done) toast(_t('The assets are not handed over any more either.'), 3200);
  Object.assign(r, SR.tick(r, 'stage', v === '1', now)); if (!soleStep(r)) return;
  /* calm: what was said before it was under way. */
  if (v === '2' && !far) { ed.calm = { phase: i.phase, plannedAt: i.plannedAt }; Object.assign(i, { phase: 'producing', plannedAt: i.plannedAt || now }); }
  if (v === '0' && far) { Object.assign(i, ed.calm || { phase: 'planned' }); ed.calm = null; }
}
sheet.addEventListener('input', e => {
  if (!ed || !canWrite) return; const { i, r: f } = e.target.dataset, v = e.target.value, r = curRow();
  if (i === 'type') { setType(v); autoBatch(); }
  else if (i) { const s = ['title', 'item'].includes(i) ? oneLine(v) : v; if (s !== v) e.target.value = s; if (i === 'title') typeName(s); else ed.info[i] = s; if (i === 'cycle') ed.ownBatch = true; }
  if (f === 'week') { const [ym, w] = v.split('|'); setWeek(r, ym, Number(w)); follow(r); autoBatch(); }
  if (f === 'days') r.days = Math.max(0, SR.halfRound(parseFloat(v) || 0));
  if (f === 'note') r.note = v;
  if (f === 'oth') r.people = r.people.map((k, n) => n === Number(e.target.dataset.n) ? SR.OTHER + v : k);
  if (f === 'asset') setAsset(r, e.target.checked);
  if (e.target.matches('textarea,input:not([type=checkbox])')) ed.field = e.target.id;
  if (i || f) drawEditor();
});
/* Leaving a field shows what it was understood as. */
sheet.addEventListener('focusout', e => { const d = e.target.dataset; if (ed && d && (d.r === 'days' || d.i === 'title' && ed.bare && isJob())) setTimeout(() => { if (ed) { ed.bare = false; drawEditor(); } }, 0); });
sheet.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !ed) return; const { e: what, v, row, addst } = b.dataset, r = curRow();
  if (row) { showRow(row); return; }
  if (b.dataset.asset) { showRow(b.dataset.asset, true); return; }
  if (!canWrite && what !== 'info') return;
  if (addst) { addStage(addst); return; }
  if (what === 'flow') { setFlow(v === '1'); drawEditor(); }
  if (what === 'plan') pressPlan();
  if (what === 'reshoot') addShoot();
  if (what === 'info') { ed.infoOpen = !ed.infoOpen; drawEditor(); }
  if (what === 'st') { pressStep(r, v); drawEditor(); }
  if (what === 'batch') Batch.open({ ...r, ...ed.info }, b);
  if (what === 'kind') { pressKind(v); autoBatch(); drawEditor(); }
  if (what === 'ast' && (v === '1') !== !!r.done) { setAsset(r, v === '1'); drawEditor(); }
  if (what === 'nodate') { if (v === 'eDay') setDay(r, ''); else setPostDate(''); drawEditor(); const f = $('#' + v); if (f) f.focus(); }
  if (what === 'pickday') pickDate(v, b);
  if (what === 'stamp') pickStamp(b);
  if (what === 'unwho') { setWho(r, SR.whoKeys(asSelf(r), specialist()).filter(k => k !== v)); drawEditor(); }
  if (what === 'who') openWho(b, r);
  if (what === 'uncrew') { ed.picked = (ed.picked || []).filter(id => id !== v); ed.out = [...ed.out, v]; recount(r); drawEditor(); }
  if (what === 'crew') {
    const now = crewOf(r).map(x => x.id), list = SR.shotWithOptions({ ...r, cid: ed.cid, brand: ed.info.brand }, liveTasks()).filter(x => !now.includes(x.id));
    openMenu(b, list.map(x => ({ v: x.id, l: nameOf(x), hint: `${brandOf(x.brand).short || brandOf(x.brand).name} · ${x.workDate ? SR.dayShort(x.workDate) : weekName(x.month, x.week)}` })), { none: r.workDate ? _t('No other shoot left to add') : _t('Fill in the Shoot Date first. No other shoot has one yet.'), pick: id => { joinShoot(r, id); drawEditor(); } });
  }
  if (what === 'cal' && isSaved(r)) Invite.open(state.tasks[r.id], b);
  if (what === 'along' && isSaved(r)) Invite.along(r.id);
  if (what === 'del') deleteEditor();
  if (what === 'dup') duplicateEditor();
  if (what === 'save') saveEditor();
});
/* A new stage starts in the week of the stage before it. */
function addStage(stage) {
  const ref = ed.rows.filter(x => stageIdx(x.stage) < stageIdx(stage)).pop() || ed.rows[0], at = stage === 'post' && ed.info.date ? SR.weekOf(ed.info.date) : { ym: ref.month, w: ref.week };
  const row = SR.newRow(stage, { id: uid(), month: at.ym, week: at.w }); ed.rows = inLine([...ed.rows, row]);
  if (stage === 'shoot') { ed.shootId = row.id; ed.crew = ''; ed.crew0 = { key: '', days: row.days }; }
  showRow(row.id);
}
/* Filmed once more, for whatever reason: the first shoot stays what it was, and this one has a day, people and days of its own. It starts this week, or in the week of the
   first one when that is still to come, with the same people. */
function addShoot() {
  const a = curRow(); if (a.stage !== 'shoot' || held(a.id)) return; const late = SR.weekStart(a.month, a.week) > SR.weekStart(NOW.ym, NOW.w), row = SR.newRow('shoot', { id: uid(), cid: ed.cid, month: late ? a.month : NOW.ym, week: late ? a.week : NOW.w, owner: a.owner, people: a.people.slice() });
  ed.rows = inLine([...ed.rows, row]); if (!SR.isShot(a)) toast(_t('Press Shot on the first one too, if part of it was filmed.'), 4500);
  showRow(row.id); asSaved(); ed.shootId = row.id; ed.crew = ''; ed.crew0 = { key: '', days: row.days };
}
/* Same-day shoots that were picked and not saved belong to one shoot: until then the other one cannot be opened. */
const held = id => { const r = ed.rows.find(x => x.id === id), no = !!r && r.stage === 'shoot' && !!ed.shootId && ed.shootId !== id && !!ed.picked; if (no) toast(_t('Save first: the same-day shoots of the other shoot are not saved yet.'), 4000); return no; };
/* What stands before this shoot although it may need it. Only for a content that is filmed more than once: there it happens by itself. */
function aheadHtml(r) {
  if (SR.isShot(r) || !SR.shootNo(r, ed.rows)) return ''; const past = SR.shootNo(r, ed.rows) > 1 ? ed.rows.filter(x => SR.ASSET_STAGES.includes(x.stage) && x.done) : [], l = SR.beforeShoot(r, ed.rows.map(x => x.stage === 'post' ? { ...x, date: ed.info.date } : x)); if (!l.length && !past.length) return '';
  const names = l.map(x => stageOf(x.stage).short).join(_t(' and ')); return `<div class="ahead" data-key="ahead" role="status">${past.map(x => `<p class="gf late">${_t`${stageOf(x.stage).short} is marked done. Take the tick off if it needs the new footage.`}</p>`).join('')}${l.length ? `<p class="gf late">${l.length > 1 ? _t`${names} are planned before this shoot. Move them if they wait for it.` : _t`${names} is planned before this shoot. Move it if it waits for it.`}</p>` : ''}${[...past, ...l].map(x => `<button type="button" class="addb" data-row="${esc(x.id)}">${_t`Open ${stageOf(x.stage).short}`}</button>`).join('')}</div>`;
}
function dropRow(id) {
  const i = ed.rows.findIndex(r => r.id === id), saved = isSaved(ed.rows[i]); [ed, ed.base, ed.first].forEach(o => { o.rows = o.rows.filter(r => r.id !== id); });
  if (id === ed.shootId) asSaved(); if (ed.isNew) noPosting();
  ed.cur = ''; showRow((ed.rows[i] || ed.rows[i - 1]).id); if (id === ed.shootId) watchCrew();
  /* What is deleted in the schedule comes back with its own undo, not with the draft's. */
  if (saved) startSteps();
}

/* ---------- save, delete, duplicate ---------- */
function problem() {
  if (!ed.info.item.trim()) return { msg: _t('Give the task a name'), at: '#eItem', info: true };
  if (isContent() && !ed.info.title.trim()) return { msg: _t('Fill in the Topic'), at: '#eTitle' };
  if (ed.info.brand === 'all' && !brandsNow().length) return { msg: _t('Add a project in Settings first') };
  /* Stages nobody touched are left as they are, also when their days were never filled in. */
  const was = new Map(ed.base.rows.map(x => [x.id, JSON.stringify(x)])), r = ed.rows.find(x => timed(x) && !(x.days > 0) && ((x.id === ed.cur && !onAsset()) || was.get(x.id) !== JSON.stringify(x)));
  return r ? { msg: _t`Fill in the days for ${stageOf(r.stage).name}`, at: '#eDays', row: r.id } : null;
}
/* The numbers first, then the joke; the buttons say what they do. quiet: nothing is open that could still be changed. */
async function willOvertime(before, after, quiet) {
  const o = SR.overtime(liveOf(before), liveOf(after), capDays()); if (!o) return true; const by = SR.halfRound(o.to - capDays());
  const ok = await ask(_t`${o.ym === 'tpl' ? 'W' + o.w : weekName(o.ym, o.w)} would be ${by} day${by === 1 ? '' : 's'} over`, _t`${capDays()} days available, ${o.to} days planned. OMG, are you willing to OT? 😍`, [{ label: _t('Choose another week'), value: null }, { label: _t('Save anyway'), value: 'yes', cls: 'ink' }]) === 'yes';
  if (!ok && !quiet) toast(_t('Not saved yet. Change the days or the week.'), 3200);
  return ok;
}
async function saveEditor() {
  if (!canWrite || !ed || ed.busy || ed.practice) return;
  const p = problem();
  if (p) { toast(p.msg, 3000); if (p.info) ed.infoOpen = true; if (p.row) { ed.need = p.row; ed.cur = p.row; ed.asset = false; } drawEditor(); const f = p.at && sheet.querySelector(p.at); if (f) { f.focus(); f.scrollIntoView({ block: 'center' }); } return; }
  const mine = ed; mine.busy = true;
  try {
    ed.info.item = ed.info.item.trim(); ed.info.title = ed.info.title.trim();
    const name = SR.shortTitle(ed.info.title) || ed.info.item;
    const { isNew } = ed, word = isNew ? `${_t('Add')} ` : `${_t('Edit')} `, there = isNew || ed.base.rows.some(isSaved);
    const leave = () => { shutEditor(); if (!there) toast(_t('Someone else deleted this meanwhile. Nothing was saved.'), 3500); };
    /* Not saved: the editor comes back with everything still in it. */
    const again = () => { if (canWrite && !ed) { ed = mine; drawEditor(false); openOv('#taskOv'); } };
    if (!isNew && ed.info.brand === 'all' && !await fresh()) return; if (ed !== mine) return;
    const make = () => SR.planSave(ed, allTasks(), { uid, brands: brandsNow().map(b => b.id), same: mine.same = mine.same || {} }), empty = p => !p.writes.length && !p.dels.length, first = make(); if (empty(first)) { leave(); return; }
    const changed = new Set([...first.dels, ...first.writes.map(w => w.id)]);
    if (!await willOvertime(allTasks(), [...allTasks().filter(t => !changed.has(t.id)), ...first.writes])) return;
    /* Someone else may have changed something while the question was open. */
    const plan = make(); if (empty(plan)) { leave(); return; }
    shutEditor();
    const more = window.DashRules.carry(liveTasks(), plan.writes), on = more.writes.some(t => t.phase), told = more.n && (plan.writes.find(window.DashRules.isDraft) || {});
    const saved = commit(word + name, [...plan.writes, ...more.writes], plan.dels, undefined, true), step = Moves.mark(), said = told ? Batch.say(more, on) : `${isNew ? _t('Added') : _t('Saved')} · ${name}`; if (!await saved) { again(); return; }
    /* A shoot got a day: into their calendar with it? Not asked over a window that was opened while the save was on its way. */
    if (told) { Moves.undoToast(said, 9000, step, on ? Batch.offer(told.id) : null); return; }
    await Invite.news(step); const offer = Invite.tip(step), q = offer && !document.querySelector('.ov.show') && offer.ask; if (!q) { Moves.undoToast(said, 4500, step); return; }
    if (await ask(q.title, _t`${name} is ${isNew ? 'created' : 'saved'}. ${q.msg}`, [{ label: _t('Not now'), value: null }, { label: offer.label, value: 'yes', cls: 'ink' }]) === 'yes') (offer.yes || offer.run)(); else Moves.undoToast(said, 4500, step, null);
  } finally { mine.busy = false; }
}
async function deleteEditor() {
  if (ed.practice) return;
  const r = curRow();
  if (!isSaved(r)) { if (ed.rows.length > 1) dropRow(r.id); else { shutEditor(); toast(_t('Someone else deleted this already.'), 3000); } return; }
  const ids = ed.rows.filter(isSaved).map(x => x.id), n = ids.length, name = nameOf(ed.info), stage = stageOf(r.stage).name;
  const a = await askDelete(name, n, stage, onAsset() ? _t`These assets belong to ${stage}.` : _t`You are on ${stage}.`, Notion.fate(ed.cid));
  if (!a || !ed) return;
  const out = a === 'all' ? ids : [r.id];
  /* One stage gone: the editor stays open on the others, with whatever was changed there. */
  if (a === 'all') shutEditor(); else dropRow(r.id);
  await removeTasks(out, name + (a === 'one' ? ' · ' + stage : ''));
}
/* From the right-click menu: the same question and the same undo. */
async function deleteTask(id, asset) {
  const t = state.tasks[id]; if (!t || !canWrite) return;
  const same = () => allTasks().filter(x => x.cid === t.cid).map(x => x.id), asked = same(), name = nameOf(t), stage = stageOf(t.stage).name;
  const a = await askDelete(name, asked.length, stage, asset ? _t`These assets belong to ${stage}.` : _t`This card is ${stage}.`, Notion.fate(t.cid)); if (!a) return;
  /* While the question was open, someone else may have deleted it, or added a step that the question was not about. */
  const out = same().filter(x => a === 'all' ? asked.includes(x) : x === id); if (!out.length) { toast(_t('Someone else deleted this already.'), 3000); return; }
  await removeTasks(out, name + (a === 'one' ? ' · ' + stage : ''));
}
/* fate: 'page' when it has a page in Notion, which goes along when nothing of it is left; 'kept' when it only stays in Recently deleted. */
const askDelete = (name, n, stage, here, fate) => ask(_t`Delete ${name}?`, n > 1 ? _t`This content has ${n} stages. ${here}${fate === 'page' ? ` ${_t`Deleting all ${n} also moves its Notion page to Trash. You can restore it for 30 days.`}` : fate ? ` ${_t`After deleting all ${n}, you can restore it for 30 days.`}` : ''}` : fate === 'page' ? _t('Also moves its Notion page to Trash. You can restore it for 30 days.') : fate ? _t('You can restore it for 30 days.') : _t('Undo brings it back.'), n > 1 ? [{ label: _t`Only ${stage}`, value: 'one', cls: 'danger' }, { label: _t`All ${n} stages`, value: 'all', cls: 'danger' }, { label: _t('Cancel'), value: null }] : [{ label: _t('Cancel'), value: null }, { label: _t('Delete'), value: 'all', cls: 'danger' }]);
async function removeTasks(ids, what) {
  const p = SR.planDelete(ids, allTasks()), saved = commit(_t`Delete ${what}`, p.writes, p.dels), step = Moves.mark(); if (await saved) Moves.undoToast(_t`Deleted · ${what}`, 7000, step);
}
async function duplicateEditor() {
  if (ed.practice) return;
  const n = ed.rows.length, lost = isDirty() ? ` ${_t('Changes to this one that are not saved are dropped.')}` : ''; let rows = ed.rows;
  if (n > 1 || lost) {
    const a = await ask(_t`Duplicate ${nameOf(ed.info)}?`, (n > 1 ? _t`This content has ${n} stages. You are on ${stageOf(curRow().stage).name}.` : '') + lost, [...(n > 1 ? [{ label: _t('Only this stage'), value: 'one' }] : []), { label: n > 1 ? _t`All ${n} stages` : _t('Duplicate'), value: 'all', cls: 'ink' }, { label: _t('Cancel'), value: null }]);
    if (!a || !ed) return; if (a === 'one') rows = [curRow()];
  }
  startCopy(ed.info, rows, curRow().id);
}
/* From the right-click menu: the content as it is saved now. */
function duplicateTask(id, one, from) {
  const t = state.tasks[id]; if (!t || !canWrite) return;
  startCopy(infoOf(t), one ? [t] : allTasks().filter(x => x.cid === t.cid), id, from);
}
/* A copy is a draft: nothing is written before Save. It has no dates and nothing ticked. */
function startCopy(of, list, cur, from) {
  /* What had to be filmed twice need not be again. */
  if (list.length > 1) list = list.filter(r => SR.shootNo(r, list) < 2);
  const info = { ...clone(of), date: '', phase: '', plannedAt: '', lead: meNow() || of.lead || '' }, rows = clone(list).map(r => ({ ...r, was: r.id, id: uid(), workDate: '', assetDate: '', span: undefined, done: false, shot: false, doneAt: '', shotAt: '', phase: '', plannedAt: '' }));
  const at = (rows.find(r => r.was === cur) || rows[0]).id; rows.forEach(r => { delete r.was; });
  startEditor({ isNew: true, copy: true, fixed: true, cur: at, info, rows }, from);
}
