/* My view, kept with the account: what is used after signing in, and that nothing chosen gets lost on the way. Run with stand-ins for the page and the database. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const LR = require('../js/look-rules.js'), SR = require('../js/schedule-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/look.js'), 'utf8'), plain = v => JSON.parse(JSON.stringify(v));
const turn = () => new Promise(r => setImmediate(r));

/* An ordinary day, unless a test says otherwise. */
const FE = require('../js/festival.js'); let DAY = null;
function page(kept, broken) {
  const box = new Map(kept === undefined ? [] : [['sm-look', typeof kept === 'string' ? kept : JSON.stringify(kept)]]), timers = [], said = [], water = [], root = { dataset: {} }; let drawn = 0, sheet = null;
  const ctx = { Festival: { ...FE, festivalOn: () => DAY }, location: { hostname: 'example.org', search: '' }, setInterval() {}, LookRules: LR, ScheduleRules: SR, Sea: { sample: of => `<canvas data-of="${of}"></canvas>`, use: (w, moves, tempo) => { water.push([!!w, moves]); ctx.tempo = tempo; }, html: () => '', wake() {} }, Motion: { morph() {}, thumbs() {} }, Settings: { page: () => 'buddy', draw() {} }, toast: t => said.push(t), render: () => { drawn++; }, setTimeout: f => timers.push(f), clearTimeout: n => { timers[n - 1] = null; },
    document: { documentElement: root, head: { appendChild: n => (sheet = n) }, createElement: () => ({}), querySelector: () => null }, localStorage: { getItem: k => { if (broken) throw new Error('private'); return box.get(k) ?? null; }, setItem: (k, v) => { if (broken) throw new Error('private'); box.set(k, v); } } };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const L = ctx.Look;
  return { L, ctx, said, water, root, css: () => sheet.textContent, drawn: () => drawn, weeks: () => L.get().weeks, kept: () => JSON.parse(box.get('sm-look')), wait: async () => { timers.splice(0).forEach(f => f && f()); await turn(); await turn(); } };
}
/* The account's row in the database. */
const cloud = (value = null, o = {}) => { const c = { value, at: '2026-12-01T00:00:00+00:00', saves: 0, down: false, load: async () => { if (c.down) throw new Error('offline'); if (o.gate) await o.gate; return c.value && { value: plain(c.value), at: c.at }; }, save: async (v, at) => { c.saves++; if (c.down) throw new Error('offline'); if (c.slow) await c.slow; c.value = plain(v); c.at = at; } }; return c; };

test('a new person gets the defaults and nothing is written for them', async () => { const p = page(), c = cloud(); await p.L.use(c, 'a'); await p.wait(); assert.deepEqual(plain(p.L.get()), LR.DEFAULT); assert.equal(c.saves, 0); });
test('what the account has comes to a new device', async () => { const p = page(), c = cloud({ weeks: 4, type: { reels: '#123456' } }); await p.L.use(c, 'a'); assert.equal(p.weeks(), 4); assert.equal(p.L.get().type.reels, '#123456'); assert.equal(p.drawn(), 1); });
test('it is there before the database answers, on the device where it was used last', () => assert.equal(page({ who: 'a', look: { weeks: 3 } }).weeks(), 3));
test('someone else on the same computer does not get the view of the one before', async () => {
  const p = page({ who: 'a', look: { weeks: 3 } }); await p.L.use(cloud(), 'b'); assert.equal(p.weeks(), 0); const q = page({ who: 'a', saved: false, look: { weeks: 3 } }), c = cloud(); c.down = true; await q.L.use(c, 'b'); assert.equal(q.weeks(), 0, 'also without a connection'); await q.wait(); assert.equal(c.saves, 0);
});
test('a change is saved a moment later, several quick ones once', async () => { const p = page(), c = cloud(); await p.L.use(c, 'a'); p.L.set({ weeks: 2 }); p.L.set({ weeks: 5 }); assert.equal(c.saves, 0); await p.wait(); assert.deepEqual([c.saves, c.value.weeks], [1, 5]); assert.deepEqual([p.kept().who, p.kept().saved], ['a', true]); });
test('a change while the database is still answering is newer than the answer', async () => {
  let go; const p = page(), c = cloud({ weeks: 4 }, { gate: new Promise(r => { go = r; }) }), used = p.L.use(c, 'a'); p.L.set({ weeks: 2 }); go(); await used; await p.wait(); assert.equal(p.weeks(), 2); assert.equal(c.value.weeks, 2);
});
test('no connection: the change stays on this device, is said once, and is saved the next time', async () => {
  const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.down = true; p.L.set({ weeks: 2 }); await p.wait(); p.L.set({ weeks: 3 }); await p.wait(); assert.equal(p.said.length, 1); assert.equal(p.kept().saved, false);
  c.down = false; const next = page(p.kept()); await next.L.use(c, 'a'); await next.wait(); assert.deepEqual([next.weeks(), c.value.weeks], [3, 3]);
});
test('a change that waited without a connection gives way to a newer one from another device, and wins over an older one', async () => {
  const start = async () => { const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.down = true; p.L.set({ weeks: 2 }); await p.wait(); c.down = false; return { p, c }; };
  const a = await start(); a.c.value = { weeks: 6 }; a.c.at = new Date(Date.now() + 60000).toISOString(); a.c.saves = 0; await a.p.L.pull(); await a.p.wait(); assert.deepEqual([a.p.weeks(), a.c.value.weeks, a.c.saves, a.p.kept().saved], [6, 6, 0, true]);
  const b = await start(); b.c.value = { weeks: 6 }; b.c.at = new Date(Date.now() - 60000).toISOString(); await b.p.L.pull(); await b.p.wait(); assert.deepEqual([b.p.weeks(), b.c.value.weeks], [2, 2]); assert.ok(Date.now() - Date.parse(b.c.at) < 5000, 'the time it was chosen');
});
test('two devices changed different things: both stay', async () => {
  const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.value = { weeks: 4, me: { name: 'Yiwen', day: 14, month: 8 } }; c.at = new Date(Date.now() + 60000).toISOString(); p.L.set({ by: 'stage' }); await p.wait();
  assert.deepEqual([c.value.by, c.value.weeks, c.value.me.name, p.L.get().me.day, p.L.get().by], ['stage', 4, 'Yiwen', 14, 'stage']); assert.ok(Date.parse(c.at) >= Date.now() - 5000);
});
test('snacks eaten on two devices at the same time: all of them stay eaten', async () => {
  const c = cloud({ fed: ['x'] }), a = page(), b = page(); await a.L.use(c, 'a'); await b.L.use(c, 'a'); a.L.set({ fed: ['x', 'one'] }); b.L.set({ fed: ['x', 'two'] }); await a.wait(); await b.wait(); assert.deepEqual([...c.value.fed].sort(), ['one', 'two', 'x']); assert.deepEqual([...b.L.get().fed].sort(), ['one', 'two', 'x']);
});
test('a new device that could not read the account at first does not write its empty start over it', async () => {
  const p = page(), c = cloud({ weeks: 4, me: { name: 'Yiwen', pic: 'b:dog' } }); c.down = true; await p.L.use(c, 'a'); p.L.set({ by: 'stage' }); await p.wait(); c.down = false; p.L.set({ cover: true }); await p.wait();
  assert.deepEqual([c.value.weeks, c.value.me.name, c.value.me.pic, c.value.by, c.value.cover], [4, 'Yiwen', 'b:dog', 'stage', true]); assert.equal(p.L.get().me.name, 'Yiwen');
});
test('a change that waits remembers across a reload what it was made on', async () => {
  const p = page(), c = cloud({ weeks: 4, cover: true }); await p.L.use(c, 'a'); c.down = true; p.L.set({ weeks: 2 }); await p.wait(); const next = page(p.kept()); c.down = false; c.value = { weeks: 4, cover: false, me: { name: 'Yiwen' } }; c.at = new Date(Date.now() - 60000).toISOString();
  await next.L.use(c, 'a'); await next.wait(); assert.deepEqual([c.value.weeks, c.value.cover, c.value.me.name], [2, false, 'Yiwen']); assert.equal(next.kept().base, undefined, 'nothing to remember once it is saved');
});
test('the profile is told when the view changes, and a mistake of its own does not stop it', async () => {
  const p = page(), heard = []; p.ctx.window.Profile = { look: () => { heard.push(p.L.get().me.name); throw new Error('oops'); } }; await p.L.use(cloud({ me: { name: 'Yiwen' } }), 'b'); assert.deepEqual(heard, ['Yiwen']); p.L.set({ me: { ...p.L.get().me, name: 'Boon' } }); assert.equal(heard.at(-1), 'Boon');
});
test('back on the page: a change made on another device is there', async () => { const p = page(), c = cloud({ weeks: 4 }); await p.L.use(c, 'a'); c.value.weeks = 6; await p.L.pull(); assert.equal(p.weeks(), 6); assert.equal(p.drawn(), 2); await p.L.pull(); assert.equal(p.drawn(), 2, 'nothing new: nothing is drawn again'); });
test('changed again while the last change is on its way: the last one wins', async () => {
  let go; const p = page(), c = cloud(); await p.L.use(c, 'a'); c.slow = new Promise(r => { go = r; }); p.L.set({ weeks: 2 }); await p.wait(); p.L.set({ weeks: 7 }); await p.wait(); go(); await p.wait(); await p.wait(); assert.equal(c.value.weeks, 7); assert.equal(p.kept().saved, true);
});
test('a broken or forbidden copy on the device does not stop the page', async () => { assert.equal(page('{oops').weeks(), 0); assert.equal(page(null).weeks(), 0); const p = page(undefined, true); await p.L.use(cloud({ weeks: 4 }), 'a'); assert.equal(p.weeks(), 4); });
test('from the database: the row of this account, and only that', async () => {
  const seen = []; const q = { select: (...a) => { seen.push(a); return q; }, eq: (...a) => { seen.push(a); return q; }, maybeSingle: async () => ({ data: { value: { weeks: 1 }, updated_at: 'T' }, error: null }), upsert: async v => { seen.push(v); return { error: { message: 'no' } }; } };
  const c = page().L.cloud({ from: t => { seen.push(t); return q; } }, 'Someone@Example.test'); assert.deepEqual(plain(await c.load()), { value: { weeks: 1 }, at: 'T' }); assert.deepEqual(plain(seen), ['sm_user_settings', ['value,updated_at'], ['email', 'someone@example.test']]);
  await assert.rejects(c.save({ weeks: 2 }, 'WHEN')); assert.deepEqual([seen.at(-1).email, seen.at(-1).value.weeks, seen.at(-1).updated_at], ['someone@example.test', 2, 'WHEN']);
});

test('the background follows the choice: moving, at rest, or none', async () => {
  const p = page(); p.L.draw(); assert.deepEqual([p.water.at(-1), p.root.dataset.bg], [[true, true], 'waves']);
  p.L.set({ bg: { ...LR.DEFAULT.bg, mode: 'still' } }); assert.deepEqual([p.water.at(-1), p.root.dataset.bg], [[true, false], 'still']);
  p.L.set({ bg: { ...LR.DEFAULT.bg, mode: 'clean' } }); assert.deepEqual([p.water.at(-1), p.root.dataset.bg], [[false, false], 'clean']);
  /* Waves without any colour is the same as clean. */
  p.L.set({ bg: { mode: 'waves', c1: 'glass', c2: 'glass', c3: 'glass' } }); assert.equal(p.root.dataset.bg, 'clean');
});
test('the background goes with the account to the other devices', async () => { const p = page(), c = cloud({ bg: { mode: 'still', c1: '#FFB08A' } }); await p.L.use(c, 'a'); assert.deepEqual([p.root.dataset.bg, p.L.get().bg.c1], ['still', '#FFB08A']); });

test('the buddies are told when the view changes, and a mistake of theirs does not stop it', async () => {
  const p = page(), heard = []; p.ctx.window.Buddy = { look: () => { heard.push(p.L.get().buddy.who.join()); throw new Error('oops'); }, panel: () => { throw new Error('oops'); } };
  p.L.set({ buddy: { ...LR.DEFAULT.buddy, who: ['dog', 'pig'] } }); assert.deepEqual(heard, ['dog,pig']); await p.L.use(cloud({ buddy: { who: ['ox'] } }), 'b'); assert.equal(heard.at(-1), 'ox'); p.L.panel();
});

test('the speed of the waves is a choice like the colours, and a ready-made set of colours leaves it alone', () => {
  const p = page(); p.L.draw(); assert.equal(p.ctx.tempo, 1); p.L.set({ bg: { ...LR.DEFAULT.bg, speed: 20 } }); assert.equal(p.ctx.tempo, LR.tempo(20)); assert.match(code, /data-bgs|d\.bgs/); assert.match(code, /bg: \{ \.\.\.look\.bg, c1: s\[1\]/);
});

test('how opaque the calendar is, is moved with a slider: the page follows at once, and an older page that saves without it does not undo it', async () => {
  const p = appearance(), seen = {}, label = {}, slider = { id: 'lkOpacity', value: '70', style: { setProperty: (k, v) => { seen[k] = v; } }, setAttribute: (k, v) => { seen[k] = v; }, nextElementSibling: label };
  p.slide(slider); assert.equal(p.L.get().bg.opacity, 70); assert.deepEqual(seen, { '--v': .7, 'aria-valuetext': '70%' }); assert.equal(label.textContent, '70%'); assert.equal(p.root.dataset.panels, 'sheer');
  slider.value = '100'; p.slide(slider); assert.equal(p.root.dataset.panels, 'solid'); p.L.panel(); assert.match(p.html(), /id="lkOpacity"[^>]*value="100"/);
  const q = page(), c = cloud({ bg: { opacity: 70 } }); await q.L.use(c, 'a'); assert.equal(q.L.get().bg.opacity, 70); const bg = plain(LR.DEFAULT.bg); delete bg.opacity; c.value = { bg: { ...bg, speed: 3 } }; c.at = '2026-12-28T01:00:00+00:00'; await q.L.pull(); await q.wait(); assert.equal(q.L.get().bg.opacity, 70); assert.equal(q.L.get().bg.speed, 3);
});

/* A page from before the guests of a shoot existed saves the view without them. What such a copy lacks is not gone. */
const GUESTS = { guests: [{ id: 'mei@example.com' }], at: '2026-12-23T10:00:00.000Z', since: '2026-12-20T10:00:00.000Z' }, old = v => { const o = plain(LR.withDefaults(v)); delete o.cal; return o; }, who = c => c.guests.map(g => g.id).sort();
test('an older page saved the view without the guests: they stay here, and go back to the account', async () => {
  const p = page(), c = cloud({ cal: GUESTS, weeks: 2 }); await p.L.use(c, 'a'); assert.equal(p.L.get().cal.guests.length, 1);
  c.value = old({ weeks: 5 }); c.at = '2026-12-24T01:00:00+00:00'; const saves = c.saves; assert.equal(await p.L.pull(), true); await p.wait();
  assert.equal(p.weeks(), 5, 'what the older page changed is taken'); assert.deepEqual(plain(p.L.get().cal.guests), GUESTS.guests);
  assert.equal(c.saves, saves + 1, 'written back once'); assert.deepEqual(c.value.cal.guests, GUESTS.guests); assert.equal(c.value.weeks, 5);
  assert.equal(await p.L.pull(), true); await p.wait(); assert.equal(c.saves, saves + 1, 'and not again');
});
test('an older page saved while a change waited here: both stay, the guests too', async () => {
  const p = page(), c = cloud({ cal: GUESTS }); await p.L.use(c, 'a'); c.value = old({ weeks: 5 }); c.at = '2026-12-24T01:00:00+00:00';
  p.L.set({ cover: true }); await p.wait(); assert.deepEqual([p.weeks(), p.L.get().cover, p.L.get().cal.guests.length], [5, true, 1]); assert.deepEqual([c.value.weeks, c.value.cover, c.value.cal.guests.length], [5, true, 1]);
});
test('a device that never knew the guests saved its empty start: that is not a list somebody emptied', async () => {
  /* The older page took the guests out of the account, then a new device signed in, found none, and saved a setting of its own. */
  const p = page(), c = cloud({ cal: GUESTS }); await p.L.use(c, 'a'); c.value = plain(LR.withDefaults({ weeks: 7 })); c.at = '2026-12-24T01:00:00+00:00'; assert.equal(c.value.cal.at, ''); const saves = c.saves;
  await p.L.pull(); await p.wait(); assert.deepEqual([p.weeks(), who(p.L.get().cal)], [7, ['mei@example.com']]); assert.equal(c.saves, saves + 1); assert.deepEqual(who(c.value.cal), ['mei@example.com']);
  const q = page(), d = cloud({ cal: GUESTS }); await q.L.use(d, 'a'); d.value = plain(LR.withDefaults({ weeks: 7 })); q.L.set({ cover: true }); await q.wait(); assert.deepEqual([q.weeks(), q.L.get().cover, who(q.L.get().cal), who(d.value.cal)], [7, true, ['mei@example.com'], ['mei@example.com']], 'the same while a change waited here');
});
test('a new device found no guests and began a list of its own: the two lists are joined, here and in the account', async () => {
  /* The older page took the guests out of the account; a new device then signed in, saw nobody, and added somebody itself. */
  const theirs = { guests: [{ id: 'kim@example.org' }], from: '09:00', to: '11:00', at: '2026-12-24T01:00:00.000Z', since: '2026-12-24T00:50:00.000Z' };
  const p = page(), c = cloud({ cal: GUESTS }); await p.L.use(c, 'a'); c.value = plain(LR.withDefaults({ weeks: 7, cal: theirs })); c.at = '2026-12-24T01:00:00+00:00'; const saves = c.saves;
  await p.L.pull(); await p.wait(); assert.deepEqual([p.weeks(), who(p.L.get().cal), p.L.get().cal.from], [7, ['kim@example.org', 'mei@example.com'], '09:00']);
  assert.equal(c.saves, saves + 1); assert.deepEqual([who(c.value.cal), c.value.cal.since], [['kim@example.org', 'mei@example.com'], GUESTS.since], 'one list from now on'); await p.L.pull(); await p.wait(); assert.equal(c.saves, saves + 1);
  /* The new device hears of it: it joins too, and has nothing left to write. */
  const b = page(), d = cloud({ weeks: 7, cal: theirs }); await b.L.use(d, 'a'); d.value = plain(c.value); const n = d.saves; await b.L.pull(); await b.wait(); assert.deepEqual([who(b.L.get().cal), b.L.get().cal.since, d.saves], [['kim@example.org', 'mei@example.com'], GUESTS.since, n]);
  /* The same while a change waited here. */
  const q = page(), e = cloud({ cal: GUESTS }); await q.L.use(e, 'a'); e.value = plain(LR.withDefaults({ cal: theirs })); q.L.set({ cover: true }); await q.wait(); assert.deepEqual([q.L.get().cover, who(q.L.get().cal), who(e.value.cal)], [true, ['kim@example.org', 'mei@example.com'], ['kim@example.org', 'mei@example.com']]);
});
test('nobody was ever invited: an older copy is left as it is, and a list emptied on purpose stays empty', async () => {
  const p = page(), c = cloud(old({ weeks: 5 })); await p.L.use(c, 'a'); await p.wait(); assert.equal(c.saves, 0); assert.equal(p.weeks(), 5);
  const q = page(), d = cloud({ cal: GUESTS }); await q.L.use(d, 'a'); d.value = plain(LR.withDefaults({ weeks: 3, cal: { at: '2026-12-24T02:00:00.000Z', since: GUESTS.since } })); await q.L.pull(); await q.wait();
  assert.deepEqual(plain(q.L.get().cal), { ...LR.DEFAULT.cal, at: '2026-12-24T02:00:00.000Z', since: GUESTS.since }, 'a page that knows the guests took them all off: the change carries its time, and it is the same list');
});
/* The same for one choice inside a part that was always there: a page from before the buddies could be told what to speak saves them without it. */
const mute = v => { const o = plain(LR.withDefaults(v)); delete o.buddy.speak; return o; };
test('an older page saved the buddies without their language: the choice stays here, and goes back to the account', async () => {
  const p = page(), c = cloud({ buddy: { who: ['dog'], speak: 'en' }, weeks: 2 }); await p.L.use(c, 'a'); assert.equal(p.L.get().buddy.speak, 'en');
  c.value = mute({ weeks: 5, buddy: { who: ['ox', 'pig'] } }); c.at = '2026-12-24T01:00:00+00:00'; const saves = c.saves; assert.equal(await p.L.pull(), true); await p.wait();
  assert.deepEqual([p.weeks(), p.L.get().buddy.who.join(), p.L.get().buddy.speak], [5, 'ox,pig', 'en'], 'what the older page changed is taken, who it chose too');
  assert.equal(c.saves, saves + 1, 'written back once'); assert.deepEqual([c.value.weeks, c.value.buddy.who.join(), c.value.buddy.speak], [5, 'ox,pig', 'en']);
  assert.equal(await p.L.pull(), true); await p.wait(); assert.equal(c.saves, saves + 1, 'and not again');
});
test('an older page saved while a change waited here: both stay, the language too', async () => {
  const p = page(), c = cloud({ buddy: { speak: 'zh' } }); await p.L.use(c, 'a'); c.value = mute({ weeks: 5 }); c.at = '2026-12-24T01:00:00+00:00';
  p.L.set({ cover: true }); await p.wait(); assert.deepEqual([p.weeks(), p.L.get().cover, p.L.get().buddy.speak], [5, true, 'zh']); assert.deepEqual([c.value.weeks, c.value.cover, c.value.buddy.speak], [5, true, 'zh']);
});
test('the language was set back on a page that knows it: that is taken as it is; and where nobody chose, an older copy is left alone', async () => {
  const p = page(), c = cloud({ buddy: { speak: 'en' } }); await p.L.use(c, 'a'); c.value = plain(LR.withDefaults({ weeks: 3 })); c.at = '2026-12-24T01:00:00+00:00'; assert.equal(c.value.buddy.speak, 'app'); const saves = c.saves;
  await p.L.pull(); await p.wait(); assert.deepEqual([p.weeks(), p.L.get().buddy.speak, c.saves], [3, 'app', saves]);
  const q = page(), d = cloud(mute({ weeks: 5 })); await q.L.use(d, 'a'); await q.wait(); assert.deepEqual([q.weeks(), q.L.get().buddy.speak, d.saves, 'speak' in d.value.buddy], [5, 'app', 0, false]);
  /* Chosen on another device meanwhile: it comes here like any other choice. */
  const r = page(), e = cloud({ buddy: { speak: 'en' } }); await r.L.use(e, 'a'); e.value = plain(LR.withDefaults({ buddy: { speak: 'zh' } })); await r.L.pull(); assert.equal(r.L.get().buddy.speak, 'zh');
});
test('two devices each added a guest, and one of them took somebody off: every change stays', async () => {
  const start = { ...GUESTS, guests: [{ id: 'mei@example.com' }, { id: 'old@example.com' }] }, p = page(), c = cloud({ cal: start }); await p.L.use(c, 'a');
  c.value = plain(LR.withDefaults({ cal: { ...start, guests: [{ id: 'mei@example.com' }, { id: 'sam@example.com' }], at: '2026-12-24T01:00:00.000Z' } })); c.at = '2026-12-24T01:00:00+00:00';
  p.L.set({ cal: { ...p.L.get().cal, guests: [...start.guests, { id: 'kim@example.org' }], at: '2026-12-24T01:05:00.000Z' } }); await p.wait();
  assert.deepEqual(who(p.L.get().cal), ['kim@example.org', 'mei@example.com', 'sam@example.com']); assert.deepEqual(who(c.value.cal), ['kim@example.org', 'mei@example.com', 'sam@example.com']);
});

/* ---------- the Appearance page of Settings: Theme, Background and Cards in one ---------- */
function appearance(kept, theme = 'light') {
  const p = page(kept), heard = {}, themes = [], box = { addEventListener: (t, f) => { heard[t] = f; } }; let html = '', where = 'appearance';
  p.root.dataset.theme = theme; p.ctx.Settings.page = () => where; p.ctx.Motion.morph = (el, h) => { html = h; }; p.ctx.document.querySelector = k => k === '#setMine' ? box : null; p.ctx.document.body = { append() {} };
  p.ctx.setTheme = t => { themes.push(t); p.root.dataset.theme = t; }; p.L.start(); p.L.panel();
  return { ...p, themes, html: () => html, to: w => { where = w; p.L.panel(); }, press: dataset => heard.click({ target: { closest: () => ({ dataset }) } }), slide: target => heard.input({ target: Object.assign(target, { matches: () => false }) }), change: target => heard.change({ target: { matches: () => false, ...target } }) };
}
const heads = h => [...h.matchAll(/<h4 class="gh"([^>]*)>([^<]+)<\/h4>/g)].map(m => m[2]), order = (h, ...l) => l.map(x => { const i = h.indexOf(x); assert.ok(i >= 0, x); return i; }).every((n, i, a) => !i || a[i - 1] < n);
test('Appearance is one page: Theme, Page background, Calendar background and Cards under headings of the usual kind, in that order', () => {
  const h = appearance().html(); assert.deepEqual(heads(h), ['Theme', 'Page background', 'Calendar background', 'Cards'], 'the two backgrounds have a name each');
  assert.ok(order(h, '>Theme</h4>', 'data-thm="light"', '>Page background</h4>', 'data-key="pgv"', 'data-bgp=""', 'data-bgp="1"', 'id="lkFest"', '>Calendar background</h4>', 'data-key="bgv"', 'data-bgm="waves"', 'id="lkSpeed"', '>Calendar opacity</label>', 'id="lkOpacity"', 'data-bgs="0"', 'data-row="bg.c1"', 'Only inside the calendar, board, to-do and workload.', '>Cards</h4>', 'class="lk-now"', 'data-by="type"', 'data-row="type.reels"', '>Stage icons</span>', 'data-irow="pre"'), 'each section holds what its page held');
  /* The stage icons belong to Cards: named by a row at the top of their own group, the way every other row is named. */
  assert.match(h, /<div class="grp" data-key="ig"><div class="gr"><span class="gl">Stage icons<\/span><div class="gv"><\/div><\/div><div class="ict" role="group" aria-label="Stages">/); assert.doesNotMatch(h, /<h4[^>]*>Stage icons/);
  /* Where the old names of the two pages land (settings.js). */
  assert.match(h, /<h4 class="gh" data-key="ph" data-sec="bg">Page background<\/h4>/); assert.match(h, /<h4 class="gh" data-key="ch" data-sec="cards">Cards<\/h4>/);
  /* Each piece is told apart by its own key, so nothing of one section is taken for a piece of the other when the page is drawn again. */
  const keys = [...h.matchAll(/<(?:h4|div|p)[^>]* data-key="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(keys).size, keys.length, keys.join());
});
test('everything on it works as it did on the two pages: the style of the background, the colours, what colours the cards, the icons', () => {
  const p = appearance(); p.press({ bgm: 'still' }); assert.equal(p.L.get().bg.mode, 'still'); assert.doesNotMatch(p.html(), /id="lkSpeed"/); p.press({ bgs: '3' }); assert.equal(p.L.get().bg.c1, LR.SETS[3][1]);
  p.press({ by: 'stage' }); assert.equal(p.L.get().by, 'stage'); assert.match(p.html(), /data-row="stage\.shoot"/); p.press({ row: 'stage.shoot' }); assert.match(p.html(), /data-key="p:stage\.shoot"/); p.press({ sw: '#2F4B8F' }); assert.equal(p.L.get().stage.shoot, '#2F4B8F');
  /* Reset is where it was: with the one colour or icon that was changed. There never was one for a whole page. */
  assert.equal((p.html().match(/data-back/g) || []).length, 1); p.press({ back: '' }); assert.equal(p.L.get().stage.shoot, LR.DEFAULT.stage.shoot); assert.doesNotMatch(p.html(), /data-back/);
  p.press({ row: 'bg.c2' }); assert.match(p.html(), /data-key="p:bg\.c2"/); assert.doesNotMatch(p.html(), /data-key="p:stage/, 'one colour is open at a time, on the whole page');
  p.press({ irow: 'edit' }); p.press({ ic: 'wand' }); assert.equal(p.L.get().icon.edit, 'wand');
});
test('the two backgrounds do not touch each other: a picture behind the page leaves the colours of the calendar, and a style of the calendar leaves the picture', () => {
  const p = appearance(), ID = '0b9f7c1e-1111-4222-8333-944445555666.webp'; p.ctx.window.BackdropRules = require('../js/backdrop-rules.js'); p.ctx.window.Backdrop = { active: x => !!x.on, look() {}, remove() {} }; p.L.set({ pic: { on: true, id: ID, low: .1, high: .8 } }); p.L.panel();
  assert.equal(p.root.dataset.pic, 'on'); assert.equal(p.root.dataset.bg, 'waves'); assert.match(p.html(), /data-bgm="waves" class="on"/); assert.match(p.html(), /id="lkSpeed"/); assert.match(p.html(), /data-row="bg\.c1"/);
  p.press({ bgm: 'still' }); assert.equal(p.L.get().pic.on, true); assert.equal(p.root.dataset.bg, 'still'); p.press({ bgp: '' }); assert.equal(p.L.get().pic.on, false); assert.equal(p.L.get().bg.mode, 'still'); assert.equal(p.L.get().pic.id, ID, 'kept, to be chosen again'); p.press({ bgp: '1' }); assert.equal(p.L.get().pic.on, true);
});
test('the sample of the page shows what a festival moves behind it, around the calendar and in it', () => {
  const h = appearance().html(); assert.match(h, /class="lk-page"[^>]*><canvas data-of="page"><\/canvas><b>Page<\/b><span class="lk-mini"><canvas data-of="mini"><\/canvas>/);
  const css = require('fs').readFileSync(require('path').join(__dirname, '../css/app.css'), 'utf8'); assert.match(css, /\.fest\[data-of\]\{width:100%;height:100%\}/); assert.match(css, /:root\[data-fest\]:not\(\[data-fest=""\]\) \.fest\{display:block\}/, 'nothing when it is switched off, or no festival is on');
});
test('Theme is the Dark mode of the account menu, as a choice of two: Light or Dark and nothing else, and it says where it is kept', () => {
  const p = appearance(), part = () => p.html().slice(0, p.html().indexOf('data-sec="bg"')), seg = on => `<div class="gr"><span class="gl">Theme</span><div class="gv"><div class="seg" role="group" aria-label="Theme"><i class="thumb" data-live></i><button type="button" data-thm="light" class="${on === 'light' ? 'on' : ''}" aria-pressed="${on === 'light'}">Light</button><button type="button" data-thm="dark" class="${on === 'dark' ? 'on' : ''}" aria-pressed="${on === 'dark'}">Dark</button></div></div></div>`;
  assert.ok(part().includes(seg('light')), part()); assert.equal((part().match(/<(input|select|button)/g) || []).length, 2, 'two choices, no switch'); assert.doesNotMatch(p.html(), /lkDark|Dark mode/);
  assert.match(part(), /Kept on this device\. The rest of this page goes with your account\./); p.press({ thm: 'dark' }); assert.deepEqual(p.themes, ['dark']); assert.ok(part().includes(seg('dark')), 'drawn again, with the ready-made colours in the dark'); p.press({ thm: 'light' }); assert.deepEqual(p.themes, ['dark', 'light']); assert.ok(part().includes(seg('light')));
  p.press({ thm: 'sepia' }); assert.equal(p.themes.at(-1), 'light', 'only the two the setting knows');
  assert.ok(appearance(undefined, 'dark').html().includes(seg('dark'))); assert.ok(!('theme' in p.L.get()), 'not a part of My view: it does not go with the account');
});
test('the list of Settings says in short how it looks: light or dark, and the colours of the cards', () => {
  const p = appearance(), dots = h => (h.match(/class="swd/g) || []).length; assert.match(p.L.glance(), /^Light<span class="nd">/); assert.equal(dots(p.L.glance()), 3); p.L.set({ by: 'stage' }); assert.equal(dots(p.L.glance()), 5); assert.match(appearance(undefined, 'dark').L.glance(), /^Dark</);
});
test('the buddies keep their own page, and any other page of Settings leaves My view alone', () => {
  const p = appearance(); p.ctx.window.Buddy = { look() {}, panel: () => '<div>the buddies</div>' }; p.to('buddy'); assert.equal(p.html(), '<div>the buddies</div>'); let drew = 0; p.ctx.Settings.draw = () => { drew++; };
  for (const w of ['profile', 'notion', '', 'cards', 'bg']) { p.to(w); assert.equal(p.html(), '<div>the buddies</div>', w); } assert.equal(drew, 5);
});

/* ---------- a festival ---------- */
const on = async (id, f) => { DAY = { id, hello: true, until: new Date(2026, 11, 26) }; try { await f(); } finally { DAY = null; } };
test('on a festival the background dresses up by itself: its water, its drawings, which way they drift; the day after it is as it was', async () => {
  await on('christmas', () => { const p = page(); p.L.draw(); assert.equal(p.root.dataset.fest, 'christmas'); assert.equal(p.root.dataset.bg, 'waves'); assert.equal(p.L.fest().id, 'christmas'); });
  const p = page(); p.L.draw(); assert.equal(p.root.dataset.fest, ''); assert.equal(p.L.fest(), null);
});
test('at New Year more of the gold comes through a light panel; not in the dark, not on another day, and the ends of the slider mean what they say', async () => {
  const css = o => { const p = page(); p.L.set({ bg: { ...LR.DEFAULT.bg, opacity: o } }); return p.css(); }, day = s => (s.match(/:root:not\(\[data-theme=dark\]\)\{--fest:([\d.]+)\}/) || [])[1];
  await on('newyear', () => { assert.ok(+day(css(70)) > LR.sheer(70).fest); assert.equal(+day(css(40)), 1); assert.equal(+day(css(100)), 0); });
  await on('christmas', () => assert.equal(day(css(70)), undefined));
});
test('it moves for everybody until somebody switches the festival background off; the buddies keep the festival either way; with a clean background the motion is all there is', async () => {
  await on('cny', async () => {
    const p = page({ look: { fest: false } }); p.L.draw(); assert.equal(p.L.fest().id, 'cny'); assert.equal(p.root.dataset.fest, 'cny'); assert.ok(!('fest' in p.L.get()));
    p.L.set({ festbg: false }); assert.equal(p.root.dataset.fest, ''); assert.equal(p.L.fest().id, 'cny'); p.L.set({ festbg: true }); assert.equal(p.root.dataset.fest, 'cny');
    const q = page(); q.L.set({ bg: { ...LR.DEFAULT.bg, mode: 'clean' } }); assert.equal(q.root.dataset.fest, 'cny'); assert.equal(q.root.dataset.bg, 'clean');
  });
});
test('any festival can be tried, but only on this computer', () => {
  const at = (hostname, search) => { const box = new Map(), p = page(); p.ctx.location = { hostname, search }; p.ctx.URLSearchParams = URLSearchParams; p.ctx.sessionStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }; return p.L.fest()?.id; };
  assert.deepEqual([at('localhost', '?fest=halloween'), at('localhost', '?fest=x'), at('inhousemarketinghub.github.io', '?fest=halloween')], ['halloween', undefined, undefined]);
});
test('the tutorial was seen: an older page that saves without it, or another device that finished another lesson, does not bring the welcome card back', async () => {
  const p = page(), c = cloud({ weeks: 2 }); await p.L.use(c, 'a'); assert.equal(p.L.get().tour.seen, false); p.L.set({ tour: { seen: true, done: { tour: true } } }); await p.wait(); assert.deepEqual(c.value.tour, { seen: true, done: { tour: true } }, 'kept with the account');
  const bare = plain(c.value); delete bare.tour; c.value = { ...bare, weeks: 5 }; c.at = new Date(Date.now() + 60000).toISOString(); await p.L.pull(); await p.wait(); assert.equal(p.weeks(), 5); assert.equal(p.L.get().tour.seen, true); assert.equal(c.value.tour.seen, true, 'and it goes back to the account');
  const q = page(); await q.L.use(c, 'a'); assert.equal(q.L.get().tour.seen, true, 'on another computer too'); q.L.set({ tour: { seen: true, done: { tour: true, phone: true } } }); p.L.set({ tour: { seen: true, done: { signs: true, tour: true } } }); await q.wait(); await p.wait(); assert.deepEqual(c.value.tour, { seen: true, done: { phone: true, signs: true, tour: true } });
});
test('a page from before the kinds of notifications saves the view without them: what was switched off stays off', async () => {
  const p = page(), c = cloud({ weeks: 2 }); await p.L.use(c, 'a'); p.L.set({ notify: { ...p.L.get().notify, late: false } }); await p.wait(); assert.equal(c.value.notify.late, false); const bare = plain(c.value); delete bare.notify; c.value = { ...bare, weeks: 5 }; c.at = new Date(Date.now() + 60000).toISOString();
  await p.L.pull(); await p.wait(); assert.equal(p.weeks(), 5); assert.equal(p.L.get().notify.late, false); assert.equal(c.value.notify.late, false);
});
