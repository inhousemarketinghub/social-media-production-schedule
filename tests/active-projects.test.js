/* A project that is not worked on for now: made inactive in Settings, asked first, and put away everywhere without anything being lost. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), inUse = require('./in-use.js'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), app = read('js/app.js');
const src = app.slice(app.indexOf('function brandStates()'), app.indexOf("$('#setOv').addEventListener('input'")), brands = () => [{ id: 'dc', name: 'Alpha' }, { id: 'xx', name: 'Beta' }];
const T = (id, brand, o = {}) => SR.normTask({ id, cid: 'c' + id, stage: 'edit', item: 'Reels', title: id, brand, month: '2026-12', week: 3, owner: 'personal', people: [], days: 1, ...o });

function page({ answer = 'go', list = brands(), admin = true, tasks = [T('1', 'xx'), T('2', 'xx', { done: true }), T('3', 'dc')], fail = false } = {}) {
  const said = [], asked = [], saved = [], rows = list.map(b => ({ dataset: { st: b.id }, innerHTML: '', away: null, contains: () => false, closest: () => ({ classList: { toggle: (c, on) => { rows.find(r => r.dataset.st === b.id).away = on; } } }) }));
  const ctx = { SR, state: { settings: { brands: list }, tasks: Object.fromEntries(tasks.map(t => [t.id, t])) }, isAdmin: admin, document: { activeElement: null, querySelectorAll: () => rows }, esc: String, personName: k => ({ a1: 'Mei' })[k] || '', today: () => '2026-12-29', Profile: { person: () => 'a1' }, render: () => ctx.brandStates(),
    toast: m => said.push(m), ask: async (...a) => { asked.push(a); if (ctx.meanwhile) ctx.meanwhile(); return answer; }, commitMeta: async (label, key, next) => { if (fail) return false; saved.push([label, next]); ctx.state.settings = next; return true; }, Moves: { mark: () => 'step', undoToast: (m, ms, step) => said.push([m, step]) } };
  ctx.allTasks = () => Object.values(ctx.state.tasks); inUse(ctx); vm.createContext(ctx); vm.runInContext(src + ';this.brandStates = brandStates; this.setActive = setActive;', ctx); ctx.brandStates(); return { ctx, said, asked, saved, rows, of: id => ctx.state.settings.brands.find(b => b.id === id) };
}

test('every project says whether it is active; a new one that is not saved yet says nothing', () => { const p = page(); assert.match(p.rows[0].innerHTML, /class="bact on"[^>]*>.*Active</); p.rows.push({ dataset: { st: 'new' }, innerHTML: 'x', contains: () => false, closest: () => ({ classList: { toggle() {} } }) }); p.ctx.brandStates(); assert.equal(p.rows[2].innerHTML, ''); });
test('made inactive: asked first with what goes along, saved with the day and who, shown at once, with Undo', async () => {
  const p = page(); await p.ctx.setActive('xx', false); const [title, words, buttons] = p.asked[0]; assert.equal(title, 'Make Beta inactive?'); assert.match(words, /Its 1 unfinished content is put away/); assert.match(words, /Nothing is deleted/); assert.equal(buttons[0].label, 'Cancel');
  assert.deepEqual([p.of('xx').off, p.of('xx').offBy, p.of('dc').off], ['2026-12-29', 'a1', undefined]); assert.match(p.rows[1].innerHTML, /Inactive<\/button><small>Since .*by Mei</); assert.equal(p.rows[1].away, true); assert.equal(p.said[0][1], 'step'); assert.equal(Object.keys(p.ctx.state.tasks).length, 3, 'no card is touched');
});
test('Cancel changes nothing', async () => { const p = page({ answer: null }); await p.ctx.setActive('xx', false); assert.equal(p.saved.length, 0); });
test('active again: no question, and nothing of the time it was away is left', async () => { const p = page({ list: [{ id: 'dc', name: 'Alpha' }, { id: 'xx', name: 'Beta', off: '2026-12-01', offBy: 'a1' }] }); await p.ctx.setActive('xx', true); assert.equal(p.asked.length, 0); assert.deepEqual(p.of('xx'), { id: 'xx', name: 'Beta' }); assert.match(p.said[0][0], /active again/); });
test('the only active project cannot be put away', async () => { const p = page({ list: [{ id: 'dc', name: 'Alpha' }, { id: 'xx', name: 'Beta', off: '2026-12-01' }] }); await p.ctx.setActive('dc', false); assert.equal(p.saved.length, 0); assert.match(p.said[0], /only active project/); });
test('only an admin', async () => { const p = page({ admin: false }); await p.ctx.setActive('xx', false); assert.equal(p.saved.length + p.asked.length, 0); });
test('renamed by somebody else while the question is open: the new name stays', async () => { const p = page(); p.ctx.meanwhile = () => { p.ctx.state.settings = { brands: [{ id: 'dc', name: 'Alpha' }, { id: 'xx', name: 'Gamma' }] }; }; await p.ctx.setActive('xx', false); assert.equal(p.of('xx').name, 'Gamma'); assert.ok(p.of('xx').off); });
test('not saved: nothing is claimed', async () => { const p = page({ fail: true }); await p.ctx.setActive('xx', false); assert.equal(p.said.length, 0); assert.match(p.rows[1].innerHTML, />Active</); });

test('what somebody looks at when it is put away is left, and its cards are not shown by any filter', () => {
  const f = app.slice(app.indexOf('function visible('), app.indexOf('/* The picture of a person')), ctx = inUse({ SR, state: { settings: { brands: [{ id: 'dc' }, { id: 'xx', off: '2026-12-01' }] } }, allTasks: () => [], ui: { status: 'all', view: 'schedule', owner: 'all', brand: 'all', months: [], type: 'all' }, Profile: { hides: () => false } });
  vm.createContext(ctx); vm.runInContext(f + ';this.v = visible;', ctx); assert.deepEqual(['dc', 'xx', 'all', ''].map(b => ctx.v({ brand: b, stage: 'edit' })), [true, false, true, true]); assert.match(app, /if \(asleep\(ui\.brand\)\) ui\.brand = 'all'/);
});
test('nothing new is made for it: not in the editor, not from the template, not by copying a month', () => {
  const e = read('js/editor.js'), t = read('js/template.js'); assert.match(e, /brands = \[\.\.\.brandsNow\(\), GENERAL, ALLB\]/); assert.match(e, /brands: brandsNow\(\)\.map/); assert.match(t, /brandIds = \(\) => brandsNow\(\)/); assert.doesNotMatch(t, /TR\.make\(list\(\)/); assert.match(app, /const src = liveTasks\(\)\.filter\(t => t\.month === from\)/);
  for (const f of ['editor', 'template', 'dash', 'insights', 'find', 'buddy', 'notice', 'batch']) assert.doesNotMatch(read(`js/${f}.js`), /state\.settings\.brands\.length|FR\.(search|snacks)\(allTasks|tasks: allTasks\(\)/, f);
});
