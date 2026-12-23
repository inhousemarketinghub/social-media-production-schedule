/* What the page says and leaves open when contents that were deleted in Notion are put back there, with a stand-in for the sync. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), SR = require('../js/schedule-rules.js'), rest = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };

async function page({ held = [], answer }) {
  const nodes = {}, said = [], closed = [], hear = {}, node = () => ({ innerHTML: '', hidden: false, dataset: {}, title: '', classList: { c: new Set(), contains(x) { return this.c.has(x); }, toggle(x, v) { v ? this.c.add(x) : this.c.delete(x); } }, addEventListener() {}, querySelectorAll: () => [], setAttribute() {} }), at = k => nodes[k.replace('#', '')] = nodes[k.replace('#', '')] || node();
  const tasks = held.map(cid => SR.normTask({ id: 't' + cid, cid, stage: 'edit', item: 'Reels', title: 'Ep ' + cid, brand: 'dc', month: '2026-12', week: 3 })), db = { held };
  const src = { read: async () => ({ state: { enabled: true, last_ok_at: new Date().toISOString(), last_error: null, summary: { held: db.held } }, people: [], links: held.map(c => ({ content_id: c, page_id: 'p' + c, state: 'ok' })) }), run: async (action, ids) => { const r = answer(action, ids); if (r.held) db.held = r.held; return r; } };
  const ctx = { SR, stageIdx: s => SR.STAGE_ORDER.indexOf(s), allTasks: () => tasks, document: { getElementById: at, addEventListener: (t, f) => { hear[t] = f; }, querySelector: () => null }, $: at, setInterval() {}, setTimeout, clearTimeout, toast: t => said.push(t), closeOv: k => { closed.push(k); at(k).classList.toggle('show', false); }, openOv: k => at(k).classList.toggle('show', true), state: { people: [], settings: { brands: [] } }, canWrite: true, renderSoon() {}, catchUp() {}, esc: String, ICON: {}, stageOf: () => ({ short: 'Editing' }), brandOf: () => ({ name: 'DC' }), typeLabel: x => x, whenText: () => 'Week 3', monthShort: x => x, nameOf: t => t.title, personName: x => x, specialist: () => '', ymd: () => '2026-12-23', today: () => '2026-12-23', stampText: x => x, dayMonth: x => x, matchMedia: () => ({}), composing: () => false, sBrands: [] };
  ctx.window = ctx; vm.runInNewContext(read('js/notion.js'), ctx); await ctx.Notion.use(src);
  const press = async n => { const b = { dataset: { n }, disabled: false }; hear.click({ target: { closest: s => s === '[data-n]' ? b : null } }); await rest(); };
  return { said, closed, press, rows: () => at('revRows').innerHTML, open: () => at('revOv').classList.contains('show') };
}

test('Put back in Notion: all of them, and the question is closed', async () => { const p = await page({ held: ['a', 'b', 'c'], answer: () => ({ ok: true, restored: 3, held: [], problems: [] }) }); await p.press('review'); assert.equal(p.open(), true); await p.press('revback'); assert.deepEqual(p.said, ['Back in Notion · 3 contents']); assert.equal(p.open(), false); });
test('some of them could not be put back: it says so, and those stay in the question', async () => {
  const p = await page({ held: ['a', 'b', 'c'], answer: () => ({ ok: true, restored: 2, held: ['c'], problems: [{ content_id: 'c', error: 'x' }] }) }); await p.press('review'); await p.press('revback');
  assert.deepEqual(p.said, ['1 of 3 is not back in Notion yet. Try again in a minute.']); assert.equal(p.open(), true); assert.match(p.rows(), /Ep c/); assert.doesNotMatch(p.rows(), /Ep a/);
});
test('a sync that ran out of time says that the rest follows', async () => { const p = await page({ held: [], answer: () => ({ ok: true, problems: [], held: [], left: 4 }) }); await p.press('sync'); assert.deepEqual(p.said, ['Synced in part. The rest follows with the next sync.']); });

test('one of them is not in Notion any more: it says that, instead of calling all of them back', async () => {
  const p = await page({ held: ['a', 'b', 'c'], answer: () => ({ ok: true, restored: 2, held: [], lost: ['c'], problems: [] }) }); await p.press('review'); await p.press('revback'); assert.deepEqual(p.said, ['1 of 3 cannot be found in Notion any more. It is still here.']); assert.equal(p.open(), false);
});
