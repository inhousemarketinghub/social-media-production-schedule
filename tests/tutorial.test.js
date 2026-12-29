/* The tutorial on the page: that it cannot change the schedule, where it stands, and that only one thing asks for attention at a time. How it looks and moves is
   checked in a browser; this is what must never break without anybody noticing. */
const { bare } = require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), read = f => { const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); return f.startsWith('js/') ? bare(s) : s; };
const app = read('js/app.js'), code = read('js/tutorial.js'), html = read('index.html'), css = read('css/app.css'), buddy = read('js/buddy.js'), sea = read('js/sea.js');

test('while it runs nothing is saved, whoever asks for it: not a card, not the settings, not an undo', async () => {
  const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, a); return app.slice(i, j); }, src = cut('const practising', '\n') + '\n' + cut('async function step(', 'const undo = ') + cut('async function commit(', '/* The same change on top') + cut('async function commitMeta(', 'const saveTemplate');
  const run = on => { const wrote = [], w = { Tutorial: { on: () => on } }, stack = [{ label: 'x', ops: [{ kind: 'settings', was: { a: 1 }, now: { a: 2 } }] }]; const f = new Function('window', 'Tutorial', 'wrote', 'stack', `let undoBusy = false, broke = ''; const canWrite = true, state = { tasks: {} }, undoStack = [], clone = x => x == null ? x : JSON.parse(JSON.stringify(x)), pushUndo = () => ({}), dropStep = () => {}, updateUndoBtn = () => {}, allTasks = () => [], toast = () => {}, buddy = () => {}, Invite = { after() {} }, notice = () => {}, again = () => {}, metaVal = () => ({ a: 2 }), saveMeta = async k => { wrote.push(k); return true; }, write = async l => { wrote.push('tasks'); return true; }, SR = { takenOver: () => new Set(), merge: (a, b) => b, equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) }; ${src}; return { commit, commitMeta, step: () => step(stack, [], 'Undone') };`)(w, w.Tutorial, wrote, stack); return { f, wrote }; };
  const a = run(true); assert.equal(await a.f.commit('x', [{ id: 'a' }]), false); assert.equal(await a.f.commitMeta('x', 'settings', {}), false); await a.f.step(); assert.deepEqual(a.wrote, []);
  const b = run(false); assert.equal(await b.f.commit('x', [{ id: 'a' }]), true); assert.equal(await b.f.commitMeta('x', 'settings', {}), true); await b.f.step(); assert.deepEqual(b.wrote, ['tasks', 'settings', 'settings'], 'without it all three are saved: the test would notice');
});
test('every way into the save path goes through one of those three; the switch in People is the only other one, and the page is inert meanwhile', () => {
  const calls = n => [...app.matchAll(new RegExp(`(?<!function )(?<![\\w.])${n}\\(`, 'g'))].map(m => app.slice(app.lastIndexOf('\n', m.index) + 1, m.index + 60));
  calls('write').forEach(l => assert.match(l, /jobs\.push\(\(\) => write\(|saving = write\(/, l)); calls('saveMeta').forEach(l => assert.match(l, /jobs\.push\(\(\) => saveMeta\(|ok = await saveMeta\(key, value\)|setMust: async v => \{ const ok = await saveMeta\(/, l));
});
test('its samples are never put among the cards of the schedule, and it writes nothing but what was seen', () => {
  assert.doesNotMatch(code.replace(/\/\*[\s\S]*?\*\//g, ''), /state\.tasks|state\.template\.tasks\s*=|state\.settings|commit\(|saveMeta|saveTemplate|\bwrite\(|sb\.|functions\.invoke|\.from\(/); assert.deepEqual([...code.matchAll(/Look\.set\(([^)]*)\)/g)].map(m => m[1]), ['{ tour }']); assert.match(code, /id: 'tutorial-' \+ id, cid: 'tutorial', brand: 'Demo'/);
  [...code.matchAll(/startEditor\((\{[^\n]*)/g)].forEach(m => assert.match(m[1], /^\{ practice: true,/)); assert.equal((code.match(/startEditor\(/g) || []).length, 2);
});
test('the page below hears nothing: all of it is inert, the keys end here, and it is put back afterwards', () => {
  assert.match(code, /frozen = \[\.\.\.document\.body\.children\]\.filter\(n => n !== el && !n\.inert/); assert.match(code, /n\.inert = true/); assert.match(code, /frozen\.forEach\(n => \{ n\.inert = false; \}\)/); assert.match(code, /if \(!on\(\)\) \{[^\n]*return; \} e\.stopImmediatePropagation\(\);/); assert.match(code, /\}, true\);\n  \/\* The frame/, 'before anybody else hears them');
  assert.match(code, /function put\(\) \{[^\n]*Object\.assign\(ui, was\); render\(\);[^\n]*scrollTo\(0, y\)/); assert.doesNotMatch(code, /saveUi/);
  const z = s => Number(css.match(new RegExp(`(?:^|\\n)${s.replace(/[.#]/g, '\\$&')}\\{[^}]*z-index:(\\d+)`))[1]); for (const s of ['.ov', '.menu', '.toast', '.gate', '.pop']) assert.ok(z('#tut') > z(s), s);
});
test('in the account menu, beside Feedback; nothing of it stands on the page itself', () => {
  const page = html.match(/<div class="page" id="page">[\s\S]*?<main id="viewRoot">/)[0]; assert.doesNotMatch(page, /tut/i); assert.match(html, /<div class="ov" id="tutOv">[\s\S]*?<h3 id="tutTitle">Tutorial<\/h3>[\s\S]*?id="tutBody"/); assert.match(read('js/top.js'), /\{ v: 'tutorial', l: 'Tutorial' \}, \{ v: 'feedback', l: 'Feedback'/);
});
test('the buddies keep quiet meanwhile and what moves behind the page stands still', () => {
  assert.match(css, /body\.tut-on #bd,body\.tut-on \.bd-tab\{opacity:0;visibility:hidden/); assert.match(buddy, /const tutored = \(\) => document\.body\.classList\.contains\('tut-on'\)/); assert.match(buddy, /const busy = now => !!\(tutored\(\) \|\|/); assert.match(buddy, /if \(tutored\(\) \|\| !set\.help/); assert.match(buddy, /if \(document\.hidden \|\| tutored\(\)\)/);
  assert.match(sea, /const falls = \(\) => drift && !hushed/); assert.match(sea, /flows = \(\) => moving && !hushed/); assert.match(code, /Sea\.hush\(true\)/); assert.match(code, /Sea\.hush\(false\)/);
});
test('it gives way to the sign-in and to the screen that asks for Notion, and does without a buddy', () => {
  assert.match(code, /\$\('#gate'\)\.classList\.contains\('show'\) \|\| \$\('#needLink'\)\.classList\.contains\('show'\)\) \{ stop\(\)/); assert.match(code, /'\.gate\.show,\.ov\.show,\.menu\.show,\.fpanel\.show'/); assert.match(code, /const b = Look\.get\(\)\.buddy, k = b\.on && b\.who\[0\]; try \{ return k \? BuddyBodies\.picture\(k\) : ''; \} catch/); assert.match(code, /onerror = e => \{ e\.currentTarget\.hidden = true; \}/);
});
test('a finger has room: every button of it is at least 44 high on a phone', () => {
  assert.match(css, /@media \(max-width:600px\)\{\.tut-b\{[^}]*\}\.tut-b footer \.btn\{min-height:44px/); assert.match(css, /@media \(pointer:coarse\)\{\.tut-b footer \.btn\{min-height:44px\}\}/); assert.match(css, /\.tut-x::after\{content:"";position:absolute;inset:-10px -12px\}/); assert.match(css, /\.btn\.wide\{width:100%;min-height:44px/);
});
test('a message that comes meanwhile waits: "Try again" after a save that failed is still there afterwards, also when it was there before', () => {
  const src = app.slice(app.indexOf('let heldToast'), app.indexOf('/* The buddies hear')), run = new Function('$', 'state', `const setTimeout = () => 0, clearTimeout = () => {}, practising = () => state.on; ${src}; return { toast, holdToast };`);
  const cls = new Set(), said = [], box = { classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle: (c, v) => { if (v) cls.add(c); else cls.delete(c); } }, set textContent(v) { said.push(v); }, get firstChild() { return {}; }, get children() { return [{}, {}, {}]; } }, st = { on: false }, m = run(() => box, st), again = { label: 'Try again', run() {} };
  m.toast('Could not save', 100, again); m.holdToast(true); assert.ok(!cls.has('show')); st.on = true; m.toast('Something small'); assert.ok(!cls.has('show'), 'not behind the shade'); st.on = false; said.length = 0; assert.equal(m.holdToast(false), true); assert.deepEqual([said.pop(), cls.has('show')], ['Could not save', true]);
  cls.delete('show'); m.toast('Moved'); m.holdToast(true); assert.equal(m.holdToast(false), false, 'a message without anything to press is over by then');
});
