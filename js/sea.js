/* The gradient behind the schedule, moving like water. Each panel holds a tiny picture that the browser stretches and
   smooths, so a new one costs next to nothing. The colours are those of --scene in css/app.css, which stays underneath
   for anyone who asks for less motion. In the page this is window.Sea. */
(function () {
  /* c: colour, a: how much of it, x y: its middle, rx ry: how far it reaches (parts of the panel), p: its place in the swell. */
  const WATER = {
    light: { base: [251, 252, 250], of: [
      { c: [246, 170, 204], a: .28, x: 1.0, y: .80, rx: .46, ry: .66, p: 3.9 },
      { c: [134, 212, 224], a: .36, x: .56, y: .88, rx: .58, ry: .74, p: 1.7 },
      { c: [152, 221, 157], a: .42, x: .06, y: 1.0, rx: .52, ry: .70, p: 0 },
    ] },
    dark: { base: [14, 35, 33], of: [
      { c: [190, 60, 120], a: .22, x: 1.0, y: .68, rx: .46, ry: .74, p: 3.9 },
      { c: [20, 140, 165], a: .27, x: .58, y: .82, rx: .60, ry: .78, p: 1.7 },
      { c: [60, 150, 90], a: .27, x: .06, y: 1.0, rx: .54, ry: .70, p: 0 },
    ] },
  };
  /* The colour at one spot. u, v: where in the panel (0 to 1). x, y: where on the page, in steps of 1000 px, so a swell is
     the same size everywhere and runs on from week to week. t: seconds.
     Two rows of swells roll down the page, a long one and a quicker short one. Their crests bend like a shoreline,
     and the whole tide slowly comes up and goes back out. */
  const crest = a => Math.sin(a + .45 * Math.sin(a));
  function color(u, v, x, y, t, theme) {
    const w = WATER[theme] || WATER.light, [r0, g0, b0] = w.base, bend = Math.sin(3.1 * x + .17 * t);
    const long = crest(11 * y + 1.25 * bend - .62 * t), short = crest(19 * y - 1.1 * Math.sin(5.3 * x - .23 * t) - .95 * t + 1), lift = .72 * long + .28 * short;
    let r = r0, g = g0, b = b0;
    for (const o of w.of) {
      const dx = (u - o.x + .09 * Math.sin(.31 * t + 5 * y + o.p)) / o.rx, dy = (v - o.y + .09 + .15 * Math.sin(.3 * t + .5 * o.p) + .03 * lift) / o.ry, d = Math.sqrt(dx * dx + dy * dy); if (d >= 1) continue;
      const k = o.a * (1 - d) * (.72 + .5 * lift); r += (o.c[0] - r) * k; g += (o.c[1] - g) * k; b += (o.c[2] - b) * k;
    }
    return [r, g, b];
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
