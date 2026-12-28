/* The Settings window: a first page with a few rows and a page behind each, and what happens to changes that are not saved yet. With stand-ins for the page. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../js/settings.js'), 'utf8'), rest = () => new Promise(r => setImmediate(r));

function page({ canWrite = true, isAdmin = canWrite, signedIn = true, where = 'app', state = { text: 'Synced 3 min ago', bad: false }, answer = null, lang = 'en', keeps = true } = {}) {
  const nodes = {}, closed = [], asked = [], panels = [], opened = [], pros = [], phones = [];
  const node = k => ({ id: k.slice(1), hidden: false, textContent: '', html: '', setAttribute(k, v) { this[k] = v; }, scrollTop: 0, value: '', hear: {}, classList: { on: false, contains() { return this.on; } }, addEventListener(t, f) { this.hear[t] = f; }, querySelector: () => null, animate() {}, focus() { nodes.focus = this.id; } }), at = k => nodes[k] = nodes[k] || node(k);
  const form = { brands: [{ id: 'dc', name: 'DC', short: 'DC', notion: 'n1' }], specialistId: '', assetLead: 1, workDays: 5, subtitle: '' }; let typing = false;
  const ctx = { $: at, esc: String, canWrite, isAdmin, session: signedIn ? { user: { id: 'u1' } } : null, sForm: () => JSON.parse(JSON.stringify(form)), sFacts: () => ({ brands: '2 logos', plan: 'Yiwen, 5 days' }), closeOv: k => { closed.push(k); at(k).classList.on = false; }, ask: async (...a) => { asked.push(a[0]); return answer; }, Motion: { morph: (el, h) => { el.html = h; }, calm: () => true, thumbs() {} },
    Look: { pic: () => '<svg></svg>', glance: () => 'Light<dots>', panel: () => panels.push(ctx.Settings.page()), shut() {} }, Buddy: { glance: () => 'faces' }, Profile: { page: () => pros.push(ctx.Settings.page()), glance: () => 'Mei Ling' }, Reminders: { page: add => phones.push(add) }, Notion: { where: () => where, state: () => state, typing: () => typing, openIn: v => opened.push(v), settings() {} } };
  const trip = [], store = {}; let kept = lang; Object.assign(ctx, { Lang: { now: lang, zh: lang === 'zh', kept: () => kept }, saveQueue: Promise.resolve().then(() => trip.push('saved')), location: { reload: () => trip.push('again') }, sessionStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, toast: t => trip.push(t), openSettings: () => trip.push('open'), document: { body: { animate: () => ({ finished: Promise.resolve() }) } } }); ctx.Look.set = o => { trip.push('set ' + o.lang); if (keeps) kept = o.lang; };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const S = ctx.Settings; at('#setOv').classList.on = true; S.show();
  const row = p => at('#setHome').hear.click({ target: { closest: () => ({ dataset: { page: p } }) } });
  return { trip, store, speak: async v => { at('#setHome').hear.change({ target: { id: 'sLang', value: v } }); for (let i = 0; i < 8; i++) await rest(); }, phones, S, at, form, closed, asked, panels, opened, pros, row, type: v => { typing = v; }, title: () => at('#setTitle').textContent, home: () => at('#setHome').html, seen: () => ['#setHome', '#proBody', '#setMine', '#remBody', '#setBrands', '#setPlan', '#setNotion'].filter(k => !at(k).hidden), save: () => !at('#setFootAll').hidden };
}

const pages = p => [...p.home().matchAll(/data-page="(\w+)"/g)].map(m => m[1]), heads = h => [...h.matchAll(/<h4 class="gh">([^<]*)<\/h4>/g)].map(m => m[1]), rows = h => [...h.matchAll(/class="two"[^>]*>([^<]+)<small>([^<]+)</g)].map(m => [m[1], m[2]]);
test('it opens on a short list in two groups: You, what is only yours, then Team, what everybody shares', () => {
  const p = page(), h = p.home(); assert.deepEqual(pages(p), ['profile', 'appearance', 'buddy', 'notify', 'brands', 'plan', 'notion']); assert.deepEqual(heads(h), ['You', 'Team']); assert.deepEqual(p.seen(), ['#setHome']); assert.equal(p.title(), 'Settings'); assert.equal(p.at('#setBack').hidden, true);
  assert.deepEqual(rows(h), [['Profile', 'Your name, picture and linked accounts'], ['Appearance', 'Theme, background and cards'], ['Buddy', 'Who keeps you company'], ['Language', 'For everything but the buddies'], ['Notifications', 'What your phone tells you, and when'], ['Open Notion pages in', 'Only on this computer'], ['Projects', 'Names, logos and their match in Notion'], ['Planning', 'Specialist, work days, assets'], ['Notion', 'How it is doing, and what was deleted']]);
  const at = x => h.indexOf(x); assert.ok(at('>You<') < at('data-page="profile"') && at('data-page="buddy"') < at('id="nOpen"') && at('id="nOpen"') < at('>Team<') && at('>Team<') < at('data-page="brands"'));
  assert.doesNotMatch(h, /Only for you|Working Buddy|>Sync<|Admin only|>Cards<|>Background</, 'the names from before are gone');
});
test('each row says how it is now, and a stopped sync stands out', () => {
  const h = page().home(); ['Mei Ling', 'Light<dots>', 'faces', '2 logos', 'Yiwen, 5 days', 'Synced 3 min ago'].forEach(x => assert.ok(h.includes(x), x)); assert.doesNotMatch(h, /class="nv late"/); assert.match(page({ state: { text: 'Stopped', bad: true } }).home(), /class="nv late">Stopped/);
});
test('everybody sees what they can change and nothing else: an editor has Notion alone under Team, a viewer no Team at all, and one line tells the admin which rows are theirs', () => {
  assert.match(page().home(), /<p class="gf">Only admins see Projects and Planning\. What you change there changes for the whole team\.<\/p>$/);
  const e = page({ isAdmin: false }); assert.deepEqual(pages(e), ['profile', 'appearance', 'buddy', 'notify', 'notion']); assert.deepEqual(heads(e.home()), ['You', 'Team']); assert.doesNotMatch(e.home(), /admin|whole team/i);
  const v = page({ canWrite: false }); assert.deepEqual(pages(v), ['profile', 'appearance', 'buddy', 'notify']); assert.deepEqual(heads(v.home()), ['You']); assert.doesNotMatch(v.home(), /admin|whole team|not change/i);
});
test('nobody signed in has no profile: no row, and no way in from elsewhere', () => {
  const p = page({ signedIn: false }); assert.deepEqual(pages(p), ['appearance', 'buddy', 'brands', 'plan', 'notion']); p.S.show('profile'); assert.deepEqual(p.seen(), ['#setHome']); assert.deepEqual(p.pros, []);
});
test('a page somebody has no row for does not open from anywhere else either', () => {
  const e = page({ isAdmin: false }); ['brands', 'plan'].forEach(x => { e.S.show(x); assert.deepEqual(e.seen(), ['#setHome'], x); }); e.S.show('notion'); assert.deepEqual(e.seen(), ['#setNotion']); const v = page({ canWrite: false }); v.S.show('notion'); assert.deepEqual(v.seen(), ['#setHome']);
});
test('a row leads to its page and Back to the list; the parts of My view are drawn for the page that is open', () => {
  const p = page(); p.row('appearance'); assert.deepEqual(p.seen(), ['#setMine']); assert.equal(p.title(), 'Appearance'); assert.equal(p.at('#setBack').hidden, false); assert.equal(p.panels.at(-1), 'appearance');
  p.at('#setBack').hear.click(); assert.deepEqual(p.seen(), ['#setHome']); p.row('buddy'); assert.deepEqual(p.seen(), ['#setMine']); assert.equal(p.title(), 'Buddy'); assert.equal(p.panels.at(-1), 'buddy'); p.row('brands'); assert.deepEqual(p.seen(), ['#setBrands']); assert.equal(p.title(), 'Projects');
});
test('the profile is a page like the others: its row opens it, the profile draws itself, Back leads to the list', () => {
  const p = page(); p.row('profile'); assert.deepEqual(p.seen(), ['#proBody']); assert.equal(p.title(), 'Profile'); assert.equal(p.at('#setBack').hidden, false); assert.deepEqual(p.pros, ['profile']); assert.equal(p.save(), false, 'nothing of it waits for Save');
  p.at('#setBack').hear.click(); assert.deepEqual(p.seen(), ['#setHome']); p.S.show('profile'); assert.deepEqual(p.seen(), ['#proBody']); assert.deepEqual(p.pros, ['profile', 'profile']); p.row('buddy'); assert.deepEqual(p.pros.length, 2, 'only while it is the page');
});
test('it can open on one page straight away, and an unknown one is the list', () => { const p = page(); p.S.show('notion'); assert.deepEqual(p.seen(), ['#setNotion']); p.S.show('nothing'); assert.deepEqual(p.seen(), ['#setHome']); p.S.show('buddy'); assert.deepEqual(p.seen(), ['#setMine']); });
test('the pages that became sections are still found by their old names: Background and Cards open Appearance, at their heading', () => {
  const p = page(), sheet = {}, box = p.at('#setBody'), at = { '[data-sec="bg"]': { offsetTop: 300, offsetParent: sheet }, '[data-sec="cards"]': { offsetTop: 700, offsetParent: sheet } }; Object.assign(box, { offsetTop: 60, offsetParent: sheet }); p.at('#setMine').querySelector = s => at[s] || null;
  for (const [old, y] of [['bg', 232], ['cards', 632]]) {
    p.S.show(old); assert.equal(p.S.page(), 'appearance', old); assert.deepEqual(p.seen(), ['#setMine']); assert.equal(p.title(), 'Appearance'); assert.equal(p.panels.at(-1), 'appearance'); assert.equal(box.scrollTop, y, old + ' from outside');
    p.S.show(); box.scrollTop = 40; p.S.go(old); assert.equal(p.S.page(), 'appearance'); assert.equal(box.scrollTop, y, old + ' from the list'); p.S.go(''); assert.equal(box.scrollTop, 40, 'and the list is where it was left');
    p.row(old); assert.equal(p.S.page(), 'appearance', 'a row drawn before the change'); assert.equal(box.scrollTop, y); p.S.go('');
  }
  p.S.show('appearance'); assert.equal(box.scrollTop, 0, 'by its own name: from the top'); p.S.go('buddy'); assert.equal(box.scrollTop, 0);
  /* A scroller that is the frame of its own content measures from itself. */
  box.offsetParent = {}; at['[data-sec="bg"]'].offsetParent = box; p.S.show('bg'); assert.equal(box.scrollTop, 292);
  /* The heading is not there (the page did not draw): the top, and no mistake. */
  p.at('#setMine').querySelector = () => null; p.S.show('cards'); assert.equal(box.scrollTop, 0); assert.equal(p.S.page(), 'appearance');
});
test('where Notion pages open is chosen on the list; a device with nothing to choose has no such row', () => {
  const p = page({ where: 'web' }); assert.match(p.home(), /<option value="web" selected>Browser/); p.at('#setHome').hear.change({ target: { id: 'nOpen', value: 'app' } }); assert.deepEqual(p.opened, ['app']); assert.doesNotMatch(page({ where: '' }).home(), /nOpen/);
});
test('Save is only there when something waits for it, and it stays while other pages are looked at', () => {
  const p = page(); assert.equal(p.save(), false); p.form.workDays = 4; p.at('#setOv').hear.input(); assert.equal(p.save(), true); p.row('appearance'); assert.equal(p.save(), true); p.row('profile'); assert.equal(p.save(), true); p.form.workDays = 5; p.at('#setOv').hear.input(); assert.equal(p.save(), false);
});
test('a Notion link saves itself with its tick, so only one that is still being typed waits for Save', () => { const p = page(); p.form.brands[0].notion = 'n2'; p.S.foot(); assert.equal(p.save(), false); p.type(true); p.S.foot(); assert.equal(p.save(), true); });
test('closing with changes that are not saved asks first; without any it just closes', async () => {
  const p = page(); await p.S.close(); assert.deepEqual([p.asked.length, p.closed], [0, ['#setOv']]);
  const q = page(); q.form.subtitle = 'x'; await q.S.close(); assert.deepEqual([[...q.asked], q.closed], [['Discard changes?'], []]); const r = page({ answer: 'go' }); r.form.subtitle = 'x'; await r.S.close(); assert.deepEqual(r.closed, ['#setOv']);
  const v = page({ canWrite: false }); v.form.subtitle = 'x'; await v.S.close(); assert.deepEqual([v.asked.length, v.closed], [0, ['#setOv']], 'nothing they typed could be saved');
});
test('nothing is drawn while the window is closed', async () => { const p = page(); p.at('#setOv').classList.on = false; p.at('#setHome').html = 'old'; p.S.draw(); await rest(); assert.equal(p.at('#setHome').html, 'old'); });
test('Notifications has a page, and the steps to add a phone one behind it: Back leads there first, then to the list', () => {
  const p = page(), back = () => p.at('#setBack').hear.click(); p.row('notify'); assert.deepEqual(p.seen(), ['#remBody']); assert.equal(p.title(), 'Notifications'); assert.deepEqual(p.phones, [false]);
  p.S.go('phone'); assert.deepEqual(p.seen(), ['#remBody']); assert.equal(p.title(), 'Add phone'); assert.deepEqual(p.phones, [false, true]); assert.equal(p.at('#setBack')['aria-label'], 'Back to Notifications'); back(); assert.equal(p.title(), 'Notifications'); assert.deepEqual(p.phones, [false, true, false]); back(); assert.deepEqual(p.seen(), ['#setHome']);
});

/* ---------- the language ---------- */
test('Language stands under Buddy, with each language under its own name, and says which one is on', () => {
  const h = page().home(), at = x => h.indexOf(x); assert.ok(at('data-page="buddy"') < at('id="sLang"') && at('id="sLang"') < at('data-page="notify"')); assert.match(h, /<option value="en" selected lang="en">English<\/option><option value="zh" lang="zh">中文<\/option>/); assert.match(page({ lang: 'zh' }).home(), /<option value="zh" selected/); assert.match(page({ canWrite: false }).home(), /id="sLang"/, 'also for who only looks');
});
test('another language: kept, what is being saved is finished, and the page is loaded again with Settings open where it was', async () => {
  const p = page(); await p.speak('zh'); assert.deepEqual(p.trip.filter(x => x !== 'saved'), ['set zh', 'again']); assert.ok(p.trip.indexOf('saved') < p.trip.indexOf('again')); p.S.back(); assert.equal(p.trip.at(-1), 'open'); const n = p.trip.length; p.S.back(); assert.equal(p.trip.length, n, 'only once'); const q = page(); await q.speak('en'); assert.deepEqual(q.trip.filter(x => x !== 'saved'), [], 'the same one: nothing happens');
});
test('something for the whole team is not saved yet: asked first, and Keep editing changes nothing', async () => {
  const p = page(); p.form.workDays = 4; await p.speak('zh'); assert.deepEqual(p.asked, ['Discard changes?']); assert.ok(!p.trip.includes('again') && !p.trip.includes('set zh')); const q = page({ answer: 'go' }); q.form.workDays = 4; await q.speak('zh'); assert.ok(q.trip.includes('again'));
});
test('a browser that keeps nothing: said, and the page is not loaded for nothing', async () => { const p = page({ keeps: false }); await p.speak('zh'); assert.ok(!p.trip.includes('again')); assert.ok(p.trip.some(x => /could not keep/.test(x))); });
