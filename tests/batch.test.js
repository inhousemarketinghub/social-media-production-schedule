/* The batch of a Content Drafting card (js/batch.js), with stand-ins for the page. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), DR = require('../js/dash-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/batch.js'), 'utf8');
const T = (cid, stage, o = {}) => SR.normTask({ id: cid + stage, cid, stage, item: 'Reels', title: cid, brand: 'dc', month: '2027-01', week: 2, cycle: '2027-01', ...o });
function page(list) {
  const on = {}, did = [], title = { textContent: '' }, body = { html: '', addEventListener: (k, f) => { on[k] = f; } }; let open = false;
  const ctx = { SR, DashRules: DR, ed: null, canWrite: true, state: { tasks: Object.fromEntries(list.map(t => [t.id, t])) }, allTasks: () => Object.values(ctx.state.tasks), $: s => s === '#batchBody' ? body : s === '#batchTitle' ? title : { classList: { contains: () => open } }, openOv: () => { open = true; }, Motion: { morph: (n, h) => { n.html = h; } },
    esc: s => String(s).replace(/</g, '&lt;'), nameOf: t => t.title || t.item, logoHtml: () => '', brandOf: () => ({}), typeLabel: String, rankMap: { A: '1/8' }, weekName: (m, w) => 'Jan W' + w, monthShort: ym => ({ '01': 'Jan', 12: 'Dec' })[ym.slice(5)], setPlan: (t, v, quiet) => { assert.equal(quiet, true, 'no message over the list'); did.push([t.cid, v]); ctx.allTasks().filter(x => x.cid === t.cid).forEach(x => { ctx.state.tasks[x.id] = SR.setPhase(x, v ? 'planned' : '', '2027-01-05T00:00:00Z'); }); ctx.Batch.look(); }, drawEditor: () => did.push('editor') };
  require('./in-use.js')(ctx); ctx.window = ctx; vm.runInNewContext(code, ctx); return { ctx, did, title, body, tick: (id, checked) => on.change({ target: { dataset: { batch: id }, checked } }) };
}
const LIST = () => [T('draft', 'pre', { item: 'Content Drafting', title: '', done: true }), T('A', 'edit', { phase: 'planned' }), T('A', 'post', { phase: 'planned', date: '2027-01-12' }), T('B<', 'post', { phase: 'planned' }), T('C', 'shoot', { shot: true }), T('C', 'edit'), T('Else', 'post', { brand: '2990' })];
test('the list: the contents of the batch, ticked when planned; one taken off goes back to Planning at once', () => {
  const p = page(LIST()); p.ctx.Batch.open(p.ctx.state.tasks.draftpre); assert.equal(p.title.textContent, 'Jan batch'); assert.equal((p.body.html.match(/data-batch=/g) || []).length, 2); assert.equal((p.body.html.match(/ checked /g) || []).length, 2); assert.match(p.body.html, /B&lt;/); assert.match(p.body.html, /All planned · 1 being made or posted already/); assert.doesNotMatch(p.body.html, /Else/); assert.match(p.body.html, /Reels 1\/8 · Posting [^<]*12 Jan/); assert.match(p.body.html, /Reels · Posting Jan W2/, 'without a day its week tells it apart');
  p.tick('Aedit', false); assert.deepEqual(p.did, [['A', false]]); assert.match(p.body.html, /1 not planned yet/); assert.equal((p.body.html.match(/ checked /g) || []).length, 1);
});
test('the words of the message, and how far the batch is', () => {
  const p = page(LIST()), B = p.ctx.Batch; assert.equal(B.say({ month: '2027-01', n: 9 }, true), 'Jan batch · 9 contents Done Planning'); assert.equal(B.say({ month: '2027-01', n: 1 }, false), 'Jan batch · 1 content back to Planning'); assert.equal(B.far(p.ctx.state.tasks.draftpre).text, '3 of 3 planned'); assert.equal(B.far(T('x', 'pre', { item: 'Content Drafting', cycle: '2027-05' })).text, 'None yet');
});
test('a content somebody deleted meanwhile does no harm', () => { const p = page(LIST()); p.ctx.Batch.open(p.ctx.state.tasks.draftpre); delete p.ctx.state.tasks.Aedit; p.tick('Aedit', false); assert.deepEqual(p.did, []); });
