/* The weather of a festival: what moves in the light behind the schedule. Snow at Christmas, petals at Chinese New Year, the moon and falling osmanthus at Mid-Autumn.
   No icons and no figures: small, soft and slow, so that it is a mood and not a picture. Nothing is stored: where everything is follows from the time alone, so a picture at
   rest is just one moment of it. The sister product has the same (lib/scenery.ts there): change both. In the page this is window.Scenery. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Scenery = make(); })(globalThis, function () {
  const SNOW = [["#FFFFFF"], ["#E6EFF8"]];
  const SCENES = {
    /* Fine champagne dust, turning in the light. */
    newyear: { air: [
        { kind: "foil", n: 46, size: [2.4, 5.6], v: [9, 26], wind: 4, sway: 16, a: [.45, .95], colors: [["#C9A24B", "#E0C27A", "#B8923F", "#CFC4DE"], ["#F0D48A", "#D9B45C", "#FFF0C8"]] },
        { kind: "bokeh", n: 5, size: [22, 70], v: [-3, -8], wind: 3, sway: 24, a: [.1, .2], colors: [["#E9D29A", "#D8CDE8"], ["#B8924A", "#6E6596"]] },
      ] },
    /* Plum blossom coming down, and a little gold. */
    cny: { air: [
        { kind: "petal", n: 24, size: [6, 15], v: [16, 40], wind: 13, sway: 34, a: [.5, .85], colors: [["#E99A93", "#F0B3AA", "#DE7F7B"], ["#B4524F", "#C9706A", "#8E3B3C"]] },
        { kind: "foil", n: 26, size: [2.2, 4.8], v: [9, 22], wind: 6, sway: 16, a: [.5, .9], colors: [["#CFA04A", "#E2BE72"], ["#E8C06A", "#C99A44"]] },
      ] },
    /* Rose petals, few and slow. */
    valentine: { air: [
        { kind: "petal", n: 13, size: [8, 20], v: [13, 32], wind: 9, sway: 42, a: [.45, .8], colors: [["#EFA9B7", "#F4C2C9", "#E58FA2"], ["#A84E66", "#C46F84", "#7E3950"]] },
        { kind: "bokeh", n: 6, size: [18, 60], v: [-3, -9], wind: 2, sway: 20, a: [.12, .24], colors: [["#F6CBD3", "#EBD0E0"], ["#7C3A55", "#5E3450"]] },
      ] },
    /* Lamps far away in a warm evening. */
    raya: { air: [
        { kind: "bokeh", n: 13, size: [9, 38], v: [-3, -9], wind: 2, sway: 15, a: [.2, .42], colors: [["#EBCB7C", "#BFDDB0", "#F0DDA6"], ["#C99B3F", "#4F8F6A", "#E0B860"]] },
        { kind: "ember", n: 26, size: [1.2, 2.8], v: [-5, -13], wind: 3, sway: 14, a: [.5, .95], colors: [["#CFA03C", "#7FB58F"], ["#F4D27E", "#A8D9B6"]] },
      ] },
    /* Fine rain on the river, and now and then a leaf of bamboo. */
    dragonboat: { air: [
        { kind: "rain", n: 60, size: [12, 30], v: [300, 520], wind: 46, sway: 0, a: [.16, .4], colors: [["#8FB0AA"], ["#7FA39B"]] },
        { kind: "leaf", n: 6, size: [16, 30], v: [15, 34], wind: 16, sway: 44, a: [.45, .75], colors: [["#8DB894", "#A9C9A2"], ["#4C7D5E", "#3C6650"]] },
      ] },
    /* The full moon, osmanthus falling. */
    midautumn: { lights: [{ x: .84, y: .17, r: 62, day: "#F4E3B4", night: "#E9D9A8", a: .9, disc: true }], air: [
        { kind: "foil", n: 36, size: [2.4, 5], v: [10, 24], wind: 7, sway: 22, a: [.5, .9], colors: [["#D9A648", "#E8C47A", "#C9943C"], ["#EBC673", "#CFA04E"]] },
      ], mist: ["#DDDDF0", "#2A2F58"] },
    /* Petals of the hibiscus, and fine paper in the colours of the flag. */
    merdeka: { air: [
        { kind: "petal", n: 9, size: [9, 19], v: [14, 34], wind: 10, sway: 38, a: [.45, .75], colors: [["#E58C86", "#EFAAA2"], ["#A8413F", "#C0605A"]] },
        { kind: "foil", n: 28, size: [2.4, 5], v: [12, 28], wind: 6, sway: 18, a: [.45, .85], colors: [["#6F8FC9", "#D9B24E", "#D97770"], ["#7D9CDB", "#E4C064", "#D0665F"]] },
      ] },
    /* Mist low over the ground, and sparks of a fire that rise. */
    halloween: { mist: ["#D9CFEA", "#3A2A56"], air: [
        { kind: "ember", n: 30, size: [1.2, 3.2], v: [-12, -34], wind: 6, sway: 22, a: [.5, .95], colors: [["#E08A3C", "#C96F2E"], ["#FF9E45", "#FFC27A"]] },
      ] },
    /* Rows of small flames, far enough away to be only light. */
    deepavali: { air: [
        { kind: "bokeh", n: 15, size: [8, 34], v: [-4, -11], wind: 2, sway: 13, a: [.22, .46], colors: [["#F2C27A", "#EFA98A", "#EDB3C4"], ["#D98A35", "#B8552F", "#8E3B5E"]] },
        { kind: "ember", n: 34, size: [1.2, 3], v: [-8, -20], wind: 3, sway: 14, a: [.55, 1], colors: [["#D98A35", "#C9704A"], ["#FFC56A", "#FF9E45"]] },
      ] },
    /* Snow. Far flakes fine and slow, a few near ones large and out of focus. */
    christmas: { air: [
        { kind: "snow", n: 210, size: [1.2, 2.2], v: [15, 27], wind: 5, sway: 10, a: [.55, .95], colors: SNOW },
        { kind: "snow", n: 74, size: [2.4, 4.2], v: [28, 46], wind: 9, sway: 18, a: [.7, 1], colors: SNOW },
        { kind: "haze", n: 9, size: [9, 22], v: [48, 78], wind: 16, sway: 30, a: [.28, .5], colors: SNOW },
      ] },
  };
  const TAU = Math.PI * 2;
  /** The same numbers every time: 0 to 1. */
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, u) => a + (b - a) * u;
  /* Each thing is painted once, large enough, and then only placed. */
  const SPRITE = 96, made = new Map();
  function sprite(kind, color, dark) {
    const key = kind + color + dark, old = made.get(key);
    if (old)
      return old;
    const c = document.createElement("canvas");
    c.width = c.height = SPRITE;
    const g = c.getContext("2d"), m = SPRITE / 2;
    g.translate(m, m);
    const fade = (stops, r = m) => { const f = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, s]) => f.addColorStop(o, s)); return f; };
    const disc = (f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, m, 0, TAU); g.fill(); };
    if (kind === "snow") {
      /* White on a pale sky needs a breath of blue around it to be seen: a shade, never a ring. */
      if (!dark)
        disc(fade([[0, "rgb(104 140 188 / .34)"], [.4, "rgb(104 140 188 / .2)"], [.7, "rgb(104 140 188 / .07)"], [1, "rgb(104 140 188 / 0)"]]));
      disc(fade([[0, color], [.26, color], [.42, color + "B0"], [.62, color + "00"]]));
    }
    else if (kind === "haze")
      disc(fade([[0, color + "E0"], [.35, color + "A8"], [.7, color + "38"], [1, color + "00"]]));
    else if (kind === "bokeh")
      disc(fade([[0, color + "B0"], [.72, color + "C8"], [.86, color + "E8"], [1, color + "00"]]));
    else if (kind === "ember")
      disc(fade([[0, color], [.22, color], [.45, color + "55"], [1, color + "00"]]));
    else if (kind === "petal") {
      g.beginPath();
      g.moveTo(0, 40);
      g.bezierCurveTo(-46, 16, -34, -40, -7, -38);
      g.quadraticCurveTo(0, -28, 7, -38);
      g.bezierCurveTo(34, -40, 46, 16, 0, 40);
      const f = g.createLinearGradient(0, 40, 0, -38);
      f.addColorStop(0, color);
      f.addColorStop(1, color + "8C");
      g.fillStyle = f;
      g.fill();
    }
    else if (kind === "leaf") {
      g.beginPath();
      g.moveTo(0, -44);
      g.bezierCurveTo(11, -14, 9, 18, 0, 44);
      g.bezierCurveTo(-9, 18, -11, -14, 0, -44);
      const f = g.createLinearGradient(-9, 0, 9, 0);
      f.addColorStop(0, color);
      f.addColorStop(.5, color + "B0");
      f.addColorStop(1, color);
      g.fillStyle = f;
      g.fill();
    }
    else {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, -40);
      g.lineTo(26, 0);
      g.lineTo(0, 40);
      g.lineTo(-26, 0);
      g.fill();
    }
    made.set(key, c);
    return c;
  }
  /** One moment of it (`t`, seconds) on a window of `w` by `h` px. */
  function paintScene(g, fest, dark, t, w, h) {
    const S = SCENES[fest];
    if (S.mist) {
      const color = S.mist[dark ? 1 : 0];
      for (let i = 0; i < 5; i++) {
        const r = mix(.3, .5, rnd(i, 1)) * Math.max(w, 700), x = ((rnd(i, 2) * (w + 2 * r) + t * mix(5, 13, rnd(i, 3))) % (w + 2 * r)) - r, y = h * mix(.86, 1.04, rnd(i, 4)) + Math.sin(t * .13 + i) * 12;
        g.save();
        g.translate(x, y);
        g.scale(1, .34);
        const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
        f.addColorStop(0, color + "A0");
        f.addColorStop(1, color + "00");
        g.fillStyle = f;
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.fill();
        g.restore();
      }
    }
    for (const l of S.lights ?? []) {
      const c = dark ? l.night : l.day, x = w * l.x, y = Math.max(l.r * 1.5, h * l.y), halo = g.createRadialGradient(x, y, l.r * .8, x, y, l.r * 4.2);
      halo.addColorStop(0, c + "70");
      halo.addColorStop(.4, c + "26");
      halo.addColorStop(1, c + "00");
      g.globalAlpha = l.a;
      g.fillStyle = halo;
      g.fillRect(x - l.r * 4.2, y - l.r * 4.2, l.r * 8.4, l.r * 8.4);
      if (l.disc) {
        const f = g.createRadialGradient(x - l.r * .3, y - l.r * .3, 0, x, y, l.r);
        f.addColorStop(0, c);
        f.addColorStop(.93, c);
        f.addColorStop(1, c + "00");
        g.fillStyle = f;
        g.beginPath();
        g.arc(x, y, l.r, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    S.air.forEach((d, k) => {
      const n = Math.max(3, Math.round((d.n * w * h) / 1e6)), colors = d.colors[dark ? 1 : 0];
      for (let i = 0; i < n; i++) {
        const q = i + k * 1000, z = rnd(q, 5), size = mix(d.size[0], d.size[1], z), pad = size * 2 + d.sway, v = mix(d.v[0], d.v[1], z), phase = rnd(q, 6) * TAU;
        const H = h + 2 * pad, W = w + 2 * pad, wrap = (a, m) => ((a % m) + m) % m;
        const y = wrap(rnd(q, 7) * H + v * t, H) - pad, x = wrap(rnd(q, 8) * W + d.wind * (.5 + z) * t, W) - pad + Math.sin(t * mix(.35, .8, rnd(q, 9)) + phase) * d.sway * (.4 + .6 * z);
        let a = mix(d.a[0], d.a[1], d.kind === "snow" ? z : rnd(q, 10));
        const color = colors[Math.floor(rnd(q, 11) * colors.length)];
        if (d.kind === "rain") {
          g.globalAlpha = a;
          g.strokeStyle = color;
          g.lineWidth = mix(.6, 1.1, z);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - (size * d.wind) / v, y - size);
          g.stroke();
          continue;
        }
        if (d.kind === "ember" || d.kind === "bokeh")
          a *= .62 + .38 * Math.sin(t * mix(.5, 1.6, rnd(q, 12)) + phase * 3);
        const img = sprite(d.kind, color, dark), s = d.kind === "bokeh" ? size : size * (d.kind === "ember" || d.kind === "snow" ? 2.2 : 1);
        /* White on night is loud: quieter there, small words stand in front of it. */
        g.globalAlpha = Math.max(0, Math.min(1, dark && d.kind === "snow" ? a * .68 : a));
        g.save();
        g.translate(x, y);
        if (d.kind === "petal" || d.kind === "leaf" || d.kind === "foil") {
          /* It turns over as it falls: seen from the side it is thin. */
          const turn = t * mix(.5, 1.3, rnd(q, 13)) * (d.kind === "foil" ? 1.8 : 1) + phase;
          g.rotate(phase + Math.sin(t * .4 + phase) * .9 + (d.kind === "leaf" ? 1.1 : 0));
          g.scale(1, .28 + .72 * Math.abs(Math.cos(turn)));
          if (d.kind === "foil")
            g.globalAlpha *= .45 + .55 * Math.abs(Math.sin(turn * 1.3)) ** 3;
        }
        g.drawImage(img, -s, -s, s * 2, s * 2);
        g.restore();
      }
    });
    g.globalAlpha = 1;
  }

  return { SCENES, paintScene };
});
