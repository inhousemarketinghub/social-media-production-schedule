const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), app = read('js/app.js'), editor = read('js/editor.js'), feedback = read('js/feedback.js');
const local = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)(?:\?v=(\w+))?"/g)];

test('scripts load in the order they need each other, and the app starts last', () => {
  const order = local.map(m => m[1]).filter(f => f.endsWith('.js'));
  assert.deepEqual(order, ['js/feedback-rules.js', 'js/feedback.js', 'js/schedule-rules.js', 'js/motion.js', 'js/app.js', 'js/editor.js']);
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
  const used = [...(app + editor + feedback).matchAll(/\$\('#([A-Za-z]\w*)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(used)].filter(id => !ids.has(id) && !drawn.has(id)), []);
});

test('the undo keys reach the open editor, and say so when there is nothing to undo', () => {
  assert.match(app, /ov\.id === 'taskOv'[^\n]*stepEditor\(/); assert.match(app, /Nothing to undo/);
  assert.match(editor, /function stepEditor\(/);
});
test('the editor offers only the stages that suit the type', () => {
  assert.match(editor, /SR\.stagesFor\(ed\.type\)\.includes\(s\.id\)/);
});
