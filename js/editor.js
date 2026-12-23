/* The editor: one draft of a whole content with all its stages. Every field changes only the draft and the sheet is
   drawn again from it; Save works out the differences (SR.planSave) and writes them in one go.
   ed: { tpl, isNew, cid, info, rows, cur, picked, out, shootId, base, first, type, num, infoOpen, crew, crew0, steps, field }
   base: what the schedule held when it opened. first: the draft as it opened, to know whether something changed. */
let ed = null;
const sheet = $('#taskSheet');
const TYPES = [['reels', 'Reels'], ['post', 'Post'], ['plan', 'Content Planning'], ['draft', 'Content Drafting'], ['other', 'Other']];
const typeOf = item => { const t = itemType(item); return t !== 'general' ? t : item === 'Content Planning' ? 'plan' : item === 'Content Drafting' ? 'draft' : 'other'; };
const isContent = () => ed.type === 'reels' || ed.type === 'post';
const FIRST_STAGE = { reels: 'shoot', post: 'design', plan: 'pre', draft: 'pre', other: 'design' };
const curRow = () => ed.rows.find(r => r.id === ed.cur) || ed.rows[0];
const byStage = (a, b) => stageIdx(a.stage) - stageIdx(b.stage) || a.id.localeCompare(b.id);
const isSaved = r => ed.tpl ? (state.template.tasks || []).some(t => t.id === r.id) : !!state.tasks[r.id];
const isDirty = () => JSON.stringify([ed.info, ed.rows, ed.picked]) !== JSON.stringify([ed.first.info, ed.first.rows, null]);
const draftOf = () => ({ info: ed.info, rows: ed.rows, picked: ed.picked, out: ed.out, type: ed.type, num: ed.num }), lookOf = () => ({ cur: ed.cur, infoOpen: ed.infoOpen, shootId: ed.shootId, crew: ed.crew, crew0: ed.crew0 });
const startSteps = () => { ed.steps = SR.draftSteps(draftOf(), lookOf()); };
/* The type of a new content: what the filters say, unless that type has no such stage. */
const typeFor = p => { const v = p.type || 'reels'; return p.stage && !SR.stagesFor(v).includes(p.stage) ? 'post' : v; };
const timed = r => r.owner === 'personal' && r.stage !== 'post';

/* ---------- open and close ---------- */
const infoOf = (t, tpl) => tpl ? { item: t.item, brand: t.brand, cycleRel: t.cycleRel } : { item: t.item, brand: t.brand, title: t.title, cycle: t.cycle, date: t.date };
function openTask(id, o = {}) {
  const t = id && state.tasks[id]; if (id && !t) return;
  if (t) { startEditor({ cid: t.cid, cur: t.id, info: infoOf(t), rows: [t, ...siblings(t)] }, o.from); return; }
  const p = { ...filterPreset(), ...o.preset }, type = typeFor(p), at = p.day ? SR.weekOf(p.day) : null, month = at ? at.ym : p.month || ui.month, stage = p.stage || FIRST_STAGE[type];
  const row = SR.newRow(stage, { id: uid(), month, week: at ? at.w : p.week || (month === NOW.ym ? NOW.w : 1), workDate: p.day && SR.WORK_DAY_STAGES.includes(stage) ? p.day : '', owner: stage === 'post' ? 'personal' : p.owner || 'personal' });
  startEditor({ isNew: true, fixed: !!p.stage, info: { item: TYPES.find(x => x[0] === type)[1], brand: firstBrand(p), title: '', cycle: p.cycle || month, date: p.day && stage === 'post' ? p.day : '' }, rows: [row] }, o.from);
}
function openTplTask(id, o = {}) {
  const all = tplTasks(), t = id && all.find(x => x.id === id); if (id && !t) return;
  if (t) { startEditor({ tpl: true, cid: t.cid, cur: t.id, info: infoOf(t, true), rows: all.filter(x => x.cid === t.cid) }, o.from); return; }
  const p = { ...filterPreset(), ...o.preset }, type = typeFor(p), stage = p.stage || FIRST_STAGE[type], brand = firstBrand(p);
  const row = SR.newRow(stage, { id: uid(), month: 'tpl', week: p.week || 1, owner: stage === 'post' ? 'personal' : p.owner || 'personal' });
  startEditor({ tpl: true, isNew: true, fixed: !!p.stage, info: { item: TYPES.find(x => x[0] === type)[1] + ' ' + nextNum(type, brand), brand, cycleRel: 0 }, rows: [row] }, o.from);
}
const filterPreset = () => ({ ...(ui.brand !== 'all' && { brand: ui.brand }), ...(ui.owner !== 'all' && { owner: ui.owner }), ...(ui.type !== 'all' && { type: ui.type }), ...(ui.months.length === 1 && { cycle: ui.months[0] }) });
const firstBrand = p => p.brand || (state.settings.brands[0] || GENERAL).id;
const nextNum = (type, brand) => Math.max(0, ...tplTasks().filter(t => t.brand === brand && itemType(t.item) === type).map(t => parseInt((t.item.match(/\d+/) || [0])[0], 10))) + 1;

function startEditor(o, from) {
  const rows = clone(o.rows).sort(byStage);
  ed = { tpl: false, isNew: false, cid: cidOf(), cur: rows[0].id, picked: null, out: [], infoOpen: !!o.isNew, ...o, rows };
  ed.type = typeOf(ed.info.item); ed.num = ed.tpl && isContent() ? (ed.info.item.match(/\d+/) || [''])[0] : '';
  ed.base = ed.isNew ? { info: {}, rows: [] } : { info: clone(ed.info), rows: clone(rows) };
  watchCrew(ed.isNew); ed.first = { info: clone(ed.info), rows: clone(ed.rows) }; startSteps(); drawEditor(false); openOv('#taskOv', from); sheet.querySelector('.sh-b').scrollTop = 0;
  if (ed.isNew && matchMedia('(pointer:fine)').matches) setTimeout(() => { const f = sheet.querySelector('#eTitle,#eItem'); if (f && ed && ed.isNew) { f.focus({ preventScroll: true }); if (ed.copy) f.select(); } }, 60);
}
function shutEditor() { ed = null; closeMenu(); closeOv('#taskOv'); }
async function closeEditor() {
  if (!ed) return;
  if (canWrite && isDirty() && await ask('Discard changes?', 'This task has changes that are not saved yet.', [{ label: 'Keep editing', value: null, cls: 'ink' }, { label: 'Discard', value: 'go', cls: 'danger' }]) !== 'go') return;
  shutEditor();
}

/* ---------- the shoot day ----------
   The others filmed on this day: whoever the schedule has on the same day, plus picked, without out. */
const crewNow = r => { const on = SR.dayMates(r, allTasks()); if (!ed.picked || r.id !== ed.shootId) return on; const add = ed.picked.filter(id => !on.some(x => x.id === id)).map(id => state.tasks[id]).filter(Boolean); return [...on.filter(x => !ed.out.includes(x.id)), ...add]; };
const crewOf = r => ed.tpl || r.stage !== 'shoot' || ed.info.brand === 'all' ? [] : crewNow(r);
const crewKey = r => crewOf(r).map(x => x.id).sort().join(',');
/* fresh: a new shoot. When its day has others already, it does not bring its usual days along: how long the day takes together is asked. */
function watchCrew(fresh) { const s = curRow().stage === 'shoot' ? curRow() : ed.rows.find(r => r.stage === 'shoot'); ed.shootId = s ? s.id : ''; ed.crew = s ? crewKey(s) : ''; ed.crew0 = { key: fresh ? '' : ed.crew, days: s ? s.days : 0 }; if (fresh && ed.crew) s.days = 0; }
const asSaved = () => { ed.picked = null; ed.out = []; };
/* Other people on the day: its total is not known any more. The same people again: the old total is back. All shot: it happened. */
function recount(r) {
  if (r.stage !== 'shoot') return; ed.shootId = r.id;
  const key = crewKey(r); if (key === ed.crew) return; ed.crew = key;
  if (key === ed.crew0.key) r.days = ed.crew0.days; else if (![r, ...crewOf(r)].every(SR.isShot)) r.days = 0;
}
function setDay(r, ds) { r.workDate = ds; if (ds) { const w = SR.weekOf(ds); r.month = w.ym; r.week = w.w; } if (r.stage === 'shoot') { asSaved(); recount(r); } }
/* The days wait here while a stage is outsourced, so putting the Specialist back brings them back too. */
function setWho(r, keys) {
  const was = r.owner, kept = ed.kept = ed.kept || {}; if (was === 'personal') kept[r.id] = r.days;
  Object.assign(r, SR.applyWho({ ...r, days: was === 'personal' ? r.days : kept[r.id] }, keys, specialist(), { mates: crewOf({ ...r, owner: 'personal' }) }));
  if (r.owner !== was && r.stage === 'shoot') { asSaved(); recount(r); }
}
function joinShoot(r, id) {
  const x = state.tasks[id]; if (!x) return;
  /* No day here yet: this shoot joins the other one, with its day and its people. */
  if (!r.workDate) { r.owner = x.owner; r.people = x.people.slice(); setDay(r, x.workDate); }
  else { ed.picked = [...(ed.picked || []), id]; ed.out = ed.out.filter(o => o !== id); recount(r); }
}
function setPostDate(ds) { ed.info.date = ds; const p = ed.rows.find(r => r.stage === 'post'); if (p && ds) { const w = SR.weekOf(ds); p.month = w.ym; p.week = w.w; } }
function setWeek(r, ym, w) {
  Object.assign(r, SR.moveWeek(r, ym, w));
  if (r.stage === 'shoot') { asSaved(); recount(r); }
  if (r.stage === 'post' && ed.info.date && !SR.inWeek(ed.info.date, ym, w)) { ed.info.date = ''; toast('Posting date cleared, set it again'); }
}

/* ---------- drawing ---------- */
const opt = (v, l, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
const line = (key, label, body, id) => `<div class="gr" data-key="${key}" data-leave>${id ? `<label for="${id}">${label}</label>` : `<span class="gl">${label}</span>`}<div class="gv">${body}</div></div>`;
const seg = (what, items, cur, label) => `<div class="seg" role="group" aria-label="${label}"><i class="thumb" data-live></i>${items.map(([v, l]) => `<button type="button" data-e="${what}" data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
const dateField = (id, attr, v) => `<input type="date" class="plain" id="${id}" ${attr} value="${esc(v)}">${v ? `<button type="button" class="round x sm" data-e="nodate" data-v="${id}" aria-label="Clear the date" title="Clear the date"></button>` : ''}`;
function weekOpts(ym, w) {
  const months = new Set([ym]); for (let m = addMonths(NOW.ym, -4), end = addMonths(NOW.ym, 9); m <= end; m = addMonths(m, 1)) months.add(m);
  return [...months].sort().map(m => `<optgroup label="${monthLabel(m)}">${Array.from({ length: weeksIn(m) }, (_, i) => opt(m + '|' + (i + 1), `${weekName(m, i + 1)} · ${weekRange(m, i + 1)}`, ym + '|' + w)).join('')}</optgroup>`).join('');
}
function infoHtml() {
  const i = ed.info, brands = [...state.settings.brands, GENERAL, ALLB]; if (!brands.some(b => b.id === i.brand)) brands.push(brandOf(i.brand));
  return `<div data-key="info" data-leave><div class="grp">${line('i:brand', 'Brand', `<select id="eBrand" data-i="brand">${brands.map(b => opt(b.id, b.name, i.brand)).join('')}</select>`, 'eBrand')}`
    + line('i:type', 'Type', `<select id="eType" data-i="type">${TYPES.map(([v, l]) => opt(v, l, ed.type)).join('')}</select>`, 'eType')
    + (ed.type === 'other' ? line('i:item', 'Task', `<input class="plain" id="eItem" data-i="item" value="${esc(i.item)}" placeholder="Name of the task" maxlength="200">`, 'eItem') : '')
    + (ed.tpl && isContent() ? line('i:num', 'No.', `<span class="step"><button type="button" data-step="-1" aria-label="Less">−</button><input id="eNum" data-i="num" inputmode="numeric" value="${esc(ed.num)}"><button type="button" data-step="1" aria-label="More">+</button></span>`, 'eNum') : '')
    + (!ed.tpl && (isContent() || i.title) ? line('i:title', 'Name', `<input class="plain" id="eTitle" data-i="title" value="${esc(i.title)}" placeholder="Sofa fabric guide" maxlength="300">`, 'eTitle') : '')
    + (ed.tpl ? line('i:rel', 'Batch', seg('rel', [[-1, 'Last month'], [0, 'This month'], [1, 'Next month']], i.cycleRel, 'Batch'))
      : line('i:cycle', 'Batch', `<select id="eCycle" data-i="cycle">${monthOpts(addMonths(NOW.ym, -8), addMonths(NOW.ym, 14), i.cycle)}</select>`, 'eCycle') + line('i:date', 'Posting date', dateField('eDate', 'data-i="date"', i.date), 'eDate'))
    + '</div><p class="gf">Shared by every stage of this content.</p></div>';
}
function tabsHtml() {
  const can = canWrite && (!ed.tpl || (ed.info.brand && ed.info.brand !== 'all'));
  return `<div class="stabs" data-key="tabs" role="group" aria-label="Stages">${STAGES.map(s => {
    const l = ed.rows.filter(r => r.stage === s.id);
    return l.map(r => `<button type="button" data-key="tab:${esc(r.id)}" data-row="${esc(r.id)}" class="${r.id === ed.cur ? 'on' : ''}${!ed.tpl && SR.stageDone(r) ? ' ok' : ''}" aria-pressed="${r.id === ed.cur}"><i>${!ed.tpl && SR.stageDone(r) ? ICON.check : Look.icon(s.id)}</i>${s.short}</button>`).join('') || (can && SR.stagesFor(ed.type).includes(s.id) ? `<button type="button" class="add" data-key="add:${s.id}" data-addst="${s.id}" aria-label="Add ${s.name}" title="Add ${s.name}"><i>+</i>${s.short}</button>` : '');
  }).join('')}</div>`;
}
function whoHtml(r) {
  const keys = SR.whoKeys(r, specialist());
  return (keys.map(k => `<span class="chip${k === specialist() ? ' self' : ''}"><span>${esc(personName(k))}</span><button type="button" data-e="unwho" data-v="${esc(k)}" aria-label="Remove ${esc(personName(k))}">×</button></span>`).join('') || `<span class="chip tbd"><span>${SR.UNASSIGNED}</span></span>`) + '<button type="button" class="addb" data-e="who">+ Add</button>';
}
/* Someone without a Notion account: a line for the name, which may stay empty. */
const othersHtml = r => r.people.map((k, n) => k.startsWith(SR.OTHER) ? line('r:oth' + n, 'Others', `<input class="plain" id="eOth${n}" data-r="oth" data-n="${n}" value="${esc(k.slice(SR.OTHER.length))}" placeholder="Name (optional)" maxlength="${SR.MAX_NAME}" autocomplete="off">`, 'eOth' + n) : '').join('');
function openWho(b, r) {
  const now = SR.whoKeys(r, specialist()), inNotion = new Set(state.people.map(p => p.id)), hint = id => id === specialist() ? 'Specialist' : inNotion.has(id) ? '' : 'Not in Notion';
  const list = SR.teamOptions(state.people, allTasks(), specialist()).filter(p => !now.includes(p.id)).map(p => ({ v: p.id, l: p.name, hint: hint(p.id) }));
  openMenu(b, [...list, ...(now.includes(SR.OTHER) ? [] : [{ v: SR.OTHER, l: 'Others', hint: 'Not in Notion', cls: list.length ? 'sep' : '' }])], { tall: true, pick: k => {
    setWho(r, [...now, k]); drawEditor(); const f = k === SR.OTHER && matchMedia('(pointer:fine)').matches && sheet.querySelector('#eOth' + r.people.indexOf(k)); if (f) setTimeout(() => f.focus(), 40);
  } });
}
function assetLine(r) {
  const p = assetInfo(r, ed.rows.filter(x => x.id !== r.id)); if (!p && !r.done) return '';
  let txt = 'Handed over · ' + (stampText(r.doneAt) || 'Time not recorded'), late = false;
  if (!r.done) {
    const gap = Math.round((new Date(SR.weekStart(p.use.month, p.use.week)) - new Date(SR.weekStart(p.ym, p.w))) / 6048e5), use = stageOf(p.use.stage).short.toLowerCase(); late = today() > p.due;
    txt = `${late ? 'Was due' : 'Hand over by'} ${SR.dayLong(p.due)} · ${gap ? `${gap} week${gap > 1 ? 's' : ''} before ${use}` : 'Same week as ' + use} (${weekName(p.use.month, p.use.week)})`;
  }
  return line('r:asset', 'Assets', `<label class="ack"><span class="${late ? 'late' : ''}">${txt}</span><input type="checkbox" class="tick lg" data-r="asset" ${r.done ? 'checked' : ''} aria-label="Assets handed over"></label>`);
}
function stageHtml(r) {
  const T = ed.tpl, post = r.stage === 'post', shoot = r.stage === 'shoot', on = SR.stageDone(r), word = shoot ? 'Shot' : 'Done', stamp = shoot ? r.shotAt : r.doneAt, crew = crewOf(r), all = ed.info.brand === 'all';
  let a = '', b = '';
  if (T) a = line('r:week', 'Week', seg('tweek', [1, 2, 3, 4].map(w => [w, 'W' + w]), r.week, 'Week'));
  else {
    a = line('r:status', 'Status', `${on ? `<small>${stampText(stamp) || 'Time not recorded'}</small>` : ''}${seg('st', [[0, 'To do'], [1, word]], on ? 1 : 0, 'Status')}`)
      + line('r:week', 'Week', `<select id="eWeek" data-r="week">${weekOpts(r.month, r.week)}</select>`, 'eWeek');
    if (post) a += line('r:pdate', 'Posting date', dateField('ePost', 'data-i="date"', ed.info.date), 'ePost');
    else if (SR.WORK_DAY_STAGES.includes(r.stage) && !all) a += line('r:day', 'Day', `${r.workDate ? '' : '<small>Optional</small>'}${dateField('eDay', 'data-r="day"', r.workDate)}`, 'eDay');
  }
  if (!post) {
    b = T ? line('r:who', 'Done by', seg('owner', [['personal', specialistName()], ['outsource', 'Outsource']], r.owner, 'Done by')) : `<div class="gr" data-key="r:who"><span class="gl">Done by</span><div class="gv chips">${whoHtml(r)}</div></div>` + othersHtml(r);
    if (timed(r)) b += line('r:days', 'Days', `<small>${shoot && !T ? crew.length ? `Whole day · ${crew.length + 1} contents · Counted once` : 'This shoot' : ''}</small><span class="step"><button type="button" data-step="-0.5" aria-label="Less">−</button><input id="eDays" data-r="days" class="${ed.need === r.id && !r.days ? 'need' : ''}" inputmode="decimal" value="${r.days || ''}" placeholder="0"><button type="button" data-step="0.5" aria-label="More">+</button></span>`, 'eDays');
    if (shoot && !T && !all) b += `<div class="gr" data-key="r:crew"><span class="gl">Shot with</span><div class="gv chips">${crew.map(x => `<span class="chip"><span>${esc(nameOf(x))}</span><button type="button" data-e="uncrew" data-v="${esc(x.id)}" aria-label="Remove ${esc(nameOf(x))}">×</button></span>`).join('')}<button type="button" class="addb" data-e="crew">+ Add</button></div></div>` + assetLine(r);
  }
  const hint = post ? '' : r.owner === 'personal' ? `${esc(specialistName())} takes part · Solid card, days count` : 'Outsourced · Dashed card, no days';
  const soon = post && !ed.tpl ? SR.postTooEarly(ed.rows.map(x => x.stage === 'post' ? { ...x, date: ed.info.date } : x)) : '';
  return `<div class="grp">${a}</div>${b ? `<div class="grp">${b}</div>` : ''}${soon ? `<p class="gf late">${earlyText(soon)}</p>` : ''}${hint ? `<p class="gf">${hint}</p>` : ''}<div class="grp nt"><div class="gr col"><textarea id="eNote" data-r="note" rows="2" placeholder="Note" aria-label="Note" maxlength="5000">${esc(r.note)}</textarea></div></div>`;
}
function drawEditor(move = true) {
  ed.steps.note(draftOf(), lookOf(), ed.field, Date.now()); ed.field = '';
  const r = curRow(), i = ed.info, saved = isSaved(r), name = ed.tpl ? (ed.isNew ? 'New template task' : i.item) : i.title || (ed.isNew ? 'New task' : i.item);
  const meta = ed.tpl ? [brandOf(i.brand).name, 'Monthly template'].join(' · ') : metaLine({ ...i, cid: ed.cid }) + (i.date ? ' · Posting ' + SR.dayLong(i.date) : '');
  Motion.morph(sheet, `<header class="sh-h ed-h">${logoHtml(brandOf(i.brand))}<h3 id="taskTitle">${esc(name)}</h3><button type="button" class="round x" data-close aria-label="Close"></button></header>`
    + `<div class="ed-m"><span>${ed.copy ? '<b>Copy, not saved yet</b> · ' : ''}${esc(meta)}</span>${!ed.tpl && !ed.isNew ? Notion.link(ed.cid) : ''}<button type="button" class="link" data-e="info" aria-expanded="${ed.infoOpen}">${ed.infoOpen ? 'Hide info' : 'Edit info'}</button></div>`
    + `<div class="sh-b">${ed.infoOpen ? infoHtml() : ''}${tabsHtml()}<div data-key="row:${esc(r.id)}:${r.stage}" class="${ed.swap ? 'fresh' : ''}">${stageHtml(r)}</div></div>`
    + `<footer class="sh-f">${canWrite && saved ? '<button type="button" class="btn danger" data-e="del">Delete</button>' : canWrite && ed.rows.length > 1 ? '<button type="button" class="btn danger" data-e="del">Remove stage</button>' : ''}${canWrite && !ed.isNew ? '<button type="button" class="btn" data-e="dup">Duplicate</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn ink" data-e="save" ${canWrite ? '' : 'disabled'}>Save</button></footer>`, move);
  Motion.thumbs(sheet);
}
/* The undo keys while the editor is open: one change of the draft back, or forward again. */
function stepEditor(fwd) {
  if (!ed || ed.busy) return true;
  const s = fwd ? ed.steps.forward() : ed.steps.back(); if (!s) return false;
  const f = document.activeElement, typing = sheet.contains(f) && f.matches('input,textarea'); if (typing) f.blur();
  Object.assign(ed, s); drawEditor(); if (typing && f.isConnected) f.focus({ preventScroll: true });
  return true;
}
function showRow(id) { if (id === ed.cur) return; ed.cur = id; ed.swap = true; drawEditor(); ed.swap = false; }

/* ---------- typing and tapping ---------- */
function setType(v) {
  ed.type = v; const l = TYPES.find(x => x[0] === v)[1];
  ed.num = ed.tpl && isContent() ? String(nextNum(v, ed.info.brand)) : ''; ed.info.item = v === 'other' ? '' : ed.num ? l + ' ' + ed.num : l;
  /* A stage this type does not have goes, unless it is saved already. */
  const fits = r => SR.stagesFor(v).includes(r.stage) || isSaved(r), left = ed.rows.filter(fits);
  if (left.length && left.length < ed.rows.length) { ed.rows = left; if (!left.some(r => r.id === ed.cur)) ed.cur = left[0].id; }
  /* A new content with one stage nobody chose starts at the stage that suits its type. */
  if (ed.isNew && ed.rows.length === 1 && (!ed.fixed || !fits(ed.rows[0]))) { const r = ed.rows[0], s = FIRST_STAGE[v], dated = x => SR.WORK_DAY_STAGES.includes(x); if (dated(r.stage)) ed.day = r.workDate; if (r.stage !== s) { ed.rows = [SR.newRow(s, { id: r.id, month: r.month, week: r.week, workDate: dated(s) && ed.day || '', owner: r.owner, people: r.people, note: r.note })]; watchCrew(true); } }
}
sheet.addEventListener('input', e => {
  if (!ed) return; const { i, r: f } = e.target.dataset, v = e.target.value, r = curRow();
  /* A year still being typed is not a date yet. */
  if (e.target.type === 'date' && v && v < '2000') return;
  if (i === 'type') setType(v);
  else if (i === 'num') { ed.num = v.replace(/\D/g, '').replace(/^0+/, ''); ed.info.item = TYPES.find(x => x[0] === ed.type)[1] + (ed.num ? ' ' + ed.num : ''); }
  else if (i === 'date') setPostDate(v);
  else if (i) ed.info[i] = v;
  if (f === 'week') { const [ym, w] = v.split('|'); setWeek(r, ym, Number(w)); }
  if (f === 'day') setDay(r, v);
  if (f === 'days') r.days = Math.max(0, SR.halfRound(parseFloat(v) || 0));
  if (f === 'note') r.note = v;
  if (f === 'oth') r.people = r.people.map((k, n) => n === Number(e.target.dataset.n) ? SR.OTHER + v : k);
  if (f === 'asset') Object.assign(r, SR.tick(r, 'asset', e.target.checked, new Date().toISOString()));
  if (e.target.matches('textarea,input:not([type=date],[type=checkbox])')) ed.field = e.target.id;
  if (i || f) drawEditor();
});
/* Leaving a field shows what it was understood as. */
sheet.addEventListener('focusout', e => { if (ed && e.target.dataset && e.target.dataset.r === 'days') setTimeout(() => { if (ed) drawEditor(); }, 0); });
sheet.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !ed) return; const { e: what, v, row, addst } = b.dataset, r = curRow();
  if (row) { showRow(row); return; }
  if (addst) { addStage(addst); return; }
  if (what === 'info') { ed.infoOpen = !ed.infoOpen; drawEditor(); }
  if (what === 'st') { Object.assign(r, SR.tick(r, 'stage', v === '1', new Date().toISOString())); drawEditor(); }
  if (what === 'rel') { ed.info.cycleRel = Number(v); drawEditor(); }
  if (what === 'tweek') { r.week = Number(v); drawEditor(); }
  if (what === 'owner') { r.owner = v; if (v === 'personal' && !r.days) r.days = SR.DEFAULT_DAYS[r.stage]; drawEditor(); }
  if (what === 'nodate') { if (v === 'eDay') setDay(r, ''); else setPostDate(''); drawEditor(); const f = $('#' + v); if (f) { f.value = ''; f.focus(); } }
  if (what === 'unwho') { setWho(r, SR.whoKeys(r, specialist()).filter(k => k !== v)); drawEditor(); }
  if (what === 'who') openWho(b, r);
  if (what === 'uncrew') { ed.picked = (ed.picked || []).filter(id => id !== v); ed.out = [...ed.out, v]; recount(r); drawEditor(); }
  if (what === 'crew') {
    const now = crewOf(r).map(x => x.id), list = SR.shotWithOptions({ ...r, cid: ed.cid, brand: ed.info.brand }, allTasks()).filter(x => !now.includes(x.id));
    openMenu(b, list.map(x => ({ v: x.id, l: nameOf(x), hint: `${brandOf(x.brand).short || brandOf(x.brand).name} · ${x.workDate ? SR.dayShort(x.workDate) : weekName(x.month, x.week)}` })), { none: r.workDate ? 'No other shoot left to add' : 'Set a Day first. No other shoot has one yet.', pick: id => { joinShoot(r, id); drawEditor(); } });
  }
  if (what === 'del') deleteEditor();
  if (what === 'dup') duplicateEditor();
  if (what === 'save') saveEditor();
});
/* A new stage starts in the week of the stage before it. */
function addStage(stage) {
  const ref = ed.rows.filter(x => stageIdx(x.stage) < stageIdx(stage)).pop() || ed.rows[0], at = stage === 'post' && ed.info.date ? SR.weekOf(ed.info.date) : { ym: ref.month, w: ref.week };
  const row = SR.newRow(stage, { id: uid(), month: at.ym, week: at.w }); ed.rows = [...ed.rows, row].sort(byStage);
  if (stage === 'shoot') { ed.shootId = row.id; ed.crew = ''; ed.crew0 = { key: '', days: row.days }; }
  showRow(row.id);
}
function dropRow(id) {
  const i = ed.rows.findIndex(r => r.id === id), saved = isSaved(ed.rows[i]); [ed, ed.base, ed.first].forEach(o => { o.rows = o.rows.filter(r => r.id !== id); });
  if (id === ed.shootId) asSaved();
  ed.cur = ''; showRow((ed.rows[i] || ed.rows[i - 1]).id); if (id === ed.shootId) watchCrew();
  /* What is deleted in the schedule comes back with its own undo, not with the draft's. */
  if (saved) startSteps();
}

/* ---------- save, delete, duplicate ---------- */
function problem() {
  if (!ed.info.item.trim()) return { msg: 'Give the task a name', at: '#eItem', info: true };
  if (ed.tpl && isContent() && !ed.num) return { msg: 'Enter a number, like 5 for Reels 5', at: '#eNum', info: true };
  if (!ed.tpl && isContent() && !ed.info.title.trim()) return { msg: 'Give this content a name', at: '#eTitle', info: true };
  if (ed.info.brand === 'all' && !ed.tpl && !state.settings.brands.length) return { msg: 'Add a brand in Settings first' };
  /* Stages nobody touched are left as they are, also when their days were never filled in. */
  const was = new Map(ed.base.rows.map(x => [x.id, JSON.stringify(x)])), r = ed.rows.find(x => timed(x) && !(x.days > 0) && (x.id === ed.cur || was.get(x.id) !== JSON.stringify(x)));
  return r ? { msg: `Fill in the days for ${stageOf(r.stage).name}`, at: '#eDays', row: r.id } : null;
}
async function willOvertime(before, after) {
  const o = SR.overtime(before, after, capDays()); if (!o) return true;
  const ok = await ask('OMG! Are you willing to OT?😍', `${o.ym === 'tpl' ? 'W' + o.w : weekName(o.ym, o.w)} goes from ${o.from} to ${o.to} self days, over the ${capDays()}-day capacity.`, [{ label: "No...It's a prank...haha😅", value: null }, { label: 'Yes! I love my job🥲', value: 'yes', cls: 'ink' }]) === 'yes';
  if (!ok) toast('Not saved yet. Change the days or the week.', 3200);
  return ok;
}
async function saveEditor() {
  if (!canWrite || !ed || ed.busy) return;
  const p = problem();
  if (p) { toast(p.msg, 3000); if (p.info) ed.infoOpen = true; if (p.row) { ed.need = p.row; ed.cur = p.row; } drawEditor(); const f = p.at && sheet.querySelector(p.at); if (f) { f.focus(); f.scrollIntoView({ block: 'center' }); } return; }
  const mine = ed; mine.busy = true;
  try {
    ed.info.item = ed.info.item.trim(); if (!ed.tpl) ed.info.title = ed.info.title.trim();
    const name = ed.tpl ? ed.info.item : SR.shortTitle(ed.info.title) || ed.info.item;
    const { tpl, isNew } = ed, word = isNew ? 'Add ' : 'Edit ', there = isNew || ed.base.rows.some(isSaved);
    const leave = () => { shutEditor(); if (!there) toast('Someone else deleted this meanwhile. Nothing was saved.', 3500); };
    /* Not saved: the editor comes back with everything still in it. */
    const again = () => { if (canWrite && !ed) { ed = mine; drawEditor(false); openOv('#taskOv'); } };
    if (tpl) {
      const make = () => SR.planTpl(ed, state.template.tasks), month = l => (l || []).map(t => ({ ...t, days: Number(t.days) || 0, month: 'tpl' })), plan = make(); if (!plan) { leave(); return; }
      if (!await willOvertime(month(state.template.tasks), month(plan))) return;
      const tasks = make(); shutEditor(); if (tasks && !await saveTemplate(tasks, word + name + ' in the template')) again(); return;
    }
    const make = () => SR.planSave(ed, allTasks(), { uid, brands: state.settings.brands.map(b => b.id) }), empty = p => !p.writes.length && !p.dels.length, first = make(); if (empty(first)) { leave(); return; }
    const changed = new Set([...first.dels, ...first.writes.map(w => w.id)]);
    if (!await willOvertime(allTasks(), [...allTasks().filter(t => !changed.has(t.id)), ...first.writes])) return;
    /* Someone else may have changed something while the question was open. */
    const plan = make(); if (empty(plan)) { leave(); return; }
    shutEditor();
    if (await commit(word + name, plan.writes, plan.dels)) toast(`${isNew ? 'Added' : 'Saved'} · ${name}`); else again();
  } finally { mine.busy = false; }
}
async function deleteEditor() {
  const r = curRow();
  if (!isSaved(r)) { if (ed.rows.length > 1) dropRow(r.id); else { shutEditor(); toast('Someone else deleted this already.', 3000); } return; }
  const ids = ed.rows.filter(isSaved).map(x => x.id), n = ids.length, name = ed.tpl ? ed.info.item : nameOf(ed.info), stage = stageOf(r.stage).name;
  const a = await askDelete(name, n, stage, `You are on ${stage}.`, ed.tpl ? '' : Notion.fate(ed.cid));
  if (!a || !ed) return;
  const out = a === 'all' ? ids : [r.id], tpl = ed.tpl;
  /* One stage gone: the editor stays open on the others, with whatever was changed there. */
  if (a === 'all') shutEditor(); else dropRow(r.id);
  await removeTasks(out, tpl, name + (a === 'one' ? ' · ' + stage : ''));
}
/* From the right-click menu: the same question and the same undo. */
async function deleteTask(id, tpl, asset) {
  const list = () => tpl ? tplTasks() : allTasks(), t = list().find(x => x.id === id); if (!t || !canWrite) return;
  const same = () => list().filter(x => x.cid === t.cid).map(x => x.id), name = tpl ? t.item : nameOf(t), stage = stageOf(t.stage).name;
  const a = await askDelete(name, same().length, stage, asset ? `These assets belong to ${stage}.` : `This card is ${stage}.`, tpl ? '' : Notion.fate(t.cid)); if (!a) return;
  /* Someone else may have deleted it while the question was open. */
  const out = a === 'all' ? same() : same().filter(x => x === id); if (!out.length) { toast('Someone else deleted this already.', 3000); return; }
  await removeTasks(out, tpl, name + (a === 'one' ? ' · ' + stage : ''));
}
/* fate: 'page' when it has a page in Notion, which goes along when nothing of it is left; 'kept' when it only stays in Recently deleted. */
const askDelete = (name, n, stage, here, fate) => ask(`Delete ${name}?`, n > 1 ? `This content has ${n} stages. ${here}${fate === 'page' ? ` Deleting all ${n} also moves its Notion page to Trash. You can restore it for 30 days.` : fate ? ` After deleting all ${n}, you can restore it for 30 days.` : ''}` : fate === 'page' ? 'Also moves its Notion page to Trash. You can restore it for 30 days.' : fate ? 'You can restore it for 30 days.' : 'Undo brings it back.', n > 1 ? [{ label: `Only ${stage}`, value: 'one', cls: 'danger' }, { label: `All ${n} stages`, value: 'all', cls: 'danger' }, { label: 'Cancel', value: null }] : [{ label: 'Cancel', value: null }, { label: 'Delete', value: 'all', cls: 'danger' }]);
async function removeTasks(ids, tpl, what) {
  if (tpl) saveTemplate((state.template.tasks || []).filter(t => !ids.includes(t.id)), `Delete ${what}`);
  else { const p = SR.planDelete(ids, allTasks()); if (!await commit(`Delete ${what}`, p.writes, p.dels)) return; }
  toast(`Deleted · ${what}`);
}
async function duplicateEditor() {
  const n = ed.rows.length, lost = isDirty() ? ' Changes to this one that are not saved are dropped.' : ''; let rows = ed.rows;
  if (n > 1 || lost) {
    const a = await ask(`Duplicate ${ed.tpl ? ed.info.item : nameOf(ed.info)}?`, (n > 1 ? `This content has ${n} stages. You are on ${stageOf(curRow().stage).name}.` : '') + lost, [...(n > 1 ? [{ label: 'Only this stage', value: 'one' }] : []), { label: n > 1 ? `All ${n} stages` : 'Duplicate', value: 'all', cls: 'ink' }, { label: 'Cancel', value: null }]);
    if (!a || !ed) return; if (a === 'one') rows = [curRow()];
  }
  startCopy(ed.tpl, ed.info, rows, curRow().id);
}
/* From the right-click menu: the content as it is saved now. */
function duplicateTask(id, tpl, one, from) {
  const all = tpl ? tplTasks() : allTasks(), t = all.find(x => x.id === id); if (!t || !canWrite) return;
  startCopy(tpl, infoOf(t, tpl), one ? [t] : all.filter(x => x.cid === t.cid), id, from);
}
/* A copy is a draft: nothing is written before Save. It has no dates and nothing ticked. */
function startCopy(tpl, of, list, cur, from) {
  const info = clone(of), type = typeOf(info.item), rows = clone(list).map(r => ({ ...r, was: r.id, id: uid(), workDate: '', done: false, shot: false, doneAt: '', shotAt: '' }));
  if (tpl) { if (type === 'reels' || type === 'post') info.item = TYPES.find(x => x[0] === type)[1] + ' ' + nextNum(type, info.brand); } else info.date = '';
  const at = (rows.find(r => r.was === cur) || rows[0]).id; rows.forEach(r => { delete r.was; });
  startEditor({ tpl, isNew: true, copy: true, fixed: true, cur: at, info, rows }, from);
}
