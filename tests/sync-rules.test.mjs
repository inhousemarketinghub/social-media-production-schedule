/* What the Notion sync decides, one test for each line of the table in docs/superpowers/plans/2026-12-22-notion-sync.md (Task 4).
   2026-12-21 is a Monday: Dec W3 is 21 to 27 Dec, W4 is 28 Dec to 3 Jan, Jan W1 is 4 to 10 Jan. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as Y from '../supabase/functions/notion-sync/sync-rules.js';
import SR from '../js/schedule-rules.js';

const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const id = n => `1a1a1a1a-0000-4000-8000-${String(n).padStart(12, '0')}`;
const YIWEN = id(1), BOON = id(2), IZZUL = id(3), GUEST = id(4);
const DC = '16a7ce8e-74e1-8000-b10e-cfddbe7e1655', P29 = '29c7ce8e-74e1-8071-98d0-fb297f821fcd', compact = s => s.replace(/-/g, '');
const settings = { specialistId: YIWEN, assetLead: 1, brands: [{ id: 'dc', name: 'Dream Crafter', notion: compact(DC) }, { id: '2990', name: "2990's", notion: compact(P29) }, { id: 'x', name: 'No link', notion: '' }] };
const NOW = '2026-12-22T10:00:00.000Z', LATER = '2026-12-22T09:30:00.000Z', EARLY = '2026-12-22T09:00:00.000Z';
const W3 = '2026-12-21/2026-12-27', W4 = '2026-12-28/2027-01-03', J1 = '2027-01-04/2027-01-10';

/* The calendar as Notion describes it: every field has an id of its own. */
const TYPES = { Topic: 'title', 'Posting Date': 'date', Project: 'relation', Status: 'status', 'Content Type': 'select', Format: 'select', 'Shoot Date': 'date', 'Edit Date': 'date', 'Design Date': 'date',
  'Shoot by': 'people', 'Edit by': 'people', 'Design by': 'people', Others: 'rich_text', Batch: 'select', 'Schedule ID': 'rich_text', 'Production Team': 'people', 'Production Date': 'date' };
const schema = Object.fromEntries(Object.entries(TYPES).map(([name, type], i) => [name, { id: type === 'title' ? 'title' : 'f%3A' + i, name, type,
  ...(type === 'status' ? { status: { options: ['Planning', 'Done Planning', 'Producing', 'Done Production', 'Posted'].map(n => ({ name: n })) } } : {}) }]));
const props = Y.resolveProps(schema);

const day = v => { if (!v) return null; const [start, end] = v.split('/'); return { start, end: end || null, time_zone: null }; };
const person = p => { const [pid, name] = Array.isArray(p) ? p : [p, 'yiwen']; return { object: 'user', id: pid, name, avatar_url: null, type: 'person', person: {} }; };
const VALUE = { title: v => v ? [{ type: 'text', plain_text: v }] : [], rich_text: v => v ? [{ type: 'text', plain_text: v }] : [], date: day, relation: v => (v || []).map(x => ({ id: x })),
  status: v => ({ id: 's', name: v || 'Planning', color: 'default' }), select: v => v ? { id: 'o', name: v, color: 'blue' } : null, people: v => (v || []).map(person) };
const page = (n, values = {}, o = {}) => ({ object: 'page', id: id(900 + n), url: 'https://www.notion.so/' + compact(id(900 + n)), created_time: '2026-12-20T00:00:00.000Z', last_edited_time: EARLY, in_trash: false,
  parent: { type: 'data_source_id' }, properties: Object.fromEntries(Object.entries(schema).map(([name, p]) => [name, { id: p.id, type: p.type, [p.type]: VALUE[p.type](values[name]) }])), ...o });

const row = (rid, o = {}) => ({ id: rid, content_id: 'c1', month: '2026-12', week: 3, stage: 'post', brand: 'dc', item: 'Reels 1', title: 'December - Reels - Ep 1', owner: 'personal', people: [], days: 0, cycle: '2026-12',
  post_date: null, work_date: null, note: '', done: false, done_at: null, shot: false, shot_at: null, updated_at: EARLY, ...o });
/* Filmed and edited in W3, posted in W4. */
const reel = (o = {}) => [row('s1', { stage: 'shoot', days: 1, ...o }), row('e1', { stage: 'edit', days: 2, ...o }), row('p1', { week: 4, ...o })];
const task = r => SR.rowToTask(r), tasks = l => l.map(task);

let n = 0; const uid = () => 'new' + (++n);
/* Contents without a page are only remembered; the last test looks at that, the others leave it out. */
const everything = o => Y.planRun({ rows: [], pages: [], links: [], settings, people: [{ id: YIWEN, name: 'yiwen', uses: 3 }], schema, props: null, templates: {}, gone: {}, now: NOW, uid, ...o });
const run = o => { const r = everything(o); return { ...r, items: r.items.filter(i => i.kind !== 'remember') }; };
const one = r => { assert.equal(r.items.length, 1, JSON.stringify(r.items.map(i => i.kind))); return r.items[0]; };
/* Both sides as a finished sync leaves them, then changed by the test. */
const pageOf = (rows, o = {}, meta = {}) => { const s = Y.scheduleSide(tasks(rows), settings);
  return page(1, { Topic: s.title, 'Posting Date': s.post, Project: [DC], Status: s.status, 'Content Type': 'Journal', Format: s.format, 'Shoot Date': s.shootDate, 'Edit Date': s.editDate, 'Design Date': s.designDate,
    'Shoot by': s.shootBy || [], 'Edit by': s.editBy || [], 'Design by': s.designBy || [], Others: s.others, Batch: s.batch, 'Schedule ID': 'c1', ...o }, meta); };
const linkOf = (rows, o = {}, extra) => { const s = Y.scheduleSide(tasks(rows), settings); if (!extra) { delete s.assetsDate; delete s.owner; }
  return { content_id: 'c1', page_id: id(901), url: 'u', state: 'ok', base: Y.baseOf(s, { status: s.status, ticks: s.status }, tasks(rows)), saved_rows: null, trashed_by: null, trashed_at: null, error: null, ...o }; };
/* before: the rows at the last sync. rows: now. notion: what someone changed on the page. */
const sync = ({ before = reel(), rows = before, notion = {}, meta = {}, link = {}, more = [], ...o }) => run({ rows: [...rows, ...more], pages: [pageOf(before, notion, meta)], links: [linkOf(before, link)], ...o });
const put = (r, rid) => { const t = one(r).writes.find(x => x.id === rid); assert.ok(t, `${rid} was not written: ` + JSON.stringify(one(r).writes)); return t; };
const quiet = r => assert.deepEqual(r.items.filter(i => i.kind !== 'note').map(i => [i.kind, i.notion, i.writes, i.dels]), []);

/* ---------- what each side says ---------- */
test('the page and the function use the same schedule rules', () => {
  assert.equal(read('../supabase/functions/notion-sync/schedule-rules.js'), read('../js/schedule-rules.js'));
});
test('the Schedule side: whole weeks without a day, the day when there is one, and who', () => {
  const s = Y.scheduleSide(tasks([row('s1', { stage: 'shoot', work_date: '2026-12-24' }), row('e1', { stage: 'edit', owner: 'outsource', people: [BOON, 'other:Ali', 'other:'] }), row('p1', { week: 4, post_date: '2026-12-30' })]), settings);
  assert.deepEqual([s.title, s.post, s.batch, s.project, s.type], ['December - Reels - Ep 1', '2026-12-30', '2026-12', compact(DC), 'Reels']);
  assert.deepEqual([s.shootDate, s.editDate, s.designDate], ['2026-12-24', W3, '']);
  assert.deepEqual([s.shootBy, s.editBy, s.designBy], [[YIWEN], [BOON], null]);
  assert.equal(s.others, 'Edit: Ali, Others');
});
test('the Schedule side: the ticks as a Status', () => {
  const st = (...l) => Y.scheduleSide(tasks(l), settings).status, S = o => row('s1', { stage: 'shoot', ...o }), E = o => row('e1', { stage: 'edit', ...o }), P = o => row('p1', o);
  assert.equal(st(S(), E(), P()), 'Planning'); assert.equal(st(S({ phase: 'planned' }), E(), P()), 'Done Planning'); assert.equal(st(S({ shot: true }), E(), P()), 'Producing'); assert.equal(st(S({ shot: true }), E({ done: true }), P()), 'Done Production');
  assert.equal(st(S(), E(), P({ done: true })), 'Posted'); assert.equal(st(P()), 'Planning', 'no production stage is not a finished production');
});
test('the Notion side reads the fields by their id, so a renamed field still works', () => {
  const p = page(1, { Topic: ' Ep 1 ', 'Posting Date': '2026-12-30/2026-12-30', 'Shoot by': [[BOON, 'Boon '], YIWEN] }); p.properties = { Title: p.properties.Topic, ...p.properties }; delete p.properties.Topic;
  const r = Y.notionSide(p, props); assert.deepEqual([r.title, r.post, r.shootBy, r.pageId, r.removed], ['Ep 1', '2026-12-30', [YIWEN, BOON], id(901), false]);
});
test('a time on a date: the day in Malaysia', () => {
  const at = start => Y.notionSide(page(1, { 'Posting Date': start }), props).post;
  assert.equal(at('2026-12-24T15:00:00.000+08:00'), '2026-12-24'); assert.equal(at('2026-12-23T17:00:00.000Z'), '2026-12-24'); assert.equal(at('2026-12-24T15:00:00'), '2026-12-24');
});
test('a page without a name or people does not break anything', () => {
  const r = Y.notionSide(page(1), props); assert.deepEqual([r.title, r.post, r.project, r.shootBy, r.batch, r.others, r.scheduleId], ['', '', [], [], '', '', '']);
});

/* ---------- nothing to do ---------- */
test('both sides the same: nothing is written', () => quiet(sync({})));
test('the stored values in another order are still the same values', () => {
  const l = linkOf(reel()); l.base = JSON.parse(JSON.stringify(l.base), (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v);
  assert.deepEqual(run({ rows: reel(), pages: [pageOf(reel())], links: [l] }).items, []);
});
test('both sides changed to the same value: only the memory is updated', () => {
  const r = sync({ rows: reel({ title: 'New' }), notion: { Topic: 'New' } }), i = one(r); assert.deepEqual([i.kind, i.notion, i.writes, i.link.base.title], ['note', {}, [], 'New']);
});

/* ---------- one side changed ---------- */
test('changed in the Schedule: written to Notion', () => {
  const rows = reel({ title: 'Ep 1 v2', cycle: '2027-01', brand: '2990' }); rows[0].work_date = '2026-12-24'; rows[1].week = 4; rows[1].people = [BOON]; rows.forEach(r => { r.post_date = '2026-12-30'; });
  assert.deepEqual(one(sync({ before: reel(), rows })).notion, { title: 'Ep 1 v2', batch: '2027-01', project: compact(P29), post: '2026-12-30', shootDate: '2026-12-24', editDate: W4, editBy: [YIWEN, BOON] });
});
test('changed in Notion: written to the Schedule, on every stage of the content', () => {
  const r = sync({ notion: { Topic: 'Named in Notion', Project: [P29], Batch: '2027-01', 'Posting Date': '2027-01-05' } }), i = one(r);
  assert.deepEqual(i.notion, {}); assert.equal(i.writes.length, 3); i.writes.forEach(t => assert.deepEqual([t.title, t.brand, t.cycle, t.date], ['Named in Notion', '2990', '2027-01', '2027-01-05']));
  const p = put(r, 'p1'); assert.deepEqual([p.month, p.week], ['2027-01', 1]); assert.deepEqual([put(r, 's1').month, put(r, 's1').week], ['2026-12', 3]);
});
test('changed in Notion: a day for the edit, and who', () => {
  const r = sync({ notion: { 'Edit Date': '2026-12-30', 'Edit by': [BOON] } }), e = put(r, 'e1');
  assert.deepEqual([e.workDate, e.month, e.week, e.owner, e.people, e.days], ['2026-12-30', '2026-12', 4, 'outsource', [BOON], 0]); assert.equal(one(r).writes.length, 1); assert.deepEqual(one(r).notion, {});
});
test('the Specialist added in Notion brings the usual days back', () => {
  const before = reel(); Object.assign(before[1], { owner: 'outsource', people: [BOON], days: 0 });
  const e = put(sync({ before, notion: { 'Edit by': [BOON, YIWEN] } }), 'e1'); assert.deepEqual([e.owner, e.people, e.days], ['personal', [BOON], 1]);
});

/* ---------- both sides changed ---------- */
test('both changed: the newer one wins, and the lost value is in the log', () => {
  const rows = reel({ title: 'S', updated_at: LATER }), old = { last_edited_time: EARLY }, young = { last_edited_time: '2026-12-22T09:45:00.000Z' };
  const a = one(sync({ before: reel(), rows, notion: { Topic: 'N' }, meta: old })); assert.deepEqual([a.notion.title, a.writes], ['S', []]); assert.deepEqual(a.log, [{ field: 'title', side: 'notion', was: 'N', now: 'S' }]);
  const b = one(sync({ before: reel(), rows, notion: { Topic: 'N' }, meta: young })); assert.deepEqual([b.notion, b.writes[0].title], [{}, 'N']); assert.deepEqual(b.log, [{ field: 'title', side: 'schedule', was: 'S', now: 'N' }]);
});
test('both changed at the same time: the Schedule wins', () => {
  assert.equal(one(sync({ before: reel(), rows: reel({ title: 'S', updated_at: LATER }), notion: { Topic: 'N' }, meta: { last_edited_time: LATER } })).notion.title, 'S');
});
test('each side changed something else: both changes stay', () => {
  const r = one(sync({ before: reel(), rows: reel({ title: 'S', updated_at: LATER }), notion: { Batch: '2027-01' } })); assert.deepEqual(r.notion, { title: 'S' }); assert.equal(r.writes[0].cycle, '2027-01'); assert.equal(r.writes[0].title, 'S');
});

/* ---------- dates ---------- */
test('a posting: a range of a week or more is the whole week its middle is in, without a day, written back tidily', () => {
  const d = sync({ notion: { 'Posting Date': '2027-01-05/2027-01-11' } }); assert.deepEqual([put(d, 'p1').date, put(d, 'p1').month, put(d, 'p1').week], ['', '2027-01', 1]); assert.deepEqual(one(d).notion, { post: J1 });
});
test('a posting: a range of 2 to 6 days means the first day, and Notion keeps the range', () => {
  const r = sync({ notion: { 'Posting Date': '2026-12-29/2026-12-31' } }); assert.equal(put(r, 'p1').date, '2026-12-29'); assert.deepEqual(one(r).notion, {});
  quiet(sync({ before: reel({ post_date: '2026-12-29' }), notion: { 'Posting Date': '2026-12-29/2026-12-31' } }));
});
test('the Schedule moves a day that Notion shows as a short range: Notion gets the new day', () => {
  const before = reel(); before[0].work_date = '2026-12-22'; const rows = structuredClone(before); rows[0].work_date = '2026-12-23';
  assert.deepEqual(one(sync({ before, rows, notion: { 'Shoot Date': '2026-12-22/2026-12-24' } })).notion, { shootDate: '2026-12-23' });
});
test('a time stays: the same day writes nothing, another day keeps the hour', () => {
  const before = reel({ post_date: '2026-12-30' }), at = { 'Posting Date': '2026-12-30T15:00:00.000+08:00' }; quiet(sync({ before, notion: at }));
  assert.deepEqual(one(sync({ before, rows: reel({ post_date: '2026-12-31' }), notion: at })).notion, { post: '2026-12-31T15:00:00+08:00' });
});
test('a date cleared in Notion: the day goes, the week stays, and Notion gets the week', () => {
  const before = reel({ post_date: '2026-12-30' }); before[0].work_date = '2026-12-24';
  const r = sync({ before, notion: { 'Shoot Date': '', 'Posting Date': '' } }), s = put(r, 's1'), p = put(r, 'p1');
  assert.deepEqual([s.workDate, s.month, s.week], ['', '2026-12', 3]); assert.deepEqual([p.date, p.month, p.week], ['', '2026-12', 4]); assert.deepEqual(one(r).notion, { post: W4, shootDate: W3 });
});
test('a week cleared in Notion: only written back', () => {
  const i = one(sync({ notion: { 'Edit Date': '' } })); assert.deepEqual([i.notion, i.writes], [{ editDate: W3 }, []]);
});
test('a shoot moved in Notion: only that one moves, and both shared days are counted again', () => {
  const before = reel(); Object.assign(before[0], { work_date: '2026-12-22', days: 1 });
  const more = [row('s2', { content_id: 'c2', stage: 'shoot', days: 1, work_date: '2026-12-22', item: 'Reels 2' }), row('s3', { content_id: 'c3', stage: 'shoot', days: 1, work_date: '2026-12-24', item: 'Reels 3' })];
  const i = one(sync({ before, more, notion: { 'Shoot Date': '2026-12-24' } })), w = Object.fromEntries(i.writes.map(t => [t.id, [t.workDate, t.days]]));
  assert.deepEqual(w, { s1: ['2026-12-24', 0], s2: ['2026-12-22', 0], s3: ['2026-12-24', 0] });
});

/* ---------- names, projects, batches ---------- */
test('a content without a name gets one for the time being, and only a real new name comes back', () => {
  const before = reel({ title: '', cycle: '2027-01', item: 'Reels 3' }); assert.equal(Y.scheduleSide(tasks(before), settings).title, 'Jan - Reels 3');
  quiet(sync({ before })); assert.equal(one(sync({ before, notion: { Topic: 'Sofa tour' } })).writes[0].title, 'Sofa tour');
});
test('a name cleared in Notion is written back', () => assert.deepEqual(one(sync({ notion: { Topic: '' } })).notion, { title: 'December - Reels - Ep 1' }));
test('an unknown or empty Project, or a Batch that is no month: the Schedule value comes back', () => {
  assert.deepEqual(one(sync({ notion: { Project: [id(77)], Batch: 'Raya' } })).notion, { project: compact(DC), batch: '2026-12' }); assert.deepEqual(one(sync({ notion: { Project: [] } })).notion, { project: compact(DC) });
  assert.deepEqual(one(sync({ notion: { Project: [] } })).writes, []);
});
test('a brand without a Notion project leaves Project alone', () => { const before = reel({ brand: 'x' }); quiet(sync({ before, notion: { Project: [] } })); quiet(sync({ before, notion: { Project: [id(77)] } })); });
test('Others goes to Notion only, and never counts as a change of people', () => {
  const before = reel(); before[1].people = ['other:Ali']; quiet(sync({ before })); assert.deepEqual(one(sync({ before, notion: { Others: 'Edit: Abu' } })).notion, { others: 'Edit: Ali' });
  const e = put(sync({ before, notion: { 'Edit by': [BOON] } }), 'e1'); assert.deepEqual([e.owner, e.people], ['outsource', [BOON, 'other:Ali']]);
});
/* ---------- Format ---------- */
const post1 = (o = {}) => [row('d1', { stage: 'design', item: 'Post', ...o }), row('p1', { week: 4, item: 'Post', ...o })], ONE = 'Static Post - Single Image', CAR = 'Static Post - Carousel';
test('Content Type is for the themes in Notion: never read, never written', () => { quiet(sync({ notion: { 'Content Type': 'Education' } })); assert.equal('type' in one(run({ rows: reel() })).notion, false); assert.equal(props.type, undefined); });
test('Format goes both ways', () => {
  const a = one(sync({ before: post1(), notion: { Format: ONE } })); assert.deepEqual(a.writes.map(t => [t.id, t.item, t.format]).sort(), [['d1', 'Post', ONE], ['p1', 'Post', ONE]]); assert.deepEqual(a.notion, {}); assert.deepEqual(a.took, ['format']);
  assert.deepEqual(one(sync({ before: post1(), rows: post1({ format: ONE, updated_at: LATER }) })).notion, { format: ONE }); assert.ok(one(sync({ before: post1({ format: ONE }), notion: { Format: CAR } })).writes.every(t => t.format === ''));
  const b = one(sync({ notion: { Format: CAR } })); assert.ok(b.writes.every(t => t.item === 'Post' && t.title === 'December - Reels - Ep 1')); assert.deepEqual([b.dels, b.writes.map(t => t.stage).sort()], [[], ['edit', 'post', 'shoot']], 'its steps stay');
  assert.ok(one(sync({ before: post1(), notion: { Format: 'Meta Reels' } })).writes.every(t => t.item === 'Reels'));
});
test('an empty Format is filled in, also on a page from before; a Story is left to Notion', () => {
  const old = (rows, Format) => { const l = linkOf(rows); delete l.base.format; return run({ rows, pages: [pageOf(rows, { Format })], links: [l] }); };
  assert.deepEqual(one(old(reel(), '')).notion, { format: 'Meta Reels' }); assert.deepEqual(one(old(post1(), '')).notion, { format: CAR }); assert.deepEqual(old(post1(), CAR).items.map(i => i.kind), ['note']);
  const keep = one(old(post1(), ONE)); assert.deepEqual([keep.notion, keep.writes.length], [{}, 2], 'what somebody chose in Notion is taken over'); assert.deepEqual(one(sync({ notion: { Format: '' } })).notion, { format: 'Meta Reels' }); quiet(sync({ notion: { Format: 'Story' } }));
});
test('a task that is neither Reels nor Post has no Format, whatever Notion says', () => { const before = reel({ item: 'Festive greeting' }); quiet(sync({ before })); quiet(sync({ before, notion: { Format: CAR } })); });
test('the field ids of earlier runs, when Content Type was still used, are no obstacle', () => { const { format, ...old } = props; assert.deepEqual(Y.resolveProps(schema, { ...old, type: { id: schema['Content Type'].id, name: 'Content Type', type: 'select' } }), props); });

/* ---------- Status ---------- */
const ticked = (which, before = reel()) => { const l = structuredClone(before); l.forEach(r => { if (which.includes(r.id)) Object.assign(r, r.stage === 'shoot' ? { shot: true, shot_at: EARLY } : { done: true, done_at: EARLY }); }); return l; };
const planned = (l, phase = 'planned') => l.map(r => ({ ...r, phase, planned_at: phase ? EARLY : null }));
test('Status follows the Schedule, forward and back', () => {
  const st = (before, rows) => one(sync({ before, rows })).notion.status;
  assert.equal(st(reel(), planned(reel())), 'Done Planning'); assert.equal(st(reel(), ticked(['s1'])), 'Producing'); assert.equal(st(reel(), ticked(['s1', 'e1'])), 'Done Production'); assert.equal(st(reel(), ticked(['p1'])), 'Posted');
  assert.equal(st(planned(reel()), reel()), 'Planning'); assert.equal(st(ticked(['s1']), reel()), 'Planning', 'never planned, and the tick was a slip'); assert.equal(st(planned(ticked(['s1'])), planned(reel())), 'Done Planning');
  assert.equal(st(ticked(['s1', 'e1']), ticked(['s1'])), 'Producing'); assert.equal(st(ticked(['s1', 'e1', 'p1']), ticked(['s1', 'e1'])), 'Done Production');
});
const phases = i => [...new Set(i.writes.map(t => t.phase))].join(), choose = (Status, before = reel(), o = {}) => one(sync({ before, notion: { Status }, ...o }));
test('chosen in Notion: Done Planning and Producing are remembered, no step is ticked for it', () => {
  const a = choose('Done Planning'); assert.deepEqual([a.writes.length, phases(a), a.writes[0].plannedAt, a.notion], [3, 'planned', NOW, {}]); assert.deepEqual([a.link.base.status, a.link.base.ticks], ['Done Planning', 'Done Planning']);
  const b = choose('Producing'); assert.deepEqual([phases(b), b.writes.some(SR.stageDone), b.notion], ['producing', false, {}]); const c = choose('Planning', planned(reel(), 'producing')); assert.deepEqual([phases(c), c.writes[0].plannedAt, c.notion], ['', '', {}]);
});
test('Done Production ticks what is still open; going back takes away only those ticks', () => {
  const start = ticked(['s1']), a = choose('Done Production', start); assert.deepEqual(a.writes.map(t => [t.id, t.done, t.doneAt]), [['e1', true, NOW]]); assert.deepEqual([a.notion, a.link.base.auto], [{}, { e1: NOW }]);
  const rows = ticked(['s1']); Object.assign(rows[1], { done: true, done_at: '2026-12-22T10:00:00+00:00' }); const link = { ...linkOf(rows), base: { ...a.link.base, rows: linkOf(rows).base.rows } };
  const back = one(run({ rows, pages: [pageOf(rows, { Status: 'Producing' })], links: [link] })); assert.deepEqual([back.writes.map(t => [t.id, t.done, t.doneAt]), back.notion, back.link.base.auto], [[['e1', false, '']], {}, undefined]);
  const mine = structuredClone(rows); mine[1].done_at = EARLY; const no = one(run({ rows: mine, pages: [pageOf(mine, { Status: 'Producing' })], links: [link] })); assert.deepEqual([no.writes, no.notion], [[], { status: 'Done Production' }], 'ticked by hand: the step was done');
});
test('a step that is done cannot be planned away in Notion: the real Status comes back', () => { const i = choose('Planning', ticked(['s1'])); assert.deepEqual([i.writes, i.notion], [[], { status: 'Producing' }]); });
test('Posted set in Notion ticks the posting and nothing else; taken away, the tick goes', () => {
  const a = choose('Posted'); assert.deepEqual([a.writes.map(t => [t.id, t.done, t.doneAt]), a.notion], [[['p1', true, NOW]], {}]); assert.deepEqual([a.link.base.status, a.link.base.ticks], ['Posted', 'Posted']);
  const b = choose('Done Production', ticked(['s1', 'e1', 'p1'])); assert.deepEqual([b.writes.map(t => [t.id, t.done, t.doneAt]), b.notion], [[['p1', false, '']], {}]);
});
test('two postings, one of them out: a Status chosen in Notion does not take its tick away', () => {
  const two = [...ticked(['s1', 'p1']), row('p2', { stage: 'post', month: '2027-01', week: 2, post_date: '2027-01-14' })]; for (const s of ['Done Planning', 'Planning', 'Done Production']) assert.deepEqual(choose(s, two).writes.filter(t => t.stage === 'post' && !t.done && t.id === 'p1'), [], s);
});
test('a name somebody added to Status in Notion stays until something happens here', () => {
  const at = (rows, before = reel()) => run({ rows, pages: [pageOf(before, { Status: 'On hold' })], links: [linkOf(before)] }).items; assert.deepEqual(at(reel()).flatMap(i => [i.notion || {}, i.writes || []]).filter(x => Object.keys(x).length), []); assert.equal(one(run({ rows: ticked(['s1']), pages: [pageOf(reel(), { Status: 'On hold' })], links: [linkOf(reel())] })).notion.status, 'Producing');
});
test('changed on both sides at once: the one that is further', () => {
  const both = (rows, Status) => one(sync({ before: reel(), rows, notion: { Status } })); assert.deepEqual(both(ticked(['s1']), 'Done Planning').notion, { status: 'Producing' }); const i = both(ticked(['s1']), 'Done Production'); assert.deepEqual([i.notion, i.writes.map(t => t.id)], [{}, ['e1']]);
});
test('a memory from before the five names: nothing moves by itself', () => {
  const old = (rows, st) => { const l = linkOf(rows); Object.assign(l.base, st); l.base.rows.forEach(r => { delete r.phase; delete r.planned_at; delete r.format; }); return run({ rows, pages: [pageOf(rows)], links: [l] }).items; };
  for (const [rows, st] of [[reel(), { status: 'Planning', ticks: '', wrote: '' }], [ticked(['s1']), { wrote: 'Producing' }], [ticked(['s1', 'e1', 'p1']), { wrote: 'Posted' }]]) assert.deepEqual(old(rows, st).map(i => [i.kind, i.notion, i.writes]), [['note', {}, []]]);
});
test('a memory from before the five names: Done Production in Notion alone does not tick what is still open here', () => {
  const rows = ticked(['s1']), l = linkOf(rows); delete l.base.format; l.base.status = 'Done Production'; const i = run({ rows, pages: [pageOf(rows, { Status: 'Done Production' })], links: [l] }).items; assert.deepEqual(i.flatMap(x => x.writes || []), []);
  const m = linkOf(rows); delete m.base.format; assert.deepEqual(run({ rows, pages: [pageOf(rows, { Status: 'Done Production' })], links: [m] }).items.flatMap(x => x.writes || []), []);
});

/* ---------- a page somebody made in Notion ---------- */
const SINCE = '2026-12-22T08:00:00.000Z', FRESH = { created_time: '2026-12-22T09:00:00.000Z', last_edited_time: '2026-12-22T09:50:00.000Z' }, NID = 'n_' + compact(id(905));
const made = (values = {}, meta = {}, o = {}) => run({ rows: [row('z', { content_id: 'c9', stage: 'pre' })], since: SINCE, pages: [page(5, { Topic: 'Sofa tour', 'Posting Date': '2027-01-06', Project: [DC], Format: 'Meta Reels', ...values }, { ...FRESH, ...meta })], ...o });
test('a page made in Notion becomes a content here, with its steps a week apart and nobody chosen yet', () => {
  const i = one(made()); assert.deepEqual([i.kind, i.content_id, i.pageId], ['import', NID, id(905)]);
  assert.deepEqual(i.writes.map(t => [t.stage, t.month, t.week, t.item, t.brand, t.title, t.cycle, t.date, SR.whoKeys(t, YIWEN)]), [['shoot', '2026-12', 3], ['edit', '2026-12', 4], ['post', '2027-01', 1]].map(([a, b, c]) => [a, b, c, 'Reels', 'dc', 'Sofa tour', '2027-01', '2027-01-06', a === 'post' ? [YIWEN] : []]));
  assert.deepEqual(i.notion, { batch: '2027-01', shootDate: W3, editDate: W4, scheduleId: NID }); assert.deepEqual([i.link.page_id, i.link.state, i.link.base.status], [id(905), 'ok', 'Planning']); assert.equal(new Set(i.writes.map(t => t.id)).size, 3);
});
test('what the page says already comes along: days, people, batch, Status and the kind of post', () => {
  const i = one(made({ Format: ONE, 'Design Date': '2026-12-29', 'Design by': [BOON], Batch: '2026-12', Status: 'Done Planning' })); assert.deepEqual(i.writes.map(t => [t.stage, t.workDate, t.people, t.cycle, t.phase, t.format]), [['design', '2026-12-29', [BOON], '2026-12', 'planned', ONE], ['post', '', [], '2026-12', 'planned', ONE]]); assert.deepEqual(i.notion, { scheduleId: NID });
  assert.ok(one(made({ Status: 'Posted' })).writes.find(t => t.stage === 'post').done);
});
test('a page for this week: no step is put into a week that is over', () => {
  const at = v => one(made({ 'Posting Date': v })).writes.map(t => [t.stage, t.month, t.week]); assert.deepEqual(at('2026-12-24'), [['shoot', '2026-12', 3], ['edit', '2026-12', 3], ['post', '2026-12', 3]]); assert.deepEqual(at('2026-12-30'), [['shoot', '2026-12', 3], ['edit', '2026-12', 3], ['post', '2026-12', 4]]);
  assert.deepEqual(at('2026-12-10')[0], ['shoot', '2026-11', 4], 'was to go out before today: as it would have been');
});
test('a page with a Status that has no name here: Planning, and its own name stays', () => { const i = one(made({ Status: 'On hold' })); assert.deepEqual([i.writes.some(SR.stageDone), phases(i), i.notion.status], [false, '', undefined]); });
test('not yet: Project, Format or Posting Date is missing, it is a Story, or it is from before', () => {
  for (const v of [{ Project: [] }, { Project: [id(77)] }, { Format: '' }, { Format: 'Story' }, { 'Posting Date': '' }]) assert.deepEqual(made(v).items, [], JSON.stringify(v));
  assert.deepEqual(made({}, { created_time: '2026-12-22T07:59:00.000Z' }).items, []); assert.deepEqual(made({}, {}, { since: undefined }).items, []); assert.deepEqual(made({}, { in_trash: true }).items, []);
});
test('somebody is still filling it in: a moment later', () => {
  const at = (moved, values, meta) => { const r = made(values, { last_edited_time: '2026-12-22T09:59:00.000Z', ...meta }, moved ? { moved: { [id(905)]: moved } } : {}); return [r.items.length, r.resting]; };
  assert.deepEqual(at(), [0, 1]); assert.deepEqual(at('2026-12-22T09:59:55.000Z'), [0, 1]); assert.deepEqual(at('2026-12-22T09:59:50.000Z'), [1, 0]); assert.deepEqual(at('2026-12-22T09:59:50.000Z', { Topic: '' }), [0, 1], 'the topic is still coming'); assert.equal(made({ Topic: '' }).items.length, 1);
});
test('a copied page gets a Schedule ID of its own; the page it was copied from keeps its content', () => {
  const copy = page(5, { Topic: 'Copy', 'Posting Date': '2027-01-06', Project: [DC], Format: 'Meta Reels', 'Schedule ID': 'c1' }, FRESH), r = run({ rows: reel(), since: SINCE, pages: [pageOf(reel()), copy], links: [linkOf(reel())] }), i = r.items.find(x => x.kind === 'import');
  assert.equal(i.notion.scheduleId, NID); assert.deepEqual(r.items.filter(x => x.content_id === 'c1').map(x => x.kind).filter(k => k !== 'note'), []);
});
test('a page the Schedule itself was making is not taken for a new one', () => {
  const p = v => page(5, { Topic: 'X', 'Posting Date': '2027-01-06', Project: [DC], Format: 'Meta Reels', 'Schedule ID': v }, FRESH), link = { content_id: 'c5', page_id: null, state: 'trashed', base: null, saved_rows: null }, z = [row('z', { content_id: 'c9', stage: 'pre' })];
  assert.deepEqual(run({ rows: z, since: SINCE, pages: [p('c5')], links: [link] }).items, []); assert.deepEqual(run({ rows: z, since: SINCE, pages: [p('c9')] }).items, []); assert.equal(run({ rows: z, since: SINCE, pages: [p('gone')] }).items.length, 1);
});
test('it broke off after the steps were written: the same page is found again, no second one is made', () => {
  const i = one(made()), rows = i.writes.map(t => SR.taskToRow(t, EARLY)), again = one(run({ rows, since: SINCE, pages: [page(5, { Topic: 'Sofa tour', 'Posting Date': '2027-01-06', Project: [DC], Format: 'Meta Reels' }, FRESH)] }));
  assert.deepEqual([again.kind, again.pageId, again.notion.scheduleId, again.writes], ['sync', id(905), NID, []]);
});

/* ---------- stages ---------- */
test('two cards of one stage: from the first day to the last, everyone together; Notion changes both', () => {
  const before = [...reel(), row('e2', { stage: 'edit', week: 4, people: [BOON] })]; const s = Y.scheduleSide(tasks(before), settings); assert.deepEqual([s.editDate, s.editBy], ['2026-12-21/2027-01-03', [YIWEN, BOON]]); quiet(sync({ before }));
  const r = sync({ before, notion: { 'Edit Date': '2026-12-29', 'Edit by': [IZZUL] } }); ['e1', 'e2'].forEach(x => assert.deepEqual([put(r, x).workDate, put(r, x).people, put(r, x).owner], ['2026-12-29', [IZZUL], 'outsource']));
});
test('a stage the content does not have: a date or a person in Notion adds it', () => {
  const before = [row('p1', { item: 'Post 2', week: 4 })], a = one(sync({ before, notion: { 'Design Date': '2026-12-23' } })), t = a.writes[0];
  assert.deepEqual([a.writes.length, t.cid, t.stage, t.workDate, t.owner, t.people, t.days, t.item, t.title, t.brand, t.cycle], [1, 'c1', 'design', '2026-12-23', 'personal', [], 0.5, 'Post 2', 'December - Reels - Ep 1', 'dc', '2026-12']); assert.deepEqual(a.notion, { designBy: [YIWEN] });
  const b = one(sync({ before, notion: { 'Edit by': [BOON] } })), e = b.writes[0]; assert.deepEqual([e.stage, e.owner, e.people, e.days, e.month, e.week], ['edit', 'outsource', [BOON], 0, '2026-12', 4]); assert.deepEqual(b.notion, { editDate: W4 });
});
test('a Reels never gets a Design stage from Notion, and Notion is left alone', () => {
  const i = sync({ notion: { 'Design Date': '2026-12-23', 'Design by': [BOON] } }); quiet(i);
  const before = [...reel(), row('d1', { stage: 'design' })]; assert.equal(put(sync({ before, notion: { 'Design Date': '2026-12-23' } }), 'd1').workDate, '2026-12-23', 'an old one that has it still syncs');
});
test('date and people of a stage cleared in Notion: the stage stays, not assigned', () => {
  const i = one(sync({ notion: { 'Edit Date': '', 'Edit by': [] } })), e = i.writes[0]; assert.deepEqual([i.dels, e.id, e.owner, e.people, e.week], [[], 'e1', 'outsource', [], 3]); assert.deepEqual(i.notion, { editDate: W3 });
});
test('one stage deleted in the Schedule: the page stays and its fields are cleared', () => {
  const before = reel(); assert.deepEqual(one(sync({ before, rows: before.filter(r => r.id !== 'e1') })).notion, { editDate: '', editBy: [] });
  const i = one(sync({ before, rows: before.filter(r => r.id !== 'p1') })); assert.deepEqual([i.kind, i.notion], ['sync', { post: '' }]);
});

/* ---------- new pages ---------- */
test('a content with a posting gets a page; one without does not', () => {
  const rows = [...ticked(['s1'], reel({ post_date: '2026-12-30' })), row('x1', { content_id: 'c9', stage: 'pre', item: 'Content Planning' })], i = one(run({ rows }));
  assert.deepEqual([i.kind, i.content_id, i.template], ['create', 'c1', 'reels']); assert.deepEqual(i.notion, { title: 'December - Reels - Ep 1', post: '2026-12-30', batch: '2026-12', project: compact(DC), format: 'Meta Reels', status: 'Producing',
    shootDate: W3, editDate: W3, shootBy: [YIWEN], editBy: [YIWEN], others: '', scheduleId: 'c1' }); assert.equal(i.link.state, 'new');
});
test('no link, but a page carries the Schedule ID: that page is used, the oldest when it was copied', () => {
  const copy = page(2, { Topic: 'copy', 'Schedule ID': 'c1' }, { created_time: '2026-12-21T00:00:00.000Z' }), i = one(run({ rows: reel(), pages: [copy, pageOf(reel())] }));
  assert.deepEqual([i.kind, i.pageId, i.link.page_id], ['note', id(901), id(901)]);
});
test('two pages with the same Schedule ID: only the linked one counts', () => {
  const copy = page(2, { Topic: 'copy', 'Schedule ID': 'c1' }); quiet(run({ rows: reel(), pages: [copy, pageOf(reel())], links: [linkOf(reel())] }));
  quiet(run({ rows: reel(), pages: [page(1, { ...{}, Topic: 'x' }), pageOf(reel(), {}, { id: id(902) })], links: [linkOf(reel(), { page_id: id(902) })] }));
});
test('a page that belongs to another content is never taken, whatever its Schedule ID says', () => {
  const other = reel().map(r => ({ ...r, id: r.id + 'b', content_id: 'c2' })), r = run({ rows: [...reel(), ...other], pages: [pageOf(reel())], links: [linkOf(reel(), { content_id: 'c2' })] });
  assert.deepEqual(r.items.map(i => [i.content_id, i.kind, i.notion.scheduleId]), [['c2', 'sync', 'c2'], ['c1', 'create', 'c1']]);
});
test('a page that was just made: what is empty or came with the template is filled in, the rest was typed by someone', () => {
  const rows = reel(), link = linkOf(rows, { state: 'new' }), templates = { reels: { id: 't', page: page(9, { Topic: 'Mth - Reels - Topic', 'Posting Date': '2026-01-01' }) } }, at = { created_time: '2026-12-22T09:59:00.000Z' };
  const p = pageOf(rows, { Topic: 'Mth - Reels - Topic', 'Posting Date': '2026-01-01', 'Shoot Date': '', 'Shoot by': [], 'Edit Date': '2026-12-29', Batch: '' }, at), i = one(run({ rows, pages: [p], links: [link], templates }));
  assert.deepEqual(i.notion, { title: 'December - Reels - Ep 1', post: W4, batch: '2026-12', shootDate: W3, shootBy: [YIWEN] }); assert.deepEqual(i.writes.map(t => [t.id, t.workDate]), [['e1', '2026-12-29']]);
});
test('a Status that the template put back is written again', () => {
  const rows = ticked(['s1', 'e1', 'p1']); assert.deepEqual(one(run({ rows, pages: [pageOf(rows, { Status: 'Planning' })], links: [linkOf(rows, { state: 'new' })] })).notion, { status: 'Posted' });
});
test('a new page counts as settled once it matches and is a few minutes old', () => {
  const rows = reel(), link = linkOf(rows, { state: 'new' }), st = created_time => run({ rows, pages: [pageOf(rows, {}, { created_time })], links: [link] }).items.map(i => i.link.state);
  assert.deepEqual(st('2026-12-22T09:59:30.000Z'), []); assert.deepEqual(st('2026-12-22T09:50:00.000Z'), ['ok']);
});

/* ---------- deleting and bringing back ---------- */
const gone = s => ({ gone: { [id(901)]: s } });
test('a content deleted in the Schedule: the page goes to the trash, and its tasks are kept', () => {
  const l = linkOf(reel()), i = one(run({ rows: [row('z', { content_id: 'c9', stage: 'pre' })], pages: [pageOf(reel())], links: [l] }));
  assert.deepEqual([i.kind, i.pageId, i.link.state, i.link.trashed_by, i.link.trashed_at], ['trash', id(901), 'trashed', 'schedule', NOW]); assert.deepEqual(i.link.saved_rows.map(r => r.id), ['s1', 'e1', 'p1']);
});
test('it comes back in the Schedule: so does the page', () => {
  const link = linkOf(reel(), { state: 'trashed', trashed_by: 'schedule', trashed_at: EARLY, saved_rows: reel() }), i = one(run({ rows: reel(), links: [link] }));
  assert.deepEqual([i.kind, i.pageId, i.link.state, i.link.saved_rows, i.link.trashed_at], ['restore', id(901), 'ok', null, null]);
});
test('a page in the Notion trash: the tasks are kept, then deleted, and the shared shoot is counted again', () => {
  const rows = reel(); Object.assign(rows[0], { work_date: '2026-12-22' }); const mate = row('s2', { content_id: 'c2', stage: 'shoot', days: 1, work_date: '2026-12-22' });
  const i = one(run({ rows: [...rows, mate], links: [linkOf(rows)], ...gone('trash') }));
  assert.deepEqual([i.kind, i.dels, i.link.state, i.link.trashed_by], ['delete', ['s1', 'e1', 'p1'], 'trashed', 'notion']); assert.deepEqual(i.link.saved_rows.map(r => r.id), ['s1', 'e1', 'p1']); assert.deepEqual(i.writes.map(t => [t.id, t.days]), [['s2', 0]]);
});
test('changed in the Schedule while it went to the Notion trash: deleted, and the changed version is kept', () => {
  assert.equal(one(run({ rows: [...reel({ title: 'newest', updated_at: NOW }), row('z', { content_id: 'c9', stage: 'pre' })], links: [linkOf(reel())], ...gone('trash') })).link.saved_rows[0].title, 'newest');
});
test('a page that cannot be found, or that moved to another database: nothing is deleted and nothing is made again', () => {
  const i = one(run({ rows: reel(), links: [linkOf(reel())], ...gone('It was moved') })); assert.deepEqual([i.kind, i.writes, i.dels, i.link.state, i.link.error], ['note', [], [], 'lost', 'It was moved']);
  assert.deepEqual(run({ rows: reel(), links: [linkOf(reel(), { state: 'lost', error: 'It was moved' })], ...gone('It was moved') }).items, []);
  assert.equal(one(run({ rows: reel(), pages: [pageOf(reel())], links: [linkOf(reel(), { state: 'lost', error: 'It was moved' })] })).link.state, 'ok', 'it is back');
});
const many = k => { const rows = [], links = [], g = {}; for (let i = 1; i <= k; i++) { const l = [row('m' + i, { content_id: 'm' + i, item: 'Post ' + i })]; rows.push(...l); links.push(linkOf(l, { content_id: 'm' + i, page_id: id(500 + i) })); g[id(500 + i)] = 'trash'; } return { rows: [...rows, row('z', { content_id: 'c9', stage: 'pre' })], links, gone: g }; };
test('five in the Notion trash are deleted; six wait for someone to choose', () => {
  assert.equal(run(many(5)).items.length, 5); const r = run(many(6)); assert.deepEqual([r.items, r.held], [[], ['m1', 'm2', 'm3', 'm4', 'm5', 'm6']]);
});
test('the waiting ones: delete here, or put back in Notion', () => {
  const r = run({ ...many(8), confirmed: ['m1'], restore: ['m2'] }), k = Object.fromEntries(r.items.map(i => [i.content_id, i.kind])); assert.deepEqual(k, { m1: 'delete', m2: 'restore' }); assert.equal(r.held.length, 6);
  assert.deepEqual(r.items.find(i => i.kind === 'restore').writes, []);
});
test('what was left for later stays open, also when only a few are left', () => {
  const r = run({ ...many(3), waiting: ['m1', 'm2'] }); assert.deepEqual([r.items.map(i => i.content_id), r.held], [['m3'], ['m1', 'm2']]);
});
test('back on both sides at once: they are a pair again, with the changes made meanwhile', () => {
  const i = one(run({ rows: reel({ title: 'New' }), pages: [pageOf(reel())], links: [linkOf(reel(), { state: 'trashed', trashed_by: 'schedule', trashed_at: EARLY, saved_rows: reel() })] }));
  assert.deepEqual([i.kind, i.notion, i.link.state, i.link.trashed_by, i.link.saved_rows], ['sync', { title: 'New' }, 'ok', null, null]);
});
test('Restore, or taken out of the Notion trash: the tasks come back, and so does the page', () => {
  const link = linkOf(reel(), { state: 'trashed', trashed_by: 'notion', trashed_at: EARLY, saved_rows: reel() }), other = row('z', { content_id: 'c9', stage: 'pre' });
  const a = one(run({ rows: [other], links: [link], restore: ['c1'] })); assert.deepEqual([a.kind, a.pageId, a.writes.map(t => t.id), a.link.state, a.link.saved_rows], ['restore', id(901), ['s1', 'e1', 'p1'], 'ok', null]);
  const b = one(run({ rows: [other], links: [link], pages: [pageOf(reel())] })); assert.deepEqual([b.kind, b.writes.map(t => t.id), b.link.state], ['putback', ['s1', 'e1', 'p1'], 'ok']);
  assert.deepEqual(run({ rows: [other], links: [{ ...link, trashed_at: '2026-12-22T09:59:40.000Z' }], pages: [pageOf(reel())] }).items, [], 'Notion may still show a page that was trashed a moment ago');
});
test('a run that broke off after the tasks were saved but before they were deleted goes on where it was', () => {
  assert.equal(one(run({ rows: [...reel(), row('z', { content_id: 'c9', stage: 'pre' })], links: [linkOf(reel(), { saved_rows: reel(), trashed_by: 'notion' })], ...gone('trash') })).kind, 'delete');
  const i = one(run({ rows: [row('z', { content_id: 'c9', stage: 'pre' })], links: [linkOf(reel(), { saved_rows: reel(), trashed_by: 'notion' })], ...gone('trash') })); assert.deepEqual([i.kind, i.link.state, i.link.trashed_by, i.link.saved_rows.length], ['note', 'trashed', 'notion', 3]);
});
test('a delete that got only halfway keeps the tasks that are gone already', () => {
  const l = linkOf(reel(), { saved_rows: reel(), trashed_by: 'notion' }), i = one(run({ rows: [reel({ title: 'newest' })[2], row('z', { content_id: 'c9', stage: 'pre' })], links: [l], ...gone('trash') }));
  assert.deepEqual([i.dels, i.link.saved_rows.map(x => [x.id, x.title === 'newest'])], [['p1'], [['s1', false], ['e1', false], ['p1', true]]]);
});
test('a page that could not be made last time is made now', () => {
  assert.equal(one(run({ rows: reel(), links: [{ content_id: 'c1', page_id: null, state: 'new', base: null, error: 'Notion had a problem' }] })).kind, 'create');
});
/* On 2026-12-23 five old contents were left out of the first pairing on purpose. Their links say so with a time far ahead: "asked for" in 2099. */
test('a content that was left out on purpose never gets a page; without its link it would', () => {
  const link = { content_id: 'c1', page_id: null, url: null, state: 'new', base: Y.baseOf(Y.scheduleSide(tasks(reel()), settings), { status: '', ticks: '' }, tasks(reel())), saved_rows: null, trashed_by: null, trashed_at: null, error: null, synced_at: '2099-01-01T00:00:00+00:00' };
  assert.equal(one(run({ rows: reel() })).kind, 'create'); for (const now of [NOW, '2031-12-22T10:00:00.000Z']) assert.deepEqual(everything({ rows: reel(), links: [link], now }).items, []);
});
test('which pages have to be asked for one by one', () => {
  const l = [linkOf(reel()), linkOf(reel(), { content_id: 'c2', page_id: id(902), state: 'lost' }), linkOf(reel(), { content_id: 'c3', page_id: id(903), state: 'trashed' }), linkOf(reel(), { content_id: 'c4', page_id: id(904) })];
  assert.deepEqual(Y.missing(l, [pageOf(reel(), {}, { id: id(904) })]), [id(901), id(902)]);
});

/* ---------- stopping ---------- */
test('it stops, and writes nothing, when what it reads cannot be right', () => {
  const stops = (o, re) => assert.throws(() => run(o), e => e instanceof Y.SyncStop && re.test(e.message), String(re));
  stops({ rows: [] }, /empty/i); stops({ rows: reel(), settings: null }, /settings/i); stops({ rows: reel(), links: [linkOf(reel())] }, /could not check/i);
  const less = { ...schema }; delete less.Batch; stops({ rows: reel(), schema: less }, /"Batch"/); stops({ rows: reel(), schema: { ...schema, Batch: { ...schema.Batch, type: 'rich_text' } } }, /"Batch"/);
  stops({ rows: reel(), schema: { ...schema, Batch: { ...schema.Batch, id: 'again' } }, props }, /"Batch"/); /* deleted and made again: every page would look cleared */
  stops({ rows: reel(), schema: { ...schema, Status: { ...schema.Status, status: { options: [{ name: 'Planning' }] } } } }, /"Status"/);
  stops({ rows: reel(), people: [], settings: { ...settings, specialistId: '' } }, /Specialist/);
});

/* ---------- people ---------- */
test('the people list: everyone a page names and every member, counted, without email addresses', () => {
  const pages = [page(1, { 'Shoot by': [[GUEST, 'Lemon Houzs']], 'Production Team': [[GUEST, 'Lemon Houzs'], [BOON, 'Boon']] }), page(2, { 'Edit by': [[BOON, 'Boon ']] })];
  const l = Y.peopleOf(pages, [{ id: YIWEN, name: 'yiwen', type: 'person', person: { email: 'x@y' } }, { id: id(99), name: 'Sync', type: 'bot' }]);
  assert.deepEqual(l, [{ id: YIWEN, name: 'yiwen', uses: 0 }, { id: BOON, name: 'Boon', uses: 2 }, { id: GUEST, name: 'Lemon Houzs', uses: 1 }]);
});

/* ---------- writing to Notion ---------- */
test('the values as Notion wants them', () => {
  const v = Y.toNotion({ title: 'T', post: W4, shootDate: '2026-12-31T15:00:00+08:00', editDate: '', shootBy: [YIWEN], project: compact(DC), status: 'Posted', format: 'Meta Reels', batch: '2026-12', others: '', scheduleId: 'c1' }, props);
  assert.deepEqual(v, { Topic: { title: [{ text: { content: 'T' } }] }, 'Posting Date': { date: { start: '2026-12-28', end: '2027-01-03' } }, 'Shoot Date': { date: { start: '2026-12-31T15:00:00+08:00' } }, 'Edit Date': { date: null },
    'Shoot by': { people: [{ id: YIWEN }] }, Project: { relation: [{ id: compact(DC) }] }, Status: { status: { name: 'Posted' } }, Format: { select: { name: 'Meta Reels' } }, Batch: { select: { name: '2026-12' } }, Others: { rich_text: [] }, 'Schedule ID': { rich_text: [{ text: { content: 'c1' } }] } });
});

/* ---------- twice ---------- */
/* Carries out a plan on copies of both sides, the way the function does. */
function carryOut(w, r) {
  r.items.forEach(i => {
    const rows = new Map(w.rows.map(x => [x.id, x])); i.writes.forEach(t => rows.set(t.id, SR.taskToRow(t, NOW))); i.dels.forEach(x => rows.delete(x)); w.rows = [...rows.values()];
    let p = w.pages.find(x => x.id === i.pageId); if (i.kind === 'create') { p = page(100 + w.pages.length, {}, { last_edited_time: NOW }); w.pages.push(p); i.link.page_id = p.id; }
    const raw = Y.toNotion(i.notion, props); if (p) Object.entries(raw).forEach(([name, v]) => { const t = TYPES[name], x = v[t]; p.properties[name][t] = t === 'title' || t === 'rich_text' ? x.map(y => ({ plain_text: y.text.content })) : t === 'date' ? x && { start: x.start, end: x.end || null } : x; });
    w.links = [...w.links.filter(l => l.content_id !== i.content_id), { ...(w.links.find(l => l.content_id === i.content_id) || {}), content_id: i.content_id, ...JSON.parse(JSON.stringify(i.link)) }];
  });
  return w;
}
test('after a sync there is nothing left to do, whatever was changed', () => {
  const both = { Topic: 'N', 'Posting Date': '2027-01-05/2027-01-20', 'Shoot Date': '2026-12-29/2026-12-30', 'Edit Date': '', 'Edit by': [BOON], 'Design by': [IZZUL], Status: 'Posted', Batch: 'x', Project: [P29] };
  const old = reel(), now = reel({ note: 'n', updated_at: LATER }); now[0].people = ['other:Ali', IZZUL]; const post = [row('q1', { content_id: 'c2', item: 'Post 1', title: '', post_date: '2026-12-24' }), row('q2', { content_id: 'c2', item: 'Post 1', title: '', stage: 'design', post_date: '2026-12-24' })];
  const w = carryOut({ rows: [...now, ...post], pages: [pageOf(old, both)], links: [linkOf(old)] }, run({ rows: [...now, ...post], pages: [pageOf(old, both)], links: [linkOf(old)] })); assert.equal(w.pages.length, 2);
  const again = run({ rows: w.rows, pages: w.pages, links: w.links }); quiet(again); carryOut(w, again); assert.deepEqual(run({ rows: w.rows, pages: w.pages, links: w.links }).items, []);
});
test('a content without a Posting stage: remembered once, again when it changes, and kept when it is deleted', () => {
  const rows = [...reel(), row('s9', { content_id: 'c9', stage: 'shoot', days: 1 })], kinds = r => r.items.map(i => [i.kind, i.content_id]), page1 = { pages: [pageOf(reel())], links: [linkOf(reel())] };
  const first = everything({ ...page1, rows }), i = first.items[0]; assert.deepEqual(kinds(first), [['remember', 'c9']]); assert.deepEqual([i.notion, i.writes, i.dels, i.log, i.link.state, i.link.base.rows.map(r => r.id)], [{}, [], [], [], 'ok', ['s9']]);
  const kept = { content_id: 'c9', page_id: null, saved_rows: null, trashed_by: null, trashed_at: null, ...JSON.parse(JSON.stringify(i.link)) }, withKept = o => ({ ...page1, links: [linkOf(reel()), { ...kept, ...o }], rows });
  assert.deepEqual(kinds(everything(withKept())), []); assert.deepEqual(kinds(everything({ ...withKept(), rows: rows.map(r => r.id === 's9' ? { ...r, note: 'x' } : r) })), [['remember', 'c9']]);
  const gone = everything({ ...withKept(), rows: reel() }).items[0]; assert.deepEqual([gone.kind, gone.link.state, gone.link.trashed_by, gone.link.saved_rows.map(r => r.id)], ['remember', 'trashed', 'schedule', ['s9']]);
  const bin = withKept(gone.link); assert.deepEqual(kinds(everything({ ...bin, rows: reel() })), [], 'and then it is quiet'); assert.deepEqual(kinds(everything(bin)), [['remember', 'c9']], 'back here: a live one again');
});
/* What a template puts on a page. */
const TPL = 'Mth - Reels - Topic', templateOf = (name, o = {}) => ({ id: 't', name, page: page(50, { Topic: name, Status: 'Planning', ...o }) });
test('a content that really is called like the template: taking back Posted in Notion still counts', () => {
  const rows = reel({ title: TPL, done: true, done_at: EARLY, shot: true, shot_at: EARLY }), i = one(run({ rows, links: [linkOf(rows)], templates: { reels: templateOf(TPL) }, pages: [pageOf(rows, { Status: 'Producing' }, { last_edited_time: LATER })] }));
  assert.equal(i.writes.find(t => t.stage === 'post').done, false);
});
test('the template of another type was laid over the page: nothing of it is taken over', () => {
  const rows = reel({ post_date: '2026-12-30' }), post = templateOf('Mth - Post - Topic', { 'Posting Date': '2027-01-06' });
  const i = one(run({ rows, links: [linkOf(rows)], templates: { post, reels: templateOf(TPL) }, pages: [pageOf(rows, { Topic: 'Mth - Post - Topic', 'Posting Date': '2027-01-06' }, { last_edited_time: LATER })] }));
  assert.deepEqual(i.writes, []); assert.deepEqual([i.notion.title, i.notion.post], [rows[0].title, '2026-12-30']);
});
test('deleted without a page, back as a whole with a Posting stage: it gets its page, and nothing is left to bring back', () => {
  const rows = reel(), i = one(run({ rows, links: [{ content_id: 'c1', page_id: null, state: 'trashed', trashed_by: 'schedule', trashed_at: EARLY, base: null, error: null, saved_rows: rows.slice(0, 2) }] }));
  assert.deepEqual([i.kind, i.link.state, i.link.saved_rows, i.link.trashed_at], ['create', 'new', null, null]);
});

/* ---------- until when the footage is handed over ---------- */
const DUE = { id: 'a%3A1', name: 'Assets Date', type: 'date' }, withDue = { ...schema, 'Assets Date': DUE }, FRI = '2026-12-25';
/* Filmed in W3, edited in W4: due on Friday of W3. */
const film = (o = {}) => [row('s1', { stage: 'shoot', days: 1, work_date: '2026-12-24', ...o }), row('e1', { stage: 'edit', days: 2, week: 4 }), row('p1', { week: 4 })];
const onPage = (rows, a) => { const p = pageOf(rows); p.properties['Assets Date'] = { ...DUE, date: day(a) }; return p; };
/* As the last sync left it, then rows changed here, or a in Notion. */
const hand = ({ before = film(), rows = before, a }) => run({ schema: withDue, rows, pages: [onPage(before, a === undefined ? Y.scheduleSide(tasks(before), settings).assetsDate : a)], links: [linkOf(before, {}, true)] });
test('the hand-over day is the planned one, by hand or worked out; ticking does not write over it', () => {
  const s = l => Y.scheduleSide(tasks(l), settings).assetsDate; assert.equal(s(film()), FRI); assert.equal(s(film({ asset_date: '2026-12-29' })), '2026-12-29'); assert.equal(s([film()[2]]), '');
  assert.equal(s(film({ shot: true, done: true, done_at: '2026-12-28T04:00:00Z' })), FRI); assert.deepEqual(one(hand({ rows: film({ shot: true, done: true, done_at: '2026-12-28T04:00:00Z', updated_at: LATER }) })).notion, { status: 'Producing' });
});
test('without the field in Notion everything goes on as before, also when it is taken away', () => {
  assert.equal(Y.resolveProps(schema).assetsDate, undefined); assert.equal(Y.resolveProps(schema, Y.resolveProps(withDue)).assetsDate, undefined); assert.equal(Y.resolveProps(withDue, props).assetsDate.name, 'Assets Date'); quiet(sync({ before: film() }));
  const w = run({ rows: film({ asset_date: FRI }), pages: [pageOf(film())], links: [linkOf(film())] }); quiet(w); w.items.forEach(i => assert.equal('assetsDate' in i.link.base, false)); assert.throws(() => Y.resolveProps({ ...schema, 'Assets Date': { ...DUE, type: 'rich_text' } }), Y.SyncStop);
});
test('the first time the field is there it is filled in, and nothing is taken from an empty one', () => {
  const i = one(run({ schema: withDue, rows: film(), pages: [onPage(film(), '')], links: [linkOf(film())] })); assert.deepEqual(i.notion, { assetsDate: FRI }); assert.deepEqual(i.writes, []);
});
test('planned anew here or in Notion, and back to automatic', () => {
  assert.deepEqual(one(hand({ rows: film({ asset_date: '2026-12-26', updated_at: LATER }) })).notion, { assetsDate: '2026-12-26' }); assert.equal(put(hand({ a: '2026-12-29' }), 's1').assetDate, '2026-12-29');
  const i = one(hand({ before: film({ asset_date: '2026-12-29' }), a: '' })); assert.equal(i.writes[0].assetDate, ''); assert.deepEqual(i.notion, { assetsDate: FRI });
  quiet(run({ schema: withDue, rows: [film()[2]], pages: [onPage([film()[2]], FRI)], links: [linkOf([film()[2]], {}, true)] }));
});
test('a new page gets it, and after a sync nothing is left to do', () => {
  const c = one(run({ schema: withDue, rows: film() })); assert.deepEqual([c.kind, c.notion.assetsDate], ['create', FRI]); quiet(hand({})); quiet(hand({ before: film({ asset_date: '2026-12-26' }) }));
  assert.deepEqual(Y.toNotion({ assetsDate: FRI }, Y.resolveProps(withDue)), { 'Assets Date': { date: { start: FRI } } });
});

/* ---------- the PIC of a content, in a people field "PIC" that a calendar may or may not have ---------- */
const OWN = { id: 'f%3Aown', name: 'PIC', type: 'people' }, schemaO = { ...schema, PIC: OWN };
const pageO = (rows, owner, o = {}, meta = {}) => { const p = pageOf(rows, o, meta); p.properties.PIC = { id: OWN.id, type: 'people', people: (owner || []).map(person) }; return p; };
const linkO = (rows, o = {}) => { const st = Y.scheduleSide(tasks(rows), settings); delete st.assetsDate; return { ...linkOf(rows), base: Y.baseOf(st, { status: st.status, ticks: st.status }, tasks(rows)), ...o }; };
const syncO = ({ before = reel(), rows = before, owner, notion = {}, meta = {}, link, ...o }) => run({ rows, pages: [pageO(before, owner, notion, meta)], links: [link || linkO(before)], schema: schemaO, ...o });
test('a calendar without the field PIC is synced as before, and says nothing about one', () => {
  assert.equal(Y.resolveProps(schema).owner, undefined); assert.deepEqual(Y.resolveProps(schemaO).owner, OWN); quiet(sync({ before: reel({ lead: BOON }) }));
});
test('the PIC here is written into an empty field; a content without one is the Specialist\'s', () => {
  assert.deepEqual(one(syncO({ before: reel({ lead: BOON }), owner: [], link: linkOf(reel({ lead: BOON })) })).notion, { owner: [BOON] });
  assert.deepEqual(one(syncO({ owner: [], link: linkOf(reel()) })).notion, { owner: [YIWEN] });
});
test('both sides say the same PIC: nothing to do', () => { quiet(syncO({ before: reel({ lead: BOON }), owner: [BOON] })); });
test('another PIC chosen in Notion takes the open cards; a card that is done keeps the name it was done under', () => {
  const before = [row('s1', { stage: 'shoot', days: 1, lead: YIWEN, shot: true, shot_at: EARLY }), row('e1', { stage: 'edit', days: 2, lead: YIWEN }), row('p1', { week: 4, lead: YIWEN })];
  const i = one(syncO({ before, owner: [BOON], link: linkO(before), notion: {}, meta: { last_edited_time: LATER } }));
  assert.deepEqual(i.writes.map(t => [t.id, t.lead]).sort(), [['e1', BOON], ['p1', BOON]]); assert.deepEqual(i.took, ['owner']); assert.equal(i.notion.owner, undefined); assert.deepEqual(i.link.base.owner, [BOON]);
});
test('the field emptied in Notion does not take the PIC away: the name goes back', () => {
  const i = one(syncO({ before: reel({ lead: BOON }), owner: [], link: linkO(reel({ lead: BOON })), meta: { last_edited_time: LATER } })); assert.deepEqual(i.writes, []); assert.deepEqual(i.notion, { owner: [BOON] });
});
test('a content that is all done keeps its PIC, and Notion gets the name back', () => {
  const done = { done: true, done_at: EARLY, lead: YIWEN }, before = [row('e1', { stage: 'edit', days: 2, ...done }), row('p1', { week: 4, ...done })];
  const i = one(syncO({ before, owner: [BOON], link: linkO(before), meta: { last_edited_time: LATER } })); assert.deepEqual(i.writes, []); assert.deepEqual(i.notion, { owner: [YIWEN] });
});
test('of two names in the field the first one is the PIC', () => {
  const i = one(syncO({ before: reel({ lead: YIWEN }), owner: [IZZUL, BOON], link: linkO(reel({ lead: YIWEN })), meta: { last_edited_time: LATER } })); assert.deepEqual([...new Set(i.writes.map(t => t.lead))], [IZZUL]);
});
test('"Shoot by" naming the PIC of the content means the PIC does it, whoever the Specialist is', () => {
  const before = [row('s1', { stage: 'shoot', days: 0, lead: BOON, owner: 'outsource', people: [IZZUL] }), row('p1', { week: 4, lead: BOON })];
  const t = put(syncO({ before, owner: [BOON], link: linkO(before), notion: { 'Shoot by': [BOON] }, meta: { last_edited_time: LATER } }), 's1'); assert.deepEqual([t.owner, t.people, SR.whoKeys(t, YIWEN)], ['personal', [], [BOON]]);
});
test('a page made in Notion belongs to the name in PIC, else to whoever made the page if the sync knows them, else to nobody yet', () => {
  const withOwner = (owner, o = {}) => { const p = page(5, { Topic: 'Sofa tour', 'Posting Date': '2027-01-06', Project: [DC], Format: 'Meta Reels' }, { ...FRESH, ...o }); p.properties.PIC = { id: OWN.id, type: 'people', people: (owner || []).map(person) }; return run({ rows: [row('z', { content_id: 'c9', stage: 'pre' })], since: SINCE, pages: [p], schema: schemaO, people: [{ id: YIWEN, name: 'yiwen', uses: 3 }, { id: BOON, name: 'boon', uses: 1 }] }); };
  const leads = r => [...new Set(one(r).writes.map(t => t.lead))];
  assert.deepEqual(leads(withOwner([IZZUL], { created_by: { object: 'user', id: BOON } })), [IZZUL]); const a = one(withOwner([], { created_by: { object: 'user', id: BOON } })); assert.deepEqual([...new Set(a.writes.map(t => t.lead))], [BOON]); assert.deepEqual(a.notion.owner, [BOON]);
  assert.deepEqual(leads(withOwner([], { created_by: { object: 'user', id: GUEST } })), ['']); assert.deepEqual(leads(withOwner([])), ['']);
  const plain = one(made({}, { created_by: { object: 'user', id: YIWEN } })); assert.deepEqual([...new Set(plain.writes.map(t => t.lead))], [YIWEN], 'also in a calendar that has no field PIC'); assert.equal(plain.notion.owner, undefined);
});
test('a field called PIC that holds something else than people is none of our business; one that was ours and changed its type stops the sync', () => {
  const other = { ...schema, PIC: { ...OWN, type: 'select' } }; assert.equal(Y.resolveProps(other).owner, undefined); assert.throws(() => Y.resolveProps(other, Y.resolveProps(schemaO)), /changed to another type/);
});

/* ---------- found by the review of release 1 ---------- */
test('a stage that Notion adds to a content belongs to the PIC of that content, and the PIC does not change hands', () => {
  const before = [row('s1', { stage: 'shoot', days: 1, lead: BOON }), row('e1', { stage: 'edit', days: 2, lead: BOON })];
  const i = one(syncO({ before, owner: [BOON], link: linkO(before), notion: { 'Posting Date': '2027-01-06' }, meta: { last_edited_time: LATER } })), post = i.writes.find(t => t.stage === 'post');
  assert.ok(post, 'the posting card is made'); assert.equal(post.lead, BOON); assert.equal(i.notion.owner, undefined); assert.deepEqual(i.link.base.owner, [BOON]);
  const done = [row('s1', { stage: 'shoot', days: 1, lead: BOON, shot: true, shot_at: EARLY, done: true, done_at: EARLY }), row('p1', { week: 4, lead: BOON })];
  const e = one(syncO({ before: done, owner: [BOON], link: linkO(done), notion: { 'Edit by': [BOON], 'Edit Date': '2026-12-23' }, meta: { last_edited_time: LATER } })).writes.find(t => t.stage === 'edit'); assert.deepEqual([e.lead, e.owner, e.people], [BOON, 'personal', []]);
});
test('the first time the sync sees the field PIC, a name somebody put there counts, whichever side was touched last', () => {
  const before = reel({ lead: YIWEN }), i = one(syncO({ before, owner: [BOON], link: linkOf(before) })); assert.deepEqual([...new Set(i.writes.map(t => t.lead))], [BOON]); assert.equal(i.notion.owner, undefined);
  const done = { done: true, done_at: EARLY, lead: YIWEN }, old = [row('e1', { stage: 'edit', days: 2, ...done }), row('p1', { week: 4, ...done })];
  assert.deepEqual(one(syncO({ before: old, owner: [BOON], link: linkOf(old) })).notion, { owner: [YIWEN] }, 'a content that is all done keeps the name it was done under');
});

test('the first time the names go into the field PIC, Notion tells nobody; a PIC changed later is told as usual', () => {
  const first = one(syncO({ before: reel({ lead: BOON }), owner: [], link: linkOf(reel({ lead: BOON })) })); assert.deepEqual([first.notion.owner, first.silent], [[BOON], true]);
  const before = reel({ lead: YIWEN }), later = one(syncO({ before, rows: reel({ lead: BOON, updated_at: LATER }), owner: [YIWEN], link: linkO(before) })); assert.deepEqual([later.notion.owner, !!later.silent], [[BOON], false]);
  assert.equal(!!one(sync({ notion: { Topic: 'Another name' }, meta: { last_edited_time: LATER } })).silent, false);
  assert.match(read('../supabase/functions/notion-sync/run.js'), /notion\.updatePage\(i\.pageId, fields, i\.silent\)/);
});

/* ---------- a step of several days ---------- */
const dated = (o = {}) => reel().map(r => r.id === 'e1' ? { ...r, work_date: '2026-12-22', ...o } : r), editOf = r => { const t = put(r, 'e1'); return [t.workDate, SR.endOf(t), t.month, t.week]; };
test('a range on a step stands in Notion as a range, and the same one there is no change', () => {
  assert.equal(Y.scheduleSide(tasks(dated({ work_span: 2 })), settings).editDate, '2026-12-22/2026-12-24'); quiet(sync({ before: dated({ work_span: 2 }) }));
  assert.deepEqual(one(sync({ before: dated(), rows: dated({ work_span: 2, updated_at: LATER }) })).notion, { editDate: '2026-12-22/2026-12-24' }); assert.deepEqual(one(sync({ before: dated({ work_span: 2 }), rows: dated({ updated_at: LATER }) })).notion, { editDate: '2026-12-22' }, 'the end taken away');
});
test('a range chosen in Notion comes over whole: short, long, over two months; one day again takes the end away', () => {
  const to = v => editOf(sync({ before: dated(), notion: { 'Edit Date': v } })); assert.deepEqual(to('2026-12-23/2026-12-25'), ['2026-12-23', '2026-12-25', '2026-12', 3]); assert.deepEqual(to('2026-12-30/2027-01-12'), ['2026-12-30', '2027-01-12', '2026-12', 4]);
  assert.deepEqual(editOf(sync({ before: dated({ work_span: 4 }), notion: { 'Edit Date': '2026-12-23' } })), ['2026-12-23', '2026-12-23', '2026-12', 3]); const w = put(sync({ before: reel(), notion: { 'Edit Date': '2026-12-23/2026-12-25' } }), 'e1'); assert.equal(SR.endOf(w), '2026-12-25', 'also on a step that only had a week');
});
test('Monday to Sunday is a week and not seven days: a step that only has a week stays so', () => {
  quiet(sync({})); const t = put(sync({ before: dated({ work_span: 2 }), notion: { 'Edit Date': W4 } }), 'e1'); assert.deepEqual([t.workDate, t.span, t.week], ['', undefined, 4]);
  quiet(sync({ before: dated({ work_date: '2026-12-21', work_span: 6 }) }));
});
test('the bar of a whole week is dragged a few days in Notion\'s calendar: another week, tidied there; a real range that is moved stays what it is', () => {
  const r = sync({ notion: { 'Edit Date': '2026-12-30/2027-01-05' } }), t = put(r, 'e1'); assert.deepEqual([t.workDate, t.month, t.week], ['', '2026-12', 4]); assert.deepEqual(one(r).notion, { editDate: W4 }); assert.deepEqual(editOf(sync({ before: dated({ work_span: 6 }), notion: { 'Edit Date': '2026-12-30/2027-01-05' } })), ['2026-12-30', '2027-01-05', '2026-12', 4]);
});
test('Posting Date stays one day: a range there means its first day, as before', () => { const r = sync({ before: reel({ post_date: '2026-12-29' }), notion: { 'Posting Date': '2026-12-30/2027-01-01' } }); assert.equal(put(r, 'p1').date, '2026-12-30'); });
test('two shoots of one content, moved in Notion as one bar: both go along by as many days', () => {
  const two = [row('s1', { stage: 'shoot', days: 1, work_date: '2026-12-22' }), row('s2', { stage: 'shoot', days: 1, work_date: '2026-12-24' }), row('p1', { week: 4 })], r = sync({ before: two, notion: { 'Shoot Date': '2026-12-23/2026-12-25' } }); assert.deepEqual([put(r, 's1').workDate, put(r, 's2').workDate], ['2026-12-23', '2026-12-25']); assert.deepEqual(one(r).notion, {});
  const weeks = [row('e1', { stage: 'edit' }), row('e2', { stage: 'edit', week: 4 }), row('p1', { week: 4 })], w = sync({ before: weeks, notion: { 'Edit Date': '2026-12-28/2027-01-10' } }); assert.deepEqual([put(w, 'e1'), put(w, 'e2')].map(t => [t.workDate, t.month, t.week]), [['', '2026-12', 4], ['', '2027-01', 1]]);
  const z = sync({ before: two, notion: { 'Shoot Date': '2026-12-23' } }); assert.deepEqual([put(z, 's1').workDate, put(z, 's2').workDate], ['2026-12-23', '2026-12-23']);
});
test('a page made in Notion with a range on a step brings it along', () => {
  const p = page(5, { Topic: 'New', 'Posting Date': '2027-01-08', Project: [DC], Format: 'Meta Reels', 'Edit Date': '2026-12-29/2026-12-31', 'Shoot Date': W3 }, { created_time: '2026-12-21T00:00:00.000Z' }), r = run({ rows: reel(), pages: [pageOf(reel()), p], links: [linkOf(reel())], since: '2026-12-20T00:00:00.000Z' }), l = r.items.find(i => i.kind === 'import').writes; const e = l.find(t => t.stage === 'edit'), s = l.find(t => t.stage === 'shoot'); assert.deepEqual([e.workDate, SR.endOf(e), s.workDate, s.week], ['2026-12-29', '2026-12-31', '', 3]);
});

test('two cards of one stage, and a range is typed in Notion that is not just moved: both get its first day, and what was typed stays there', () => {
  const two = [row('e1', { stage: 'edit', week: 4, work_date: '2026-12-29' }), row('e2', { stage: 'edit', week: 4, work_date: '2026-12-31' }), row('p1', { week: 4 })], r = sync({ before: two, notion: { 'Edit Date': '2026-12-28/2026-12-31' } }); assert.deepEqual([put(r, 'e1').workDate, put(r, 'e2').workDate], ['2026-12-28', '2026-12-28']); assert.deepEqual(one(r).notion, {});
  const now = two.map(t => t.stage === 'edit' ? { ...t, work_date: '2026-12-28' } : t); quiet(sync({ before: now, notion: { 'Edit Date': '2026-12-28/2026-12-31' } }));
});

test('the picture of a person comes along as Notion has it, and only a real web address', () => {
  const l = Y.peopleOf([], [{ id: YIWEN, name: 'yiwen', type: 'person', avatar_url: 'https://pics.example/y.png' }, { id: BOON, name: 'Boon', type: 'person', avatar_url: null }, { id: IZZUL, name: 'Izzul', type: 'person', avatar_url: 'javascript:alert(1)' }]); assert.deepEqual(l.map(p => p.avatar), ['https://pics.example/y.png', undefined, undefined]);
});

/* ---------- filmed once more ---------- */
const twice = (o = {}) => [row('s1', { stage: 'shoot', days: 1, work_date: '2026-12-22', shot: true, shot_at: EARLY }), row('s2', { stage: 'shoot', week: 4, days: 1, work_date: '2026-12-30', ...o }), row('p1', { week: 4 })];
test('filmed once, and again another day: Notion shows the shoot that is still to come, not a bar over the days between', () => {
  assert.equal(Y.scheduleSide(tasks(twice()), settings).shootDate, '2026-12-30'); assert.equal(Y.scheduleSide(tasks(twice({ shot: true, shot_at: LATER })), settings).shootDate, '2026-12-30', 'both filmed: the last one');
});
test('its day is changed in Notion: only the shoot that is still open moves, what was filmed stays as it was', () => {
  const r = sync({ before: twice(), notion: { 'Shoot Date': '2026-12-31' } }); assert.equal(put(r, 's2').workDate, '2026-12-31'); assert.throws(() => put(r, 's1'));
  const w = sync({ before: twice(), notion: { 'Shoot by': [BOON] } }); assert.deepEqual(put(w, 's2').people, [BOON]); assert.throws(() => put(w, 's1'));
});
