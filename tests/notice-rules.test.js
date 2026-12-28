/* What a buddy brings as notifications. 2026-12-23 is a Wednesday in W3, the second-to-last week of December. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const SR = require('../js/schedule-rules.js'), NR = require('../js/notice-rules.js'), LR = require('../js/look-rules.js'), TODAY = '2026-12-23', read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let n = 0; const T = (cid, stage, o = {}) => SR.normTask({ id: `${cid}-${stage}-${++n}`, cid, month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: cid, owner: 'personal', days: 1, cycle: '2026-12', done: false, shot: false, ...o }), DONE = { done: true, shot: true };
const list = (tasks, o = {}) => NR.list({ tasks, today: TODAY, settings: { brands: [{ id: 'dc', name: 'DC' }], planned: { '2027-01': ['dc'] } }, asset: { lead: 1, workDays: 5, today: TODAY }, ...o }), kinds = l => l.map(x => x.k), of = (l, k) => l.filter(x => x.k === k);

test('late comes first, then at risk, then feedback, today, no day chosen and the month to plan', () => {
  const l = list([T('Old', 'edit', { workDate: '2026-12-21' }), T('Old', 'post', { date: '2026-12-31', week: 4 }), T('Soon', 'edit', { workDate: '2026-12-24' }), T('Soon', 'post', { date: '2026-12-24' }), T('Now', 'design', { workDate: TODAY, week: 3 }), T('Now', 'post', { month: '2027-01', week: 2 }), T('Some', 'design', {}), T('Some', 'post', { month: '2027-01', week: 2 })],
    { settings: { brands: [{ id: 'dc', name: 'DC' }, { id: 'x', name: 'X' }], planned: {} }, feedback: [{ id: 'f1', kind: 'bug', message: 'hi' }] });
  assert.deepEqual([...new Set(kinds(l))], ['late', 'risk', 'feedback', 'today', 'week', 'plan']); assert.equal(of(l, 'late')[0].t.cid, 'Old'); assert.equal(of(l, 'plan')[0].n, 2); assert.equal(of(l, 'plan')[0].id, 'plan:2027-01');
});
test('nothing is said twice, every id is its own, and what is done says nothing', () => {
  const l = list([T('A', 'shoot', { workDate: TODAY }), T('A', 'post', { date: TODAY }), T('B', 'edit', { workDate: TODAY, ...DONE }), T('B', 'post', { date: TODAY, ...DONE })]); assert.equal(new Set(l.map(x => x.id)).size, l.length); const about = l.filter(x => x.t).map(x => x.t.id); assert.equal(new Set(about).size, about.length); assert.ok(l.every(x => !x.t || x.t.cid !== 'B'));
});
test('the shoots of one day are one notification', () => { const l = of(list(['A', 'B', 'C'].flatMap(c => [T(c, 'shoot', { workDate: TODAY }), T(c, 'post', { month: '2027-01', week: 2 })])), 'today'); assert.equal(l.length, 1); assert.equal(l[0].more, 2); });
test('a kind that is switched off is not brought, and leaves its things to the next one that fits, as on the phone', () => {
  const tasks = [T('Soon', 'edit', { workDate: TODAY }), T('Soon', 'post', { date: '2026-12-24' })]; assert.deepEqual(kinds(list(tasks)), ['risk']); assert.deepEqual(kinds(list(tasks, { kinds: { risk: false } })), ['today']); assert.deepEqual(list(tasks, { kinds: { risk: false, today: false } }), []);
});
test('cleared stays away, comes back only when it is news again: another day, or late where it was only at risk', () => {
  const edit = T('S', 'edit', { workDate: '2026-12-23' }), post = T('S', 'post', { date: '2026-12-24' }), l = list([edit, post]), gone = NR.drop({}, l.map(x => x.id), TODAY, l.map(x => x.id)); assert.deepEqual(NR.fresh(list([edit, post]), gone), []);
  assert.equal(NR.fresh(list([edit, { ...post, date: '2026-12-25' }]), gone).length, 1); const later = NR.fresh(list([edit, post], { today: '2026-12-25', asset: { lead: 1, workDays: 5, today: '2026-12-25' } }), gone); assert.equal(later[0].k, 'late');
  assert.equal(NR.fresh(l, NR.back(gone, [l[0].id]))[0].id, l[0].id);
});
test('what nobody could be told again is forgotten after two weeks, but not while the schedule is not known', () => {
  const gone = { 'late:old:1': '2026-11-01', 'late:here:1': '2026-11-01', 'late:new:1': '2026-12-20' }; assert.deepEqual(Object.keys(NR.drop(gone, ['risk:x:1'], TODAY, ['late:here:1'])).sort(), ['late:here:1', 'late:new:1', 'risk:x:1']); assert.equal(Object.keys(NR.drop(gone, [], TODAY, null)).length, 3);
});
test('off until somebody switches it on; what is stored is cleaned and never grows without end', () => {
  assert.deepEqual(LR.withDefaults(null).bell, { on: false, by: '', gone: {} }); assert.deepEqual(NR.clean({ on: 'yes', by: 'cat', gone: { 'late:a:1': 'soon', 'evil:a': TODAY, 'late:b:1': TODAY } }), { on: false, by: '', gone: { 'late:b:1': TODAY } });
  const many = Object.fromEntries(Array.from({ length: 900 }, (_, i) => [`late:${i}:1`, i < 5 ? '2026-12-23' : '2026-12-01'])), c = NR.clean({ on: true, by: 'dog', gone: many }); assert.equal(Object.keys(c.gone).length, 400); assert.ok(c.gone['late:3:1']); assert.deepEqual(NR.clean(c), c);
  for (const bad of [null, [], 'x', { gone: [] }]) assert.deepEqual(NR.clean(bad), NR.DEFAULT);
});
test('two devices clear different ones: both stay cleared', () => { const base = NR.clean({ on: true }), a = { ...base, gone: { 'late:a:1': TODAY } }, b = { ...base, gone: { 'late:b:1': TODAY } }; assert.deepEqual(Object.keys(SR.merge(base, a, b, false).gone).sort(), ['late:a:1', 'late:b:1']); assert.match(read('js/look.js'), /LATER = \[[^\]]*'bell'[^\]]*\]/); });
test('only what is urgent, or from somebody else, shows itself; the plan of the day waits in the number', () => { assert.deepEqual(NR.KINDS.filter(k => NR.loud({ k })), ['late', 'risk', 'feedback']); });

const code = read('js/notice.js'), css = read('css/app.css'), buddy = read('js/buddy.js');
test('the page: a tap goes to the one that was chosen, poking on is about the buddy again, and nothing is deleted from the schedule', () => {
  assert.match(buddy, /prod\(b\); ring\(b\);/); assert.match(buddy, /b\.temper\.n >= BR\.CROSS\) Notice\.leave\(\)/); assert.doesNotMatch(code, /deleteTask|commit\(|sb\./); assert.match(code, /toast\([^;]*_t\('Undo'\)/);
});
test('names and messages people wrote never bring their own markup', () => { assert.match(code, /<b>\$\{esc\(title\)\}<\/b><small>\$\{esc\(sub\)\}<\/small>/); });
test('it asks for nothing that moves or shines through when the system says so', () => { assert.match(css, /prefers-reduced-transparency:reduce\)\{\.nt-v/); assert.match(code, /Motion\.spring/); });
