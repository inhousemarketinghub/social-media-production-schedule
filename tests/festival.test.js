/* The festivals and the temper of the buddies: which day is which, that every one is a single thing that moves, who wears what, and when somebody has had enough. */
const test = require('node:test'), assert = require('node:assert/strict'), FE = require('../js/festival.js'), LR = require('../js/look-rules.js'), BR = require('../js/buddy-rules.js'), BM = require('../js/buddy-moods.js'), BW = require('../js/buddy-wear.js'), LINES = require('../js/buddy-lines.js');
const on = s => { const [y, m, d] = s.split('-').map(Number), f = FE.festivalOn(new Date(y, m - 1, d, 12)); return f && [f.id, f.hello]; };

test('dressed from some weeks before, said on the day itself, and over the day after', () => {
  assert.deepEqual(['2027-11-30', '2027-12-01', '2026-12-25', '2026-12-26'].map(on), [null, ['christmas', false], ['christmas', true], ['christmas', true]]);
  assert.deepEqual(['2026-12-27', '2027-01-01', '2027-01-05', '2027-01-06'].map(on), [['newyear', false], ['newyear', true], ['newyear', false], null]);
});
test('those that move from year to year, and two at once: on its own day a festival is always the one that is on', () => {
  assert.deepEqual(['2027-02-06', '2030-02-03', '2027-02-14', '2027-02-15', '2027-02-20', '2027-02-21'].map(on), [['cny', true], ['cny', true], ['valentine', true], ['cny', true], ['cny', true], null]);
  assert.deepEqual(['2027-03-10', '2027-05-16', '2027-06-09', '2027-09-15', '2027-10-28', '2027-08-31', '2027-09-16', '2029-02-15', '2032-01-01', '2033-12-25', '2034-02-19'].map(d => on(d)[0]), ['raya', 'raya', 'dragonboat', 'midautumn', 'deepavali', 'merdeka', 'merdeka', 'raya', 'newyear', 'christmas', 'cny']); assert.equal(on('2027-07-07'), null);
});
test('every animal of the years has its drawing, small enough to load', () => {
  for (const a of FE.ANIMALS) { const f = require('node:fs').readFileSync(require('node:path').join(__dirname, '../zodiac', a + '.webp')); assert.equal(f.subarray(8, 12).toString(), 'WEBP', a); assert.ok(f.length < 80000, a); }
});
test('Chinese New Year knows the animal of its year; the buddy of that animal says so, and one that nobody chose says why it is there', () => {
  const at = (y, m, d) => (FE.festivalOn(new Date(y, m - 1, d, 12)) || {}).animal, now = new Date(2026, 11, 27);
  assert.deepEqual([at(2027, 1, 30), at(2027, 2, 20), at(2028, 1, 26), at(2031, 1, 16), at(2027, 2, 14), at(2026, 12, 25)], ['goat', 'goat', 'monkey', 'pig', undefined, undefined]);
  assert.deepEqual([FE.tryOut('cny', now).animal, FE.tryOut('cny-tiger', now).animal, FE.tryOut('', now), FE.tryOut(null, now)], ['goat', 'tiger', null, null]); assert.deepEqual([...FE.ANIMALS].sort(), [...BR.KINDS].sort());
  assert.deepEqual(BM.moodLines('zh', 'goat', 'fest', 'cny', 'own'), [BM.YEAR_LINES.goat[0]]); assert.deepEqual(BM.moodLines('en', 'goat', 'fest', 'cny', 'guest'), [BM.VISIT_LINE[1]]);
});
test('every festival has one thing that moves, for day and night: one motif seen from far to near, and large ones are few', () => {
  const S = require('../js/scenery.js').SCENES, DEPTH = { christmas: ['dot', 'crystal'], cny: ['dot', 'papercut', 'shred'], deepavali: ['ember', 'light', 'dot'] }; assert.deepEqual(Object.keys(S).sort(), [...FE.FESTS].sort());
  for (const f of FE.FESTS) { const l = S[f].air; assert.ok(l.length || S[f].solo, f); const kinds = [...new Set(l.map(d => d.kind))].sort(); if (DEPTH[f]) assert.deepEqual(kinds, [...DEPTH[f]].sort(), f); else assert.ok(kinds.length <= 1, f); for (const d of l) { assert.ok(d.ink.length === 2 && d.ink.every(i => i.length && i.every(c => /^#[0-9A-F]{6}$/.test(c))), f); if (d.size[1] > 12) assert.ok(d.n <= 8, `${f} ${d.kind}`); } }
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
  for (const k of BR.KINDS) for (const [zh, en] of [...BM.TEMPERS.flatMap(e => BM.TEMPER_LINES[k][e]), BM.FAN_LINES[k], ...FE.FESTS.map(f => BM.FEST_LINES[f][k]), BM.YEAR_LINES[k], BM.EVE_LINES[k], ...(k === 'rat' ? [BM.VISIT_LINE] : [])]) {
    assert.match(zh, /[\u4E00-\u9FFF]/); assert.doesNotMatch(en, /[\u3000-\u9FFF\uFF00-\uFFEF]/); assert.ok(letters(zh.replace(/[A-Za-z ]+/g, '\u5B57')) <= 11, zh); assert.ok(letters(en) <= 26, en); [zh, en].forEach(s => { assert.ok(!seen.has(s), s); seen.add(s); });
  }
});

test('New Year writes its own year: the year that begins, on the last evening the old one too, on their heads and in what they say', () => {
  const at = (y, m, d) => { const f = FE.festivalOn(new Date(y, m - 1, d, 12)); return [f.year, f.eve, f.hello]; }, NU = require('../js/numerals.js');
  assert.deepEqual([at(2026, 12, 27), at(2026, 12, 31), at(2027, 1, 1), at(2027, 1, 5)], [[2027, true, false], [2027, true, true], [2027, false, true], [2027, false, false]]);
  assert.deepEqual(BM.moodLines('zh', 'rat', 'fest', 'newyear', null, { year: 2027, eve: false }), ['2027，第一口芝士！']); assert.deepEqual(BM.moodLines('en', 'ox', 'fest', 'newyear', null, { year: 2027, eve: true }), ['Well done, 2026... moo.']);
  const ten = Array.from({ length: 10 }, (_, i) => NU.styleOf(2027 + i)); assert.equal(new Set(ten.map(s => s.form)).size, 10); assert.equal(new Set(ten.map(s => s.enamel)).size, 10);
});

test('at New Year only fireworks move behind the page: three are open when it opens, each in its own part of the sky, and no year is written', () => {
  const SC = require('../js/scenery.js'), l = Array.from({ length: SC.SHELLS }, (_, s) => SC.shell(s, 40, 1280, 860)), open = l.filter(f => f.u - 1.1 > .5 && f.u - 1.1 < 2.4); assert.equal(open.length, 3); assert.equal(new Set(l.map(f => Math.floor(f.x / 320))).size, 4);
  assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/scenery.js'), 'utf8'), /writeYear|figureOf|yearByDay/);
});
test('a festival is only what moves, never a ground: nothing in it fills the sheet, so it lies over any background, a picture of one\'s own too', () => {
  const S = require('../js/scenery.js'), F = require('../js/festival.js'), filled = [], still = new Proxy({}, { get: (o, k) => k in o ? o[k] : k === 'measureText' ? () => ({ width: 1, actualBoundingBoxAscent: 1, actualBoundingBoxDescent: 0, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 1 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w, h) => ({ data: new Uint8ClampedArray(4 * (w || a) * (h || b)) }) : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
  const g = new Proxy({}, { get: (o, k) => k in o ? o[k] : k === 'fillRect' ? (x, y, w, h) => { if (w >= 600 && h >= 400) filled.push([w, h]); } : still[k], set: (o, k, v) => { o[k] = v; return true; } }), had = globalThis.document, P = globalThis.Path2D;
  globalThis.document = { createElement: () => ({ getContext: () => still }) }; globalThis.Path2D = class { constructor() { return new Proxy(this, { get: () => () => {} }); } };
  try { for (const f of F.FESTS) for (const dark of [false, true]) S.paintScene(g, f, dark, 40, 1280, 800, undefined, 2027); } finally { globalThis.document = had; globalThis.Path2D = P; } assert.deepEqual(filled, []);
});
