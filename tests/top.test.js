/* The toolbar's menus, run with stand-ins for the page: what each choice opens. */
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
    $: s => (nodes[s] = nodes[s] || node()), document: { ...node(), documentElement: { getAttribute: () => 'light' } }, innerWidth: 1280, addEventListener() {}, requestAnimationFrame: f => f(),
    ui: { view: 'schedule', sub: 'week', tplSub: 'week', capAxis: 'stage', owner: 'personal', brand: 'dc', type: 'all', status: 'open', months: ['2026-12'], weeksWeek: [], weeksMatrix: [], tplWeeks: [1, 2] },
    session: { user: { email: 'someone@example.com' } }, Motion: { thumbs() {} }, Feedback: { open: call('feedback') }, Reminders: { open: call('phone') }, Look: { WEEKS: [[0, 'Whole month'], [1, '1 week'], [2, '2 weeks']], get: () => LOOK, weeksText: () => 'Whole month', set: o => Object.assign(LOOK, o) }, weeksLabel: () => 'This month',
    /* Copied: lists made in the other context never count as equal here. */
    openMenu: (b, items, opt) => menus.push({ items: [...items], pick: opt.pick }), closeMenu() {}, hidePop() {}, topOv: () => null, render: call('render'),
    openSettings: call('settings'), openWeeks: call('weeks'), openFields: call('fields'), flipTheme: call('theme'), signOut: call('out'), ...over,
  };
  vm.runInNewContext(code, ctx);
  const press = id => { nodes[id].onclick({ currentTarget: nodes[id] }); return menus.pop(); };
  return { ctx, nodes, said, press, menu: () => menus.pop() };
}
const names = m => m.items.map(i => i.l), LOOK = { weeks: 0, cover: false };

test('the account menu opens Settings and Feedback, switches the theme and signs out', () => {
  const p = page(), m = p.press('#meBtn');
  assert.deepEqual(names(m), ['Settings', 'Phone reminders', 'Feedback', 'Dark mode', 'Sign out']);
  assert.equal(m.items[4].hint, 'someone@example.com');
  m.items.forEach(i => m.pick(i.v));
  assert.deepEqual(p.said.map(s => s[0]), ['settings', 'phone', 'feedback', 'theme', 'out']);
});
test('nobody signed in: there is nothing to sign out of', () => {
  assert.deepEqual(names(page({ session: null }).press('#meBtn')), ['Settings', 'Phone reminders', 'Feedback', 'Dark mode']);
});
test('Feedback shows how many are new', () => {
  const p = page(); p.ctx.$('#fbCount').textContent = 3;
  assert.equal(p.press('#meBtn').items[2].hint, '3 new');
  p.nodes['#fbCount'].hidden = true; assert.equal(p.press('#meBtn').items[2].hint, '');
});

test('View holds the weeks and the card fields', () => {
  const p = page(), m = p.press('#viewBtn');
  assert.deepEqual(names(m), ['Weeks to show', 'Card fields']);
  m.items.forEach(i => m.pick(i.v)); assert.deepEqual(p.said, [['weeks', false], ['fields']]);
});
test('View on the template: only its own weeks', () => {
  const p = page(); p.ctx.ui.view = 'template';
  const m = p.press('#viewBtn'); assert.deepEqual(names(m), ['Weeks to show']); assert.equal(m.items[0].hint, '2 chosen');
  m.pick('weeks'); assert.deepEqual(p.said, [['weeks', true]]);
});
test('View on the calendar: how many weeks, covering the later ones, the card fields', () => {
  const p = page(); p.ctx.ui.sub = 'cal'; const m = p.press('#viewBtn'); assert.deepEqual(m.items.map(i => [i.l, i.hint]), [['Weeks to show', 'Whole month'], ['Cover later weeks', 'Off'], ['Card fields', undefined]]);
  m.pick('cover'); assert.equal(LOOK.cover, true); assert.equal(p.press('#viewBtn').items[1].hint, 'On'); m.pick('fields'); assert.deepEqual(p.said, [['fields']]);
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
  press('status'); assert.equal(p.ctx.ui.status, 'all'); assert.equal(p.said.length, 4);
  p.ctx.ui.type = 'reels'; p.nodes['#fClear'].onclick(); assert.equal(p.ctx.ui.type, 'all');
});
