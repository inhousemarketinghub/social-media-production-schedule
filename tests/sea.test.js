/* The moving gradient behind the schedule. */
require('./words.js');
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
  assert.match(app, /<section class="wk[^`]*\$\{Sea\.html\(/); assert.match(app, /data-key="v:matrix"><div class="mx-hd"[^`]*<\/div>\$\{Sea\.html\(/);
  assert.match(css, /\.wk\{[^}]*background:var\(--scene\)/); assert.match(css, /prefers-reduced-motion:reduce\)\{[\s\S]*?\.sea\{display:none\}/);
});
/* How far from the plain panel a colour is. */
const depth = (u, v, t, theme) => { const c = Sea.color(u, v, u, v * 1.2, t, theme), base = theme === 'dark' ? [14, 35, 33] : [251, 252, 250]; return Math.max(...c.map((x, i) => Math.abs(x - base[i]))); };
const row = (v, t, theme) => { let s = 0; for (let u = 0; u <= 1; u += .125) s += depth(u, v, t, theme); return s / 9; }, mean = l => l.reduce((a, b) => a + b, 0) / l.length;
test('the whole calendar has water, the top rows as much as the bottom ones', () => {
  ['light', 'dark'].forEach(theme => {
    const at = [.02, .15, .3, .5, .7, .85, .98].map(v => mean(times.map(t => row(v, t, theme)))); assert.ok(Math.min(...at) > .7 * Math.max(...at), theme + ' top to bottom ' + at.map(Math.round));
    /* At any moment there is colour somewhere in the top quarter and somewhere in the bottom one. */
    times.forEach(t => [[.02, .1, .17, .25], [.75, .83, .9, .98]].forEach(vs => { const m = Math.max(...vs.map(v => row(v, t, theme))); assert.ok(m > (theme === 'dark' ? 16 : 26), `${theme} ${vs[0]} at ${t}s: ${m}`); }));
  });
});
test('blue, red and white only: nothing is greener than the blue', () => {
  ['light', 'dark'].forEach(theme => times.forEach(t => spots.forEach(([u, v]) => { const [, g, b] = Sea.color(u, v, u, v, t, theme), d = theme === 'dark' ? [35, 33] : [252, 250]; assert.ok(g - d[0] <= b - d[1] + .5, `${theme} ${u},${v} at ${t}s: ${g} ${b}`); })));
  assert.doesNotMatch(css.match(/--scene:([^;]+);/g).join(), /152,221,157|60,150,90/);
});
test('blue runs into red without a white line between them', () => {
  /* Walk across the panel along one crest. Between a clearly blue spot and a clearly red one the colour never drops away. */
  ['light', 'dark'].forEach(theme => { const base = theme === 'dark' ? [14, 35, 33] : [251, 252, 250], strong = c => Math.hypot(...c.map((x, i) => x - base[i])); let worst = 1, met = 0;
    times.forEach(t => { for (let v = 0; v <= 1; v += .1) { const l = []; for (let u = 0; u <= 1.001; u += .02) l.push(Sea.color(u, v, 0, 0, t, theme));
      for (let i = 0; i + 15 < l.length; i++) { const a = l[i], b = l[i + 15], red = c => c[0] - base[0] > c[2] - base[2]; if (red(a) === red(b)) continue;
        const ends = Math.min(strong(a), strong(b)); if (ends < (theme === 'dark' ? 12 : 20)) continue; met++; worst = Math.min(worst, Math.min(...l.slice(i, i + 16).map(strong)) / ends); } } });
    assert.ok(met > 20, theme + ' blue and red never met'); assert.ok(worst > .5, `${theme} fades to ${worst.toFixed(2)} of its strength`); });
});
test('the still picture for people who asked for less motion covers the top too', () => {
  const scenes = [...css.matchAll(/--scene:([^;]+);/g)]; assert.equal(scenes.length, 2);
  scenes.forEach(([, v]) => { const ys = [...v.matchAll(/at \d+% (\d+)%/g)].map(m => Number(m[1])); assert.ok(ys.some(y => y <= 15) && ys.some(y => y >= 85), String(ys)); });
});

/* ---------- the colours somebody picked ---------- */
const LR = require('../js/look-rules.js'), all = theme => times.slice(0, 12).flatMap(t => spots.map(([u, v]) => Sea.color(u, v, u, v, t, theme)));
test('the colours everyone starts with are the ones the water always had', () => {
  ['light', 'dark'].forEach(theme => { const was = all(theme); Sea.use(LR.water(LR.DEFAULT.bg), true); assert.deepEqual(all(theme), was); });
});
test('in the light of this week the small words stay readable on any colour, at any moment', () => {
  const list = ['#FFD21F', '#FF0000', '#00FF00', '#0000FF', '#FFFFFF', '#000000', ...LR.SETS.flatMap(s => s.slice(1)).filter(v => v !== 'glass')];
  try { for (const v of list) { Sea.use(LR.water({ mode: 'waves', c1: v, c2: v, c3: 'glass' }), true);
    ['light', 'dark'].forEach(theme => times.slice(0, 9).forEach(t => spots.forEach(([u, w]) => { const c = Sea.color(u, w, u * 1.3, w * 2, t, theme); assert.ok(contrast(c, muted[theme]) >= 4.5, `${v} ${theme}`); assert.ok(contrast(milk[theme](c), muted[theme]) >= 4.5, `${v} ${theme} total`); week[theme].forEach(f => assert.ok(contrast(f(c), nowMuted[theme]) >= 4.5, `${v} ${theme} this week ${contrast(f(c), nowMuted[theme]).toFixed(2)}`)); }))); }
  } finally { Sea.use(LR.water(LR.DEFAULT.bg), true); }
});
test('still and clean: nothing is drawn any more, and waves starts it again', () => {
  const vm = require('node:vm'), asked = [], pane = { width: 2, height: 2, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 9, width: 9, height: 9 }), drawn: 0, getContext: () => ({ createImageData: () => ({ data: [] }), putImageData: () => { pane.drawn++; } }) };
  const ctx = { matchMedia: () => ({ matches: false, addEventListener() {} }), document: { getElementsByClassName: () => [pane], documentElement: { getAttribute: () => 'light' } }, requestAnimationFrame: f => asked.push(f), addEventListener() {}, innerHeight: 9, scrollX: 0, scrollY: 0 }; ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/sea.js'), 'utf8'), ctx); let now = 0; const run = () => { const l = asked.splice(0); now += 100; l.forEach(f => f(now)); return l.length; }, w = LR.water(LR.DEFAULT.bg);
  ctx.Sea.wake(); run(); run(); assert.equal(pane.drawn, 2); ctx.Sea.use(w, false); run(); assert.equal(run(), 0); assert.equal(pane.drawn, 2); ctx.Sea.wake(); assert.equal(run(), 0);
  ctx.Sea.use(null, true); ctx.Sea.wake(); assert.equal(run(), 0); ctx.Sea.use(w, true); ctx.Sea.wake(); run(); assert.equal(pane.drawn, 3);
});

test('where two or three chosen colours run into each other the small words stay readable too', () => {
  const list = LR.SWATCHES.filter(v => v !== 'glass'), some = spots.filter((_, i) => i % 3 === 0), few = times.filter((_, i) => i % 4 === 0); let worst = [9];
  const look = (c1, c2, c3) => { Sea.use(LR.water({ mode: 'waves', c1, c2, c3 }), true); ['light', 'dark'].forEach(theme => few.forEach(t => some.forEach(([u, v]) => { const c = Sea.color(u, v, u * 1.3, v * 2, t, theme); [[c, muted[theme]], [milk[theme](c), muted[theme]], ...week[theme].map(f => [f(c), nowMuted[theme]])].forEach(([x, w]) => { const k = contrast(x, w); if (k < worst[0]) worst = [k, c1, c2, c3, theme]; }); }))); };
  try { list.forEach((a, i) => { for (const b of list.slice(i + 1)) look(a, b, 'glass'); look(a, list[(i + 5) % list.length], list[(i + 9) % list.length]); }); } finally { Sea.use(LR.water(LR.DEFAULT.bg), true); }
  assert.ok(worst[0] >= 4.5, worst.join(' '));
});

test('the water runs faster or slower, and never jumps when that is changed or after a pause', () => {
  const vm = require('node:vm'), asked = []; let shown = null; const pane = { width: 2, height: 2, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 9, width: 9, height: 9 }), getContext: () => ({ createImageData: () => ({ data: [] }), putImageData: im => { shown = im.data.slice(0, 3); } }) };
  const ctx = { matchMedia: () => ({ matches: false, addEventListener() {} }), document: { getElementsByClassName: () => [pane], documentElement: { getAttribute: () => 'light' } }, requestAnimationFrame: f => asked.push(f), addEventListener() {}, innerHeight: 9, scrollX: 0, scrollY: 0 }; ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/sea.js'), 'utf8'), ctx); let now = 1000, t = 20; const w = LR.water(LR.DEFAULT.bg), is = s => { const c = ctx.Sea.color(0, 0, 0, 0, s, 'light'); assert.ok(shown.every((v, i) => Math.abs(v - c[i]) < 1e-6), `at ${s}: ${shown} ${c}`); }, run = ms => { now += ms; asked.splice(0).forEach(f => f(now)); };
  ctx.Sea.use(w, true, 1); ctx.Sea.wake(); run(0); is(t); for (let i = 0; i < 5; i++) { run(50); t += .05; is(t); }
  ctx.Sea.use(w, true, 3); ctx.Sea.wake(); run(50); t += .15; is(t); run(50); t += .15; is(t); ctx.Sea.use(w, true, .25); run(40); t += .01; is(t);
  /* A hidden page: no pictures for a minute. */
  run(60000); t += .025; is(t); ctx.Sea.use(w, true); run(50); t += .05; is(t);
});

test('on a festival the picture behind the page and the ones in the panels lie exactly over each other, also when the browser is zoomed', () => {
  /* Zooming leaves the number of dots alone (a wider window has coarser ones), so the dots cannot tell whether the size on the page is still right. */
  const vm = require('node:vm'), asked = [], cut = [], pen = { setTransform() {}, clearRect() {}, drawImage() {}, beginPath() {}, roundRect: (...o) => cut.push(o), fill() {} }, body = {}, layer = (parentElement) => ({ parentElement, style: {}, getContext: () => pen }), page = layer(body), panel = layer({ matches: () => false, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: ctx.innerHeight, width: ctx.innerWidth }) });
  const ctx = { getComputedStyle: () => ({ borderTopLeftRadius: '20px' }), matchMedia: () => ({ matches: false, addEventListener() {} }), document: { body, createElement: () => ({ getContext: () => pen }), getElementsByClassName: n => (n === 'fest' ? [page, panel] : []), documentElement: { dataset: {}, getAttribute: () => 'light' } }, requestAnimationFrame: f => asked.push(f), addEventListener() {}, scrollX: 0, scrollY: 0, Scenery: { onDrawing() {}, paintScene() {} } }; ctx.window = ctx;
  let now = 0; const zoom = (w, h, k) => { Object.assign(ctx, { innerWidth: w, innerHeight: h, devicePixelRatio: k }); now += 100; cut.length = 0; asked.splice(0).forEach(f => f(now)); for (const cv of [page, panel]) assert.deepEqual([cv.style.width, cv.style.height, cv.width, cv.height], [w + 'px', h + 'px', Math.round(w * k), Math.round(h * k)], `${w} wide`);
    /* Behind a panel the page shows nothing of its own: twice the same soft light would end in an edge. */
    assert.deepEqual(cut, [[0, 0, Math.round(w * k), Math.round(h * k), 20 * k]]); };
  Object.assign(ctx, { innerWidth: 2222, innerHeight: 1211, devicePixelRatio: 1.8 }); vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/sea.js'), 'utf8'), ctx); ctx.Sea.use(null, false, 1, 'newyear', true, { year: 2027, eve: true }); ctx.Sea.wake();
  zoom(2222, 1211, 1.8); zoom(2000, 1090, 2); zoom(2500, 1363, 1.6); zoom(2000, 1090, 2);
});
