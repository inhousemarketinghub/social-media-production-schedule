/* The dashboard as the page draws it. Run with stand-ins for the page. 2026-12-23 is a Wednesday in W3, the second-to-last week of December. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), CR = require('../js/calendar-rules.js'), DR = require('../js/dash-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/dash.js'), 'utf8');

let n = 0;
const T = (cid, stage, o = {}) => SR.normTask({ id: 't' + ++n, cid, month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: cid, owner: 'personal', days: 1, cycle: '2026-12', done: false, shot: false, ...o });
const DONE = { done: true, shot: true }, BRANDS = [{ id: 'dc', name: 'Dream Crafter' }, { id: '2990', name: "2990's" }];
function page(tasks, o = {}) {
  const on = {}, kept = new Map(o.kept || []), did = [], at = {}, names = { pre: 'Pre-production', shoot: 'Shooting', edit: 'Editing', design: 'Designing', post: 'Posting' };
  const ctx = { ScheduleRules: SR, CalendarRules: CR, DashRules: DR, SR, today: () => o.today || '2026-12-23', nowWeek: () => SR.weekOf(o.today || '2026-12-23'), allTasks: () => tasks, state: { settings: { brands: BRANDS, ...o.settings } }, canWrite: o.canWrite !== false,
    esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), nameOf: t => t.title || t.item, logoHtml: b => `[${b.id}]`, brandOf: id => ({ id }), stageOf: id => ({ name: names[id], short: names[id].slice(0, 4) }), weekName: (m, w) => 'W' + w, Sea: { html: () => '' },
    tickHtml: (what, on2, label) => `[tick ${label}]`, render: () => did.push('render'), setTick: (l, what, v) => did.push(['tick', ...l.map(t => t.id), v]), commitMeta: async (label, key, v) => { did.push([label, key, v]); return o.saves !== false; }, Template: { askMonth: (b, m) => did.push(['ask', m]) },
    assetOpt: () => ({ lead: 1, workDays: 5, today: o.today || '2026-12-23' }), setTimeout: f => f(), matchMedia: () => ({ matches: !!o.phone }), localStorage: { getItem: k => { if (o.shy) throw new Error('private'); return kept.get(k) ?? null; }, setItem: (k, v) => { if (o.shy) throw new Error('private'); kept.set(k, v); } }, document: { get activeElement() { return ctx.document.body; }, body: {}, querySelector: () => ({ addEventListener: (k, f) => { on[k] = f; }, contains: () => false, querySelector: s => ({ focus: () => { at.focus = s; } }), querySelectorAll: () => [] }) } };
  require('./in-use.js')(ctx); ctx.window = ctx; vm.runInNewContext(code, ctx); const pressRow = b => on.click({ target: { closest: s => s === '[data-o]' ? { dataset: { o: 'row', b } } : null } }), press = what => on.click({ target: { closest: s => s === '[data-o]' ? { dataset: { o: what } } : null } });
  return { state: s => on.click({ target: { closest: q => q === '[data-o]' ? { dataset: { o: 'state', s } } : null } }), pressRow, html: () => ctx.Dash.html(), did, at, kept, press, plan: (b, v) => on.change({ target: { dataset: { plan: b }, checked: v, closest: () => null } }) };
}
const inOrder = (html, ...bits) => bits.reduce((at, b) => { const i = html.indexOf(b, at); assert.ok(i >= 0, `${b} in its place: ${html}`); return i + b.length; }, 0);
const plain = v => JSON.parse(JSON.stringify(v));

const month = () => [T('Out', 'post', DONE), T('Ready', 'edit', DONE), T('Ready', 'post'), T('Half', 'shoot', DONE), T('Half', 'edit'), T('Half', 'post', { week: 4 }), T('New', 'edit', { week: 4 }), T('New', 'post', { week: 4 }), T('Other', 'post', { brand: '2990', date: '2026-12-21' })];
test('the number, what is left, and what is late', () => { const h = page(month()).html(); inOrder(h, '<b>1</b>', 'of 5 posted in December', 'All projects.', '4 to go until Sun 3 Jan', '1 posting late'); });
test('the five numbers and the blocks go from planning to posted, one row per project', () => {
  const h = page(month()).html(); inOrder(h, '<b>2</b>', 'Planning<', '<b>0</b>', 'Done Planning<', '<b>1</b>', 'Producing<', '<b>1</b>', 'Done Production<', '<b>1</b>', 'Posted<', 'Dream Crafter', '1 of 4', 's-none', '>New<', 's-going', '>Half<', 's-ready', '>Ready<', 's-posted', '>Out<', "2990's", '0 of 1', '>Other<');
  assert.match(h, /aria-label="Half, Producing"/); assert.match(h, /data-c="Half"[^>]*role="group"/);
});
test('nothing late, everything out, nothing to post, and no schedule yet', () => {
  assert.match(page([T('A', 'post')]).html(), /Nothing late/); assert.match(page([T('A', 'post', DONE)]).html(), /Everything is out/); assert.match(page([T('A', 'edit')]).html(), /<b>0<\/b><span>to post in December/); assert.equal(page([]).html(), '');
});
test('a name cannot bring its own markup', () => { const h = page([T('<img src=x>"', 'edit', { workDate: '2026-12-21' }), T('<img src=x>"', 'post')]).html(); assert.doesNotMatch(h, /<img/); assert.doesNotMatch(h, /aria-label="<|x>"/); });

const late = k => Array.from({ length: k }, (_, i) => T('L' + i, 'edit', { workDate: '2026-12-2' + (i % 2) }));
test('needs attention: what, and why', () => {
  const p = page([T('A', 'edit', { workDate: '2026-12-22' }), T('B', 'design', { week: 2 }), T('C', 'edit'), T('C', 'post', { date: '2026-12-24' }), T('D', 'edit'), T('D', 'post')]); p.press('more');
  inOrder(p.html(), 'Needs attention<small class="bad">4</small>', 'Overdue<small>2</small>', '[tick Designing done]', 'B', 'Designing was due in W2', 'A', 'Editing was due Tue 22 Dec', 'At risk<small>2</small>', 'C', 'Posts Thu 24 Dec, editing is not done', 'D', 'Posts this week, editing is not done');
  assert.match(page([T('C', 'edit'), T('C', 'post', { date: '2026-12-23' })]).html(), /Needs attention<small class="">1<\/small>[\s\S]*Posts today, editing is not done/);
});
test('one card: what needs a hand and what is settled are its last line; only a reminder that asks for something stands by itself', () => {
  const done = page(month(), { settings: { planned: { '2027-01': ['dc', '2990'] } } }), h = done.html(), n = k => (k.match(/<section/g) || []).length; assert.equal(n(h), 1); inOrder(h, '<section', '>Other<', 'class="of"', 'Needs attention', 'January is planned', '</section>');
  const ask = page(month()).html(); assert.equal(n(ask), 2); inOrder(ask, 'class="of"', 'Needs attention', '</section>', '<section class="oc on-ask"', 'Plan January'); assert.equal(n(page([T('A', 'edit')]).html()), 2, 'also when nothing is posted this month');
});
test('three lines, the others on request', () => {
  const p = page(late(5)), lines = () => (p.html().match(/data-key="da:/g) || []).length; assert.equal(lines(), 3); assert.match(p.html(), /Show 2 more/); p.press('more'); assert.equal(lines(), 5); assert.match(p.html(), /Show less/); assert.deepEqual(p.did, ['render']);
  assert.doesNotMatch(page(late(3)).html(), /Show \d more/); assert.match(page([T('A', 'post')]).html(), /Nothing is late and nothing is in a hurry/);
});
test('it folds, stays folded on this device, and what is folded cannot be reached', () => {
  const p = page(late(2)); assert.match(p.html(), /aria-expanded="true"/); assert.doesNotMatch(p.html(), / inert/); p.press('fold'); assert.match(p.html(), /aria-expanded="false"/); assert.match(p.html(), / inert/); assert.match(p.html(), /class="bad">2</, 'how many is still there');
  assert.match(page(late(2), { kept: [...p.kept] }).html(), /aria-expanded="false"/); p.press('fold'); assert.match(page(late(2), { kept: [...p.kept], phone: true }).html(), /aria-expanded="true"/);
});
test('a phone starts folded; a browser that keeps nothing still works', () => {
  assert.match(page(late(1), { phone: true }).html(), /aria-expanded="false"/); const p = page(late(1), { shy: true }); p.press('fold'); assert.match(p.html(), /aria-expanded="false"/);
});

test('the reminder to plan: only from the second-to-last week, with what is there already', () => {
  const l = [T('J', 'post', { month: '2027-01', week: 1, brand: '2990' }), T('A', 'post')]; assert.doesNotMatch(page(l, { today: '2026-12-20' }).html(), /Plan January/);
  inOrder(page(l).html(), 'Plan January', 'Starts Mon 4 Jan', 'data-plan="dc"', 'Dream Crafter', 'Nothing in January yet', 'data-plan="2990"', "2990's", '1 already in January, not planned yet', 'Generate January');
});
test('a tick is written once: on the card, or in the settings with everything else in them kept', () => {
  const card = T('P', 'pre', { item: 'Content Planning', week: 4 }), p = page([card, T('A', 'post')], { settings: { workDays: 4 } }); p.plan('dc', true); assert.deepEqual(p.did, [['tick', card.id, true]]);
  p.did.length = 0; p.plan('2990', true); assert.equal(p.did.length, 1); const [label, key, v] = p.did[0]; assert.equal(key, 'settings'); assert.match(label, /January/); assert.deepEqual(plain(v.planned), { '2027-01': ['2990'] }); assert.equal(v.workDays, 4); assert.equal(v.brands.length, 2);
});
test('when it could not be saved the tick goes back', async () => { const p = page([T('A', 'post')], { saves: false }); p.plan('dc', true); await new Promise(r => setImmediate(r)); assert.equal(p.did.at(-1), 'render'); });
test('all planned: one line, and Change opens it again', () => {
  const p = page([T('A', 'post')], { settings: { planned: { '2027-01': ['dc', '2990'] } } }); assert.match(p.html(), /January is planned/); assert.doesNotMatch(p.html(), /data-plan/); p.press('edit'); assert.match(p.html(), /data-plan="dc" checked/); assert.match(p.html(), />Done</); p.press('edit'); assert.doesNotMatch(p.html(), /data-plan/);
});
test('Generate opens the month that is being planned', () => { const p = page([T('A', 'post')]); p.press('gen'); assert.deepEqual(p.did, [['ask', '2027-01']]); });
test('someone who may only look cannot tick or generate', () => { const h = page([T('A', 'post')], { canWrite: false }).html(); assert.equal((h.match(/data-plan="[^>]*disabled/g) || []).length, 2); assert.match(h, /data-o="gen" disabled/); });
test('late work is not called "Nothing late" above its own list', () => {
  const h = page([T('A', 'edit', { workDate: '2026-12-22' }), T('A', 'post', { week: 4 })]).html(); assert.doesNotMatch(h, /Nothing late/); assert.match(h, /Editing was due Tue 22 Dec/);
});
test('assets that are late have their line, and their tick hands them over', () => {
  const h = page([T('V', 'shoot', { week: 2, workDate: '2026-12-15', shot: true }), T('V', 'edit'), T('V', 'post', { week: 4 })]).html(); inOrder(h, 'data-k="asset"', '[tick Assets handed over]', 'V', 'Assets were due Fri 18 Dec'); assert.doesNotMatch(h, /Nothing late/);
});
test('the keyboard goes on where the work goes on', async () => {
  const p = page([T('A', 'post')], { settings: { planned: { '2027-01': ['dc', '2990'] } } }); p.press('edit'); assert.match(p.at.focus, /data-plan/, 'Change: the ticks that opened'); p.press('edit'); assert.match(p.at.focus, /data-o="edit"/, 'Done: the button that opens them again');
  const q = page([T('A', 'post')], { settings: { planned: { '2027-01': ['dc'] } } }); await q.plan('2990', true); assert.match(q.at.focus, /data-o="edit"/, 'the last tick folds the list away');
});
test('Safari: what is on the screen stays there, also at the very bottom where the browser has already pulled the page up', () => {
  const on = {}, box = { offsetHeight: 400, top: 100, addEventListener() {}, getBoundingClientRect: () => ({ bottom: box.top + box.offsetHeight - ctx.scrollY }) }; let look;
  const ctx = { SR, DashRules: DR, CalendarRules: CR, matchMedia: () => ({ matches: false }), localStorage: { getItem: () => null }, document: { querySelector: () => box, documentElement: { scrollHeight: 3000 } }, innerHeight: 800, scrollY: 0, CSS: { supports: () => false }, addEventListener: (k, f) => { on[k] = f; }, scrollTo: (x, y) => { ctx.scrollY = Math.max(0, Math.min(y, ctx.document.documentElement.scrollHeight - ctx.innerHeight)); }, scrollBy: (x, y) => ctx.scrollTo(0, ctx.scrollY + y), ResizeObserver: class { constructor(f) { look = f; } observe() { f0(); } } }, f0 = () => look();
  ctx.window = ctx; vm.runInNewContext(code, ctx); const go = y => { ctx.scrollTo(0, y); if (on.scroll) on.scroll(); };
  const change = (d, told) => { box.offsetHeight += d; ctx.document.documentElement.scrollHeight += d; const y = ctx.scrollY; ctx.scrollTo(0, y); if (told && ctx.scrollY !== y && on.scroll) on.scroll(); look(); };
  go(1000); change(-52); assert.equal(ctx.scrollY, 948); change(52); assert.equal(ctx.scrollY, 1000);
  for (const told of [false, true]) { go(9999); const y = ctx.scrollY; change(-52, told); assert.equal(ctx.scrollY, y - 52, 'at the bottom'); change(52); assert.equal(ctx.scrollY, y); go(y - 7); change(-52, told); assert.equal(ctx.scrollY, y - 59, 'just above it'); change(52); assert.equal(ctx.scrollY, y - 7); }
  go(200); change(-52); assert.equal(ctx.scrollY, 200, 'the dashboard itself is on the screen');
});

test('a project shows its contents by name when its row is pressed, with a word for how far each is', () => {
  const p = page(month()); assert.doesNotMatch(p.html(), /onames/); p.pressRow('dc'); const h = p.html(); assert.match(h, /aria-expanded="true"/); inOrder(h, 'class="onames"', 'New', 'Planning', 'Half', 'Producing', 'Out', 'Posted'); p.pressRow('dc'); assert.doesNotMatch(p.html(), /onames/);
});

test('a number shows its contents when it is pressed, each with the tick for what comes next, and pressing it again closes the list', () => {
  const p = page(month()), list = () => p.html().split('class="ows stl"')[1]; assert.equal(list(), undefined); p.state('none'); assert.match(p.html(), /data-s="none"[^>]*aria-expanded="true"/); inOrder(list(), '[tick Planned]', '[2990]', 'Other', 'Next: Plan', 'late', '[tick Planned]', '[dc]', 'New', 'Next: Plan');
  p.state('going'); inOrder(list(), 'data-k="edit"', '[tick Editing done]', 'Half', 'Next: Edit'); assert.doesNotMatch(list().split('class="or')[0], /New/); p.state('ready'); inOrder(list(), '[tick Posting done]', 'Ready', 'Next: Post'); p.state('posted'); assert.doesNotMatch(list().split('class="or')[0], /\[tick/); inOrder(list(), 'Out'); p.state('planned'); assert.match(list(), /Nothing here/); p.state('planned'); assert.equal(list(), undefined);
});
test('next month: how many of its contents are not planned yet', () => {
  const j = (cid, o) => T(cid, 'post', { month: '2027-01', week: 2, ...o }), h = page([j('A'), j('B', { phase: 'planned' }), j('C'), T('X', 'post')]).html(); assert.match(h, /3 already in January, 2 not planned yet/); assert.match(page([j('B', { phase: 'planned' }), T('X', 'post')]).html(), /<small>1 already in January<\/small>/);
});
test('a content that is still Planning in a drafted batch stands under Needs attention, and is planned from there', () => {
  const h = page([T('Draft', 'pre', { item: 'Content Drafting', cycle: '2027-01', month: '2027-01', week: 1, done: true }), T('Lamp', 'post', { cycle: '2027-01', month: '2027-01', week: 2 })]).html(); inOrder(h, 'Needs attention<small class="">1</small>', 'Not planned<small>1</small>', '[tick Planned]', 'Lamp', 'January batch, not planned yet');
});
test('many late things never hide who is not planned yet', () => {
  const p = page([...late(5), T('Draft', 'pre', { item: 'Content Drafting', cycle: '2027-01', month: '2027-01', week: 1, done: true }), T('Lamp', 'post', { cycle: '2027-01', month: '2027-01', week: 2 })]), h = p.html(); inOrder(h, 'Needs attention<small class="bad">6</small>', 'Overdue<small>5</small>', 'Not planned<small>1</small>', 'Lamp', 'Show 2 more'); p.press('more'); assert.match(p.html(), /Show less/);
});
