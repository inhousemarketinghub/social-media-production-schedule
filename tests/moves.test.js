/* Moving cards, with stand-ins for the page: what is said before, what is asked, what is written, and how it is taken back. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), CR = require('../js/calendar-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/moves.js'), 'utf8'), plain = v => JSON.parse(JSON.stringify(v));
/* The two helpers of app.js that say the days of a step. */
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8'), days = new Function('SR', 'Lang', 'dayMonth', app.slice(app.indexOf('function daysText('), app.indexOf('const weekName =')) + '; return { daysText, stepDays };')(SR, {}, String);
const T = (id, stage, o = {}) => SR.normTask(SR.newRow(stage, { id, cid: 'c' + id, brand: 'dc', item: 'Reels', title: id, cycle: '2026-12', month: '2026-12', week: 3, date: '', days: stage === 'post' ? 0 : 1, ...o })), THU = '2026-12-24';

function page(tasks, { cap = 5, hide = () => false, answer = null } = {}) {
  const state = { tasks: Object.fromEntries(tasks.map(t => [t.id, t])) }, did = [], asked = [], toasts = [], undoStack = [], tips = [], behind = []; let pick = null;
  const ctx = { SR, CalendarRules: CR, ...days, canSpan: true, state, allTasks: () => Object.values(state.tasks), siblings: t => Object.values(state.tasks).filter(x => x.cid === t.cid && x.id !== t.id), visible: t => !hide(t), capDays: () => cap, canWrite: true, esc: String, nameOf: t => t.title, labelOf: l => l[0].title + (l.length > 1 ? ' +' + (l.length - 1) : ''), stageOf: s => ({ name: s, short: s }), weekName: (m, w) => ({ '2026-12': 'Dec', '2027-01': 'Jan' })[m] + ' W' + w,
    assetInfo: () => null, undoStack, undo: () => { did.push('undo'); undoStack.pop(); }, toast: (m, ms, ...acts) => toasts.push({ m, act: acts.filter(Boolean)[0] }), render: () => did.push('render'), innerWidth: 1000, innerHeight: 800, DayPick: { open: a => { pick = a; } },
    ask: async (title, msg, btns) => { asked.push({ title, msg, btns: plain(btns.map(b => b.label)) }); return typeof answer === 'function' ? answer(asked.length) : answer; }, Invite: { tip: e => { tips.push(e); return ctx.offer || null; }, after: e => { behind.push(e.label); } }, willOvertime: async () => { asked.push('overtime'); return answer; },
    commit: (label, writes, dels, held) => { undoStack.push({ label }); writes.forEach(w => { state.tasks[w.id] = w; }); did.push({ label, ids: writes.map(w => w.id).sort(), held: plain(held) }); }, Calendar: { leaves: () => false, planAt: (ids, d) => d.on ? CR.planDay(ids, d.on, Object.values(state.tasks)) : CR.planLoose(ids, d.m, Number(d.w), Object.values(state.tasks)) } };
  require('./in-use.js')(ctx); ctx.window = ctx; vm.runInNewContext(code, ctx); return { behind, offer: o => { ctx.offer = o; }, tips, M: ctx.Moves, state, did, asked, toasts, undoStack, picked: () => pick, turn: () => new Promise(r => setImmediate(r)) };
}
const SHOOTS = () => [T('A', 'shoot', { workDate: THU }), T('B', 'shoot', { workDate: THU })];

test('while a card is held: from which day to which, and what else that does', () => {
  const p = page([T('E', 'edit', { workDate: THU }), T('P', 'post', { date: THU }), T('F', 'edit'), ...SHOOTS()]), tell = (...a) => plain(p.M.tell(...a));
  assert.deepEqual(tell(['E'], { m: '2026-12', w: '4' }), ['Thu 24 Dec → Thu 31 Dec']); assert.deepEqual(tell(['F'], { m: '2026-12', w: '4' }), ['Dec W3 → Dec W4']); assert.deepEqual(tell(['F'], { on: '2026-12-25' }), ['On Fri 25 Dec']);
  assert.deepEqual(tell(['P'], { m: '2026-12', w: '4' }), ['Thu 24 Dec → Dec W4', 'You choose the posting day next']); assert.deepEqual(tell(['A'], { m: '2026-12', w: '4' }), ['Thu 24 Dec → Thu 31 Dec', 'Say again how long the shoot takes']);
  const full = page([T('E', 'edit', { days: 3 }), T('G', 'edit', { week: 4, days: 3.5 })]); assert.deepEqual(plain(full.M.tell(['E'], { m: '2026-12', w: '4' })), ['Dec W3 → Dec W4', 'Dec W4 would be 1.5 days over']);
});
test('a move can be taken back from its own message, but only while it is the last thing that was done', () => {
  const p = page([T('E', 'edit', { workDate: THU })]); assert.equal(p.M.toWeek(['E'], '2026-12', 4), true); assert.equal(p.state.tasks.E.workDate, '2026-12-31'); assert.match(p.toasts[0].m, /^E moved to Dec W4 · Thu 31$/); assert.equal(p.toasts[0].act.label, 'Undo'); assert.deepEqual(plain(p.tips), [{ label: 'Move E' }], 'the calendar hears which step it was'); p.toasts[0].act.run(); assert.equal(p.did.at(-1), 'undo');
  const q = page([T('E', 'edit')]); q.M.toWeek(['E'], '2026-12', 4); q.undoStack.push({ label: 'other' }); q.toasts[0].act.run(); assert.notEqual(q.did.at(-1), 'undo'); assert.match(q.toasts.at(-1).m, /Something else was changed/);
});
test('a posting with a day asks where that day goes: the same weekday, another one, or none', async () => {
  const go = async a => { const p = page([T('P', 'post', { date: THU })], { answer: a }); assert.equal(p.M.toWeek(['P'], '2026-12', 4), false, 'nothing is written before the answer'); await p.turn(); return p; };
  let p = await go('same'); assert.deepEqual(p.asked[0].btns, ['Thu 31 Dec', 'Choose a day', 'No day yet', 'Cancel']); assert.deepEqual([p.state.tasks.P.date, p.state.tasks.P.week], ['2026-12-31', 4]);
  p = await go('none'); assert.deepEqual([p.state.tasks.P.date, p.state.tasks.P.week], ['', 4]); p = await go(null); assert.equal(p.state.tasks.P.date, THU); assert.deepEqual(p.did, []);
  p = await go('pick'); assert.equal(p.picked().value, '2026-12-31'); p.picked().pick('2027-01-01', ''); assert.equal(p.state.tasks.P.date, '2027-01-01');
  const bare = page([T('P', 'post')]); assert.equal(bare.M.toWeek(['P'], '2026-12', 4), true, 'without a day there is nothing to ask');
});
test('a week that gets too full asks first, for dragging as for the editor', async () => {
  const tasks = () => [T('E', 'edit', { days: 3 }), T('G', 'edit', { week: 4, days: 3 })]; let p = page(tasks(), { answer: false }); assert.equal(p.M.toWeek(['E'], '2026-12', 4), false); await p.turn(); assert.deepEqual([p.asked, p.did], [['overtime'], []]);
  p = page(tasks(), { answer: true }); p.M.toWeek(['E'], '2026-12', 4); await p.turn(); assert.equal(p.state.tasks.E.week, 4);
});
test('a whole shoot day with a line that a filter hides: asked, unless the line was opened', async () => {
  const hide = t => t.id === 'B', run = async a => { const p = page(SHOOTS(), { hide, answer: a }); let got = null; const now = p.M.whole(['A', 'B'], 'Move', l => { got = plain(l); }); await p.turn(); return { p, got, now }; };
  let r = await run('all'); assert.equal(r.now, false); assert.deepEqual(r.got, ['A', 'B']); assert.match(r.p.asked[0].msg, /One is hidden: B\./); r = await run('seen'); assert.deepEqual(r.got, ['A']); r = await run(null); assert.equal(r.got, null); assert.deepEqual(r.p.did, ['render'], 'the tick goes back');
  const p = page(SHOOTS(), { hide }), b = { key: SR.dayKey(p.state.tasks.A), all: SHOOTS(), members: [SHOOTS()[0]] }; assert.match(p.M.tag(b), />1 hidden</); p.M.flip(b.key); assert.equal(p.M.show(b).members.length, 2); assert.match(p.M.tag(b), />Show fewer</); let got = null; assert.equal(p.M.whole(['A', 'B'], 'Move', l => { got = l; }), true); assert.equal(got.length, 2);
  assert.equal(page(SHOOTS()).M.tag({ ...b, members: b.all }), '', 'nothing hidden, nothing to say');
});
test('the day of a shoot that is filmed with others: all of them, or one', () => {
  let p = page(SHOOTS()); p.M.pickDay('A', {}); const a = p.picked(); assert.deepEqual(plain(a.who), [{ v: 'all', l: 'All 2 shoots of this day' }, { v: 'A', l: 'Only A' }, { v: 'B', l: 'Only B' }]); a.pick('2026-12-22', 'all'); assert.deepEqual([p.state.tasks.A.workDate, p.state.tasks.B.workDate], ['2026-12-22', '2026-12-22']);
  p = page(SHOOTS()); p.M.pickDay('A', {}); p.picked().pick('2026-12-22', 'B'); assert.deepEqual([p.state.tasks.A.workDate, p.state.tasks.B.workDate], [THU, '2026-12-22']);
  p = page([T('E', 'edit', { workDate: THU })]); p.M.pickDay('E', {}); assert.equal(p.picked().none, 'No day'); p.picked().pick('', ''); assert.deepEqual([p.state.tasks.E.workDate, p.state.tasks.E.week], ['', 3]);
});
test('a message about one thing never takes back another', () => {
  const p = page([]); p.undoStack.push({ label: 'A' }); const a = p.M.mark(); p.undoStack.push({ label: 'B' }); p.M.undoToast('Saved · A', 1, a); p.toasts[0].act.run(); assert.deepEqual(p.did, []); assert.match(p.toasts.at(-1).m, /Something else was changed/);
});
test('a tick that would only reach what cannot be seen is asked about', async () => {
  const p = page(SHOOTS(), { hide: t => t.id === 'B', answer: 'all' }); let got = null; assert.equal(p.M.whole(['B'], 'Tick', l => { got = plain(l); }), false); assert.equal(got, null); await p.turn(); assert.deepEqual(got, ['B']); assert.deepEqual(p.asked[0].btns, ['Tick it', 'Cancel']);
});
test('somebody moves a shoot out of the day while the question is open: it is left alone', async () => {
  const off = p => { p.state.tasks.B = { ...p.state.tasks.B, workDate: '2026-12-22' }; }; let p = page([...SHOOTS(), T('C', 'shoot', { workDate: THU })], { hide: t => t.id === 'C', answer: 'all' }), got = null; p.M.whole(['A', 'B', 'C'], 'Move', l => { got = plain(l); }); off(p); await p.turn(); assert.deepEqual(got, ['A', 'C']);
  p = page([...SHOOTS().map(t => ({ ...t, days: 3 })), T('G', 'edit', { week: 4, days: 4 })], { answer: true }); p.M.toWeek(['A', 'B'], '2026-12', 4, true); off(p); await p.turn(); assert.deepEqual([p.asked, p.state.tasks.A.week, p.state.tasks.B.workDate], [['overtime'], 4, '2026-12-22']);
  p = page(SHOOTS()); p.M.pickDay('A', {}); off(p); p.picked().pick('2026-12-25', 'all'); assert.deepEqual([p.state.tasks.A.workDate, p.state.tasks.B.workDate], ['2026-12-25', '2026-12-22']);
});
test('moved to another week, then no day after all: it still goes to that week', async () => {
  const p = page([T('P', 'post', { date: THU })], { answer: 'pick' }); p.M.toWeek(['P'], '2026-12', 4); await p.turn(); assert.equal(p.picked().none, 'No day'); p.picked().pick('', ''); assert.deepEqual([p.state.tasks.P.date, p.state.tasks.P.week], ['', 4]);
});

/* ---------- several days ---------- */
test('a step of several days that is dragged keeps its length, and both days are said', () => {
  const p = page([T('A', 'edit', { workDate: THU, span: 2 })]); assert.deepEqual(plain(p.M.tell(['A'], { on: '2026-12-29' })), ['Thu 24 – Sat 26 Dec → Tue 29 – Thu 31 Dec']); p.M.toDay(['A'], '2026-12-31'); assert.equal(SR.endOf(p.state.tasks.A), '2027-01-02'); assert.match(p.toasts[0].m, /Thu 31 Dec – Sat 2 Jan/);
});
test('the small month of a card: an end can be chosen and taken away; a posting has none, and neither has a database without a place for it', () => {
  const p = page([T('A', 'edit', { workDate: THU }), T('P', 'post', { date: '2026-12-29', week: 4 })]); p.M.pickDay('A', null); assert.deepEqual([p.picked().range, p.picked().end], [true, '']); p.picked().pick(THU, '', '2026-12-28'); assert.equal(SR.endOf(p.state.tasks.A), '2026-12-28'); p.M.pickDay('A', null); assert.equal(p.picked().end, '2026-12-28'); p.picked().pick(THU, '', ''); assert.equal(SR.endOf(p.state.tasks.A), THU); p.M.pickDay('P', null); assert.equal(p.picked().range, undefined);
});
test('a shoot whose event is behind is asked about, and the message keeps to Undo; another offer stays beside it, and Not now is not asked twice', () => {
  const p = page([]); p.undoStack.push({ label: 'A' }); p.offer({ label: 'Update Calendar', now: true }); p.M.undoToast('Saved'); assert.equal(p.toasts.at(-1).act.label, 'Undo'); assert.deepEqual(p.behind, ['A']);
  p.offer({ label: 'Add to Calendar' }); p.M.undoToast('Saved'); assert.equal(p.toasts.at(-1).act.label, 'Add to Calendar'); const n = p.behind.length; p.M.undoToast('Saved', 1, p.M.mark(), null); assert.equal(p.behind.length, n); assert.equal(p.toasts.at(-1).act.label, 'Undo');
});
