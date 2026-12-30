const { bare } = require('./words.js');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => { const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); return f.startsWith('js/') ? bare(s) : s; };
const html = read('index.html'), app = read('js/app.js'), editor = read('js/editor.js'), feedback = read('js/feedback.js'), top = read('js/top.js'), notion = read('js/notion.js'), look = read('js/look.js'), calendar = read('js/calendar.js'), reminders = read('js/reminders.js'), template = read('js/template.js'), buddy = read('js/buddy.js'), profile = read('js/profile.js'), people = read('js/people.js'), settings = read('js/settings.js'), invite = read('js/invite.js');
const local = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)(?:\?v=(\w+))?"/g)];

test('scripts load in the order they need each other, and the app starts last', () => {
  const order = local.map(m => m[1]).filter(f => f.endsWith('.js'));
  assert.deepEqual(order, ['js/lang-zh.js', 'js/lang.js', 'js/feedback-rules.js', 'js/feedback.js', 'js/schedule-rules.js', 'js/motion.js', 'js/sea.js', 'js/buddy-rules.js', 'js/food-rules.js', 'js/profile-rules.js', 'js/invite-rules.js', 'js/numerals.js', 'js/festival.js', 'js/scenery.js', 'js/tutorial-rules.js', 'js/notice-rules.js', 'js/backdrop-rules.js', 'js/look-rules.js', 'js/backdrop.js', 'js/look.js', 'js/dust.js', 'js/app.js', 'js/invite.js', 'js/profile.js', 'js/people.js', 'js/top.js', 'js/editor.js', 'js/notion.js', 'js/settings.js', 'js/calendar-rules.js', 'js/day-pick.js', 'js/moves.js', 'js/calendar.js', 'js/template-rules.js', 'js/template.js', 'js/reminders.js', 'js/dash-rules.js', 'js/dash.js', 'js/batch.js', 'js/find-rules.js', 'js/find.js', 'js/range-pick.js', 'js/insights-rules.js', 'js/insights-chart.js', 'js/insights.js', 'js/buddy-lines.js', 'js/buddy-moods.js', 'js/buddy-wear.js', 'js/buddy-chores.js', 'js/buddy-bodies.js', 'js/buddy-food.js', 'js/buddy.js', 'js/notice.js', 'js/tutorial.js', 'js/fresh.js']);
  assert.ok(html.indexOf('<script>boot()</script>') > html.indexOf('js/buddy.js'));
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
  const drawn = new Set([...(app + editor + notion + look + calendar + template + reminders + buddy + profile + people).matchAll(/\bid="([A-Za-z]\w*)"/g)].map(m => m[1]));
  const used = [...(app + editor + feedback + top + notion + look + calendar + template + reminders + profile + people).matchAll(/(?:\$\('#|\$id\(')([A-Za-z]\w*)/g)].map(m => m[1]);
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
  assert.match(app, /tpl \? Template\.view\(\) : ins \? Insights\.view\(\) : scheduleView\(\)/); assert.match(html, /id="tplOv"[\s\S]*?id="tplBody"[\s\S]*?id="tDel"[\s\S]*?id="tSave"/);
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
  assert.match(editor, /SR\.applyWho\(/); assert.match(editor, /placeholder="Name \(optional\)"/); assert.match(editor, /SR\.teamOptions\(state\.people, allTasks\(\), selfOf\(r\)\)/);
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
  ['nState', 'nIssues', 'nTrash', 'projRows'].forEach(id => assert.ok(set.includes(`id="${id}"`), id)); assert.match(page, /id="nBar"[^>]*role="status"[^>]*hidden/); assert.doesNotMatch(html + app, /notionRows/);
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
test('from a Notion message to its place in Settings: the Notion page is in front, and the projects are with the brands', () => {
  assert.match(notion, /openSettings\(\$\('#meBtn'\), 'notion'\)/); const part = (a, b) => html.match(new RegExp(`id="${a}"[\\s\\S]*?id="${b}"`))[0], n = part('setNotion', 'setFootMine'); ['nState', 'nIssues', 'nTrash'].forEach(id => assert.ok(n.includes(`id="${id}"`), id)); assert.match(part('setBrands', 'setPlan'), /id="projRows"/);
});
test('phone reminders: an app for the Home Screen, and the helper that shows a message', () => {
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest\?v=\w+">/); assert.match(html, /<link rel="apple-touch-icon"[^>]*href="apple-touch-icon\.png(\?v=\w+)?">/); assert.match(reminders, /serviceWorker\.register\('sw\.js'\)/); assert.match(app, /async function signOut\(\) \{ await Reminders\.leave\(\); if \(window\.Backdrop\) await Backdrop\.out\(\); await sb\.auth\.signOut\(\{ scope: 'local' \}\)/);
});

test('the profile: a page of Settings and no window of its own, who first in the filter, and Only my work leaves the template and the dashboard alone', () => {
  const pages = html.match(/id="setBody"[\s\S]*?id="setFootMine"/)[0]; assert.match(pages, /<div id="proBody" hidden><\/div>/); assert.ok(pages.indexOf('id="setHome"') < pages.indexOf('id="proBody"') && pages.indexOf('id="proBody"') < pages.indexOf('id="setMine"')); assert.equal(html.split('id="proBody"').length, 2, 'one place');
  assert.doesNotMatch(html + app + top + profile + invite + settings, /proOv|proTitle/); assert.match(profile, /function show\(from\) \{ if \(\$\('#setOv'\)\.classList\.contains\('show'\)\) Settings\.go\('profile'\); else openSettings\(from, 'profile'\); \}/); assert.match(settings, /else if \(box === '#proBody'\) Profile\.page\(\);/);
  assert.match(top, /me: \(\) => Profile\.show\(b\)/); assert.match(invite, /landing = true; Profile\.show\(\);/, 'back from Google: Settings opens on the profile');
  const panel = html.match(/id="fPanel"[\s\S]*?\n  <\/div>/)[0]; assert.ok(panel.indexOf('id="fWho"') > 0 && panel.indexOf('id="fWho"') < panel.indexOf('id="fBrand"'));
  assert.match(app, /ui\.view !== 'template' && Profile\.hides\(t\)\) return false/); assert.doesNotMatch(read('js/dash.js'), /visible\(|Profile/);
  const kept = app.match(/const KEEP_UI = \[([^\]]*)\]/)[1]; assert.doesNotMatch(kept, /who/, 'kept with the account, not on the computer');
});
test('People: a window of its own under Settings, for the admin; off is not on the list; it hears what it missed while the laptop slept', () => {
  assert.match(html, /id="pplOv"[\s\S]*?id="pplBody"/); assert.match(app, /People\.start\(People\.cloud\(sb\), \{ email: email\.toLowerCase\(\), admin: role === 'admin', must: \(\) => state\.settings\.mustLink === true, setMust: async v => \{ const ok = await saveMeta\('settings', SR\.withDefaults\(\{ \.\.\.state\.settings, mustLink: v \}\)\);[^\n]*if \(ok && !v\) \$\('#needLink'\)\.classList\.remove\('show'\); return ok; \} \}\)/); assert.match(app, /data\.role !== 'off'/);
  assert.match(app, /async function catchUp\(\)[^\n]*People\.load\(\)/); assert.doesNotMatch(read('js/app.js').match(/function openSettings[\s\S]*?\n}/)[0], /People/);
});
test('linking: Notion through the sign-in service, Claude through its own page with the address filled in; the way back is read before the sign-in', () => {
  assert.match(profile, /auth\.linkIdentity\(\{ provider: 'notion', options: \{ redirectTo: location\.origin \+ location\.pathname \} \}\)/); assert.match(profile, /https:\/\/claude\.ai\/customize\/connectors\?modal=add-custom-connector&connectorName=Schedule&connectorUrl=' \+ encodeURIComponent\(SB_URL \+ '\/functions\/v1\/mcp'\)/);
  assert.ok(app.indexOf('Profile.back()') > 0 && app.indexOf('Profile.back()') < app.indexOf('supabase.createClient(')); assert.match(app, /Profile\.use\(Profile\.cloud\(sb\)\)/);
});
test('no email address of anybody is kept with the profile or sent along when it asks who this is', () => {
  assert.doesNotMatch(read('js/profile-rules.js'), /email/i); assert.match(notion, /src\.run\('me'\)/); assert.doesNotMatch(profile, /Look\.set\([^)]*mail\(\)/);
});

test('two Assets boxes in one week each say when they are due', () => {
  const cut = (from, to) => { const a = app.indexOf(from), b = app.indexOf(to, a); assert.ok(a > 0 && b > a, from); return app.slice(a, b); };
  const box = (due, id) => ({ key: id, ym: '2026-12', w: 4, due, late: false, items: [{ shoot: { id, cid: id, brand: 'x', item: 'Reels' } }] });
  const draw = new Function('assets', 'state', `const visible = () => true, logoHtml = () => '', brandOf = () => ({}), SR = { dayShort: d => d }, esc = String, Look = { of: () => '' }, itemType = String, doneCls = () => '', tickHtml = () => '', cardAttrs = () => '', moreHtml = () => '', ui = {}, nameOf = t => t.id; ${cut('function assetHtml(', 'const cardsHtml =')} return assetsIn('2026-12', 4);`);
  const html = draw({ boxes: [box('2026-12-24', 'a'), box('2026-12-25', 'b')] }, { tasks: {} });
  assert.match(html, /Due 2026-12-24/); assert.match(html, /Due 2026-12-25/);
});

/* One rule for every card: the circle in front of the name, the day below it. Only a day that is shared stands on top. */
const between = (from, to) => { const a = app.indexOf(from), b = app.indexOf(to, a); assert.ok(a > 0 && b > a, from); return app.slice(a, b); };
const drawCards = (run, given = {}) => new Function('assets', 'state', `const Invite = { tag: () => '' }, visible = () => true, logoHtml = () => '[logo]', brandOf = () => ({}), allTasks = () => [], ui = { card: { day: true } }, weekName = String, whoTag = () => '', daysTag = () => '', waitTag = h => h, batchTag = () => '', early = new Map(), rankMap = {}, SHOOTS = new Map(), OUT = new Set(), today = () => '', window = { CalendarRules: { dueText: () => '' } }, cardAttrs = () => '', moreHtml = () => '', stageOf = () => ({ name: 'Editing' }), dayMonth = String, monthShort = String,
  Notion = { tag: () => '' }, stepDays = t => t.date || t.workDate, daysText = String, SR = { dayShort: d => d, spanOf: () => 0, stageDone: () => false, dayBoxes: l => l.map(t => ({ t })) }, esc = String, Look = { of: () => 'c-reels' }, itemType = String, doneCls = on => on ? ' done' : '', tickHtml = (what, on, label) => '[tick ' + what + ' ' + label + ']', nameOf = t => 'Name ' + t.id; ${between('function metaTags(', '/* Shoots of one day')} ${between('function assetHtml(', 'const settled =')} return ${run};`)({ boxes: [], missing: new Set(), ...given }, { tasks: {} });
const due = (n, more) => ({ key: 'k', ym: '2026-12', w: 4, due: 'Fri 25', late: false, items: ['a', 'b'].slice(0, n).map(id => ({ shoot: { id, cid: 'c' + id, brand: 'x', item: 'Reels' } })), ...more });
const inOrder = (html, ...bits) => bits.reduce((at, b) => { const i = html.indexOf(b, at); assert.ok(i >= 0, `${b} in its place: ${html}`); return i; }, 0);

test('a card on the Board and in the To-do has its circle in front and its day below the name', () => {
  const html = drawCards(`cardsHtml([{ id: 'a', cid: 'ca', stage: 'edit', workDate: 'Tue 22', item: 'Reels', brand: 'x' }])`);
  inOrder(html, '[tick stage Editing done]', '[logo]', 'Name a', 'tk-meta', 'Tue 22');
  assert.equal((app.match(/\$\{cardsHtml\(l\)\}/g) || []).length, 2, 'both views draw the same card'); assert.match(app, /html: s\.id === 'asset' \? assetsIn\(r\.m, r\.w\) : cardsHtml\(l\)/, 'and so does the Board on a phone');
});
test('one Assets to hand over is a card like the others, two share the day on top', () => {
  const one = drawCards(`assetsIn('2026-12', 4)`, { boxes: [due(1)] }); assert.doesNotMatch(one, /abox/); assert.match(one, /class="tk due c-reels"[^>]*data-key="a:k"[^>]*data-id="a" data-k="asset" data-c="ca"/);
  inOrder(one, '[tick asset Assets handed over]', '[logo]', 'Name a', 'tk-meta', 'Due Fri 25');
  const two = drawCards(`assetsIn('2026-12', 4)`, { boxes: [due(2)] }); assert.match(two, /class="abox"/); inOrder(two, 'Due Fri 25', '[tick asset', 'Name a', '[tick asset', 'Name b');
});
test('one Assets that is late says so in red, below its name', () => {
  inOrder(drawCards(`assetsIn('2026-12', 4)`, { boxes: [due(1, { late: true })] }), 'Name a', 'tk-meta', '<span class="tg late" data-say="asset">Late · Was due Fri 25</span>');
});
test('the Calendar keeps its own Assets box, also for one', () => {
  const html = drawCards(`assetHtml(assets.boxes[0], 'Assets due')`, { boxes: [due(1)] }); assert.match(html, /class="abox"/); inOrder(html, 'Assets due', 'Name a');
});
test('an Assets card stays in its week: it cannot be dragged', () => {
  assert.match(app, /closest\('\.ditem,\.tk:not\(\[data-k="asset"\]\)'\)/);
});

/* ---------- the background everyone picks ---------- */
const css = read('css/app.css');
test('the chosen background reaches the Board, Calendar, To-do, Workload and the glow behind the title', () => {
  assert.match(look, /:is\(\.mx-box,\.cal,\.agl,\.wk,\.lk-bg,\.lk-mini\)/); assert.match(look, /Sea\.use\(/); assert.match(look, /\.scene\{background:/);
  assert.match(css, /:root:is\(\[data-bg=still\],\[data-bg=clean\]\) \.sea\{display:none\}/); ['data-bgm', 'data-bgs'].forEach(a => assert.ok(look.includes(a), a));
});
test('a message with a button is as wide as its words: on a phone they were cut off', () => { assert.match(css, /\.toast\.act\{[^}]*width:max-content/); });

/* ---------- the buddies ---------- */
test('the buddies hear of every change of the schedule once it is saved, and of undo; what others change is not theirs to cheer', () => {
  const commit = app.match(/async function commit\([\s\S]*?\n\}/)[0], step = app.match(/async function step\([\s\S]*?\n\}/)[0];
  assert.match(commit, /const old = allTasks\(\), saving = write\(writes, dels, held\), now = allTasks\(\), ok = await saving;/); assert.match(commit, /if \(ok === true\) buddy\('saw', old, now\); else if \(ok !== 'part'\) dropStep\(undoStack, e\);/); assert.match(step, /word === 'Undone'\) buddy\('on', 'undo'\)/);
  assert.equal((app.match(/buddy\('saw'/g) || []).length, 1);
});
test('an error of the buddies never reaches the schedule or Settings', () => {
  assert.match(app, /const buddy = \(f, \.\.\.a\) => \{ try \{ if \(window\.Buddy\) Buddy\[f\]\(\.\.\.a\); \} catch/); assert.doesNotMatch(app.replace(/const buddy = [^\n]+/, ''), /\bBuddy\b/); assert.doesNotMatch(editor + notion + calendar + template + reminders + top, /\bBuddy\./);
});
test('the buddies speak what the person chose: one more row in their settings, and none of their words is written down outside the two languages', () => {
  const panel = buddy.match(/function panel\(\) \{[\s\S]*?\n  \}/)[0], at = l => panel.indexOf(`row('${l}'`); assert.match(panel, /row\('Buddy speaks', `<select id="bdSpeak">/); assert.ok(at('Talks') > 0 && at('Talks') < at('Buddy speaks') && at('Buddy speaks') < at('Looks after you'));
  /* Their page reads in the order it has in the sister product. What Schedule does not have there is the birthday: that is in Profile. */
  const spots = ["row('Show at the bottom right'", 'aria-label="Who"', 'alt="">Name`', "row('Talks'", "row('Buddy speaks'", "row('Looks after you'", 'aria-label="What it reminds you of"'].map(x => panel.indexOf(x)); assert.ok(spots.every((n, i) => n > 0 && (!i || spots[i - 1] < n)), spots.join()); assert.doesNotMatch(panel, /birthday/i); assert.match(profile, /row\('Birthday'/);
  /* The page has no language of its own to follow: two choices, and the one they speak now is the one shown, also for somebody who never chose. */
  const said = panel.match(/<select id="bdSpeak">\$\{(\[\[.*?\]\])\.map\(\(\[v, l\]\) => `<option value="\$\{v\}"\$\{tongue\(\) === v \? ' selected' : ''\}>\$\{l\}<\/option>`\)/); assert.ok(said, 'the row shows what they speak'); const choices = [...said[1].matchAll(/\['(\w+)', '([^']+)'\]/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(choices, [['en', 'English'], ['zh', '中文']]); assert.deepEqual(choices.map(c => c[0]), require('../js/buddy-rules.js').SPOKEN); assert.doesNotMatch(buddy + look + settings, /Same as the app/); assert.match(buddy, /if \(e\.target\.id === 'bdSpeak'\) change\(\{ speak: e\.target\.value \}\)/);
  /* What they say: the lines of that language, and the few words of the bubble itself. */
  assert.match(buddy, /const tongue = \(\) => BR\.speaks\(set\), lines = k => tongue\(\) === 'en' \? L\[k\]\.english : L\[k\]/); assert.match(buddy.match(/function talk\(b, e, o = \{\}\) \{[\s\S]*?\n  \}/)[0], /W = lines\(b\.kind\)/); assert.doesNotMatch(buddy, /L\[b\.kind\]/);
  const LINES = require('../js/buddy-lines.js'), of = speak => new Function('BR', 'L', 'set', buddy.match(/const tongue = [^\n]+/)[0] + ' return lines;')(require('../js/buddy-rules.js'), LINES, { speak })('ox'), zh = LINES.ox, en = LINES.ox.english;
  assert.deepEqual([undefined, 'app', 'zh', 'en'].map(v => [of(v).hi, of(v).care.water, of(v).tip.plan]), [[zh.hi, zh.care.water, zh.tip.plan], [zh.hi, zh.care.water, zh.tip.plan], [zh.hi, zh.care.water, zh.tip.plan], [en.hi, en.care.water, en.tip.plan]]); assert.notEqual(en.hi, zh.hi);
  const ask = buddy.match(/const ASK = \{ zh: \{[^}]+\}, en: \{[^}]+\} \}/); assert.ok(ask); const ASK = new Function('return ' + ask[0].slice(12))(); assert.deepEqual(Object.keys(ASK.en), Object.keys(ASK.zh)); assert.deepEqual(ASK.zh, { go: '开始', ok: '好了', later: '等下', stop: '停', in: '吸……', out: '呼……' });
  Object.values(ASK.en).forEach(s => assert.match(s, /^[A-Za-z]+…?$/)); assert.doesNotMatch(buddy.replace(ask[0], '').replace("'中文'", ''), /[\u3400-\u9FFF]/);
});
test('they come after signing in, when it is known who was chosen', () => { assert.match(app, /const view = Look\.use\(Look\.cloud\(sb, email\), session\.user\.id\);/); assert.match(app, /view\.then\(async there => \{[^\n]*buddy\('start', session\.user\.id\);/); assert.doesNotMatch(app.match(/function boot\(\)[^\n]+/)[0], /buddy/); });
test('only the chosen figurines and only one fixed version of the library are fetched', () => { const bodies = read('js/buddy-bodies.js'); assert.match(bodies, /cdn\.jsdelivr\.net\/npm\/three@\d+\.\d+\.\d+\//); assert.doesNotMatch(html, /three@|buddies\//); assert.match(buddy, /B\.load\(team\(\)\)/); });
test('finished work brings a snack: at once for what was just ticked, a moment later for the work of others; what was eaten goes with the account', () => {
  assert.match(buddy, /function saw\(before, after\) \{ serve\(true\);/); assert.match(buddy, /function on\(e, o = \{\}\) \{ serve\(true\);/); assert.match(buddy.match(/function watch\(\) \{[\s\S]*?\n  \}/)[0], /serve\(\)/);
  assert.match(buddy, /Look\.set\(\{ fed: \[\.\.\.Look\.get\(\)\.fed, p\.key\] \}\)/); assert.match(buddy.match(/function look\(\) \{[^\n]+/)[0], /serve\(\)/); assert.doesNotMatch(buddy, /sm-mock/);
});
test('what somebody types as a name is only ever text', () => {
  const lines = buddy.split('\n').filter(l => /innerHTML|return `/.test(l)); assert.ok(lines.length >= 3);
  /* Shown: through esc. Otherwise it only decides something. */
  const uses = lines.flatMap(l => [...l.matchAll(/(.{0,12})(?:set\.names\[k\]|called\()(.{0,6})/g)]); assert.ok(uses.length >= 3); uses.forEach(m => assert.ok(/(esc\(|Content = )$/.test(m[1]) || /^ \? ''/.test(m[2]), m[0]));
});

test('the dashboard stands above the toolbar, on the schedule only, and listens like the schedule does', () => {
  assert.ok(html.indexOf('id="dash"') > html.indexOf('</header>')); assert.ok(html.indexOf('id="dash"') < html.indexOf('<nav class="bar"')); assert.match(app, /Motion\.morph\(\$\('#dash'\), tpl \|\| ins \? '' : dashHtml\(\), move, held\)/);
  for (const k of ['pointerover', 'pointerout', 'change', 'click', 'keydown']) assert.match(app, new RegExp(`both\\('${k}'`), k); assert.match(app, /:is\(#viewRoot,#dash\) \[data-c\]/);
});
test('a week that is over and shows nothing takes one thin line; this week and later ones never do', () => {
  const tr = between('function matrixHtml(', '\n/* Capacity'), draw = (now, tasks, boxes = '') => new Function('NOW', 'pool', `const STAGES = [{ id: 'edit', name: 'Editing' }], Sea = { html: () => '' }, monthLabel = String, weekRange = (m, w) => m + ' ' + w, assetsIn = () => ${JSON.stringify(boxes)}, cardSort = () => 0, SR = { selfDays: () => 0 }, addHtml = () => '', cardsHtml = l => l.map(t => t.id).join(); ${tr} return matrixHtml([{ m: '2026-11', w: 5, grp: 'last' }, { m: '2026-12', w: 1, grp: 'this' }, { m: '2026-12', w: 2, grp: 'this' }, { m: '2026-12', w: 3, grp: 'this' }], pool)`)(now, tasks);
  const thin = h => [...h.matchAll(/<tr class="([^"]*)" data-key="r:([^"]+)"/g)].filter(m => /\bgone\b/.test(m[1])).map(m => m[2]);
  assert.deepEqual(thin(draw({ ym: '2026-12', w: 2 }, [])), ['2026-11:5', '2026-12:1']); assert.deepEqual(thin(draw({ ym: '2026-12', w: 2 }, [{ id: 'a', month: '2026-11', week: 5, stage: 'edit' }])), ['2026-12:1']); assert.deepEqual(thin(draw({ ym: '2026-12', w: 2 }, [], 'box')), []);
});
const SR = require('../js/schedule-rules.js');
test('without the dashboard the schedule still works', () => {
  const line = app.match(/^const dashHtml = .*$/m)[0], run = Dash => new Function('Dash', 'console', `${line} return dashHtml();`)(Dash, { error() {} }); assert.equal(run(undefined), ''); assert.equal(run({ html() { throw new Error('rules missing'); } }), ''); assert.equal(run({ html: () => 'x' }), 'x');
});
test('right click works on the dashboard as it does below', () => { assert.match(app, /\[root, \$\('#dash'\), pop\]\.forEach\(n => n\.addEventListener\('contextmenu'/); });
test('an undo that would change nothing says so instead of "Undone"', async () => {
  const src = app.match(/async function step\([\s\S]*?\n\}/)[0], said = [], cur = { workDays: 4, planned: { '2027-01': ['dc', '2990'] } }, saved = [];
  const run = o => new Function('SR', 'state', 'metaVal', 'clone', 'saveMeta', 'write', 'toast', 'buddy', 'updateUndoBtn', 'dropStep', 'from', `let undoBusy = false; const canWrite = true, practising = () => false, Invite = { after() {} }; ${src} return step(from, [], 'Undone');`)(SR, { tasks: {} }, () => cur, x => structuredClone(x), async (k, v) => { saved.push(v); return true; }, async () => true, t => said.push(t), () => {}, () => {}, () => {}, [{ label: 'Planned January', ops: [o] }]);
  await run({ kind: 'settings', was: { workDays: 5 }, now: { workDays: 3 } }); assert.match(said[0], /Someone else changed this/); assert.equal(saved.length, 0);
  await run({ kind: 'settings', was: {}, now: { planned: { '2027-01': ['dc'] } } }); assert.match(said[1], /Undone/); assert.deepEqual(saved[0], { workDays: 4, planned: { '2027-01': ['2990'] } }, 'only my own tick goes back');
});
test('a menu line shows its picture in front of its word', () => { assert.match(app, /data-pick="\$\{esc\(i\.v\)\}">\$\{i\.html \|\| `\$\{i\.ic \|\| ''\}<span>\$\{esc\(i\.l\)\}<\/span>`\}/); });
/* A small table that several pages write to. between: what happens just before a write arrives. */
function metaTable(value, { between = () => {}, ro } = {}) {
  let row = value && { key: 'settings', value, updated_at: 't0' }, n = 0; const put = v => { row = { key: 'settings', value: v, updated_at: 't' + ++n }; };
  const q = (what, body) => { const eq = {}, run = async () => {
    if (what === 'select') return { data: row ? structuredClone(row) : null, error: null }; const wasThere = !!row; between(put, () => row && structuredClone(row.value));
    if (what === 'insert') { if (row) return { data: null, error: { code: wasThere ? 'x' : '23505' } }; put(body.value); return { data: [{ key: 'settings' }], error: null }; }
    if (ro || !row || eq.updated_at !== row.updated_at) return { data: [], error: null }; put(body.value); return { data: [{ key: 'settings' }], error: null }; };
    const o = { eq(k, v) { eq[k] = v; return o; }, select: () => o, maybeSingle: run, then: (f, g) => run().then(f, g) }; return o; };
  return { row: () => row && row.value, sb: { from: () => ({ select: () => q('select'), update: b => q('update', b), insert: b => q('insert', b) }) } };
}
const storeMeta = (t, heard) => new Function('SR', 'sb', 'metaIn', 'hear', `${app.match(/async function storeMeta\([\s\S]*?\n\}/)[0]} return storeMeta;`)(SR, t.sb, m => m.value, (k, v) => heard.push(v));
test('settings are saved on top of what others saved, also when that happens at the same moment', async () => {
  const heard = [], base = { a: 1, b: 1 }, t = metaTable({ a: 1, b: 2 }); await storeMeta(t, heard)('settings', base, { a: 5, b: 1 }); assert.deepEqual(t.row(), { a: 5, b: 2 }); assert.deepEqual(heard.at(-1), { a: 5, b: 2 }, 'and the page shows the same');
  let once = 0; const u = metaTable({ a: 1, b: 1 }, { between: (put, now) => { if (!once++) put({ ...now(), c: 9 }); } }); await storeMeta(u, heard)('settings', base, { a: 5, b: 1 }); assert.deepEqual(u.row(), { a: 5, b: 1, c: 9 });
  let first = 0; const v = metaTable(null, { between: put => { if (!first++) put({ a: 1, b: 7 }); } }); await storeMeta(v, heard)('settings', base, { a: 5, b: 1 }); assert.deepEqual(v.row(), { a: 5, b: 7 }, 'the very first save');
});
test('settings that may not be saved, or never get through, are an error and not a success', async () => {
  await assert.rejects(storeMeta(metaTable({ a: 1 }, { ro: true }), [])('settings', { a: 1 }, { a: 2 }), e => e.code === '42501'); let n = 0;
  await assert.rejects(storeMeta(metaTable({ a: 1 }, { between: put => put({ a: 1, n: ++n }) }), [])('settings', { a: 1 }, { a: 2 }), e => /same moment/.test(e.message));
});
test('copying a month is a window of its own, opened next to Generate a month', () => {
  assert.match(html, /id="copyOv"[\s\S]*?id="cFrom"[\s\S]*?id="cTo"[\s\S]*?id="copyBtn"/); assert.match(app, /id="copyOpen"[^`]*Copy a month<\/button><button class="btn sm ink" id="applyBtn"/); assert.match(app, /'Copy to ' \+ monthLabel\(to\), writes\)\) \{ closeOv\('#copyOv'\);/);
});
test('the page knows an admin from an editor, also when that changes while it is open', () => {
  assert.match(app, /function setRole\(role\) \{ canWrite = role !== 'viewer'; isAdmin = role === 'admin'; \}/); assert.equal((app.match(/setRole\(role\)/g) || []).length, 3);
});
test('a message from Notion does not fill the Settings window again over what is not saved yet', () => {
  assert.match(notion, /function toSettings\(id\) \{ if \(seen\('#setOv'\)\) \{ Settings\.go\('notion'\); settings\(\); \} else openSettings\(\$\('#meBtn'\), 'notion'\);/);
});
test('the Settings window saves only what was changed in it', () => { assert.match(app, /sBase = clone\(state\.settings\)/); assert.match(app, /SR\.merge\(sBase, SR\.withDefaults\(\{ \.\.\.sBase, \.\.\.sForm\(\) \}\)/); });

test('a shoot day goes into Google Calendar from the editor, a card\'s menu, the card itself and the line with Undo', () => {
  const css = read('css/app.css'), invite = read('js/invite.js');
  /* The window lies above the editor, which may be open underneath, and below a question. */
  assert.ok(html.indexOf('id="taskOv"') < html.indexOf('id="invOv"') && html.indexOf('id="invOv"') < html.indexOf('id="askOv"')); for (const id of ['invBody', 'invGo', 'invDel']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(editor, /line\('r:cal', 'Calendar', cal\)/); assert.match(editor, /what === 'cal' && isSaved\(r\)\) Invite\.open\(state\.tasks\[r\.id\], b\)/); assert.match(app, /Invite\.menu\(t\)/); assert.match(app, /cal: \(\) => Invite\.act\(t, el\)/); assert.match(app, /\[data-along\]'\); if \(late\) \{ Invite\.along\(late\.dataset\.along\); return; \}/); assert.match(editor, /what === 'along' && isSaved\(r\)\) Invite\.along\(r\.id\)/); assert.match(app, /Invite\.tag\(t\)/); assert.match(app, /Invite\.use\(Invite\.cloud\(sb\), session\.user\.id\)/);
  /* What Google sent back is taken out of the address before the sign-in reads it. */
  assert.match(app, /Profile\.back\(\); Insights\.back\(\); Invite\.back\(\); sb = supabase\.createClient/); assert.doesNotMatch(invite, /client_secret|refresh_token/); for (const c of ['.inv-top', '.inv-warn', '.inv-g.off', '.inv-add', '.toast.act.two']) assert.ok(css.includes(c), c);
});
test('the title is typed in directly: the line about a topic that is there already stands under it, and Enter saves', () => {
  assert.match(editor, /<h3 id="taskTitle">\$\{titleBox\(\)\}<\/h3>[\s\S]{0,320}<\/header>`\s*\+ topicNote\(\)/); assert.match(app, /tag !== 'TEXTAREA' \|\| e\.target\.closest\('\.ed-t'\) \|\|/); assert.match(read('css/app.css'), /\.ed-t::after\{content:attr\(data-t\)/);
});
test('a message may offer two things, each with its own button', () => {
  const box = { classList: { on: new Set(), add(c) { this.on.add(c); }, remove(c) { this.on.delete(c); }, toggle(c, v) { v ? this.on.add(c) : this.on.delete(c); } }, kids: [], get children() { return this.kids; }, get firstChild() { return this.kids[0]; }, set innerHTML(h) { this.kids = Array.from({ length: h.split('</').length - 1 }, () => ({})); } }, src = app.slice(app.indexOf('function toast('), app.indexOf('/* The buddies hear'));
  const toast = new Function('$', 'setTimeout', 'clearTimeout', 'const practising = () => false; let heldToast = null, lastToast = null; ' + src + '; return toast;')(() => box, () => 0, () => {}), ran = []; toast('Moved', 100, null, { label: 'Undo', run: () => ran.push('undo') }); assert.deepEqual([box.kids.length, box.kids[1].textContent, box.classList.on.has('two')], [2, 'Undo', false]);
  toast('Moved', 100, { label: 'Add', run: () => ran.push('add') }, { label: 'Undo', run: () => ran.push('undo') }); assert.deepEqual([box.kids[0].textContent, box.kids[1].textContent, box.kids[2].textContent, box.classList.on.has('two')], ['Moved', 'Add', 'Undo', true]); box.kids[1].onclick(); box.kids[2].onclick(); assert.deepEqual(ran, ['add', 'undo']); toast('Plain'); assert.equal(box.classList.on.has('act'), false);
});
test('the small pieces of a Settings row have styles of their own: the note in the editor shares a short name with them', () => {
  const css = read('css/app.css').replace(/\/\*[\s\S]*?\*\//g, ''), rules = [...css.matchAll(/([^{}]+)\{/g)].flatMap(m => m[1].split(',')).map(x => x.trim());
  assert.match(editor, /class="grp nt"/); assert.deepEqual(rules.filter(r => /^\.(nt|nv|nc|nd|nf)(?![\w-])/.test(r)), []); assert.ok(rules.includes('.nav .nt'));
});
test('the names in the editor are the ones in Notion', async () => {
  const { FIELDS } = await import('../supabase/functions/notion-sync/sync-rules.js').then(m => ({ FIELDS: fs.readFileSync(path.join(__dirname, '../supabase/functions/notion-sync/sync-rules.js'), 'utf8') }));
  for (const n of ['Topic', 'Posting Date', 'Project', 'Format', 'Batch', 'Others']) { assert.ok(FIELDS.includes(`['${n}', `), n); assert.ok(editor.includes(`'${n}', `), n); }
  /* Made from the short name of the stage: Shoot Date, Shoot by. */
  assert.match(editor, /`\$\{stageOf\(r\.stage\)\.short\} Date`/); assert.match(editor, /\$\{stageOf\(r\.stage\)\.short\} by</); for (const s of ['Shoot', 'Edit', 'Design']) { assert.ok(FIELDS.includes(`['${s} Date', `) && FIELDS.includes(`['${s} by', `)); assert.match(app, new RegExp(`short: '${s}'`)); }
  for (const f of [html, app, editor, read('js/settings.js'), read('js/template.js'), read('js/dash.js')]) assert.doesNotMatch(f, /['">](Content Type|Done by|All brands|Brands?|Content batch|Posting date)\b/);
});
test('Assets have a page of their own in the editor: its circle is lit, not the one of Shoot', () => {
  const src = editor.match(/const wordOf = [^\n]+/)[0] + editor.slice(editor.indexOf('/* ---------- drawing'), editor.indexOf('function whoHtml(')) + editor.slice(editor.indexOf('/* The page of the assets'), editor.indexOf('function stageHtml('));
  const make = (row, asset, plan = { due: '2026-12-25', ym: '2026-12', w: 3, use: { stage: 'edit', month: '2026-12', week: 4 } }, more = []) => new Function('ed', 'plan', 'require', `const STAGES = [{ id: 'shoot', short: 'Shoot', name: 'Shooting' }, { id: 'edit', short: 'Edit', name: 'Editing' }], esc = String, canWrite = true, ICON = { check: 'V' }, Look = { icon: s => s }, assetInfo = () => plan, today = () => '2026-12-24', stampBtn = () => 'stamp', stageOf = id => STAGES.find(s => s.id === id), weekName = (m, w) => m + ' W' + w, NOW = {}, addMonths = String, curRow = () => ed.rows.find(r => r.id === ed.cur),
    SR = { shootsOf: require('../js/schedule-rules.js').shootsOf, shootNo: require('../js/schedule-rules.js').shootNo, stageDone: r => r.stage === 'shoot' ? !!(r.shot || r.done) : !!r.done, isShot: r => !!(r.shot || r.done), stagesFor: () => ['shoot', 'edit'], dayLong: d => 'day ' + d, weekStart: (m, w) => w === 3 ? '2026-12-21' : '2026-12-28', spanOf: () => 0, endOf: r => r.workDate }, daysText = d => 'day ' + d, stepDays = r => 'day ' + r.workDate; ${src}; return { tabs: tabsHtml(), page: assetPage(curRow()), on: onAsset() };`)({ rows: [{ id: 's', stage: 'shoot', workDate: '2026-12-24', ...row }, ...more, { id: 'e', stage: 'edit' }], cur: 's', asset, info: { brand: 'dc' }, type: 'reels' }, plan, require);
  const lit = h => [...h.matchAll(/<button type="button"([^>]*)>.*?<\/i>(\w+)/g)].filter(m => /class="[^"]*\bon\b/.test(m[1])).map(m => { assert.match(m[1], /aria-pressed="true"/); return m[2]; });
  const two = make({ shot: true }, false, undefined, [{ id: 't', stage: 'shoot', workDate: '2026-12-29' }]).tabs; assert.deepEqual([...two.matchAll(/<\/i>([^<]+)</g)].map(m => m[1]), ['Shoot', 'Assets', 'Shoot 2', 'Assets', 'Edit'], 'filmed twice: each with its own assets');
  assert.deepEqual(lit(make({}, true).tabs), ['Assets']); assert.deepEqual(lit(make({}, false).tabs), ['Shoot']); assert.deepEqual(lit(make({ done: true }, true).tabs), ['Assets']);
  const h = make({}, true).page; for (const t of ['Handed over', 'day 2026-12-25', 'Editing', '1 week later', 'Not shot yet']) assert.ok(h.includes(t), t);
  /* The day in words, and one thing to press: the way back to the automatic day is in the small month, not on the page. */
  const auto = { due: '2026-12-25', auto: '2026-12-25', own: false, clash: '', ym: '2026-12', w: 3, use: { stage: 'edit', month: '2026-12', week: 4 } }, a = make({}, true, auto).page, own = make({}, true, { ...auto, due: '2026-12-23', own: true, clash: 'shoot' }).page;
  assert.match(a, /Assets Date/); assert.match(a, /<button[^>]*id="eHand"[^>]*data-e="pickday"[^>]*>day 2026-12-25</); assert.match(a, /worked out for you/); assert.doesNotMatch(a, /class="gf late"/);
  assert.match(own, /<button[^>]*id="eHand"[^>]*>day 2026-12-23</); assert.match(own, /class="gf late">This is before the shoot\./); for (const x of [a, own]) assert.doesNotMatch(x, /Automatic|automatic|by hand|nodate/);
  assert.match(make({}, true, { ...auto, due: '2026-12-31', own: true, clash: 'use' }).page, /class="gf late">This is after Editing starts\./);
  /* Nothing is waiting for them any more: there is no such page, and Shoot is lit again. */
  const none = make({}, true, null); assert.equal(none.on, false); assert.deepEqual(lit(none.tabs), ['Shoot']);
});
test('picking the hand-over day, going back to the automatic one, and copies start without one', () => {
  const src = 'const canSpan = true; ' + editor.slice(editor.indexOf('function pickDate('), editor.indexOf('/* A tap on one of the circles')), plan = { due: '2026-12-25', auto: '2026-12-25', own: false };
  const go = (id, row, p = plan) => { let at = ''; const did = [], ed = { rows: [row], info: { date: '' } }; let ask = null; new Function('ed', 'DayPick', 'curRow', 'assetInfo', 'SR', 'stageOf', 'setDay', 'follow', 'setPostDate', 'drawEditor', '$', src + `; pickDate('${id}', 'at');`)(ed, { open: a => { ask = a; } }, () => row, () => p, { weekStart: () => 'mon', dayLong: d => 'day ' + d, spanOf: r => r.span || 0, endOf: r => SR.endOf(r), nights: SR.nights }, () => ({ short: 'Shoot' }), (r, d, n) => { r.workDate = d; r.span = n; }, () => did.push('follow'), d => did.push('post ' + d), () => did.push('drawn'), q => ({ focus: () => { at = q; } })); return { ask, did, at: () => at }; };
  const r = { id: 's', stage: 'shoot', workDate: '2026-12-24' }, h = go('eHand', r); assert.deepEqual([h.ask.title, h.ask.value, h.ask.none], ['Assets Date', '2026-12-25', '']); h.ask.pick('2026-12-23'); assert.equal(r.assetDate, '2026-12-23'); assert.deepEqual(h.did, ['drawn']); assert.equal(h.at(), '#eHand', 'the keyboard stays where it was');
  const back = go('eHand', r, { due: '2026-12-23', auto: '2026-12-25', own: true }); assert.equal(back.ask.none, 'Use automatic · day 2026-12-25'); back.ask.pick(''); assert.equal(r.assetDate, '');
  const d = go('eDay', r); assert.deepEqual([d.ask.title, d.ask.value, d.ask.none], ['Shoot Date', '2026-12-24', 'No date']); d.ask.pick(''); assert.equal(r.workDate, ''); assert.deepEqual(d.did, ['follow', 'drawn']); const p = go('ePost', r); assert.deepEqual([p.ask.title, p.ask.none], ['Posting Date', '']); p.ask.pick('2026-12-30'); assert.deepEqual(p.did, ['post 2026-12-30', 'drawn']);
  for (const [f, s] of [['editor', editor.slice(editor.indexOf('function startCopy('))], ['app', app.slice(app.indexOf("$('#copyBtn').onclick"))]]) assert.match(s.slice(0, 1500), /workDate: '', assetDate: ''/, f);
});
test('the day something was finished can be put right: pressed where it is written, never a day to come, never the planned day', () => {
  assert.match(editor, /line\('a:status', 'This step', `\$\{r\.done \? stampBtn\(r, true\)/); assert.match(editor, /line\('r:status', 'This step', `\$\{on \? stampBtn\(r, false\)/); assert.match(editor, /if \(what === 'stamp'\) pickStamp\(b\);/);
  const src = editor.slice(editor.indexOf('/* When it was finished'), editor.indexOf('/* A tap on one of the circles'));
  const go = (row, asset = false) => { let ask = null, said = ''; const ed = { rows: [row], cur: row.id }, f = new Function('ed', 'DayPick', 'curRow', 'onAsset', 'SR', 'stampText', 'today', 'toast', 'drawEditor', '$', 'pad2', src + '; return { stampBtn, pickStamp, stampDay };')(ed, { open: a => { ask = a; } }, () => row, () => asset, { dayLong: d => 'day ' + d }, s => s ? 'T' : '', () => '2026-12-24', t => { said = t; }, () => {}, () => null, n => String(n).padStart(2, '0')); f.pickStamp('at'); return { ...f, ask, said: () => said }; };
  const at = (d, h, m) => new Date(2026, 11, d, h, m).toISOString(), e = { id: 'e', stage: 'edit', done: true, workDate: '2026-12-21', doneAt: at(23, 15, 10) }, x = go(e); assert.deepEqual([x.ask.title, x.ask.value, x.ask.none], ['Done on', '2026-12-23', undefined]);
  x.ask.pick('2026-12-21'); assert.equal(e.doneAt, at(21, 15, 10)); assert.equal(e.workDate, '2026-12-21'); x.ask.pick('2026-12-25'); assert.equal(e.doneAt, at(21, 15, 10)); assert.match(x.said(), /not come yet/);
  const s = { id: 's', stage: 'shoot', shot: true, done: true, shotAt: '', doneAt: at(23, 9, 0) }, shot = go(s); assert.deepEqual([shot.ask.title, shot.ask.value], ['Shot on', '']); shot.ask.pick('2026-12-20'); assert.equal(s.shotAt, at(20, 12, 0)); assert.equal(s.doneAt, at(23, 9, 0));
  const h = go(s, true); assert.equal(h.ask.title, 'Handed over on'); h.ask.pick('2026-12-22'); assert.equal(s.doneAt, at(22, 9, 0)); assert.match(h.stampBtn(s, true), /data-e="stamp"[^>]*>T</); assert.match(h.stampBtn({ ...s, doneAt: '' }, true), />Time not recorded</);
});
test('dates in the editor are words, not numbers; the year only when it is far away', () => {
  assert.doesNotMatch(editor, /type="date"/); const src = editor.slice(editor.indexOf('const dayWords'), editor.indexOf('function weekOpts(')), say = new Function('SR', 'Lang', 'dayMonth', app.slice(app.indexOf('function daysText('), app.indexOf('const weekName =')) + '; return daysText;'), f = new Function('today', 'SR', 'esc', 'daysText', src + '; return { dayWords, dateField };')(() => '2026-12-24', SR, String, say(SR, {}, String));
  assert.deepEqual([f.dayWords('2026-12-25'), f.dayWords('2027-01-05'), f.dayWords('2027-12-25'), f.dayWords('')], ['Fri 25 Dec', 'Tue 5 Jan', 'Sat 25 Dec 2027', 'Choose a day']);
  assert.match(f.dateField('eDay', 'Shoot Date', '2026-12-25'), /id="eDay"[^>]*aria-label="Shoot Date, Fri 25 Dec"[^>]*>Fri 25 Dec<\/button><button[^>]*data-e="nodate" data-v="eDay"/); assert.doesNotMatch(f.dateField('eDay', 'Shoot Date', ''), /nodate/);
});
test('several days in the editor: the first and the last in words, the month once when it is the same', () => {
  const src = app.slice(app.indexOf('function daysText('), app.indexOf('const weekName =')), en = new Function('SR', 'Lang', 'dayMonth', src + '; return { daysText, stepDays };')(SR, {}, String), zh = new Function('SR', 'Lang', 'dayMonth', src + '; return daysText;')({ ...SR, dayShort: d => '周' + d.slice(8) }, { zh: true }, d => `${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`);
  assert.deepEqual([en.daysText('2026-12-24', '2026-12-26', true), en.daysText('2026-12-30', '2027-01-02', true), en.daysText('2026-12-30', '2027-01-02'), en.daysText('2026-12-24', '2026-12-24', true), en.daysText('', '')], ['Thu 24 – Sat 26 Dec', 'Wed 30 Dec – Sat 2 Jan', 'Wed 30 – Sat 2', 'Thu 24 Dec', '']); assert.deepEqual([zh('2026-12-24', '2026-12-26', true), zh('2026-12-24', '2026-12-26')], ['12月24日至12月26日', '周24至周26']);
});
test('the small month for a step gives the end along, and only for a step', () => {
  assert.match(editor, /day \? \{ range: canSpan, end: SR\.spanOf\(r\) \? SR\.endOf\(r\) : '' \} : \{\}/); assert.match(app, /canSpan = 'work_span' in rows\[0\]/, 'a database without a place for it offers no end');
});
test('the pages Google asks for are there and say what is kept', () => {
  for (const f of ['privacy.html', 'terms.html']) { const h = read(f); assert.match(h, /<h1>/); assert.doesNotMatch(h, /<script|@gmail|@[\w-]+\.com/); } const p = read('privacy.html'); for (const w of ['Google Calendar', 'Limited Use', 'Notion', 'Supabase', 'Unlink']) assert.ok(p.includes(w), w); assert.match(html, /href="privacy\.html"/); assert.match(html, /href="terms\.html"/);
});
test('the other contents filmed on the same day have a name that says so', () => { for (const f of [app, editor]) assert.doesNotMatch(f, /Shot with/); assert.match(editor, />Same-day shoots</); assert.match(app, />Same day: /); });
test('the files of the page share one space for names: no name is made twice', () => {
  const seen = new Map(), twice = [], files = [...html.matchAll(/<script[^>]*src="(js\/[\w-]+\.js)/g)].map(m => m[1]); assert.ok(files.length > 15);
  for (const f of files) for (const m of read(f).matchAll(/^(?:async )?(?:function|const|let|var|class)\s+(\w+)/gm)) { if (seen.has(m[1])) twice.push(`${m[1]}: ${seen.get(m[1])}, ${f}`); seen.set(m[1], f); }
  assert.deepEqual(twice, []);
});

test('ticking Plan from a list writes it on every card of the content, with one step to undo', () => {
  const src = app.slice(app.indexOf('function setPlan('), app.indexOf('function onTick(')), SR = require('../js/schedule-rules.js'), did = [];
  new Function('SR', 'allTasks', 'nameOf', 'commit', 'Moves', src + '; setPlan({ cid: "a", title: "Sofa" }, true);')(SR, () => [{ id: 1, cid: 'a' }, { id: 2, cid: 'b' }, { id: 3, cid: 'a' }], t => t.title, (w, l) => did.push([w, l.map(t => [t.id, t.phase, !!t.plannedAt])]), { undoToast: w => did.push(w) });
  assert.deepEqual(did, [['Planned · Sofa', [[1, 'planned', true], [3, 'planned', true]]], 'Planned · Sofa']); assert.match(app, /i\.dataset\.tick === 'plan'/);
});
test('the filter knows the two kinds of Post apart, and a copied month is not planned yet', () => {
  const f = new Function('SR', 'itemType', app.match(/const formatKey = [^\n]+/)[0] + '; return formatKey;')({ SINGLE: 'one' }, i => i === 'Reels' ? 'reels' : i === 'Post' ? 'post' : 'general'); assert.deepEqual([f({ item: 'Reels' }), f({ item: 'Post' }), f({ item: 'Post', format: 'one' }), f({ item: 'x' })], ['reels', 'post', 'single', 'general']);
  assert.match(app, /formatKey\(t\) === ui\.type/); assert.match(html, /<select id="fType"/); assert.match(app, /shotAt: '', phase: '', plannedAt: ''/);
});
test('Status means one thing: how far a content is, as in Notion; a single step and the filter have words of their own', () => {
  assert.doesNotMatch(editor, /'Status'/); assert.doesNotMatch(html, />Status</); assert.match(html, /<span class="flabel">Show<\/span><div class="seg" id="fStatus" role="group" aria-label="Show">/);
});
test('on a phone the Status has a line of its own, so the topic keeps its room', () => { assert.match(css, /@media \(max-width:600px\)\{\.ed-h\{position:relative\}\.ed-h:has\(>\.stp\)\{padding-bottom:44px\}\.ed-h>\.stp\{position:absolute;/); assert.doesNotMatch(css, /\.ed-h\{flex-wrap:wrap\}/, 'nothing in it wraps: with a wide logo the close button would'); });
test('a change from somebody else does not close the list of Formats while it is open', () => { assert.doesNotMatch(app, /\$\('#fType'\)\.innerHTML = /); assert.match(app, /\$\('#fType'\)\.value = ui\.type/); });
test('the small preview of a card says the Status of its content, in the words and colours of the editor', () => { assert.match(app, /<div class="sub pop-m"><span>\$\{esc\(metaLine\(t\)\)\}<\/span>\$\{SR\.hasStatus\(all\) \? `<span class="stp s-\$\{SR\.stateOf\(all\)\}" data-key="stp" title="Status">/); });
test('the template keeps formats and tasks apart as well', () => { const t = read('js/template.js'); assert.doesNotMatch(t, /general: 'Other'/); assert.match(t, /line\('kind', 'Kind', seg\('data-kind', \[\['content', 'Content'\], \['task', 'Task'\]\]/); });
test('Content Drafting ticked on a card: its batch goes with it in one step, and the message offers to look through it', () => {
  const src = app.slice(app.indexOf('function setTick('), app.indexOf('/* That a content is planned')), SR = require('../js/schedule-rules.js'), DR = require('../js/dash-rules.js'), did = [];
  const l = [SR.normTask({ id: 'd', cid: 'd', stage: 'pre', item: 'Content Drafting', brand: 'dc', month: '2027-01', week: 1, cycle: '2027-01' }), SR.normTask({ id: 'a', cid: 'a', stage: 'post', item: 'Reels', brand: 'dc', month: '2027-01', week: 2, cycle: '2027-01' })];
  const run = on => new Function('SR', 'window', 'allTasks', 'stay', 'stageOf', 'labelOf', 'commit', 'Moves', 'Batch', 'const liveTasks = allTasks; ' + src + `; setTick([allTasks()[0]], 'stage', ${on});`)(SR, { DashRules: DR }, () => l, () => {}, () => ({ name: 'Pre-production' }), () => 'Content Drafting', (w, x) => { did.push([w, x.map(t => [t.id, t.phase || ''])]); x.forEach(t => { l[l.findIndex(y => y.id === t.id)] = t; }); }, { undoToast: (...a) => did.push(a) }, { say: (m, on2) => `${m.n} ${on2}`, offer: id => 'check ' + id });
  run(true); assert.deepEqual(did, [['1 true', [['d', ''], ['a', 'planned']]], ['1 true', 9000, undefined, 'check d']]); did.length = 0; run(false); assert.deepEqual(did[0], ['1 false', [['d', ''], ['a', '']]]); assert.equal(did[1][3], undefined);
});
test('not planned yet: a yellow dot under the circle of the first open step, on a card and on a line of a shoot day, on the board and the calendar', () => {
  const waitTag = new Function('WAITS', app.match(/const waitTag = [^\n]*/)[0] + ' return waitTag;')(new Map([['a', 'a1']])); assert.equal(waitTag('[tick]', { id: 'a2', cid: 'a' }), '[tick]'); assert.match(waitTag('[tick]', { id: 'a1', cid: 'a' }), /^<span class="tw" data-key="tw">\[tick\]<i class="wd" role="img" aria-label="Not planned yet" data-say="plan"><\/i><\/span>$/);
  assert.match(app, /WAITS = window\.DashRules\.unplanned\(allTasks\(\)\)/); assert.equal((app.match(/waitTag\(tickHtml\(/g) || []).length, 2); assert.equal((read('js/calendar.js').match(/waitTag\((tickHtml|sign)\(/g) || []).length, 2); assert.doesNotMatch(app, />Not planned</); assert.match(css, /\.wd\{/);
});
test('what wants attention is marked for the buddies, can be reached with the mouse, and the small preview gets no line for it', () => {
  const BR = require('../js/buddy-rules.js'), all = [app, read('js/calendar.js'), read('js/dash.js'), read('js/invite.js')].join(''), used = new Set([...all.matchAll(/data-say="(\w+)"/g)].map(m => m[1])); used.forEach(k => assert.ok(BR.TIPS.includes(k), k)); BR.TIPS.forEach(k => assert.ok(used.has(k) || new RegExp(`'${k}'`).test(all), k));
  assert.doesNotMatch(css.match(/\n\.wd\{[^}]*\}/)[0], /pointer-events:none/); assert.doesNotMatch(app.match(/function popHtml[\s\S]*?\n\}/)[0], /WAITS|not planned/i);
});
test('the mouse on the yellow dot: its few words come up beside it and go away by themselves, or at once when the mouse leaves', () => {
  const src = app.slice(app.indexOf('/* What the yellow dot means'), app.indexOf('/* Light under the pointer. */')), on = {}, cls = new Set(), timers = []; const box = { style: {}, offsetWidth: 100, offsetHeight: 26, setAttribute() {}, classList: { add: c => cls.add(c), remove: c => cls.delete(c) } };
  new Function('document', 'addEventListener', 'setTimeout', 'clearTimeout', 'innerWidth', 'innerHeight', 'mouse', src)({ createElement: () => box, body: { append() {} }, addEventListener: (n, f) => { on[n] = f; } }, () => {}, (f, ms) => timers.push([f, ms]), () => { timers.length = 0; }, 1000, 800, () => true);
  let at = 300; const dot = { isConnected: true, getAttribute: () => 'Not planned yet', getBoundingClientRect: () => ({ left: at, top: 50, bottom: 57, height: 7 }) }, over = { target: { closest: () => dot } };
  on.pointerover(over); assert.ok(!cls.has('show')); timers.shift()[0](); assert.ok(cls.has('show')); assert.equal(box.textContent, 'Not planned yet'); assert.deepEqual([box.style.left, box.style.top], ['190px', '40.5px'], 'left of the dot, at its height'); assert.ok(timers[0][1] >= 1000 && timers[0][1] <= 2500); timers.shift()[0](); assert.ok(!cls.has('show'));
  at = 40; on.pointerover(over); timers.shift()[0](); assert.deepEqual([box.style.left, box.style.top], ['31px', '65px'], 'no room there: below it'); on.pointerout(over); assert.ok(!cls.has('show')); assert.equal(timers.length, 0);
});
test('a hint is only for a mouse that stays, for somebody who wants to hear everything, and never talks over something else', () => {
  const src = buddy.slice(buddy.indexOf('const REST ='), buddy.indexOf('/* ---------- looking after the person')), run = o => { const did = [], b = { kind: 'ox' }; new Function('set', 'caring', 'topOv', 'menuFor', 'document', 'speaker', 'heardBy', 'state', 'any', 'awake', 'feel', 'talk', 'n', `let turn = 0, crew = [1]; ${src}; hint(n, 'plan'); hint(n, 'plan');`)({ talk: o.talk || 'all' }, null, () => o.window, null, { body: { classList: { contains: () => false } }, addEventListener() {} }, o.speaker || null, { textContent: 'x' }, { tasks: { a: { cid: 'c' } } }, l => l[0], () => o.nap ? [] : [b], (...a) => did.push(a[1]), (...a) => did.push([a[1], a[2].t.cid]), { isConnected: true, matches: () => !o.gone, closest: () => ({ dataset: { id: 'a' } }) }); return did; };
  assert.deepEqual(run({}), ['idle', ['tip-plan', 'c']]); for (const o of [{ talk: 'big' }, { window: true }, { speaker: {} }, { nap: true }, { gone: true }]) assert.deepEqual(run(o), [], JSON.stringify(o)); assert.match(src, /pointerType !== 'mouse'/);
});
test('a card that is about a whole batch says which one, quietly, and not twice', () => {
  const tag = (t, mo) => new Function('window', 'ui', 'monthShort', app.match(/const batchTag = [^\n]*/)[0] + ' return batchTag;')({ DashRules: require('../js/dash-rules.js') }, { card: { mo } }, () => 'Jan')(t), t = { stage: 'pre', item: 'Content Drafting', cycle: '2027-01' };
  assert.equal(tag(t), '<span class="bt">Jan batch</span>'); assert.equal(tag(t, true), '', 'the batch month of View says it already'); assert.equal(tag({ ...t, stage: 'post', item: 'Reels' }), '');
});
test('saving Content Drafting as done in the editor carries its batch too, and its card says how far the batch is', () => {
  assert.match(editor, /DashRules\.carry\(liveTasks\(\), plan\.writes\)/); assert.match(editor, /\[\.\.\.plan\.writes, \.\.\.more\.writes\]/); assert.match(editor, /line\('r:batch'/); assert.match(html, /id="batchOv"/); assert.ok(html.indexOf('id="batchOv"') > html.indexOf('id="taskOv"')); assert.match(html, /js\/batch\.js/);
});

test('the batch can be looked through once the tick of Content Drafting is saved: before that, Save would plan what was left out on purpose', () => { assert.match(editor, /f\.n && canWrite && !\(r\.done && !\(state\.tasks\[r\.id\] \|\| \{\}\)\.done\)/); const b = read('js/batch.js'); assert.match(b, /canWrite && !c\.fixed/); assert.match(b, /A step is done already/); });

test('Settings reads like its sister product: Profile, Appearance and Buddy under You, Projects, Planning and Notion under Team, and every way in still lands', () => {
  assert.match(settings, /const PAGES = \{ profile: \['Profile', '#proBody'\], appearance: \['Appearance', '#setMine'\], buddy: \['Buddy', '#setMine'\], notify: \['Notifications', '#remBody'\], phone: \['Add phone', '#remBody'\], brands: \['Projects', '#setBrands'\], plan: \['Planning', '#setPlan'\], notion: \['Notion', '#setNotion'\] \}/);
  assert.match(settings, /const SECTION = \{ bg: 'appearance', cards: 'appearance' \}/); assert.match(look, /const OWN = \{ buddy: [^\n]*, appearance \};/);
  /* Who sees which row is as it was. */
  assert.match(settings, /may = p => p === 'profile' \|\| p === 'notify' \|\| p === 'phone' \? !!session : p === 'brands' \|\| p === 'plan' \? isAdmin : p !== 'notion' \|\| canWrite/);
  /* The ways in from elsewhere. */
  assert.match(buddy, /openSettings\(null, 'buddy'\)/); assert.match(notion, /openSettings\(\$\('#meBtn'\), 'notion'\)/); assert.match(notion, /Settings\.go\('notion'\)/); assert.match(app, /Settings\.go\('brands'\)/); assert.match(top, /settings: \(\) => openSettings\(b\)/);
  const ways = [...(app + top + buddy + notion + profile + invite + look).matchAll(/(?:openSettings\([^,()]*(?:\([^)]*\))?, |Settings\.(?:go|show)\()'(\w+)'/g)].map(m => m[1]), PAGES = [...settings.match(/const PAGES = \{([^}]*)\}/)[1].matchAll(/(\w+): \[/g)].map(m => m[1]); assert.ok(ways.length >= 5); ways.forEach(w => assert.ok(PAGES.includes(w), w));
  /* The parts of the window. */
  const boxes = settings.match(/const BOXES = \[([^\]]*)\]/)[1].match(/#\w+/g); assert.deepEqual(boxes, ['#setHome', '#proBody', '#setMine', '#remBody', '#setBrands', '#setPlan', '#setNotion']); boxes.forEach(b => assert.equal(html.split(`id="${b.slice(1)}"`).length, 2, b));
  assert.match(html, /<footer class="sh-f" id="setFootAll" hidden><span class="set-w">Not saved yet<\/span><span class="sp"><\/span><button class="btn" id="setDrop">Cancel<\/button><button class="btn ink" id="sSave">Save<\/button><\/footer>/);
});
test('Theme in Appearance and Dark mode in the account menu are one setting: light or dark, kept on the device', () => {
  assert.match(look, /if \(d\.thm\) \{ setTheme\(d\.thm === 'dark' \? 'dark' : 'light'\); panel\(\); return; \}/); assert.doesNotMatch(look, /lkDark/); assert.match(top, /theme: flipTheme/); assert.match(top, /\{ v: 'theme', l: 'Dark mode', hint: dark \? 'On' : 'Off' \}/, 'the menu keeps its row');
  const src = app.slice(app.indexOf('function applyTheme('), app.indexOf('/* ================= state')), run = kept => {
    const box = new Map(kept ? [['sm-theme', kept]] : []), attrs = {}, meta = { content: '' }, document = { documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: k => attrs[k] } };
    const f = new Function('$', 'document', 'localStorage', 'LS_THEME', src + '; return { setTheme, flipTheme };')(() => meta, document, { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }, 'sm-theme'); return { ...f, now: () => [attrs['data-theme'], box.get('sm-theme'), meta.content] };
  };
  const p = run(); assert.deepEqual(p.now(), ['light', undefined, '#F0F5F2'], 'never chosen: light'); p.setTheme('dark'); assert.deepEqual(p.now(), ['dark', 'dark', '#0B1D1B']); p.flipTheme(); assert.deepEqual(p.now(), ['light', 'light', '#F0F5F2'], 'the menu switches what the page of Settings set'); p.flipTheme(); p.setTheme('dark'); assert.deepEqual(p.now().slice(0, 2), ['dark', 'dark']);
  assert.deepEqual(run('dark').now().slice(0, 2), ['dark', 'dark'], 'it is there again on the next visit');
});
test('Generate and the editor ask Profile who is signed in, for the PIC of what they make', () => {
  assert.match(read('js/template.js'), /madeBy = \(\) => \(\{ \.\.\.newIds, lead: \(window\.Profile && Profile\.person && Profile\.person\(\)\) \|\| '' \}\)/); assert.doesNotMatch(read('js/template.js'), /TR\.make\([^)]*newIds\)/);
  assert.match(read('js/profile.js'), /const person = \(\) => me\(\)\.notion \|\| ''/); assert.match(read('js/editor.js'), /const meNow = \(\) => \(window\.Profile && Profile\.person && Profile\.person\(\)\) \|\| ''/);
});
test('on a phone the two round buttons stand together and the words about saving go under them; the birthday keeps day, month and year side by side', () => {
  const css = read('css/app.css'); assert.match(css, /\.top \.acct\{display:grid;grid-template-columns:auto auto;gap:5px 10px;justify-content:end\}\.top \.acct \.sync\{grid-column:1\/-1;grid-row:2;justify-self:end\}/); assert.match(css, /#proBody \.gr:has\(#pYear\)>\.gv\{flex:1 0 auto;flex-wrap:nowrap\}/);
});
test('somebody Notion does not know, while everyone has to be: a screen of its own, under the windows for an admin', () => {
  const html = read('index.html'), css = read('css/app.css'), app = read('js/app.js');
  assert.match(html, /<div class="gate" id="needLink" role="dialog" aria-modal="true" aria-labelledby="nlTitle">[\s\S]*id="nlGo">Link Notion<[\s\S]*id="nlAgain">Look again<[\s\S]*id="nlPeople" hidden>People<[\s\S]*id="nlOut">Sign out</);
  assert.match(css, /\.gate\.under\{z-index:49\}/); assert.match(css, /\.ov\{position:fixed;inset:0;z-index:50/);
  assert.match(app, /const gate = await gateNow\(\); if \(gate && gate\.must && !gate\.known && !\(await knownNow\(\)\)\) \{ needLink\(role === 'admin'\); if \(role !== 'admin'\) return; \}/);
  assert.match(read('js/profile.js'), /link: toNotion/);
});
test('the people of a step are found by typing: the list has a field at the top, Others always stays, and a phone does not open its keyboard unasked', () => {
  const app = read('js/app.js'), ed = read('js/editor.js'), css = read('css/app.css');
  assert.match(ed, /\{ v: SR\.OTHER, l: 'Others', ic: [^,]+, hint: 'Not in Notion', keep: true,/); assert.match(ed, /\{ tall: true, find: 'Search a name', pick: k =>/);
  assert.match(app, /opt\.find \? `<label class="menu-q">[\s\S]*?<input type="text" id="menuQ"/); assert.match(app, /FindRules\.names\(/); assert.match(app, /opt\.find && matchMedia\('\(pointer:fine\)'\)\.matches \? menu\.querySelector\('#menuQ'\)/);
  assert.match(css, /\.menu button\[hidden\]\{display:none\}/); assert.match(css, /@media \(pointer:coarse\)\{\.menu-q input\{font-size:16px\}\}/);
});
test('the product name: one mark, one face kept for the name, the same family as Lead Gen OS', () => {
  const css = read('css/app.css'), mark = read('favicon.svg');
  // The face is kept with the app: no page asks another site for it.
  assert.match(css, /@font-face\{font-family:"Unbounded";src:url\("\.\.\/fonts\/unbounded-latin\.woff2\?v=\w+"\) format\("woff2"\)/); assert.ok(fs.statSync(path.join(__dirname, '..', 'fonts/unbounded-latin.woff2')).size > 5000);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
  // The title on the page and on the sign-in box is the mark and the name in that face; the full name stays the tab's title.
  assert.match(html, /<div class="ttl"><img class="mark" src="favicon\.svg\?v=\w+"[^>]*alt=""><div><h1 class="wordmark">Schedule<\/h1>/);
  assert.match(html, /<h1><span class="wordmark">Schedule<\/span><small>Social Media Production<\/small><\/h1>/);
  assert.match(html, /<title>Social Media Production Schedule<\/title>/);
  // A browser keeps an icon by its address, so the icons carry the version like the scripts do.
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="favicon\.svg\?v=\w+">/);
  // The mark: a rounded tile, three staggered bars, the dot at the end of the last one (the day it is posted).
  assert.equal((mark.match(/<path /g) || []).length, 3); assert.match(mark, /<circle cx="49\.5" cy="45" r="5\.3"/); assert.doesNotMatch(mark, /<polygon/);
});

/* ---------- a file that changes must change its address ---------- */
test('nothing of ours is asked for without the version of the page: under an unchanged address a browser that was here before keeps the old file', () => {
  const V = (html.match(/js\/app\.js\?v=(\w+)/) || [])[1], EXT = 'svg|png|jpg|webp|woff2|js|css|webmanifest|json|bin'; assert.ok(V, 'the page has a version');
  for (const f of ['index.html', 'claude.html']) assert.deepEqual([...read(f).matchAll(new RegExp(`(?:src|href)="(?!https?:|//|data:|#)([^"?]+\\.(?:${EXT}))(?:\\?v=(\\w+))?"`, 'g'))].filter(m => m[2] !== V).map(m => m[1]), [], f + ': these have no version, or another one');
  assert.deepEqual([...read('css/app.css').matchAll(/url\(["']?(?!data:|https?:|#)([^)"'?]+)(?:\?v=(\w+))?["']?\)/g)].filter(m => m[2] !== V).map(m => m[1]), [], 'css/app.css');
  assert.deepEqual(JSON.parse(read('manifest.webmanifest')).icons.map(i => i.src).filter(s => !s.endsWith('?v=' + V)), [], 'manifest.webmanifest');
  assert.deepEqual([...read('sw.js').matchAll(/['"`]([\w./-]+\.(?:svg|png|jpg|webp))(?:\?v=(\w+))?['"`]/g)].filter(m => m[2] !== V).map(m => m[1]), [], 'sw.js');
  /* In the code a picture's address ends in the version its own script was loaded with: `buddies/${k}.webp${V}`. A bare name in quotes has none. */
  const bare = fs.readdirSync(path.join(__dirname, '../js')).filter(f => f.endsWith('.js')).flatMap(f => [...read('js/' + f).matchAll(/[\w/${}.-]+\.(?:svg|png|jpg|webp|woff2|bin)(?=["'`])/g)].map(m => f + ': ' + m[0]));
  assert.deepEqual(bare, [], 'addresses in the code without ${V}');
  assert.match(read('tools/set-version.mjs'), /index\.html[\s\S]*claude\.html[\s\S]*css\/app\.css[\s\S]*manifest\.webmanifest[\s\S]*sw\.js/);
});

test('people are picked with the picture Notion has, or the first letter of their name; a picture that does not load leaves the letter', () => {
  const src = app.slice(app.indexOf('/* The picture of a person'), app.indexOf('/* ================= saving')), f = new Function('state', 'esc', 'personName', src + '; return personPic;')({ people: [{ id: 'a', name: 'l ww', avatar: 'https://p.example/a.png' }, { id: 'b', name: 'JIA', avatar: '' }, { id: 'c', name: 'x', avatar: 'javascript:1' }] }, s => String(s).replace(/"/g, '&quot;'), k => ({ a: 'l ww', b: 'JIA', c: 'x' })[k] || 'Ali');
  assert.match(f('a'), /^<i class="pav" data-key="pic:a" aria-hidden="true">L<img src="https:\/\/p\.example\/a\.png" alt=""[^>]*referrerpolicy="no-referrer"/); for (const k of ['b', 'c', 'other:Ali']) assert.doesNotMatch(f(k), /<img/); assert.match(f('b'), />J</); assert.match(editor, /ic: personPic\(p\.id\)/); assert.match(app, /document\.addEventListener\('error', e => \{ if \(isPic/); assert.match(app, /document\.addEventListener\('load', e => \{ if \(isPic/, 'the letter is seen until the picture is here');
});

test('whoever was picked keeps their picture beside the name, also when the editor is drawn again', () => {
  const src = editor.slice(editor.indexOf('function whoHtml('), editor.indexOf('/* Someone without a Notion account')), f = new Function('SR', 'asSelf', 'selfOf', 'specialist', 'esc', 'personName', 'personPic', src + '; return whoHtml;')({ whoKeys: () => ['a', 'other:Ali'], UNASSIGNED: 'Not assigned' }, r => r, () => 'a', () => 'a', String, k => 'N ' + k, k => `[pic ${k}]`); const h = f({}); inOrder(h, 'chip self', '[pic a]', 'N a', 'Remove N a', '[pic other:Ali]', 'N other:Ali'); assert.match(read('js/motion.js'), /KEEP = \[[^\]]*'here'/, 'the page drawn anew does not hide a picture that is loaded');
});
test('what floats over the page has a name of its own: nothing else on the page may be called the same, or it would be lifted out of its place', () => {
  const src = Object.fromEntries([...fs.readdirSync(path.join(__dirname, '../js')).filter(f => f.endsWith('.js') && !/^(lang-zh|buddy-lines)/.test(f)).map(f => [f, read('js/' + f)]), ['index.html', html]]);
  const names = new Set([...css.matchAll(/(?:^|[},\n])\s*\.([a-zA-Z][\w-]*)\{[^}]*position:fixed/g)].map(m => m[1])); assert.ok(names.has('fresh') && names.size > 1);
  for (const n of names) { const quoted = new RegExp('(?:class(?:Name)?\\s*=\\s*\\\\?["\'`][^"\'`>]*(?:[ ?:]\\s*[\'"])?|\\? \')\\b' + n + '(?=[ "\'`])'), use = Object.keys(src).filter(f => quoted.test(src[f]) && f !== 'index.html'); assert.ok(use.length <= 1, `.${n} is used in ${use.join(' and ')}`); }
  assert.match(editor, /class="\$\{ed\.swap \? 'swap-in' : ''\}"/); assert.match(css, /\.swap-in\{animation:appear/);
});
test('a card keeps its labels few: the day and what it means stand together, and a second shoot shares a label with its days', () => {
  const run = (t, given = {}) => drawCards(`metaTags(${JSON.stringify(t)}, {})`, given).replace(/ data-say="\w+"/g, ''); assert.match(app, /<span class="wn">\$\{day\}\$\{now\}<\/span>/); assert.match(app, /\$\{no\} · `/); assert.doesNotMatch(run({ id: 'a', cid: 'c', stage: 'shoot', workDate: 'Wed 30', brand: 'x', item: 'Reels' }), /class="wn"/, 'only a day needs no pair');
});
test('the names of the stages stay in sight on the Board: a heading of its own above the table, moved sideways with it, and said only once to a screen reader', () => {
  const m = between('function matrixHtml(', '\n/* Capacity'); assert.match(m, /<div class="mx-hd"[^>]*aria-hidden="true"><table class="mx">\$\{head\}<\/table><\/div>/); assert.equal((m.match(/\$\{head\}/g) || []).length, 2); assert.match(css, /\.mx-hd\{position:sticky;top:calc\(14px \+ var\(--barh,48px\)/); assert.match(css, /@media \(max-width:600px\)\{\.mx-hd\{display:none\}/);
  const table = { scrollLeft: 40 }, box = { getBoundingClientRect: () => ({ top: -200 }), querySelector: () => table }, on = {}, h = { scrollLeft: 0, parentElement: box, getBoundingClientRect: () => ({ top: 62 }), classList: { toggle: (c, v) => { on[c] = v; } } };
  const run = new Function('document', app.match(/function holdHead\(\) \{[\s\S]*?\n\}/)[0] + ' return holdHead;')({ querySelector: () => h }); run(); assert.deepEqual([h.scrollLeft, on.stuck], [40, true]); box.getBoundingClientRect = () => ({ top: 62 }); run(); assert.equal(on.stuck, false);
});
