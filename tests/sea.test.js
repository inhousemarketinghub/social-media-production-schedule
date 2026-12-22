/* The moving gradient behind the schedule. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Sea = require('../js/sea.js');
const css = fs.readFileSync(path.join(__dirname, '../css/app.css'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');

const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const muted = { light: hex(css.match(/:root\{[\s\S]*?--muted:(#\w{6})/)[1]), dark: hex(css.match(/data-theme="dark"\]\{[\s\S]*?--muted:(#\w{6})/)[1]) };
const spots = [], times = []; for (let u = 0; u <= 1; u += .125) for (let v = 0; v <= 1; v += .125) spots.push([u, v]); for (let t = 0; t < 60; t += 1.7) times.push(t);

test('the small grey words stay readable on the water, at any moment, light and dark', () => {
  ['light', 'dark'].forEach(theme => times.forEach(t => spots.forEach(([u, v]) => {
    const c = Sea.color(u, v, u * 1.3, v * 2, t, theme); assert.ok(contrast(c, muted[theme]) >= 4.5, `${theme} ${u},${v} at ${t}s: ${c.map(Math.round)}`);
  })));
});
test('it moves, slowly: no spot jumps or flashes from one picture to the next', () => {
  let most = 0, moved = 0;
  times.forEach(t => spots.forEach(([u, v]) => {
    const a = Sea.color(u, v, u, v, t, 'light'), b = Sea.color(u, v, u, v, t + 1 / 30, 'light'), c = Sea.color(u, v, u, v, t + 3, 'light');
    most = Math.max(most, ...a.map((x, i) => Math.abs(x - b[i]))); moved = Math.max(moved, ...a.map((x, i) => Math.abs(x - c[i])));
  }));
  assert.ok(most < 1.5, 'biggest step ' + most); assert.ok(moved > 12, 'moves only ' + moved);
});
test('every table sits in a box that carries the colours, with water in it', () => {
  const wraps = app.match(/.{0,60}<div class="mx-wrap">/g); assert.equal(wraps.length, 2); wraps.forEach(w => assert.match(w, /\$\{Sea\.html\(\d+, \d+\)\}<div class="mx-wrap">$/));
  assert.match(css, /\.mx-box\{[^}]*background:var\(--scene\)/); assert.match(css, /prefers-contrast:more\)\{[\s\S]*?\.sea\{display:none\}/);
});
test('every week and the matrix have water behind them, and a still one is left when less motion is asked for', () => {
  assert.match(app, /<section class="wk[^`]*\$\{Sea\.html\(/); assert.match(app, /data-key="v:matrix">\$\{Sea\.html\(/);
  assert.match(css, /\.wk\{[^}]*background:var\(--scene\)/); assert.match(css, /prefers-reduced-motion:reduce\)\{[\s\S]*?\.sea\{display:none\}/);
});
test('the tide comes up: now and then colour reaches the top third of a panel, and it goes back out', () => {
  const far = t => Math.max(...[0, .1, .5, .6, .9, 1].map(u => { const c = Sea.color(u, .3, u, .6, t, 'light'); return 251 - Math.min(...c); })), all = times.map(far);
  assert.ok(Math.max(...all) > 22, 'highest ' + Math.max(...all)); assert.ok(Math.min(...all) < 10, 'lowest ' + Math.min(...all));
});
