/* The gradient behind the schedule, moving like water. Each panel holds a tiny picture that the browser stretches and
   smooths, so a new one costs next to nothing. The colours are those of --scene in css/app.css, which stays underneath
   for anyone who asks for less motion. In the page this is window.Sea. */
(function () {
  /* Pools of blue and red that share out the whole panel between them, top to bottom; where they meet it is plain.
     c: colour, a: how much of it on the crest of a swell. */
  const WATER = {
    light: { base: [251, 252, 250], blue: { c: [134, 212, 224], a: .52 }, red: { c: [246, 170, 204], a: .47 } },
    dark: { base: [14, 35, 33], blue: { c: [20, 140, 165], a: .335 }, red: { c: [190, 60, 120], a: .38 } },
  };
  /* x y: where a pool drifts around (parts of the panel), p: its own rhythm. */
  const POOLS = [['blue', .06, .92, 0], ['red', .52, .80, 1.7], ['blue', .97, .84, 3.9], ['red', .08, .22, 5.1], ['blue', .54, .10, 2.6], ['red', .97, .20, .8]];
  /* The colour at one spot. u, v: where in the panel (0 to 1). x, y: where on the page, in steps of 1000 px, so a swell is
     the same size everywhere and runs on from week to week. t: seconds.
     Two rows of swells roll down the page, about 100 px a second, their crests bent like a shoreline. */
  const crest = a => Math.sin(a + .45 * Math.sin(a));
  let pools = [], at = NaN;
  function color(u, v, x, y, t, theme) {
    const w = WATER[theme] || WATER.light;
    if (t !== at) { at = t; pools = POOLS.map(([k, px, py, p]) => [k === 'blue' ? 1 : -1, px + .17 * Math.sin(.33 * t + p), py + .13 * Math.sin(.27 * t + 1.7 * p)]); }
    const long = crest(11.5 * y + 1.8 * x + 1.2 * Math.sin(2.9 * x + .35 * t) - 1.2 * t), short = crest(20 * y - 3.6 * x + .9 * Math.sin(5.1 * x - .4 * t) - 1.9 * t + 1);
    const lift = .5 + .5 * (.74 * long + .26 * short);
    /* U V: the same spot, swaying, so the edge of a pool is never a straight line.
       side: 1 all blue, -1 all red, 0 halfway, which is left plain so the two never mix into purple. */
    const U = u + .07 * Math.sin(5.2 * y + .5 * t) + .03 * Math.sin(11 * y - .7 * t), V = v + .06 * Math.sin(4.6 * x - .45 * t) + .03 * Math.sin(9 * x + .6 * t);
    let side = 0, all = 0; for (const [s, px, py] of pools) { const k = Math.exp(-22 * ((U - px) ** 2 + (V - py) ** 2)); side += s * k; all += k; }
    side /= all; const o = side > 0 ? w.blue : w.red, pure = Math.abs(side), k = o.a * pure * pure * (3 - 2 * pure) * (.11 + .89 * lift);
    return w.base.map((x, i) => x + (o.c[i] - x) * k);
  }

  const html = (w, h) => `<canvas class="sea" width="${w}" height="${h}" aria-hidden="true"></canvas>`;
  const Sea = { color, html, wake() {} };
  if (typeof module === 'object' && module.exports) { module.exports = Sea; return; }

  const less = matchMedia('(prefers-reduced-motion: reduce)'), list = document.getElementsByClassName('sea');
  let raf = 0, last = 0, from = 0;
  function paint(cv, t, theme) {
    const r = cv.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    const W = cv.width, H = cv.height, g = cv.getContext('2d'), im = cv._im = cv._im || g.createImageData(W, H), px = im.data, x = (r.left + scrollX) / 1000, y = (r.top + scrollY) / 1000;
    for (let j = 0, n = 0; j < H; j++) for (let i = 0; i < W; i++, n += 4) { const u = i / (W - 1), v = j / (H - 1), c = color(u, v, x + u * r.width / 1000, y + v * r.height / 1000, t, theme); px[n] = c[0]; px[n + 1] = c[1]; px[n + 2] = c[2]; px[n + 3] = 255; }
    g.putImageData(im, 0, 0);
  }
  /* Thirty pictures a second are plenty for something this slow. It rests when there is no water to see. */
  function tick(now) {
    raf = 0; if (less.matches || !list.length) return;
    if (now - last > 30) { last = now; from = from || now; const theme = document.documentElement.getAttribute('data-theme'); for (const cv of list) paint(cv, (now - from) / 1000 + 20, theme); }
    raf = requestAnimationFrame(tick);
  }
  /* last = 0: a panel that was just put on the page gets its first picture at once. */
  Sea.wake = () => { last = 0; if (!raf && !less.matches && list.length) raf = requestAnimationFrame(tick); };
  less.addEventListener('change', Sea.wake);
  window.Sea = Sea;
})();
