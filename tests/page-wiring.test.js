const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), app = read('js/app.js'), editor = read('js/editor.js'), feedback = read('js/feedback.js'), top = read('js/top.js');
const local = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)(?:\?v=(\w+))?"/g)];

test('scripts load in the order they need each other, and the app starts last', () => {
  const order = local.map(m => m[1]).filter(f => f.endsWith('.js'));
  assert.deepEqual(order, ['js/feedback-rules.js', 'js/feedback.js', 'js/schedule-rules.js', 'js/motion.js', 'js/sea.js', 'js/app.js', 'js/top.js', 'js/editor.js']);
  assert.ok(html.indexOf('<script>boot()</script>') > html.indexOf('js/editor.js'));
});

test('every local file exists and carries the same version, so nobody runs a mix of old and new', () => {
  local.forEach(m => assert.ok(fs.existsSync(path.join(__dirname, '..', m[1])), m[1]));
  assert.equal(new Set(local.map(m => m[2])).size, 1); assert.ok(local[0][2]);
});

test('a Feedback error cannot stop the schedule from loading', () => {
  assert.match(app, /try \{ Feedback\.start\(/);
});

test('settings always go through withDefaults', () => {
  const sets = app.match(/state\.settings = (?!value\b)[^;]+/g);
  assert.ok(sets.length >= 1); sets.forEach(x => assert.match(x, /^state\.settings = SR\.withDefaults\(/));
  /* What comes from the database, and what the dialog saves. */
  assert.match(app, /m\.key === 'settings' \? SR\.withDefaults\(/); assert.match(app, /const next = SR\.withDefaults\([^;]+;\s*(?:\/\*[^*]*\*\/\s*)?[^\n]*commitMeta\('Settings', 'settings', next\)/);
});

test('every fixed element the scripts look up is on the page', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  /* Drawn by the scripts themselves. */
  const drawn = new Set([...(app + editor).matchAll(/\bid="([A-Za-z]\w*)"/g)].map(m => m[1]));
  const used = [...(app + editor + feedback + top).matchAll(/\$\('#([A-Za-z]\w*)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(used)].filter(id => !ids.has(id) && !drawn.has(id)), []);
});

test('the undo keys reach the open editor, and say so when there is nothing to undo', () => {
  assert.match(app, /ov\.id === 'taskOv'[^\n]*stepEditor\(/); assert.match(app, /Nothing to undo/);
  assert.match(editor, /function stepEditor\(/);
});
test('the editor offers only the stages that suit the type', () => {
  assert.match(editor, /SR\.stagesFor\(ed\.type\)\.includes\(s\.id\)/);
});

test('the top: one toolbar, the filters in a panel, the unread feedback count on the account button', () => {
  assert.match(html, /<button[^>]*id="meBtn"[\s\S]*?id="fbCount"[\s\S]*?<\/button>/);
  const bar = html.match(/<nav class="bar"[\s\S]*?<\/nav>/)[0], panel = html.match(/id="fPanel"[\s\S]*?\n  <\/div>/)[0];
  ['prevBtn', 'navTitle', 'nextBtn', 'todayBtn', 'navExtra', 'undoBtn', 'redoBtn', 'filterBtn', 'viewBtn', 'addBtn'].forEach(id => assert.ok(bar.includes(`id="${id}"`), id));
  ['fBrand', 'fType', 'fOwner', 'fMonth', 'fStatus', 'fClear'].forEach(id => assert.ok(panel.includes(`id="${id}"`), id));
});
test('Generate a month still opens from the template', () => {
  assert.match(app, /id="applyBtn"/); assert.match(app, /\$\('#batchSum'\)\.addEventListener\('click'[^\n]*#applyBtn[^\n]*openOv\('#applyOv'/);
});

test('the schedule opens on the Matrix with finished work hidden, every time', () => {
  const start = app.match(/let ui = \{[\s\S]*?\n\};/)[0]; assert.match(start, /view: 'schedule', sub: 'matrix'/); assert.match(start, /status: 'open'/);
  const kept = app.match(/const KEEP_UI = \[([^\]]*)\]/)[1]; assert.doesNotMatch(kept, /'(?:sub|status|view)'/);
});
test('how much of a week is done counts the hidden ones too', () => {
  assert.match(app, /const every = at\(all\.filter\(t => visible\(t, true\)\), sp\)/); assert.match(app, /every\.filter\(SR\.stageDone\)\.length\}\/\$\{every\.length\} done/);
});

test('people are picked from Notion, never typed into a list of our own', () => {
  assert.match(html, /<select id="sSpec">/); assert.doesNotMatch(html + app + editor, /sTeam|addName|input: 'Someone else'/);
  assert.match(editor, /SR\.applyWho\(/); assert.match(editor, /placeholder="Name \(optional\)"/); assert.match(editor, /SR\.teamOptions\(state\.people, allTasks\(\), specialist\(\)\)/);
});
test('the page uses the new kind of public key: the old kind is switched off at the end of 2026', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/app.js'), 'utf8');
  assert.match(src, /const SB_KEY = 'sb_publishable_[\w-]+';/); assert.doesNotMatch(src, /eyJ[\w-]{10,}\./); assert.doesNotMatch(src, /sb_secret_/);
});
