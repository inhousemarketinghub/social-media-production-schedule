const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/schedule-rules.js');

/* 2026-12-21 is a Monday: Dec W3 is 21 to 27 Dec, W4 is 28 Dec to 3 Jan, Jan W1 is 4 to 10 Jan. */
const row = { id: 't1', content_id: 'c1', month: '2026-12', week: 3, stage: 'shoot', brand: 'dc', item: 'Reels 1', title: 'Ep 1',
  owner: 'personal', days: 1, cycle: '2026-12', post_date: '2027-01-05', note: '', done: false, shot: true,
  shot_at: '2026-12-22T01:00:00Z', done_at: null, work_date: '2026-12-24', people: ['Robin'] };
const T = (id, o) => ({ id, cid: 'c' + id, stage: 'shoot', brand: 'dc', item: 'Reels', title: id, month: '2026-12', week: 3, cycle: '2026-12',
  owner: 'personal', people: [], workDate: '', assetDate: '', days: 0.5, date: '', note: '', done: false, shot: false, doneAt: '', shotAt: '', ...o });
const ids = l => l.map(x => x.id).sort();
const by = l => Object.fromEntries(l.map(x => [x.id, x]));
const THU = '2026-12-24', FRI = '2026-12-25';

/* ---------- rows ---------- */
test('a row becomes a task with its day and people', () => {
  const t = R.rowToTask(row);
  assert.deepEqual([t.workDate, t.people, t.cid, t.date, t.shot, t.shotAt], [THU, ['Robin'], 'c1', '2027-01-05', true, '2026-12-22T01:00:00Z']);
});
test('a row from before the new columns reads them as empty', () => {
  const t = R.rowToTask({ ...row, work_date: undefined, people: undefined });
  assert.deepEqual([t.workDate, t.people], ['', []]);
});
test('a day that is not in the row\'s week is dropped: the week was moved by a page that does not know days', () => {
  assert.equal(R.rowToTask({ ...row, week: 4 }).workDate, '');
});
test('a task becomes a row with the new columns; an empty day is null', () => {
  const r = R.taskToRow(R.rowToTask(row), 'N');
  assert.deepEqual([r.work_date, r.people, r.updated_at, r.shot_at, r.post_date], [THU, ['Robin'], 'N', '2026-12-22T01:00:00Z', '2027-01-05']);
  const e = R.taskToRow(T('A'), 'N');
  assert.deepEqual([e.work_date, e.people, e.shot, e.shot_at, e.done_at], [null, [], false, null, null]);
});
test('Posting is always the Specialist, with no day and no days', () => {
  const t = R.normTask(T('A', { stage: 'post', owner: 'outsource', people: ['Ali'], workDate: THU, days: 2 }));
  assert.deepEqual([t.owner, t.people, t.workDate, t.days], ['personal', [], '', 0]);
});
test('only Shooting, Editing and Designing keep a day', () => {
  assert.deepEqual(R.WORK_DAY_STAGES, ['shoot', 'edit', 'design']);
  for (const s of R.WORK_DAY_STAGES) assert.equal(R.normTask(T('A', { stage: s, workDate: THU })).workDate, THU);
  assert.equal(R.normTask(T('A', { stage: 'pre', workDate: THU })).workDate, '');
});
test('outsourced work has no days; people are trimmed, once each, at most 20 of 50 characters', () => {
  assert.equal(R.normTask(T('A', { owner: 'outsource', days: 2 })).days, 0);
  assert.deepEqual(R.normTask(T('A', { people: [' Ali ', 'ali', '', 'Ben'] })).people, ['Ali', 'Ben']);
  const many = R.normTask(T('A', { people: Array.from({ length: 30 }, (_, i) => i + 'x'.repeat(80)) })).people;
  assert.equal(many.length, 20); assert.ok(many.every(n => n.length === 50));
});
test('normTask does not change the task it is given, and only Shooting keeps a shot state', () => {
  const t = T('A', { stage: 'post', owner: 'outsource' }); R.normTask(t); assert.equal(t.owner, 'outsource');
  assert.equal(R.normTask(T('A', { stage: 'edit', shot: true, shotAt: 'x' })).shot, false);
});

/* ---------- who ----------
   People are stored as Notion's own ids. Someone without a Notion account is 'other:' plus a name, which may be empty. */
const YW = '1a1a1a1a-0000-4000-8000-000000000001', BO = '1a1a1a1a-0000-4000-8000-000000000002', IZ = '1a1a1a1a-0000-4000-8000-000000000003', XX = '1a1a1a1a-0000-4000-8000-00000000000f';
const PEOPLE = [{ id: IZ, name: 'IZZUL ISMAIL ', uses: 40 }, { id: BO, name: 'Boon', uses: 3 }, { id: YW, name: ' yiwen', uses: 12 }, { id: '1a1a1a1a-0000-4000-8000-000000000004', name: 'Anna', uses: 3 }];
const nameIn = k => R.personName(PEOPLE, k);

test('names are shown exactly as Notion writes them, small letters too', () => {
  assert.deepEqual([YW, BO, IZ].map(nameIn), ['yiwen', 'Boon', 'IZZUL ISMAIL']);
  assert.deepEqual([XX, 'Robin', 'other:Ali', 'other:', 'other:  '].map(nameIn), ['Unknown person', 'Robin', 'Ali', 'Others', 'Others']);
  assert.equal(R.personName([{ id: BO, name: '' }], BO), 'Unknown person'); assert.equal(R.personName(null, 'Yiwen'), 'Yiwen');
});
test('the Specialist: the one chosen in Settings, else the Yiwen Notion knows, else the word Yiwen', () => {
  assert.equal(R.specialistKey({ specialistId: BO }, PEOPLE), BO); assert.equal(R.specialistKey({}, PEOPLE), YW);
  assert.equal(R.specialistKey({}, []), 'Yiwen'); assert.equal(R.specialistKey(null, null), 'Yiwen');
});
test('someone without a Notion account keeps up to 50 letters of the name, once each', () => {
  assert.deepEqual(R.normTask(T('A', { people: ['other: Ali ', 'other:ali', 'other:', 'other: ', BO] })).people, ['other:Ali', 'other:', BO]);
  assert.equal(R.normTask(T('A', { people: ['other:' + 'x'.repeat(80)] })).people[0].length, 56);
});
test('taking the Specialist off makes it outsourced without days; putting them back brings the usual days', () => {
  const off = R.applyWho(T('A', { stage: 'edit', days: 2 }), [BO], YW); assert.deepEqual([off.owner, off.people, off.days], ['outsource', [BO], 0]);
  const on = R.applyWho(off, [BO, YW], YW); assert.deepEqual([on.owner, on.people, on.days], ['personal', [BO], 1]);
  assert.deepEqual([R.applyWho(on, [], YW)].map(t => [t.owner, t.people, t.days]), [['outsource', [], 0]]);
  const more = R.applyWho(T('A', { stage: 'edit', days: 2 }), [YW, BO, 'other:Ali'], YW); assert.deepEqual([more.owner, more.people, more.days], ['personal', [BO, 'other:Ali'], 2]);
});
test('the Specialist joining a shoot others are filmed with leaves its days open: nobody has said the new total', () => {
  const t = R.applyWho(T('A', { workDate: THU, owner: 'outsource', days: 0 }), [YW], YW, { mates: [T('B', { workDate: THU, days: 1 })] }); assert.deepEqual([t.owner, t.days], ['personal', 0]);
});
test('who does a task: Specialist first, then the others; nobody yet is an empty list', () => {
  assert.deepEqual(R.whoKeys(T('A', { people: [BO] }), YW), [YW, BO]); assert.deepEqual(R.whoKeys(T('A', { owner: 'outsource', people: [BO, IZ] }), YW), [BO, IZ]);
  assert.deepEqual(R.whoKeys(T('A', { owner: 'outsource' }), YW), []); assert.deepEqual(R.whoKeys(T('A', { stage: 'post' }), YW), [YW]);
  /* The Specialist was changed in Settings to someone who was a helper here. */
  assert.deepEqual(R.whoKeys(T('A', { people: [BO, IZ] }), BO), [BO, IZ]);
});
test('the label stays empty when only the Specialist does it', () => {
  assert.equal(R.whoLabel(T('A'), YW, nameIn), ''); assert.equal(R.whoLabel(T('A', { stage: 'post' }), YW, nameIn), '');
  assert.equal(R.whoLabel(T('A', { people: [BO] }), YW, nameIn), 'yiwen + Boon');
  assert.equal(R.whoLabel(T('A', { owner: 'outsource', people: [IZ, 'other:Ali'] }), YW, nameIn), 'IZZUL ISMAIL + Ali');
  assert.equal(R.whoLabel(T('A', { owner: 'outsource' }), YW, nameIn), 'Not assigned');
});
test('people to pick from: the Specialist, then the ones used most, then who is only in the tasks', () => {
  const l = R.teamOptions(PEOPLE, [T('A', { people: ['other:Zed', 'other:', 'Ben', BO, XX] }), T('B', { people: ['other:zed'] })], YW);
  assert.deepEqual(l.map(x => x.name), ['yiwen', 'IZZUL ISMAIL', 'Anna', 'Boon', 'Ben', 'Zed']); assert.deepEqual([l[0].id, l[5].id], [YW, 'other:Zed']);
  assert.deepEqual(R.teamOptions([], [], 'Yiwen'), [{ id: 'Yiwen', name: 'Yiwen' }]);
});

/* ---------- names, ticks ---------- */
test('a short name leaves out the batch month and type at the start', () => {
  const same = [['October- Reels - Ep 2: Sofa Process (Cutting)', 'Ep 2: Sofa Process (Cutting)'], ['📷 Nov - Reels - Ingredient / Result / Process', 'Ingredient / Result / Process'],
    ['Campaign - Reels -  Truck', 'Truck'], ['Nov | Site Visit', 'Site Visit'], ['September- Reels - Interview： Somebody at Home', 'Interview： Somebody at Home'],
    ['October - Post - October Diary: Site Visit', 'October Diary: Site Visit'], ['Christmas Campaign', 'Christmas Campaign'], ['Shooting - Sofa Process EP 1-4', 'Shooting - Sofa Process EP 1-4'],
    ['Marching - on', 'Marching - on'], ['Nov - Reels - ', 'Nov - Reels -'], ['📷 Kaia', '📷 Kaia'], ['', '']];
  same.forEach(([a, b]) => assert.equal(R.shortTitle(a), b));
});
test('a shoot is finished when it is shot; handing over assets is separate', () => {
  assert.equal(R.stageDone(T('A', { shot: true })), true); assert.equal(R.stageDone(T('A', { done: true })), true);
  assert.equal(R.stageDone(T('A')), false); assert.equal(R.stageDone(T('A', { stage: 'edit', shot: true })), false);
});
test('ticks: assets handed over means it was shot; back to to do takes the assets back too', () => {
  const shot = R.tick(T('A'), 'stage', true, 'T1');
  assert.deepEqual([shot.shot, shot.shotAt, shot.done], [true, 'T1', false]);
  const both = R.tick(T('A'), 'asset', true, 'T2');
  assert.deepEqual([both.shot, both.shotAt, both.done, both.doneAt], [true, 'T2', true, 'T2']);
  const late = R.tick(shot, 'asset', true, 'T3'); assert.deepEqual([late.shotAt, late.doneAt], ['T1', 'T3']);
  const back = R.tick(late, 'stage', false, 'T4'); assert.deepEqual([back.shot, back.shotAt, back.done, back.doneAt], [false, '', false, '']);
  const keep = R.tick(late, 'asset', false, 'T4'); assert.deepEqual([keep.shot, keep.shotAt, keep.done, keep.doneAt], [true, 'T1', false, '']);
  const e = R.tick(T('E', { stage: 'edit' }), 'stage', true, 'T1'); assert.deepEqual([e.done, e.doneAt], [true, 'T1']);
  assert.equal(R.tick(e, 'stage', true, 'T9').doneAt, 'T1');
});

/* ---------- weeks ---------- */
test('weeks start on Monday and belong to the month of that Monday', () => {
  assert.equal(R.weekStart('2026-12', 3), '2026-12-21'); assert.equal(R.weekStart('2026-12', 5), '');
  assert.deepEqual(R.weekOf('2027-01-03'), { ym: '2026-12', w: 4 }); assert.deepEqual(R.weekOf('2027-01-04'), { ym: '2027-01', w: 1 });
  assert.equal(R.addDays('2026-12-31', 1), '2027-01-01');
});
test('moving a card to another week keeps the same weekday', () => {
  const t = R.moveWeek(T('A', { workDate: THU }), '2026-12', 4);
  assert.deepEqual([t.month, t.week, t.workDate], ['2026-12', 4, '2026-12-31']);
  assert.equal(R.moveWeek(T('A'), '2027-01', 1).workDate, '');
});
test('days read as weekday, day and month', () => {
  assert.equal(R.dayLong(THU), 'Thu 24 Dec'); assert.equal(R.dayShort(THU), 'Thu 24'); assert.equal(R.dayLong(''), '');
});

/* ---------- same day, one shoot ---------- */
test('shoots on the same day are one box; a lone shoot and other stages stay cards', () => {
  const A = T('A', { workDate: THU, date: '2027-01-12' }), B = T('B', { workDate: THU, date: '2027-01-05' }), C = T('C', { workDate: FRI }), E = T('E', { stage: 'edit', workDate: THU }), N = T('N');
  const out = R.dayBoxes([A, N, B, C, E], [A, N, B, C, E]);
  assert.equal(out.length, 4); assert.equal(out[0].date, THU); assert.deepEqual(out[0].members.map(x => x.id), ['B', 'A']);
  assert.deepEqual(out.slice(1).map(e => e.t.id), ['N', 'C', 'E']);
});
test('self and outsourced shoots on the same day are two boxes', () => {
  const l = [T('A', { workDate: THU }), T('B', { workDate: THU }), T('C', { workDate: THU, owner: 'outsource' }), T('D', { workDate: THU, owner: 'outsource', people: ['Ali'] })];
  assert.deepEqual(R.dayBoxes(l, l).map(b => ids(b.members)), [['A', 'B'], ['C', 'D']]);
});
test('a box a filter cuts down to one line is still a box, and knows everyone in it', () => {
  const A = T('A', { workDate: THU }), P = T('P', { workDate: THU, brand: '2990' });
  const [b] = R.dayBoxes([A], [A, P]);
  assert.deepEqual([ids(b.members), ids(b.all)], [['A'], ['A', 'P']]);
});
test('the whole day counts once in the self days', () => {
  const l = [T('A', { workDate: THU, days: 1 }), T('B', { workDate: THU, days: 1 }), T('C', { days: 0.5 }), T('D', { workDate: THU, owner: 'outsource', days: 3 }), T('E', { stage: 'edit', days: 2 }), T('P', { stage: 'post', days: 4 })];
  assert.equal(R.selfDays(l), 3.5);
});
test('shoots without a day count one by one, like before', () => {
  assert.equal(R.selfDays([T('A'), T('B'), T('C', { days: 1 })]), 2);
});

const G = o => ['A', 'B', 'C'].map(id => T(id, { workDate: THU, days: 1, ...o }));
test('someone leaving the day clears the days of the day and of the one who left', () => {
  const g = G(); const out = by(R.settleDays([{ ...g[0], workDate: FRI }], [], g));
  assert.deepEqual([out.A.days, out.B.days, out.C.days], [0, 0, 0]);
});
test('someone joining clears the days, unless a total was typed', () => {
  const g = G(), N = T('N', { days: 0.5 }), join = { ...N, workDate: THU };
  assert.deepEqual(R.settleDays([join], [], [...g, N]).map(x => x.days), [0, 0, 0, 0]);
  assert.deepEqual(R.settleDays([{ ...join, days: 2 }], [], [...g, N], 'N').map(x => x.days), [2, 2, 2, 2]);
});
test('the whole day moving together keeps its days', () => {
  const g = G(); const out = R.settleDays(g.map(x => ({ ...x, workDate: FRI })), [], g);
  assert.deepEqual(out.map(x => x.days), [1, 1, 1]);
});
test('a day that is all shot keeps its days when one leaves', () => {
  const g = G({ shot: true }); const out = by(R.settleDays([], ['A'], g)); assert.deepEqual(out, {});
  const h = [g[0], { ...g[1], shot: false }, g[2]]; assert.deepEqual(R.settleDays([], ['A'], h).map(x => x.days), [0, 0]);
});
test('a day that is all shot is counted once when one is taken out: the rest keep the total, the one that left has none yet', () => {
  const g = G({ shot: true, days: 2 }), out = by(R.settleDays([{ ...g[0], week: 4, workDate: '2026-12-31' }], [], g));
  assert.deepEqual([out.A.days, out.B, out.C], [0, undefined, undefined]);
});
test('giving a lone shoot its first day keeps its days', () => {
  const A = T('A', { days: 0.5 }); assert.equal(R.settleDays([{ ...A, workDate: THU }], [], [A])[0].days, 0.5);
});
test('a new shoot on a day that has one clears the days of all of them; new ones that come together keep theirs', () => {
  const A = T('A', { workDate: THU, days: 2 }), N = T('N', { workDate: THU, days: 0.5 }), M = T('M', { workDate: THU, days: 0.5 });
  assert.deepEqual(R.settleDays([N], [], [A]).map(x => [x.id, x.days]), [['N', 0], ['A', 0]]);
  assert.deepEqual(R.settleDays([{ ...N, days: 3 }], [], [A], 'N').map(x => x.days), [3, 3], 'a typed total goes to all');
  assert.deepEqual(R.settleDays([N, M], [], []).map(x => x.days), [0.5, 0.5]); assert.deepEqual(R.settleDays([N], [], []).map(x => x.days), [0.5]);
  assert.deepEqual(by(R.settleDays([{ ...N, shot: true }], [], [{ ...A, shot: true }])).N.days, 2, 'all shot: the total that is there holds');
});
test('typing the total on one line sets it for the whole day', () => {
  const g = G(); assert.deepEqual(R.settleDays([{ ...g[0], days: 1.5 }], [], g, 'A').map(x => x.days), [1.5, 1.5, 1.5]);
});

test('dragging the title moves the whole day; dragging one line moves only that one', () => {
  const g = G(); const all = R.planMove(['A', 'B', 'C'], '2026-12', 4, g);
  assert.deepEqual(all.writes.map(x => [x.week, x.workDate, x.days]), [[4, '2026-12-31', 1], [4, '2026-12-31', 1], [4, '2026-12-31', 1]]);
  assert.equal(all.daysCleared, false);
  const one = R.planMove(['A'], '2026-12', 4, g);
  assert.deepEqual([by(one.writes).A.week, by(one.writes).B.week, by(one.writes).B.days, one.daysCleared], [4, 3, 0, true]);
});
test('dropping a card on its own week changes nothing', () => {
  assert.deepEqual(R.planMove(['A'], '2026-12', 3, G()).writes, []);
});
test('a Posting card moved to another week clears the posting date on every stage', () => {
  const P = T('P', { cid: 'x', stage: 'post', date: THU }), E = T('E', { cid: 'x', stage: 'edit', date: THU });
  const r = R.planMove(['P'], '2026-12', 4, [P, E]);
  assert.deepEqual([r.dateCleared, by(r.writes).P.date, by(r.writes).E.date, by(r.writes).E.week], [true, '', '', 3]);
});

test('Shot with offers shoots still to shoot, same brand first; without a day only those that have one', () => {
  const S = T('S', { workDate: THU }), own = T('O', { cid: 'cS' }), late = T('L', { date: '2027-01-26' }), early = T('E', { date: '2027-01-05' }), other = T('P', { brand: '2990', workDate: FRI }), shot = T('D', { shot: true }), edit = T('X', { stage: 'edit' });
  const all = [S, own, late, early, other, shot, edit];
  assert.deepEqual(R.shotWithOptions(S, all).map(x => x.id), ['E', 'L', 'P']);
  assert.deepEqual(R.shotWithOptions({ ...S, workDate: '' }, all).map(x => x.id), ['P']);
});

/* ---------- assets ---------- */
const O = { lead: 1, workDays: 5, today: '2026-12-22' };
const shoot = o => T('S', { cid: 'x', ...o }), use = o => T('U', { cid: 'x', stage: 'edit', week: 4, ...o });
test('assets are due the week before the edit, on its last working day', () => {
  const p = R.assetPlan(shoot({ week: 2 }), [use()], O);
  assert.deepEqual([p.ym, p.w, p.due, p.late, p.missing, p.use.id], ['2026-12', 3, FRI, false, false, 'U']);
  assert.equal(R.assetPlan(shoot({ week: 2 }), [use()], { ...O, workDays: 6 }).due, '2026-12-26');
});
test('never before the shoot week, and the lead time is a setting', () => {
  assert.equal(R.assetPlan(shoot({ week: 4 }), [use()], O).w, 4);
  assert.equal(R.assetPlan(shoot({ week: 1 }), [use()], { ...O, lead: 2 }).w, 2);
  assert.equal(R.assetPlan(shoot({ week: 1 }), [use()], { ...O, lead: 0 }).w, 4);
});
test('the first stage after the shoot that uses assets counts; design before the shoot does not', () => {
  const before = T('D', { cid: 'x', stage: 'design', week: 1 }), after = T('D2', { cid: 'x', stage: 'design', week: 3 });
  assert.equal(R.assetPlan(shoot({ week: 2 }), [use(), before], O).use.id, 'U');
  assert.equal(R.assetPlan(shoot({ week: 2 }), [use(), after], O).use.id, 'D2');
  assert.equal(R.assetPlan(shoot({ week: 2 }), [before, T('P', { stage: 'post' })], O), null);
});
test('no reminder once the stage that uses them is done; a design finished before the shoot is skipped', () => {
  assert.equal(R.assetPlan(shoot({ week: 2, shot: true }), [use({ done: true })], O), null);
  const board = T('D', { cid: 'x', stage: 'design', week: 2, done: true });
  assert.equal(R.assetPlan(shoot({ week: 2 }), [board, use()], O).use.id, 'U');
});
test('late after the due day; the edit card says so from its own week on', () => {
  const at = today => { const p = R.assetPlan(shoot({ week: 2 }), [use()], { ...O, today }); return [p.late, p.missing]; };
  assert.deepEqual(at(FRI), [false, false]); assert.deepEqual(at('2026-12-26'), [true, false]); assert.deepEqual(at('2026-12-28'), [true, true]);
  const p = R.assetPlan(shoot({ week: 2, shot: true, done: true }), [use()], { ...O, today: '2026-12-28' }); assert.deepEqual([p.late, p.missing], [false, false]);
});
test('due no later than the day it is used, and not before the shoot itself', () => {
  assert.equal(R.assetPlan(shoot({ week: 3 }), [use({ week: 3, workDate: '2026-12-23' })], { ...O, lead: 0 }).due, '2026-12-23');
  assert.equal(R.assetPlan(shoot({ workDate: '2026-12-26' }), [use()], O).due, '2026-12-26');
});
test('a hand-over day chosen by hand counts instead of the automatic one, wherever it is shown', () => {
  const at = (o, u, x) => R.assetPlan(shoot({ week: 2, ...o }), [use(u)], { ...O, ...x }), auto = at({}), own = at({ assetDate: '2026-12-16' });
  assert.deepEqual([auto.due, auto.own, auto.auto, auto.clash], [FRI, false, FRI, '']);
  assert.deepEqual([own.due, own.own, own.auto, own.ym, own.w, own.clash, own.use.id], ['2026-12-16', true, FRI, '2026-12', 2, '', 'U']);
  assert.deepEqual([at({ assetDate: '2026-12-16' }, {}, { today: '2026-12-17' }).late, at({ assetDate: '2026-12-30' }, {}, { today: '2026-12-29' }).late], [true, false]);
  const b = R.assetBoxes([shoot({ week: 2, assetDate: '2026-12-16' }), use()], O); assert.deepEqual([b[0].due, b[0].w, b[0].late], ['2026-12-16', 2, true]);
  /* Said, not changed: the day stays the one that was chosen. */
  const c = (o, u) => { const p = at(o, u); return [p.due === o.assetDate, p.clash]; };
  assert.deepEqual(c({ workDate: '2026-12-17', assetDate: '2026-12-16' }), [true, 'shoot']); assert.deepEqual(c({ workDate: '2026-12-17', assetDate: '2026-12-17' }), [true, '']); assert.deepEqual(c({ assetDate: '2026-12-13' }), [true, 'shoot']);
  assert.deepEqual(c({ assetDate: '2026-12-30' }), [true, ''], 'in the week of the edit'); assert.deepEqual(c({ assetDate: '2026-12-30' }, { workDate: '2026-12-29' }), [true, 'use']); assert.deepEqual(c({ assetDate: '2027-01-04' }), [true, 'use']);
});
test('the chosen hand-over day is kept with the shoot, and only there', () => {
  const t = R.rowToTask({ ...row, asset_date: FRI }); assert.equal(t.assetDate, FRI); assert.equal(R.taskToRow(t).asset_date, FRI); assert.equal(R.rowToTask(row).assetDate, ''); assert.equal(R.taskToRow(T('A')).asset_date, null);
  assert.deepEqual(R.rowPatch(R.rowToTask(row), t), { asset_date: FRI }); assert.deepEqual(R.rowPatch(T('A'), R.normTask(T('A'))), {}, 'a card from before this changes nothing');
  assert.equal(R.normTask({ ...t, stage: 'edit' }).assetDate, ''); assert.equal(R.normTask(t).assetDate, FRI); assert.equal(R.newRow('shoot', {}).assetDate, '');
});
test('one box per week with only what is not handed over yet', () => {
  const l = [shoot({ week: 2 }), use(), T('S2', { cid: 'y', week: 2, date: '2026-12-30' }), use({ id: 'U2', cid: 'y' }), T('S3', { cid: 'z', week: 2, shot: true, done: true }), use({ id: 'U3', cid: 'z' })];
  const b = R.assetBoxes(l, O);
  assert.equal(b.length, 1); assert.deepEqual([b[0].ym, b[0].w, b[0].due, b[0].items.map(x => x.shoot.id)], ['2026-12', 3, FRI, ['S2', 'S']]);
});

/* ---------- saving the editor ---------- */
let n = 0; const uid = () => 'new' + (++n);
const info = o => ({ item: 'Reels', brand: 'dc', title: 'Ep', cycle: '2026-12', date: '', ...o });
const content = () => [T('S', { cid: 'x', title: 'Ep' }), T('E', { cid: 'x', title: 'Ep', stage: 'edit', week: 4, days: 1 })];
const draft = (rows, o) => ({ cid: 'x', info: info(), base: { info: info(), rows }, rows, picked: null, shootId: 'S', ...o });

test('saving without changes writes nothing', () => {
  const c = content(); assert.deepEqual(R.planSave(draft(c), c, { uid }), { writes: [], dels: [] });
});
test('info changes go to every stage; a stage change only to that stage', () => {
  const c = content(); const r = by(R.planSave(draft(c, { info: info({ title: 'New' }), rows: [c[0], { ...c[1], note: 'n' }] }), c, { uid }).writes);
  assert.deepEqual([r.S.title, r.E.title, r.S.note, r.E.note], ['New', 'New', '', 'n']);
});
test('only what was changed here is written over what changed elsewhere meanwhile', () => {
  const c = content(); const live = [{ ...c[0], shot: true, shotAt: 'T' }, { ...c[1], week: 3 }];
  const r = by(R.planSave(draft(c, { rows: [{ ...c[0], note: 'n' }, c[1]] }), live, { uid }).writes);
  assert.deepEqual([r.S.shot, r.S.note, r.E], [true, 'n', undefined]);
});
test('a content deleted elsewhere while open comes back with every stage', () => {
  const c = content(); const r = R.planSave(draft(c, { rows: [{ ...c[0], note: 'n' }, c[1]] }), [], { uid });
  assert.deepEqual(ids(r.writes), ['E', 'S']);
  const part = R.planSave(draft(c, { rows: [{ ...c[0], note: 'n' }, c[1]] }), [c[0]], { uid }); assert.deepEqual(ids(part.writes), ['S']);
});
test('a new posting date adds a Posting card in that week, and moves the one there is', () => {
  const c = content(); const r = R.planSave(draft(c, { info: info({ date: '2027-01-05' }) }), c, { uid });
  const p = r.writes.find(x => x.stage === 'post'); assert.deepEqual([p.month, p.week, p.date, p.cid, p.owner, p.days], ['2027-01', 1, '2027-01-05', 'x', 'personal', 0]);
  const P = T('P', { cid: 'x', title: 'Ep', stage: 'post', days: 0 }), c2 = [...c, P];
  const m = by(R.planSave(draft(c2, { info: info({ date: '2027-01-05' }) }), c2, { uid }).writes); assert.deepEqual([m.P.month, m.P.week], ['2027-01', 1]);
});
test('a Posting card deleted on purpose does not come back when something else is saved', () => {
  const c = content().map(x => ({ ...x, date: '2027-01-05' })), i = info({ date: '2027-01-05' });
  const r = R.planSave({ ...draft(c), info: i, base: { info: i, rows: c }, rows: [{ ...c[0], note: 'n' }, c[1]] }, c, { uid });
  assert.deepEqual(ids(r.writes), ['S']);
});
test('Shot with: added contents take this day, week and Done by; taken-out ones lose the day and stay in their week', () => {
  const c = content().map((x, i) => i ? x : { ...x, workDate: THU, people: ['Robin'], days: 2 });
  const M = T('M', { workDate: THU, days: 2 }), N = T('N', { week: 2, owner: 'outsource' }), all = [...c, M, N];
  const r = by(R.planSave(draft(c, { picked: ['N'], out: ['M'] }), all, { uid }).writes);
  assert.deepEqual([r.N.week, r.N.workDate, r.N.owner, r.N.people], [3, THU, 'personal', ['Robin']]);
  assert.deepEqual([r.M.workDate, r.M.week, r.M.days], ['', 3, 0]);
  assert.deepEqual([r.N.days, r.S], [2, undefined]);
});
test('Shot with: a shoot someone else put on this day meanwhile is left alone', () => {
  const c = content().map((x, i) => i ? x : { ...x, workDate: THU, days: 2 }), N = T('N', { week: 2 }), late = T('L', { workDate: THU, days: 2 });
  const r = by(R.planSave(draft(c, { picked: ['N'], out: [] }), [...c, N, late], { uid }).writes);
  assert.deepEqual([r.N.workDate, r.L], [THU, undefined]);
});
test('a Posting card moved elsewhere meanwhile stays there when only the name changes', () => {
  const i = info({ date: '2026-12-22' }), P = T('P', { cid: 'x', title: 'Ep', stage: 'post', days: 0, date: '2026-12-22' }), c = [T('S', { cid: 'x', title: 'Ep', date: '2026-12-22' }), P];
  const d = { ...draft(c), info: { ...i, title: 'New' }, base: { info: i, rows: c } };
  const undated = c.map(x => ({ ...x, date: '', ...(x.id === 'P' && { month: '2027-01', week: 2 }) })), a = by(R.planSave(d, undated, { uid }).writes);
  assert.deepEqual([a.P.title, a.P.month, a.P.week, a.P.date], ['New', '2027-01', 2, '']);
  const dated = c.map(x => ({ ...x, date: '2027-01-12', ...(x.id === 'P' && { month: '2027-01', week: 2 }) })), b = by(R.planSave(d, dated, { uid }).writes);
  assert.deepEqual([b.P.month, b.P.week, b.P.date], ['2027-01', 2, '2027-01-12']);
});
test('a stage added elsewhere meanwhile gets the new name too, and a new posting date uses the card that is there', () => {
  const c = content(), P = T('P', { cid: 'x', title: 'Ep', stage: 'post', days: 0 });
  const r = R.planSave(draft(c, { info: info({ title: 'New', date: '2027-01-05' }) }), [...c, P], { uid }).writes, m = by(r);
  assert.deepEqual([m.P.title, m.P.date, m.P.month, m.P.week, r.filter(x => x.stage === 'post').length], ['New', '2027-01-05', '2027-01', 1, 1]);
});
test('a content deleted elsewhere stays deleted when nothing was changed here', () => {
  const c = content(); assert.deepEqual(R.planSave(draft(c), [], { uid }), { writes: [], dels: [], gone: true });
});
test('changing the day alone leaves the others on the old day', () => {
  const c = content().map((x, i) => i ? x : { ...x, workDate: THU, days: 1 }), M = T('M', { workDate: THU, days: 1 });
  const r = by(R.planSave(draft(c, { rows: [{ ...c[0], workDate: FRI, days: 1.5 }, c[1]] }), [...c, M], { uid }).writes);
  assert.deepEqual([r.S.workDate, r.S.days, r.M.workDate, r.M.days], [FRI, 1.5, THU, 0]);
});
test('All brands becomes one content per brand, days split', () => {
  const c = [T('A', { cid: 'x', stage: 'pre', brand: '', days: 3 })]; const r = R.planSave({ ...draft(c, { info: info({ brand: 'all' }) }), shootId: null }, c, { uid, brands: ['dc', '2990'] });
  assert.deepEqual([r.writes.map(x => [x.brand, x.days]), r.dels], [[['dc', 1.5], ['2990', 1.5]], ['A']]);
  assert.notEqual(r.writes[0].cid, r.writes[1].cid);
});

/* ---------- saving and undoing only what changed ---------- */
test('a row sends only the columns that changed', () => {
  const a = T('A', { workDate: THU, people: ['Robin'] });
  assert.deepEqual(R.rowPatch(a, { ...a, shot: true, shotAt: 'X' }), { shot: true, shot_at: 'X' });
  assert.deepEqual(R.rowPatch(a, { ...a, workDate: '', people: ['Robin'] }), { work_date: null });
  assert.deepEqual(R.rowPatch(a, { ...a }), {});
});
test('undo puts back only what the step changed', () => {
  const was = T('A'), now = { ...was, shot: true, shotAt: 'X' };
  assert.deepEqual(R.revert({ was, now }, { ...now, note: 'theirs' }), { ...was, note: 'theirs' });
  assert.equal(R.revert({ was, now }, undefined), undefined);
  assert.equal(R.revert({ was, now }, { ...was }), undefined);
});
test('undo knows a time again when the database writes it differently', () => {
  const was = T('A'), now = { ...was, shot: true, shotAt: '2026-12-22T01:00:00.000Z' };
  assert.deepEqual(R.revert({ was, now }, { ...now, shotAt: '2026-12-22T01:00:00+00:00' }), was);
});
test('undo in the template and in Settings leaves what someone else changed since', () => {
  const a = { id: 'a', week: 1, note: '' }, b = { id: 'b', week: 2, note: '' }, c = { id: 'c', week: 3, note: '' }, d = { id: 'd', week: 4, note: '' };
  assert.deepEqual(R.revertList([a, b], [{ ...a, week: 4 }, c], [{ ...a, week: 4, note: 'theirs' }, c, d]), [{ ...a, note: 'theirs' }, d, b]);
  assert.deepEqual(R.revertFields({ was: { workDays: 5, team: ['A'] }, now: { workDays: 4, team: ['A', 'B'] } }, { workDays: 4, team: ['A', 'B', 'C'] }), { workDays: 5, team: ['A', 'B', 'C'] });
});
test('undo of adding deletes, undo of deleting brings back, once', () => {
  const t = T('A'); assert.equal(R.revert({ was: null, now: t }, t), null); assert.equal(R.revert({ was: null, now: t }, undefined), undefined);
  assert.deepEqual(R.revert({ was: t, now: null }, undefined), t); assert.equal(R.revert({ was: t, now: null }, t), undefined);
});
test('undo leaves a week alone that someone else changed since, whole', () => {
  const was = T('A', { week: 4 }), now = { ...was, month: '2027-01', week: 1, note: 'n' };
  assert.deepEqual(R.revert({ was, now }, { ...now, week: 2 }), { ...now, week: 2, note: '' });
  const p = T('P', { stage: 'post', days: 0, date: '2026-12-22' }), q = { ...p, week: 4, date: '' };
  assert.equal(R.revert({ was: p, now: q }, { ...q, date: '2026-12-30' }), undefined);
});
test('names that come through the live channel with quotes are read right', () => {
  const p = people => R.rowToTask({ ...row, people }).people;
  assert.deepEqual([p(['Robin', '"Ali Jr"']), p(['Robin', '"Tan', ' Ali"']), p('{Robin,"Ali Jr"}'), p('{}'), p(['Ali Jr'])], [['Robin', 'Ali Jr'], ['Robin', 'Tan, Ali'], ['Robin', 'Ali Jr'], [], ['Ali Jr']]);
});

test('deleting a shoot clears the days of the rest of its day', () => {
  const g = G(); assert.deepEqual(R.planDelete(['A'], g), { writes: [{ ...g[1], days: 0 }, { ...g[2], days: 0 }], dels: ['A'] });
});
test('overtime: only a week that grows past the limit asks', () => {
  const b = [T('A', { stage: 'edit', days: 5 })];
  assert.deepEqual(R.overtime(b, [...b, T('B', { days: 1 })], 5), { ym: '2026-12', w: 3, from: 5, to: 6 });
  assert.equal(R.overtime(b, [{ ...b[0], note: 'n' }], 4), null);
  assert.equal(R.overtime(b, [{ ...b[0], days: 4.5 }], 4), null);
});

/* ---------- the draft in the editor ---------- */
test('Reels have no Design stage, every other type can have all stages', () => {
  assert.deepEqual(R.stagesFor('reels'), ['pre', 'shoot', 'edit', 'post']);
  ['post', 'plan', 'draft', 'other'].forEach(t => assert.deepEqual(R.stagesFor(t), ['pre', 'shoot', 'edit', 'design', 'post']));
});
test('undo in a draft goes back one change at a time, and forward again', () => {
  const s = R.draftSteps({ rows: ['shoot'] }, { cur: 'shoot' });
  s.note({ rows: ['shoot', 'design'] }, { cur: 'design' }); s.note({ rows: ['shoot', 'design'], n: 1 }, { cur: 'design' });
  assert.deepEqual(s.back(), { rows: ['shoot', 'design'], cur: 'design' }); assert.deepEqual(s.back(), { rows: ['shoot'], cur: 'shoot' }); assert.equal(s.back(), null);
  assert.deepEqual(s.forward(), { rows: ['shoot', 'design'], cur: 'design' }); assert.deepEqual(s.forward(), { rows: ['shoot', 'design'], n: 1, cur: 'design' }); assert.equal(s.forward(), null);
  s.back(); s.note({ rows: ['edit'] }, { cur: 'edit' }); assert.equal(s.forward(), null);
});
test('looking at another stage is no step, and undo stays on the stage that was open', () => {
  const s = R.draftSteps({ week: 1 }, { cur: 'shoot' });
  s.note({ week: 1 }, { cur: 'edit' }); s.note({ week: 2 }, { cur: 'edit' });
  assert.deepEqual(s.back(), { week: 1, cur: 'edit' }); assert.equal(s.back(), null);
});
test('typing in one field is one step until a pause or another field', () => {
  const s = R.draftSteps({ a: '', b: '' }, {});
  s.note({ a: 'x', b: '' }, {}, 'a', 0); s.note({ a: 'xy', b: '' }, {}, 'a', 500); s.note({ a: 'xyz', b: '' }, {}, 'a', 3000); s.note({ a: 'xyz', b: 'q' }, {}, 'b', 3100);
  assert.deepEqual([s.back(), s.back(), s.back(), s.back()], [{ a: 'xyz', b: '' }, { a: 'xy', b: '' }, { a: '', b: '' }, null]);
});

/* ---------- settings and Notion ---------- */
test('settings get the assets lead time and the two known Notion projects, once, and no list of names', () => {
  const s = R.withDefaults({ brands: [{ id: 'dc' }, { id: '2990', notion: '' }, { id: 'b1' }], workDays: 5, specialist: 'Mei', team: ['Ali'] });
  assert.deepEqual([s.specialistId, s.workDays, s.assetLead, 'team' in s, 'specialist' in s], ['', 5, 1, false, false]);
  assert.equal(s.brands[0].notion, '16a7ce8e74e18000b10ecfddbe7e1655'); assert.equal(s.brands[1].notion, ''); assert.equal('notion' in s.brands[2], false);
  assert.deepEqual([R.withDefaults({ assetLead: 0, specialistId: YW }).assetLead, R.withDefaults({ specialistId: YW }).specialistId, R.withDefaults({ assetLead: 9 }).assetLead], [0, YW, 1]);
});
test('the Notion page id comes out of links and ids, never the view id', () => {
  const id = '29c7ce8e74e1807198d0fb297f821fcd';
  assert.equal(R.notionId('https://www.notion.so/ws/2990-s-29c7ce8e74e1807198d0fb297f821fcd?pvs=4'), id);
  assert.equal(R.notionId('29c7ce8e-74e1-8071-98d0-fb297f821fcd'), id); assert.equal(R.notionId('29C7CE8E74E1807198D0FB297F821FCD'), id);
  assert.equal(R.notionId('https://app.notion.com/p/2737ce8e74e1808d975ae0f002a8adf5?v=3f47ce8e74e1803886a5000c3369eca2'), '2737ce8e74e1808d975ae0f002a8adf5');
  assert.equal(R.notionId('https://www.notion.so/ws/Cafe-29c7ce8e74e1807198d0fb297f821fcd'), id);
  assert.equal(R.notionId('https://www.notion.so/ws/2737ce8e74e1808d975ae0f002a8adf5?v=3f47ce8e74e1803886a5000c3369eca2&p=29c7ce8e74e1807198d0fb297f821fcd&pm=s'), id);
  assert.equal(R.notionId('https://www.notion.so/ws/Cafe-29c7ce8e74e1807198d0fb297f821fc'), ''); assert.equal(R.notionId('hello'), ''); assert.equal(R.notionId(''), '');
});

/* ---------- posting before the work is done ---------- */
{
  const r = (stage, o = {}) => ({ id: stage, stage, month: '2026-12', week: 3, workDate: '', date: '', done: false, shot: false, ...o }), early = (...l) => R.postTooEarly(l);
  test('posting before a stage that is not finished says which one', () => {
    assert.equal(early(r('edit', { week: 4 }), r('post')), 'edit'); assert.equal(early(r('shoot', { week: 4 }), r('edit', { month: '2027-01', week: 1 }), r('post')), 'edit', 'the last one that is too late');
    assert.equal(early(r('edit', { week: 2 }), r('post')), ''); assert.equal(early(r('edit'), r('post')), '', 'the same week is fine'); assert.equal(early(r('edit', { month: '2027-01', week: 1 }), r('post', { week: 5, month: '2026-11' })), 'edit', 'over the end of a year');
  });
  test('two days are compared by day, otherwise the weeks count', () => {
    assert.equal(early(r('edit', { workDate: '2026-12-24' }), r('post', { date: '2026-12-23' })), 'edit'); assert.equal(early(r('edit', { workDate: '2026-12-24' }), r('post', { date: '2026-12-24' })), ''); assert.equal(early(r('edit', { workDate: '2026-12-24' }), r('post')), '');
  });
  test('finished work, a posted content and planning do not count', () => {
    assert.equal(early(r('edit', { week: 4, done: true }), r('post')), ''); assert.equal(early(r('shoot', { week: 4, shot: true }), r('post')), ''); assert.equal(early(r('edit', { week: 4 }), r('post', { done: true })), ''); assert.equal(early(r('pre', { week: 4 }), r('post')), ''); assert.equal(early(r('edit', { week: 4 })), ''); assert.equal(early(), '');
  });
}

/* ---------- reading a whole table ---------- */
test('a table is read to its end, however many rows one answer holds', async () => {
  const rows = Array.from({ length: 2345 }, (_, i) => ({ id: 't' + String(i).padStart(5, '0') })), asked = [], ask = cap => async last => { asked.push(last); const l = rows.filter(r => last === null || r.id > last); return { data: l.slice(0, cap), count: l.length, error: null }; };
  assert.deepEqual(await R.readAll(ask(1000)), rows); assert.deepEqual(asked, [null, 't00999', 't01999'], 'one question for each part, none too many'); assert.equal((await R.readAll(ask(400))).length, 2345); asked.length = 0; rows.length = 3; assert.equal((await R.readAll(ask(1000))).length, 3); assert.equal(asked.length, 1);
  assert.deepEqual(await R.readAll(async () => ({ data: [], count: 0, error: null })), []);
});
test('one part that cannot be read is an error, not a short list', async () => {
  let n = 0; await assert.rejects(R.readAll(async () => n++ ? { data: null, error: { message: 'gone' } } : { data: [{ id: 'a' }], count: 2, error: null }), { message: 'gone' });
  await assert.rejects(R.readAll(async () => ({ data: [], count: 5, error: null })), /broke off/);
  assert.deepEqual(await R.readAll(async l => ({ data: l ? [] : [{ k: 'x' }], count: null, error: null }), 'k'), [{ k: 'x' }], 'without a total it asks until nothing comes');
});

test('settings: which projects are planned, kept only when it is what it should be', () => {
  const get = planned => R.withDefaults({ planned }).planned; assert.deepEqual(get({ '2027-01': ['dc', '2990', 'dc'] }), { '2027-01': ['dc', '2990'] }); assert.deepEqual(get({ '2027-01': ['dc', 5, null], x: ['dc'], '2027-02': 'dc' }), { '2027-01': ['dc'] });
  for (const v of [undefined, null, 'x', [], 5]) assert.equal('planned' in R.withDefaults({ planned: v }), false, String(v)); assert.equal('planned' in R.withDefaults(null), false);
});
test('a content is out once every posting of it is', () => {
  const t = (cid, stage, done) => R.normTask({ id: cid + stage + done, cid, stage, month: '2026-12', week: 3, item: 'Reels 1', done, shot: done });
  assert.deepEqual([...R.outOf([t('a', 'edit', false), t('a', 'post', true), t('b', 'post', true), { ...t('b', 'post', false), id: 'b2' }, t('c', 'edit', true)])], ['a']); assert.deepEqual([...R.outOf([])], []);
});
test('what is posted needs no assets any more', () => {
  const t = (id, stage, o) => R.normTask({ id, cid: 'v', stage, month: '2026-12', week: 3, item: 'Reels 1', done: false, shot: false, ...o }), l = [t('s', 'shoot', { week: 2, shot: true }), t('e', 'edit'), t('p', 'post')], opt = { lead: 1, workDays: 5, today: '2026-12-23' };
  assert.equal(R.assetBoxes(l, opt).length, 1); assert.equal(R.assetBoxes([l[0], l[1], { ...l[2], done: true }], opt).length, 0);
});
test('two people change the settings at once: both changes stay', () => {
  const base = { workDays: 5, subtitle: 'x', brands: [{ id: 'dc', name: 'Dream' }, { id: '29', name: '2990' }], planned: { '2027-01': ['dc'] } }, m = (mine, theirs, keep) => R.merge(base, { ...base, ...mine }, { ...base, ...theirs }, keep);
  assert.deepEqual(m({ workDays: 4 }, { subtitle: 'y' }), { ...base, workDays: 4, subtitle: 'y' });
  assert.deepEqual(m({ planned: { '2027-01': ['dc', '29'] } }, { planned: { '2027-01': ['dc', 'new'] } }).planned, { '2027-01': ['dc', 'new', '29'] });
  assert.deepEqual(m({ planned: undefined }, { planned: { '2027-01': ['dc', '29'] } }).planned, { '2027-01': ['29'] }, 'my tick back, their tick');
  assert.deepEqual(m({ brands: [{ id: 'dc', name: 'Dream Crafter' }, base.brands[1]] }, { brands: [...base.brands, { id: 'n', name: 'New' }] }).brands, [{ id: 'dc', name: 'Dream Crafter' }, base.brands[1], { id: 'n', name: 'New' }], 'renamed here, added there');
  assert.deepEqual(m({ brands: [base.brands[0]] }, { brands: [{ ...base.brands[0], logo: 'L' }, base.brands[1]] }).brands, [{ id: 'dc', name: 'Dream', logo: 'L' }], 'removed here, a logo there');
  assert.deepEqual(m({ brands: [{ ...base.brands[0], logo: 'L' }, base.brands[1]] }, { brands: [base.brands[0]] }).brands, [{ id: 'dc', name: 'Dream', logo: 'L' }], 'and the other way round');
});
test('both changed the very same thing: the later one counts, but an undo leaves what someone else did', () => {
  assert.equal(R.merge({ a: 1 }, { a: 2 }, { a: 3 }).a, 2); assert.equal(R.merge({ a: 1 }, { a: 2 }, { a: 3 }, true).a, 3);
  const now = { planned: { '2027-01': ['dc'] } }; assert.deepEqual(R.merge(now, {}, { planned: { '2027-01': ['dc', '29'] } }, true), { planned: { '2027-01': ['29'] } });
});
test('the database gives the fields back in another order: that is no change', () => { const t = { b: 1, a: { d: 1, c: [1] } }; assert.equal(R.merge({ a: { c: [1], d: 1 }, b: 1 }, { a: { c: [1], d: 1 }, b: 1 }, t), t); assert.equal(R.equal({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 }), true); assert.equal(R.equal([1, 2], [2, 1]), false); });

test('a shoot day counts once, with the same number whichever content comes first', () => {
  const a = { id: 'a', stage: 'shoot', owner: 'personal', workDate: '2026-12-24', days: 0.5 }, b = { ...a, id: 'b', days: 1 }, e = { id: 'e', stage: 'edit', owner: 'personal', days: 2 };
  assert.equal(R.selfDays([a, b, e]), 3); assert.equal(R.selfDays([b, a, e]), 3); assert.equal(R.dayTotal([a, b]), 1); assert.equal(R.dayTotal([]), 0);
  assert.equal(R.dayUnsure([a, b]), true, 'two numbers for one day'); assert.equal(R.dayUnsure([a, { ...a, id: 'c' }]), false); assert.equal(R.dayUnsure([{ ...a, days: 0 }]), false, 'nobody said anything yet is another question');
});
test('a whole content starts with the steps of its type, one week after another, also over the end of a month', () => {
  assert.deepEqual(R.flow('reels', '2026-12', 3), [{ stage: 'shoot', month: '2026-12', week: 3 }, { stage: 'edit', month: '2026-12', week: 4 }, { stage: 'post', month: '2027-01', week: 1 }]);
  assert.deepEqual(R.flow('post', '2026-12', 1).map(x => x.stage), ['design', 'post']); assert.deepEqual(R.flow('other', '2026-12', 1), []);
});
test('the same change once more: on top of other changes, not over the same ones, and not twice', () => {
  const was = R.normTask(R.newRow('edit', { id: 'e', cid: 'c', brand: 'dc', item: 'Reels', title: 'A', month: '2026-12', week: 3, workDate: '2026-12-22', days: 1 })), want = { ...was, week: 4, workDate: '2026-12-29' };
  assert.deepEqual(R.replay(was, want, { ...was, note: 'theirs' }), { ...want, note: 'theirs' }); assert.equal(R.replay(was, want, { ...was, workDate: '2026-12-24' }), undefined, 'a week and its day belong together');
  assert.equal(R.replay(was, want, want), null, 'it did arrive'); assert.equal(R.replay(was, { ...was, done: true, doneAt: '2026-12-22T01:00:00.000Z' }, { ...was, done: true, doneAt: '2026-12-22T02:00:00.000Z' }), undefined);
});

/* ---------- Status and Format: one word each for the whole content, the same as in Notion ---------- */
const ON = { done: true, shot: true }, of = (...l) => R.stateOf(l.map(([stage, o]) => T('A', { cid: 'x', stage, ...o })));
test('Status: Planning, Done Planning, Producing, Done Production, Posted', () => {
  assert.deepEqual(R.STATES.map(s => R.STATUS[s]), ['Planning', 'Done Planning', 'Producing', 'Done Production', 'Posted']);
  assert.equal(of(['shoot'], ['edit'], ['post']), 'none'); assert.equal(of(['shoot', { phase: 'planned' }], ['edit'], ['post']), 'planned', 'one card that knows it is enough');
  assert.equal(of(['shoot', ON], ['edit'], ['post']), 'going', 'something done counts as planned, also when nobody said so'); assert.equal(of(['shoot', ON], ['edit', ON], ['post']), 'ready'); assert.equal(of(['shoot'], ['edit'], ['post', ON]), 'posted');
  assert.equal(of(['design', { phase: 'producing' }], ['post']), 'going', 'said in Notion, before any step is done'); assert.equal(of(['design', { phase: 'ready' }], ['post']), 'going', 'a step is still open');
});
test('Status with nothing to produce: what was said counts; two postings are both needed', () => {
  assert.deepEqual(['', 'planned', 'producing', 'ready'].map(phase => of(['post', { phase }])), ['none', 'planned', 'going', 'ready']); assert.equal(of(['edit', ON], ['post', ON], ['post']), 'ready'); assert.equal(of(['edit', ON]), 'ready');
});
test('Status: a Pre-production card is the planning, not the producing', () => { assert.equal(of(['pre', ON], ['edit'], ['post']), 'planned'); assert.equal(of(['pre'], ['edit'], ['post']), 'none'); assert.equal(of(['pre'], ['edit', ON], ['post']), 'ready'); });
test('planned keeps the moment it was first said, and lets go of it', () => {
  const a = R.setPhase(T('A'), 'planned', 'then'); assert.deepEqual([a.phase, a.plannedAt], ['planned', 'then']); const b = R.setPhase(a, 'producing', 'later'); assert.deepEqual([b.phase, b.plannedAt], ['producing', 'then']); const c = R.setPhase(b, '', 'x'); assert.deepEqual([c.phase, c.plannedAt], ['', '']);
});
test('Format: the names of Notion; a carousel unless somebody said a single image', () => {
  const f = (...l) => R.formatOf(l.map(([item, format]) => T('A', { item, format }))); assert.deepEqual(R.FORMATS, ['Meta Reels', 'Static Post - Carousel', 'Static Post - Single Image']);
  assert.equal(f(['Reels 1']), 'Meta Reels'); assert.equal(f(['Post 2']), 'Static Post - Carousel'); assert.equal(f(['Post 2'], ['Post 2', 'Static Post - Single Image']), 'Static Post - Single Image'); assert.equal(f(['Reels 1', 'Static Post - Single Image']), 'Meta Reels'); assert.equal(f(['Content Planning']), '');
});
test('Status and Format are kept in the database, and only written when they change', () => {
  const row = R.taskToRow(T('A')), t = R.rowToTask({ ...row, phase: 'planned', planned_at: '2026-12-20T01:00:00Z', format: 'Static Post - Single Image' }); assert.deepEqual([t.phase, t.plannedAt, t.format], ['planned', '2026-12-20T01:00:00Z', 'Static Post - Single Image']);
  assert.deepEqual([row.phase, row.planned_at, row.format], ['', null, '']); assert.deepEqual(R.rowPatch(R.rowToTask(row), t), { phase: 'planned', planned_at: '2026-12-20T01:00:00Z', format: 'Static Post - Single Image' });
  const { phase, planned_at, format, ...old } = row; assert.deepEqual(R.rowPatch(R.rowToTask(old), R.normTask(T('A'))), {}, 'a card from before this changes nothing');
});
test('undo puts "planned" and its moment back together, or not at all', () => {
  const was = T('A', { phase: '', plannedAt: '' }), now = R.setPhase(was, 'planned', 'then'); assert.deepEqual([R.revert({ was, now }, now).phase, R.revert({ was, now }, now).plannedAt], ['', '']);
  assert.equal(R.revert({ was, now }, { ...now, phase: 'producing' }), undefined, 'somebody went on with it');
});

/* ---------- the PIC of a content: lead, on each of its cards ---------- */
const ANN = '1a1a1a1a-0000-4000-8000-000000000001', BEN = '1a1a1a1a-0000-4000-8000-000000000002', SPEC = '1a1a1a1a-0000-4000-8000-000000000009';
test('a card keeps its lead through the database, and one from before the column has none', () => {
  assert.equal(R.rowToTask({ ...row, lead: ANN }).lead, ANN); assert.equal(R.rowToTask(row).lead, '');
  assert.equal(R.taskToRow(T('A', { lead: ANN })).lead, ANN); assert.equal(R.taskToRow(T('A')).lead, ''); assert.equal(R.newRow('edit', {}).lead, '');
});
test('"does it myself" means the lead of the card; only a card without one means the Specialist', () => {
  assert.deepEqual(R.whoKeys(T('A', { lead: ANN }), SPEC), [ANN]); assert.deepEqual(R.whoKeys(T('A'), SPEC), [SPEC]);
  assert.deepEqual(R.whoKeys(T('A', { lead: ANN, people: ['Robin'] }), SPEC), [ANN, 'Robin']);
  assert.deepEqual(R.whoKeys(T('P', { stage: 'post', lead: ANN }), SPEC), [ANN]);
  assert.deepEqual(R.whoKeys(T('A', { lead: ANN, owner: 'outsource', people: [BEN] }), SPEC), [BEN]);
});
test('a card is done by its PIC when the lead is among the people chosen, whoever the Specialist is', () => {
  const a = R.applyWho(T('A', { lead: ANN, owner: 'outsource', people: [BEN], days: 0 }), [ANN, BEN], SPEC); assert.deepEqual([a.owner, a.people], ['personal', [BEN]]);
  const b = R.applyWho(T('A', { lead: ANN }), [SPEC], SPEC); assert.deepEqual([b.owner, b.people, b.days], ['outsource', [SPEC], 0]);
});
test('the PIC of a content is the lead of its open cards; when all are done, of the last one', () => {
  const S = T('S', { cid: 'x', lead: ANN, shot: true }), E = T('E', { cid: 'x', stage: 'edit', lead: BEN }), P = T('P', { cid: 'x', stage: 'post', lead: BEN });
  assert.equal(R.ownerOf([P, S, E]), BEN); assert.equal(R.ownerOf([S, { ...E, done: true }, { ...P, done: true }]), BEN); assert.equal(R.ownerOf([S]), ANN); assert.equal(R.ownerOf([]), '');
  assert.equal(R.ownerOf([{ ...S, lead: BEN }, { ...E, lead: ANN }, { ...P, lead: ANN, done: true }]), ANN, 'the open card, not the done posting');
});
test('a new PIC takes the open cards; what is done keeps the name it was done under', () => {
  const S = T('S', { cid: 'x', lead: ANN, shot: true }), E = T('E', { cid: 'x', stage: 'edit', lead: ANN }), P = T('P', { cid: 'x', stage: 'post', lead: ANN });
  assert.deepEqual(R.setOwner([S, E, P], BEN).map(t => [t.id, t.lead]), [['E', BEN], ['P', BEN]]);
  assert.deepEqual(R.setOwner([S, E, P], ANN), []); assert.deepEqual(R.setOwner([S, { ...E, done: true }, { ...P, done: true }], BEN), []);
});
test('saving another PIC in the editor writes the open cards only', () => {
  const c = [T('S', { cid: 'x', title: 'Ep', lead: ANN, shot: true }), T('E', { cid: 'x', title: 'Ep', stage: 'edit', week: 4, days: 1, lead: ANN })];
  const r = by(R.planSave(draft(c, { info: info({ lead: BEN }), base: { info: info({ lead: ANN }), rows: c } }), c, { uid }).writes);
  assert.deepEqual(Object.keys(r), ['E']); assert.equal(r.E.lead, BEN);
});
test('saving something else leaves every lead as it is, also on a done card of an earlier PIC', () => {
  const c = [T('S', { cid: 'x', title: 'Ep', lead: ANN, shot: true }), T('E', { cid: 'x', title: 'Ep', stage: 'edit', week: 4, days: 1, lead: BEN })];
  const r = by(R.planSave(draft(c, { info: info({ lead: BEN, title: 'New' }), base: { info: info({ lead: BEN }), rows: c } }), c, { uid }).writes);
  assert.deepEqual([r.S.lead, r.S.title, r.E.lead], [ANN, 'New', BEN]);
});
test('a stage added in the editor belongs to the PIC of the content, and a new content to whoever makes it', () => {
  const c = [T('S', { cid: 'x', title: 'Ep', lead: ANN, shot: true }), T('E', { cid: 'x', title: 'Ep', stage: 'edit', week: 4, days: 1, lead: BEN })], D = T('D', { cid: 'x', title: 'Ep', stage: 'design', week: 4 });
  const r = by(R.planSave(draft(c, { info: info({ lead: BEN }), base: { info: info({ lead: BEN }), rows: c }, rows: [...c, D] }), c, { uid }).writes); assert.equal(r.D.lead, BEN);
  const fresh = [T('N', { cid: 'y', title: '' })], w = R.planSave({ cid: 'y', info: info({ lead: ANN }), base: { info: info({ lead: ANN }), rows: [] }, rows: fresh, picked: null }, [], { uid }).writes; assert.equal(w[0].lead, ANN);
});
test('the PIC somebody else gave the content meanwhile is the one a new stage gets', () => {
  const c = [T('E', { cid: 'x', title: 'Ep', stage: 'edit', week: 4, days: 1, lead: ANN })], live = [{ ...c[0], lead: BEN }], D = T('D', { cid: 'x', title: 'Ep', stage: 'design', week: 4 });
  const r = by(R.planSave(draft(c, { info: info({ lead: ANN }), base: { info: info({ lead: ANN }), rows: c }, rows: [...c, D] }), live, { uid }).writes); assert.equal(r.D.lead, BEN);
});
test('"everyone has to be known in Notion" is in the settings only when it is on', () => {
  assert.equal(R.withDefaults({ mustLink: true }).mustLink, true); assert.equal('mustLink' in R.withDefaults({ mustLink: false }), false); assert.equal('mustLink' in R.withDefaults({ mustLink: 'yes' }), false); assert.equal('mustLink' in R.withDefaults({}), false);
});

/* ---------- a project that is not worked on ---------- */
test('active and inactive projects: what is in use, and nothing is lost', () => {
  const settings = R.withDefaults({ brands: [{ id: 'dc' }, { id: 'xx', off: '2026-12-20', offBy: 'a1' }, { id: 'yy', off: 'nonsense', offBy: 'a1' }] }), tasks = [{ id: '1', brand: 'dc' }, { id: '2', brand: 'xx' }, { id: '3', brand: 'all' }, { id: '4', brand: '' }, { id: '5', brand: 'yy' }];
  assert.deepEqual(settings.brands.map(b => [b.id, b.off, b.offBy]), [['dc', undefined, undefined], ['xx', '2026-12-20', 'a1'], ['yy', undefined, undefined]]); assert.deepEqual(R.activeBrands(settings).map(b => b.id), ['dc', 'yy']); assert.deepEqual(R.inUse(tasks, settings).map(t => t.id), ['1', '3', '4', '5']); assert.equal(R.inUse(tasks, { brands: [] }), tasks);
});
test('made inactive while somebody else has Settings open: their Save does not switch it on again, nor the other way round', () => {
  const on = { brands: [{ id: 'dc', name: 'A' }] }, off = { brands: [{ id: 'dc', name: 'A', off: '2026-12-20', offBy: 'a1' }] }, name = v => ({ brands: v.brands.map(b => ({ ...b, name: 'B' })) });
  assert.deepEqual(R.merge(on, name(on), off), { brands: [{ id: 'dc', name: 'B', off: '2026-12-20', offBy: 'a1' }] }); assert.deepEqual(R.merge(off, name(off), on), { brands: [{ id: 'dc', name: 'B' }] });
});

/* ---------- more than one shoot for a content ---------- */
const sh = (id, o = {}) => R.normTask({ id, cid: 'c', stage: 'shoot', item: 'Reels', title: 'Ep', brand: 'dc', month: '2026-12', week: 3, owner: 'personal', people: [], days: .5, ...o });
test('the shoots of a content in the order they happen: what was shot, then by day, one without a day at the end of its week', () => {
  const l = [sh('b', { workDate: '2026-12-30', week: 4 }), sh('a', { workDate: '2026-12-22', shot: true, shotAt: '2026-12-22T10:00:00Z' }), sh('c', { week: 3 }), R.normTask({ ...sh('e'), stage: 'edit' })];
  assert.deepEqual(R.shootsOf(l).map(t => t.id), ['a', 'c', 'b']); assert.deepEqual(l.map(t => R.shootNo(t, l)), [3, 1, 2, 0]); assert.equal(R.shootNo(sh('x'), [sh('x')]), 0, 'one alone needs no number');
  assert.deepEqual(R.shootsOf([sh('t2'), sh('t1')]).map(t => t.id), ['t1', 't2'], 'the one that was made first');
});
test('shot once and still to be shot again: the content is not done with its production', () => { const l = [sh('a', { shot: true, done: true }), sh('b'), R.normTask({ ...sh('e'), stage: 'edit', done: true })]; assert.equal(R.stateOf(l), 'going'); assert.equal(R.stateOf([l[0], sh('b', { shot: true }), l[2]]), 'ready'); });
test('what is planned before a shoot although it may need it', () => {
  const e = (o = {}) => R.normTask({ ...sh('e'), stage: 'edit', ...o }), p = (o = {}) => R.normTask({ ...sh('p'), stage: 'post', ...o }), s = sh('b', { week: 4, workDate: '2026-12-30' }), of = (...l) => R.beforeShoot(s, [s, ...l]).map(t => t.stage);
  assert.deepEqual(of(e(), p()), ['edit', 'post']); assert.deepEqual(of(e({ done: true }), p({ week: 4 })), []); assert.deepEqual(of(e({ week: 4, workDate: '2026-12-29' })), ['edit']); assert.deepEqual(of(p({ week: 4, date: '2026-12-29' })), ['post']); assert.deepEqual(of(e({ week: 4 })), [], 'some day of the same week may still do');
});

test('a second shoot always has assets to hand over, also when the edit is planned earlier or done already', () => {
  const opt = { lead: 1, workDays: 5, today: '2026-12-29' }, a = sh('a', { shot: true, done: true, workDate: '2026-12-22' }), b = sh('b', { week: 4, workDate: '2026-12-31' }), e = o => R.normTask({ ...sh('e'), stage: 'edit', ...o });
  const plan = (x, ...l) => R.assetPlan(x, l, opt), early = plan(b, a, e({ week: 4, workDate: '2026-12-28', span: 3 })); assert.equal(early.use.id, 'e'); assert.ok(early.due >= '2026-12-31', early.due);
  assert.equal(plan(b, a, e({ done: true })).use.id, 'e'); const nx = plan(sh('b', { month: '2027-01', week: 2 }), a, e({ week: 4, workDate: '2026-12-30' })); assert.ok(nx.due >= '2027-01-11', 'never before the week it is filmed in: ' + nx.due);
  assert.equal(plan({ ...b, shot: true }, a, e({ done: true })), null, 'filmed, and the edit is finished: nobody waits for it'); assert.equal(plan(b, e({ week: 2 })), null, 'the only shoot of a content is as it was');
});

test('two shoots, and nothing of the first was handed over yet: the assets of both go together, after the last one', () => {
  const opt = { lead: 1, workDays: 5, today: '2026-12-22' }, e = R.normTask({ ...sh('e'), stage: 'edit', month: '2027-01', week: 3 }), a = sh('a', { workDate: '2026-12-22' }), b = sh('b', { month: '2027-01', week: 2, workDate: '2027-01-13' }), due = l => R.assetBoxes(l, opt).flatMap(x => x.items.map(i => i.shoot.id));
  assert.equal(R.assetPlan(a, [b, e], opt), null); assert.ok(R.assetPlan(b, [a, e], opt).due >= '2027-01-13'); assert.deepEqual(due([a, b, e]), ['b']);
  const shot = { ...a, shot: true, shotAt: '2026-12-22T09:00:00Z' }; assert.deepEqual(due([shot, b, e]), ['b'], 'the same after the first one was filmed'); assert.deepEqual(due([shot, { ...b, shot: true, shotAt: '2027-01-13T09:00:00Z' }, e]), ['b'], 'and after both');
  assert.deepEqual(due([{ ...shot, done: true }, b, e]), ['b'], 'handed over before: the second has its own'); assert.ok(R.assetDue({ ...shot, done: true, doneAt: '2026-12-23T09:00:00Z' }, [b, e], opt), 'and what was handed over is still told');
  assert.deepEqual(due([a, e]), ['a'], 'one shoot alone is as it was'); assert.equal(R.lastShoot(a, [b, e]).id, 'b'); assert.equal(R.lastShoot(b, [a, e]), null);
});
