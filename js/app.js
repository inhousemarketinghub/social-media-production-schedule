/* The schedule page: data and saving, cards and views, the preview, ticks, dragging, and every dialog except the editor.
   Rules come from js/schedule-rules.js, movement from js/motion.js, the editor is js/editor.js. */
const SR = window.ScheduleRules, Motion = window.Motion, Sea = window.Sea;

/* ================= constants ================= */
const STAGES = [
  { id: 'pre', name: _t('Pre-production'), short: _t('Pre-prod') },
  { id: 'shoot', name: _t('Shooting'), short: _t('Shoot') },
  { id: 'edit', name: _t('Editing'), short: _t('Edit¦stage') },
  { id: 'design', name: _t('Designing'), short: _t('Design') },
  { id: 'post', name: _t('Posting'), short: _t('Post¦stage') },
];
const svg = (d, w = 2) => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
/* The stages' own icons come from js/look.js, because everyone can choose them. */
const ICON = {
  check: svg('<path d="M3 8.5l3 3 7-7"/>', 2.5),
  link: svg('<path d="M6.5 9.5l3-3M7.5 4.5l1-1a2.5 2.5 0 013.5 3.5l-1 1M8.5 11.5l-1 1A2.5 2.5 0 014 9l1-1"/>', 1.8),
};
const BRAND_COLOR = { clay: '#9A3D25', olive: '#4A6010', sun: '#8A6400', sky: '#1F5F7A', plum: '#5B3D7A', stone: '#5C5952' };
const COLOR_MIGRATE = { blue: 'sky', green: 'olive', peach: 'clay', yellow: 'sun', lilac: 'plum' };
const STAGE_COLOR = { pre: '#E3B321', design: '#7B5EA7', shoot: '#BA4E33', edit: '#6B8A1E', post: '#2E8B74' };
const GENERAL = { id: '', name: _t('General'), short: '', color: 'sun' };
const ALLB = { id: 'all', name: _t('All projects'), short: '', color: 'stone' };
const DEFAULT_SETTINGS = {
  brands: [{ id: 'dc', name: 'Dream Crafter', short: 'DC', color: 'clay' }, { id: '2990', name: "2990's", short: "2990's", color: 'olive' }],
  workDays: 5, subtitle: '1 Social Media Specialist | 2 Projects',
};
const LS_KEY = 'sm-schedule-v2', LS_THEME = 'sm-theme', LS_UI = 'sm-ui';
const WEEKS_WEEK_DEFAULT = [1, 2, 3, 4].map(w => ({ dm: 0, w }));
const WEEKS_MATRIX_DEFAULT = [{ dm: -1, w: 4 }, ...WEEKS_WEEK_DEFAULT, { dm: 1, w: 1 }, { dm: 1, w: 2 }];
/* What a card can show besides its name. The preview always shows everything. */
const FIELDS = [
  ['day', _t('Day'), true], ['days', _t('Number of days'), true], ['who', _t('People, when others take part'), false], ['mo', _t('Batch month'), false],
  ['rank', _t('Place in the batch, like 2/5'), false], ['date', _t('Posting Date on every stage'), false], ['note', _t('Note'), false],
];

/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cidOf = () => 'c_' + uid();
const pad2 = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const today = () => ymd(new Date());
const nowWeek = () => SR.weekOf(today());
function addMonths(ym, n) { const [y, m] = ym.split('-').map(Number); return ymd(new Date(y, m - 1 + n, 1)).slice(0, 7); }
function monthDiff(a, b) { const [ay, am] = a.split('-').map(Number), [by, bm] = b.split('-').map(Number); return (by - ay) * 12 + (bm - am); }
function monthShort(ym) { if (Lang.zh) return Number(ym.slice(5, 7)) + '月'; const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleString('en', { month: 'short' }); }
/* So many work days, short: 1.5d. */
const dd = n => n + (Lang.zh ? '天' : 'd');
const monthLabel = ym => Lang.zh ? `${ym.slice(0, 4)}年${monthShort(ym)}` : monthShort(ym) + ' ' + ym.slice(0, 4);
const weeksIn = ym => SR.weekStart(ym, 5) ? 5 : 4;
const dayMonth = ds => Lang.zh ? `${monthShort(ds.slice(0, 7))}${Number(ds.slice(8))}日` : Number(ds.slice(8)) + ' ' + monthShort(ds.slice(0, 7));
function weekRange(ym, w) { const a = SR.weekStart(ym, w); if (!a) return ''; const b = SR.addDays(a, 6); return Lang.zh ? `${dayMonth(a)}至${a.slice(0, 7) === b.slice(0, 7) ? Number(b.slice(8)) + '日' : dayMonth(b)}` : (a.slice(0, 7) === b.slice(0, 7) ? Number(a.slice(8)) : dayMonth(a)) + ' to ' + dayMonth(b); }
/* A day, or the first and the last of several in a row: "Thu 24 – Sat 26". long: with the month, which is said once when it is the same. */
function daysText(a, b, long) {
  const f = long ? SR.dayLong : SR.dayShort; if (!a || !b || b <= a) return f(a);
  if (Lang.zh) return long ? `${dayMonth(a)}至${dayMonth(b)}` : `${f(a)}至${f(b)}`; return `${a.slice(0, 7) === b.slice(0, 7) ? SR.dayShort(a) : f(a)} – ${f(b)}`;
}
const stepDays = (t, long) => t.stage === 'post' ? daysText(t.date, '', long) : daysText(t.workDate, SR.endOf(t), long);
const weekName = (ym, w) => monthShort(ym) + ' W' + w;
function shiftDate(ds, n) { const [y, m, d] = ds.split('-').map(Number); return ymd(new Date(y, m - 1 + n, Math.min(d, new Date(y, m + n, 0).getDate()))); }
function stampText(iso) { const d = new Date(iso); if (!iso || isNaN(d)) return ''; const h = d.getHours(); if (Lang.zh) return `${d.getMonth() + 1}月${d.getDate()}日 · ${h}:${pad2(d.getMinutes())}`; return `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })} · ${h % 12 || 12}:${pad2(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}`; }
const stageOf = id => STAGES.find(s => s.id === id) || STAGES[0];
const stageIdx = id => STAGES.findIndex(s => s.id === id);

function itemType(item) { const s = (item || '').toLowerCase(); return s.startsWith('reel') ? 'reels' : s.startsWith('post') ? 'post' : 'general'; }
/* On the schedule the number is only a label; people see the type alone. */
function typeLabel(item) { const t = itemType(item); return t === 'reels' ? 'Reels' : t === 'post' ? 'Post' : item; }
/* What the Format filter goes by: the two kinds of Post apart. */
const formatKey = t => { const k = itemType(t.item); return k === 'post' && t.format === SR.SINGLE ? 'single' : k; };
const FORMAT_NAME = { reels: SR.FORMATS[0], post: SR.FORMATS[1], single: SR.SINGLE };
function itemSort(a, b) { const o = { general: 0, reels: 1, post: 2 }, n = s => parseInt((s.match(/\d+/) || [0])[0], 10); return o[itemType(a)] - o[itemType(b)] || n(a) - n(b) || a.localeCompare(b); }
const nameOf = t => SR.shortTitle(t.title) || typeLabel(t.item);
/* "Ep 2: Sofa Process" -> "Ep 2", for short lists. */
const tinyName = t => { const n = nameOf(t), m = n.match(/^(ep\.?\s*\d+)\s*[:：]/i); return m ? m[1] : n; };

function brandOf(id) { return id === 'all' ? ALLB : state.settings.brands.find(b => b.id === id) || (id === '' ? GENERAL : { id, name: id, short: id, color: 'stone' }); }
/* Two letters of a name; of a Chinese one the first sign, which says as much and fits. */
const initials = s => { const l = [...String(s).replace(/[^\p{L}\p{N}]/gu, '')]; return /\p{Script=Han}/u.test(l[0] || '') ? l[0] : l.slice(0, 2).join('').toUpperCase(); };
function logoHtml(b, lg) {
  if (!b || b.id === '') return '';
  if (b.id === 'all') return brandsNow().map(x => logoHtml(x, lg)).join('');
  if (b.logo) return `<img class="logo${lg ? ' lg' : ''}" src="${esc(b.logo)}" alt="${esc(b.short || b.name)}">`;
  const c = BRAND_COLOR[COLOR_MIGRATE[b.color] || b.color] || BRAND_COLOR.stone;
  return `<span class="logo ini${lg ? ' lg' : ''}" style="background:${c}" title="${esc(b.name)}">${esc(initials(b.short || b.name))}</span>`;
}
/* A message that comes, or is still to be seen, while the tutorial has the screen waits until it is over: it may offer to try a save again. One with a button is not
   replaced by one without. Gives true when there was one to show. */
let heldToast = null, lastToast = null;
function holdToast(on) { const t = $('#toast'); if (on) { if (t.classList.contains('show') && lastToast && lastToast.slice(2).some(Boolean)) heldToast = lastToast; t.classList.remove('show'); return false; } const h = heldToast; heldToast = null; if (h) toast(...h); return !!h; }
/* act: { label, run }, a button beside the words. */
/* act: what can be done about it, at most two. */
function toast(msg, ms = 2400, ...acts) {
  if (practising()) { if (!heldToast || acts.some(Boolean) || !heldToast.slice(2).some(Boolean)) heldToast = [msg, ms, ...acts]; return; } lastToast = [msg, ms, ...acts];
  const t = $('#toast'); t.textContent = msg; acts = acts.filter(Boolean); t.classList.toggle('act', !!acts.length); t.classList.toggle('two', acts.length > 1);
  if (acts.length) { t.innerHTML = '<span></span>' + '<button type="button"></button>'.repeat(acts.length); t.firstChild.textContent = msg; acts.forEach((a, i) => { const b = t.children[i + 1]; b.textContent = a.label; b.onclick = () => { t.classList.remove('show'); a.run(); }; }); }
  t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}

/* What a buddy brings as notifications (js/notice.js). own: this person is changing something right now, so what comes of it is no surprise. */
const notice = f => { try { if (window.Notice) Notice[f](); } catch (e) { /* the schedule works without them */ } };
/* The buddies hear what was done. They are company: a mistake of theirs never reaches the schedule. */
/* The schedule must be there even when the dashboard above it cannot be drawn. */
const dashHtml = () => { try { return Dash.html(); } catch (e) { console.error(e); return ''; } };
const buddy = (f, ...a) => { try { if (window.Buddy) Buddy[f](...a); } catch (e) { /* the schedule works without them */ } };

/* A segmented control. items: [{v, l, logo}]. set: the ui key it changes. */
function segHtml(items, cur, set) {
  return '<i class="thumb" data-live></i>' + items.map(i => `<button type="button" data-set="${set}" data-v="${esc(i.v)}" class="${String(cur) === String(i.v) ? 'on' : ''}" aria-pressed="${String(cur) === String(i.v)}">${i.logo || ''}${esc(i.l)}</button>`).join('');
}
const pickHtml = (attrs, checked, label, hint, off) => `<label class="gr pick${off ? ' off' : ''}"><input type="checkbox" class="tick lg" ${attrs} ${checked ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${label}</span>${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
function monthOpts(from, to, cur) { const l = new Set(cur ? [cur] : []); for (let m = from; m <= to; m = addMonths(m, 1)) l.add(m); return [...l].sort().map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${monthLabel(m)}</option>`).join(''); }
function fillMonths(sel, cur) { sel.innerHTML = monthOpts(addMonths(nowWeek().ym, -8), addMonths(nowWeek().ym, 14), cur); sel.value = cur; }

/* ================= theme ================= */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  $('meta[name=theme-color]').content = t === 'dark' ? '#0B1D1B' : '#F0F5F2';
}
(function () { let t = 'light'; try { t = localStorage.getItem(LS_THEME) || t; } catch (e) { /* private mode */ } applyTheme(t); })();
/* One setting with two values, kept on this device: Dark mode in the account menu flips it, Theme in Settings (js/look.js) sets it. */
function setTheme(t) { applyTheme(t); try { localStorage.setItem(LS_THEME, t); } catch (e) { /* private mode */ } }
function flipTheme() { setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); }

/* ================= state ================= */
let state = { tasks: {}, settings: SR.withDefaults(clone(DEFAULT_SETTINGS)), template: { tasks: [] }, people: [] };
let ui = {
  view: 'schedule', sub: 'matrix', capAxis: 'stage', owner: 'all', brand: 'all', type: 'all', status: 'open', months: [], month: nowWeek().ym,
  weeksWeek: WEEKS_WEEK_DEFAULT.slice(), weeksMatrix: WEEKS_MATRIX_DEFAULT.slice(), card: Object.fromEntries(FIELDS.map(f => [f[0], f[2]])),
  /* Later weeks of the calendar that were uncovered, by their Monday. */
  shown: [],
  /* The Board on a phone: one week at a time, or the wide table. bweek: which week, empty is this one. */
  wide: false, bweek: '',
};
const KEEP_UI = ['weeksWeek', 'weeksMatrix', 'card', 'shown', 'wide'];
(function () { try { const o = JSON.parse(localStorage.getItem(LS_UI) || '{}'); KEEP_UI.forEach(k => { if (o[k]) ui[k] = k === 'card' ? { ...ui.card, ...o.card } : o[k]; }); } catch (e) { /* a broken copy falls back to the defaults */ } })();
function saveUi() { try { localStorage.setItem(LS_UI, JSON.stringify(Object.fromEntries(KEEP_UI.map(k => [k, ui[k]])))); } catch (e) { /* private mode */ } }
let canWrite = true, isAdmin = true, mode = 'local', sb = null, session = null;

const allTasks = () => Object.values(state.tasks);
/* The projects that are worked on, and their cards. Whatever shows, counts or makes something new goes by these; whatever saves goes by all of them. */
const brandsNow = () => SR.activeBrands(state.settings), liveOf = l => SR.inUse(l, state.settings), liveTasks = () => liveOf(allTasks()), asleep = id => state.settings.brands.some(b => b.id === id && b.off);
const capDays = () => Number(state.settings.workDays) || 5;
/* People are Notion ids; state.people says who they are. */
const specialist = () => SR.specialistKey(state.settings, state.people), personName = k => SR.personName(state.people, k), specialistName = () => personName(specialist());
const assetOpt = () => ({ lead: state.settings.assetLead, workDays: capDays(), today: today() });
const siblings = t => allTasks().filter(x => x.id !== t.id && x.cid === t.cid);

/* Something just ticked stays where it is for a moment, so the tick can be seen before the line folds away. */
const linger = new Map();
function stay(id, ms = 650) { clearTimeout(linger.get(id)); linger.set(id, setTimeout(() => {
  linger.delete(id); let after = null; buddy('part', f => { after = f; }); render(true); if (after) try { after(n => !n.isConnected || leaving(n), linger.size > 0); } catch (e) { /* they are company, nothing more */ }
}, ms)); }
/* Ticked, and about to leave the page: a buddy comes and throws it away. Not with everything shown, where it stays. */
const bin = (card, on, ready) => { if (on && card && (ui.status !== 'all' || card.closest('#dash'))) buddy('bin', card, ready); };
/* The mouse goes down on a tick: the buddy sets out now and lands with the click. A finger may only be scrolling, so there it waits for the tick itself. */
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || e.button) return; const l = e.target.closest && e.target.closest('label'), i = l ? l.control : e.target;
  if (i && i.matches && i.matches('[data-tick]') && !['day', 'plan'].includes(i.dataset.tick) && !i.checked && !i.disabled) bin(i.closest('[data-id]'), true, true);
});

/* Late, and still wanted: what a content left open before it went out is forgotten, not late. */
const isOver = t => !OUT.has(t.cid) && window.CalendarRules.isLate(t, today());
const lateBoxes = () => assets.boxes.filter(b => b.late);
/* As many as a press on it will show: the other filters count too. */
const lateCount = () => liveTasks().filter(t => isOver(t) && visible(t, true)).length + lateBoxes().reduce((n, b) => n + b.items.filter(i => visible(i.shoot, true)).length, 0);
function visible(t, anyStatus) {
  if (!anyStatus && ui.status === 'open' && SR.stageDone(t) && !linger.has(t.id)) return false;
  if (!anyStatus && ui.status === 'late' && !isOver(t) && !linger.has(t.id)) return false;
  if (asleep(t.brand)) return false;
  if (ui.view !== 'template' && Profile.hides(t)) return false;
  if (ui.owner !== 'all' && SR.WORK_DAY_STAGES.includes(t.stage) && t.owner !== ui.owner) return false;
  if (ui.brand !== 'all' && t.brand !== ui.brand && t.brand !== 'all') return false;
  if (ui.months.length && t.month && !ui.months.includes(t.cycle || t.month)) return false;
  return ui.type === 'all' || formatKey(t) === ui.type;
}

/* The picture of a person as Notion has it, over the first letter of their name: that is what Notion shows for somebody without one, and what is left when it does not load. */
function personPic(k) { const p = state.people.find(x => x.id === k), pic = p && /^https:\/\//.test(p.avatar || '') ? p.avatar : ''; /* Under its own key: when somebody is taken off, their picture is never seen beside the next name. */ return `<i class="pav" data-key="pic:${esc(k)}" aria-hidden="true">${esc(([...personName(k)][0] || '').toUpperCase())}${pic ? `<img src="${esc(pic)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}</i>`; }

/* ================= saving ================= */
/* While the tutorial runs nothing is written, wherever it comes from. */
const practising = () => !!(window.Tutorial && Tutorial.on());
/* Undo steps: {label, ops: [{kind: 'task', id, was, now} | {kind: 'template' | 'settings', was, now}]}. */
const undoStack = [], redoStack = [];
let undoBusy = false;
function pushUndo(label, ops) { const e = { label, ops }; undoStack.push(e); if (undoStack.length > 60) undoStack.shift(); redoStack.length = 0; updateUndoBtn(); return e; }
function dropStep(stack, e) { const i = stack.indexOf(e); if (i >= 0) stack.splice(i, 1); updateUndoBtn(); }
function updateUndoBtn() {
  [['#undoBtn', undoStack, _t('Undo')], ['#redoBtn', redoStack, _t('Redo')]].forEach(([id, st, w]) => { const b = $(id); b.disabled = !st.length || !canWrite; b.title = st.length ? `${w}: ${st[st.length - 1].label}` : st === undoStack ? _t('Nothing to undo') : _t('Nothing to redo'); });
}
/* What is about to be taken away is looked at as it is now, not as it was when the laptop went to sleep. */
async function fresh() {
  if (!sb) return true; await saveQueue; if (await reload()) return true;
  toast(_t('Could not reach the schedule, so nothing was changed. Try again.'), 3500); return false;
}
/* Puts back only what that step changed: what someone else changed or deleted since stays as it is. */
async function step(from, to, word) {
  if (undoBusy || !from.length || !canWrite || practising()) return;
  if (from[from.length - 1].ops.some(o => o.kind === 'task' && !o.was)) { undoBusy = true; try { if (!await fresh()) return; } finally { undoBusy = false; } if (!from.length || !canWrite) return; }
  const e = from.pop(), writes = [], dels = [], ops = [], jobs = [], stays = SR.takenOver(e.ops, Object.values(state.tasks));
  e.ops.forEach(o => {
    if (o.kind !== 'task') {
      const cur = metaVal(o.kind), next = o.kind === 'template' ? SR.revertList(o.was, o.now, cur) : SR.merge(o.now, o.was, cur, true); if (SR.equal(next, cur)) return;
      ops.push({ kind: o.kind, was: clone(cur), now: clone(next) }); jobs.push(() => saveMeta(o.kind, next)); return;
    }
    if (!o.was && o.now && stays.has(o.now.cid)) return; const cur = state.tasks[o.id], next = SR.revert(o, cur); if (next === undefined) return;
    if (next) writes.push(next); else dels.push(o.id);
    ops.push({ kind: 'task', id: o.id, was: cur ? clone(cur) : null, now: clone(next) });
  });
  if (!ops.length) { updateUndoBtn(); toast(_t('Someone else changed this since, so it was left as it is.'), 3500); return; }
  if (writes.length || dels.length) jobs.push(() => write(writes, dels));
  const back = { label: e.label, ops }; to.push(back); undoBusy = true; toast(`${word}: ${e.label}` + (stays.size ? _t('. What someone else changed since was left as it is.') : ''));
  try { if (!(await Promise.all(jobs.map(j => j()))).every(ok => ok === true)) { dropStep(to, back); from.push(e); } else { if (word === _t('Undone')) buddy('on', 'undo'); Invite.after(back); } } finally { undoBusy = false; updateUndoBtn(); }
}
const undo = () => step(undoStack, redoStack, _t('Undone')), redo = () => step(redoStack, undoStack, _t('Redone'));

/* One change of any size: shown at once, saved in one go, one undo step. Not saved means it is taken back on screen too. When the connection
   broke off halfway, the page shows what did arrive, and the step stays, so that Undo takes back just that. */
async function commit(label, writes, dels = [], held, own) {
  if (!canWrite || practising() || (!writes.length && !dels.length)) return false;
  const base = new Map([...writes.map(w => w.id), ...dels].map(id => [id, clone(state.tasks[id])]));
  const was = id => clone(state.tasks[id]) || null, e = pushUndo(label, [...writes.map(w => ({ kind: 'task', id: w.id, was: was(w.id), now: clone(w) })), ...dels.map(id => ({ kind: 'task', id, was: was(id), now: null }))]);
  notice('own'); const old = allTasks(), saving = write(writes, dels, held), now = allTasks(), ok = await saving;
  if (ok === true) buddy('saw', old, now); else if (ok !== 'part') dropStep(undoStack, e);
  /* own: whoever asked keeps what was typed and says so itself. Otherwise the message offers the same change once more. */
  if (ok === false && !own && broke) toast(broke, 12000, { label: _t('Try again'), run: () => again(label, base, writes, dels) });
  return ok === true;
}
/* The same change on top of what the schedule holds by now, which is read first. What someone else changed in the same place meanwhile, or
   deleted, stays: then nothing of this change is written, because half of it would fit nowhere. */
async function again(label, base, writes, dels) {
  if (sb) { await saveQueue; if (!await reload()) { toast(_t('Still no connection, so nothing was changed.'), 12000, { label: _t('Try again'), run: () => again(label, base, writes, dels) }); return; } }
  const cur = id => state.tasks[id], want = writes.map(w => { const was = base.get(w.id), now = cur(w.id); return !was ? now ? null : w : now ? SR.replay(was, w, now) : null; }), out = dels.filter(cur);
  if (want.includes(undefined) || out.some(id => SR.touched(base.get(id), cur(id)))) { toast(_t('Someone else changed this meanwhile, so it was left as it is. Look at it first.'), 5000); return; }
  const list = want.filter(Boolean); if (list.length || out.length) { commit(label, list, out); return; }
  /* The first try did arrive and only its answer got lost, or there is nothing left to change. */
  toast(!writes.length || writes.some(w => cur(w.id)) ? _t('It was saved after all.') : _t('Someone else deleted this meanwhile.'), 3500);
}
/* The template and the settings are one value each. */
const META = ['settings', 'template'], metaVal = key => key === 'template' ? state.template.tasks : state.settings;
function setMeta(key, value) { if (key === 'template') state.template = { tasks: value }; else state.settings = value; }
async function commitMeta(label, key, value) {
  if (!canWrite || practising()) return false;
  const e = pushUndo(label, [{ kind: key, was: clone(metaVal(key)), now: clone(value) }]), ok = await saveMeta(key, value); if (!ok) dropStep(undoStack, e);
  return ok;
}
const saveTemplate = (tasks, label) => commitMeta(label, 'template', tasks);

/* Can a step take several days? Not while the database has no place for the last one. */
let canSpan = true;
/* onServer is what the database holds, as far as this page knows: tasks by id, plus settings and template.
   The screen runs ahead of it while a save is on its way and shows it again once none is, so the two always end up the same. */
const onServer = new Map(), inFlight = new Map(), heardAt = new Map();
let saveQueue = Promise.resolve(), heard = 0;
function hear(id, value) { if (value) onServer.set(id, value); else onServer.delete(id); heardAt.set(id, ++heard); }
function showServer(id) {
  if (inFlight.has(id)) return; const v = onServer.get(id);
  if (META.includes(id)) { if (v) setMeta(id, v); } else if (v) state.tasks[id] = v; else delete state.tasks[id];
}
/* Saves go out one after another, so the last one made is the last one stored. Gives true, false, or 'part'. */
async function send(ids, job) {
  ids.forEach(id => inFlight.set(id, (inFlight.get(id) || 0) + 1)); broke = ''; saveSign(1);
  let error = null; const run = saveQueue.then(job).catch(e => { error = e || {}; }); saveQueue = run; await run;
  ids.forEach(id => { const n = inFlight.get(id) - 1; if (n) inFlight.set(id, n); else inFlight.delete(id); showServer(id); });
  renderSoon(); saveSign(-1, !error); if (error) handleErr(error);
  return error ? !!error.part && 'part' : true;
}
/* Beside the account button: "Saving…" when it takes a moment, then "Saved". It lies over nothing and moves nothing. */
let saving = 0, signT = 0, broke = '';
function saveSign(n, ok) {
  const s = $('#saveSign'), show = (t, cls) => { s.textContent = t; s.className = 'savesign show ' + cls; }; saving += n; clearTimeout(signT);
  if (saving > 0) { if (n > 0) signT = setTimeout(() => { if (saving > 0) show(_t('Saving…'), 'busy'); }, 350); return; }
  if (!ok) { s.className = 'savesign'; return; } show(_t('Saved'), 'ok'); signT = setTimeout(() => { s.className = 'savesign'; }, 1500);
}
/* My own saves come back through the live channel. One that is older than my latest must not undo it on screen. */
const mine = new Map();
function mark(id, at) { const m = mine.get(id) || { old: new Set(), last: 0 }; if (m.last) m.old.add(m.last); m.last = at; mine.set(id, m); }
async function write(writes, dels, held) {
  const was = new Map(writes.map(w => [w.id, state.tasks[w.id]]));
  writes.forEach(w => { state.tasks[w.id] = w; }); dels.forEach(id => { delete state.tasks[id]; });
  render(true, held);
  if (!sb) { saveLocal(); return true; }
  return send([...was.keys(), ...dels], () => store(writes, dels, was));
}
/* New tasks go in whole, but never over one that somebody else brought back meanwhile. Of the ones there already only the changed columns are
   sent, those with the same change together. Once something turns out to be different from what this page thought, the rest is not sent. */
async function store(writes, dels, was) {
  const now = new Date().toISOString(), db = () => sb.from('sm_tasks'), fresh = writes.filter(w => !was.get(w.id)), groups = new Map();
  writes.filter(w => was.get(w.id)).forEach(w => { const patch = SR.rowPatch(was.get(w.id), w), k = JSON.stringify(patch); if (k === '{}') return; if (!groups.has(k)) groups.set(k, { patch, ids: [] }); groups.get(k).ids.push(w.id); });
  const take = ({ data, error }) => { if (error) throw error; data.forEach(x => { mark(x.id, Date.parse(x.updated_at)); hear(x.id, SR.rowToTask(x)); }); if (data.length) part = true; return data.length; };
  let part = false; const stop = async why => { await reload(); throw why; };
  try {
    if (fresh.length && take(await db().upsert(SR.taskRows(fresh, now), { ignoreDuplicates: true }).select()) < fresh.length) await stop({ back: true });
    for (const { patch, ids } of groups.values()) if (take(await db().update({ ...patch, updated_at: now }).in('id', ids).select()) < ids.length) await stop({ lost: true });
    if (dels.length) {
      const { data, error } = await db().delete().in('id', dels).select('id'); if (error) throw error; data.forEach(x => { mark(x.id, 0); hear(x.id); }); if (data.length) part = true;
      /* Gone before is fine. Still there means that it is not allowed. */
      if (data.length < dels.length) { await reload(); if (dels.some(id => onServer.has(id))) throw { code: '42501' }; }
    }
  } catch (e) { throw part ? { ...e, message: (e && e.message) || '', part } : e; }
}
async function saveMeta(key, value) {
  const base = metaVal(key); setMeta(key, value); render(true);
  if (!sb) { saveLocal(); return true; }
  return send([key], () => storeMeta(key, base, value));
}
/* Settings and template are one row each. What someone else stored meanwhile stays: only the difference between base and value goes on top of it,
   and only if the row is still the one that was read. If not, it is read again. */
async function storeMeta(key, base, value) {
  const db = () => sb.from('sm_meta'); let seen = '';
  for (let i = 0; i < 6; i++) {
    const { data: row, error } = await db().select('key,value,updated_at').eq('key', key).maybeSingle(); if (error) throw error;
    /* Nothing was written although nobody else was there: it is not allowed. */
    if (row && row.updated_at === seen) throw { code: '42501' };
    const next = row ? SR.merge(base, value, metaIn(row)) : value, body = { value: key === 'template' ? { tasks: next } : next, updated_at: new Date().toISOString() };
    const r = await (row ? db().update(body).eq('key', key).eq('updated_at', row.updated_at).select('key') : db().insert({ key, ...body }).select('key'));
    if (r.error && (row || r.error.code !== '23505')) throw r.error; if (!r.error && r.data.length) { hear(key, next); return; }
    seen = row ? row.updated_at : '';
  }
  throw { message: _t('Someone else was saving at the same moment. Try again.') };
}
function handleErr(e) {
  const m = (e && (e.message || e.code)) || '';
  if (/row-level security|permission|42501/i.test(m)) { canWrite = false; setSync(); toast(_t('You have view-only access. Changes were not saved.'), 3500); }
  else if (e && e.part) toast(_t('Only part of this was saved. Press Undo to take that back, or do it again.'), 6000);
  else if (e && e.back) toast(_t('Not saved. Someone else brought this back meanwhile, so look at it first.'), 4500);
  else if (e && e.lost) toast(_t('Not saved. Someone else deleted this meanwhile.'), 4500);
  else { broke = `${_t('Could not save, so the change was taken back.')} ` + (/fetch|network|load failed/i.test(m) || !m ? _t('Check the internet.') : m.slice(0, 80)); toast(broke, 4500); }
}
function loadLocal() {
  try {
    const o = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    if (o.tasks) state.tasks = Object.fromEntries(Object.values(o.tasks).map(t => [t.id, SR.normTask({ ...t, cid: t.cid || 'c_' + t.id })]));
    if (o.settings) state.settings = SR.withDefaults({ ...DEFAULT_SETTINGS, ...o.settings });
    if (o.template) state.template = o.template;
    if (o.people) state.people = o.people;
  } catch (e) { /* start empty */ }
}
function saveLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { toast(_t('This browser could not keep the change.')); } }

/* ================= sign in and live data ================= */
const SB_URL = 'https://annzpzubmtrzmejgbqjk.supabase.co';
const SB_KEY = 'sb_publishable_eYKsYf_uCsvXG7nGvzTfkg_YgOXS-pV';
function setSync() {
  updateUndoBtn();
  /* All well: only the green dot on the account button. Words appear when something is different. */
  const live = mode === 'live', ok = live && canWrite;
  $('#sync').hidden = ok; $('#syncText').textContent = live ? _t('View only') : _t('Connecting');
  $('#meBtn').dataset.state = ok ? 'ok' : live ? 'warn' : '';
  $('#addBtn').disabled = !canWrite;
}
/* wait: signed in already, only the connection is missing. */
const showGate = (on, wait) => { $('#gate').classList.toggle('show', on); $('#gate').classList.toggle('wait', !!wait); };
function gateMsg(t, cls) { const m = $('#gMsg'); m.textContent = t; m.className = 'msg ' + (cls || ''); }
async function initDb() {
  if (!window.supabase || !SB_URL.startsWith('http')) { mode = 'local'; setSync(); return; }
  Profile.back(); Insights.back(); Invite.back(); sb = supabase.createClient(SB_URL, SB_KEY);
  const { data: { session: s0 } } = await sb.auth.getSession(); session = s0;
  if (!session) { showGate(true); sb.auth.onAuthStateChange((ev, s1) => { if (s1 && !session) { session = s1; showGate(false); loadAll(); } }); return; }
  await loadAll();
  sb.auth.onAuthStateChange((ev, s1) => { session = s1; if (!s1) showGate(true); });
}
const metaIn = m => m.key === 'settings' ? SR.withDefaults({ ...DEFAULT_SETTINGS, ...m.value }) : (m.value && m.value.tasks) || [];
/* Everything there is now. What was heard or saved while the answer was on its way is newer than the answer. */
let loadedAt = 0;
async function reload() {
  const from = heard, newer = id => (heardAt.get(id) || 0) > from;
  let rows, meta;
  try {
    const [a, b] = await Promise.all([SR.readAll(last => { const q = sb.from('sm_tasks').select('*', { count: 'exact' }).order('id').limit(1000); return last === null ? q : q.gt('id', last); }), sb.from('sm_meta').select('key,value')]); if (b.error) return false;
    rows = a; meta = (b.data || []).filter(m => META.includes(m.key));
  } catch (e) { return false; }
  /* Signed out meanwhile: the database then answers with nothing at all. */
  if (!rows.length && Object.keys(state.tasks).length) return false;
  if (rows.length) canSpan = 'work_span' in rows[0]; const there = new Set(rows.map(x => x.id));
  [...onServer.keys()].forEach(id => { if (!META.includes(id) && !there.has(id) && !newer(id)) onServer.delete(id); });
  rows.forEach(x => { if (!newer(x.id)) onServer.set(x.id, SR.rowToTask(x)); });
  meta.forEach(m => { if (!newer(m.key)) onServer.set(m.key, metaIn(m)); });
  META.forEach(k => { if (!onServer.has(k)) onServer.set(k, metaVal(k)); });
  new Set([...Object.keys(state.tasks), ...onServer.keys()]).forEach(showServer);
  loadedAt = Date.now(); loading = false; return true;
}
/* The live channel sleeps when the laptop does, or the network is gone: catch up as soon as it is back. */
async function catchUp() { if (mode === 'live' && session) { const [ok, role] = await Promise.all([reload(), roleNow()]); if (role === '' && !ok) { await leaveIfOff(); return; } /* The rule was switched on meanwhile and Notion does not know this account: loading again leads to the screen that says so. */ if (!ok && role && role !== 'admin') { const g = await gateNow(); if (g && g.must && !g.known) { location.reload(); return; } } if (role) { setRole(role); setSync(); Settings.draw(); } if (ok) { renderSoon(); Notion.load(); Insights.load(true); Look.pull(); People.load(); Invite.load(); } } }
function setRole(role) { canWrite = role !== 'viewer'; isAdmin = role === 'admin'; }
/* What the signed-in person may do: admin, editor or viewer, '' when they are not on the list, null when there was no answer. */
async function roleNow() {
  try { const { data, error } = await sb.from('sm_allowed_users').select('role').eq('email', ((session && session.user && session.user.email) || '').toLowerCase()).maybeSingle(); return error ? null : data && data.role !== 'off' ? data.role : ''; } catch (e) { return null; }
}
/* Taken off the list while the page was open: the schedule does not stay on the screen. Loading again leads to the sign-in and says why. */
async function leaveIfOff() { if ((await sb.auth.getSession()).data.session) location.reload(); }
/* Only here: signing out on the computer must not sign the phone out. */
async function signOut() { await Reminders.leave(); if (window.Backdrop) await Backdrop.out(); await sb.auth.signOut({ scope: 'local' }); location.reload(); }
/* No answer is not a no: the sign-in stays, and it goes on by itself. */
function tryLater() {
  showGate(true, true); gateMsg(_t('Could not reach the schedule. Check the internet. It tries again by itself.')); $('#gAgain').hidden = false; $('#gAgain').onclick = () => go();
  const go = () => { clearTimeout(t); removeEventListener('online', go); loadAll(true); }, t = setTimeout(go, 5000); addEventListener('online', go);
}
/* Does everyone have to be known in Notion, and is this account? null: no answer, or a database that does not have the rule yet. */
async function gateNow() { try { const { data, error } = await sb.rpc('sm_gate'); return error || !data ? null : data; } catch (e) { return null; } }
/* The sync looks this account up in Notion and keeps the answer for the database. True when Notion knows them. */
async function knownNow() { try { const { data, error } = await sb.functions.invoke('notion-sync', { body: { action: 'me' } }); return !error && !!(data && data.ok && data.person); } catch (e) { return false; } }
/* Somebody Notion does not know, while everyone has to be: only this screen. An admin has the schedule behind it and can open People, to switch the rule off. */
function needLink(admin) {
  const box = $('#needLink'), say = (t, cls) => { const m = $('#nlMsg'); m.textContent = t; m.className = 'msg ' + (cls || ''); };
  box.classList.toggle('under', admin); box.classList.add('show'); showGate(false); $('#nlPeople').hidden = !admin;
  $('#nlGo').onclick = () => Profile.link(); $('#nlOut').onclick = signOut; $('#nlPeople').onclick = e => People.open(e.currentTarget);
  $('#nlAgain').onclick = async () => { say(_t('Looking in Notion…')); if (await knownNow()) location.reload(); else say(_t('Notion does not know this account yet. Link Notion, or ask to be invited to the team\'s Notion first.'), 'err'); };
}
async function loadAll(again) {
  const email = (session && session.user && session.user.email) || '';
  const role = await roleNow(); if (role === null) { tryLater(); return; }
  if (!role) { $('#gAgain').hidden = true; showGate(true); gateMsg(_t('This email is not on the access list. Ask Josiah to add you.'), 'err'); await sb.auth.signOut({ scope: 'local' }); return; }
  Profile.use(Profile.cloud(sb));
  const gate = await gateNow(); if (gate && gate.must && !gate.known && !(await knownNow())) { needLink(role === 'admin'); if (role !== 'admin') return; }
  if (window.Backdrop) Backdrop.use(Backdrop.cloud(sb, session.user.id)); const view = Look.use(Look.cloud(sb, email), session.user.id); Profile.look();
  /* Everything below starts once, and only when the schedule is here: a page that shows it without hearing of changes would grow old unseen. */
  if (!await reload()) { tryLater(); return; }
  if (again) { gateMsg(''); $('#gAgain').hidden = true; showGate(false); }
  setRole(role); mode = 'live'; setSync();
  if (window.Feedback) { try { Feedback.start({ role, email, uid: session.user.id }); } catch (e) { /* the schedule works without it */ } }
  People.start(People.cloud(sb), { email: email.toLowerCase(), admin: role === 'admin', must: () => state.settings.mustLink === true, setMust: async v => { const ok = await saveMeta('settings', SR.withDefaults({ ...state.settings, mustLink: v })); /* Switched off from the screen that asks for Notion: that screen goes. */ if (ok && !v) $('#needLink').classList.remove('show'); return ok; } }); render(); const notion = Notion.use(Notion.cloud(sb)); Reminders.start(Reminders.cloud(sb)); Invite.use(Invite.cloud(sb), session.user.id); Insights.use(Insights.cloud(sb), session.user.id);
  /* Only once it is known what the account has, nobody looks up something the person already chose. The welcome card of the tutorial comes before the buddies, and after the
     Profile that opens by itself on the way back from Notion: one thing at a time. */
  view.then(async there => { if (Lang.kept() !== Lang.now) { location.reload(); return; } Settings.back(); const ready = (async () => { await notion; if (there) Profile.find(); })(); try { if (window.Tutorial) await Tutorial.hello(there, ready); } catch (e) { console.error(e); } buddy('start', session.user.id); await ready; });
  sb.channel('sm-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sm_tasks' }, p => {
      const gone = p.eventType === 'DELETE', id = (gone ? p.old : p.new).id, m = mine.get(id);
      if (!gone && m && m.old.has(Date.parse(p.new.updated_at))) return;
      hear(id, gone ? null : SR.rowToTask(p.new)); showServer(id); renderSoon();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sm_meta' }, p => { if (p.new && META.includes(p.new.key)) { hear(p.new.key, metaIn(p.new)); showServer(p.new.key); renderSoon(); } })
    .subscribe(s => { if (s === 'SUBSCRIBED') catchUp(); if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') toast(_t('Live sync lost. Trying again. If this keeps showing, reload the page.'), 5000); });
}
$('#gGoogle').onclick = async () => {
  gateMsg(_t('Opening Google…'));
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
  if (error) gateMsg(`${_t('Could not start Google login:')} ` + error.message, 'err');
};
$('#gSend').onclick = async () => {
  const email = $('#gEmail').value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { gateMsg(_t('Enter a valid email.'), 'err'); return; }
  $('#gSend').disabled = true; gateMsg(_t('Checking…'));
  const { data: ok, error: e0 } = await sb.rpc('sm_can_login', { p_email: email });
  if (e0 || !ok) { gateMsg(e0 ? _t('Could not check this email. Check the internet and try again.') : _t('This email is not on the access list. Ask Josiah to add you.'), 'err'); $('#gSend').disabled = false; return; }
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
  $('#gSend').disabled = false;
  if (error) gateMsg(`${_t('Could not send:')} ` + error.message, 'err'); else gateMsg(_t('Link sent. Check your inbox and spam, then open it on this device.'), 'ok');
};
$('#gEmail').addEventListener('keydown', e => { if (e.key === 'Enter') $('#gSend').click(); });

/* ================= cards ================= */
/* Everything a render looks up more than once. */
let rankMap = {}, SHOOTS = new Map(), assets = { boxes: [], missing: new Set() }, early = new Map(), WAITS = new Map(), NOW = nowWeek(), OUT = new Set();
/* Place of each content among the same brand, type and batch, by posting date (undated last). */
function buildRanks() {
  rankMap = {}; const g = {};
  liveTasks().forEach(t => {
    const ty = itemType(t.item); if (!t.brand || t.brand === 'all' || ty === 'general') return;
    const k = `${t.brand}|${ty}|${t.cycle || t.month}`, m = g[k] = g[k] || {}, c = m[t.cid] = m[t.cid] || { cid: t.cid, date: '', item: t.item };
    if (t.date && (!c.date || t.date < c.date)) c.date = t.date;
  });
  Object.values(g).forEach(m => { const a = Object.values(m).sort((x, y) => (x.date || '9999').localeCompare(y.date || '9999') || itemSort(x.item, y.item) || x.cid.localeCompare(y.cid)); a.forEach((c, i) => { rankMap[c.cid] = `${i + 1}/${a.length}`; }); });
}
function buildAssets() {
  /* A line just ticked is still drawn, ticked, until it folds away. */
  const list = liveTasks(), shown = list.map(t => t.stage === 'shoot' && t.done && linger.has(t.id) ? { ...t, done: false } : t);
  assets = { boxes: SR.assetBoxes(shown, assetOpt()), missing: new Set(SR.assetBoxes(list, assetOpt()).flatMap(b => b.items.filter(i => i.plan.missing).map(i => i.plan.use.id))) };
}
/* Filmed more than once: which shoot a card is, from the second on. */
function buildShoots() { const by = new Map(); liveTasks().forEach(t => { if (t.stage === 'shoot') by.set(t.cid, [...(by.get(t.cid) || []), t]); }); SHOOTS = new Map([...by.values()].filter(l => l.length > 1).flatMap(l => SR.shootsOf(l).map((t, i) => [t.id, i + 1]))); }
/* Contents that are posted before one of their stages is planned: content id -> that stage. */
function buildEarly() {
  const by = new Map(); allTasks().forEach(t => { if (by.has(t.cid)) by.get(t.cid).push(t); else by.set(t.cid, [t]); });
  early = new Map([...by].map(([cid, rows]) => [cid, SR.postTooEarly(rows)]).filter(([, stage]) => stage));
}
const earlyText = stage => _t`⚠️ Posting is before ${stageOf(stage).name}`;
const doneCls = on => on ? ' done' : '';
/* of: whose tick it is, for somebody who hears the page instead of seeing it. */
const tickHtml = (what, on, label, of) => `<input type="checkbox" class="tick" data-tick="${what}" ${on ? 'checked' : ''} ${canWrite ? '' : 'disabled'} aria-label="${of ? esc(of) + ': ' : ''}${label}" title="${label}">`;
/* The same actions as a right-click, for whoever does not know about that. */
const moreHtml = t => canWrite ? `<button type="button" class="more" data-more aria-label="${_t`More for ${esc(nameOf(t))}`}" title="${_t('More')}" aria-haspopup="menu"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3.4" cy="8" r="1.35"/><circle cx="8" cy="8" r="1.35"/><circle cx="12.6" cy="8" r="1.35"/></svg></button>` : '';
/* A card holds a tick and a menu, so it is a group with a name, not one big button. Enter opens it. */
const cardAttrs = (t, k = t.stage) => { const day = stepDays(t, true); return `role="group" tabindex="0" aria-label="${_t`${esc(nameOf(t))}, ${k === 'asset' ? _t('Assets') : stageOf(t.stage).name}${day && k !== 'asset' ? ', ' + day : ''}. Press Enter to open.`}"`; };
const daysTag = t => t.owner !== 'personal' || t.stage === 'post' ? '' : t.days > 0 ? (ui.card.days ? `<span class="tg">${dd(t.days)}</span>` : '') : `<span class="tg ask" data-say="days" title="${_t('Nobody has said how many days this takes')}">${_t('Days?')}</span>`;
/* Its batch is drafted, but this one is still Planning: a yellow dot under the circle of its first step that is open.
   Under its own key, or redrawing would turn the logo into it and leave its colour behind. */
const waitTag = (circle, t, dot) => dot || WAITS.get(t.cid) === t.id ? `<span class="tw" data-key="tw">${circle}<i class="wd" role="img" aria-label="${_t('Not planned yet')}" data-say="plan"></i></span>` : circle;
/* Content Planning and Drafting are about a whole batch, so they say which. */
const batchTag = t => window.DashRules.isJob(t) && t.cycle && !ui.card.mo ? `<span class="bt">${_t`${monthShort(t.cycle)} batch`}</span>` : '';
const whoTag = t => { const w = ui.card.who ? SR.whoLabel(t, specialist(), personName) : ''; return w ? `<span class="tg">${esc(w)}</span>` : ''; };
function metaTags(t, o) {
  const F = ui.card, out = [];
  const cal = Invite.tag(t), fin = OUT.has(t.cid) ? '' : Notion.tag(t); if (cal) out.push(cal); if (fin) out.push(fin);
  if (assets.missing.has(t.id)) out.push(`<span class="tg late" data-say="asset">${_t('No assets yet')}</span>`);
  const d = t.stage === 'post' ? t.date : t.workDate, due = OUT.has(t.cid) && t.stage !== 'post' ? '' : window.CalendarRules.dueText(t, today()), late = due.endsWith('late');
  /* The day and what it means for today stand together. */
  const day = o.late ? `<span class="lt">${d ? stepDays(t) : weekName(t.month, t.week)}</span>` : F.day && d && (!o.noDay || (SR.spanOf(t) && !o.bar)) ? `<span>${stepDays(t)}</span>` : '', now = due && (late || !o.noDay) ? `<span class="tg ${late ? 'late' : 'soon'}" data-say="${late ? 'late' : 'soon'}">${due}</span>` : '';
  if (day || now) out.push(day && now ? `<span class="wn">${day}${now}</span>` : day + now);
  if (t.stage === 'post' && early.has(t.cid)) out.push(`<span class="tg late" data-say="early">${_t`⚠️ Before ${stageOf(early.get(t.cid)).name}`}</span>`);
  /* From the second shoot on the card says which one it is, in one label with its days. */
  const no = SHOOTS.get(t.id) > 1 ? _t`Shoot ${SHOOTS.get(t.id)}` : '', days = daysTag(t); out.push(!no ? days : days.startsWith('<span class="tg">') ? days.replace('<span class="tg">', `<span class="tg">${no} · `) : `<span class="tg">${no}</span>` + days, batchTag(t), whoTag(t));
  if (F.date && t.date && t.stage !== 'post') out.push(`<span>${_t`Posts ${dayMonth(t.date)}`}</span>`);
  if (F.mo && t.cycle) out.push(`<span class="tg">${monthShort(t.cycle)}</span>`);
  if (F.rank && rankMap[t.cid]) out.push(`<span class="tg">${rankMap[t.cid]}</span>`);
  return out.join('');
}
const tickWord = t => t.stage === 'shoot' ? _t('Shot') : _t`${stageOf(t.stage).name} done`;
/* Every card is drawn the same way: the circle in front of the name, the day below it. dot: with the yellow dot in any case (a sample of the tutorial). */
function cardHtml(t, dot) {
  const done = SR.stageDone(t), meta = metaTags(t, {}), note = ui.card.note && t.note ? `<div class="tk-note">${esc(t.note)}</div>` : '';
  return `<div class="tk ${Look.of(itemType(t.item), t.stage)}${t.owner === 'outsource' && t.stage !== 'post' ? ' out' : ''}${doneCls(done)}" data-key="t:${esc(t.id)}" data-leave data-id="${esc(t.id)}" data-k="${t.stage}" data-c="${esc(t.cid)}" ${cardAttrs(t)}><div class="tk-top">${waitTag(tickHtml('stage', done, tickWord(t), nameOf(t)), t, dot)}${logoHtml(brandOf(t.brand))}<span class="tk-name"><span class="tx">${esc(nameOf(t))}</span></span></div>${meta ? `<div class="tk-meta">${meta}</div>` : ''}${note}${moreHtml(t)}</div>`;
}
/* Shoots of one day: one box, one line per content. The title acts for the whole day, hidden lines included. */
function dayHtml(b) {
  const f = b.all[0], one = b.all.every(x => x.brand === f.brand);
  return `<div class="day${f.owner === 'outsource' ? ' out' : ''}" data-key="d:${b.key}" data-leave><div class="hd" data-day="${b.key}" title="${_t('Drag to move the whole day')}">${tickHtml('day', b.all.every(SR.isShot), _t('All shot'), `${_t('Shoot on')} ` + daysText(b.date, b.end, true))}${dayLogo(one, f)}${dayBtn(b, daysText(b.date, b.end))}${dayTags(b)}</div>`
    + Moves.show(b).members.map((t, i) => `<div class="ditem ${Look.of(itemType(t.item), 'shoot')}${doneCls(SR.isShot(t))}" style="--n:${i}" data-key="t:${esc(t.id)}" data-leave data-id="${esc(t.id)}" data-k="shoot" data-c="${esc(t.cid)}" ${cardAttrs(t)}>${waitTag(tickHtml('stage', SR.isShot(t), _t('Shot'), nameOf(t)), t)}${one ? '' : logoHtml(brandOf(t.brand))}<b><span class="tx">${esc(nameOf(t))}</span></b>${moreHtml(t)}</div>`).join('') + '</div>';
}
/* The title of a shoot day: its day can be pressed to choose another one. Then how long it takes, how late it is, and what a filter hides. */
const dayBtn = (b, word) => canWrite ? `<button type="button" class="dayb" data-dayb="${esc(b.all[0].id)}" title="${_t('Change the day')}" aria-label="${_t`Shoot on ${daysText(b.date, b.end, true)}, change the day`}">${word}</button>` : `<b>${word}</b>`;
/* Under its own key: redrawn without a logo, its colour must not stay behind on what takes its place. */
const dayLogo = (one, f) => `<span class="dlg" data-key="lg">${one ? logoHtml(brandOf(f.brand)) : ''}</span>`;
const dayTags = b => { const f = b.all[0], over = b.all.find(isOver); return (b.all.map(Invite.tag).find(Boolean) || '') + (b.all.map(Notion.tag).find(Boolean) || '') + (SR.dayUnsure(b.all) && f.owner === 'personal' ? `<span class="tg ask" data-say="days" title="${_t('The shoots of this day do not agree on how long it takes. Open one and say it.')}">${_t('Days?')}</span>` : daysTag({ ...f, days: SR.dayTotal(b.all) })) + (over ? `<span class="tg late" data-say="late">${window.CalendarRules.dueText(over, today())}</span>` : '') + Moves.tag(b) + whoTag(f); };
/* One content to hand over is a card like any other, only lighter. Two or more share the day, so it stands on top of a box.
   title: instead of the day it is due, always in a box. */
function assetHtml(b, title) {
  const one = b.items.every(i => i.shoot.brand === b.items[0].shoot.brand), when = (b.late ? `${_t('Late · Was due')} ` : `${_t('Due')} `) + SR.dayShort(b.due);
  if (!title && b.items.length === 1) {
    const t = b.items[0].shoot, on = !!state.tasks[t.id] && state.tasks[t.id].done;
    return `<div class="tk due ${Look.of(itemType(t.item), 'shoot')}${doneCls(on)}" data-key="a:${b.key}" data-leave data-id="${esc(t.id)}" data-k="asset" data-c="${esc(t.cid)}" ${cardAttrs(t, 'asset')}><div class="tk-top">${tickHtml('asset', on, _t('Assets handed over'), nameOf(t))}${logoHtml(brandOf(t.brand))}<span class="tk-name"><span class="tx">${esc(nameOf(t))}</span></span></div><div class="tk-meta"><span${b.late ? ' class="tg late" data-say="asset"' : ''}>${when}</span></div>${moreHtml(t)}</div>`;
  }
  return `<div class="abox${b.late ? ' late' : ''}" data-key="a:${b.key}" data-leave><div class="hd"${b.late ? ' data-say="asset"' : ''}>${one ? logoHtml(brandOf(b.items[0].shoot.brand)) : ''}${title || when}</div>`
    + b.items.map(({ shoot: t }) => { const on = !!state.tasks[t.id] && state.tasks[t.id].done; return `<div class="aitem ${Look.of(itemType(t.item), 'shoot')}${doneCls(on)}" data-key="s:${esc(t.id)}" data-leave data-id="${esc(t.id)}" data-k="asset" data-c="${esc(t.cid)}" ${cardAttrs(t, 'asset')}>${tickHtml('asset', on, _t('Assets handed over'), nameOf(t))}${one ? '' : logoHtml(brandOf(t.brand))}<b><span class="tx">${esc(nameOf(t))}</span></b>${moreHtml(t)}</div>`; }).join('') + '</div>';
}
const assetsIn = (ym, w) => assets.boxes.filter(b => b.ym === ym && b.w === w && (ui.status !== 'late' || b.late)).map(b => ({ ...b, items: b.items.filter(i => visible(i.shoot, true)) })).filter(b => b.items.length).map(b => assetHtml(b)).join('');
const cardsHtml = list => SR.dayBoxes(list, allTasks()).map(e => e.t ? cardHtml(e.t) : dayHtml(e)).join('');
const settled = t => SR.stageDone(t) && !linger.has(t.id) ? 1 : 0;
const cardSort = (a, b) => (a.workDate || '9').localeCompare(b.workDate || '9') || (a.date && b.date ? a.date.localeCompare(b.date) : 0) || itemSort(a.item, b.item) || a.brand.localeCompare(b.brand) || a.id.localeCompare(b.id);

/* ================= views ================= */
let soon = 0;
function renderSoon() { cancelAnimationFrame(soon); soon = requestAnimationFrame(() => render(true)); }
/* move: the same view with new data, so things may fold, glide and grow. held: see Motion.morph. */
function render(move, held) {
  /* The project somebody looks at was made inactive meanwhile, here or by somebody else. */
  if (asleep(ui.brand)) ui.brand = 'all'; brandStates();
  NOW = nowWeek(); OUT = SR.outOf(allTasks()); buildRanks(); buildAssets(); buildShoots(); buildEarly(); WAITS = window.DashRules.unplanned(allTasks());
  if (ui.view === 'insights' && !Insights.shown()) ui.view = 'schedule';
  const tpl = ui.view === 'template', ins = ui.view === 'insights';
  $('#subtitle').textContent = state.settings.subtitle || '';
  Motion.morph($('#viewSeg'), segHtml([{ v: 'schedule', l: _t('Schedule¦tab') }, { v: 'template', l: _t('Template') }, ...(Insights.shown() ? [{ v: 'insights', l: _t('Insights') }] : [])], ui.view, 'view'));
  renderFilters();
  ['#prevBtn', '#nextBtn', '#todayBtn', '#viewBtn'].forEach(id => { $(id).hidden = tpl; });
  /* Insights only looks: nothing there is added, filtered by step or undone. */
  $('#page').classList.toggle('looking', ins);
  const word = tpl ? _t('Add content') : _t('Add task'), add = $('#addBtn'); add.querySelector('.tx').textContent = add.title = word; add.setAttribute('aria-label', word);
  const v = tpl ? Template.view() : ins ? Insights.view() : scheduleView();
  $('#navTitle').textContent = v.title; $('#navHint').textContent = v.hint;
  Motion.morph($('#navExtra'), v.extra); Motion.morph($('#batchSum'), tpl ? `<button class="btn sm" id="copyOpen" ${canWrite ? '' : 'disabled'}>${_t('Copy a month')}</button><button class="btn sm ink" id="applyBtn" ${canWrite ? '' : 'disabled'}>${_t('Generate a month')}</button>` : ins ? Insights.bar() : batchSum());
  Motion.morph($('#dash'), tpl || ins ? '' : dashHtml(), move, held); Motion.morph($('#viewRoot'), v.html, move, held);
  Motion.morph($('#legend'), legendHtml()); showWeek(); holdHead();
  Motion.thumbs(); refreshPop(); Sea.wake(); Dust.wake(); Notion.draw(); if (window.Batch) Batch.look(); notice('look');
}
const availMonths = () => [...new Set(liveTasks().map(t => t.cycle || t.month))].filter(Boolean).sort();
function renderFilters() {
  const S = (id, items, key) => Motion.morph($(id), segHtml(items, ui[key], key));
  S('#fOwner', [{ v: 'all', l: _t('All') }, { v: 'personal', l: _t('Self') }, { v: 'outsource', l: _t('Outsource') }], 'owner');
  S('#fBrand', [{ v: 'all', l: _t('All') }, ...brandsNow().map(b => ({ v: b.id, l: b.name, logo: logoHtml(b) }))], 'brand');
  /* Made once: written again, the open list would close whenever somebody else changes something. */
  if (!$('#fType').options.length) $('#fType').append(...Object.entries({ all: _t('All'), ...FORMAT_NAME }).map(([v, l]) => new Option(l, v))); $('#fType').value = ui.type;
  S('#fStatus', [{ v: 'all', l: _t('All') }, { v: 'open', l: _t('Hide done') }, { v: 'late', l: _t('Late only') }], 'status');
  /* Workload counts everything, done or not, so there is nothing to choose there. */
  const counts = ui.view === 'schedule' && ui.sub === 'capacity', onBoard = ui.view !== 'template' && !counts; $('#rowStatus').hidden = !onBoard;
  const avail = availMonths(), n = (ui.months = ui.months.filter(m => avail.includes(m))).length;
  Motion.morph($('#fMonth'), `<i class="thumb" data-live></i><button type="button" id="mAll" class="${n ? '' : 'on'}">${_t('All')}</button><button type="button" id="mPick" class="${n ? 'on' : ''}">${n === 0 ? _t('Choose…') : n < 3 ? ui.months.map(monthLabel).join(' + ') : n + ` ${_t('months')}`}</button>`);
  $('#rowMonth').hidden = ui.view === 'template';
  /* Whose work: part of the profile, so it goes with the account. The template belongs to everyone. */
  const who = Profile.known() && ui.view !== 'template', mineOnly = who && Profile.only(); $('#rowWho').hidden = !who; if (who) Motion.morph($('#fWho'), segHtml([{ v: 'all', l: _t('Everyone') }, { v: 'me', l: _t('Me'), logo: Profile.face() }], mineOnly ? 'me' : 'all', 'who'));
  /* What is on shows as labels under the toolbar, each with its own ×. Hiding finished work is how the page opens, so it is not counted. */
  const b = state.settings.brands.find(x => x.id === ui.brand), on = [
    mineOnly && ['who', Profile.face() + _t('Only my work')], b && ['brand', logoHtml(b) + esc(b.name)], ui.type !== 'all' && ['type', FORMAT_NAME[ui.type]], ui.owner !== 'all' && ['owner', ui.owner === 'personal' ? _t('Self') : _t('Outsource')],
    n && ui.view !== 'template' && ['months', _t`${n < 3 ? ui.months.map(monthLabel).join(' + ') : n + ` ${_t('months')}`} batch`], ui.status === 'late' && onBoard && ['status', _t('Late only')],
  ].filter(Boolean), late = onBoard && ui.status !== 'late' ? lateCount() : 0, tok = ([k, l]) => `<button type="button" class="tok" data-key="k:${k}" data-tok="${k}" title="${k === 'status' && ui.status === 'open' ? _t('Show finished work') : _t('Remove this filter')}"><span>${l}</span><i>×</i></button>`;
  $('#fCnt').hidden = $('#fClear').hidden = !on.length; $('#fCnt').textContent = on.length || ''; $('#filterBtn').classList.toggle('on', on.length > 0); $('#navHint').hidden = on.length > 0 && ui.view !== 'insights';
  Motion.morph($('#fToks'), on.map(tok).join('') + (on.length > 1 ? `<button type="button" class="link" data-key="k:all" data-tok="all">${_t('Clear')}</button>` : '') + (ui.status === 'open' && onBoard ? tok(['status', _t('Done hidden')]) : '') + (late ? `<button type="button" class="tok over" data-key="k:late" data-late data-say="late" title="${_t('Show only what is late')}"><span>${_t`${late} late`}</span></button>` : ''));
}
function legendHtml() {
  const k = (cls, l) => `<span class="k"><span class="box ${cls}"></span>${l}</span>`;
  return brandsNow().map(b => `<span class="k">${logoHtml(b)}${esc(b.name)}</span>`).join('') + Look.legend().map(x => k(x.cls, x.name)).join('') + (ui.view === 'schedule' && ui.sub === 'cal' ? STAGES.map(s => `<span class="k ik">${Look.icon(s.id)}${s.name}</span>`).join('') : '') + (ui.view === 'schedule' && liveTasks().some(isOver) ? `<span class="k"><span class="tg late">${_t('Late')}</span>${_t('Its day is over')}</span>` : '') + k('', _t`Solid = ${esc(specialistName())} takes part`) + k('dash', _t('Dashed = Outsourced')) + (ui.view === 'schedule' && ui.sub !== 'cal' ? k('today', _t('This week')) : '');
}
/* How many Reels and Posts each brand has in this month's batch. */
function batchSum() {
  const seen = {};
  liveTasks().filter(t => (t.cycle || t.month) === ui.month && t.brand && t.brand !== 'all').forEach(t => { const ty = itemType(t.item); if (ty === 'general') return; const s = seen[t.brand] = seen[t.brand] || { reels: new Set(), post: new Set() }; s[ty].add(t.cid); });
  const parts = state.settings.brands.filter(b => seen[b.id]).map(b => `<span class="k">${logoHtml(b)}<span><b>${seen[b.id].reels.size}</b> Reels · <b>${seen[b.id].post.size}</b> ${_t('Posts¦unit')}</span></span>`);
  return parts.length ? `<span class="lb">${_t`${monthShort(ui.month)} batch`}</span>${parts.join('')}` : '';
}
const SUBS = [{ v: 'week', l: _t('To-do') }, { v: 'matrix', l: _t('Board') }, { v: 'cal', l: _t('Calendar') }, { v: 'capacity', l: _t('Workload') }];
const emptyHtml = (t, msg, btn) => `<div class="card empty" data-key="v:empty"><b>${t}</b>${msg}${btn || ''}</div>`;
/* Nothing to show has four different reasons, and each has its own way out. */
let loading = false;
const filtered = () => ui.brand !== 'all' || ui.type !== 'all' || ui.owner !== 'all' || ui.months.length > 0 || Profile.only();
function whyEmpty(pool) {
  if (loading) return `<div class="card empty wait" data-key="v:wait" role="status"><span class="spin" aria-hidden="true"></span><b>${_t('Loading your schedule…')}</b></div>`;
  if (!liveTasks().length) return emptyHtml(_t('No tasks planned yet'), _t('Add the first one, or generate a month from the Template tab.'), canWrite ? `<br><button type="button" class="btn ink" data-go="add">${_t('Add task')}</button>` : '');
  if (pool.length || ui.sub === 'capacity' || assets.boxes.some(b => (ui.status !== 'late' || b.late) && b.items.some(i => visible(i.shoot, true)))) return '';
  if (ui.status === 'late') return emptyHtml(filtered() ? _t('Nothing late matches these filters') : _t('Nothing is late'), filtered() ? _t('Other work may still be late.') : _t('Everything is on time.'), `<br><button type="button" class="btn" data-go="${filtered() ? 'clear' : 'open'}">${filtered() ? _t('Clear filters') : _t('Show all work')}</button>`);
  if (filtered() && allTasks().some(t => visible(t, true))) return ui.status === 'open' ? emptyHtml(_t('Only finished work matches these filters'), _t('It is hidden.'), `<br><button type="button" class="btn" data-go="all">${_t('Show finished work')}</button>`) : '';
  return filtered() ? emptyHtml(_t('No tasks match these filters'), _t('They are still there, only hidden.'), `<br><button type="button" class="btn" data-go="clear">${_t('Clear filters')}</button>`) : '';
}
const NO_WEEKS = () => emptyHtml(_t('No weeks chosen'), _t('Pick at least one week with View, Weeks to show.'));
function toSpecs(sel) {
  /* Only what is late: the weeks it is in, however long ago. */
  if (ui.status === 'late') { const ks = new Map(); allTasks().filter(t => visible(t)).forEach(t => ks.set(t.month + '|' + t.week, { m: t.month, w: t.week, grp: t.month })); lateBoxes().filter(b => b.items.some(i => visible(i.shoot, true))).forEach(b => ks.set(b.ym + '|' + b.w, { m: b.ym, w: b.w, grp: b.ym })); return [...ks.values()].sort((a, b) => a.m.localeCompare(b.m) || a.w - b.w); }
  const out = [];
  sel.slice().sort((a, b) => a.dm - b.dm || a.w - b.w).forEach(x => { const m = addMonths(ui.month, x.dm), grp = x.dm < 0 ? 'last' : x.dm > 0 ? 'next' : 'this'; out.push({ m, w: x.w, grp }); if (x.w === 4 && weeksIn(m) === 5) out.push({ m, w: 5, grp }); });
  return out;
}
const weeksLabel = sel => !sel.length ? _t('None') : sel.length === 4 && sel.every(x => x.dm === 0) ? _t('This month') : _t`${sel.length} chosen`;

function scheduleView() {
  const cap = capDays(), extra = `<div class="seg" role="group" aria-label="${_t('Layout')}">${segHtml(SUBS, ui.sub, 'sub')}</div>`;
  const v = { title: monthLabel(ui.month), extra }, none = whyEmpty(allTasks().filter(t => visible(t)));
  if (none) { v.hint = ''; v.html = none; return v; }
  if (ui.sub === 'capacity') {
    const l = liveTasks().filter(t => t.month === ui.month);
    v.hint = _t`Where ${specialistName()}'s time goes this month, stage by stage. Finished work counts too. Posting is counted, not timed.`;
    v.html = l.length ? capacityHtml(l.filter(t => visible(t, true)), cap) : emptyHtml(_t('Nothing here yet'), _t('Add a task, or generate this month from the Template tab.'));
    return v;
  }
  if (ui.sub === 'cal') { v.hint = Calendar.hint(); v.html = Calendar.html(allTasks().filter(t => visible(t)), ui.month); return v; }
  const pool = allTasks().filter(t => visible(t)), specs = toSpecs(ui.sub === 'week' ? ui.weeksWeek : ui.weeksMatrix);
  v.hint = ui.sub === 'week' ? _t('What gets done each week. Tick a task when it is finished.') : matchMedia('(hover:none)').matches ? _t('Week by stage. Tap a card to open it, hold it to drag.') : _t('Week by stage. Drag a card to another week to move it. Point at a card to see the whole content.');
  v.html = !specs.length ? NO_WEEKS() : ui.sub === 'week' ? weeksHtml(specs, pool, liveTasks(), cap) : narrow.matches && !ui.wide ? stackHtml(specs, pool) : (narrow.matches ? `<button type="button" class="btn sm bs-t" data-key="v:one" data-go="narrow">${_t('One week at a time')}</button>` : '') + matrixHtml(specs, pool);
  return v;
}
/* The heading goes sideways with the table, and has a ground of its own once cards pass below it. */
function holdHead() {
  const h = document.querySelector('#viewRoot .mx-hd'); if (!h) return; const w = h.parentElement.querySelector('.mx-wrap');
  if (h.scrollLeft !== w.scrollLeft) h.scrollLeft = w.scrollLeft; h.classList.toggle('stuck', h.getBoundingClientRect().top > h.parentElement.getBoundingClientRect().top + 1);
}
addEventListener('scroll', holdHead, { passive: true, capture: true }); addEventListener('resize', holdHead);
/* The bar can have a second line: the heading stands below whatever there is. */
new ResizeObserver(() => { document.documentElement.style.setProperty('--barh', document.querySelector('.bar').offsetHeight + 'px'); holdHead(); }).observe(document.querySelector('.bar'));

/* ---------- the Board on a phone: one week, its stages below one another ---------- */
/* The chosen week stands in the middle of the line of weeks, also when it was chosen by something else than a finger. */
let weekAt = '';
function showWeek() { const l = document.querySelector('#viewRoot .bwk'), n = l && l.querySelector('.on'), k = n ? n.dataset.bweek : ''; if (k && k !== weekAt) l.scrollTo({ left: n.offsetLeft - (l.clientWidth - n.offsetWidth) / 2, behavior: weekAt && !Motion.calm() ? 'smooth' : 'auto' }); weekAt = k; }
const narrow = matchMedia('(max-width:600px)'); narrow.addEventListener('change', () => render());
function stackHtml(rows, pool) {
  const at = r => r.m + '|' + r.w, now = NOW.ym + '|' + NOW.w, r = rows.find(x => at(x) === ui.bweek) || rows.find(x => at(x) === now) || rows.find(x => x.grp === 'this') || rows[0], here = pool.filter(t => t.month === r.m && t.week === r.w);
  const cols = STAGES.flatMap(s => s.id === 'shoot' ? [s, { id: 'asset', name: _t('Assets'), short: _t('Assets') }] : [s]).map(s => { const l = s.id === 'asset' ? [] : here.filter(t => t.stage === s.id).sort(cardSort); return { ...s, l, html: s.id === 'asset' ? assetsIn(r.m, r.w) : cardsHtml(l), n: s.id === 'asset' ? assets.boxes.filter(b => b.ym === r.m && b.w === r.w && (ui.status !== 'late' || b.late)).reduce((n, b) => n + b.items.filter(i => visible(i.shoot, true)).length, 0) : l.length }; });
  return `<div class="agl bsk" data-key="v:stack">${Sea.html(48, 96)}<div class="bwk" role="group" aria-label="${_t('Week')}">${rows.map(x => `<button type="button" class="drop${at(x) === at(r) ? ' on' : ''}${at(x) === now ? ' now' : ''}" data-key="bw:${at(x)}" data-m="${x.m}" data-w="${x.w}" data-bweek="${at(x)}" aria-pressed="${at(x) === at(r)}"><b>${x.m === ui.month ? '' : monthShort(x.m) + ' '}W${x.w}</b><small>${weekRange(x.m, x.w)}</small></button>`).join('')}</div>`
    + `<div class="bjump" role="group" aria-label="${_t('Stages')}">${cols.map(s => `<button type="button" data-bjump="${s.id}" ${s.n ? '' : 'disabled'}>${s.short}${s.n ? `<b>${s.n}</b>` : ''}</button>`).join('')}</div>`
    + cols.map(s => `<section class="bs${s.id === 'asset' ? '' : ' drop'}${s.html ? '' : ' nil'}" data-key="bs:${s.id}" id="bs-${s.id}"${s.id === 'asset' ? '' : ` data-m="${r.m}" data-w="${r.w}" data-s="${s.id}"`}><h3>${Look.icon(s.id)}${s.name}${s.html ? '' : `<small>${_t('Nothing this week')}</small>`}</h3>${s.id === 'asset' ? '' : addHtml(r.m, r.w, s.id)}<div class="stack">${s.html}</div></section>`).join('')
    + `<button type="button" class="btn sm" data-key="wide" data-go="wide">${_t('Show the full table')}</button></div>`;
}

const addHtml = (m, w, s) => canWrite ? `<button class="addc" data-add-m="${m}" data-add-w="${w}" data-add-s="${s || ''}" aria-label="${_t('Add a task here')}" title="${_t('Add a task here')}">+</button>` : '';
function weeksHtml(specs, pool, all, cap) {
  const at = (l, sp) => l.filter(t => t.month === sp.m && t.week === sp.w);
  return `<div class="wks" data-key="v:week" style="--cols:${Math.min(specs.length, 6)}">` + specs.map(sp => {
    const every = at(all.filter(t => visible(t, true)), sp), list = at(pool, sp), used = SR.selfDays(at(all, sp)), part = filtered() ? SR.selfDays(every) : used, now = sp.m === NOW.ym && sp.w === NOW.w, over = used > cap;
    /* A week that is over with nothing left in it: one thin line on a phone. */
    const gone = sp.m + sp.w < NOW.ym + NOW.w && !list.length && !assetsIn(sp.m, sp.w);
    const secs = STAGES.map(st => {
      const l = list.filter(t => t.stage === st.id).sort((a, b) => settled(a) - settled(b) || cardSort(a, b));
      const as = st.id === 'shoot' ? assetsIn(sp.m, sp.w) : '', d = SR.selfDays(l);
      return (l.length ? `<div class="st" data-key="st:${st.id}"><h5>${Look.icon(st.id)}${st.name}<span class="dd">${st.id === 'post' ? l.length + ` ${_t('to post')}` : d ? dd(d) : ''}</span></h5><div class="stack">${cardsHtml(l)}</div></div>` : '')
        + (as ? `<div class="st" data-key="st:asset"><h5>${Look.icon('asset')}${_t('Assets')}</h5><div class="stack">${as}</div></div>` : '');
    }).join('');
    return `<section class="wk drop${now ? ' now' : ''}${gone ? ' gone' : ''}" data-key="w:${sp.m}:${sp.w}" data-m="${sp.m}" data-w="${sp.w}">${Sea.html(24, 48)}${addHtml(sp.m, sp.w)}<h3>${sp.grp !== 'this' ? monthShort(sp.m) + ' ' : ''}W${sp.w}<small>${weekRange(sp.m, sp.w)}</small>${now ? `<span class="tag-now">${_t('This week')}</span>` : ''}</h3><div class="load"><i class="${over ? 'over' : used >= cap * .9 ? 'warn' : ''}" style="width:${Math.min(100, used / cap * 100)}%"></i></div><div class="cap"><b class="${over ? 'over' : ''}">${used}</b> ${_t`of ${cap} days${over ? `, <b class="over" data-say="full">${_t`${SR.halfRound(used - cap)} over`}</b>` : ''}${part !== used ? ` ${_t`· ${part} with this filter`}` : ''}${every.length ? ` ${_t`· ${every.filter(SR.stageDone).length}/${every.length} done`}` : ''}`}</div>${secs || `<div class="none">${every.length ? _t('All done') : _t('Nothing this week')}</div>`}</section>`;
  }).join('') + '</div>';
}
function matrixHtml(rows, pool) {
  const cols = STAGES.flatMap(s => s.id === 'shoot' ? [s, { id: 'asset', name: _t('Assets') }] : [s]); let grp = null;
  /* The names of the stages stay in sight below the bar while the weeks go by. The table scrolls sideways when it does not fit, and what scrolls holds on to its own
     heading, so the one that is seen is a second one above it. On a phone the table is a window of its own, and there its own heading stays. */
  const head = `<thead><tr><th>${_t('Week')}</th>${cols.map(s => `<th>${s.name}</th>`).join('')}</tr></thead>`;
  return `<div class="mx-box" data-key="v:matrix"><div class="mx-hd" data-key="hd" aria-hidden="true"><table class="mx">${head}</table></div>${Sea.html(48, 96)}<div class="mx-wrap"><table class="mx">${head}<tbody>` + rows.map(r => {
    let h = ''; const now = r.m === NOW.ym && r.w === NOW.w;
    if (r.grp !== grp) { grp = r.grp; h = `<tr class="mgrp ${grp}" data-key="g:${r.m}"><td colspan="${cols.length + 1}">${{ last: `${_t('Last month ·')} `, next: `${_t('Next month ·')} `, this: `${_t('This month ·')} ` }[grp] || ''}${monthLabel(r.m)}</td></tr>`; }
    /* A week that is over and shows nothing takes one thin line, so the weeks that matter stand higher. */
    const gone = r.m + r.w < NOW.ym + NOW.w && !pool.some(t => t.month === r.m && t.week === r.w) && !assetsIn(r.m, r.w);
    return h + `<tr class="${now ? 'now' : ''}${r.grp !== 'this' ? ' other' : ''}${gone ? ' gone' : ''}" data-key="r:${r.m}:${r.w}"><td>W${r.w}<span class="r">${weekRange(r.m, r.w)}</span></td>` + cols.map(s => {
      if (s.id === 'asset') return `<td class="as"><div class="dsum"></div><div class="stack">${assetsIn(r.m, r.w)}</div></td>`;
      const l = pool.filter(t => t.month === r.m && t.week === r.w && t.stage === s.id).sort(cardSort), d = SR.selfDays(l);
      return `<td class="drop" data-m="${r.m}" data-w="${r.w}" data-s="${s.id}">${addHtml(r.m, r.w, s.id)}<div class="dsum">${d ? `<b>${d}</b> ${_t('day(s)')}` : ''}</div><div class="stack">${cardsHtml(l)}</div></td>`;
    }).join('') + '</tr>';
  }).join('') + '</tbody></table></div></div>';
}

/* Capacity: self days per stage and week; outsourced work is counted, not timed. */
function capacityHtml(tasks, cap) {
  const wks = Array.from({ length: weeksIn(ui.month) }, (_, i) => i + 1), pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const cell = l => ({ d: SR.selfDays(l), n: l.length, out: l.filter(t => t.owner === 'outsource').length });
  const at = {}; STAGES.forEach(s => { at[s.id] = {}; wks.forEach(w => { at[s.id][w] = cell(tasks.filter(t => t.stage === s.id && t.week === w)); }); });
  const sum = cs => cs.reduce((a, c) => ({ d: a.d + c.d, n: a.n + c.n, out: a.out + c.out }), { d: 0, n: 0, out: 0 });
  const byW = wks.map(w => sum(STAGES.map(s => at[s.id][w]))), byS = STAGES.map(s => sum(wks.map(w => at[s.id][w]))), tot = sum(byS), room = cap * wks.length, max = Math.max(cap, ...byW.map(x => x.d));
  const heavy = STAGES.map((s, i) => ({ s, d: byS[i].d })).sort((a, b) => b.d - a.d)[0], timed = STAGES.filter(s => s.id !== 'post');
  const big = (b, small, cls) => `<div class="cp ${cls || ''}"><b>${b}</b><small>${small}</small></div>`, dot = s => `<i class="dotc" style="background:${Look.stageColor(s.id, STAGE_COLOR[s.id])}"></i>`;
  const outs = c => c.out ? ` ${_t`· ${c.out} outsourced`}` : '';
  const one = (s, c) => !c.n ? big('·', '', 'nil') : s.id === 'post' ? big(c.n, _t('to post')) : big(dd(c.d), _t`${c.n - c.out} self${outs(c)}`);
  const total = (s, c) => s.id === 'post' ? big(c.n, _t('to post')) : big(dd(c.d), _t`${c.n} task(s)${outs(c)}`);
  const kpi = (l, n, u, hint) => `<div class="card kpi"><span class="l">${l}</span><span class="n">${n}<span>${u}</span></span><span class="hint">${hint}</span></div>`;
  /* What to do about it comes first: which weeks hold more than fits, and what fills them. */
  const who = esc(specialistName()), fulls = wks.map((w, i) => ({ w, i, by: SR.halfRound(byW[i].d - cap) })).filter(x => x.by > 0), most = x => timed.map(s => ({ s, d: at[s.id][x.w].d })).sort((a, b) => b.d - a.d)[0];
  const say = filtered() ? `<div class="capsay calm"><p><b>${_t('Only what the filter shows')}</b><small>${_t('Clear it to see whether a week is too full.')}</small></p></div>`
    : fulls.map(x => `<div class="capsay"><p data-say="full"><b>${_t`W${x.w} is ${x.by} day${x.by === 1 ? '' : 's'} over`}</b><small>${_t`${byW[x.i].d} planned, ${cap} available. Most of it is ${most(x).s.name}, ${most(x).d} days.`}</small></p><button type="button" class="btn sm ink" data-review="${x.w}">${_t`Review W${x.w}`}</button></div>`).join('') || (tot.d ? `<div class="capsay calm"><p data-say="fine"><b>${_t('No week is too full')}</b><small>${_t`Every week fits in ${who}'s ${cap} days.`}</small></p></div>` : '');
  let h = `<div data-key="v:capacity">${say ? `<div class="capsays">${say}</div>` : ''}<div class="capgrid">${kpi(_t`${who}'s days this month`, tot.d, ' ' + _t`of ${room}`, _t`${pct(tot.d, room)}% of the days available. Finished work counts too.`)}${kpi(_t('Heaviest stage'), heavy.d ? heavy.s.name : '·', '', heavy.d ? _t`${heavy.d} days, ${pct(heavy.d, tot.d)}% of ${who}'s time.` : _t('No timed tasks.'))}${kpi(_t('Outsourced'), tot.out, ` ${_t('task(s)')}`, STAGES.map((s, i) => byS[i].out ? `${s.name} ${byS[i].out}` : '').filter(Boolean).join(', ') || _t('Nothing outsourced'))}`
    + `<div class="card wide kpi"><span class="l">${_t`${who}'s days per week`}</span><div class="sbars">${wks.map((w, i) => `<div class="sbar"><span>W${w}</span><div class="tr">${timed.map(s => `<i style="width:${at[s.id][w].d / max * 100}%;background:${Look.stageColor(s.id, STAGE_COLOR[s.id])}" title="${s.name} ${dd(at[s.id][w].d)}"></i>`).join('')}<span class="capline" style="left:calc(${cap / max * 100}% - 2px)"></span></div><span class="tot${byW[i].d > cap ? ' over" data-say="full' : ''}">${_t`${byW[i].d} of ${dd(cap)}`}</span></div>`).join('')}</div><div class="slegend">${timed.map(s => `<span class="k">${dot(s)}${s.name}</span>`).join('')}<span class="k">${_t`Line = ${cap} days a week`}</span></div></div></div>`;
  h += `<div class="mx-box">${Sea.html(48, 48)}<div class="mx-wrap"><table class="cap-t">`;
  if (ui.capAxis === 'stage') {
    h += `<thead><tr><th>${_t('Stage')}</th>${wks.map(w => `<th>W${w}</th>`).join('')}<th class="tot">${_t('Month')}</th><th class="tot">${_t('Share')}</th></tr></thead><tbody>${STAGES.map((s, i) => `<tr><td>${dot(s)}${s.name}</td>${wks.map(w => `<td>${one(s, at[s.id][w])}</td>`).join('')}<td class="tot">${total(s, byS[i])}</td><td class="tot">${s.id === 'post' || !tot.d ? '·' : pct(byS[i].d, tot.d) + '%'}</td></tr>`).join('')}`
      + `<tr class="foot"><td>${_t('Week total')}</td>${byW.map(c => `<td>${big(dd(c.d), _t`of ${cap}`, c.d > cap ? 'over' : '')}</td>`).join('')}<td class="tot">${big(dd(tot.d), _t`of ${room}`)}</td><td class="tot"></td></tr>`;
  } else {
    h += `<thead><tr><th>${_t('Week')}</th>${STAGES.map(s => `<th>${dot(s)}${s.name}</th>`).join('')}<th class="tot">${_t('Week total')}</th></tr></thead><tbody>${wks.map((w, i) => `<tr><td>W${w}<small>${weekRange(ui.month, w)}</small></td>${STAGES.map(s => `<td>${one(s, at[s.id][w])}</td>`).join('')}<td class="tot">${big(dd(byW[i].d), _t`of ${cap}`, byW[i].d > cap ? 'over' : '')}</td></tr>`).join('')}`
      + `<tr class="foot"><td>${_t('Month')}</td>${STAGES.map((s, i) => `<td>${total(s, byS[i])}</td>`).join('')}<td class="tot">${big(dd(tot.d), _t`of ${room}`)}</td></tr>`;
  }
  return h + '</tbody></table></div></div></div>';
}

/* ================= preview ================= */
const pop = $('#pop'), PW = 352, PR = 24;
let popFrom = null, popAt = null, tShow = 0, tHide = 0, dragging = false, quiet = false;
const metaLine = t => [brandOf(t.brand).name, typeLabel(t.item) + (rankMap[t.cid] ? ' ' + rankMap[t.cid] : ''), t.cycle ? _t`${monthShort(t.cycle)} batch` : ''].filter(Boolean).join(' · ');
/* When the assets of a shoot are due, also after it was ticked, so the row stays in the preview. */
const assetInfo = (shoot, sibs) => SR.assetDue(shoot, sibs, assetOpt());
/* When a stage was finished, or else its day, or the days of its week. Posting always shows its posting date. */
const whenText = x => (x.stage === 'post' ? x.date && SR.dayLong(x.date) : stampText(SR.stageDone(x) ? x.stage === 'shoot' ? x.shotAt : x.doneAt : '') || (x.workDate && stepDays(x, true))) || weekRange(x.month, x.week);
function popHtml(t, k) {
  const all = [t, ...siblings(t)].sort((a, b) => stageIdx(a.stage) - stageIdx(b.stage) || (SHOOTS.get(a.id) || 0) - (SHOOTS.get(b.id) || 0) || a.id.localeCompare(b.id)), tk = (what, on, l) => tickHtml(what, on, l);
  const rows = all.map(x => {
    const st = stageOf(x.stage), done = SR.stageDone(x), mates = SR.dayMates(x, allTasks()), over = isOver(x) ? ` <span class="late" data-say="late">${window.CalendarRules.dueText(x, today())}</span>` : '';
    let h = `<div class="prow${doneCls(done)}${x.id === t.id && k !== 'asset' ? ' cur' : ''}" data-id="${esc(x.id)}" data-k="${x.stage}" data-open="${esc(x.id)}">${tk('stage', done, tickWord(x))}<span class="nm">${SHOOTS.get(x.id) > 1 ? _t`Shoot ${SHOOTS.get(x.id)}` : st.short}</span><span class="wh">${whenText(x)}${over}</span><span class="who">${esc(SR.whoLabel(x, specialist(), personName))}</span>${mates.length ? `<span class="with">${ICON.link}<span>${_t`Same day: ${esc(mates.slice(0, 3).map(tinyName).join(', '))}${mates.length > 3 ? ' +' + (mates.length - 3) : ''}`}</span></span>` : ''}${x.stage === 'post' && early.has(x.cid) ? `<span class="with"><span class="late" data-say="early">${earlyText(early.get(x.cid))}</span></span>` : ''}</div>`;
    if (x.stage === 'shoot') {
      const p = assetInfo(x, all);
      if (p) h += `<div class="prow asset${doneCls(x.done)}${x.id === t.id && k === 'asset' ? ' cur' : ''}" data-id="${esc(x.id)}" data-k="asset" data-open="${esc(x.id)}">${tk('asset', x.done, _t('Assets handed over'))}<span class="nm">${_t('Assets')}</span><span class="wh">${x.done ? stampText(x.doneAt) || _t('Handed over') : today() > p.due ? `<span class="late" data-say="asset">${_t`Was due ${SR.dayLong(p.due)}`}</span>` : `${_t('By')} ` + SR.dayLong(p.due)}</span><span class="who">${_t`For ${stageOf(p.use.stage).short.toLowerCase()}`}</span></div>`;
    }
    return h;
  }).join('');
  return `<div class="pop-h"><h4>${esc(t.title || t.item)}</h4><button class="link" data-open="${esc(t.id)}">${_t('Open ›')}</button></div><div class="sub pop-m"><span>${esc(metaLine(t))}</span>${SR.hasStatus(all) ? `<span class="stp s-${SR.stateOf(all)}" data-key="stp" title="${_t('Status')}">${SR.STATUS[SR.stateOf(all)]}</span>` : ''}</div>${t.note ? `<div class="sub">${esc(t.note)}</div>` : ''}${rows}${Notion.has(t.cid) ? `<div class="pop-f">${Notion.link(t.cid)}</div>` : ''}`;
}
/* The preview grows out of the card and goes back into it. Moving to another card, it flows there. */
const popSpring = Motion.spring(p => {
  const o = Math.max(0, Math.min(1, p.o)), s = pop.style, n = pop.firstElementChild;
  s.transform = `translate(${p.x}px,${p.y}px)`; s.width = Math.max(20, p.w) + 'px'; s.height = Math.max(16, p.h) + 'px'; s.borderRadius = p.r + 'px'; s.opacity = Math.min(1, o * 3); s.pointerEvents = o > .93 ? 'auto' : 'none';
  if (n) { n.style.opacity = Math.max(0, (o - .3) / .7); n.style.filter = o < .98 ? `blur(${(1 - o) * 7}px)` : ''; }
});
const boxOf = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 13 }; };
const unlight = () => document.querySelectorAll('.kin').forEach(e => e.classList.remove('kin'));
function hidePop(fast) {
  unlight(); clearTimeout(tShow); clearTimeout(tHide);
  if (!popFrom) return;
  const el = popFrom, shut = () => pop.classList.remove('show'); popFrom = null;
  if (fast || !el.isConnected || !el.offsetParent) popSpring.to({ o: 0 }, .18, 0, shut); else popSpring.to({ ...boxOf(el), o: 0 }, .3, 0, shut);
}
function showPop(el) {
  if (popFrom === el || !el.isConnected) return;
  const t = state.tasks[el.dataset.id]; if (!t) return;
  const open = pop.classList.contains('show');
  popFrom = el; popAt = { id: t.id, k: el.dataset.k };
  pop.innerHTML = `<div class="in">${popHtml(t, popAt.k)}</div>`; pop.classList.add('show');
  const r = el.getBoundingClientRect(), ph = pop.firstElementChild.offsetHeight;
  /* Right or left of the card, growing down or up: the first spot that hides the fewest lit cards. */
  const lit = [...document.querySelectorAll('.kin')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
  const spots = [r.right + 10, r.left - PW - 10].filter(x => x >= 12 && x + PW <= innerWidth - 12).flatMap(x => [r.top, r.bottom - ph].map(y => ({ x, y: Math.max(12, Math.min(y, innerHeight - ph - 12)) })));
  if (!spots.length) spots.push({ x: Math.max(8, Math.min(12, innerWidth - PW - 8)), y: Math.max(12, Math.min(r.bottom + 10, innerHeight - ph - 12)) });
  const hides = p => lit.filter(q => q.left < p.x + PW && q.right > p.x && q.top < p.y + ph && q.bottom > p.y).length, best = spots.reduce((m, p) => hides(p) < hides(m) ? p : m);
  if (!open) popSpring.jump({ ...boxOf(el), o: 0 }); else popSpring.at.o.p = Math.min(popSpring.at.o.p, .45);
  popSpring.to({ x: best.x, y: best.y, w: PW, h: ph, r: PR, o: 1 }, .4, .17);
}
/* New data while the preview is open: its rows change in place. */
function refreshPop() {
  if (!popFrom) return;
  const t = state.tasks[popAt.id]; if (!t) { hidePop(true); return; }
  Motion.morph(pop.firstElementChild, popHtml(t, popAt.k));
  popSpring.to({ h: pop.firstElementChild.offsetHeight }, .35, 0);
}
/* The light starts at the card you point at and reaches the other stages in order. */
const LIGHT = ['pre', 'shoot', 'asset', 'edit', 'design', 'post'];
function light(el) {
  const at = LIGHT.indexOf(el.dataset.k);
  document.querySelectorAll(':is(#viewRoot,#dash) [data-c]').forEach(e => { const on = e.dataset.c === el.dataset.c; if (on) e.style.setProperty('--i', Math.abs(LIGHT.indexOf(e.dataset.k) - at)); e.classList.toggle('kin', on); });
}
/* The dashboard shows the same tasks as the schedule, so both listen to the same things. */
const root = $('#viewRoot'), both = (name, f) => [root, $('#dash')].forEach(r => r.addEventListener(name, f)), bar = document.querySelector('.bar'), mouse = e => e.pointerType !== 'touch';
both('pointerover', e => {
  const el = e.target.closest('[data-id]:not([data-line])'); if (!el || !mouse(e) || dragging || quiet || menuFor || el.contains(e.relatedTarget)) return;
  clearTimeout(tHide); clearTimeout(tShow); light(el); tShow = setTimeout(() => showPop(el), pop.classList.contains('show') ? 90 : 300);
});
both('pointerout', e => { const el = e.target.closest('[data-id]'); if (!el || !mouse(e) || el.contains(e.relatedTarget)) return; clearTimeout(tShow); clearTimeout(tHide); tHide = setTimeout(hidePop, 200); });
pop.addEventListener('pointerenter', () => clearTimeout(tHide));
pop.addEventListener('pointerleave', () => { clearTimeout(tHide); tHide = setTimeout(hidePop, 200); });
addEventListener('scroll', () => { if (popFrom || document.querySelector('.kin')) hidePop(true); }, { passive: true, capture: true });
/* What the yellow dot means: a few words to its left for a moment, gone by themselves; below it where the window ends. In front of the small preview, which has no line about it. */
const wordTip = document.createElement('div'); wordTip.className = 'wtip'; wordTip.setAttribute('aria-hidden', 'true'); document.body.append(wordTip); let tTip = 0;
const hideTip = () => { clearTimeout(tTip); wordTip.classList.remove('show'); };
function showTip(dot) {
  if (!dot.isConnected) return; const r = dot.getBoundingClientRect(); wordTip.textContent = dot.getAttribute('aria-label'); const w = wordTip.offsetWidth, h = wordTip.offsetHeight;
  const side = r.left - w - 10 >= 8; wordTip.classList[side ? 'remove' : 'add']('low'); wordTip.style.left = (side ? r.left - w - 10 : r.left - 9) + 'px';
  wordTip.style.top = (side ? r.top + r.height / 2 - h / 2 : r.bottom + 8 + h > innerHeight - 8 ? r.top - h - 8 : r.bottom + 8) + 'px'; wordTip.classList.add('show'); tTip = setTimeout(hideTip, 1600);
}
document.addEventListener('pointerover', e => { const d = e.target.closest && e.target.closest('.wd'); if (!d || !mouse(e)) return; hideTip(); tTip = setTimeout(() => showTip(d), 120); });
document.addEventListener('pointerout', e => { if (e.target.closest && e.target.closest('.wd')) hideTip(); });
document.addEventListener('pointerdown', hideTip); addEventListener('scroll', hideTip, { passive: true, capture: true });
/* Light under the pointer. */
document.addEventListener('pointermove', e => { const g = e.target.closest && e.target.closest('.tk,.day,.abox'); if (!g || !mouse(e)) return; const r = g.getBoundingClientRect(); g.style.setProperty('--mx', e.clientX - r.left + 'px'); g.style.setProperty('--my', e.clientY - r.top + 'px'); }, { passive: true });

/* ================= ticks and clicks ================= */
const dayTasks = key => allTasks().filter(t => SR.dayKey(t) === key);
const labelOf = l => nameOf(l[0]) + (l.length > 1 ? ' +' + (l.length - 1) : '');
function setTick(list, what, on) {
  const now = new Date().toISOString(), writes = list.map(t => SR.tick(t, what, on, now)).filter((w, i) => w.done !== list[i].done || w.shot !== list[i].shot); if (!writes.length) return;
  writes.forEach(w => stay(w.id));
  /* One tick can carry another along: what was handed over was shot, and what was not shot was not handed over. The words say both. */
  const st = stageOf(list[0].stage).name, too = what === 'asset' ? on && list.some(t => !SR.isShot(t)) : !on && list.some(t => t.stage === 'shoot' && t.done);
  const word = what === 'asset' ? on ? too ? _t('Shot, and assets handed over') : _t('Assets handed over') : _t('Assets not handed over') : list[0].stage === 'shoot' ? on ? _t('Shot') : too ? _t('Back to shoot, assets too') : _t('Back to shoot') : on ? _t`${st} done` : _t`${st} not done`;
  /* Content Drafting takes the contents of its batch along. */
  const more = window.DashRules.carry(liveTasks(), writes), say = more.n ? Batch.say(more, on) : `${word} · ${labelOf(list)}`;
  commit(say, [...writes, ...more.writes]); Moves.undoToast(say, more.n ? 9000 : 4000, undefined, more.n && on ? Batch.offer(writes[0].id) : undefined);
}
/* That a content is planned stands on all of its cards. quiet: where it was pressed it can be pressed again, so no message. */
function setPlan(t, on, quiet) {
  const now = new Date().toISOString(), word = `${on ? _t('Planned') : _t('Not planned')} · ${nameOf(t)}`; commit(word, allTasks().filter(x => x.cid === t.cid).map(x => SR.setPhase(x, on ? 'planned' : '', now))); if (!quiet) Moves.undoToast(word, 4000);
}
function onTick(e) {
  const i = e.target.closest('[data-tick]'); if (!i) return;
  if (i.dataset.tick === 'day') {
    const box = i.closest('.day'), on = i.checked, all = dayTasks(i.closest('[data-day]').dataset.day), ids = all.filter(t => SR.isShot(t) !== on).map(t => t.id);
    Moves.whole(ids, on ? _t('Tick') : _t('Untick'), l => { box.classList.add('cas'); setTimeout(() => box.classList.remove('cas'), 900); bin(box, on); setTick(l.map(id => state.tasks[id]).filter(Boolean), 'stage', on); }); return;
  }
  const t = state.tasks[i.closest('[data-id]').dataset.id], keys = !still && root.contains(i), at = keys ? openTicks().indexOf(i) : -1; if (!t) return;
  if (i.dataset.tick === 'plan') { setPlan(t, i.checked); return; }
  bin(i.closest('[data-id]'), i.checked); setTick([t], i.dataset.tick, i.checked); if (keys) landTick(at);
}
/* Ticked with the keyboard: it goes on at the next one, not at the top of the page. still: the last thing used was a pointer. */
let still = false; addEventListener('pointerdown', () => { still = true; }, true); addEventListener('keydown', () => { still = false; }, true);
const openTicks = () => [...root.querySelectorAll('.tick')].filter(n => !leaving(n)), landTick = at => setTimeout(() => { const a = document.activeElement; if (a && a !== document.body && a.isConnected && !leaving(a)) return; const l = openTicks(), n = l[Math.min(at, l.length - 1)]; if (n) n.focus({ preventScroll: true }); }, 800);
both('change', onTick); pop.addEventListener('change', onTick);
const openCard = (id, from) => { hidePop(true); const d = from ? from.dataset : {}; if (d.line) Template.open(d.line, from, d.k); else openTask(id, { from, asset: d.k === 'asset' }); };
both('click', e => {
  if (e.target.closest('.tick')) return;
  const hid = e.target.closest('[data-hid]'); if (hid) { Moves.flip(hid.dataset.hid); return; }
  const late = e.target.closest('[data-along]'); if (late) { Invite.along(late.dataset.along); return; }
  const dayb = e.target.closest('[data-dayb]'); if (dayb) { Moves.pickDay(dayb.dataset.dayb, dayb); return; }
  const dots = e.target.closest('[data-more]'); if (dots) { const r = dots.getBoundingClientRect(); cardMenu(dots.closest('[data-id]'), r.left, r.bottom + 4); return; }
  const add = e.target.closest('.addc'); if (add) { const d = add.dataset, p = d.addD ? { day: d.addD } : { week: Number(d.addW), stage: d.addS, month: d.addM }; openTask(null, { preset: p, from: add }); return; }
  const el = e.target.closest('[data-id]'); if (el) openCard(el.dataset.id, el);
});
both('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-id]')) { e.preventDefault(); e.stopPropagation(); openCard(e.target.dataset.id, e.target); } });
pop.addEventListener('click', e => { if (e.target.closest('.tick')) return; const r = e.target.closest('[data-open]'); if (r) openCard(r.dataset.open, popFrom); });

/* ================= right-click ================= */
/* On a phone: hold a card and let go without moving it. */
function cardMenu(el, x, y) {
  if (!canWrite) return; if (el.dataset.line) { Template.menu(el, x, y); return; }
  const { id } = el.dataset, t = state.tasks[id]; if (!t) return;
  const n = allTasks().filter(o => o.cid === t.cid).length, own = el.dataset.k !== 'asset', day = own && (t.stage === 'post' || (SR.WORK_DAY_STAGES.includes(t.stage) && t.brand !== 'all')); hidePop(true);
  const copy = n > 1 ? [{ v: 'all', l: _t`Duplicate all ${n} stages` }, { v: 'one', l: _t`Duplicate only ${stageOf(t.stage).short}` }] : [{ v: 'all', l: _t('Duplicate') }];
  const move = [{ v: 'edit', l: _t('Edit') }, ...(own ? [{ v: 'week', l: _t('Move to…') }] : []), ...(day ? [{ v: 'day', l: t.stage === 'post' ? _t('Change posting day…') : _t('Change day…') }] : [])], first = Notion.has(t.cid) ? { v: 'notion', l: _t('Open in Notion'), cls: 'sep' } : null, cal = own ? Invite.menu(t) : []; if (!first) copy[0].cls = 'sep';
  const go = { edit: () => openCard(id, el), week: () => Moves.pickWeek(id, el, { x, y }), day: () => Moves.pickDay(id, { x, y }), notion: () => Notion.go(t.cid), cal: () => Invite.act(t, el), del: () => deleteTask(id, !own) };
  openMenu(el, [...move, ...cal, ...(first ? [first] : []), ...copy, { v: 'del', l: _t('Delete…'), cls: 'del' }, ...Calendar.weekItems(el.closest('[data-mon]'))], { at: { x, y }, pick: v => v.startsWith('wk-') ? Calendar.pickWeek(v, el.closest('[data-mon]'), { x, y }) : go[v] ? go[v]() : duplicateTask(id, v === 'one', el) });
}
[root, $('#dash'), pop].forEach(n => n.addEventListener('contextmenu', e => {
  const el = e.target.closest('[data-id]'); if (!el || !canWrite) return; e.preventDefault();
  if (dragging || e.pointerType === 'touch') return;
  const b = el.getBoundingClientRect(); cardMenu(el, e.clientX || b.left + 20, e.clientY || b.top + 20);
}));

/* ================= pick up and let go ================= */
/* A logo is a picture, and the browser would drag that instead of the card. */
root.addEventListener('dragstart', e => e.preventDefault());
/* While a card is held the page must not scroll under it. */
root.addEventListener('touchmove', e => { if (dragging && e.cancelable) e.preventDefault(); }, { passive: false });
/* The card lifts, leans into the movement, and lands where it now belongs, or springs home.
   With a mouse it lifts as soon as it is moved, with a finger once it is held: a swipe still scrolls. */
root.addEventListener('pointerdown', e => {
  if (e.button || e.ctrlKey || !e.isPrimary || !canWrite || dragging || e.target.closest('.tick,button')) return;
  const head = e.target.closest('.day .hd'), el = e.target.closest('.ditem,.tk:not([data-k="asset"])') || (head && head.closest('.day')); if (!el) return;
  /* A step of the template moves within its own line, from one column to another. */
  const { line } = el.dataset, col = Number(el.dataset.col), ids = head ? dayTasks(head.dataset.day).map(t => t.id) : [el.dataset.id], src = line ? { stage: el.dataset.k } : state.tasks[ids[0]]; if (!src) return;
  const key0 = head && head.dataset.day, touch = !mouse(e); let x0 = e.clientX, y0 = e.clientY, fly = null, moved = false, hold = 0, sp, home, x = x0, y = y0, lean = 0, still = 0, hot = null, pan = 0;
  /* What lies under the pointer. A message at the bottom does not get in the way, the bar at the top does. */
  const spot = () => { const all = document.elementsFromPoint(x, y); return all.some(n => n.closest('.bar')) ? null : all.find(n => n.matches('.drop') && root.contains(n)) || null; };
  const onCal = d => !!(d.dataset.on || d.dataset.loose), fits = d => line ? d.dataset.line === line : !d.dataset.s || d.dataset.s === src.stage;
  const away = d => line ? Number(d.dataset.w) !== col : onCal(d) ? !Calendar.here(ids, d) : !(d.dataset.m === src.month && Number(d.dataset.w) === src.week);
  /* Only held, not moved: nowhere to go yet. */
  const aim = () => { const d = moved ? spot() : null, ok = d && fits(d) && away(d) ? d : null; if (ok !== hot) { if (hot) hot.classList.remove('hot'); if (ok) ok.classList.add('hot'); hot = ok; talk(); } };
  /* What will happen, said while the card is still in the hand. */
  const talk = () => { if (!fly || line) return; let s = fly.querySelector('.fly-say'); if (!hot) { if (s) s.remove(); return; } if (!s) { s = document.createElement('div'); s.className = 'fly-say'; fly.append(s); } s.innerHTML = Moves.tell(ids, hot.dataset).map((l, i) => `<${i ? 'small' : 'b'}>${esc(l)}</${i ? 'small' : 'b'}>`).join(''); };
  /* Near an edge the page, or the wide table, scrolls along. The top edge is where the bar ends. */
  const roll = () => {
    const push = (v, max) => v < 70 ? (v - 70) / 6 : v > max - 70 ? (v - max + 70) / 6 : 0, over = n => { if (!n) return false; const r = n.getBoundingClientRect(); return y >= r.top - 12 && y <= r.bottom + 12; }, strip = root.querySelector('.bwk'), w = over(strip) ? strip : root.querySelector('.mx-wrap'), top = Math.min(bar.getBoundingClientRect().bottom, bar.offsetHeight + 20) + 40, dy = y < top ? Math.max(-16, (y - top) / 6) : Math.max(0, push(y, innerHeight));
    if (moved && dy) scrollBy(0, dy); if (moved && w) { const r = w.getBoundingClientRect(), dx = push(x - r.left, r.width); if (dx) w.scrollLeft += dx; /* On a phone the full table scrolls up and down by itself too. */ if (w !== strip && w.scrollHeight > w.clientHeight + 4 && over(w)) { const dt = push(y - r.top - 30, r.height - 30); if (dt) w.scrollTop += dt; } }
    aim(); pan = requestAnimationFrame(roll);
  };
  const lift = () => {
    if (!line) Calendar.hold(el.closest('.dspan') ? src : null, x0, y0); dragging = true; hidePop(true); document.body.classList.add('drag'); getSelection().removeAllRanges();
    home = el.getBoundingClientRect(); fly = document.createElement('div'); fly.className = 'fly'; fly.style.width = home.width + 'px';
    const copy = el.cloneNode(true); copy.classList.remove('kin'); fly.append(copy); document.body.append(fly);
    fly.style.transformOrigin = `${x0 - home.left}px ${y0 - home.top}px`; el.classList.add('lifted');
    sp = Motion.spring(p => { fly.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.a}deg) scale(${p.s})`; }); sp.jump({ x: home.left, y: home.top, a: 0, s: 1 }); pan = requestAnimationFrame(roll);
  };
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return;
    const dx = ev.clientX - x0, dy = ev.clientY - y0, far = Math.hypot(dx, dy);
    if (!fly) { if (touch) { x = ev.clientX; y = ev.clientY; if (far > 10) stop(); return; } if (far < 6) return; lift(); }
    if (far >= 6) moved = true;
    lean = lean * .8 + Math.max(-7, Math.min(7, (ev.clientX - x) * .7)) * .2; x = ev.clientX; y = ev.clientY;
    sp.to({ x: home.left + dx, y: home.top + dy, a: lean * .9, s: 1.05 }, .16, .1);
    clearTimeout(still); still = setTimeout(() => { lean = 0; sp.to({ a: 0 }, .35, .25); }, 70);
  };
  const stop = ev => {
    if (ev && ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); removeEventListener('keydown', key, true); clearTimeout(hold); clearTimeout(still); cancelAnimationFrame(pan);
    if (!fly) return;
    const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true), touch ? 350 : 30);
    /* No preview for the card that just landed under the pointer: only once the pointer moves again. */
    dragging = false; quiet = true; addEventListener('pointermove', () => { quiet = false; }, { once: true });
    document.body.classList.remove('drag');
    /* Let go faster than the last picture was drawn: where the pointer is now counts, not where it was. */
    if (ev && ev.type === 'pointerup') { x = ev.clientX; y = ev.clientY; aim(); }
    const d = ev && ev.type === 'pointerup' ? spot() : null, to = hot; if (hot) hot.classList.remove('hot'); const words = fly.querySelector('.fly-say'); if (words) words.remove();
    if (d && !fits(d)) toast(line ? _t('A step moves within its own line') : _t('Cards move between weeks, not between stages')); else if (d && moved && !to && !line && onCal(d)) Calendar.stays(ids, d);
    let land = el; if (touch && !moved && ev && ev.type === 'pointerup' && el.dataset.id) cardMenu(el, x, y);
    if (d && to) {
      if (line) Template.move(line, src.stage, col, Number(to.dataset.w)); else { const put = l => onCal(to) ? Calendar.drop(l, to, !!head) : Moves.toWeek(l, to.dataset.m, Number(to.dataset.w), !!head); if (!head) put(ids); else { const l = ids.filter(id => state.tasks[id] && SR.dayKey(state.tasks[id]) === key0); if (l.length) Moves.whole(l, _t('Move'), put); } }
      const at = liveEl(ids); if (at) { land = head ? at.closest('.day') || at : at; land.classList.add('lifted'); }
    }
    const done = () => { cancelAnimationFrame(pan); land.classList.remove('lifted'); el.classList.remove('lifted'); fly.remove(); };
    if (!land.isConnected || !land.offsetParent) { sp.to({ s: .8 }, .15, 0, done); return; }
    /* The page may still be closing up around the landing place, so the target is followed. */
    const chase = () => { if (!land.isConnected) { sp.stop(); done(); return; } const r = land.getBoundingClientRect(); sp.at.x.t = r.left; sp.at.y.t = r.top; pan = requestAnimationFrame(chase); }, r = land.getBoundingClientRect();
    sp.to({ x: r.left, y: r.top, a: 0, s: 1 }, .42, .26, done); if (land.classList.contains('lifted')) pan = requestAnimationFrame(chase);
  };
  const key = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); stop(); } };
  if (touch) hold = setTimeout(() => { if (!el.isConnected) { stop(); return; } x0 = x; y0 = y; lift(); sp.to({ s: 1.05 }, .3, .3); if (navigator.vibrate) navigator.vibrate(8); }, 350);
  addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop); addEventListener('keydown', key, true);
});
/* The element that stays, not one that is folding away or sits in a box that is. */
const leaving = n => { for (; n && n !== root; n = n.parentElement) if (n._leaving) return true; return false; };
const liveEl = ids => [...root.querySelectorAll('[data-key^="t:"]')].find(n => ids.includes(n.dataset.id) && !leaving(n));

/* ================= dialogs ================= */
const lastFocus = new Map();
/* from: the element a sheet comes out of, and goes back to. */
function openOv(id, from) {
  const ov = $(id), sh = ov.firstElementChild; hidePop(true);
  if (!ov.classList.contains('show')) lastFocus.set(id, document.activeElement);
  const r = from && from.isConnected && innerWidth > 600 ? from.getBoundingClientRect() : null, b = sh.getBoundingClientRect(), k = sh.offsetWidth ? b.width / sh.offsetWidth : 1, cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  sh.style.transformOrigin = r ? `${(r.left + r.width / 2 - cx) / k + sh.offsetWidth / 2}px ${(r.top + r.height / 2 - cy) / k + sh.offsetHeight / 2}px` : '';
  ov.classList.add('show'); requestAnimationFrame(() => Motion.thumbs(ov)); setTimeout(() => { if (ov.classList.contains('show') && !ov.contains(document.activeElement)) sh.focus({ preventScroll: true }); }, 30);
}
function closeOv(id) { const ov = $(id); if (!ov.classList.contains('show')) return; ov.classList.remove('show'); const f = lastFocus.get(id); if (f && f.isConnected) f.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur(); }
const topOv = () => { const l = [...document.querySelectorAll('.ov.show')]; return l.find(o => o.classList.contains('top-ov')) || l[l.length - 1] || null; };
let askDone = null;
function ask(title, msg, buttons) {
  return new Promise(res => {
    $('#askTitle').textContent = title; $('#askMsg').textContent = msg || ''; $('#askMsg').hidden = !msg;
    const box = $('#askBtns'); box.className = 'alert-b' + (buttons.length > 2 || buttons.some(b => b.label.length > 18) ? ' tall' : '');
    box.innerHTML = buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('');
    askDone = v => { askDone = null; closeOv('#askOv'); res(v); };
    box.querySelectorAll('button').forEach(b => { b.onclick = () => askDone && askDone(buttons[Number(b.dataset.i)].value); });
    openOv('#askOv'); setTimeout(() => { const f = box.querySelector('.ink') || box.querySelector('button'); if (f) f.focus(); }, 30);
  });
}
const dismiss = ov => { if (ov.id === 'askOv') { if (askDone) askDone(null); } else if (ov.id === 'taskOv') closeEditor(); else if (ov.id === 'tplOv') Template.close(); else if (ov.id === 'setOv') Settings.close(); else closeOv('#' + ov.id); };
document.querySelectorAll('.ov').forEach(o => { let down = false; o.addEventListener('pointerdown', e => { down = e.target === o; }); o.addEventListener('click', e => { if ((e.target === o && down) || e.target.closest('[data-close]')) dismiss(o); }); });

/* Settings in the toolbar and filters: one handler for every segmented control. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-set]'), n = e.target.closest('[data-step]');
  if (b) { if (b.dataset.set === 'who') Profile.setOnly(b.dataset.v === 'me'); else ui[b.dataset.set] = b.dataset.v; hidePop(true); render(); }
  else if (n) { const i = n.parentElement.querySelector('input'), v = Math.max(0, SR.halfRound((parseFloat(i.value) || 0) + Number(n.dataset.step))); i.value = v || ''; i.dispatchEvent(new Event('input', { bubbles: true })); }
  if (e.target.closest('.seg')) requestAnimationFrame(() => Motion.thumbs());
});
$('#prevBtn').onclick = () => { ui.month = addMonths(ui.month, -1); ui.bweek = ''; render(); };
$('#nextBtn').onclick = () => { ui.month = addMonths(ui.month, 1); ui.bweek = ''; render(); };
/* Not only the month: this week comes into view, or today in the Calendar. */
function goToday() {
  const { ym, w } = nowWeek(), key = { week: 'weeksWeek', matrix: 'weeksMatrix' }[ui.sub], at = Math.min(4, w); ui.month = ym; ui.bweek = '';
  /* It was left out with Weeks to show, or only late work was on show: then there would be no today to go to. */
  if (key && ui.status === 'late') ui.status = 'open'; if (key && !ui[key].some(x => x.dm === 0 && x.w === at)) ui[key] = [...ui[key], { dm: 0, w: at }];
  render(); if (ui.sub === 'cal') { Calendar.toToday(); return; }
  const n = root.querySelector('.mx tr.now,.wk.now,.bsk'); if (!n) return; n.scrollIntoView({ block: 'start', behavior: Motion.calm() ? 'auto' : 'smooth' });
  if (!Motion.calm()) n.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.07) saturate(1.25)' }, { filter: 'brightness(1)' }], { duration: 900, delay: 350 });
}
$('#todayBtn').onclick = goToday;
/* The ways out of an empty page, the week a warning is about, and the Board on a phone. */
root.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'), v = e.target.closest('[data-review]'), w = e.target.closest('[data-bweek]'), j = e.target.closest('[data-bjump]');
  if (g) { const k = g.dataset.go; if (k === 'add') { openTask(null, { from: g }); return; } if (k === 'clear') noFilters(); if (k === 'open' || k === 'all') ui.status = k; if (k === 'wide' || k === 'narrow') { ui.wide = k === 'wide'; saveUi(); } render(); }
  if (v) { const n = Number(v.dataset.review); Object.assign(ui, { sub: 'week', status: 'open' }); if (!ui.weeksWeek.some(x => x.dm === 0 && x.w === Math.min(4, n))) ui.weeksWeek = [...ui.weeksWeek, { dm: 0, w: Math.min(4, n) }]; render(); const s = root.querySelector(`[data-key="w:${ui.month}:${n}"]`); if (s) s.scrollIntoView({ block: 'start', behavior: Motion.calm() ? 'auto' : 'smooth' }); }
  if (w) { ui.bweek = w.dataset.bweek; render(); } if (j) { const s = root.querySelector('#bs-' + j.dataset.bjump); if (s) s.scrollIntoView({ block: 'start', behavior: Motion.calm() ? 'auto' : 'smooth' }); }
});
/* Only what is late, from the toolbar or from the number on the dashboard. That one counts all brands, so it takes the other filters off. */
const noFilters = () => { Profile.setOnly(false); Object.assign(ui, { owner: 'all', brand: 'all', type: 'all', months: [] }); };
function showLate(all) { if (all) noFilters(); ui.status = 'late'; if (ui.sub === 'capacity') ui.sub = 'matrix'; render(); }
$('#fToks').addEventListener('click', e => { if (e.target.closest('[data-late]')) showLate(); });
$('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo;
$('#addBtn').onclick = e => { const from = e.currentTarget; if (ui.view === 'template') Template.add(from); else openTask(null, { from }); };
$('#fMonth').addEventListener('click', e => { if (e.target.closest('#mAll')) { ui.months = []; render(); } if (e.target.closest('#mPick')) openMonths(e.target); });
$('#batchSum').addEventListener('click', e => { const b = e.target.closest('#applyBtn'), c = e.target.closest('#copyOpen'); if (b) Template.askMonth(b); if (c) { fillMonths($('#cFrom'), ui.month); fillMonths($('#cTo'), addMonths(ui.month, 1)); openOv('#copyOv', c); } });

/* ---------- fields: switches work at once ---------- */
function openFields(from) { $('#fieldsGrid').innerHTML = FIELDS.map(([k, l]) => `<div class="gr"><label for="f_${k}">${l}</label><div class="gv"><span class="sw"><input type="checkbox" id="f_${k}" data-f="${k}" ${ui.card[k] ? 'checked' : ''}><i></i></span></div></div>`).join(''); openOv('#fieldsOv', from); }
$('#fieldsGrid').addEventListener('change', e => { ui.card = { ...ui.card, [e.target.dataset.f]: e.target.checked }; saveUi(); render(); });

/* ---------- weeks ---------- */
function openWeeks(from) {
  const sel = ui.sub === 'week' ? ui.weeksWeek : ui.weeksMatrix, has = (dm, w) => sel.some(x => x.dm === dm && x.w === w);
  $('#weeksGrid').innerHTML = `<div class="wgrid">${[-1, 0, 1].map(dm => { const m = addMonths(ui.month, dm); return `<div><h4 class="gh">${monthLabel(m)}</h4><div class="grp">${[1, 2, 3, 4].map(w => { const five = w === 4 && weeksIn(m) === 5; return pickHtml(`data-dm="${dm}" data-w="${w}"`, has(dm, w), 'W' + w + (five ? ' + W5' : ''), weekRange(m, w) + (five ? '<br>' + weekRange(m, 5) : '')); }).join('')}</div></div>`; }).join('')}</div>`;
  openOv('#weeksOv', from);
}
$('#weeksPresets').addEventListener('click', e => {
  const p = e.target.dataset.preset; if (!p) return;
  const want = p === 'month' ? WEEKS_WEEK_DEFAULT : p === 'notion' ? WEEKS_MATRIX_DEFAULT : [-1, 0, 1].flatMap(dm => [1, 2, 3, 4].map(w => ({ dm, w })));
  $('#weeksGrid').querySelectorAll('input').forEach(i => { i.checked = want.some(x => x.dm === Number(i.dataset.dm) && x.w === Number(i.dataset.w)); });
});
$('#wApply').onclick = () => {
  const v = [...$('#weeksGrid').querySelectorAll('input:checked')].map(i => ({ dm: Number(i.dataset.dm), w: Number(i.dataset.w) }));
  if (ui.sub === 'week') ui.weeksWeek = v; else ui.weeksMatrix = v;
  saveUi(); closeOv('#weeksOv'); render();
};

/* ---------- months ---------- */
function openMonths(from) {
  const avail = availMonths(), years = [...new Set([...avail.map(m => m.slice(0, 4)), nowWeek().ym.slice(0, 4)])].sort();
  $('#monthsGrid').innerHTML = `<div class="wgrid">${years.map(y => `<div><h4 class="gh">${y}</h4><div class="grp">${Array.from({ length: 12 }, (_, i) => { const m = y + '-' + pad2(i + 1); return pickHtml(`data-m="${m}"`, ui.months.includes(m), monthShort(m), '', !avail.includes(m)); }).join('')}</div></div>`).join('')}</div>`;
  openOv('#monthsOv', from);
}
$('#monthsOv').addEventListener('click', e => { const p = e.target.dataset.mpreset; if (p) $('#monthsGrid').querySelectorAll('input').forEach(i => { i.checked = p === 'this' && i.dataset.m === nowWeek().ym && !i.disabled; }); });
$('#mApply').onclick = () => { ui.months = [...$('#monthsGrid').querySelectorAll('input:checked')].map(i => i.dataset.m); closeOv('#monthsOv'); render(); };

const onTop = async (to, msg) => !liveTasks().some(t => t.month === to) || await ask(monthLabel(to) + ` ${_t('already has tasks')}`, msg, [{ label: _t('Cancel'), value: null }, { label: _t('Add on top'), value: 'go', cls: 'ink' }]) === 'go';

/* ---------- settings ---------- */
let sBrands = [], sBase = null;
/* where: the page to open on (js/settings.js), or nothing for the list. */
function openSettings(from, where) {
  sBase = clone(state.settings); sBrands = clone(sBase.brands); Notion.forget();
  $('#sDays').value = state.settings.workDays; $('#sLead').value = state.settings.assetLead; $('#sSub').value = state.settings.subtitle || '';
  $('#sSpec').innerHTML = SR.teamOptions(state.people, [], specialist()).map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  brandRows(); $('#sSave').disabled = !isAdmin; Settings.show(where); openOv('#setOv', from); Notion.settings();
}
/* What is typed in there now, and how it is said in short on the first page. */
const sForm = () => { const days = parseFloat($('#sDays').value); return { brands: sBrands.filter(b => b.name.trim()).map(b => ({ ...b, name: b.name.trim(), short: b.short.trim() || b.name.trim().slice(0, 4) })), specialistId: $('#sSpec').value === SR.DEFAULT_SPECIALIST ? '' : $('#sSpec').value, assetLead: Number($('#sLead').value), workDays: days > 0 ? Math.min(7, days) : 5, subtitle: $('#sSub').value.trim() }; };
const sFacts = () => { const f = sForm(), o = $('#sSpec').selectedOptions[0]; const on = f.brands.filter(b => !asleep(b.id)); return { brands: on.length > 3 ? String(on.length) : on.map(b => logoHtml(b)).join(''), plan: `${o ? o.text + ', ' : ''}${f.workDays} ${f.workDays === 1 ? 'day' : _t('days')}` }; };
function brandRows() {
  $('#brandRows').innerHTML = sBrands.map((b, i) => `<div class="gr brow"><button class="logo-btn" data-logo="${i}" title="${_t('Upload a logo')}">${b.logo ? `<img src="${esc(b.logo)}" alt="${_t('Logo')}">` : _t('Add logo')}</button><input class="plain" data-i="${i}" data-k="name" value="${esc(b.name)}" placeholder="${_t('Project name')}" aria-label="${_t('Project name')}"><input class="plain short" data-i="${i}" data-k="short" value="${esc(b.short)}" placeholder="${_t('Short')}" maxlength="8" aria-label="${_t('Short name')}"><span class="bst" data-st="${esc(b.id)}"></span>${b.logo ? `<button class="link rm-logo" data-rmlogo="${i}">${_t('Remove logo')}</button>` : ''}<button class="round x" data-rm="${i}" aria-label="${_t('Remove project')}" title="${_t('Remove project')}"></button></div>`).join('') + `<button class="gr act" id="addBrand">${_t('Add project')}</button>`;
  brandStates(); Notion.projects(sBrands);
}
/* ---------- active or not ----------
   Worked on for now or not, as in Lead Gen OS. It is saved at once, like the link to Notion, and always shown as it is saved, not as this window was opened. */
function brandStates() {
  document.querySelectorAll('#brandRows [data-st]').forEach(n => {
    const b = state.settings.brands.find(x => x.id === n.dataset.st), who = b && b.off && b.offBy ? personName(b.offBy) : '', since = b && b.off ? SR.dayLong(b.off) + (b.off.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + b.off.slice(0, 4)) : ''; n.closest('.brow').classList.toggle('away', !!(b && b.off));
    const html = !b ? '' : `<button type="button" class="bact${b.off ? '' : ' on'}" data-act="${esc(b.id)}" title="${b.off ? _t('Make active') : _t('Make inactive')}" aria-label="${b.off ? _t`${esc(b.name)} is inactive. Make it active` : _t`${esc(b.name)} is active. Make it inactive`}"><i aria-hidden="true"></i>${b.off ? _t('Inactive') : _t('Active')}</button>${b.off ? `<small>${who ? _t`Since ${since}, by ${esc(who)}` : _t`Since ${since}`}</small>` : ''}`;
    if (n._html !== html) { const had = n.contains(document.activeElement); n._html = html; n.innerHTML = html; if (had) n.firstChild.focus(); }
  });
}
async function setActive(id, on) {
  const b = state.settings.brands.find(x => x.id === id); if (!b || !isAdmin || !on === !!b.off) return;
  if (!on) {
    if (brandsNow().length < 2) { toast(_t('This is the only active project. Add another one, or make one active, first.'), 4500); return; }
    const open = new Set(allTasks().filter(t => t.brand === id && !SR.stageDone(t)).map(t => t.cid)).size;
    if (await ask(_t`Make ${b.name} inactive?`, `${_t('The whole team stops seeing it in the schedule, the workload, the reminders and Insights.')} ${open ? _t`Its ${open} unfinished content${open === 1 ? ' is' : 's are'} put away with it.` + ' ' : ''}${_t('Nothing is deleted, and making it active again brings everything back. What is already in Notion and Google Calendar stays there.')}`, [{ label: _t('Cancel'), value: null }, { label: _t('Make inactive'), value: 'go', cls: 'ink' }]) !== 'go') return;
  }
  /* Asked, and meanwhile somebody else changed something: from what is there now. */
  const by = Profile.person(), next = SR.withDefaults({ ...state.settings, brands: state.settings.brands.map(x => { if (x.id !== id) return x; const { off, offBy, ...rest } = x; return on ? rest : { ...rest, off: today(), ...(by ? { offBy: by } : {}) }; }) });
  const saved = commitMeta(`${b.name} · ${on ? _t('Active') : _t('Inactive')}`, 'settings', next), step = Moves.mark(); render(true); if (!await saved) { render(true); return; }
  Moves.undoToast(on ? _t`${b.name} is active again. Everything of it is back.` : _t`${b.name} is inactive now. Everything of it is kept.`, 6000, step, null);
}
$('#setOv').addEventListener('input', e => { const { i, k } = e.target.dataset; if (k) sBrands[i][k] = e.target.value; });
$('#setOv').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.id === 'addBrand') { sBrands.push({ id: 'b' + Date.now().toString(36), name: '', short: '', color: Object.keys(BRAND_COLOR)[sBrands.length % 6] }); brandRows(); $('#brandRows').querySelectorAll('.brow input[data-k=name]')[sBrands.length - 1].focus(); }
  if (d.logo) { logoTarget = Number(d.logo); logoInput.value = ''; logoInput.click(); }
  if (d.rmlogo) { delete sBrands[d.rmlogo].logo; brandRows(); }
  if (d.act) setActive(d.act, asleep(d.act));
  if (d.rm) { if (allTasks().some(t => t.brand === sBrands[d.rm].id)) toast(asleep(sBrands[d.rm].id) ? _t('This project still has tasks. Delete or move them first.') : _t('This project still has tasks. To put it away, make it inactive.'), 4000); else if (Insights.has(sBrands[d.rm].id)) toast(_t('This project still has social accounts. Disconnect them first.'), 3200); else { sBrands.splice(d.rm, 1); Notion.forget(); brandRows(); } }
});
const logoInput = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true }); document.body.append(logoInput);
let logoTarget = null;
logoInput.onchange = () => {
  const f = logoInput.files[0]; if (!f || logoTarget === null) return;
  const img = new Image(), url = URL.createObjectURL(f);
  img.onload = () => { const r = Math.min(320 / img.width, 96 / img.height, 1), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * r)); c.height = Math.max(1, Math.round(img.height * r)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); sBrands[logoTarget].logo = c.toDataURL('image/png'); URL.revokeObjectURL(url); brandRows(); Settings.foot(); };
  img.onerror = () => { toast(_t('Could not read that image')); URL.revokeObjectURL(url); };
  img.src = url;
};
$('#sSave').onclick = async () => {
  /* A link that is none is shown on its own page. */
  if (!Notion.take()) { if (Settings.page() !== 'brands') { Settings.go('brands'); Notion.take(); } return; }
  /* What someone else changed while this window was open stays. */
  const next = SR.withDefaults(SR.merge(sBase, SR.withDefaults({ ...sBase, ...sForm() }), state.settings));
  /* It stays open until it is saved, so nothing typed is lost. */
  $('#sSave').disabled = true; const ok = await commitMeta(_t('Settings'), 'settings', next); $('#sSave').disabled = !isAdmin;
  if (ok) { closeOv('#setOv'); toast(_t('Settings saved')); }
};
$('#copyBtn').onclick = async () => {
  const from = $('#cFrom').value, to = $('#cTo').value; if (from === to) { toast(_t('Pick two different months')); return; }
  /* A second shoot was an accident of that month. */
  const src = liveTasks().filter(t => t.month === from && !(SHOOTS.get(t.id) > 1)), shift = monthDiff(from, to); if (!src.length) { toast(`${_t('Nothing to copy in')} ` + monthLabel(from)); return; }
  if (!await onTop(to, _t('Add the copies on top of them?'))) return;
  /* Days belong to the old month, so copies have none. A shoot day's total goes to its first shoot, so the copy adds up to the same. */
  const cids = {}, seen = new Set(), writes = src.map(t => { cids[t.cid] = cids[t.cid] || cidOf(); const k = SR.dayKey(t), again = k && seen.has(k), days = k ? SR.dayTotal(src.filter(x => SR.dayKey(x) === k)) : t.days; if (k) seen.add(k); return SR.postWeek(SR.normTask({ ...t, id: uid(), cid: cids[t.cid], month: to, week: Math.min(t.week, weeksIn(to)), cycle: addMonths(t.cycle || t.month, shift), date: t.date ? shiftDate(t.date, shift) : '', workDate: '', assetDate: '', days: again ? 0 : days, done: false, shot: false, doneAt: '', shotAt: '', phase: '', plannedAt: '' })); });
  if (await commit(`${_t('Copy to')} ` + monthLabel(to), writes)) { closeOv('#copyOv'); toast(_t`Copied ${writes.length} task(s) to ${monthLabel(to)}`); }
};

/* ================= menu ================= */
/* A small list that grows from its button. items: [{v, l, hint, cls}], html in place of the words when a line shows more than those.
   opt: {pick(v), none, tall: a long list, at: {x, y} to grow from that point instead, find: the words in a field at the top that finds a line by typing}.
   A line with keep stays whatever is typed. */
const menu = $('#menu'); let menuFor = null, menuOpt = null;
function openMenu(btn, items, opt) {
  if (menuFor === btn && !opt.at) { closeMenu(); return; }
  menuFor = btn; menuOpt = opt; menu.classList.toggle('tall', !!opt.tall); menu.scrollTop = 0;
  menu.innerHTML = (opt.find ? `<label class="menu-q"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.3"/><path d="M10.3 10.3L14 14"/></svg><input type="text" id="menuQ" placeholder="${esc(opt.find)}" aria-label="${esc(opt.find)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></label><div class="none" id="menuNone" hidden>${opt.lost || _t('Nobody by that name')}</div>` : '')
    + (items.length ? items.map(i => `<button type="button" role="option"${i.cls ? ` class="${i.cls}"` : ''}${i.keep ? ' data-keep' : ''} data-pick="${esc(i.v)}">${i.html || `${i.ic || ''}<span>${esc(i.l)}</span>`}${i.hint ? `<small>${esc(i.hint)}</small>` : ''}${i.n ? `<b class="fbn">${i.n}</b>` : ''}</button>`).join('') : `<div class="none">${esc(opt.none || _t('Nothing to add'))}</div>`);
  const at = opt.at, r = at ? { left: at.x, right: at.x + menu.offsetWidth, top: at.y, bottom: at.y, width: 0 } : btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight, up = r.bottom + 6 + h > innerHeight - 10 && r.top - 6 - h > 10, x = Math.max(12, Math.min(r.right - w, innerWidth - w - 12));
  Object.assign(menu.style, { left: x + 'px', top: (up ? r.top - 6 - h : Math.min(r.bottom + 6, Math.max(10, innerHeight - h - 10))) + 'px', transformOrigin: `${r.left + r.width / 2 - x}px ${up ? '100%' : '0'}` });
  /* With a mouse the field is ready to type in. A phone would open its keyboard over the list, so there it waits for a tap. */
  menu.classList.add('show'); setTimeout(() => { const f = opt.find && matchMedia('(pointer:fine)').matches ? menu.querySelector('#menuQ') : menu.querySelector('button'); if (f && menuFor === btn) f.focus({ preventScroll: true }); }, 30);
}
/* What was typed in the field of a list: the lines that have it stay. */
const menuLines = () => [...menu.querySelectorAll('button[data-pick]')].filter(b => !b.hidden);
function sieveMenu() {
  const q = menu.querySelector('#menuQ'), l = [...menu.querySelectorAll('button[data-pick]')], hit = new Set(window.FindRules.names(l.map(b => (b.querySelector('span:not(.logo)') || b).textContent), q.value));
  l.forEach((b, i) => { b.hidden = !b.hasAttribute('data-keep') && !hit.has(i); }); menu.querySelector('#menuNone').hidden = !q.value.trim() || l.some(b => !b.hidden && !b.hasAttribute('data-keep'));
}
menu.addEventListener('input', e => { if (e.target.id === 'menuQ') sieveMenu(); });
/* Until a picture is here the letter is seen, and it stays when none comes. */
const isPic = n => n.matches && n.matches('.pav img');
document.addEventListener('load', e => { if (isPic(e.target)) e.target.classList.add('here'); }, true); document.addEventListener('error', e => { if (isPic(e.target)) e.target.remove(); }, true);
function closeMenu(back) { if (!menuFor) return; const b = menuFor; menuFor = null; menu.classList.remove('show'); if (back && b.isConnected) b.focus({ preventScroll: true }); }
const pickMenu = v => { const p = menuOpt.pick; closeMenu(); p(v); };
menu.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) pickMenu(b.dataset.pick); });
/* Enter while choosing Chinese characters only confirms them. */
const composing = e => e.isComposing || e.keyCode === 229;
menu.addEventListener('keydown', e => {
  if (composing(e)) return;
  if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeMenu(true); return; }
  const q = menu.querySelector('#menuQ');
  if (e.key === 'Enter') { e.stopPropagation(); /* In the field: the first one found, or the only line left. */ if (e.target === q) { e.preventDefault(); const l = menuLines(), b = l.find(x => !x.hasAttribute('data-keep')) || (q.value.trim() ? null : l[0]); if (b) pickMenu(b.dataset.pick); } }
  /* Typing with a line in focus goes on in the field. */
  if (q && e.target !== q && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'Backspace' || (e.key.length === 1 && e.key !== ' '))) q.focus({ preventScroll: true });
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const l = [...(q ? [q] : []), ...menuLines()], i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); (l[i] || l[i < 0 ? l.length - 1 : 0]).focus(); }
});
/* A press beside a right-click menu only closes it. */
document.addEventListener('pointerdown', e => {
  if (!menuFor || !menuOpt.at || menu.contains(e.target)) return;
  closeMenu(); e.stopPropagation(); if (e.button) return;
  const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, true); addEventListener('pointerup', () => setTimeout(() => removeEventListener('click', eat, true), 30), { once: true, capture: true });
}, true);
document.addEventListener('pointerdown', e => { if (menuFor && !e.target.closest('#menu') && !menuFor.contains(e.target)) closeMenu(); });
/* Not while somebody types in its field: a phone moves the page to make room for its keyboard. */
addEventListener('scroll', e => { if (menuFor && !menu.contains(e.target) && document.activeElement !== menu.querySelector('#menuQ')) closeMenu(); }, { passive: true, capture: true });

/* ================= keyboard ================= */
document.addEventListener('keydown', e => {
  if (composing(e)) return;
  const ov = topOv(), tag = (document.activeElement && document.activeElement.tagName) || '', typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && document.activeElement.type !== 'checkbox', k = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && (k === 'z' || k === 'y')) {
    const fwd = k === 'y' || e.shiftKey, none = fwd ? _t('Nothing to redo') : _t('Nothing to undo');
    /* In the editor they step through the draft, also while typing. */
    if (ov && ov.id === 'taskOv' && !menuFor) { e.preventDefault(); if (canWrite && !stepEditor(fwd)) toast(none); return; }
    if (typing || ov) return; e.preventDefault();
    if (canWrite && !(fwd ? redoStack : undoStack).length) toast(none); else if (fwd) redo(); else undo(); return;
  }
  if (e.key === 'Escape') { if (ov) { e.preventDefault(); dismiss(ov); } else hidePop(); return; }
  if (e.key === 'Enter' && ov && ['taskOv', 'tplOv'].includes(ov.id) && (tag !== 'TEXTAREA' || e.target.closest('.ed-t') || e.metaKey || e.ctrlKey) && tag !== 'BUTTON') { e.preventDefault(); if (ov.id === 'tplOv') Template.save(); else saveEditor(); return; }
  if (e.key === 'Tab' && ov) {
    const l = [...ov.querySelectorAll('button,input,select,textarea,a[href],summary')].filter(n => !n.disabled && n.offsetParent && n.type !== 'file'), a = document.activeElement; if (!l.length) return;
    if (!ov.contains(a) || (e.shiftKey && (a === l[0] || a === ov.firstElementChild)) || (!e.shiftKey && a === l[l.length - 1])) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
  }
});
/* A page left open overnight wakes up on the right day, with what the others changed. */
addEventListener('online', catchUp);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - loadedAt > 30000) catchUp(); const n = nowWeek(); if (!document.hidden && today() !== seenDay) { if (ui.month === NOW.ym) ui.month = n.ym; seenDay = today(); render(); } });
let seenDay = today();

/* ================= start ================= */
function boot() { Lang.rules(); Look.start(); loading = SB_URL.startsWith('http'); if (!loading) loadLocal(); render(); setSync(); if (!loading) Settings.back(); initDb(); }
