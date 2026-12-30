/* What a person may change about how the schedule looks, and what is made of it. */
const test = require('node:test'), assert = require('node:assert/strict'), LR = require('../js/look-rules.js');
const ICONS = { list: 1, camera: 1, scissors: 1, picture: 1, upload: 1, folder: 1, star: 1 }, D = LR.DEFAULT, get = raw => LR.withDefaults(raw, ICONS), PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('nothing saved yet: Reels blue, Post pink, General clear glass, the whole month, nothing covered', () => {
  for (const raw of [null, undefined, '', 5, [], {}]) assert.deepEqual(get(raw), { ...D });
  assert.deepEqual([D.by, D.type, D.weeks, D.cover], ['type', { reels: '#70D4E5', post: '#F692BE', general: 'glass' }, 0, false]);
});
test('what was chosen stays, and only that', () => {
  const v = get({ by: 'stage', type: { reels: '#123abc' }, stage: { edit: 'glass' }, icon: { shoot: 'star' }, weeks: 3, cover: true, remind: '09:30', other: 1 });
  assert.deepEqual(v, { by: 'stage', type: { ...D.type, reels: '#123ABC' }, stage: { ...D.stage, edit: 'glass' }, icon: { ...D.icon, shoot: 'star' }, weeks: 3, cover: true, remind: '09:30', bg: { ...D.bg }, buddy: { ...D.buddy }, me: { ...D.me }, fed: [], cal: { ...D.cal }, tour: { ...D.tour }, notify: { ...D.notify }, lang: 'en', bell: { on: false, by: '', gone: {} }, pic: { ...D.pic }, festbg: true }); assert.deepEqual(get(v), v);
});
test('a value that makes no sense falls back to the default of that one thing', () => {
  const v = get({ by: 'brand', type: { reels: 'red; } body { display:none', post: 7 }, icon: { shoot: 'constructor', edit: 'toString', pre: null }, weeks: 99, cover: 'yes' }); assert.deepEqual(v, { ...D });
  assert.deepEqual([-1, 0, 1, 8, 9, '4', 2.4, 'x', null].map(weeks => get({ weeks }).weeks), [0, 0, 1, 8, 0, 4, 2, 0, 0]);
});
test('an icon of your own is a small PNG the page drew itself, nothing else gets onto the page', () => {
  assert.equal(get({ icon: { shoot: PNG } }).icon.shoot, PNG);
  for (const bad of ['https://x.test/a.png', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', PNG + '" onerror="alert(1)', 'data:image/png;base64,' + 'A'.repeat(LR.MAX_ICON), '', 5]) assert.equal(get({ icon: { shoot: bad } }).icon.shoot, 'camera', String(bad).slice(0, 40));
});

test('a colour code, however it is typed', () => {
  assert.deepEqual(['70d4e5', '#7de', ' #70D4E5 ', '#70D4E', 'blue', '', null, '#12345G'].map(LR.hex), ['#70D4E5', '#77DDEE', '#70D4E5', '', '', '', '', '']);
});
test('to the spectrum and back: the same colour', () => {
  for (const h of [...LR.SWATCHES.slice(1), '#000000', '#FFFFFF', '#808080', '#FF0000', '#00FF00', '#0000FF']) { const k = LR.toHsl(h), back = LR.rgb(LR.fromHsl(k.h, k.s, k.l)); LR.rgb(h).forEach((n, i) => assert.ok(Math.abs(n - back[i]) <= 1, h)); }
});
test('words on a card can be read in every colour: dark words on light ones, white words on dark ones', () => {
  const on = (c, a) => c.map(n => n * a + 255 * (1 - a)), INK = [4, 50, 47];
  for (let h = 0; h < 360; h += 15) for (const l of [.08, .2, .35, .5, .65, .8, .95]) {
    const p = LR.paint(LR.fromHsl(h, 1, l)), glass = on(p.c, .7); if (!p.deep) assert.ok(LR.contrast(glass, INK) >= 4.5, `${h} ${l}`); else assert.ok(LR.contrast(p.c, [255, 255, 255]) >= 3, `white on ${h} ${l}: ${LR.contrast(p.c, [255, 255, 255])}`);
    assert.ok(p.deep || LR.contrast(p.cd, glass) >= 3, `icon ${h} ${l}`);
  }
  assert.deepEqual([LR.paint('#70D4E5').deep, LR.paint('#2F4B8F').deep, LR.paint('glass').glass], [false, true, true]);
});
test('the colours offered are all different, clear glass first', () => { assert.equal(LR.SWATCHES[0], 'glass'); assert.equal(new Set(LR.SWATCHES).size, LR.SWATCHES.length); LR.SWATCHES.slice(1).forEach(s => assert.equal(LR.hex(s), s)); });
test('what the phone tells: everything at first, and only a plain no switches a kind off', () => {
  const all = { today: true, risk: true, late: true, week: true, plan: true, feedback: true }; assert.deepEqual(LR.DEFAULT.notify, all); for (const v of [undefined, null, 'x', [], { late: 'no' }, { late: 0 }, { other: false }]) assert.deepEqual(LR.withDefaults({ notify: v }).notify, all, JSON.stringify(v)); assert.deepEqual(LR.withDefaults({ notify: { late: false } }).notify, { ...all, late: false });
});
test('the time of the reminder: every half hour of the morning, 8:00 when it is anything else', () => {
  assert.deepEqual([LR.TIMES[0], LR.TIMES.at(-1), LR.TIMES.length], ['06:00', '12:00', 13]); assert.equal(LR.DEFAULT.remind, '08:00'); assert.equal(LR.withDefaults({ remind: '09:30' }).remind, '09:30');
  for (const v of ['9:30', '05:30', '12:30', '08:15', 8, null, {}]) assert.equal(LR.withDefaults({ remind: v }).remind, '08:00', String(v)); assert.deepEqual(['08:00', '11:30'].map(LR.clock), ['8:00', '11:30']);
});

/* ---------- the background ---------- */
const over = (c, o, a) => c.map((x, i) => x * (1 - a) + o[i] * a), PANEL = { light: [251, 252, 250], dark: [14, 35, 33] };
/* A walk through every hue, pale to dark, dull to loud, and the ones people pick first. */
const MANY = ['#FFFFFF', '#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FFD21F', '#7F7F7F', ...LR.SWATCHES.filter(v => v !== 'glass')]; for (let h = 0; h < 360; h += 24) for (const s of [.35, 1]) for (const l of [.15, .5, .85]) MANY.push(LR.fromHsl(h, s, l));

test('the background: waves in blue and pink until somebody picks something else', () => {
  assert.deepEqual(D.bg, { mode: 'waves', c1: '#86D4E0', c2: '#F6AACC', c3: 'glass', speed: 10, opacity: 40 });
  assert.deepEqual(get({ bg: { mode: 'still', c1: '#abcdef', c3: '#123' } }).bg, { mode: 'still', c1: '#ABCDEF', c2: '#F6AACC', c3: '#112233', speed: 10, opacity: 40 });
  for (const bg of [null, 4, 'x', { mode: 'storm', c1: 'url(x)', c2: 9 }]) assert.deepEqual(get({ bg }).bg, D.bg); assert.deepEqual(get({ bg: { mode: 'clean' } }).bg.mode, 'clean');
});
test('six pools of water in the chosen colours: one, two or three of them, or none at all', () => {
  const kinds = bg => { const w = LR.water({ mode: 'waves', c1: 'glass', c2: 'glass', c3: 'glass', ...bg }); return w && [w.light.length, w.dark.length, new Set(w.light.map(o => String(o.c))).size]; };
  assert.deepEqual(kinds({ c1: '#86D4E0' }), [6, 6, 1]); assert.deepEqual(kinds({ c1: '#86D4E0', c2: '#F6AACC' }), [6, 6, 2]); assert.deepEqual(kinds({ c1: '#9DB4F5', c2: '#F7A8C4', c3: '#8FDCC0' }), [6, 6, 3]); assert.deepEqual(kinds({ c3: '#8FDCC0' }), [6, 6, 1]);
  assert.equal(kinds({}), null); assert.equal(LR.water({ ...D.bg, mode: 'clean' }), null);
});
test('the ready-made sets are all different, the first one is what everyone starts with', () => {
  assert.equal(LR.SETS.length, 8); assert.deepEqual(LR.SETS[0].slice(1), [D.bg.c1, D.bg.c2, D.bg.c3]); assert.equal(new Set(LR.SETS.map(s => s.slice(1).join())).size, 8);
  LR.SETS.forEach(([n, c1, c2, c3]) => assert.deepEqual(get({ bg: { mode: 'waves', c1, c2, c3 } }).bg, { mode: 'waves', c1, c2, c3, speed: 10, opacity: 40 }, n));
});
test('at rest: the same pools as a picture that stands still, over a plain panel', () => {
  const css = LR.rest(LR.water(D.bg), 'light', 1); assert.equal((css.match(/radial-gradient\(/g) || []).length, 6); assert.match(css, /rgba\(134,212,224,0\.500\)/); assert.match(css, /,rgb\(251 252 250\/1\)$/);
  assert.equal(LR.rest(null, 'light', 1), 'rgb(251 252 250/1)'); assert.equal(LR.rest(null, 'dark', 1), 'rgb(14 35 33/1)');
});
/* What the browser makes of those six gradients at one spot (they fade evenly from their middle to their edge). */
function seen(css, x, y, theme) {
  const l = [...css.matchAll(/radial-gradient\((\d+)% (\d+)% at (\d+)% (\d+)%,rgba\((\d+),(\d+),(\d+),([\d.]+)\),transparent\)/g)].map(m => m.slice(1).map(Number)).reverse(); let c = PANEL[theme];
  for (const [rx, ry, cx, cy, r, g, b, a] of l) c = over(c, [r, g, b], a * Math.max(0, 1 - Math.hypot((x - cx) / rx, (y - cy) / ry))); return c;
}
test('the small grey words stay readable on every colour somebody may pick, light and dark, moving and at rest', () => {
  const small = { light: [82, 103, 100], dark: [169, 186, 182] };
  for (const v of MANY) for (const other of ['glass', '#F6AACC', v]) { const w = LR.water({ mode: 'still', c1: v, c2: other, c3: 'glass' });
    for (const t of ['light', 'dark']) { w[t].forEach(o => assert.ok(LR.contrast(over(PANEL[t], o.c, o.a), small[t]) >= 4.5, `${v} ${t} ${o.c.map(Math.round)} ${o.a}`));
      for (const k of LR.CALM[t]) { const css = LR.rest(w, t, k); for (let x = 0; x <= 100; x += 10) for (let y = 0; y <= 100; y += 10) { const c = seen(css, x, y, t); assert.ok(LR.contrast(c, small[t]) >= 4.5, `${v}+${other} ${t} ${k} at ${x},${y}: ${c.map(Math.round)}`); } } } }
});

test('how fast the waves run: from slow to fast, in the middle the speed they always had', () => {
  assert.equal(LR.tempo(10), 1); assert.ok(LR.tempo(0) <= .35 && LR.tempo(0) >= .2); assert.ok(LR.tempo(LR.FASTEST) >= 2.8 && LR.tempo(LR.FASTEST) <= 4); for (let i = 1; i <= LR.FASTEST; i++) assert.ok(LR.tempo(i) > LR.tempo(i - 1));
  const speed = v => LR.withDefaults({ bg: { speed: v } }, {}).bg.speed; assert.deepEqual([speed(0), speed(3), speed('7'), speed(4.4), speed(20)], [0, 3, 7, 4, 20]); for (const v of [undefined, null, '', 'x', -1, 21, NaN, Infinity, {}]) assert.equal(speed(v), 10, String(v));
});

test('the usual guests are part of My view, and are cleaned like the rest', () => {
  const v = LR.withDefaults({ cal: { guests: [{ id: 'Mei@Example.com' }, { id: 'nobody' }], from: '09:00', to: '12:00', extra: 1 } });
  assert.deepEqual(v.cal, { guests: [{ id: 'mei@example.com' }], from: '09:00', to: '12:00', whole: false, place: {}, at: '', since: '' }); assert.deepEqual(LR.withDefaults({}).cal, LR.DEFAULT.cal);
});
test('how opaque the panels are is a number from 0 to 100; at the default they look as they always did, and more is always more', () => {
  const op = v => get({ bg: { opacity: v } }).bg.opacity; assert.deepEqual([0, 1, '40', 62.4, 100].map(op), [0, 1, 40, 62, 100]); for (const v of [undefined, null, '', 'x', -1, 101, NaN, true, {}]) assert.equal(op(v), D.bg.opacity, String(v));
  assert.deepEqual(LR.sheer(40), { paper: .4, pools: 1, sea: .5, fest: 1 }); assert.deepEqual(LR.sheer(100), { paper: 1, pools: 1, sea: 1, fest: 0 }); assert.deepEqual(LR.sheer(0), { paper: 0, pools: 0, sea: 0, fest: 1 });
  for (let o = 1; o <= 100; o++) { const a = LR.sheer(o - 1), b = LR.sheer(o); for (const k of ['paper', 'pools', 'sea']) assert.ok(b[k] >= a[k] && b[k] - a[k] < .03, k + o); assert.ok(b.fest <= a.fest && a.fest - b.fest < .03, 'fest' + o); }
  assert.match(LR.rest(null, 'light', 1, .4), /\/0?\.4\)$/);
});
