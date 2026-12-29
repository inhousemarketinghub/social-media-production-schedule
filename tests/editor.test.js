/* Opening the editor from a day of the calendar, run with stand-ins for the page: what the new card starts with. */
const { bare } = require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/editor.js'), 'utf8');

function page(tasks = []) {
  let n = 0; const node = { addEventListener() {}, querySelector: () => ({ scrollTop: 0 }), querySelectorAll: () => [] }, list = tasks.map(t => SR.normTask(SR.newRow(t.stage, { cid: 'c' + t.id, brand: 'dc', item: 'Reels', title: t.id, cycle: '2026-12', ...t })));
  const ctx = { SR, $: () => node, clone: v => JSON.parse(JSON.stringify(v)), uid: () => 'new' + ++n, cidOf: () => 'cid' + ++n, stageIdx: s => ['pre', 'shoot', 'edit', 'design', 'post'].indexOf(s), itemType: i => /^reel/i.test(i) ? 'reels' : /^post/i.test(i) ? 'post' : 'general', addMonths: m => m, toast() {}, ask: async () => null, openOv() {}, closeOv() {}, closeMenu() {}, matchMedia: () => ({ matches: false }),
    GENERAL: { id: '' }, NOW: { ym: '2026-12', w: 3 }, canWrite: true, ui: { brand: 'all', owner: 'all', type: 'all', months: [], month: '2026-12' }, state: { tasks: Object.fromEntries(list.map(t => [t.id, t])), settings: { brands: [{ id: 'dc' }] }, template: { tasks: [] }, people: [] }, allTasks: () => list, siblings: t => list.filter(x => x.cid === t.cid && x.id !== t.id), specialist: () => 'me', document: { querySelectorAll: () => [] }, setTimeout };
  require('./in-use.js')(ctx); ctx.window = ctx; vm.createContext(ctx); vm.runInContext(code, ctx); vm.runInContext('drawEditor = () => {}', ctx);
  const get = js => JSON.parse(JSON.stringify(vm.runInContext(js, ctx) ?? null)); return { ctx, fresh: () => ctx.openTask(null), rows: () => get('ed.rows.map(r => [r.stage, r.month, r.week])'), open: preset => ctx.openTask(null, { preset }), edit: id => ctx.openTask(id), type: v => ctx.setType(v), row: () => get('curRow()'), dirty: () => get('isDirty()'), clear: () => get("setDay(curRow(), '')"), run: get };
}
const FRI = '2026-12-25', on = (id, o) => ({ id, stage: 'shoot', month: '2026-12', week: 3, workDate: FRI, days: 1.5, ...o });

test('a shoot added on a day that has one already: how long the day takes together is asked again', () => {
  const p = page([on('a')]); p.open({ day: FRI }); assert.deepEqual([p.row().stage, p.row().workDate, p.row().days], ['shoot', FRI, 0]); assert.equal(p.dirty(), false, 'nothing was typed yet, so closing asks nothing');
});
test('the first shoot of a day starts with the usual days, and so does one beside a shoot of others', () => { const p = page([on('a', { workDate: '2026-12-24' })]); p.open({ day: FRI }); assert.equal(p.row().days, SR.DEFAULT_DAYS.shoot); });
test('opening a shoot that is there already keeps its days', () => { const p = page([on('a'), on('b')]); p.edit('a'); assert.equal(p.row().days, 1.5); assert.equal(p.dirty(), false); });
test('the day stays when the type is changed, also over a type that has no day', () => {
  const p = page(); p.open({ day: FRI }); p.type('post'); assert.deepEqual([p.row().stage, p.row().workDate], ['design', FRI]); p.type('plan'); assert.deepEqual([p.row().stage, p.row().workDate, p.row().week], ['pre', '', 3]); p.type('reels'); assert.deepEqual([p.row().stage, p.row().workDate], ['shoot', FRI]);
});
test('a day that was taken out does not come back with another type', () => { const p = page(); p.open({ day: FRI }); p.clear(); p.type('post'); assert.equal(p.row().workDate, ''); });
test('changing to a shoot on a day that has one asks for the days too', () => { const p = page([on('a')]); p.open({ day: FRI, type: 'post' }); assert.equal(p.row().stage, 'design'); p.type('reels'); assert.deepEqual([p.row().stage, p.row().workDate, p.row().days], ['shoot', FRI, 0]); });

test('a shoot that was filmed and moves to another day: the days of the old day do not come along, those of a day that is there already count', () => {
  const shot = { shot: true, shotAt: '2026-12-25T08:00:00Z', days: 2 }, move = (p, d) => p.run(`setDay(curRow(), '${d}')`), p = page([on('a', shot), on('b', shot)]); p.edit('a'); move(p, '2026-12-24'); assert.equal(p.row().days, 0, 'asked again, or the 2 days would count twice'); move(p, FRI); assert.equal(p.row().days, 2);
  const q = page([on('a', { ...shot, days: 1, workDate: '2026-12-24' }), on('b', shot)]); q.edit('a'); move(q, FRI); assert.equal(q.row().days, 2); const r = page([on('a', shot)]); r.edit('a'); move(r, '2026-12-24'); assert.equal(r.row().days, 2, 'alone before and after: it keeps its own');
});

/* ---------- a whole new content ---------- */
const FLOW3 = [['shoot', '2026-12', 3], ['edit', '2026-12', 4], ['post', '2027-01', 1]];
test('Add task makes the whole content: every stage of its type, a week apart; the plus of a week or a day still makes one', () => {
  const p = page(); p.fresh(); assert.deepEqual(p.rows(), FLOW3); assert.equal(p.dirty(), false); p.type('post'); assert.deepEqual(p.rows().map(r => r[0]), ['design', 'post']); p.type('plan'); assert.deepEqual(p.rows(), [['pre', '2026-12', 3]]); p.type('reels'); assert.deepEqual(p.rows(), FLOW3);
  p.open({ week: 4, month: '2026-12' }); assert.deepEqual(p.rows(), [['shoot', '2026-12', 4]]); p.open({ stage: 'edit', week: 4, month: '2026-12' }); assert.deepEqual(p.rows(), [['edit', '2026-12', 4]]);
});
test('one stage instead of the whole content, and back', () => { const p = page(); p.fresh(); p.run('setFlow(false)'); assert.deepEqual(p.rows(), [FLOW3[0]]); p.run('setFlow(true)'); assert.deepEqual(p.rows(), FLOW3); });
test('the first stage moves: the ones after it follow, except where somebody chose the week', () => {
  const p = page(); p.fresh(); p.run("setWeek(ed.rows[0], '2026-12', 4), follow(ed.rows[0])"); assert.deepEqual(p.rows(), [['shoot', '2026-12', 4], ['edit', '2027-01', 1], ['post', '2027-01', 2]]);
  p.run("setWeek(ed.rows[1], '2027-01', 3), follow(ed.rows[1])"); p.run("setWeek(ed.rows[0], '2026-12', 3), follow(ed.rows[0])"); assert.deepEqual(p.rows(), [['shoot', '2026-12', 3], ['edit', '2027-01', 3], ['post', '2027-01', 1]]);
});
test('a type changed after something was written: what is there of the same stage stays', () => { const p = page(); p.fresh(); p.run("ed.rows[2].note = 'mine', 1"); p.type('post'); assert.equal(p.run('ed.rows[1].note'), 'mine'); });
test('too much for a week is said in numbers, and the buttons say what they do', async () => {
  const p = page([on('a', { days: 6 })]), said = []; p.ctx.ask = async (t, m, b) => { said.push(t, m, b.map(x => x.label)); return 'yes'; }; Object.assign(p.ctx, { capDays: () => 5, weekName: (m, w) => 'W' + w, SR });
  assert.equal(await p.ctx.willOvertime([], [SR.normTask(SR.newRow('edit', { id: 'x', month: '2026-12', week: 3, days: 6.5 }))]), true); assert.match(said[0], /W3 would be 1\.5 days over/); assert.match(said[1], /5 days available, 6\.5 days planned/); assert.deepEqual(JSON.parse(JSON.stringify(said[2])), ['Choose another week', 'Save anyway']);
});
test('without its first stage the line still goes on from what is left, and the day just chosen stays', () => {
  const p = page(); p.fresh(); p.run("dropRow(ed.rows[0].id), 1"); assert.deepEqual(p.rows().map(r => r[0]), ['edit', 'post']); p.run("setDay(ed.rows[0], '2026-12-22'), follow(ed.rows[0]), 1");
  assert.deepEqual(p.rows(), [['edit', '2026-12', 3], ['post', '2026-12', 4]]); assert.equal(p.run('ed.rows[0].workDate'), '2026-12-22');
});
test('a shoot that joins another one takes the stages after it along', () => { const p = page([on('a', { week: 4, workDate: '2026-12-29' })]); p.fresh(); p.run("joinShoot(ed.rows[0], 'a'), 1"); assert.deepEqual(p.rows(), [['shoot', '2026-12', 4], ['edit', '2027-01', 1], ['post', '2027-01', 2]]); });
test('who does it stays when the type changes, and from one stage back to all', () => {
  const p = page(), who = () => p.run('ed.rows.map(r => [r.stage, r.owner])'); p.ctx.ui.owner = 'outsource'; p.fresh(); p.type('post'); assert.deepEqual(who(), [['design', 'outsource'], ['post', 'personal']]); p.type('reels'); p.run('setFlow(false), 1'); p.run('setFlow(true), 1'); assert.deepEqual(who(), [['shoot', 'outsource'], ['edit', 'outsource'], ['post', 'personal']]);
});
test('Posting taken out of a new content takes its date along, and the button counts what will really be made', () => {
  const p = page(); p.fresh(); p.run("setPostDate('2026-12-30'), 1"); p.run("dropRow(ed.rows[2].id), 1"); assert.equal(p.run('ed.info.date'), ''); assert.equal(p.run('toMake()'), 2); p.run("setPostDate('2026-12-30'), 1"); assert.equal(p.run('toMake()'), 3, 'a posting date makes its card');
  const q = page(); q.fresh(); q.run("setPostDate('2026-12-30'), 1"); q.run('setFlow(false), 1'); assert.deepEqual([q.run('ed.info.date'), q.run('toMake()')], ['', 1]);
});

/* ---------- saved, then asked about the calendar ---------- */
function saving(tasks, o = {}) {
  const DR = require('../js/dash-rules.js');
  const p = page(tasks), did = [], all = p.ctx.allTasks(), offer = { label: 'Add to Calendar', ask: { title: 'Add the shoot to your calendar?', msg: 'The shoot is on Fri 25 Dec.' }, run: () => did.push('calendar') }; p.ctx.document.querySelector = () => o.other ? {} : null; p.ctx.$().querySelector = () => ({ scrollTop: 0, focus() {}, scrollIntoView() {} });
  Object.assign(p.ctx, { DashRules: DR, Batch: { say: (m, on2) => `${m.n} of ${m.month} ${on2 ? 'planned' : 'back'}`, offer: id => 'check ' + id }, capDays: () => 5, stageOf: s => ({ name: s, short: s }), weekName: (m, w) => 'W' + w, toast: m => did.push(m), openOv: id => did.push('open ' + id), ask: async (t, m, b) => { did.push([t, m, ...b.map(x => x.label)]); return o.yes ? 'yes' : null; }, Invite: { news: async () => {}, tip: () => 'tip' in o ? o.tip : offer },
    Moves: { mark: () => 1, undoToast: (m, ms, e, t) => did.push('undo ' + m + (t === null ? '' : typeof t === 'string' ? ' ' + t : ' with offer')) }, commit: async (l, writes) => { if (o.fail) return false; writes.forEach(w => { const t = SR.normTask(w), at = all.findIndex(x => x.id === w.id); if (at < 0) all.push(t); else all[at] = t; p.ctx.state.tasks[w.id] = t; }); return true; } });
  return { ...p, did, all, save: () => p.ctx.saveEditor(), hello: (title = 'Hello') => { p.fresh(); p.run(`ed.info.title = '${title}', setDay(ed.rows[0], '${FRI}'), 1`); did.length = 0; } };
}
const QUESTION = how => ['Add the shoot to your calendar?', how + ' The shoot is on Fri 25 Dec.', 'Not now', 'Add to Calendar'];
test('Create: the content is made, then the question; yes opens the calendar', async () => { const p = saving([], { yes: true }); p.hello(); await p.save(); assert.deepEqual(p.all.map(t => t.stage).sort(), ['edit', 'post', 'shoot']); assert.deepEqual(p.did, [QUESTION('Hello is created.'), 'calendar']); assert.equal(p.run('ed'), null); });
test('Not now: only the message with Undo is left, and it does not ask again', async () => { const p = saving([]); p.hello(); await p.save(); assert.equal(p.all.length, 3); assert.deepEqual(p.did, [QUESTION('Hello is created.'), 'undo Added · Hello']); });
test('Save asks in the same way', async () => { const p = saving([on('a')], { yes: true }); p.edit('a'); p.run("setDay(curRow(), '2026-12-24'), 1"); p.did.length = 0; await p.save(); assert.deepEqual(p.did, [QUESTION('a is saved.'), 'calendar']); });
test('no question when there is nothing to put in, when it was not saved, or over another window', async () => {
  let p = saving([], { tip: null }); p.hello(); await p.save(); assert.deepEqual(p.did, ['undo Added · Hello with offer']); p = saving([], { tip: { label: 'Delete event', run() {} } }); p.hello(); await p.save(); assert.deepEqual(p.did, ['undo Added · Hello with offer']);
  p = saving([]); p.hello(''); await p.save(); assert.deepEqual(p.did, ['Fill in the Topic']); assert.equal(p.all.length, 0);
  p = saving([], { fail: true }); p.hello(); await p.save(); assert.deepEqual(p.did, ['open #taskOv'], 'the editor is back with everything in it'); p = saving([], { other: true }); p.hello(); await p.save(); assert.deepEqual(p.did, ['undo Added · Hello with offer']);
});

/* ---------- a topic that is there already ---------- */
test('a topic that another content has is said while it is typed, whatever the project, and however it is written', () => {
  const p = page([on('a', { title: "Dec - Reels - Hana's Sofa" }), on('b', { title: 'Other' })]), same = t => p.run(`ed.info.title = ${JSON.stringify(t)}, sameTopic().map(t => t.id)`); p.fresh();
  for (const t of ["Hana's Sofa", "  hana's  SOFA ", 'Hana\u2019s sofa', "Jan - Reels - Hana's sofa"]) assert.deepEqual(same(t), ['a'], t); for (const t of ['', '  ', 'Hana', "Hana's Sofa 2"]) assert.deepEqual(same(t), [], t);
});
test('its own other stages are not another content, and one content counts once', () => {
  const p = page([on('a', { cid: 'c1', title: 'Sofa' }), { id: 'a2', stage: 'edit', cid: 'c1', title: 'Sofa', month: '2026-12', week: 4 }, on('b', { cid: 'c2', title: 'Chair' })]); p.edit('b'); assert.deepEqual(p.run("ed.info.title = 'sofa', sameTopic().map(t => t.id)"), ['a']); p.edit('a'); assert.deepEqual(p.run('sameTopic()'), []);
});
test('two that share a topic already are left alone until the topic is changed; a copy is told at once', () => {
  const p = page([on('a', { title: 'Sofa' }), on('b', { title: 'Sofa' }), on('c', { title: 'Chair' })]); p.edit('a'); assert.deepEqual(p.run('sameTopic()'), []); assert.deepEqual(p.run("ed.info.title = 'chair', sameTopic().map(t => t.id)"), ['c']); assert.deepEqual(p.run("ed.info.title = 'Sofa ', sameTopic()"), []);
  p.ctx.duplicateTask('c', true); assert.deepEqual(p.run('sameTopic().map(t => t.id)'), ['c']);
});

/* ---------- the topic is typed in the title ---------- */
test('the title of the editor is where the topic is typed, and there is no second place for it', () => {
  const p = page([on('a', { title: 'Sofa <1>' })]), esc = v => String(v ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); Object.assign(p.ctx, { esc, metaLine: () => 'meta', brandOf: () => ({ id: 'dc', name: 'DC' }), ALLB: { id: 'all' }, addMonths: m => m, monthOpts: () => '', opt: () => '' });
  p.edit('a'); const box = p.run('titleBox()'); assert.match(box, /<textarea id="eTitle" data-i="title"[^>]*>Sofa &lt;1&gt;<\/textarea>/); assert.match(box, /data-t="Sofa &lt;1&gt;"/, 'the box is as high as the words'); assert.match(box, /aria-label="Topic"/); assert.doesNotMatch(p.run('infoHtml()'), /Topic|eTitle/);
  p.fresh(); assert.match(p.run('titleBox()'), /placeholder="Type the topic here"[^>]*><\/textarea>/); p.ctx.canWrite = false; p.edit('a'); assert.equal(p.run('titleBox()'), 'Sofa &lt;1&gt;', 'only to read');
});
test('a task that is no Reels or Post: its own name is typed there, a fixed name is only shown', () => {
  const p = page(); Object.assign(p.ctx, { esc: v => String(v), metaLine: () => '' }); p.fresh(); p.type('other'); assert.match(p.run('titleBox()'), /id="eItem" data-i="item"[^>]*placeholder="Name of the task"/); p.type('plan'); assert.match(p.run('titleBox()'), /id="eTitle" data-i="title"[^>]*aria-label="Name"[^>]*placeholder="Content Planning"[^>]*>Content Planning<\/textarea>/);
});
test('Content Drafting can have a name of its own and stays what it is; emptied, it has its first name again', () => {
  const p = page([{ id: 'd', stage: 'pre', item: 'Content Drafting', title: '', month: '2026-12', week: 4, cycle: '2027-01' }]); Object.assign(p.ctx, { esc: v => String(v), metaLine: () => '' }); p.edit('d'); const type = v => p.run(`typeName(${JSON.stringify(v)}), 1`), shown = () => p.run('titleBox()').match(/>([^<]*)<\/textarea>/)[1];
  type('Launch ideas'); assert.equal(shown(), 'Launch ideas'); assert.deepEqual(p.run("SR.planSave(ed, allTasks(), { uid, brands: ['dc'] }).writes").map(t => [t.title, t.item]), [['Launch ideas', 'Content Drafting']]);
  type(''); assert.equal(shown(), '', 'it can be emptied to type another'); type('Content Drafting'); assert.equal(p.run('ed.info.title'), ''); assert.equal(p.dirty(), false); assert.deepEqual(p.run('sameTopic()'), []);
});
test('a new Content Planning or Drafting in the last two weeks of a month belongs to the next batch, until somebody picks one', () => {
  const p = page(); p.ctx.DashRules = require('../js/dash-rules.js'); p.fresh(); const first = p.run('ed.info.cycle'); p.run("Object.assign(ed.rows[0], { month: '2026-12', week: 4 }), 1"); p.type('draft'); p.run('autoBatch(), 1'); assert.equal(p.run('ed.info.cycle'), '2027-01'); p.run("ed.rows[0].week = 1, autoBatch(), 1"); assert.equal(p.run('ed.info.cycle'), '2026-12');
  p.type('reels'); p.run('autoBatch(), 1'); assert.equal(p.run('ed.info.cycle'), first); p.type('draft'); p.run("ed.ownBatch = true, ed.info.cycle = '2027-03', autoBatch(), 1"); assert.equal(p.run('ed.info.cycle'), '2027-03');
});
test('a line break in a name becomes a space', () => { const p = page(); assert.equal(p.run("oneLine('Sofa\\r\\n  guide\\n')"), 'Sofa guide '); assert.equal(p.run("oneLine('Sofa  guide ')"), 'Sofa  guide '); });



/* ---------- Plan, Status and Format ---------- */
const NAMES = "const STAGES = [['pre', 'Pre-prod'], ['shoot', 'Shoot'], ['edit', 'Edit'], ['design', 'Design'], ['post', 'Post']].map(([id, short]) => ({ id, short, name: short })), ICON = { check: 'V' }, Look = { icon: s => '<' + s + '>' }, esc = String, assetInfo = () => null, stampText = s => s ? 'at ' + s.slice(0, 10) : ''; 1";
const whole = (o = {}) => ['shoot', 'edit', 'post'].map((stage, i) => ({ id: 's' + i, cid: 'c1', stage, month: '2026-12', week: 1 + i, title: 'Sofa', ...o }));
test('the first circle of a Reels or a Post is Plan: one press says it is planned, one more takes it back, and it is saved with the rest', () => {
  const p = page(whole()); p.run(NAMES); p.edit('s1'); assert.equal(p.run('statusNow()'), 'none'); assert.match(p.run('tabsHtml()'), /data-e="plan"[^>]*aria-pressed="false"[^>]*><i><pre><\/i>Plan<\/button>/); assert.doesNotMatch(p.run('tabsHtml()'), /Pre-prod/);
  p.run('pressPlan(), 1'); assert.equal(p.run('statusNow()'), 'planned'); assert.equal(p.dirty(), true); assert.match(p.run('tabsHtml()'), /class="ok"[^>]*data-e="plan"[^>]*aria-pressed="true"[^>]*><i>V</); const w = p.run("SR.planSave(ed, allTasks(), { uid, brands: ['dc'] }).writes"); assert.deepEqual(w.map(t => [t.id, t.phase, !!t.plannedAt]), [['s0', 'planned', true], ['s1', 'planned', true], ['s2', 'planned', true]]);
  p.run('pressPlan(), 1'); assert.equal(p.dirty(), false); assert.match(p.run('tabsHtml()'), /class=""[^>]*data-e="plan"/, 'an empty class, or the page would leave the old one on');
});
test('a step that is done says it was planned: Plan is lit, and pressing it only says why', () => {
  const p = page(whole()), said = []; p.ctx.toast = m => said.push(m); p.run(NAMES); p.edit('s0'); p.run('ed.rows[0].shot = true, 1'); assert.equal(p.run('statusNow()'), 'going'); assert.match(p.run('tabsHtml()'), /class="ok"[^>]*data-e="plan"/); p.run('pressPlan(), 1'); assert.equal(p.run('ed.info.phase'), ''); assert.match(said[0], /done already/);
});
test('one card that knows it is planned is enough, and other tasks keep their Pre-prod', () => {
  const l = whole(); l[1].phase = 'planned'; const p = page(l); p.edit('s0'); assert.equal(p.run('statusNow()'), 'planned'); const q = page([{ id: 'k', stage: 'pre', item: 'Content Planning', month: '2026-12', week: 3 }]); q.run(NAMES); q.edit('k'); assert.match(q.run('tabsHtml()'), /Pre-prod/); assert.doesNotMatch(q.run('tabsHtml()'), /data-e="plan"/);
});
test('planned was said in Notion while the Pre-production card is still open: it can be taken back here', () => {
  const p = page([...whole({ phase: 'planned' }), { id: 'k', cid: 'c1', stage: 'pre', month: '2026-12', week: 1, title: 'Sofa' }]); p.run(NAMES); p.edit('s0'); assert.match(p.run('tabsHtml()'), /class="ok"[^>]*data-e="plan"/); assert.match(p.run('tabsHtml()'), /Pre-prod/); p.run('pressPlan(), 1'); assert.equal(p.run('statusNow()'), 'none');
});
test('a posting that is neither Reels nor Post can be planned too, as on the dashboard', () => { const p = page([{ id: 'g', cid: 'g', stage: 'post', item: 'Festive greeting', month: '2026-12', week: 3 }]); p.run(NAMES); p.edit('g'); assert.equal(p.run('hasStatus()'), true); assert.match(p.run('tabsHtml()'), /data-e="plan"/); });
const TWO = (o = {}) => ['design', 'post'].map((stage, i) => ({ id: 'd' + i, cid: 'c1', stage, item: 'Post', month: '2026-12', week: 3 + i, title: 'Sofa', ...o })), press = (p, v) => p.run(`pressStep(curRow(), '${v}'), 1`), steps = p => p.run('stepWords(curRow()).map(x => x[1])');
test('one step to produce: it can be under way, or the content would never be Producing', () => {
  const p = page(TWO({ phase: 'planned', plannedAt: '2026-12-20T00:00:00Z' })); p.edit('d0'); assert.deepEqual(steps(p), ['To do', 'Doing', 'Done']); assert.deepEqual([p.run('stepNow(curRow())'), p.run('statusNow()')], [0, 'planned']);
  press(p, 2); assert.deepEqual([p.run('stepNow(curRow())'), p.run('statusNow()'), p.run('ed.info.plannedAt')], [2, 'going', '2026-12-20T00:00:00Z']); assert.deepEqual(p.run("SR.planSave(ed, allTasks(), { uid, brands: ['dc'] }).writes.map(t => t.phase)"), ['producing', 'producing']);
  press(p, 1); assert.deepEqual([p.run('stepNow(curRow())'), p.run('statusNow()')], [1, 'ready']); press(p, 2); assert.deepEqual([p.run('stepNow(curRow())'), p.run('statusNow()'), p.run('SR.stageDone(curRow())')], [2, 'going', false]); press(p, 0); assert.equal(p.run('statusNow()'), 'planned'); assert.equal(p.dirty(), false);
});
test('under way and taken back: planned if somebody said so, or if it was under way when it was opened', () => {
  const p = page(TWO()); p.edit('d0'); press(p, 2); assert.equal(p.run('statusNow()'), 'going'); press(p, 0); assert.equal(p.run('statusNow()'), 'none'); assert.equal(p.dirty(), false); const q = page(TWO({ phase: 'producing', plannedAt: '2026-12-20T00:00:00Z' })); q.edit('d0'); assert.equal(q.run('stepNow(curRow())'), 2, 'also when it was said in Notion'); press(q, 0); assert.equal(q.run('statusNow()'), 'planned');
});
test('two steps to produce: the first one done is Producing already, so there is nothing more to press; nor on Posting', () => {
  const p = page(whole()); p.edit('s0'); assert.deepEqual(steps(p), ['To do', 'Shot']); p.edit('s1'); assert.deepEqual(steps(p), ['To do', 'Done']); const q = page(TWO()); q.edit('d1'); assert.deepEqual(steps(q), ['To do', 'Done']);
});
test('Format holds formats only; Content Planning and the like are a Task, one press away', () => {
  const p = page(whole({ item: 'Post 3', format: SR.SINGLE })); Object.assign(p.ctx, { esc: String, monthOpts: () => '', GENERAL: { id: 'general', name: 'General' }, ALLB: { id: 'all', name: 'All' }, brandOf: id => ({ id, name: id }) }); p.edit('s0'); const has = () => [...p.run('infoHtml()').matchAll(/>([^<]*)<\/option>/g)].map(m => m[1]).filter(x => /Reels|Static|Content|Other/.test(x));
  assert.deepEqual(has(), SR.FORMATS); assert.match(p.run('infoHtml()'), />Format</); p.run("pressKind('content'), 1"); assert.equal(p.run('typeKey()'), 'single', 'it is one already'); p.run("pressKind('task'), 1"); assert.equal(p.run('ed.type'), 'plan'); assert.deepEqual(has(), ['Content Planning', 'Content Drafting', 'Other']); assert.doesNotMatch(p.run('infoHtml()'), />Format</);
  p.type('draft'); p.run("pressKind('content'), 1"); assert.equal(p.run('typeKey()'), 'single', 'back to what it was'); p.run("pressKind('task'), 1"); assert.equal(p.run('ed.type'), 'draft'); const q = page([{ id: 'k', stage: 'pre', item: 'Content Planning', month: '2026-12', week: 3 }]); q.edit('k'); q.run("pressKind('content'), 1"); assert.equal(q.run('typeKey()'), 'reels');
});
test('a copy is not planned yet, and keeps its Format', () => { const p = page(whole({ phase: 'planned', plannedAt: '2026-12-01T00:00:00Z', item: 'Post', format: SR.SINGLE })); p.edit('s0'); p.run('startCopy(ed.info, ed.rows, "s0"), 1'); assert.deepEqual(p.run('[ed.info.phase, ed.info.plannedAt, ed.info.format, statusNow()]'), ['', '', SR.SINGLE, 'none']); });
test('Format has the names of Notion; the short word on the cards stays, and going from one Post to the other changes nothing else', () => {
  const p = page(whole({ item: 'Post 3' })); assert.deepEqual(p.run('TYPES.slice(0, 3).map(x => x[1])'), SR.FORMATS); p.edit('s0'); assert.equal(p.run('typeKey()'), 'post'); p.type('single'); assert.deepEqual(p.run('[ed.type, typeKey(), ed.info.item, ed.info.format, ed.rows.length]'), ['post', 'single', 'Post 3', SR.SINGLE, 3]); p.type('reels'); assert.deepEqual(p.run('[typeKey(), ed.info.item, ed.info.format]'), ['reels', 'Reels', '']);
  const q = page(); q.ctx.ui.type = 'single'; q.fresh(); assert.deepEqual(q.run('[ed.type, ed.info.item, ed.info.format, ed.rows.map(r => r.stage)]'), ['post', 'Post', SR.SINGLE, ['design', 'post']]);
});
test('Content Drafting saved as done plans its batch, and the message offers to look through it; taken back, they go back', async () => {
  const p = saving([{ id: 'd', stage: 'pre', item: 'Content Drafting', title: '', month: '2027-01', week: 1, cycle: '2027-01' }, { id: 'x', stage: 'post', month: '2027-01', week: 2, cycle: '2027-01' }]), phase = () => p.all.find(t => t.id === 'x').phase;
  p.edit('d'); p.did.length = 0; p.run("pressStep(curRow(), '1'), 1"); await p.save(); assert.equal(phase(), 'planned'); assert.deepEqual(p.did, ['undo 1 of 2027-01 planned check d']); p.edit('d'); p.did.length = 0; p.run("pressStep(curRow(), '0'), 1"); await p.save(); assert.equal(phase(), ''); assert.deepEqual(p.did, ['undo 1 of 2027-01 back']);
});

/* ---------- the PIC of a content ---------- */
const ANN = '1a1a1a1a-0000-4000-8000-000000000001', BEN = '1a1a1a1a-0000-4000-8000-000000000002';
const team = (tasks, who = ANN) => { const p = page(tasks); p.ctx.Profile = { person: () => who }; p.ctx.state.people = [{ id: ANN, name: 'Ann', uses: 2 }, { id: BEN, name: 'Ben', uses: 1 }]; p.ctx.personName = k => SR.personName(p.ctx.state.people, k); p.ctx.esc = String; return p; };
test('a new content belongs to whoever makes it; somebody Notion does not know leaves it to the Specialist', () => {
  const p = team(); p.fresh(); assert.equal(p.run('ed.info.lead'), ANN); assert.equal(p.run('selfOf(curRow())'), ANN);
  const q = team([], ''); q.fresh(); assert.equal(q.run('ed.info.lead'), ''); assert.equal(q.run('selfOf(curRow())'), 'me');
});
test('an open content shows the PIC of its open cards, and a done card keeps its own name', () => {
  const p = team([on('a', { cid: 'x', lead: BEN, shot: true, shotAt: '2026-12-25T08:00:00Z' }), { id: 'e', cid: 'x', stage: 'edit', month: '2026-12', week: 4, lead: ANN }], BEN); p.edit('e');
  assert.equal(p.run('ed.info.lead'), ANN); assert.deepEqual(p.run('ed.rows.map(selfOf)'), [BEN, ANN]);
  p.run("ed.info.lead = '" + BEN + "'"); assert.deepEqual(p.run('ed.rows.map(selfOf)'), [BEN, BEN], 'the open card follows the PIC chosen in the editor');
});
test('the form of the content has a row PIC after Posting Date with the people of Notion', () => {
  const p = team([{ id: 'e', cid: 'x', stage: 'edit', month: '2026-12', week: 4, lead: BEN }]); p.edit('e'); const h = p.run('ownerLine()'); assert.match(bare(code), /'Posting Date', i\.date\), 'eDate'\) \+ ownerLine\(\)/);
  assert.match(h, /<select id="eLead" data-i="lead"[^>]*>[\s\S]*<option value="1a1a1a1a-0000-4000-8000-000000000002" selected>Ben<\/option>[\s\S]*Ann/); assert.doesNotMatch(h, /id="eLead"[^>]*disabled/);
});
test('the PIC cannot be changed once every card is done: it is the name it was done under', () => {
  const p = team([{ id: 'e', cid: 'x', stage: 'edit', month: '2026-12', week: 4, lead: BEN, done: true, doneAt: '2026-12-25T08:00:00Z' }]); p.edit('e'); assert.match(p.run('ownerLine()'), /id="eLead"[^>]*disabled/);
});
test('a content without a PIC shows the Specialist, and stays without one until somebody picks', () => {
  const p = team([{ id: 'e', cid: 'x', stage: 'edit', month: '2026-12', week: 4 }]); p.ctx.specialist = () => BEN; p.edit('e');
  assert.match(p.run('ownerLine()'), /<option value="1a1a1a1a-0000-4000-8000-000000000002" selected>Ben/); assert.equal(p.run('ed.info.lead'), ''); assert.equal(p.dirty(), false);
});
test('the words under the people of a step name the PIC of the content, not the Specialist', () => { assert.match(code, /`\$\{esc\(personName\(selfOf\(r\)\)\)\} takes part/); assert.doesNotMatch(code, /specialistName\(\)\)\} takes part/); });
test('a copy belongs to whoever copies it', () => {
  const p = team([{ id: 'e', cid: 'x', stage: 'edit', month: '2026-12', week: 4, lead: BEN }]); p.run("duplicateTask('e')"); assert.equal(p.run('ed.info.lead'), ANN);
});

/* ---------- a sample of the tutorial ---------- */
test('a sample of the tutorial is drawn like any other, and Save, Delete and Duplicate do nothing with it', async () => {
  const make = async (practice, isNew) => { const p = saving([on('a')], { yes: true }), l = p.run("[SR.newRow('shoot', { id: 's1', month: '2026-12', week: 3, workDate: '" + (practice ? FRI : '2026-12-24') + "' }), SR.newRow('edit', { id: 's2', month: '2026-12', week: 4 })]"), was = JSON.stringify(p.ctx.state.tasks); p.ctx.askDelete = async () => 'all'; p.ctx.Notion = { fate: () => '' }; let gone = 0; p.ctx.removeTasks = async () => { gone++; };
    p.ctx.startEditor({ practice, isNew, cid: 'tutorial', info: { item: 'Reels', brand: 'Demo', title: 'Sample', cycle: '2026-12', date: '', phase: '', plannedAt: '', format: '', lead: '' }, rows: l }); p.did.length = 0; const mates = p.run('crewNow(ed.rows[0]).length'), saved = p.run('isSaved(ed.rows[0])'); if (practice) await p.ctx.duplicateEditor(); const still = p.run('ed.cid'); if (!isNew) await p.ctx.deleteEditor(); await p.save(); return { p, gone, mates, saved, still, touched: was !== JSON.stringify(p.ctx.state.tasks) || p.all.length !== 1, open: p.run('!!ed') }; };
  for (const isNew of [true, false]) { const x = await make(true, isNew); assert.deepEqual([x.touched, x.gone, x.mates, x.saved, x.still, x.open, x.p.did.length], [false, 0, 0, !isNew, 'tutorial', true, 0]); }
  assert.equal((await make(false, true)).touched, true, 'the same thing without the mark is saved: the test would notice');
});
test('a sample closes without asking about changes', async () => { const p = saving([]); p.ctx.startEditor({ practice: true, isNew: true, cid: 't', info: { item: 'Reels', brand: '', title: '', cycle: '2026-12', date: '' }, rows: [SR.newRow('edit', { id: 'x', month: '2026-12', week: 3 })] }); p.run("ed.info.title = 'typed', 1"); p.did.length = 0; await p.ctx.closeEditor(); assert.deepEqual([p.run('ed'), p.did.length], [null, 0]); });

/* ---------- one more shoot for the same content ---------- */
const reel = (o = {}) => [{ id: 'a', cid: 'c1', stage: 'shoot', month: '2026-12', week: 2, workDate: '2026-12-15', shot: true, shotAt: '2026-12-15T09:00:00Z', done: true, doneAt: '2026-12-16T09:00:00Z', days: 1, owner: 'personal', people: ['me', 'x'], note: 'first', ...o }, { id: 'e', cid: 'c1', stage: 'edit', month: '2026-12', week: 3 }, { id: 'p', cid: 'c1', stage: 'post', month: '2026-12', week: 4 }];
test('Add another shoot: a second card of the same content, this week, for the same people, with a day of its own to choose', () => {
  const p = page(reel()), said = []; p.ctx.toast = m => said.push(m); p.edit('a'); p.run('addShoot(), 1'); const r = p.row(); assert.deepEqual([r.stage, r.month, r.week, r.workDate, r.shot, r.done, r.note, r.days, r.people], ['shoot', '2026-12', 3, '', false, false, '', .5, ['me', 'x']]);
  assert.deepEqual(p.rows().map(x => x[0]), ['shoot', 'shoot', 'edit', 'post']); assert.equal(said.length, 0); const w = p.run("SR.planSave(ed, allTasks(), { uid, brands: [] })"); assert.deepEqual(w.writes.map(t => [t.cid, t.stage, t.title]), [['c1', 'shoot', 'a']]); assert.deepEqual(w.dels, []);
});
test('the first one is still open: it stays open, and it is said that what was filmed can be ticked', () => { const p = page(reel({ shot: false, done: false })), said = []; p.ctx.toast = m => said.push(m); p.edit('a'); p.run('addShoot(), 1'); assert.match(said[0], /Press Shot on the first one/); assert.equal(p.run("ed.rows.find(r => r.id === 'a').shot"), false); });
test('a shoot planned for later: the next one is not put before it', () => { const p = page(reel({ shot: false, done: false, week: 4, workDate: '2026-12-29' })); p.edit('a'); p.run('addShoot(), 1'); assert.equal(p.row().week, 4); });
test('the button is on a shoot that is saved, and nowhere else', () => {
  const p = page(reel()); p.edit('a'); assert.match(p.run('againHtml(curRow())'), /data-e="reshoot"/); p.edit('e'); assert.doesNotMatch(p.run('againHtml(curRow())'), /data-e="reshoot"/); p.fresh(); assert.doesNotMatch(p.run('againHtml(curRow())'), /data-e="reshoot"/);
});
test('each shoot keeps its own days while going from one to the other', () => {
  const p = page([...reel({ shot: false, done: false }), { id: 'b', cid: 'c1', stage: 'shoot', month: '2026-12', week: 3, workDate: FRI, days: 2 }, on('other', { cid: 'c9', days: 3 })]); p.edit('a'); p.run("showRow('b'), 1"); assert.equal(p.run('ed.shootId'), 'b'); p.run("setDay(curRow(), '2026-12-24'), 1"); assert.equal(p.row().days, 0, 'it left a day that was shared'); p.run("showRow('a'), 1"); p.run("setDay(curRow(), '2026-12-16'), 1"); assert.equal(p.row().days, 1);
});
test('same-day shoots picked for one shoot and not saved: the other one waits', () => { const p = page([...reel(), { id: 'b', cid: 'c1', stage: 'shoot', month: '2026-12', week: 3, workDate: FRI }]), said = []; p.ctx.toast = m => said.push(m); p.edit('b'); p.run("ed.picked = ['z'], 1"); p.run("showRow('a'), 1"); assert.equal(p.row().id, 'b'); assert.match(said[0], /Save first/); });
test('a copy of the whole content has one shoot, whatever happened to the first', () => { const p = page([...reel(), { id: 'b', cid: 'c1', stage: 'shoot', month: '2026-12', week: 3 }]); p.run("duplicateTask('e', false), 1"); assert.deepEqual(p.rows().map(x => x[0]), ['shoot', 'edit', 'post']); });
test('a shoot after the steps that may need it says so, with a way to each; an ordinary content says nothing', () => {
  const p = page([...reel(), { id: 'b', cid: 'c1', stage: 'shoot', month: '2027-01', week: 2, workDate: '2027-01-13' }]); p.ctx.stageOf = s => ({ short: s }); p.ctx.esc = String; p.edit('b'); const h = p.run('aheadHtml(curRow())'); assert.match(h, /edit and post are planned before this shoot/); assert.deepEqual([...h.matchAll(/data-row="(\w+)"/g)].map(m => m[1]), ['e', 'p']);
  const one = page(reel({ shot: false, done: false, week: 4, workDate: '2026-12-30' })); one.edit('a'); assert.equal(one.run('aheadHtml(curRow())'), '');
});
test('one hand-over for both, from the moment the second shoot is added: before it is saved as well', () => {
  const l = reel({ shot: false, done: false, week: 3, workDate: '2026-12-22' }).map(t => t.id === 'e' ? { ...t, month: '2027-01', week: 3 } : t), p = page(l); p.ctx.assetInfo = (s, o) => SR.assetDue(s, o, { lead: 1, workDays: 5, today: '2026-12-22' }); p.edit('a'); assert.equal(p.run('hasAssets(ed.rows[0])'), true); p.run('addShoot(), 1');
  assert.deepEqual(p.run("ed.rows.filter(r => r.stage === 'shoot').map(r => hasAssets(r))"), [false, true]);
});
