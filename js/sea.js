/* The gradient behind the schedule, moving like water. Each panel holds a tiny picture that the browser stretches and
   smooths, so a new one costs next to nothing. The colours are those of --scene in css/app.css, which stays underneath
   for anyone who asks for less motion. In the page this is window.Sea. */
(function () {
  /* Pools of colour that share out the whole panel between them, top to bottom.
     c: colour, a: how much of it on the crest of a swell, x y: where the pool drifts around (parts of the panel), p: its own rhythm. */
  const WATER = {
    light: { base: [251, 252, 250], of: [
      { c: [134, 212, 224], a: .50, x: .06, y: .92, p: 0 }, { c: [134, 212, 224], a: .50, x: .54, y: .78, p: 1.7 }, { c: [246, 170, 204], a: .44, x: .98, y: .86, p: 3.9 },
      { c: [246, 170, 204], a: .44, x: .10, y: .20, p: 5.1 }, { c: [134, 212, 224], a: .50, x: .56, y: .10, p: 2.6 }, { c: [134, 212, 224], a: .50, x: .96, y: .24, p: .8 },
    ] },
    dark: { base: [14, 35, 33], of: [
      { c: [20, 140, 165], a: .34, x: .06, y: .92, p: 0 }, { c: [20, 140, 165], a: .34, x: .54, y: .78, p: 1.7 }, { c: [190, 60, 120], a: .36, x: .98, y: .86, p: 3.9 },
      { c: [190, 60, 120], a: .36, x: .10, y: .20, p: 5.1 }, { c: [20, 140, 165], a: .34, x: .56, y: .10, p: 2.6 }, { c: [20, 140, 165], a: .34, x: .96, y: .24, p: .8 },
    ] },
  };
  /* The colour at one spot. u, v: where in the panel (0 to 1). x, y: where on the page, in steps of 1000 px, so a swell is
     the same size everywhere and runs on from week to week. t: seconds.
     Two rows of swells roll down the page, about 100 px a second, their crests bent like a shoreline. */
  const crest = a => Math.sin(a + .45 * Math.sin(a));
  let pools = [], at = '', moving = true, tempo = 1;
  /* Other colours in the same pools. of: { light, dark }, six of { c, a } each. speed: 1 is about 100 px a second. */
  function use(of, waves, speed = 1) { moving = !!of && waves; tempo = speed; if (of) for (const t of ['light', 'dark']) WATER[t].of.forEach((o, i) => Object.assign(o, of[t][i])); at = ''; }
  function color(u, v, x, y, t, theme) {
    const w = WATER[theme] || WATER.light, [r0, g0, b0] = w.base, now = theme + t;
    if (now !== at) { at = now; pools = w.of.map(o => ({ ...o, x: o.x + .17 * Math.sin(.33 * t + o.p), y: o.y + .13 * Math.sin(.27 * t + 1.7 * o.p) })); }
    const long = crest(11.5 * y + 1.8 * x + 1.2 * Math.sin(2.9 * x + .35 * t) - 1.2 * t), short = crest(20 * y - 3.6 * x + .9 * Math.sin(5.1 * x - .4 * t) - 1.9 * t + 1);
    const lift = .5 + .5 * (.74 * long + .26 * short);
    let r = 0, g = 0, b = 0, a = 0, all = 0;
    for (const o of pools) { const dx = u - o.x, dy = v - o.y, k = Math.exp(-20 * (dx * dx + dy * dy)); r += o.c[0] * k; g += o.c[1] * k; b += o.c[2] * k; a += o.a * k; all += k; }
    const k = a / all * (.14 + .86 * lift);
    return [r0 + (r / all - r0) * k, g0 + (g / all - g0) * k, b0 + (b / all - b0) * k];
  }

  /* fest: over it, on a festival, two layers of small drawings (look.js, css/app.css). Nothing on any other day. */
  const html = (w, h) => `<canvas class="sea" width="${w}" height="${h}" aria-hidden="true"></canvas><i class="fest" aria-hidden="true"><i></i><b></b></i>`;
  const Sea = { color, html, use, wake() {} };
  if (typeof module === 'object' && module.exports) { module.exports = Sea; return; }

  const less = matchMedia('(prefers-reduced-motion: reduce)'), list = document.getElementsByClassName('sea');
  let raf = 0, last = 0, seen = 0, time = 20;
  function paint(cv, t, theme) {
    const r = cv.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    const W = cv.width, H = cv.height, g = cv.getContext('2d'), im = cv._im = cv._im || g.createImageData(W, H), px = im.data, x = (r.left + scrollX) / 1000, y = (r.top + scrollY) / 1000;
    for (let j = 0, n = 0; j < H; j++) for (let i = 0; i < W; i++, n += 4) { const u = i / (W - 1), v = j / (H - 1), c = color(u, v, x + u * r.width / 1000, y + v * r.height / 1000, t, theme); px[n] = c[0]; px[n + 1] = c[1]; px[n + 2] = c[2]; px[n + 3] = 255; }
    g.putImageData(im, 0, 0);
  }
  /* Thirty pictures a second are plenty for something this slow. It rests when there is no water to see. */
  function tick(now) {
    raf = 0; if (less.matches || !moving || !list.length) return;
    /* Counted from picture to picture: another speed, or a page that was hidden, never makes the water jump. */
    if (now - last > 30) { time += (seen ? Math.min(100, now - seen) : 0) / 1000 * tempo; last = seen = now; const theme = document.documentElement.getAttribute('data-theme'); for (const cv of list) paint(cv, time, theme); }
    raf = requestAnimationFrame(tick);
  }
  /* last = 0: a panel that was just put on the page gets its first picture at once. */
  Sea.wake = () => { last = 0; if (!raf && moving && !less.matches && list.length) raf = requestAnimationFrame(tick); };
  less.addEventListener('change', Sea.wake);
  window.Sea = Sea;
})();
