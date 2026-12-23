const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), app = read('js/app.js'), editor = read('js/editor.js'), feedback = read('js/feedback.js'), top = read('js/top.js'), notion = read('js/notion.js'), look = read('js/look.js'), calendar = read('js/calendar.js'), reminders = read('js/reminders.js'), template = read('js/template.js');
const local = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)(?:\?v=(\w+))?"/g)];

test('scripts load in the order they need each other, and the app starts last', () => {
  const order = local.map(m => m[1]).filter(f => f.endsWith('.js'));
  assert.deepEqual(order, ['js/feedback-rules.js', 'js/feedback.js', 'js/schedule-rules.js', 'js/motion.js', 'js/sea.js', 'js/look-rules.js', 'js/look.js', 'js/dust.js', 'js/app.js', 'js/top.js', 'js/editor.js', 'js/notion.js', 'js/calendar-rules.js', 'js/calendar.js', 'js/template-rules.js', 'js/template.js', 'js/reminders.js']);
  assert.ok(html.indexOf('<script>boot()</script>') > html.indexOf('js/reminders.js'));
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
  const drawn = new Set([...(app + editor + notion + look + calendar + template + reminders).matchAll(/\bid="([A-Za-z]\w*)"/g)].map(m => m[1]));
  const used = [...(app + editor + feedback + top + notion + look + calendar + template + reminders).matchAll(/(?:\$\('#|\$id\(')([A-Za-z]\w*)/g)].map(m => m[1]);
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
  assert.match(app, /id="applyBtn"/); assert.match(app, /\$\('#batchSum'\)\.addEventListener\('click'[^\n]*#applyBtn[^\n]*Template\.askMonth\(/); assert.match(template, /openOv\('#applyOv'/);
});
test('the template has one way to look at it and one sheet: nothing of the old one is left', () => {
  assert.match(app, /tpl \? Template\.view\(\) : scheduleView\(\)/); assert.match(html, /id="tplOv"[\s\S]*?id="tplBody"[\s\S]*?id="tDel"[\s\S]*?id="tSave"/);
  assert.doesNotMatch(app + editor + top + template, /tplSub|tplWeeks|openTplTask|moveTpl|tplTasks|o\.tpl|ed\.tpl|dataset\.tpl|planTpl/);
});
test('a click, a drag, the right-click menu and closing all know a line of the template', () => {
  assert.match(app, /Template\.open\(/); assert.match(app, /Template\.move\(line, src\.stage/); assert.match(app, /Template\.menu\(el, x, y\)/); assert.match(app, /ov\.id === 'tplOv'\) Template\.close\(\)/);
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

test('no way to write to Notion from the page, and no key to it: only the sync has both', () => {
  const all = html + app + editor + top + notion + feedback; assert.doesNotMatch(all, /ntn_|secret_[A-Za-z0-9]|api\.notion\.com|service_role/);
  assert.match(notion, /functions\.invoke\('notion-sync'/); assert.doesNotMatch(notion, /\.from\([^;]*\)\.(?:insert|upsert|update|delete)\(/);
});
test('Notion on the page: status, what was deleted, the choice when many were deleted, and the projects', () => {
  const set = html.match(/id="setOv"[\s\S]*?id="weeksOv"/)[0], page = html.match(/<div class="page" id="page">[\s\S]*?<header class="top">/)[0];
  ['nHead', 'nState', 'nIssues', 'nTrash', 'projRows'].forEach(id => assert.ok(set.includes(`id="${id}"`), id)); assert.match(page, /id="nBar"[^>]*role="status"[^>]*hidden/); assert.doesNotMatch(html + app, /notionRows/);
  const rev = html.match(/id="revOv"[\s\S]*?<\/footer>/)[0]; assert.match(rev, /data-n="revdel"/); assert.match(rev, /data-n="revback"/);
  const acts = notion.match(/const act = \{[\s\S]*?\n  \};/)[0], used = new Set([...(html + notion).matchAll(/data-n="(\w+)"/g)].map(m => m[1])); used.forEach(a => assert.match(acts, new RegExp(`\\b${a}:`), a));
});
test('every task and every link is read, not only the first thousand', () => {
  assert.match(app, /SR\.readAll\(last => \{ const q = sb\.from\('sm_tasks'\)/); assert.doesNotMatch(app, /from\('sm_tasks'\)\.select\('\*'\)[,;)]/); assert.match(notion, /SR\.readAll\(/);
});

test('the ways to look at the schedule', () => {
  const at = n => app.match(new RegExp(`\\b${n} = \\[(.*?)\\];`))[1]; assert.deepEqual([...at('SUBS').matchAll(/l: '([^']+)'/g)].map(m => m[1]), ['To-do', 'Board', 'Calendar', 'Workload']);
});
test('My view goes with the account, and the page asks again when it is opened again', () => {
  assert.match(app, /Look\.use\(Look\.cloud\(sb, email\), session\.user\.id\)/); assert.match(app, /async function catchUp\(\)[^\n]*Look\.pull\(\)/); assert.match(look, /from\('sm_user_settings'\)/);
});
test('from a Notion message to its place in Settings: the page for everyone is in front', () => {
  assert.match(notion, /openSettings\(\$\('#meBtn'\), 'all'\)/); const all = html.match(/id="setAll"[\s\S]*?<footer/)[0]; ['nHead', 'nIssues', 'projRows'].forEach(id => assert.ok(all.includes(`id="${id}"`), id));
});
test('phone reminders: an app for the Home Screen, and the helper that shows a message', () => {
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/); assert.match(html, /<link rel="apple-touch-icon"[^>]*href="apple-touch-icon\.png">/); assert.match(reminders, /serviceWorker\.register\('sw\.js'\)/); assert.match(app, /async function signOut\(\) \{ await Reminders\.leave\(\); await sb\.auth\.signOut\(\{ scope: 'local' \}\)/);
});

test('two Assets boxes in one week each say when they are due', () => {
  const cut = (from, to) => { const a = app.indexOf(from), b = app.indexOf(to, a); assert.ok(a > 0 && b > a, from); return app.slice(a, b); };
  const box = (due, id) => ({ key: id, ym: '2026-12', w: 4, due, late: false, items: [{ shoot: { id, cid: id, brand: 'x', item: 'Reels' } }] });
  const draw = new Function('assets', 'state', `const visible = () => true, logoHtml = () => '', brandOf = () => ({}), SR = { dayShort: d => d }, esc = String, Look = { of: () => '' }, itemType = String, doneCls = () => '', tickHtml = () => '', nameOf = t => t.id; ${cut('function assetHtml(', 'const cardsHtml =')} return assetsIn('2026-12', 4);`);
  const html = draw({ boxes: [box('2026-12-24', 'a'), box('2026-12-25', 'b')] }, { tasks: {} });
  assert.match(html, /Due 2026-12-24/); assert.match(html, /Due 2026-12-25/);
});
