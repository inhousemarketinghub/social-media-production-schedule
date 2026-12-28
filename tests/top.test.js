/* The toolbar's menus, run with stand-ins for the page: what each choice opens. */
const { bare } = require('./words.js');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../js/top.js'), 'utf8');

function page(over = {}) {
  const nodes = {}, said = [], menus = [];
  const node = () => {
    const cls = new Set(), on = {};
    return { on, dataset: {}, style: {}, offsetWidth: 300, hidden: false, addEventListener: (t, f) => { on[t] = f; }, setAttribute() {}, focus() {}, getBoundingClientRect: () => ({ left: 0, right: 40, top: 0, bottom: 40, width: 40 }), classList: { contains: c => cls.has(c), toggle: (c, v) => { if (v) cls.add(c); else cls.delete(c); } } };
  };
  const call = name => (...a) => { said.push([name, ...a.filter(x => typeof x !== 'object')]); };
  const ctx = {
    $: s => (nodes[s] = nodes[s] || node()), matchMedia: () => ({ matches: false }), scrollY: 0, document: { ...node(), body: node(), documentElement: { getAttribute: () => 'light' } }, innerWidth: 1280, addEventListener() {}, requestAnimationFrame: f => f(),
    ui: { view: 'schedule', sub: 'week', capAxis: 'stage', owner: 'personal', brand: 'dc', type: 'all', status: 'open', months: ['2026-12'], weeksWeek: [], weeksMatrix: [] },
    session: { user: { email: 'someone@example.com' } }, Motion: { thumbs() {} }, Feedback: { open: call('feedback') }, Tutorial: { open: call('tutorial') }, Reminders: { open: call('phone') }, Find: { open: call('find'), KEY: '⌘K' }, People: { can: () => false, asks: () => 0, open: call('people') }, Profile: { show: call('profile'), item: () => ({ v: 'me', l: 'Yiwen', html: '<b>Yiwen</b><em>someone@example.com</em>' }), setOnly: v => said.push(['only', v]) }, Look: { WEEKS: [[0, 'Whole month'], [1, '1 week'], [2, '2 weeks']], get: () => LOOK, weeksText: () => 'Whole month', set: o => Object.assign(LOOK, o) }, weeksLabel: () => 'This month',
    /* Copied: lists made in the other context never count as equal here. */
    openMenu: (b, items, opt) => menus.push({ items: [...items], pick: opt.pick }), closeMenu() {}, hidePop() {}, topOv: () => null, render: call('render'),
    toast: t => said.push(['toast', t]), openSettings: call('settings'), openWeeks: call('weeks'), openFields: call('fields'), flipTheme: call('theme'), signOut: call('out'), ...over,
  };
  vm.runInNewContext(code, ctx);
  const press = id => { nodes[id].onclick({ currentTarget: nodes[id] }); return menus.pop(); };
  return { ctx, nodes, said, press, menu: () => menus.pop() };
}
const names = m => m.items.map(i => i.l), LOOK = { weeks: 0, cover: false };

test('the account menu starts with the person, then the same order as its sister product: Settings, Dark mode, Feedback, Sign out, with what only Schedule has in between: Tutorial, beside Feedback, for whoever needs help', () => {
  const p = page(), m = p.press('#meBtn');
  assert.deepEqual(names(m), ['Yiwen', 'Settings', 'Dark mode', 'Tutorial', 'Feedback', 'Sign out']);
  assert.match(m.items[0].html, /someone@example\.com/); assert.equal(m.items[5].hint, undefined, 'the address stands at the top, once is enough');
  const rest = m.items.slice(1); rest.forEach(i => assert.match(i.ic, /^<svg [^>]*aria-hidden="true"/, i.l + ' has its picture')); assert.equal(new Set(rest.map(i => i.ic)).size, 5, 'each its own');
  m.items.forEach(i => m.pick(i.v));
  assert.deepEqual(p.said.map(s => s[0]), ['profile', 'settings', 'theme', 'tutorial', 'feedback', 'out']);
});
test('the admin has People right above Settings, with the number of those who wait: Profile, People, Settings, Dark mode, Tutorial, Feedback, Sign out', () => {
  const p = page({ People: { can: () => true, asks: () => 2, open: () => p.said.push(['people']) } }), m = p.press('#meBtn'); assert.deepEqual(names(m), ['Yiwen', 'People', 'Settings', 'Dark mode', 'Tutorial', 'Feedback', 'Sign out'], 'the shared rows, in the shared order'); assert.equal(m.items[1].n, 2); assert.match(m.items[1].ic, /^<svg/); m.pick('people'); assert.deepEqual(p.said, [['people']]);
  const q = page({ People: { can: () => true, asks: () => 0, open() {} } }).press('#meBtn'); assert.equal(q.items[1].n, 0);
});
test('nobody signed in: there is nothing to sign out of, and no profile', () => {
  assert.deepEqual(names(page({ session: null }).press('#meBtn')), ['Settings', 'Dark mode', 'Tutorial', 'Feedback']);
});
test('Dark mode says whether it is on', () => {
  const of = t => page({ document: { addEventListener() {}, body: {}, documentElement: { getAttribute: () => t } } }).press('#meBtn').items.find(i => i.v === 'theme'); assert.equal(of('light').hint, 'Off'); assert.equal(of('dark').hint, 'On');
});
test('Feedback shows how many are new', () => {
  const fb = m => m.items.find(i => i.v === 'feedback'), p = page(); p.ctx.$('#fbCount').textContent = 3;
  assert.equal(fb(p.press('#meBtn')).hint, '3 new');
  p.nodes['#fbCount'].hidden = true; assert.equal(fb(p.press('#meBtn')).hint, '');
});

test('View holds the weeks and the card fields', () => {
  const p = page(), m = p.press('#viewBtn');
  assert.deepEqual(names(m), ['Weeks to show', 'Card fields']);
  m.items.forEach(i => m.pick(i.v)); assert.deepEqual(p.said, [['weeks'], ['fields']]);
});
test('View on the calendar: how many weeks, covering the later ones, the card fields', () => {
  const p = page(); p.ctx.ui.sub = 'cal'; const m = p.press('#viewBtn'); assert.deepEqual(m.items.map(i => [i.l, i.hint]), [['Weeks to show', 'Whole month'], ['Cover later weeks', 'Off'], ['Card fields', undefined]]);
  m.pick('cover'); assert.equal(LOOK.cover, true); assert.match(p.said.pop()[1], /^Later weeks are covered/, 'what a click on one does is said, now that Settings no longer has it'); assert.equal(p.press('#viewBtn').items[1].hint, 'On'); m.pick('fields'); assert.deepEqual(p.said, [['fields']]);
  m.pick('weeks'); const w = p.menu(); assert.deepEqual(w.items.map(i => i.hint), ['✓', '', '']); w.pick('2'); assert.equal(LOOK.weeks, 2);
});
test('View on Workload: rows by stage or by week', () => {
  const p = page(); p.ctx.ui.sub = 'capacity';
  const m = p.press('#viewBtn'); assert.deepEqual(names(m), ['Rows by stage', 'Rows by week']); assert.deepEqual(m.items.map(i => i.hint), ['✓', '']);
  m.pick('week'); assert.equal(p.ctx.ui.capAxis, 'week'); assert.deepEqual(p.said, [['render']]);
});

test('a filter label takes its own filter away, Clear takes all', () => {
  const p = page(), press = tok => p.nodes['#fToks'].on.click({ target: { closest: () => ({ dataset: { tok } }) } });
  press('brand'); assert.equal(p.ctx.ui.brand, 'all'); assert.equal(p.ctx.ui.status, 'open');
  press('months'); assert.deepEqual([...p.ctx.ui.months], []); assert.equal(p.ctx.ui.owner, 'personal');
  press('all'); assert.deepEqual([p.ctx.ui.owner, p.ctx.ui.status], ['all', 'open'], 'finished work stays hidden: that is how the page opens');
  press('status'); assert.equal(p.ctx.ui.status, 'all'); assert.equal(p.said.filter(s => s[0] === 'render').length, 4);
  p.ctx.ui.type = 'reels'; p.nodes['#fClear'].onclick(); assert.equal(p.ctx.ui.type, 'all');
});
test('Only my work is part of the profile: its label and Clear switch it off there', () => {
  const p = page(), press = tok => p.nodes['#fToks'].on.click({ target: { closest: () => ({ dataset: { tok } }) } }); press('who'); assert.deepEqual(p.said, [['only', false], ['render']]); p.said.length = 0; press('all'); assert.deepEqual(p.said, [['only', false], ['render']]); p.said.length = 0; press('brand'); assert.deepEqual(p.said, [['render']]);
});

test('"Late only" taken off goes back to how the page opens, with finished work hidden', () => { const p = page(); p.ctx.ui.status = 'late'; p.nodes['#fToks'].on.click({ target: { closest: () => ({ dataset: { tok: 'status' } }) } }); assert.equal(p.ctx.ui.status, 'open'); });

test('the search has a button of its own beside the account button, with its keys in the tip; the phone reminders are in the profile', () => {
  const p = page(); p.press('#findBtn'); assert.deepEqual(p.said.map(x => x[0]), ['find']);
  /* top.js runs before find.js: it may name Find only inside what runs on a press, or the whole account button dies with it. */
  const early = page({ Find: undefined }); assert.ok(early.press('#meBtn'), 'the menu opens although the search is not loaded yet'); assert.doesNotMatch(code, /Find\.KEY/);
  assert.match(bare(fs.readFileSync(path.join(__dirname, '../js/find.js'), 'utf8')), /const btn = \$\('#findBtn'\); if \(btn\) btn\.title = 'Search contents' \+ \(KEY \? ' \(' \+ KEY \+ '\)' : ''\)/);
  const h = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'); assert.match(h, /<button class="round find-b" id="findBtn" type="button" aria-label="Search contents"[^>]*><svg[\s\S]*?<\/button><button class="me" id="meBtn"/);
  assert.doesNotMatch(code, /v: 'find'|v: 'phone'/);
});
