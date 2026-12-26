/* Working Buddy: what it reacts to, which line it says, when it looks after somebody, and what is stored. */
const test = require('node:test'), assert = require('node:assert/strict'), BR = require('../js/buddy-rules.js'), LINES = require('../js/buddy-lines.js'), LR = require('../js/look-rules.js');
const D = BR.DEFAULT, MIN = 60000, at = (h, m = 0, d = 23) => new Date(2026, 11, d, h, m).getTime();

/* ---------- what is stored ---------- */
test('a new account starts with the tiger, talking after everything, caring about every hour', () => {
  for (const raw of [null, undefined, 5, 'x', [], {}]) assert.deepEqual(BR.clean(raw), D); assert.deepEqual(D, { on: true, who: ['tiger'], talk: 'all', speak: 'app', help: true, care: 'hour', skip: [], names: {} });
});
test('what was chosen stays: up to three, each once, only ones that exist', () => {
  assert.deepEqual(BR.clean({ who: ['pig', 'pig', 'shrek', 'dog', 'rat', 'ox'] }).who, ['pig', 'dog', 'rat']); assert.deepEqual(BR.clean({ who: [] }).who, []); assert.deepEqual(BR.clean({ who: ['constructor'] }).who, ['tiger']); assert.deepEqual(BR.clean({ who: 'dog' }).who, ['tiger']);
  const v = BR.clean({ on: false, talk: 'big', care: 'half', skip: ['eyes', 'x', 'eyes'], names: { dog: '  Milo  ', cat: 'No', ox: '', pig: 7, tiger: 'A very long name indeed' }, more: 1 });
  assert.deepEqual(v, { on: false, who: ['tiger'], talk: 'big', speak: 'app', help: true, care: 'half', skip: ['eyes'], names: { dog: 'Milo', tiger: 'A very long' } }); assert.deepEqual(BR.clean(v), v);
});
test('a name is cut at twelve signs without breaking one in half', () => { assert.equal([...BR.clean({ names: { dog: '🐶'.repeat(20) } }).names.dog].length, 12); });
test('it is part of My view, so it goes with the account', () => {
  assert.deepEqual(LR.withDefaults(null, {}).buddy, D); assert.deepEqual(LR.withDefaults({ buddy: { who: ['dog'], names: { dog: '<b>' } } }, {}).buddy, { ...D, who: ['dog'], names: { dog: '<b>' } });
});
test('which language they speak is a choice like the others, and nothing chosen is what they always spoke', () => {
  assert.equal(D.speak, 'app'); assert.deepEqual(BR.SPEAK, ['app', 'en', 'zh']);
  /* What was stored before the choice existed has no such field. */
  assert.equal(BR.clean({ on: true, who: ['dog'], talk: 'big', care: 'half', skip: [], names: {} }).speak, 'app'); assert.equal(LR.withDefaults({ buddy: { who: ['dog'] } }, {}).buddy.speak, 'app');
  for (const v of [undefined, null, '', 'EN', 'fr', 5, ['en'], {}]) assert.equal(BR.clean({ speak: v }).speak, 'app', String(v));
  for (const v of BR.SPEAK) { assert.equal(BR.clean({ speak: v }).speak, v); assert.equal(LR.withDefaults({ buddy: { speak: v } }, {}).buddy.speak, v); }
  /* The page has one language and the buddies have had another from the start: left to the app, they go on as they did. */
  assert.deepEqual(BR.SPEAK.map(v => BR.speaks({ speak: v })), ['zh', 'en', 'zh']); assert.equal(BR.speaks(BR.clean(null)), 'zh'); assert.equal(BR.speaks({}), 'zh');
});
test('this page offers the two languages they have and no "Same as the app": whatever is stored reads as one of the two, and never chosen is Chinese', () => {
  assert.deepEqual(BR.SPOKEN, ['en', 'zh']); BR.SPOKEN.forEach(v => { assert.ok(BR.SPEAK.includes(v), v); assert.equal(BR.speaks({ speak: v }), v); assert.equal(BR.clean({ speak: v }).speak, v, 'what is chosen here is stored as it is'); });
  /* What the row shows as chosen: app, nothing and anything unknown are Chinese, so nobody's buddy changes. */
  for (const v of ['app', undefined, null, '', 'fr', 'EN', 5]) { assert.equal(BR.speaks({ speak: v }), 'zh', String(v)); assert.equal(BR.speaks(BR.clean({ speak: v })), 'zh', String(v)); }
  /* The field and its three values stay, so the sister product reads the same rows. */
  assert.deepEqual(BR.SPEAK, ['app', 'en', 'zh']); assert.equal(BR.clean({ speak: 'app' }).speak, 'app'); assert.equal(D.speak, 'app');
});

/* ---------- what just happened ---------- */
const T = (id, o = {}) => ({ id, cid: 'c' + id, stage: 'edit', item: 'Reels', title: 'T' + id, brand: 'x', month: '2026-12', week: 3, days: 1, owner: 'personal', done: false, shot: false, workDate: '2026-12-23', date: '', ...o });
const what = (before, after, o = {}) => { const x = BR.eventOf(before, after, { today: '2026-12-23', cap: 5, ...o }); return x && [x.e, x.t && x.t.id]; };
test('added, deleted, changed, or nothing at all', () => {
  const a = T('a'), b = T('b'); assert.deepEqual(what([a], [a, b]), ['add', 'b']); assert.deepEqual(what([a, b], [a]), ['del', 'b']); assert.deepEqual(what([a], [{ ...a, title: 'New' }]), ['edit', 'a']); assert.equal(what([a], [a]), null); assert.equal(what([a], [{ ...a }]), null);
});
test('finished: one of several, one that was late, and the last one of today', () => {
  const a = T('a'), b = T('b'), late = T('l', { workDate: '2026-12-21' }), done = t => ({ ...t, done: true });
  assert.deepEqual(what([a, b], [done(a), b]), ['done', 'a']); assert.deepEqual(what([late, b], [done(late), b]), ['late', 'l']); assert.deepEqual(what([a, T('n', { workDate: '2026-12-29', week: 4 })], [done(a), T('n', { workDate: '2026-12-29', week: 4 })]), ['all', 'a']); assert.deepEqual(what([done(a), b], [a, b]), ['undo', 'a']);
});
test('moved to later or to sooner', () => { const a = T('a'), to = workDate => ({ ...a, workDate }); assert.deepEqual(what([a], [to('2026-12-24')]), ['later', 'a']); assert.deepEqual(what([a], [to('2026-12-22')]), ['sooner', 'a']); });
test('a week that gets too full is what counts, but only when it happens, not on every change after it', () => {
  const l = [1, 2, 3, 4, 5].map(n => T('w' + n)), six = T('w6'); assert.deepEqual(what(l, [...l, six]), ['heavy', 'w6']); assert.equal(BR.eventOf(l, [...l, six], { today: '2026-12-23', cap: 5 }).d, 6); assert.deepEqual(what([...l, six], [...l, six, T('w7')]), ['add', 'w7']);
});
test('adding speaks in both settings, small changes only with "after everything"', () => { assert.ok(BR.BIG.includes('add')); assert.ok(!BR.BIG.includes('edit') && !BR.BIG.includes('chat')); });

/* ---------- the words ---------- */
const letters = s => [...s.replace('{n}', '').replaceAll('{me}', '').replace('{d}', '3')].filter(c => /[\p{L}\p{N}]/u.test(c)).length;
test('all twelve have a Chinese and an English name, and something to say about everything', () => {
  assert.deepEqual(Object.keys(LINES), BR.KINDS); const names = BR.KINDS.flatMap(k => [LINES[k].name, LINES[k].en]); assert.equal(new Set(names).size, 24); assert.deepEqual([LINES.tiger.name, LINES.dog.name, LINES.dog.en], ['大猫', '布丁', 'Pudding']);
  for (const k of BR.KINDS) { for (const e of BR.EVENTS) assert.ok(LINES[k][e].length >= 1, `${k} ${e}`); for (const c of BR.CARES) assert.ok(LINES[k].care[c].length >= 1, `${k} ${c}`); assert.ok(LINES[k].idle.length >= 3 && LINES[k].chat.length >= 4, k); }
});
test('every line is short enough to read in passing, and nobody repeats somebody else', () => {
  const seen = new Set(); for (const k of BR.KINDS) for (const [e, l] of [...BR.EVENTS.map(e => [e, LINES[k][e]]), ...BR.CARES.map(c => [c, LINES[k].care[c]])]) l.forEach(s => { assert.ok(letters(s) <= (e === 'idle' || e === 'chat' ? 11 : 9), `${k} ${e} ${s}`); assert.ok(!seen.has(s), s); seen.add(s); });
  assert.ok(seen.size > 600); assert.ok(seen.has('起来别睡了！老板在后面！'));
});
test('the mouse rests on something that wants attention: everybody has words for each kind, short and their own, and the yellow dot is about planning', () => {
  const seen = new Set(BR.KINDS.flatMap(k => [...BR.EVENTS.flatMap(e => LINES[k][e]), ...BR.CARES.flatMap(c => LINES[k].care[c])]));
  assert.deepEqual(BR.TIPS, ['plan', 'late', 'soon', 'days', 'asset', 'early', 'cal', 'full', 'risk', 'month', 'fine']);
  for (const k of BR.KINDS) { assert.deepEqual(Object.keys(LINES[k].tip), BR.TIPS, k); for (const [e, l] of Object.entries(LINES[k].tip)) { assert.ok(l.length >= 2 && l.some(s => !s.includes('{')), `${k} ${e}`); l.forEach(s => { assert.ok(letters(s) <= 12, `${k} ${e} ${s} ${letters(s)}`); assert.ok(!/\{(?!n\})/.test(s), s); assert.ok(!seen.has(s), s); seen.add(s); }); } assert.ok(LINES[k].tip.plan.every(s => s.includes('plan')), k); }
});
/* The same in English: LINES[k].english has what LINES[k] has in Chinese, key by key and line by line. */
const han = s => /[\u3400-\u9FFF]/.test(s), marks = s => (s.match(/\{\w+\}/g) || []).join(''), both = k => { const a = LINES[k], b = LINES[k].english; return [...BR.EVENTS.map(e => [e, a[e], b[e]]), ...BR.CARES.map(c => ['care ' + c, a.care[c], b.care[c]]), ...BR.TIPS.map(t => ['tip ' + t, a.tip[t], b.tip[t]])]; };
test('everything they say is there in Chinese and in English: the same keys, as many lines, and a name put in where the other has one', () => {
  let zh = 0, en = 0;
  for (const k of BR.KINDS) {
    const b = LINES[k].english; assert.deepEqual(Object.keys(b).sort(), [...BR.EVENTS, 'care', 'tip'].sort(), k); assert.deepEqual(Object.keys(b.care), Object.keys(LINES[k].care), k); assert.deepEqual(Object.keys(b.tip), Object.keys(LINES[k].tip), k);
    for (const [e, x, y] of both(k)) { assert.ok(Array.isArray(y), `${k} ${e}`); assert.equal(y.length, x.length, `${k} ${e}`); assert.deepEqual(y.map(marks), x.map(marks), `${k} ${e}`); zh += x.length; en += y.length; }
  }
  assert.deepEqual([zh, en], [1152, 1152]);
});
test('the Chinese is Chinese and the English is English, short enough to read in passing, and nobody repeats somebody else', () => {
  const seen = new Set();
  for (const k of BR.KINDS) for (const [e, x, y] of both(k)) {
    x.forEach(s => assert.ok(han(s), `${k} ${e} ${s}`));
    y.forEach(s => { assert.ok(!han(s) && !/[\u3000-\u303F\uFF00-\uFFEF]/.test(s) && /[A-Za-z]/.test(s) && s === s.trim(), `${k} ${e} ${s}`); assert.ok(letters(s) <= (/^(idle|chat|tip )/.test(e) ? 30 : 26), `${k} ${e} ${s} ${letters(s)}`); assert.ok(!seen.has(s), s); seen.add(s); });
  }
  assert.equal(seen.size, 1152); for (const k of BR.KINDS) assert.ok(LINES[k].english.tip.plan.every(s => /plan/i.test(s)), k);
});
test('no line twice before all the others were said, and never the same one twice in a row', () => {
  let had = [], out = []; for (let i = 0; i < 40; i++) { const r = BR.pick(['a', 'b', 'c', 'd'], had, false, () => .99); out.push(r.line); had = r.had; }
  for (let i = 0; i < 40; i += 4) if (i) assert.notEqual(out[i], out[i - 1]); assert.equal(new Set(out.slice(0, 4)).size, 4); assert.equal(new Set(out).size, 4); out.forEach((x, i) => i && assert.notEqual(x, out[i - 1]));
  assert.equal(BR.pick(['only'], ['only'], false, Math.random).line, 'only');
});
test('a line with a name in it is only said when there is a name', () => {
  for (let i = 0; i < 30; i++) assert.equal(BR.pick(['{n} done', 'done'], [], false, Math.random).line, 'done'); assert.equal(BR.pick(['{n} done'], [], false, Math.random).line, '{n} done');
});

test('a line with the person in it is only said to somebody with a name; the first greeting uses it', () => {
  const l = ['hi', '{me}! hi', 'hello']; for (let i = 0; i < 30; i++) assert.ok(!BR.pick(l, [], false, Math.random).line.includes('{me}'));
  for (let i = 0; i < 30; i++) assert.equal(BR.pick(l, [], false, Math.random, 'first').line, '{me}! hi'); assert.equal(BR.pick(['hi'], [], false, Math.random, 'first').line, 'hi');
  let had = [], out = new Set(); for (let i = 0; i < 9; i++) { const r = BR.pick(l, had, false, Math.random, 'any'); had = r.had; out.add(r.line); } assert.equal(out.size, 3);
});
test('the name fits into the line: a gap between letters and characters, none anywhere else', () => {
  const s = (l, n) => BR.withName(l, n); assert.deepEqual([s('{me}最强！', 'Yiwen'), s('谁敢凶{me}？', 'Yiwen'), s('给{me}的', 'Yiwen'), s('{me}！{me}！', 'Yiwen'), s('{me}最强！', '美玲'), s('OK了，{me}', '美玲'), s('no name', 'Yiwen')], ['Yiwen 最强！', '谁敢凶 Yiwen？', '给 Yiwen 的', 'Yiwen！Yiwen！', '美玲最强！', 'OK了，美玲', 'no name']);
  assert.equal(s('{me}！', '$& $1'), '$& $1！');
});
test('they call somebody by name when they greet and when all is done, and nowhere else; everyone has words for a birthday', () => {
  for (const k of BR.KINDS) { const l = LINES[k], named = e => l[e].some(s => s.includes('{me}')); assert.ok(named('hi') && named('all'), k); for (const e of BR.EVENTS) if (!['hi', 'all', 'bday', 'bdlate', 'noted'].includes(e)) assert.ok(!named(e), k + ' ' + e); for (const e of ['bday', 'bdlate', 'noted', 'hi', 'all']) assert.ok(l[e].some(s => !s.includes('{me}')), `${k} ${e} without a name`); }
  for (const e of ['bday', 'bdlate', 'noted']) assert.ok(BR.EVENTS.includes(e) && BR.BIG.includes(e), e);
});

test('a snack is answered, also by somebody who hears little otherwise: the one that eats, the one that loves it, the one that got none', () => {
  for (const e of ['eat', 'love', 'envy']) { assert.ok(BR.EVENTS.includes(e) && BR.BIG.includes(e), e); for (const k of BR.KINDS) assert.ok(LINES[k][e].length >= 2 && !LINES[k][e].some(s => s.includes('{n}')), `${k} ${e}`); }
});

/* ---------- looking after somebody ---------- */
/* A working day: somebody is there from one hour to another, and answers "done" each time. */
function day(set, from, to, o = {}) {
  let m = BR.arrive(null, from); const out = []; for (let t = from; t <= to; t += MIN) { const here = !(o.away || []).some(([a, b]) => t >= a && t < b); if (here) m = BR.touch(m, t); const k = here && !(o.busy && o.busy(t)) ? BR.careDue(m, t, BR.clean(set), { full: o.full }) : null; if (k) { out.push([k, t]); m = BR.cared(m, k, t); } } return out;
}
test('about every hour one thing, a different one each time, the first one not before an hour has passed', () => {
  const l = day({ care: 'hour' }, at(9), at(12, 55)); assert.deepEqual(l.map(x => x[1]), [at(10), at(11), at(12)]); assert.equal(new Set(l.map(x => x[0])).size, 3); assert.ok(l.every(x => !['lunch', 'home', 'breath'].includes(x[0])));
  assert.equal(day({ care: 'half' }, at(9), at(11)).length, 4); assert.equal(day({ care: 'off' }, at(9), at(20)).length, 0);
});
test('over a whole day everything gets its turn, water most often', () => {
  const l = day({ care: 'half' }, at(9), at(17, 59)).map(x => x[0]), n = k => l.filter(x => x === k).length; for (const k of ['water', 'walk', 'far', 'eyes', 'stretch', 'wrist']) assert.ok(n(k) >= 1, k + ' ' + l); assert.ok(n('water') >= n('eyes') && n('water') >= 3, String(l)); l.forEach((k, i) => i && assert.notEqual(k, l[i - 1]));
});
test('lunch at one and going home at six, once each', () => {
  const l = day({ care: 'hour' }, at(9), at(20)); assert.deepEqual(l.filter(x => x[0] === 'lunch').map(x => x[1]), [at(13)]); assert.deepEqual(l.filter(x => x[0] === 'home').map(x => x[1]), [at(18)]);
  /* Opened in the afternoon: too late for lunch. After six: it lets the person settle for a moment. */
  assert.ok(!day({ care: 'hour' }, at(15, 30), at(17)).some(x => x[0] === 'lunch')); assert.ok(day({ care: 'hour' }, at(19), at(19, 20)).some(x => x[0] === 'home' && x[1] > at(19)));
});
test('the next day lunch and home come again', () => { let m = BR.cared(BR.arrive(null, at(13)), 'lunch', at(13)); m = BR.touch(m, at(13, 0, 24)); m = BR.touch(m, at(13, 5, 24)); assert.equal(BR.careDue(m, at(13, 5, 24), D, {}), 'lunch'); });
test('what somebody does not want to hear about is left out', () => {
  const l = day({ care: 'half', skip: ['water', 'lunch', 'home', 'eyes'] }, at(9), at(19)).map(x => x[0]); assert.ok(l.length > 5); assert.ok(!l.some(k => ['water', 'lunch', 'home', 'eyes'].includes(k))); assert.equal(day({ care: 'half', skip: BR.CARES }, at(9), at(19)).length, 0);
});
test('breathing only in a week that is too full', () => { assert.ok(!day({ care: 'half' }, at(9), at(17)).some(x => x[0] === 'breath')); assert.ok(day({ care: 'half' }, at(9), at(17), { full: true }).some(x => x[0] === 'breath')); });
test('"later" brings the same thing back after ten minutes', () => {
  let m = BR.arrive(null, at(9)); for (let t = at(9); t <= at(10); t += MIN) m = BR.touch(m, t); const k = BR.careDue(m, at(10), D, {}); m = BR.later(m, k, at(10)); const seen = []; for (let t = at(10); t < at(10, 30); t += MIN) { m = BR.touch(m, t); const x = BR.careDue(m, t, D, {}); if (x) { seen.push([x, t]); m = BR.cared(m, x, t); } } assert.deepEqual(seen, [[k, at(10, 10)]]);
  /* Switched off in the meantime: it stays away. */
  m = BR.later(BR.arrive(null, at(9)), 'water', at(9)); m = BR.touch(m, at(9, 5)); assert.equal(BR.careDue(BR.touch(m, at(9, 11)), at(9, 11), BR.clean({ skip: ['water'] }), {}), null);
});
test('a real break starts the count again: nobody is told to rest on coming back', () => {
  const l = day({ care: 'hour' }, at(9), at(12), { away: [[at(9, 40), at(10, 5)]] }); assert.equal(l[0][1], at(11, 5));
  /* A glance somewhere else is not a break. */
  assert.equal(day({ care: 'hour' }, at(9), at(10, 30), { away: [[at(9, 20), at(9, 26)]] })[0][1], at(10));
});
test('nothing while somebody is busy, and only one thing when the moment comes', () => { const l = day({ care: 'hour' }, at(9), at(10, 50), { busy: t => t < at(10, 20) }); assert.deepEqual(l.map(x => x[1]), [at(10, 20)]); });
test('nothing to somebody who is not there', () => { const m = BR.arrive(null, at(9)); assert.equal(BR.careDue(m, at(11), D, {}), null); });
test('a broken memory on the device is a fresh start', () => { for (const raw of [null, 'x', [], { since: 'a', last: 4 }, { since: at(23), touched: at(23) }]) { const m = BR.arrive(raw, at(9)); assert.equal(m.since, at(9)); assert.equal(BR.careDue(m, at(9), D, {}), null); } });
test('loaded again in the middle of the work: the count goes on', () => { let m = BR.arrive(null, at(9)); for (let t = at(9); t <= at(9, 50); t += MIN) m = BR.touch(m, t); m = BR.arrive(JSON.parse(JSON.stringify(m)), at(9, 52)); for (let t = at(9, 52); t <= at(10); t += MIN) m = BR.touch(m, t); assert.ok(BR.careDue(m, at(10), D, {})); });

/* ---------- most of the work happens in other programs ---------- */
test('somebody who edits elsewhere and only looks in now and then is still looked after, about every hour', () => {
  let m = BR.arrive(null, at(9)); const out = []; for (let t = at(9); t < at(12, 55); t += 25 * MIN) { m = BR.arrive(m, t); for (let s = 0; s <= 60000; s += 5000) { m = BR.touch(m, t + s); const k = BR.careDue(m, t + s, D, {}); if (k) { out.push([k, t + s]); m = BR.cared(m, k, t + s); } } }
  assert.equal(out.length, 3, JSON.stringify(out)); out.forEach(([, t], i) => i && assert.ok(t - out[i - 1][1] >= 60 * MIN)); assert.equal(new Set(out.map(x => x[0])).size, 3);
});
test('nobody is met at the door with a reminder, and after a morning away the count starts again', () => {
  let m = BR.arrive(BR.touch(BR.arrive(null, at(9)), at(9, 30)), at(10, 30)); assert.equal(BR.careDue(m, at(10, 30), D, {}), null); assert.ok(BR.careDue(BR.touch(m, at(10, 31)), at(10, 31), D, {}));
  m = BR.arrive(BR.touch(BR.arrive(null, at(8)), at(8, 30)), at(12)); assert.equal(BR.careDue(BR.touch(m, at(12, 1)), at(12, 1), D, {}), null);
});
test('back from a break over lunch time: not told to eat again', () => {
  const l = (a, b) => day({ care: 'hour' }, at(9), at(15), { away: [[a, b]] }).some(x => x[0] === 'lunch'); assert.equal(l(at(12, 30), at(13, 30)), false);
  /* Only a short one, or one that ended before: lunch is still ahead. */
  assert.equal(l(at(12, 55), at(13, 10)), true); assert.equal(l(at(11, 30), at(12, 30)), true);
});
test('"later" just before midnight does not use up the evening after', () => {
  let m = BR.arrive(null, at(22)); m = BR.touch(m, at(22, 5)); m = BR.cared(m, 'home', at(22, 5)); for (let t = at(22, 5); t <= at(23, 55); t += 5 * MIN) m = BR.touch(m, t); m = BR.later(m, 'home', at(23, 55)); m = BR.touch(BR.touch(m, at(0, 1, 24)), at(0, 5, 24)); assert.notEqual(BR.careDue(m, at(0, 6, 24), D, {}), 'home');
});

/* ---------- out of the corner, and back ---------- */
const walk = (d, o) => { const top = BR.pace(d, o); let rest = d, s = 0; while (rest > .8 && s < 60) { rest -= BR.stride(rest, top, 1 / 60); s += 1 / 60; } return s; };
test('from wherever they are they are back in their corner in a moment, the slow ones too', () => {
  for (const w of [34, 60, 124]) for (const run of [330, 560]) { for (const d of [150, 400, 1400, 3000]) assert.ok(walk(d, { walk: w, run, back: true }) < 2.6, `${d} at ${w}: ${walk(d, { walk: w, run, back: true })}`); assert.ok(walk(90, { walk: w, run, back: true }) < 1.6); }
  /* A stroll keeps its own speed, and is short. */
  assert.equal(BR.pace(60, { walk: 34, run: 560 }), 34); for (const w of [34, 60, 124]) { const far = BR.stroll(w, 1); assert.ok(far >= 40 && far <= 90 && BR.stroll(w, 0) >= 20); assert.ok(walk(far, { walk: w, run: 560 }) + walk(far, { walk: w, run: 560, back: true }) < 3.6, String(w)); }
});
test('a click is no take-off; the longer it is held, the higher it goes', () => {
  assert.equal(BR.push(0), 0); assert.equal(BR.push(BR.HOLD - 1), 0); assert.ok(BR.push(BR.HOLD) >= .35 && BR.push(BR.HOLD) < .5); assert.ok(BR.push(900) > BR.push(500)); assert.equal(BR.push(1600), 1); assert.equal(BR.push(60000), 1); assert.ok(BR.HOLD >= 300 && BR.HOLD <= 500);
});
test('up in a rush, the parachute opens at the top, down gently, and not for long', () => {
  for (const high of [3, 9, 17, 34]) { const l = []; for (let s = 0; ; s += 1 / 60) { const f = BR.flight(s, high); l.push({ s, ...f }); if (f.done) break; assert.ok(s < 6, 'too long at ' + high); }
    const top = l.reduce((a, f) => f.y > a.y ? f : a); assert.ok(Math.abs(top.y - high) < .05); assert.ok(top.s < 1); assert.equal(l[0].y, 0); assert.equal(l.at(-1).y, 0); assert.ok(l.every(f => f.y >= 0 && f.y <= high + 1e-9));
    l.forEach((f, i) => { if (!i) return; if (f.s < top.s) assert.ok(f.up && !f.open && f.y >= l[i - 1].y); else if (f.s > top.s + .02) assert.ok(!f.up && f.y <= l[i - 1].y); }); assert.ok(l.at(-2).open === 1);
    /* It touches the ground softly: slower than it went up. */
    assert.ok((l.at(-3).y - l.at(-2).y) * 60 < high / .8); }
});

/* ---------- somebody wants to touch it ---------- */
test('a mouse that comes close is wanted: near counts from where it stands, also while it is out of the way', () => {
  const box = { left: 1300, right: 1380, top: 790, bottom: 880 }, near = (x, y, off) => BR.near({ x, y }, [box], off);
  assert.equal(near(1340, 840), true); assert.equal(near(1260, 740), true, 'on its way'); assert.equal(near(900, 840), false); assert.equal(near(1340, 500), false); assert.equal(BR.near(null, [box]), false, 'no mouse, like on a phone');
  const low = { ...box, top: box.top + 76, bottom: box.bottom + 76 }; assert.equal(BR.near({ x: 1340, y: 735 }, [low], { x: 0, y: 76 }), true); assert.equal(BR.near({ x: 1340, y: 735 }, [low]), false);
});
test('pointing at a card never sends a buddy away, only scrolling and a card in the hand do', () => {
  const code = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/buddy.js'), 'utf8'), calls = code.match(/[^\n]*\bduck\([^\n]*/g).filter(l => !/const duck/.test(l)); assert.equal(calls.length, 1); assert.match(calls[0], /'scroll'/);
});
