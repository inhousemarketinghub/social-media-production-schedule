/* The dashboard above the toolbar. 2026-12-21 is the Monday of W3, the second-to-last week of December: W4 ends on 3 January. */
const test = require('node:test');
const assert = require('node:assert/strict');
const SR = require('../js/schedule-rules.js'), DR = require('../js/dash-rules.js');

let n = 0;
const T = (cid, stage, o = {}) => SR.normTask({ id: 't' + ++n, cid, month: '2026-12', week: 3, stage, brand: 'dc', item: 'Reels 1', title: cid, owner: 'personal', days: 1, cycle: '2026-12', done: false, shot: false, ...o });
const DONE = { done: true, shot: true };
const S = (planned, brands = ['dc', '2990']) => ({ brands: brands.map(id => ({ id })), ...(planned ? { planned } : {}) });

test('a content counts once, in the month it is posted, whatever batch it belongs to', () => {
  const l = [T('a', 'edit'), T('a', 'post'), T('b', 'post', { cycle: '2026-11' }), T('c', 'edit'), T('c', 'post', { month: '2027-01', week: 1 }), T('d', 'shoot')];
  assert.deepEqual(DR.contents(l, '2026-12').map(c => c.cid).sort(), ['a', 'b']); assert.deepEqual(DR.contents(l, '2027-01').map(c => c.cid), ['c']); assert.deepEqual(DR.contents([], '2026-12'), []);
});
test('how far a content is, in the words of Notion', () => {
  const of = l => DR.contents(l, '2026-12')[0].state;
  assert.equal(of([T('a', 'shoot'), T('a', 'edit'), T('a', 'post')]), 'none'); assert.equal(of([T('a', 'shoot', DONE), T('a', 'edit'), T('a', 'post')]), 'going');
  assert.equal(of([T('a', 'shoot', DONE), T('a', 'edit', DONE), T('a', 'post')]), 'ready'); assert.equal(of([T('a', 'edit'), T('a', 'post', DONE)]), 'posted'); assert.equal(of([T('a', 'post')]), 'none', 'nobody has said that it is planned'); assert.equal(of([T('a', 'edit', { phase: 'planned' }), T('a', 'post')]), 'planned');
});
test('posted twice: it is out when both are', () => {
  const l = [T('a', 'post', DONE), T('a', 'post', { week: 4 }), T('a', 'edit', DONE)]; assert.equal(DR.contents(l, '2026-12').length, 1); assert.equal(DR.contents(l, '2026-12')[0].state, 'ready'); assert.equal(DR.contents(l, '2026-12')[0].post.week, 4, 'the one that is still open stands for it');
});
test('from not started to posted, and by day within one state', () => {
  const l = [T('out', 'post', DONE), T('late', 'edit', DONE), T('late', 'post', { week: 4 }), T('soon', 'edit', DONE), T('soon', 'post', { date: '2026-12-22' }), T('plan', 'edit', { phase: 'planned' }), T('plan', 'post'), T('new', 'edit'), T('new', 'post'), T('half', 'shoot', DONE), T('half', 'edit'), T('half', 'post')];
  assert.deepEqual(DR.contents(l, '2026-12').map(c => c.cid), ['new', 'plan', 'half', 'soon', 'late', 'out']); assert.deepEqual(DR.STATES, ['none', 'planned', 'going', 'ready', 'posted']);
});

const att = (l, today = '2026-12-23') => DR.attention(l, today).map(x => [x.kind, x.t.cid, x.t.stage]);
test('needs attention: what is late, one line per content, the oldest first', () => {
  const l = [T('a', 'edit', { workDate: '2026-12-22' }), T('a', 'post', { date: '2026-12-22' }), T('b', 'shoot', { week: 2 }), T('c', 'edit', { workDate: '2026-12-22', ...DONE }), T('d', 'edit', { workDate: '2026-12-24' })];
  assert.deepEqual(att(l), [['late', 'b', 'shoot'], ['late', 'a', 'edit']], 'of one day the earlier step is the one to do');
});
test('needs attention: it goes out this week or within two days and something before it is open', () => {
  const l = [T('week', 'edit'), T('week', 'design'), T('week', 'post'), T('next', 'edit', { week: 4 }), T('next', 'post', { week: 4 }), T('fine', 'edit', DONE), T('fine', 'post')];
  assert.deepEqual(att(l), [['risk', 'week', 'edit']]);
  const mon = [T('m', 'edit', { week: 4, workDate: '2026-12-28' }), T('m', 'post', { week: 4, date: '2026-12-28' })]; assert.deepEqual(att(mon, '2026-12-25'), []); assert.deepEqual(att(mon, '2026-12-26'), [['risk', 'm', 'edit']]);
});
test('needs attention: late before risk, and nothing at all is an empty list', () => {
  assert.deepEqual(att([T('r', 'edit'), T('r', 'post', { date: '2026-12-23' }), T('l', 'edit', { workDate: '2026-12-22' })]).map(x => x[0]), ['late', 'risk']); assert.deepEqual(att([]), []);
});

test('planning starts on the Monday of the second-to-last week, in months of four and of five weeks', () => {
  const m = ds => (DR.planning(ds) || {}).month; assert.equal(m('2026-12-20'), undefined); for (const d of ['2026-12-21', '2026-12-23', '2026-12-28', '2027-01-03']) assert.equal(m(d), '2027-01', d); assert.equal(m('2027-01-04'), undefined);
  /* November 2026 has five weeks: W4 is 23 to 29 November. */
  assert.equal(m('2026-11-22'), undefined); assert.equal(m('2026-11-23'), '2026-12'); assert.equal(m('2026-12-06'), '2026-12'); assert.equal(m('2026-12-07'), undefined);
});
test('who still has to be planned', () => {
  const left = (planned, tasks = [], today = '2026-12-23', b) => DR.toPlan({ tasks, settings: S(planned, b), today }); assert.deepEqual(left(), ['dc', '2990']); assert.deepEqual(left({ '2027-01': ['dc'] }), ['2990']); assert.deepEqual(left({ '2027-01': ['dc', '2990'] }), []);
  assert.deepEqual(left({ '2026-12': ['dc', '2990'] }), ['dc', '2990'], 'last month\'s ticks do not count'); assert.equal(left(undefined, [], '2026-12-14'), null, 'not the time for it'); assert.equal(left(undefined, [], '2026-12-23', []), null, 'nobody to plan for');
});
const P = (o = {}) => T('p' + ++n, 'pre', { item: 'Content Planning', title: '', week: 4, ...o });
test('the Content Planning card of a project is the same thing as its tick', () => {
  const left = (...l) => DR.toPlan({ tasks: l, settings: S(), today: '2026-12-23' });
  assert.deepEqual(left(P(DONE)), ['2990']); assert.deepEqual(left(P()), ['dc', '2990']); assert.deepEqual(left(P({ week: 2, cycle: '2027-01', ...DONE })), ['2990'], 'made by the template for January');
  assert.deepEqual(left(P({ week: 1, ...DONE })), ['dc', '2990'], 'early in December it was about December'); assert.deepEqual(left(P({ item: 'Content Drafting', ...DONE })), ['dc', '2990']); assert.deepEqual(left(P({ brand: 'all', ...DONE })), [], 'for all projects at once');
});
test('ticking writes one thing: the card when there is one, else the settings', () => {
  const now = { today: '2026-12-23' }, card = P(), tick = (b, on, tasks, planned) => DR.tickPlan(b, on, { tasks, settings: S(planned), ...now });
  assert.deepEqual(tick('dc', true, [card]), { tasks: [card] }); assert.deepEqual(tick('2990', true, [card]), { planned: { '2027-01': ['2990'] } }); assert.deepEqual(tick('2990', true, [], { '2026-01': ['dc'], '2027-01': ['dc'] }), { planned: { '2027-01': ['dc', '2990'] } }, 'months that are over are dropped');
  const done = P(DONE); assert.deepEqual(tick('dc', false, [done]), { tasks: [done] }); assert.deepEqual(tick('dc', false, [], { '2027-01': ['dc', '2990'] }), { planned: { '2027-01': ['2990'] } }); assert.deepEqual(tick('dc', false, [card], { '2027-01': ['dc'] }), { planned: { '2027-01': [] } }, 'it was ticked before there was a card');
  assert.equal(DR.tickPlan('dc', true, { tasks: [], settings: S(), today: '2026-12-10' }), null);
});
test('the Content Planning at the end of January is about February, whatever batch it says', () => {
  const jan = (w, o) => P({ month: '2027-01', week: w, cycle: '2027-01', ...o }), left = l => DR.toPlan({ tasks: l, settings: S(), today: '2026-12-23' });
  assert.deepEqual(left([jan(4, DONE), jan(3, DONE)]), ['dc', '2990']); assert.deepEqual(left([jan(1, DONE)]), ['2990'], 'done late, in the first week of January, it is still January');
  const a = jan(4), b = P(); assert.deepEqual(DR.tickPlan('dc', true, { tasks: [a, b], settings: S(), today: '2026-12-23' }), { tasks: [b] }); assert.deepEqual(DR.tickPlan('dc', true, { tasks: [a], settings: S(), today: '2026-12-23' }), { planned: { '2027-01': ['dc'] } });
});
test('a card for all projects: one tick speaks for one project only, both ways', () => {
  const now = { settings: S(), today: '2026-12-23' }, open = P({ brand: 'all' }), done = P({ brand: 'all', ...DONE });
  assert.deepEqual(DR.tickPlan('dc', true, { tasks: [open], ...now }), { planned: { '2027-01': ['dc'] } });
  assert.deepEqual(DR.tickPlan('dc', false, { tasks: [done], ...now }), { tasks: [done], planned: { '2027-01': ['2990'] } }, 'the other project stays planned');
});
test('a tick taken back takes back every card that says it', () => {
  const a = P(DONE), b = P({ week: 3, ...DONE }); assert.deepEqual(DR.tickPlan('dc', false, { tasks: [a, b], settings: S(), today: '2026-12-23' }), { tasks: [a, b] });
});
test('the open planning cards of the projects still to plan', () => {
  const a = P(), b = P({ brand: '2990' }), c = P({ brand: 'all' }), l = [a, b, c, P(DONE), P({ month: '2027-01', cycle: '2027-01' })]; assert.deepEqual(DR.planCards(l, '2026-12-23', ['dc']), [a, c]); assert.deepEqual(DR.planCards(l, '2026-12-10', ['dc']), []);
});
test('needs attention: assets that were not handed over in time', () => {
  const opt = { lead: 1, workDays: 5 }, shot = T('v', 'shoot', { week: 2, workDate: '2026-12-15', shot: true, item: 'Reels 1' }), l = [shot, T('v', 'edit', { week: 3 }), T('v', 'post', { week: 4 })];
  assert.equal(SR.assetBoxes(l, { ...opt, today: '2026-12-23' })[0].late, true, 'the Board says so too'); const [x] = DR.attention(l, '2026-12-23', opt); assert.deepEqual([x.kind, x.t.id, x.asset, x.due], ['late', shot.id, true, '2026-12-18']);
  assert.deepEqual(DR.attention([{ ...shot, done: true }, ...l.slice(1)], '2026-12-23', opt), []);
});
test('what is out needs no attention, even when a tick was forgotten', () => {
  const l = [T('a', 'shoot', { week: 1, shot: true }), T('a', 'edit', { workDate: '2026-12-18' }), T('a', 'post', DONE)]; assert.deepEqual(att(l), []); assert.equal(att([...l, T('a', 'post')]).length, 1, 'it goes out a second time');
});

test('what comes next for a content: plan it, its first open step, then the posting', () => {
  const next = (...l) => { const t = DR.nextOf(l); return t && (t.plan ? 'plan' : t.stage); };
  assert.equal(next(T('a', 'shoot'), T('a', 'edit'), T('a', 'post')), 'plan'); assert.equal(next(T('a', 'shoot', { phase: 'planned' }), T('a', 'edit'), T('a', 'post')), 'shoot'); assert.equal(next(T('a', 'edit'), T('a', 'shoot', DONE), T('a', 'post')), 'edit');
  assert.equal(next(T('a', 'edit', DONE), T('a', 'post')), 'post'); assert.equal(next(T('a', 'edit'), T('a', 'post', DONE)), null);
  const p = T('a', 'pre'); assert.equal(DR.nextOf([p, T('a', 'edit'), T('a', 'post')]), p, 'a Pre-production card is the planning'); assert.equal(next(T('a', 'post', { phase: 'planned' })), 'post', 'nothing to produce');
});

/* Content Drafting is the detailed planning of a whole batch. 2026-12 has four weeks: W3 and W4 are its last two. */
const draft = (o = {}) => SR.normTask({ id: 'draft', cid: 'draft', stage: 'pre', item: 'Content Drafting', brand: 'dc', month: '2027-01', week: 1, cycle: '2027-01', ...o }), jan = (cid, stage, o = {}) => SR.normTask({ id: cid + stage, cid, stage, item: 'Reels', title: cid, brand: 'dc', month: '2027-01', week: 2, cycle: '2027-01', ...o });
const AT = '2027-01-05T03:00:00.000Z', tickIt = (l, on, at = AT, id = 'draft') => DR.carry(l, [SR.tick(l.find(t => t.id === id), 'stage', on, at)]), put = (l, w) => l.map(t => w.find(x => x.id === t.id) || t), ids = w => w.map(t => t.id).sort();
test('Content Drafting done: every content of its batch that is still Planning is planned, on all of its cards', () => {
  const l = [draft(), jan('A', 'shoot'), jan('A', 'post'), jan('B', 'design'), jan('B', 'edit', { done: true }), jan('Other', 'post', { brand: '2990' }), jan('Feb', 'post', { cycle: '2027-02' }), jan('Task', 'pre', { item: 'Content Planning' })], r = tickIt(l, true);
  assert.deepEqual([ids(r.writes), r.month, r.n], [['Apost', 'Ashoot'], '2027-01', 1]); assert.ok(r.writes.every(t => t.phase === 'planned' && t.plannedAt === AT)); assert.deepEqual(DR.carry(l, [{ ...l[1], note: 'x' }]).writes, []); assert.deepEqual(DR.carry(l, [{ ...l[0], note: 'x' }]).writes, [], 'only the tick does it');
});
test('one Content Drafting for all projects carries the contents of each', () => { assert.deepEqual(ids(tickIt([draft({ brand: 'all' }), jan('A', 'post'), jan('B', 'post', { brand: '2990' })], true).writes), ['Apost', 'Bpost']); });
test('taken back: only what that tick planned goes back; what was said by hand or is under way stays', () => {
  const l = [draft(), jan('A', 'edit'), jan('A', 'post'), jan('Own', 'post', { phase: 'planned', plannedAt: '2027-01-02T00:00:00Z' }), jan('Made', 'edit'), jan('Made', 'design')], on = tickIt(l, true), now = put(put(l, on.writes), [SR.tick(l[0], 'stage', true, AT)]);
  /* The database writes the same moment another way. */
  const back = now.map(t => t.plannedAt === AT ? { ...t, plannedAt: '2027-01-05T03:00:00+00:00', done: t.id === 'Madeedit' } : t), r = tickIt(back, false); assert.deepEqual([ids(r.writes), r.n], [['Aedit', 'Apost'], 1]); assert.ok(r.writes.every(t => !t.phase && !t.plannedAt));
});
test('a drafting is about the batch it says, and a new one in the last two weeks of a month starts with the next', () => {
  assert.equal(DR.draftMonth(draft({ month: '2026-12', week: 4, cycle: '2026-12' })), '2026-12', 'what the card says is what happens'); assert.equal(DR.draftMonth(draft({ month: '2026-12', week: 4, cycle: '2027-01' })), '2027-01'); assert.deepEqual([[ '2026-12', 2 ], ['2026-12', 3], ['2026-12', 4], ['2026-11', 3], ['2026-11', 4]].map(([month, week]) => DR.batchFor({ month, week })), ['2026-12', '2027-01', '2027-01', '2026-11', '2026-12']); assert.equal(DR.draftMonth(draft({ month: '2026-12', week: 4, cycle: '2027-02' })), '2027-02'); assert.equal(DR.draftMonth(draft({ month: '2026-11', week: 2, cycle: '2026-12' })), '2026-12');
});
test('who still waits to be planned: only once the drafting is done, marked on the first step that is open', () => {
  const l = [draft(), jan('A', 'shoot'), jan('A', 'post'), jan('B', 'post', { phase: 'planned' })]; assert.equal(DR.unplanned(l).size, 0); const m = DR.unplanned([{ ...l[0], done: true }, ...l.slice(1)]); assert.deepEqual([...m], [['A', 'Ashoot']]);
});
test('the dashboard lists them after what is late or at risk, each content once', () => {
  const l = [draft({ done: true }), jan('Z', 'edit'), jan('A', 'edit', { month: '2026-12', week: 1 }), jan('A', 'post')]; assert.deepEqual(att(l), [['late', 'A', 'edit'], ['plan', 'Z', 'edit']]);
});
test('the list to look through: planned or not, with what is being made only counted', () => {
  const r = DR.batchOf([draft(), jan('B', 'post', { date: '2027-01-20' }), jan('A', 'post', { phase: 'planned', date: '2027-01-12' }), jan('C', 'edit', { done: true })], draft()); assert.deepEqual([r.month, r.list.map(c => [c.cid, c.state]), r.further], ['2027-01', [['A', 'planned'], ['B', 'none']], 1]);
});
test('two drafting cards for one batch: once one is done the other changes nothing, so what was put back stays back', () => {
  assert.equal(tickIt([draft({ done: true, doneAt: AT }), draft({ id: 'two', cid: 'two' }), jan('A', 'post')], true, AT, 'two').n, 0);
  const l = [draft({ done: true, doneAt: AT }), draft({ id: 'two', cid: 'two', done: true, doneAt: AT }), jan('A', 'post', { phase: 'planned', plannedAt: AT })]; assert.equal(tickIt(l, false).n, 0); assert.equal(tickIt([l[0], { ...l[1], done: false, doneAt: '' }, l[2]], false).n, 1);
});
test('which cards are about a whole batch', () => { assert.equal(DR.isJob(draft()), true); assert.equal(DR.isJob(draft({ item: 'Content Planning' })), true); assert.equal(DR.isJob(draft({ item: 'Stock photos' })), false); assert.equal(DR.isJob(jan('A', 'post')), false); });

test('Content Drafting whose day is corrected, or whose Batch changes with the untick: its contents still go back with it', () => {
  const c = (id, o = {}) => SR.normTask({ id, cid: id, stage: 'post', item: 'Reels', brand: 'dc', month: '2027-01', week: 2, cycle: '2027-01', ...o }), l = [SR.normTask({ id: 'draft', cid: 'draft', stage: 'pre', item: 'Content Drafting', brand: 'dc', month: '2027-01', week: 1, cycle: '2027-01' }), c('a'), c('b', { phase: 'planned', plannedAt: '2027-01-02T00:00:00.000Z' })];
  let now = l; const step = w => { const m = DR.carry(now, [w]); now = put(put(now, [w]), m.writes); return m; }, one = id => now.find(t => t.id === id); step(SR.tick(l[0], 'stage', true, AT)); assert.equal(one('a').plannedAt, AT);
  const day = '2027-01-04T03:00:00.000Z', m = step({ ...one('draft'), doneAt: day }); assert.equal(m.n, 0, 'nothing to say about it'); assert.equal(one('a').plannedAt, day); assert.equal(one('b').plannedAt, '2027-01-02T00:00:00.000Z', 'planned by hand');
  const back = step({ ...SR.tick(one('draft'), 'stage', false, AT), cycle: '2027-02' }); assert.deepEqual([back.n, back.month], [1, '2027-01']); assert.deepEqual([one('a').phase, one('b').phase], ['', 'planned']);
});
test('a content that is planned because a step of it is done cannot be put back in the list, and says so', () => {
  const c = (id, o) => SR.normTask({ id, cid: 'x', item: 'Reels', brand: 'dc', month: '2027-01', week: 2, cycle: '2027-01', ...o }), card = { id: 'd', cid: 'd', stage: 'pre', item: 'Content Drafting', brand: 'dc', month: '2027-01', cycle: '2027-01' };
  const of = (...l) => DR.batchOf(l, card).list.map(x => [x.state, x.fixed]); assert.deepEqual(of(c('p', { stage: 'pre', done: true, doneAt: AT }), c('q', { stage: 'post' })), [['planned', true]]); assert.deepEqual(of(c('q', { stage: 'post', phase: 'planned', plannedAt: AT })), [['planned', false]]); assert.deepEqual(of(c('q', { stage: 'post' })), [['none', false]]);
});

test('an inactive project is not to be planned, and its planning is not held against a card for all projects', () => {
  const settings = { brands: [{ id: 'dc' }, { id: '2990', off: '2026-12-20' }] }; assert.deepEqual(DR.toPlan({ tasks: [], settings, today: '2026-12-21' }), ['dc']); assert.equal(DR.toPlan({ tasks: [], settings: { brands: [{ id: '2990', off: '2026-12-20' }] }, today: '2026-12-21' }), null);
});
