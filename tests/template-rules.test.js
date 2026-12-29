/* The monthly template's rules. A step stands in a column: 1 to 4 are the weeks of the month its content belongs to,
   0 is W4 of the month before, 5 and 6 are W1 and W2 of the month after. */
const test = require('node:test'), assert = require('node:assert/strict');
const SR = require('../js/schedule-rules.js'), TR = require('../js/template-rules.js');

const BRANDS = ['dc', '2990'], t = (id, item, brand, stage, week, o = {}) => ({ id, item, brand, stage, week, owner: 'personal', days: stage === 'post' ? 0 : 1, cycleRel: 0, note: '', ...o });
const REEL = [t('s1', 'Reels 1', 'dc', 'shoot', 4, { cycleRel: 1 }), t('e1', 'Reels 1', 'dc', 'edit', 1), t('p1', 'Reels 1', 'dc', 'post', 2), t('s2', 'Reels 1', '2990', 'shoot', 4, { cycleRel: 1 }), t('e2', 'Reels 1', '2990', 'edit', 1, { owner: 'outsource', days: 0 }), t('p2', 'Reels 1', '2990', 'post', 2)];
let n = 0; const ids = () => { n = 0; return { uid: () => 'n' + ++n, cid: () => 'c' + ++n }; };

test('a week and its batch are one column, there and back', () => {
  [[4, 1, 0], [1, 0, 1], [4, 0, 4], [1, -1, 5], [2, -1, 6]].forEach(([week, cycleRel, c]) => { assert.equal(TR.col({ week, cycleRel }), c); assert.deepEqual(TR.place(c), { week, cycleRel }); });
  assert.equal(TR.col({ week: 4, cycleNext: true }), 0, 'the way it was stored first'); assert.equal(TR.col({ week: 2 }), 2);
  assert.deepEqual([0, 2, 5].map(TR.weekText), ['W4, month before', 'W2', 'W1, month after']);
});

test('one line per content: brands that work in the same weeks share it', () => {
  const [l, ...more] = TR.lines(REEL, BRANDS); assert.deepEqual(more, []); assert.deepEqual([l.item, l.type, l.brands, l.a, l.z], ['Reels 1', 'reels', ['dc', '2990'], 0, 2]);
  assert.deepEqual(l.steps.map(s => [s.stage, s.col, s.tasks.map(x => x.id)]), [['shoot', 0, ['s1', 's2']], ['edit', 1, ['e1', 'e2']], ['post', 2, ['p1', 'p2']]]);
  const apart = TR.lines(REEL.map(x => x.id === 'e2' ? { ...x, week: 2 } : x), BRANDS); assert.deepEqual(apart.map(x => x.brands), [['dc'], ['2990']]); assert.notEqual(apart[0].key, apart[1].key);
});
test('the order of the lines: other work by week, then Reels, then Post, by number', () => {
  const l = TR.lines([t('a', 'Post 2', 'dc', 'post', 1), t('b', 'Reels 10', 'dc', 'post', 1), t('c', 'Reels 2', 'dc', 'post', 4), t('d', 'Content Drafting', 'dc', 'pre', 2), t('e', 'Content Planning', 'dc', 'pre', 1)], BRANDS);
  assert.deepEqual(l.map(x => x.item), ['Content Planning', 'Content Drafting', 'Reels 2', 'Reels 10', 'Post 2']);
});
test('a brand that was taken out of Settings keeps its line, after the others', () => { assert.deepEqual(TR.lines([t('a', 'Reels 1', 'gone', 'post', 1), t('b', 'Reels 1', '2990', 'post', 2)], BRANDS).map(l => l.brands), [['2990'], ['gone']]); });

test('a step moved to another week: every brand of the line, nothing else, and the old way of storing goes', () => {
  const l = TR.lines(REEL, BRANDS)[0], out = TR.moveStep(REEL, l, 'edit', 1, 5); assert.deepEqual(out.filter((x, i) => x !== REEL[i]).map(x => [x.id, x.week, x.cycleRel]), [['e1', 1, -1], ['e2', 1, -1]]);
  assert.equal(TR.moveStep(REEL, l, 'edit', 3, 5), null, 'no such step there any more'); assert.equal(TR.moveStep(REEL, l, 'edit', 1, 1), null, 'it is there already');
  const old = [t('x', 'Post 1', 'dc', 'design', 4, { cycleRel: undefined, cycleNext: true })], m = TR.moveStep(old, TR.lines(old, BRANDS)[0], 'design', 0, 2)[0]; assert.deepEqual([m.week, m.cycleRel, 'cycleNext' in m], [2, 0, false]);
});
test('turned around: a step that now comes before the one it needs', () => {
  const l = TR.lines(REEL, BRANDS)[0]; assert.deepEqual([TR.turned(l, 'edit', 1, 3)?.stage, TR.turned(l, 'shoot', 0, 2)?.stage, TR.turned(l, 'edit', 1, 2)], ['post', 'edit', undefined]);
});

test('Generate: one content stays one content, also when its work starts a month early', () => {
  const out = TR.make(REEL, '2027-02', BRANDS, ids()); assert.equal(new Set(out.map(x => x.cid)).size, 2, 'one for each brand'); assert.equal(out.length, 6);
  const dc = out.filter(x => x.brand === 'dc'); assert.equal(new Set(dc.map(x => x.cid)).size, 1); assert.deepEqual(dc.map(x => [x.stage, x.month, x.week, x.cycle]), [['shoot', '2027-01', 4, '2027-02'], ['edit', '2027-02', 1, '2027-02'], ['post', '2027-02', 2, '2027-02']]);
  assert.deepEqual(out.filter(x => x.brand === '2990').map(x => [x.stage, x.owner, x.days]), [['shoot', 'personal', 1], ['edit', 'outsource', 0], ['post', 'personal', 0]]);
  assert.equal(new Set(out.map(x => x.id)).size, 6); out.forEach(x => assert.deepEqual(x, SR.normTask(x)));
});
test('Generate over the turn of the year, and posting in the month after', () => {
  const l = [t('a', 'Post 4', 'dc', 'design', 4), t('b', 'Post 4', 'dc', 'post', 1, { cycleRel: -1 })]; assert.deepEqual(TR.make(l, '2026-12', BRANDS, ids()).map(x => [x.stage, x.month, x.week, x.cycle]), [['design', '2026-12', 4, '2026-12'], ['post', '2027-01', 1, '2026-12']]);
});
test('a posting day that was chosen fills in the posting date of the whole content; without one it stays empty', () => {
  const l = REEL.map(x => x.id === 'p1' ? { ...x, day: 2 } : x), out = TR.make(l, '2027-02', BRANDS, ids()); assert.deepEqual([...new Set(out.filter(x => x.brand === 'dc').map(x => x.date))], [SR.addDays(SR.weekStart('2027-02', 2), 2)]); assert.deepEqual([...new Set(out.filter(x => x.brand === '2990').map(x => x.date))], ['']);
  assert.equal(TR.make([t('p', 'Post 1', 'dc', 'post', 1, { day: 0 })], '2027-02', BRANDS, ids())[0].date, SR.weekStart('2027-02', 1), 'Monday is a day too'); [9, -1, 'x', 1.5].forEach(day => assert.equal(TR.make([t('p', 'Post 1', 'dc', 'post', 1, { day })], '2027-02', BRANDS, ids())[0].date, ''));
});
test('a task for all brands becomes one for each, the days shared', () => {
  const l = [t('a', 'Content Planning', 'all', 'pre', 1, { days: 3 })], out = TR.make(l, '2027-02', BRANDS, ids()); assert.deepEqual(out.map(x => [x.brand, x.days]), [['dc', 1.5], ['2990', 1.5]]); assert.notEqual(out[0].cid, out[1].cid); assert.deepEqual(TR.lines(l, BRANDS)[0].brands, ['all']);
});

test('the days of a normal month: also what other batches leave in it, not Posting, not what is outsourced', () => {
  assert.deepEqual([1, 2, 3, 4].map(w => TR.load(REEL, w)), [1, 0, 0, 2]); assert.equal(TR.load([t('a', 'x', 'dc', 'pre', 1, { days: '1.5' }), t('b', 'y', 'dc', 'post', 1, { days: 4 })], 1), 1.5);
});
test('what a month will be: contents, first work, last posting, days filled in', () => {
  const l = [...REEL.map(x => x.id === 'p1' ? { ...x, day: 4 } : x), t('d', 'Post 1', 'dc', 'post', 1, { cycleRel: -1 }), t('g', 'Content Planning', 'dc', 'pre', 1)], s = TR.summary(TR.make(l, '2027-02', BRANDS, ids()));
  assert.deepEqual([s.reels, s.post, s.general], [2, 1, 1]); assert.deepEqual([s.from, s.to], [SR.weekStart('2027-01', 4), SR.addDays(SR.weekStart('2027-03', 1), 6)]); assert.deepEqual([s.posts, s.dated], [3, 1]); assert.equal(TR.summary([]), null);
});
test('the month offered first is the next one that nothing was planned for', () => {
  const at = (month, cycle) => ({ month, cycle }); assert.equal(TR.nextFree([], '2026-12'), '2026-12'); assert.equal(TR.nextFree([at('2026-12', '2026-12'), at('2026-12', '2027-01')], '2026-12'), '2027-02'); assert.equal(TR.nextFree([at('2026-12', '')], '2026-12'), '2027-01');
});
test('the next number of Reels or Post', () => { assert.equal(TR.nextNo(REEL, 'reels'), 2); assert.equal(TR.nextNo(REEL, 'post'), 1); });

test('further away than one month still finds its column', () => { [[4, 2, -4], [1, -2, 9], [1, 1, -3], [4, -1, 8]].forEach(([week, cycleRel, c]) => { assert.equal(TR.col({ week, cycleRel }), c); assert.deepEqual(TR.place(c), { week, cycleRel }); }); assert.equal(TR.weekText(-4), 'W4, 2 months before'); });

/* ---------- the first template, from a month that has everything ---------- */
const S = (id, cid, stage, month, week, o = {}) => SR.normTask(SR.newRow(stage, { id, cid, item: 'Reels', brand: 'dc', title: cid, month, week, cycle: '2026-12', days: stage === 'post' ? 0 : 1, ...o }));
test('built from the contents of a month, with everything they need, also when it was done a month early', () => {
  const l = [S('a', 'A', 'shoot', '2026-11', 4), S('b', 'A', 'edit', '2026-12', 1), S('c', 'A', 'post', '2026-12', 5), S('x', 'X', 'shoot', '2026-12', 4, { cycle: '2027-01' })], out = TR.fromMonth(l, '2026-12', ids());
  assert.deepEqual(out.map(x => [x.stage, x.week, x.cycleRel, x.item, x.brand]), [['shoot', 4, 1, 'Reels 1', 'dc'], ['edit', 1, 0, 'Reels 1', 'dc'], ['post', 4, 0, 'Reels 1', 'dc']], 'a fifth week counts as the fourth, another batch stays out');
  assert.deepEqual(Object.keys(out[0]).sort(), ['brand', 'cycleRel', 'days', 'id', 'item', 'note', 'owner', 'stage', 'week'], 'no titles, dates or ticks');
});
test('contents without a number get one, in the order they are posted; numbers that are there stay', () => {
  const p = (cid, date, o) => S('p' + cid, cid, 'post', '2026-12', 2, { date, ...o }), l = [p('B', '2026-12-10'), p('A', '2026-12-08'), p('C', '', { item: 'Reels 1' }), p('D', '2026-12-09', { brand: '2990' }), p('E', '', { item: 'Post 4' })];
  assert.deepEqual(Object.fromEntries(TR.fromMonth(l, '2026-12', ids()).map((x, i) => [l[i].cid, x.item])), { B: 'Reels 3', A: 'Reels 2', C: 'Reels 1', D: 'Reels 1', E: 'Post 4' });
  const twice = [S('g', 'G', 'pre', '2026-12', 1, { item: 'Content Planning' }), S('h', 'H', 'pre', '2026-12', 2, { item: 'Content Planning' })]; assert.deepEqual(TR.fromMonth(twice, '2026-12', ids()).map(x => x.item), ['Content Planning', 'Content Planning 2']);
});
test('shoots on one day: the day counts once; what is outsourced has no days', () => {
  const l = ['A', 'B'].map(c => S('s' + c, c, 'shoot', '2026-12', 2, { workDate: '2026-12-09', days: 1.5 })); assert.deepEqual(TR.fromMonth([...l, S('o', 'A', 'edit', '2026-12', 3, { owner: 'outsource' })], '2026-12', ids()).map(x => x.days), [1.5, 0, 0]);
});

/* ---------- the sheet of one line ---------- */
const save = (d, tasks = REEL) => TR.planLine(d, tasks, { uid: ids().uid });
test('opened and saved without a change: nothing to write', () => { const d = TR.draft(TR.lines(REEL, BRANDS)[0]); assert.equal(save(d), null); });
test('a changed line writes only what changed, and leaves what someone else did meanwhile', () => {
  const d = TR.draft(TR.lines(REEL, BRANDS)[0]); d.steps[1].by.dc.days = 2; const live = REEL.map(x => x.id === 's1' ? { ...x, days: 3 } : x), out = save(d, live);
  assert.deepEqual(out.map(x => [x.id, x.days]), [['s1', 3], ['e1', 2], ['p1', 0], ['s2', 1], ['e2', 0], ['p2', 0]]);
});
test('a step taken out, a step added, a brand taken out', () => {
  const l = TR.lines(REEL, BRANDS)[0], a = TR.draft(l); a.steps.splice(0, 1); assert.deepEqual(save(a).map(x => x.id), ['e1', 'p1', 'e2', 'p2']);
  const b = TR.draft(l); b.brands = ['dc']; assert.deepEqual(save(b).map(x => x.id), ['s1', 'e1', 'p1']);
  const c = TR.draft(TR.lines(REEL.slice(1, 3), BRANDS)[0]); c.steps.push(TR.fill({ stage: 'shoot', col: 0, by: {} }, c.brands)); const added = save(c, REEL.slice(1, 3)).at(-1); assert.deepEqual([added.stage, added.week, added.cycleRel, added.brand, added.item, added.days], ['shoot', 4, 1, 'dc', 'Reels 1', .5]);
});
test('Posting has no days and no outsourcing; outsourced work has no days; a posting day is kept only on Posting', () => {
  const d = TR.draft(TR.lines(REEL, BRANDS)[0]); d.steps[2].by.dc = { ...d.steps[2].by.dc, day: 3, owner: 'outsource', days: 2 }; d.steps[1].by.dc = { ...d.steps[1].by.dc, owner: 'outsource', day: 1 }; const out = save(d), at = id => out.find(x => x.id === id);
  assert.deepEqual([at('p1').day, at('p1').owner, at('p1').days], [3, 'personal', 0]); assert.deepEqual([at('e1').owner, at('e1').days, 'day' in at('e1')], ['outsource', 0, false]);
  const back = TR.draft(TR.lines(out, BRANDS)[0]); back.steps[2].by.dc.day = null; assert.equal('day' in save(back, out).find(x => x.id === 'p1'), false, 'Any day again');
});
test('deleted by someone else meanwhile: a line that was not touched stays deleted', () => {
  const d = TR.draft(TR.lines(REEL, BRANDS)[0]); assert.equal(save(d, []), null); d.steps[1].by.dc.days = 2; assert.deepEqual(save(d, []).map(x => x.id).sort(), ['e1', 'e2', 'p1', 'p2', 's1', 's2'], 'a changed one is written again whole');
});
test('what is wrong with a line, in words', () => {
  const d = o => ({ ...TR.draft(TR.lines(REEL, BRANDS)[0]), ...o }), bad = (o, l = REEL) => TR.wrong(d(o), l); assert.equal(bad({}), null);
  assert.match(bad({ num: '' }), /number/); assert.match(bad({ type: 'general', name: '  ' }), /name/); assert.match(bad({ brands: [] }), /project/); assert.match(bad({ steps: [] }), /step/);
  const two = [...REEL, t('q', 'Reels 2', '2990', 'post', 1)]; assert.deepEqual(bad({ num: '2' }, two), { twice: '2990', item: 'Reels 2' });
});
test('a new line starts with the steps its type needs', () => {
  assert.deepEqual(TR.fresh('reels', REEL, BRANDS).steps.map(s => [s.stage, s.col, Object.keys(s.by).sort()]), [['shoot', 1, ['2990', 'dc']], ['edit', 2, ['2990', 'dc']], ['post', 3, ['2990', 'dc']]]); assert.equal(TR.fresh('reels', REEL, BRANDS).num, '2'); assert.deepEqual(TR.fresh('post', REEL, BRANDS).steps.map(s => s.stage), ['design', 'post']); assert.deepEqual(TR.fresh('general', REEL, BRANDS).steps.map(s => s.stage), ['pre']);
  ['reels', 'post', 'general'].forEach(k => TR.fresh(k, REEL, BRANDS).steps.forEach(s => assert.ok(SR.stagesFor(k === 'general' ? 'plan' : k).includes(s.stage), k + ' ' + s.stage)));
});
test('what can be added: Reels has no Designing, other work can have every step', () => { assert.deepEqual(['reels', 'post', 'general'].map(type => TR.allowed({ type, name: 'Banner' })), [['shoot', 'edit', 'post'], ['shoot', 'design', 'post'], SR.STAGE_ORDER]); });
test('Duplicate: the same line under the next number, with ids of its own', () => {
  const l = TR.lines(REEL, BRANDS)[0], out = TR.copyLine(REEL, l, ids()), more = out.slice(6); assert.deepEqual([more.length, new Set(more.map(x => x.item)).size, more[0].item], [6, 1, 'Reels 2']); assert.equal(new Set(out.map(x => x.id)).size, 12); more.forEach(x => ['cid', 'people'].forEach(k => assert.equal(k in x, false)));
});

test('before a month is made: for each brand what comes, what is there, and what would be there twice', () => {
  const t = (cid, brand, item, cycle = '2027-01') => ({ cid, brand, item, cycle, month: cycle, stage: 'post' }), made = [t('1', 'dc', 'Reels 1'), t('1', 'dc', 'Reels 1'), t('2', 'dc', 'Post 1'), t('3', '2990', 'Reels 1')], there = [t('9', 'dc', 'Reels 1'), t('8', 'dc', 'Reels'), t('7', '2990', 'Post', '2026-12')];
  assert.deepEqual(TR.byBrand(made, there, '2027-01', ['dc', '2990']), [{ brand: 'dc', adds: 2, there: 2, twice: 1 }, { brand: '2990', adds: 1, there: 0, twice: 0 }]);
});
test('a shoot day whose shoots say different numbers: the longest goes into the template, whichever comes first', () => {
  const l = [['A', .5], ['B', 1]].map(([c, days]) => S('s' + c, c, 'shoot', '2026-12', 2, { workDate: '2026-12-09', days })); assert.deepEqual(TR.fromMonth(l, '2026-12', ids()).map(x => x.days), [1, 0]);
});

test('a line can be a Static Post - Single Image: it is kept, changed, copied, and goes into the month that is made', () => {
  const t = [{ id: 'a', item: 'Post 1', brand: 'dc', stage: 'design', owner: 'personal', days: 1, week: 2, note: '' }, { id: 'b', item: 'Post 1', brand: 'dc', stage: 'post', owner: 'personal', days: 0, week: 3, note: '' }], ids = () => { let n = 0; return { uid: () => 'n' + ++n, cid: () => 'c' + ++n }; }, SINGLE = 'Static Post - Single Image';
  const d = TR.draft(TR.lines(t, ['dc'])[0]); assert.equal(d.single, false); assert.equal(TR.planLine(d, t, ids()), null); d.single = true; const out = TR.planLine(d, t, ids()); assert.deepEqual(out.map(x => x.format), [SINGLE, SINGLE]); const l = TR.lines(out, ['dc'])[0]; assert.equal(TR.draft(l).single, true);
  assert.ok(TR.make(out, '2027-01', ['dc'], ids()).every(x => x.format === SINGLE)); assert.ok(TR.copyLine(out, l, ids()).slice(2).every(x => x.format === SINGLE)); const back = TR.draft(l); back.single = false; assert.ok(TR.planLine(back, out, ids()).every(x => !x.format));
  assert.ok(TR.fromMonth(TR.make(out, '2027-01', ['dc'], ids()), '2027-01', ids()).every(x => x.format === SINGLE));
});
test('Content Planning and Drafting that a batch has already are not made a second time', () => {
  const l = [t('a', 'Content Drafting', 'dc', 'pre', 1, { days: 1 }), t('b', 'Content Drafting', '2990', 'pre', 1, { days: 1 }), t('c', 'Post 1', 'dc', 'post', 2)], made = TR.make(l, '2027-01', BRANDS, ids()), there = (o = {}) => [{ id: 'x', cid: 'x', stage: 'pre', item: 'Content Drafting', title: 'My name', brand: 'dc', month: '2026-12', week: 4, cycle: '2027-01', ...o }], left = x => TR.missing(made, x).map(y => y.item + ' ' + y.brand).sort();
  assert.deepEqual(left(there()), ['Content Drafting 2990', 'Post 1 dc']); assert.deepEqual(left(there({ brand: 'all' })), ['Post 1 dc']); assert.equal(left(there({ cycle: '2026-12' })).length, 3); assert.equal(left([{ ...there()[0], stage: 'post', item: 'Post 1' }]).length, 3, 'contents come on top, as before');
});

test('two lines of the same kind in one project, for Reels and for Posts: having one does not leave out the other', () => {
  const t = (id, item) => ({ id, item, brand: 'dc', stage: 'pre', cycle: '2027-01', month: '2027-01' }), made = [t('a', 'Content Planning Reels'), t('b', 'Content Planning Posts')], left = there => TR.missing(made, there).map(x => x.id);
  assert.deepEqual(left([]), ['a', 'b']); assert.deepEqual(left([t('x', 'content planning reels')]), ['b']); assert.deepEqual(TR.missing([made[0]], [t('x', 'Content Planning')]), []);
});

test('the cards of a generated month belong to whoever generates it; without a name they have no PIC', () => {
  const who = '1a1a1a1a-0000-4000-8000-000000000001'; assert.deepEqual([...new Set(TR.make(REEL, '2027-02', BRANDS, { ...ids(), lead: who }).map(x => x.lead))], [who]); assert.deepEqual([...new Set(TR.make(REEL, '2027-02', BRANDS, ids()).map(x => x.lead))], ['']);
});

test('a second shoot was an accident of that month: it does not get into the template', () => {
  const SR = require('../js/schedule-rules.js'), T = (id, stage, o = {}) => SR.normTask({ id, cid: 'c', stage, item: 'Reels', title: 'Ep', brand: 'dc', month: '2026-12', week: 1, cycle: '2026-12', owner: 'personal', days: 1, ...o }); let n = 0;
  const out = require('../js/template-rules.js').fromMonth([T('a', 'shoot', { shot: true }), T('b', 'shoot', { week: 3 }), T('e', 'edit', { week: 2 })], '2026-12', { uid: () => 'n' + ++n, cid: () => 'c' + ++n }); assert.deepEqual(out.map(t => [t.stage, t.week]), [['shoot', 1], ['edit', 2]]);
});
