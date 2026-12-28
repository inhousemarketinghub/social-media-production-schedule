/* People, with stand-ins for the page and the cloud: who sees it, what each choice writes, what is taken back when it could not be saved. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../js/people.js'), 'utf8'), plain = v => JSON.parse(JSON.stringify(v)), rest = () => new Promise(r => setImmediate(r));
const row = (email, role, claude = 'no', name = '', signed_in = !!name) => ({ email, role, name, signed_in, claude });
const LIST = () => [row('boss@x.test', 'admin', 'edit', 'The Boss'), row('ana@x.test', 'editor', 'edit', 'Ana Lee'), row('ben@x.test', 'editor', 'ask', 'Ben <b>Ong</b>'), row('cat@x.test', 'viewer', 'edit', 'Cat'), row('new@x.test', 'viewer')];

function page({ admin = true, list = LIST(), mine = 'no', email = admin ? 'boss@x.test' : 'ana@x.test' } = {}) {
  const nodes = {}, said = [], asked = [], looked = { n: 0 }, node = () => { const cls = new Set(), on = {}; return { on, innerHTML: '', focused: 0, classList: { contains: c => cls.has(c), toggle: (c, v) => { v ? cls.add(c) : cls.delete(c); } }, addEventListener: (t, f) => { on[t] = f; }, focus() { this.focused++; }, querySelector: () => null }; };
  const cloud = {
    down: false, tell: null, table: list, own: mine, list: async () => { asked.push(['list']); if (cloud.down) throw new Error('away'); return plain(cloud.table).filter(p => p.role !== 'off'); }, mine: async e => { asked.push(['mine', e]); return cloud.own; },
    write: (what, ...a) => { asked.push([what, ...a]); if (cloud.down) throw new Error('away'); }, find: e => cloud.table.find(p => p.email === e),
    role: async (e, r) => { cloud.write('role', e, r); cloud.find(e).role = r; }, claude: async (e, a) => { cloud.write('claude', e, a); cloud.find(e).claude = a; },
    /* As the database does it: only somebody who is waiting, only from edit to view. */
    answer: async (e, a) => { cloud.write('answer', e, a); const p = cloud.find(e), there = p.claude === 'ask'; if (there) p.claude = a; return there; }, lower: async e => { cloud.write('lower', e); const p = cloud.find(e); if (p.claude === 'edit') p.claude = 'view'; },
    add: async (e, r) => { cloud.write('add', e, r); cloud.table.push(row(e, r)); }, leave: async () => { cloud.write('leave'); cloud.own = 'no'; }, hear: f => { cloud.tell = f; },
  };
  const ctx = { $: s => nodes[s] = nodes[s] || node(), esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), Motion: { morph: (el, h) => { el.innerHTML = h; } }, toast: (t, ms, act) => said.push([t, act]), openOv: id => ctx.$(id).classList.toggle('show', true), Profile: { look: () => { looked.n++; } }, structuredClone, console };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const P = ctx.People, body = () => ctx.$('#pplBody'), html = () => body().innerHTML;
  const rule = { on: false, set: [], refuse: false }, start = () => P.start(cloud, { email, admin, must: () => rule.on, setMust: async v => { rule.set.push(v); if (rule.refuse) return false; rule.on = v; return true; } }), flip = async v => { body().on.change({ target: { id: 'ppMust', dataset: {}, checked: v } }); await rest(); await rest(); }, choose = async (pp, m, value) => { body().on.change({ target: { dataset: { pp, m }, value } }); await rest(); await rest(); }, press = async (pa, m) => { body().on.click({ target: { closest: () => ({ dataset: { pa, m } }) } }); await rest(); await rest(); };
  const role = v => body().on.change({ target: { id: 'ppRole', dataset: {}, value: v } });
  const type = v => body().on.input({ target: { id: 'ppMail', value: v } }), add = async () => { body().on.submit({ preventDefault() {} }); await rest(); await rest(); }, writes = () => asked.filter(a => !['list', 'mine'].includes(a[0])).splice(0), clear = () => { asked.length = 0; said.length = 0; };
  const line = m => html().split('<div class="gr pp"').slice(1).find(l => l.startsWith(` data-key="${m}"`) || l.startsWith(' data-key="me"') && l.includes(m)) || '', chosen = m => [...line(m).matchAll(/<option value="[^"]*" selected>([^<]*)/g)].map(x => x[1]);
  return { rule, flip, P, ctx, cloud, start, choose, press, role, type, add, html, line, chosen, writes, clear, said, asked, looked, dot: () => ctx.$('#meBtn').classList.contains('ask') };
}

test('only the admin has People: nobody else asks for the list', async () => {
  const p = page({ admin: false, mine: 'ask' }); assert.equal(p.P.can(), false); await p.start(); assert.equal(p.P.can(), false); assert.deepEqual(plain(p.asked), [['mine', 'ana@x.test']]); assert.equal(p.P.claude(), 'ask'); assert.equal(p.dot(), false); assert.equal(p.P.asks(), 0);
  const q = page(); await q.start(); assert.equal(q.P.can(), true); assert.equal(q.P.asks(), 1); assert.equal(q.dot(), true);
});
test('the window: who waits on top, the own line fixed, every other with both kinds of access', async () => {
  const p = page(); await p.start(); p.P.open(); const h = p.html(); assert.match(h, /Waiting for you/); assert.match(h, /Ben &lt;b&gt;Ong/); assert.doesNotMatch(h, /<b>Ong/);
  assert.ok(h.indexOf('Waiting for you') < h.indexOf('Everyone')); assert.equal((h.match(/<div class="gr pp"/g) || []).length, 5); assert.doesNotMatch(p.line('boss@x.test'), /<select/); assert.match(p.line('boss@x.test'), /Admin[\s\S]*Linked/);
  assert.deepEqual(p.chosen('ana@x.test'), ['Can edit', 'Can edit']); assert.deepEqual(p.chosen('ben@x.test'), ['Can edit']); assert.match(p.line('ben@x.test'), /Waiting/); assert.match(p.line('new@x.test'), /Has not signed in yet[\s\S]*Not linked/);
  assert.deepEqual(p.chosen('cat@x.test'), ['View only', 'View only'], 'never more than the person'); assert.equal((p.line('cat@x.test').match(/value="edit"/g) || []).length, 0);
});
test('nobody waits: no headline for it, and no dot', async () => { const p = page({ list: LIST().filter(x => x.claude !== 'ask') }); await p.start(); p.P.open(); assert.doesNotMatch(p.html(), /Waiting for you|<span>Everyone<\/span>/); assert.equal(p.dot(), false); });
test('Approve gives what the person has themself; Decline gives nothing', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); await p.press('yes', 'ben@x.test'); assert.deepEqual(plain(p.writes()), [['answer', 'ben@x.test', 'edit']]); assert.equal(p.said[0][0], 'Ben <b>Ong</b> can use Schedule in Claude now.'); assert.equal(p.dot(), false); assert.deepEqual(p.chosen('ben@x.test'), ['Can edit', 'Can edit']);
  const q = page({ list: [row('boss@x.test', 'admin'), row('cat@x.test', 'viewer', 'ask', 'Cat')] }); await q.start(); q.P.open(); q.clear(); await q.press('yes', 'cat@x.test'); assert.deepEqual(plain(q.writes()), [['answer', 'cat@x.test', 'view']]);
  const r = page(); await r.start(); r.P.open(); r.clear(); await r.press('no', 'ben@x.test'); assert.deepEqual(plain(r.writes()), [['answer', 'ben@x.test', 'no']]); assert.match(r.line('ben@x.test'), /Not linked/);
});
test('Remove is one word away from undone: the role changes, nothing else', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); await p.choose('role', 'ana@x.test', 'off'); assert.deepEqual(plain(p.writes()), [['role', 'ana@x.test', 'off']]); assert.equal(p.line('ana@x.test'), ''); const [text, act] = p.said[0]; assert.equal(text, 'Ana Lee cannot open Schedule any more.'); assert.equal(act.label, 'Undo');
  p.clear(); act.run(); await rest(); await rest(); assert.deepEqual(plain(p.writes()), [['role', 'ana@x.test', 'editor']]); assert.deepEqual(p.chosen('ana@x.test'), ['Can edit', 'Can edit']);
});
test('View only lowers their Claude too; Turn off can be undone', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); await p.choose('role', 'ana@x.test', 'viewer'); assert.deepEqual(plain(p.writes()), [['role', 'ana@x.test', 'viewer'], ['lower', 'ana@x.test']]); assert.deepEqual(p.chosen('ana@x.test'), ['View only', 'View only']);
  p.clear(); await p.choose('claude', 'ana@x.test', 'no'); assert.equal(p.said[0][0], 'Claude is off for Ana Lee.'); p.said[0][1].run(); await rest(); await rest(); assert.deepEqual(plain(p.writes()), [['claude', 'ana@x.test', 'no'], ['claude', 'ana@x.test', 'view']]);
});
test('adding: a full address that is not there yet, in small letters; what was typed wrong stays to be corrected', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); for (const [v, say] of [['', 'Type the full email.'], ['ana@', 'Type the full email.'], [' ANA@x.test', 'This person is already here.'], ['Boss@x.test', 'This person is already here.']]) { p.type(v); await p.add(); assert.ok(p.html().includes(say), v); } assert.equal(p.writes().length, 0);
  p.type(' Dee@X.test '); await p.add(); assert.deepEqual(plain(p.writes()), [['add', 'dee@x.test', 'viewer']], 'may look first; more is given on purpose'); assert.match(p.line('dee@x.test'), /Has not signed in yet/); assert.doesNotMatch(p.html(), /already here|value=" ?Dee/);
});
test('not saved: it is taken back on screen and said; an address that was typed is not lost', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); p.cloud.down = true; await p.choose('role', 'ana@x.test', 'off'); assert.deepEqual(p.chosen('ana@x.test'), ['Can edit', 'Can edit']); assert.match(p.said[0][0], /Not saved/); assert.equal(p.said.length, 1);
  p.type('dee@x.test'); await p.add(); assert.match(p.html(), /value="dee@x\.test"/); assert.equal(p.line('dee@x.test'), '');
});
test('somebody asks while the page is open: one word, the dot, and only once', async () => {
  const p = page({ list: LIST().filter(x => x.email !== 'ben@x.test') }); await p.start(); p.clear(); p.cloud.table.push(row('ben@x.test', 'editor', 'ask', 'Ben')); await p.cloud.tell(); assert.deepEqual(p.said.map(s => s[0]), ['Ben wants to link Claude. See People.']); assert.equal(p.dot(), true);
  p.clear(); await p.cloud.tell(); assert.deepEqual(p.said, []); const q = page(); await q.start(); assert.deepEqual(q.said, [], 'who waited already when the page opened: the dot is enough');
});
test('the list could not be read: the window says so, and reads it again when it is opened again', async () => { const p = page(); p.cloud.down = true; await p.start(); p.P.open(); await rest(); assert.match(p.html(), /Could not read the list/); p.cloud.down = false; p.P.open(); await rest(); await rest(); assert.match(p.html(), /ana@x\.test/); });
test('my own Claude: approved shows up by itself, and leaving is told', async () => {
  const p = page({ admin: false, mine: 'ask' }); await p.start(); p.cloud.own = 'edit'; p.looked.n = 0; await p.cloud.tell(); assert.equal(p.P.claude(), 'edit'); assert.ok(p.looked.n); assert.equal(await p.P.leave(), true); assert.equal(p.P.claude(), 'no'); p.cloud.down = true; assert.equal(await p.P.leave(), false);
});
test('without a sign-in nothing is asked and nothing breaks', () => { const p = page(); assert.equal(p.P.claude(), 'no'); assert.equal(p.P.asks(), 0); assert.doesNotThrow(() => p.P.load()); });

/* ---------- found by the check before the launch ---------- */
test('Approve on a request that is gone by now gives nothing, and says so', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); p.cloud.find('ben@x.test').claude = 'no'; await p.press('yes', 'ben@x.test'); assert.equal(p.cloud.find('ben@x.test').claude, 'no'); assert.equal(p.said[0][0], 'This request is gone, so nothing was changed.'); assert.match(p.line('ben@x.test'), /Not linked/);
});
test('View only never opens a Claude again that was turned off a moment ago', async () => { const p = page(); await p.start(); p.P.open(); p.cloud.find('ana@x.test').claude = 'no'; await p.choose('role', 'ana@x.test', 'viewer'); assert.equal(p.cloud.find('ana@x.test').claude, 'no'); assert.equal(p.cloud.find('ana@x.test').role, 'viewer'); });
test('two changes right after each other are written in that order', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); const done = [], slow = f => async (...a) => { const first = !done.length && !slow.used; slow.used = true; if (first) for (let i = 0; i < 9; i++) await rest(); done.push(a.slice(1).join()); return f(...a); }; p.cloud.role = slow(p.cloud.role);
  p.choose('role', 'cat@x.test', 'editor'); await p.choose('role', 'cat@x.test', 'viewer'); for (let i = 0; i < 20; i++) await rest(); assert.deepEqual(done, ['editor', 'viewer']); assert.equal(p.cloud.find('cat@x.test').role, 'viewer'); assert.equal(p.chosen('cat@x.test')[0], 'View only');
});
test('the next person starts with View only again, also after one who may edit', async () => {
  const p = page(); await p.start(); p.P.open(); p.clear(); p.role('editor'); p.type('dee@x.test'); await p.add(); p.type('eve@x.test'); await p.add(); assert.deepEqual(plain(p.writes()), [['add', 'dee@x.test', 'editor'], ['add', 'eve@x.test', 'viewer']]);
  p.role('editor'); p.P.open(); p.clear(); p.type('fay@x.test'); await p.add(); assert.deepEqual(plain(p.writes()), [['add', 'fay@x.test', 'viewer']]);
});

/* ---------- everyone has to be known in Notion ---------- */
const known = (l, ...not) => l.map(p => ({ ...p, notion: !not.includes(p.email) }));
test('People says under a name when Notion does not know that person yet, also under your own', async () => {
  const p = page({ list: known(LIST(), 'ana@x.test', 'new@x.test') }); await p.start(); p.P.open(); assert.match(p.line('ana@x.test'), /ana@x\.test<\/small><small class="pp-n">Not known in Notion yet</); assert.match(p.line('new@x.test'), /Has not signed in yet<\/small><small class="pp-n">Not known in Notion yet</); assert.doesNotMatch(p.line('cat@x.test'), /Not known/); assert.doesNotMatch(p.line('boss@x.test'), /Not known/);
  const q = page({ list: known(LIST(), 'boss@x.test') }); await q.start(); q.P.open(); assert.match(q.line('boss@x.test'), /Not known in Notion yet/);
  const old = page(); await old.start(); old.P.open(); assert.doesNotMatch(old.html(), /Not known in Notion/, 'a database that does not say it: nothing is claimed');
});
test('the switch says who would be kept out before it is turned on, and turning it on asks the page to save it', async () => {
  const p = page({ list: known(LIST(), 'ana@x.test', 'new@x.test') }); await p.start(); p.P.open(); const h = p.html();
  assert.match(h, /<input type="checkbox" id="ppMust" ?>/); assert.match(h, /Everyone must be known in Notion/); assert.match(h, /2 people would not get in: Ana Lee and new@x\.test/); assert.match(h, /data-say="[^"]+"/);
  await p.flip(true); assert.deepEqual(p.rule.set, [true]); assert.match(p.html(), /id="ppMust" checked/); assert.match(p.html(), /2 people cannot open Schedule until Notion knows them: Ana Lee and new@x\.test/);
  await p.flip(false); assert.deepEqual(p.rule.set, [true, false]); assert.match(p.html(), /would not get in/);
  const all = page({ list: known(LIST()) }); await all.start(); all.P.open(); assert.match(all.html(), /Notion knows everyone here/);
});
test('an admin Notion does not know cannot turn the rule on, but can turn it off', async () => {
  const p = page({ list: known(LIST(), 'boss@x.test') }); await p.start(); p.P.open(); assert.match(p.html(), /id="ppMust" disabled/); assert.match(p.html(), /Link Notion in your Profile first/);
  p.rule.on = true; p.P.open(); assert.match(p.html(), /id="ppMust" checked ?>/); await p.flip(false); assert.deepEqual(p.rule.set, [false]);
});
test('a switch that could not be saved goes back', async () => {
  const p = page({ list: known(LIST()) }); await p.start(); p.P.open(); p.rule.refuse = true; await p.flip(true); assert.doesNotMatch(p.html(), /id="ppMust" checked/);
});
