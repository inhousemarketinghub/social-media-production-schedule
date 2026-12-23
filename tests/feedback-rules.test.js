process.env.TZ = 'Asia/Kuala_Lumpur';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/feedback-rules.js');

test('limits and labels match the spec', () => {
  assert.equal(R.MAX_FILES, 5); assert.equal(R.MAX_FILE_BYTES, 52428800);
  assert.equal(R.MAX_MESSAGE, 5000); assert.equal(R.BUCKET, 'sm-feedback');
  assert.deepEqual(R.STATUSES, ['new', 'in_progress', 'done', 'wont_do']);
  assert.deepEqual(R.STATUS_LABEL, { new: 'New', in_progress: 'In progress', done: 'Done', wont_do: "Won't do" });
  assert.deepEqual(R.KIND_LABEL, { bug: 'Bug', idea: 'Feature idea' });
});

test('safeKey keeps storage paths to plain characters', () => {
  assert.equal(R.safeKey('截图 1.png'), '1.png');
  assert.equal(R.safeKey('截图.png'), 'file.png');
  assert.equal(R.safeKey('My shot (2).MOV'), 'My_shot_2.MOV');
  assert.equal(R.safeKey('../../etc/passwd'), 'passwd');
  assert.equal(R.safeKey('a\\b\\c.txt'), 'c.txt');
  assert.equal(R.safeKey('x'.repeat(200) + '.png'), 'x'.repeat(90) + '.png');
  assert.equal(R.safeKey(''), 'file');
  assert.equal(R.uploadPath('u-1', 'r-2', '截图 1.png'), 'u-1/r-2/1.png');
});

test('pickFiles allows 5 files of up to 50 MB', () => {
  const f = (name, size) => ({ name, size });
  let r = R.pickFiles([f('a', 1), f('b', 1), f('c', 1), f('d', 1)], [f('e', 1), f('g', 1)]);
  assert.deepEqual(r.files.map(x => x.name), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(r.errors, ['Up to 5 files.']);
  r = R.pickFiles([], [f('big.mov', 52428801), f('ok.mov', 52428800)]);
  assert.deepEqual(r.files.map(x => x.name), ['ok.mov']);
  assert.deepEqual(r.errors, ['big.mov is larger than 50 MB.']);
});

test('checkMessage', () => {
  assert.equal(R.checkMessage('   '), 'Please write a few words first.');
  assert.equal(R.checkMessage('x'.repeat(5001)), 'Up to 5000 characters.');
  assert.equal(R.checkMessage('  ' + 'x'.repeat(5000) + '  '), null);
});

test('contextLabel records where it was sent from', () => {
  assert.equal(R.contextLabel({ view: 'schedule', sub: 'week', tplSub: 'matrix', month: '2026-12' }), 'Schedule · To-do · Dec 2026');
  assert.equal(R.contextLabel({ view: 'schedule', sub: 'cal', tplSub: 'week', month: '2026-12' }), 'Schedule · Calendar · Dec 2026');
  assert.equal(R.contextLabel({ view: 'schedule', sub: 'capacity', tplSub: 'week', month: '2027-01' }), 'Schedule · Workload · Jan 2027');
  assert.equal(R.contextLabel({ view: 'template', sub: 'week', tplSub: 'matrix', month: '2026-12' }), 'Template · Board');
});

test('small formatters', () => {
  assert.equal(R.pastedName('image/png', new Date(2026, 11, 21, 8, 14, 5)), 'screenshot-20261221-081405.png');
  assert.equal(R.pastedName('image/jpeg', new Date(2026, 0, 2, 23, 0, 0)), 'screenshot-20260102-230000.jpg');
  assert.deepEqual(R.countByStatus([{ status: 'new' }, { status: 'new' }, { status: 'done' }]), { all: 3, new: 2, in_progress: 0, done: 1, wont_do: 0 });
  assert.equal(R.sizeText(100), '1 KB'); assert.equal(R.sizeText(1536), '2 KB'); assert.equal(R.sizeText(1572864), '1.5 MB');
  assert.equal(R.whenText('2026-12-21T00:14:00Z'), '21-12-2026 · 8:14 am');
});

const item = {
  id: 'i1', created_at: '2026-12-21T00:14:00Z', submitted_by: 'yiwen@x.com', page: 'Schedule · By week · Dec 2026',
  kind: 'bug', message: '<script>x</script>\nline 2', status: 'in_progress',
  files: [
    { name: '截图 1.png', type: 'image/png', size: 2048, url: 'https://s/1' },
    { name: 'clip.mp4', type: 'video/mp4', size: 1048576, url: 'https://s/2' },
    { name: 'brief.pdf', type: 'application/pdf', size: 4096, url: 'https://s/3' },
  ],
};

test('itemHtml for admin shows who sent it and a status picker', () => {
  const h = R.itemHtml(item, { admin: true });
  assert.ok(h.includes('yiwen@x.com'));
  assert.match(h, /<select[^>]*data-fb-status="i1"/);
  assert.match(h, /<option value="in_progress" selected>/);
  for (const s of ['New', 'In progress', 'Done', 'Won&#39;t do']) assert.ok(h.includes(s));
  assert.ok(h.includes('&lt;script&gt;x&lt;/script&gt;')); assert.ok(!h.includes('<script>'));
  assert.match(h, /<img[^>]*src="https:\/\/s\/1"/);
  assert.match(h, /<video[^>]*src="https:\/\/s\/2"/);
  assert.match(h, /href="https:\/\/s\/3"[^>]*>[\s\S]*brief\.pdf[\s\S]*4 KB/);
  assert.ok(h.includes('Sent from: Schedule · By week · Dec 2026'));
  assert.ok(h.includes('Bug'));
});

test('itemHtml for everyone else hides the email and the picker', () => {
  const h = R.itemHtml(item, { admin: false });
  assert.ok(!h.includes('yiwen@x.com')); assert.ok(!h.includes('<select')); assert.ok(h.includes('In progress'));
});

test('a file without a link shows its name only', () => {
  const h = R.itemHtml({ ...item, files: [{ name: 'gone.png', type: 'image/png', size: 10, url: null }] }, { admin: false });
  assert.ok(h.includes('gone.png')); assert.ok(!h.includes('<img')); assert.ok(!h.includes('href='));
});

test('listHtml filters, counts and has an empty state', () => {
  const items = [{ ...item, id: 'a', status: 'new' }, { ...item, id: 'b', status: 'done' }];
  const h = R.listHtml(items, { admin: true, filter: 'done' });
  assert.ok(h.includes('All submissions'));
  assert.ok(h.includes('data-fb-status="b"')); assert.ok(!h.includes('data-fb-status="a"'));
  assert.match(h, /data-fb-filter="new"[^>]*>New <b>1<\/b>/);
  assert.match(h, /data-fb-filter="done" class="on"/);
  const empty = R.listHtml([], { admin: false, filter: 'all' });
  assert.ok(empty.includes('What you sent')); assert.ok(empty.includes('Nothing yet.'));
});

test('shortName keeps file names within 200 characters and keeps the extension', () => {
  const s = R.shortName('a'.repeat(250) + '.pdf');
  assert.equal(Array.from(s).length, 200); assert.ok(s.endsWith('.pdf'));
  assert.equal(R.shortName('截图 1.png'), '截图 1.png');
  const e = R.shortName('😀'.repeat(210) + '.png');
  assert.equal(Array.from(e).length, 200); assert.ok(e.endsWith('.png'));
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(e), 'no half emoji left at the cut');
});

function fakeIo(over) {
  let n = 0;
  const io = { uid: 'u1', page: 'Schedule · By week · Dec 2026', uploads: [], inserts: [], newId: () => 'id' + (++n), progress: () => {},
    upload: async (path, file, type) => { io.uploads.push({ path, name: file.name, type }); return { error: null }; },
    insert: async row => { io.inserts.push(row); return { error: null }; } };
  return Object.assign(io, over);
}

test('submit sends what the draft held when Send was pressed', async () => {
  const draft = { kind: 'bug', message: '  see files  ', files: [{ name: 'a.png', type: 'image/png', size: 3 }, { name: 'b.png', type: '', size: 4 }] };
  let release; const gate = new Promise(r => { release = r; });
  const io = fakeIo();
  io.upload = async (path, file, type) => { io.uploads.push({ path, name: file.name, type }); if (io.uploads.length === 1) await gate; return { error: null }; };
  const p = R.submit(draft, io);
  draft.files.splice(0, 1); draft.message = ''; draft.kind = 'idea';
  release();
  const r = await p;
  assert.equal(r.ok, true);
  assert.deepEqual(io.uploads.map(u => u.name), ['a.png', 'b.png']);
  assert.equal(io.inserts.length, 1);
  assert.equal(io.inserts[0].kind, 'bug'); assert.equal(io.inserts[0].message, 'see files'); assert.equal(io.inserts[0].page, 'Schedule · By week · Dec 2026');
  assert.deepEqual(io.inserts[0].attachments, [
    { path: 'u1/id1/a.png', name: 'a.png', type: 'image/png', size: 3 },
    { path: 'u1/id2/b.png', name: 'b.png', type: 'application/octet-stream', size: 4 },
  ]);
});

test('submit saves nothing when an upload fails or throws', async () => {
  const files = [{ name: 'a.png', type: 'image/png', size: 1 }, { name: 'b.png', type: 'image/png', size: 1 }];
  let io = fakeIo({ upload: async (path) => (path.includes('id2') ? { error: { message: 'x' } } : { error: null }) });
  assert.equal((await R.submit({ kind: 'bug', message: 'm', files }, io)).ok, false);
  assert.equal(io.inserts.length, 0);
  io = fakeIo({ upload: async () => { throw new Error('offline'); } });
  assert.equal((await R.submit({ kind: 'bug', message: 'm', files }, io)).ok, false);
  assert.equal(io.inserts.length, 0);
});

test('submit records a long file name within the database limit', async () => {
  const io = fakeIo();
  await R.submit({ kind: 'bug', message: 'm', files: [{ name: 'a'.repeat(250) + '.pdf', type: 'application/pdf', size: 1 }] }, io);
  assert.equal(Array.from(io.inserts[0].attachments[0].name).length, 200);
  assert.equal(io.inserts[0].attachments[0].path, 'u1/id1/' + 'a'.repeat(90) + '.pdf');
});
