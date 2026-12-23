/* What a person may change about how the schedule looks, and what is made of it. */
const test = require('node:test'), assert = require('node:assert/strict'), LR = require('../js/look-rules.js');
const ICONS = { list: 1, camera: 1, scissors: 1, picture: 1, upload: 1, folder: 1, star: 1 }, D = LR.DEFAULT, get = raw => LR.withDefaults(raw, ICONS), PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('nothing saved yet: Reels blue, Post pink, General clear glass, the whole month, nothing covered', () => {
  for (const raw of [null, undefined, '', 5, [], {}]) assert.deepEqual(get(raw), { ...D });
  assert.deepEqual([D.by, D.type, D.weeks, D.cover], ['type', { reels: '#70D4E5', post: '#F692BE', general: 'glass' }, 0, false]);
});
test('what was chosen stays, and only that', () => {
  const v = get({ by: 'stage', type: { reels: '#123abc' }, stage: { edit: 'glass' }, icon: { shoot: 'star' }, weeks: 3, cover: true, remind: '09:30', other: 1 });
  assert.deepEqual(v, { by: 'stage', type: { ...D.type, reels: '#123ABC' }, stage: { ...D.stage, edit: 'glass' }, icon: { ...D.icon, shoot: 'star' }, weeks: 3, cover: true, remind: '09:30' }); assert.deepEqual(get(v), v);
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
test('the time of the reminder: every half hour of the morning, 8:00 when it is anything else', () => {
  assert.deepEqual([LR.TIMES[0], LR.TIMES.at(-1), LR.TIMES.length], ['06:00', '12:00', 13]); assert.equal(LR.DEFAULT.remind, '08:00'); assert.equal(LR.withDefaults({ remind: '09:30' }).remind, '09:30');
  for (const v of ['9:30', '05:30', '12:30', '08:15', 8, null, {}]) assert.equal(LR.withDefaults({ remind: v }).remind, '08:00', String(v)); assert.deepEqual(['08:00', '11:30'].map(LR.clock), ['8:00', '11:30']);
});
