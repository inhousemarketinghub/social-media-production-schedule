/* The festivals and the temper of the buddies: which day is which, that every one is a single thing that moves, who wears what, and when somebody has had enough. */
const test = require('node:test'), assert = require('node:assert/strict'), FE = require('../js/festival.js'), LR = require('../js/look-rules.js'), BR = require('../js/buddy-rules.js'), BM = require('../js/buddy-moods.js'), BW = require('../js/buddy-wear.js'), LINES = require('../js/buddy-lines.js');
const on = s => { const [y, m, d] = s.split('-').map(Number), f = FE.festivalOn(new Date(y, m - 1, d, 12)); return f && [f.id, f.hello]; };

test('dressed from some days before, said on the day itself, and over the day after', () => {
  assert.deepEqual(['2026-12-14', '2026-12-15', '2026-12-25', '2026-12-26', '2026-12-27'].map(on), [null, ['christmas', false], ['christmas', true], ['christmas', true], null]);
  assert.deepEqual(['2026-12-31', '2027-01-01', '2027-01-04'].map(on), [['newyear', false], ['newyear', true], null]);
});
test('those that move from year to year, and two at once', () => {
  assert.deepEqual(['2027-02-06', '2030-02-03', '2027-02-14', '2027-02-15'].map(on), [['cny', true], ['cny', true], ['valentine', true], ['cny', false]]);
  assert.deepEqual(['2027-03-10', '2027-05-16', '2027-06-09', '2027-09-15', '2027-10-28', '2027-08-31', '2027-09-16'].map(d => on(d)[0]), ['raya', 'raya', 'dragonboat', 'midautumn', 'deepavali', 'merdeka', 'merdeka']); assert.equal(on('2027-07-07'), null);
});
test('every festival has one thing that moves, for day and night: a single kind, snow alone at Christmas, and large ones are few', () => {
  const S = require('../js/scenery.js').SCENES; assert.deepEqual(Object.keys(S).sort(), [...FE.FESTS].sort());
  for (const f of FE.FESTS) { const l = S[f].air; assert.ok(l.length || S[f].solo, f); if (f !== 'christmas') assert.ok(new Set(l.map(d => d.kind)).size <= 1, f); for (const d of l) { assert.ok(d.ink.length === 2 && d.ink.every(i => i.length && i.every(c => /^#[0-9A-F]{6}$/.test(c))), f); if (d.size[1] > 12) assert.ok(d.n <= 8, `${f} ${d.kind}`); } }
  assert.ok(S.christmas.air.every(d => d.kind === 'dot' || d.kind === 'crystal'));
});
test('out of respect a pig and a dog wear nothing for Raya; everybody wears everything else', () => {
  assert.deepEqual([BW.wears('pig', 'raya'), BW.wears('dog', 'raya'), BW.wears('ox', 'raya'), BW.wears('pig', 'cny'), BW.wears('dog', null)], [null, null, 'raya', 'cny', null]);
});

const many = (n, gap, t = BR.EVEN, at = 1e12) => { const out = []; for (let i = 0; i < n; i++) { const r = BR.poked(t, at + i * gap); t = r.t; out.push(r.what); } return { out, t, now: at + (n - 1) * gap }; };
test('poked now and then it likes that; in a row it is cross, then it blows up, then it sulks, but not without end', () => {
  assert.deepEqual([...new Set(many(40, 1500).out)], ['poke']); const a = many(14, 150); assert.deepEqual(a.out, [...Array(5).fill('poke'), 'cross', ...Array(5).fill('grr'), 'mad', 'hmph', 'hmph']);
  const b = many(12, 150); assert.equal(BR.poked(b.t, b.now + 3000).what, 'sulk'); let t = b.t, now = b.now, last = ''; for (; last !== 'poke' && now < b.now + 120000; now += 400) { const r = BR.poked(t, now); t = r.t; last = r.what; } assert.ok(now - b.now <= 31000);
});
test('the words for it are there in both languages, short, and nobody says what somebody else says', () => {
  const letters = s => [...s].filter(c => /[\p{L}\p{N}]/u.test(c)).length, seen = new Set(BR.KINDS.flatMap(k => BR.EVENTS.flatMap(e => [...LINES[k][e], ...LINES[k].english[e]])));
  assert.deepEqual(BR.MOODS, [...BM.TEMPERS, 'fest']); BR.MOODS.forEach(e => assert.ok(BR.BIG.includes(e)));
  for (const k of BR.KINDS) for (const [zh, en] of [...BM.TEMPERS.flatMap(e => BM.TEMPER_LINES[k][e]), ...FE.FESTS.map(f => BM.FEST_LINES[f][k])]) {
    assert.match(zh, /[\u4E00-\u9FFF]/); assert.doesNotMatch(en, /[\u3000-\u9FFF\uFF00-\uFFEF]/); assert.ok(letters(zh.replace(/[A-Za-z ]+/g, '\u5B57')) <= 11, zh); assert.ok(letters(en) <= 26, en); [zh, en].forEach(s => { assert.ok(!seen.has(s), s); seen.add(s); });
  }
});
