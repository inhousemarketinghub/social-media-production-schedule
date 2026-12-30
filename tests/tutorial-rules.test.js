/* The tutorial, its rules: who is taught what, what counts as seen, where the words stand beside the thing they are about, and that every
   step points at something that is on the page. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const TR = require('../js/tutorial-rules.js'), LR = require('../js/look-rules.js'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ids = (kind, o) => TR.lessonsFor(kind, { calendar: true, ...o }).map(l => l.id), steps = (id, kind) => TR.stepsOf(id, kind), KINDS = ['viewer', 'helper', 'maker', 'admin'];

/* ---------- who ---------- */
test('who somebody is, for the tutorial: by their right first, then by what they do on the cards', () => {
  const tasks = [{ lead: 'ann', people: ['bo'] }, { lead: 'ann', people: [] }, { lead: '', people: ['cy'] }], of = o => TR.kindOf({ canWrite: true, isAdmin: false, me: '', specialist: 'sp', tasks, ...o });
  assert.equal(of({ canWrite: false }), 'viewer'); assert.equal(of({ canWrite: false, me: 'ann' }), 'viewer', 'the right counts, not the cards'); assert.equal(of({ isAdmin: true, me: 'bo' }), 'admin');
  assert.equal(of({ me: 'ann' }), 'maker'); assert.equal(of({ me: 'bo' }), 'helper'); assert.equal(of({ me: 'cy' }), 'helper'); assert.equal(of({ me: 'sp' }), 'maker', 'the Specialist, whose cards may carry no name');
  assert.equal(of({ me: 'nobody' }), 'maker', 'on no card yet: better too much than too little'); assert.equal(of({ me: '' }), 'maker'); assert.equal(of({ me: 'BO' }), 'helper', 'an id in capitals is the same id');
});
test('the first tour: seven steps for who makes contents, five for who helps, four for who only looks', () => {
  assert.deepEqual(KINDS.map(k => steps('tour', k).length), [4, 5, 7, 7]); assert.deepEqual(steps('tour', 'maker').map(s => s.id), steps('tour', 'admin').map(s => s.id));
  for (const k of ['viewer', 'helper']) assert.ok(!steps('tour', k).some(s => /Add task|Create/.test(JSON.stringify(s))), k + ' is not taught how to make a content');
  assert.ok(!steps('tour', 'viewer').some(s => s.do), 'nothing to do for who may not'); assert.match(JSON.stringify(steps('tour', 'helper')), /Who[^"]*Me/, 'who helps learns to find their own cards');
});
test('the other lessons: short, few, and only those somebody can use', () => {
  assert.deepEqual(ids('viewer'), ['tour', 'signs', 'phone']); assert.deepEqual(ids('helper'), ['tour', 'signs', 'week', 'notion', 'calendar', 'phone']);
  assert.deepEqual(ids('maker'), ['tour', 'signs', 'week', 'month', 'notion', 'calendar', 'phone']); assert.deepEqual(ids('admin'), ['tour', 'signs', 'week', 'month', 'notion', 'calendar', 'phone', 'people']);
  assert.ok(!ids('maker', { calendar: false }).includes('calendar'), 'no calendar to link: no lesson about it');
  for (const k of KINDS) for (const l of TR.lessonsFor(k, { calendar: true })) if (l.id !== 'tour') { const n = TR.stepsOf(l.id, k).length; assert.ok(n >= 3 && n <= 5, `${l.id} for ${k}: ${n}`); }
  assert.deepEqual(TR.groups('admin', { calendar: true }).map(g => [g.name, g.lessons.length]), [['Start here', 1], ['Everyday work', 3], ['Connections', 3], ['Team', 1]]); assert.deepEqual(TR.groups('viewer', { calendar: true }).map(g => g.name), ['Start here', 'Everyday work', 'Connections'], 'no empty group');
});

test('an empty template: there is no month to make, so nobody is told to check one', () => { const n = have => TR.stepsOf('month', 'maker', have).map(s => s.id); assert.ok(n({ template: true }).includes('count')); assert.ok(!n({ template: false }).includes('count')); assert.equal(n({ template: false }).length, 4); });

/* ---------- words ---------- */
const all = TR.LESSONS.flatMap(l => l.steps.map(s => ({ ...s, lesson: l.id })));
test('the words are English, as the rest of Schedule, and formal: no exclamation; every step has a title and a few words', () => {
  const words = JSON.stringify(TR.LESSONS) + JSON.stringify(TR.WORDS); assert.doesNotMatch(words + read('js/tutorial.js'), /[\u3000-\u9FFF\uFF00-\uFFEF]/); assert.doesNotMatch(words, /[!~—]|\b(oops|yay|hey|awesome|magic|simply|just)\b|[\u{1F300}-\u{1FAFF}]/iu);
  TR.LESSONS.forEach(l => { assert.ok(l.name && l.name.length <= 24, l.name); assert.ok(l.about, l.id); }); assert.equal(new Set(TR.LESSONS.map(l => l.name)).size, TR.LESSONS.length);
  all.forEach(s => { assert.ok(s.title && s.title.length <= 26, `${s.lesson}/${s.id} ${s.title}`); assert.ok(s.text && s.text.length <= 160, `${s.lesson}/${s.id}: ${[...s.text].length}`); assert.ok(!s.phone || s.phone.length <= 160); });
  TR.LESSONS.forEach(l => assert.equal(new Set(l.steps.map(s => s.id)).size, l.steps.length, l.id));
});
/* What is called by its name in the words has that name on the screen, letter for letter. A name is what starts with a capital letter inside a sentence; the ones that start a sentence are listed. */
const SRC = ['index.html', ...fs.readdirSync(path.join(__dirname, '../js')).filter(f => f.endsWith('.js') && !f.startsWith('tutorial')).map(f => 'js/' + f)].map(read).join('\n');
const FIRST = ['Needs attention', 'To-do', 'Board', 'Calendar', 'Workload', 'Filter', 'Edit by', 'Due tomorrow', 'Template', 'Settings', 'Projects', 'Planning', 'Admin', 'Can edit', 'View only', 'Undo', 'PIC', 'Status'];
const NAMES = ['Add task', 'All stages', 'Batch', 'Can edit', 'Content Drafting', 'Create', 'Done Planning', 'Editing', 'Filter', 'Generate a month', 'Generate', 'Add to Calendar', 'Update Calendar', 'Link Google Calendar', 'Link Notion', 'Move to…', 'Notifications', 'Add phone', 'Plan', 'Recently deleted', 'Save', 'Shoot Date', 'Shooting', 'Check', 'Who', 'Me', 'Profile', 'Topic', 'Add', ...FIRST];
test('every name in the words is on the screen under exactly that name', () => {
  const texts = all.flatMap(s => [s.text, s.phone, ...(s.do || []).flatMap(d => [d.say, d.phone, d.done])]).filter(Boolean), PRODUCT = ['Schedule', 'Notion', 'Google Calendar', 'iPhone', 'Social Media Specialist', 'Home Screen', 'Tutorial', 'Statuses'];
  for (const n of new Set(NAMES)) { assert.ok(SRC.includes(n), n + ' is not on the screen'); assert.ok(texts.some(t => t.includes(n)), n + ' is not said any more'); }
  /* Every capital letter inside a sentence belongs to one of them. */
  const known = [...PRODUCT, ...NAMES].sort((a, b) => b.length - a.length); for (const t of texts) { let rest = t; known.forEach(n => { rest = rest.split(n).join('·'); }); const odd = rest.match(/(?<![.?:] |^)\b[A-Z][a-z]+/g); assert.equal(odd, null, `${odd} in: ${t}`); }
});

/* ---------- every step points at something that is there ----------
   A later redesign that takes an element away, or gives it another name, fails here. Each piece of a selector is looked for in the page and
   in the scripts that draw it. */
/* The page and its scripts without their comments: a word in a remark draws nothing. */
const DRAWN = SRC.replace(/\/\*[\s\S]*?\*\//g, ''), BY = { 'data-key': ["line\\('V'"], 'data-v': ["\\{ v: 'V'"], 'data-p': ["act\\('V'"], 'data-page': ["row\\('V'"] };
const drawn = {
  id: v => new RegExp(`id="${v}"`).test(DRAWN), cls: v => new RegExp(`class="[^"\\n]{0,160}?(?<![\\w-])${v}(?![\\w-])`).test(DRAWN),
  /* A value stands beside its name, or is handed to the one function that writes that name: line('r:who', …) and so on. */
  attr: (n, v) => new RegExp(`${n}="${v}"`).test(DRAWN) || (BY[n] || []).some(f => new RegExp(f.replace('V', v)).test(DRAWN)),
};
const parts = sel => [...sel.matchAll(/#([\w-]+)|\.([\w-]+)|\[([\w-]+)="([^"]+)"\]/g)].map(m => m[1] ? ['id', m[1]] : m[2] ? ['cls', m[2]] : ['attr', m[3], m[4]]);
test('every step points at something the page draws', () => {
  let n = 0; for (const s of all) for (const sel of [s.at, s.also, s.or, s.needs].filter(Boolean)) for (const [k, ...v] of parts(sel)) { n++; assert.ok(drawn[k](...v), `${s.lesson}/${s.id}: ${sel} (${v.join('=')}) is not on the page any more`); } assert.ok(n > 40, String(n));
  assert.ok(!drawn.id('noSuchThing') && !drawn.cls('noSuchThing') && !drawn.attr('data-key', 'r:nothing') && !drawn.attr('data-e', 'r:who'), 'the test itself notices what is missing');
  for (const s of all) assert.ok(s.at || s.scene.startsWith('show:'), `${s.lesson}/${s.id} points at nothing`);
});
test('every scene and every sample a step asks for is one the page can set up', () => {
  const code = read('js/tutorial.js'), list = n => [...code.match(new RegExp(`const ${n} = \\{([\\s\\S]*?)\\n  \\};`))[1].matchAll(/^    '?([\w:]+)'?(?::|\()/gm)].map(m => m[1]), scenes = list('SCENES'), shows = list('SHOWS');
  const asks = all.flatMap(s => [s.scene, ...(s.do || []).map(d => d.then).filter(Boolean)]); for (const s of asks) { const [a, b] = s.split(':'); if (a === 'show') assert.ok(shows.includes(b), s); else assert.ok(scenes.includes(s), s); }
  assert.deepEqual(shows.filter(x => !asks.includes('show:' + x)), [], 'and none that nobody uses');
});

/* ---------- seen or not ---------- */
test('what is kept with the account: seen once, and which lessons are done; anything else falls away', () => {
  assert.deepEqual(TR.clean(null), { seen: false, done: {} }); assert.deepEqual(TR.clean({ seen: true, done: { tour: true, phone: true } }), { seen: true, done: { phone: true, tour: true } });
  assert.deepEqual(TR.clean({ seen: 'yes', done: ['tour'] }), { seen: false, done: {} }); assert.deepEqual(TR.clean({ done: { tour: 1, '<b>': true, constructor: true, x: true } }), { seen: false, done: { constructor: true } }, 'a lesson of a later version stays, code does not');
  assert.equal(JSON.stringify(TR.clean({ done: { tour: true, cal: true }, seen: true })), JSON.stringify(TR.clean({ seen: true, done: { cal: true, tour: true } })), 'the same thing is always written the same way');
  assert.deepEqual(LR.withDefaults({ tour: { seen: true, done: { tour: true } } }).tour, { seen: true, done: { tour: true } }); assert.deepEqual(LR.DEFAULT.tour, { seen: false, done: {} });
});
test('what the account says and what this browser remembers are put together: seen is seen, done is done', () => { assert.deepEqual(TR.join({ seen: false, done: { tour: true } }, { seen: true, done: { phone: true } }), { seen: true, done: { phone: true, tour: true } }); assert.deepEqual(TR.join({ seen: true, done: {} }, null), { seen: true, done: {} }); });
test('two devices finished different lessons: both stay finished', () => {
  const SR = require('../js/schedule-rules.js'), base = { seen: true, done: { tour: true } }; assert.deepEqual(TR.clean(SR.merge(base, { seen: true, done: { tour: true, phone: true } }, { seen: true, done: { signs: true, tour: true } }, true)), { seen: true, done: { phone: true, signs: true, tour: true } });
});
test('the welcome card comes once, and only when nothing else is asking and nobody is at work already', () => {
  const g = o => TR.greet({ there: true, seen: false, asked: false, used: false, busy: false, ...o }); assert.equal(g(), 'show'); assert.equal(g({ busy: true }), 'wait'); assert.equal(g({ seen: true }), 'no'); assert.equal(g({ seen: true, busy: true }), 'no');
  assert.equal(g({ there: false }), 'no', 'the account did not answer: nobody knows whether they saw it'); assert.equal(g({ used: true }), 'no', 'somebody at work is not interrupted'); assert.equal(g({ asked: true }), 'no', 'somebody who came from a reminder wants to see that'); assert.equal(g({ busy: true, used: true }), 'no');
});

/* ---------- where the words stand ---------- */
const V = { w: 1280, h: 800 }, B = { w: 340, h: 220 }, inside = (p, v, b) => p.x >= 0 && p.y >= 0 && p.x + b.w <= v.w && p.y + b.h <= v.h, over = (p, b, r) => Math.max(0, Math.min(p.x + b.w, r.x + r.w) - Math.max(p.x, r.x)) * Math.max(0, Math.min(p.y + b.h, r.y + r.h) - Math.max(p.y, r.y));
test('beside what they are about, never over it as long as there is room, and always inside the window', () => {
  for (const r of [{ x: 40, y: 80, w: 500, h: 120 }, { x: 1150, y: 20, w: 40, h: 40 }, { x: 600, y: 700, w: 100, h: 60 }, { x: 0, y: 300, w: 90, h: 400 }, { x: 400, y: 100, w: 500, h: 620 }]) { const p = TR.place(V, B, [r]); assert.ok(inside(p, V, B), JSON.stringify([r, p])); assert.equal(over(p, B, r), 0, JSON.stringify([r, p])); }
  const two = [{ x: 1000, y: 150, w: 60, h: 34 }, { x: 1150, y: 20, w: 40, h: 40 }], p = TR.place(V, B, two); two.forEach(r => assert.equal(over(p, B, r), 0)); assert.ok(inside(TR.place(V, B, []), V, B), 'nothing to point at: in the middle');
  const huge = TR.place(V, B, [{ x: 10, y: 10, w: 1260, h: 780 }]); assert.ok(inside(huge, V, B), 'something as large as the window: it stands on it, but inside');
});
test('on a phone they take the whole width, at the bottom, or at the top when what they are about is below; between two things when that covers neither', () => {
  const v = { w: 375, h: 812, phone: true }, b = { w: 351, h: 220 }, y = l => TR.place(v, b, l).y, low = y([{ x: 20, y: 100, w: 300, h: 100 }]), high = y([{ x: 300, y: 740, w: 56, h: 56 }]); assert.ok(low > 500, String(low)); assert.ok(high < 60, String(high));
  const mid = TR.place(v, b, [{ x: 16, y: 60, w: 340, h: 200 }, { x: 200, y: 740, w: 160, h: 50 }]); assert.equal(over(mid, b, { x: 16, y: 60, w: 340, h: 200 }) + over(mid, b, { x: 200, y: 740, w: 160, h: 50 }), 0); assert.equal(TR.place(v, b, []).x, 12);
  for (const w of [320, 375, 430]) { const p = TR.place({ w, h: 568, phone: true }, { w: w - 24, h: 230 }, [{ x: 0, y: 200, w, h: 120 }]); assert.ok(p.x === 12 && p.y >= 0 && p.y + 230 <= 568); }
});
test('the one who leads stands above the words: there is room for them, and on a small phone the thing below is shown rather than hidden behind the words', () => {
  const v = { w: 375, h: 700, phone: true }, b = { w: 351, h: 191, head: 50 }, l = [{ x: 11, y: 168, w: 353, h: 84 }, { x: 11, y: 444, w: 353, h: 78 }], p = TR.place(v, b, l); assert.ok(l.every(r => over(p, b, r) < r.w * r.h * .4), JSON.stringify(p)); assert.ok(TR.place(v, b, [{ x: 300, y: 620, w: 70, h: 70 }]).y >= 62, 'not cut off at the top');
  const q = TR.place(V, { ...B, head: 50 }, [{ x: 40, y: 80, w: 500, h: 120 }]); assert.ok(q.y - 50 >= 200, 'nor over what is above the words');
});
test('what has to be pressed is never hidden behind the words, however small it is beside the other thing', () => {
  for (const h of [568, 667, 812]) { const v = { w: 375, h, phone: true }, b = { w: 351, h: 241, head: 50 }, rows = { x: 11, y: 150, w: 353, h: 238 }, key = { x: 224, y: h - 65, w: 140, h: 58, must: true }, p = TR.place(v, b, [rows, key]); assert.equal(over(p, b, key), 0, String(h)); }
});
test('the shade has a hole for each thing, with round corners, and none for what is not there', () => {
  const d = TR.shade(100, 50, [{ x: 10, y: 10, w: 20, h: 10, r: 4 }, { x: 0, y: 0, w: 0, h: 0, r: 0 }]); assert.match(d, /^M0 0H100V50H0Z M14 10H26/); assert.equal((d.match(/M/g) || []).length, 2); assert.doesNotMatch(d, /NaN|undefined/);
  assert.match(TR.shade(100, 50, [{ x: 10, y: 10, w: 6, h: 4, r: 40 }]), /M12 10H14/, 'a corner is never larger than half the hole');
});
