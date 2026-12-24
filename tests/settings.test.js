/* The Settings window: a first page with a few rows and a page behind each, and what happens to changes that are not saved yet. With stand-ins for the page. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../js/settings.js'), 'utf8'), rest = () => new Promise(r => setImmediate(r));

function page({ canWrite = true, where = 'app', state = { text: 'Synced 3 min ago', bad: false }, answer = null } = {}) {
  const nodes = {}, closed = [], asked = [], panels = [], opened = [];
  const node = k => ({ id: k.slice(1), hidden: false, textContent: '', html: '', scrollTop: 0, value: '', hear: {}, classList: { on: false, contains() { return this.on; } }, addEventListener(t, f) { this.hear[t] = f; }, querySelector: () => null, animate() {}, focus() { nodes.focus = this.id; } }), at = k => nodes[k] = nodes[k] || node(k);
  const form = { brands: [{ id: 'dc', name: 'DC', short: 'DC', notion: 'n1' }], specialistId: '', assetLead: 1, workDays: 5, subtitle: '' }; let typing = false;
  const ctx = { $: at, esc: String, canWrite, sForm: () => JSON.parse(JSON.stringify(form)), sFacts: () => ({ brands: '2 logos', plan: 'Yiwen, 5 days' }), closeOv: k => { closed.push(k); at(k).classList.on = false; }, ask: async (...a) => { asked.push(a[0]); return answer; }, Motion: { morph: (el, h) => { el.html = h; }, calm: () => true, thumbs() {} },
    Look: { pic: () => '<svg></svg>', glance: k => `<dots ${k}>`, panel: () => panels.push(ctx.Settings.page()), shut() {} }, Buddy: { glance: () => 'faces' }, Notion: { where: () => where, state: () => state, typing: () => typing, openIn: v => opened.push(v), settings() {} } };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const S = ctx.Settings; at('#setOv').classList.on = true; S.show();
  const row = p => at('#setHome').hear.click({ target: { closest: () => ({ dataset: { page: p } }) } });
  return { S, at, form, closed, asked, panels, opened, row, type: v => { typing = v; }, title: () => at('#setTitle').textContent, home: () => at('#setHome').html, seen: () => ['#setHome', '#setMine', '#setBrands', '#setPlan', '#setNotion', '#setCopy'].filter(k => !at(k).hidden), save: () => !at('#setFootAll').hidden };
}

test('it opens on a short list: what is only yours first, then what the whole team shares', () => {
  const p = page(), h = p.home(), at = [...h.matchAll(/data-page="(\w+)"/g)].map(m => m[1]); assert.deepEqual(at, ['buddy', 'cards', 'bg', 'brands', 'plan', 'notion', 'copy']); assert.deepEqual(p.seen(), ['#setHome']); assert.equal(p.title(), 'Settings'); assert.equal(p.at('#setBack').hidden, true);
  assert.ok(h.indexOf('Only for you') < h.indexOf('data-page="buddy"') && h.indexOf('data-page="bg"') < h.indexOf('id="nOpen"') && h.indexOf('id="nOpen"') < h.indexOf('For the whole team') && h.indexOf('For the whole team') < h.indexOf('data-page="brands"'));
});
test('each row says how it is now, and a stopped sync stands out', () => {
  const h = page().home(); ['faces', '<dots cards>', '<dots bg>', '2 logos', 'Yiwen, 5 days', 'Synced 3 min ago'].forEach(x => assert.ok(h.includes(x), x)); assert.doesNotMatch(h, /class="nv late"/); assert.match(page({ state: { text: 'Stopped', bad: true } }).home(), /class="nv late">Stopped/);
});
test('who may change what the team shares is said there, also to somebody who may only look', () => {
  assert.match(page().home(), /The whole team sees what is changed here\. Admins and editors can change it, viewers cannot\./); assert.match(page({ canWrite: false }).home(), /You can look at these, but not change them\./);
});
test('a row leads to its page and Back to the list; the parts of My view are drawn for the page that is open', () => {
  const p = page(); p.row('cards'); assert.deepEqual(p.seen(), ['#setMine']); assert.equal(p.title(), 'Cards'); assert.equal(p.at('#setBack').hidden, false); assert.equal(p.panels.at(-1), 'cards');
  p.at('#setBack').hear.click(); assert.deepEqual(p.seen(), ['#setHome']); p.row('brands'); assert.deepEqual(p.seen(), ['#setBrands']); assert.equal(p.title(), 'Brands');
});
test('it can open on one page straight away, and an unknown one is the list', () => { const p = page(); p.S.show('notion'); assert.deepEqual(p.seen(), ['#setNotion']); p.S.show('nothing'); assert.deepEqual(p.seen(), ['#setHome']); p.S.show('buddy'); assert.deepEqual(p.seen(), ['#setMine']); });
test('where Notion pages open is chosen on the list; a device with nothing to choose has no such row', () => {
  const p = page({ where: 'web' }); assert.match(p.home(), /<option value="web" selected>Browser/); p.at('#setHome').hear.change({ target: { id: 'nOpen', value: 'app' } }); assert.deepEqual(p.opened, ['app']); assert.doesNotMatch(page({ where: '' }).home(), /nOpen/);
});
test('Save is only there when something waits for it, and it stays while other pages are looked at', () => {
  const p = page(); assert.equal(p.save(), false); p.form.workDays = 4; p.at('#setOv').hear.input(); assert.equal(p.save(), true); p.row('cards'); assert.equal(p.save(), true); p.form.workDays = 5; p.at('#setOv').hear.input(); assert.equal(p.save(), false);
});
test('a Notion link saves itself with its tick, so only one that is still being typed waits for Save', () => { const p = page(); p.form.brands[0].notion = 'n2'; p.S.foot(); assert.equal(p.save(), false); p.type(true); p.S.foot(); assert.equal(p.save(), true); });
test('closing with changes that are not saved asks first; without any it just closes', async () => {
  const p = page(); await p.S.close(); assert.deepEqual([p.asked.length, p.closed], [0, ['#setOv']]);
  const q = page(); q.form.subtitle = 'x'; await q.S.close(); assert.deepEqual([[...q.asked], q.closed], [['Discard changes?'], []]); const r = page({ answer: 'go' }); r.form.subtitle = 'x'; await r.S.close(); assert.deepEqual(r.closed, ['#setOv']);
  const v = page({ canWrite: false }); v.form.subtitle = 'x'; await v.S.close(); assert.deepEqual([v.asked.length, v.closed], [0, ['#setOv']], 'nothing they typed could be saved');
});
test('nothing is drawn while the window is closed', async () => { const p = page(); p.at('#setOv').classList.on = false; p.at('#setHome').html = 'old'; p.S.draw(); await rest(); assert.equal(p.at('#setHome').html, 'old'); });
