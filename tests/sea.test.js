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

/* What lies between the water and the words in some places: the light of this week, and the total in Capacity. */
const over = (c, o, a) => c.map((x, i) => x * (1 - a) + o[i] * a), milk = { light: c => over(c, [255, 255, 255], .34), dark: c => over(c, [255, 255, 255], .04) };
const week = { light: [c => over(c, [255, 232, 140], .58), c => over(c, [255, 238, 170], .40)], dark: [c => over(c, [255, 184, 45], .15)] }, nowMuted = { light: muted.light, dark: hex(css.match(/data-theme="dark"\] \.mx tr\.now\{--muted:(#\w{6})/)[1]) };
test('the small grey words stay readable on the water, at any moment, light and dark', () => {
  ['light', 'dark'].forEach(theme => times.forEach(t => spots.forEach(([u, v]) => {
    const c = Sea.color(u, v, u * 1.3, v * 2, t, theme), say = n => `${theme} ${n} ${u},${v} at ${t}s: ${c.map(Math.round)}`;
    assert.ok(contrast(c, muted[theme]) >= 4.5, say('plain')); assert.ok(contrast(milk[theme](c), muted[theme]) >= 4.5, say('total'));
    week[theme].forEach(f => assert.ok(contrast(f(c), nowMuted[theme]) >= 4.5, say('this week')));
  })));
});
test('it moves so that anyone sees it, and still no spot jumps or flashes from one picture to the next', () => {
  ['light', 'dark'].forEach(theme => {
    let most = 0, moved = 0; const far = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
    times.forEach(t => spots.forEach(([u, v]) => { const at = s => Sea.color(u, v, u, v, t + s, theme), a = at(0); most = Math.max(most, far(a, at(1 / 30))); moved += far(a, at(2)); }));
    moved /= times.length * spots.length; assert.ok(most < 3, theme + ' biggest step ' + most); assert.ok(moved > (theme === 'dark' ? 10 : 15), theme + ' moves only ' + moved);
  });
});
test('every table sits in a box that carries the colours, with water in it', () => {
  const wraps = app.match(/.{0,60}<div class="mx-wrap">/g); assert.equal(wraps.length, 2); wraps.forEach(w => assert.match(w, /\$\{Sea\.html\(\d+, \d+\)\}<div class="mx-wrap">$/));
  assert.match(css, /\.mx-box\{[^}]*background:var\(--scene\)/); assert.match(css, /prefers-contrast:more\)\{[\s\S]*?\.sea\{display:none\}/);
});
test('every week and the matrix have water behind them, and a still one is left when less motion is asked for', () => {
  assert.match(app, /<section class="wk[^`]*\$\{Sea\.html\(/); assert.match(app, /data-key="v:matrix">\$\{Sea\.html\(/);
  assert.match(css, /\.wk\{[^}]*background:var\(--scene\)/); assert.match(css, /prefers-reduced-motion:reduce\)\{[\s\S]*?\.sea\{display:none\}/);
});
/* How far from the plain panel a colour is. */
const depth = (u, v, t, theme) => { const c = Sea.color(u, v, u, v * 1.2, t, theme), base = theme === 'dark' ? [14, 35, 33] : [251, 252, 250]; return Math.max(...c.map((x, i) => Math.abs(x - base[i]))); };
const row = (v, t, theme) => { let s = 0; for (let u = 0; u <= 1; u += .125) s += depth(u, v, t, theme); return s / 9; }, mean = l => l.reduce((a, b) => a + b, 0) / l.length;
test('the whole calendar has water, the top rows as much as the bottom ones', () => {
  ['light', 'dark'].forEach(theme => {
    const at = [.02, .15, .3, .5, .7, .85, .98].map(v => mean(times.map(t => row(v, t, theme)))); assert.ok(Math.min(...at) > .7 * Math.max(...at), theme + ' top to bottom ' + at.map(Math.round));
    /* White is one of the three colours, but at any moment there is some blue or red somewhere in the top quarter and somewhere in the bottom one. */
    times.forEach(t => [[.02, .1, .17, .25], [.75, .83, .9, .98]].forEach(vs => { const m = Math.max(...vs.map(v => row(v, t, theme))); assert.ok(m > (theme === 'dark' ? 12 : 15), `${theme} ${vs[0]} at ${t}s: ${m}`); }));
  });
});
test('only blue, red and the plain panel: no green, and no purple where the two meet', () => {
  ['light', 'dark'].forEach(theme => { const base = theme === 'dark' ? [14, 35, 33] : [251, 252, 250], ends = theme === 'dark' ? [[20, 140, 165], [190, 60, 120]] : [[134, 212, 224], [246, 170, 204]];
    times.forEach(t => spots.forEach(([u, v]) => {
      const c = Sea.color(u, v, u, v, t, theme), d = c.map((x, i) => x - base[i]); if (Math.hypot(...d) < 3) return;
      /* The way from the plain panel to the colour points straight at the blue or straight at the red. */
      const near = Math.max(...ends.map(e => { const w = e.map((x, i) => x - base[i]); return w.reduce((a, x, i) => a + x * d[i], 0) / Math.hypot(...w) / Math.hypot(...d); }));
      assert.ok(near > .99, `${theme} ${u},${v} at ${t}s: ${c.map(Math.round)}`);
    })); });
  assert.doesNotMatch(css.match(/--scene:([^;]+);/g).join(), /152,221,157|60,150,90/);
});
test('the still picture for people who asked for less motion covers the top too', () => {
  const scenes = [...css.matchAll(/--scene:([^;]+);/g)]; assert.equal(scenes.length, 2);
  scenes.forEach(([, v]) => { const ys = [...v.matchAll(/at \d+% (\d+)%/g)].map(m => Number(m[1])); assert.ok(ys.some(y => y <= 15) && ys.some(y => y >= 85), String(ys)); });
});
