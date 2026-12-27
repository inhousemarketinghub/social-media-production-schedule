/* What moves on a festival: one thing, and nothing else. Snow at Christmas, gold dust that gathers into the animal of the year at Chinese New Year, bats at Halloween.
   Kept as bare as it can be: no picture behind it, no colour laid over the page, no second motif for decoration. What makes it look good is depth: far ones small, slow and
   faint, near ones larger and out of focus, all in the same slow wind. Nothing is stored: where everything is follows from the time alone, so a picture at rest is just one
   moment of it. The sister product has the same (lib/scenery.ts there): change both. In the page this is window.Scenery. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Scenery = make(); })(globalThis, function () {
  const SNOW = [["#9FBFE2", "#B1CBE8"], ["#EAF2FC"]], ICE = [["#7FA6D2", "#92B4DA", "#6F9ACB"], ["#EAF3FF", "#D6E6FA"]];
  /** Gold leaf, crumbled; the red of the plum that flowers in the cold; and the light of a small oil lamp. */
  const PINK = [["#E67C7A", "#EE9A92", "#DF6666"], ["#EC8A80", "#F2A79A", "#E27470"]], GOLD = [["#CF9F45", "#DDB564"], ["#F2D391", "#E6BD6C"]], GOLD_LEAF = [["#B67E1E", "#C68F2C", "#A86F14"], ["#F6D995", "#EBC171", "#FFE9B8"]], PLUM = [["#D8494A", "#E46C66", "#CF3B42"], ["#E25A57", "#EF8378", "#D9484C"]], LAMP = [["#E39A34", "#EDB04E"], ["#FFC766", "#FFDC94"]];
  const SCENES = {
    /* Fireworks in fine gold lines, one after the other, far away. */
    newyear: { solo: "fireworks", air: [] },
    /* Gold dust in the snow's own manner, and now and then the wind gathers it into the animal of the year (`figure`). A few petals of plum blossom fall through it. */
    cny: { air: [
        { kind: "dot", n: 95, size: [0.9, 1.7], v: [10, 17], sway: 9, wind: 0.7, a: [0.5, 0.95], ink: GOLD },
        { kind: "petal", n: 13, size: [4, 7], v: [19, 31], sway: 20, wind: 1.1, a: [0.6, 0.9], ink: PINK },
        { kind: "plum", n: 4, size: [6, 9], v: [16, 24], sway: 20, wind: 0.9, a: [0.55, 0.8], ink: PLUM },
        { kind: "plum", n: 3, size: [12, 18], v: [26, 38], sway: 30, wind: 1.2, a: [0.88, 1], ink: PLUM },
        { kind: "petal", n: 2, size: [14, 22], v: [50, 72], sway: 34, wind: 1.9, a: [0.32, 0.5], ink: PLUM, blur: 0.2 },
      ] },
    /* Rose petals, few and slow. */
    valentine: { air: [
        { kind: "rose", n: 8, size: [5, 9], v: [13, 21], sway: 26, wind: 0.6, a: [0.45, 0.7], ink: [["#E58A9C", "#EFA5B2"], ["#B4506A", "#C9667E"]], blur: 0.05 },
        { kind: "rose", n: 6, size: [11, 17], v: [24, 36], sway: 40, wind: 1, a: [0.8, 0.95], ink: [["#D9576F", "#E37C90"], ["#C24E69", "#D66E86"]] },
      ] },
    /* The new moon that ends the fast, and stars that glimmer. */
    raya: { solo: "crescent", air: [
        { kind: "star", n: 30, size: [2.5, 5], v: [-1.5, -3], sway: 4, wind: 0.1, a: [0.5, 0.9], ink: [["#C9973A", "#D9AE5A"], ["#F2D58E", "#FFF0C6"]] },
        { kind: "star", n: 7, size: [7, 12], v: [-2, -5], sway: 6, wind: 0.15, a: [0.75, 1], ink: [["#C08C2E", "#D2A348"], ["#F6DC9C"]] },
      ] },
    /* Leaves of the bamboo that the dumplings are wrapped in. */
    dragonboat: { air: [
        { kind: "leaf", n: 7, size: [10, 16], v: [14, 22], sway: 30, wind: 0.8, a: [0.4, 0.6], ink: [["#8DBB92", "#A3C89C"], ["#4F8A63", "#5F9970"]], blur: 0.04 },
        { kind: "leaf", n: 5, size: [21, 31], v: [25, 38], sway: 46, wind: 1.2, a: [0.8, 0.95], ink: [["#5E9C6B", "#79AE78"], ["#5C9C70", "#77B084"]] },
      ] },
    /* The full moon, and osmanthus coming down. */
    midautumn: { solo: "moon", air: [
        { kind: "blossom", n: 17, size: [2.4, 4], v: [9, 15], sway: 16, wind: 0.6, a: [0.5, 0.8], ink: [["#D9A03A", "#E6B75E"], ["#E9C272", "#F3D68F"]] },
        { kind: "blossom", n: 8, size: [5, 7.5], v: [17, 26], sway: 24, wind: 0.9, a: [0.85, 1], ink: [["#D4952B", "#E2AC4A"], ["#F0CC7E", "#E2B254"]] },
      ] },
    /* The hibiscus, flower of the country, turning as it falls. */
    merdeka: { air: [
        { kind: "hibiscus", n: 4, size: [9, 14], v: [11, 17], sway: 20, wind: 0.6, a: [0.45, 0.65], ink: [["#D8433F"], ["#CE4A46"]], blur: 0.05 },
        { kind: "hibiscus", n: 3.4, size: [18, 27], v: [20, 30], sway: 32, wind: 0.9, a: [0.85, 0.95], ink: [["#CF2F33"], ["#D64744"]] },
      ] },
    /* A few bats at dusk. */
    halloween: { air: [
        { kind: "bat", n: 5, size: [8, 13], v: [0, 0], sway: 34, wind: 0, a: [0.4, 0.55], ink: [["#5B4A7A"], ["#A594CC"]] },
        { kind: "bat", n: 3, size: [18, 27], v: [0, 0], sway: 60, wind: 0, a: [0.7, 0.85], ink: [["#43345F"], ["#B9A8E0"]] },
      ] },
    /* The festival of lights: sparks going up, far and fine, then soft ones, then a few small flames, each alive, and two or three so near that they are only a glow. */
    deepavali: { air: [
        { kind: "ember", n: 120, size: [0.9, 1.8], v: [-9, -16], sway: 9, wind: 0.5, a: [0.6, 1], ink: LAMP },
        { kind: "ember", n: 38, size: [2, 3.4], v: [-18, -29], sway: 16, wind: 0.8, a: [0.7, 1], ink: LAMP },
        { kind: "light", n: 9, size: [6, 9], v: [-12, -19], sway: 14, wind: 0.6, a: [0.65, 0.85], ink: LAMP },
        { kind: "light", n: 6, size: [12, 18], v: [-20, -30], sway: 22, wind: 0.8, a: [0.9, 1], ink: LAMP },
        { kind: "dot", n: 3, size: [13, 22], v: [-38, -56], sway: 30, wind: 1.3, a: [0.28, 0.44], ink: LAMP, blur: 0.3 },
      ] },
    /* Snow: fine and far, then soft, then a few real crystals turning, then two or three so near that they are only a blur. */
    christmas: { air: [
        { kind: "dot", n: 150, size: [1, 1.9], v: [13, 22], sway: 9, wind: 0.7, a: [0.5, 0.9], ink: SNOW },
        { kind: "dot", n: 50, size: [2.2, 3.8], v: [26, 40], sway: 18, wind: 1.1, a: [0.75, 1], ink: SNOW },
        { kind: "crystal", n: 9, size: [6, 9], v: [18, 27], sway: 20, wind: 0.9, a: [0.5, 0.75], ink: ICE },
        { kind: "crystal", n: 6, size: [11, 17], v: [28, 40], sway: 30, wind: 1.2, a: [0.8, 0.95], ink: ICE },
        { kind: "dot", n: 3, size: [11, 19], v: [54, 78], sway: 34, wind: 1.9, a: [0.4, 0.6], ink: SNOW, blur: 0.3 },
      ] },
  };
  const TAU = Math.PI * 2;
  /** The same numbers every time: 0 to 1. */
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, u) => a + (b - a) * u;
  const wrap = (a, m) => ((a % m) + m) % m;
  /** How far the wind has carried things by now, px: it swells and drops, and never jumps. */
  const carried = (t) => 7 * t + 46 * Math.sin(t * 0.13) + 19 * Math.sin(t * 0.31 + 1);
  /* ---------- the things themselves: painted once, large, and then only placed ---------- */
  const SPRITE = 160, made = new Map();
  /** `#RRGGBB` lighter (u > 0) or darker (u < 0). */
  const tone = (c, u) => "#" + [1, 3, 5].map((i) => { const n = parseInt(c.slice(i, i + 2), 16); return Math.round(u > 0 ? n + (255 - n) * u : n * (1 + u)).toString(16).padStart(2, "0"); }).join("");
  /** Six arms with their twigs. `k`: which of the four cuts. */
  function crystal(g, k) {
    const CUT = [[[0.36, 0.2], [0.56, 0.3], [0.76, 0.18]], [[0.5, 0.34], [0.74, 0.16]], [[0.3, 0.14], [0.48, 0.22], [0.64, 0.24], [0.8, 0.13]], [[0.62, 0.34], [0.34, 0.16]]], R = 70;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * TAU) / 6);
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -R);
      g.stroke();
      g.lineWidth = 3.8;
      g.beginPath();
      for (const [at, long] of CUT[k])
        for (const s of [-1, 1]) {
          g.moveTo(0, -R * at);
          g.lineTo(s * R * long * 0.87, -R * (at + long * 0.5));
        }
      g.stroke();
      g.restore();
    }
    // The plate in the middle.
    g.lineWidth = 3.8;
    g.beginPath();
    for (let i = 0; i < 6; i++)
      g.lineTo(Math.sin((i * TAU) / 6) * R * 0.2, -Math.cos((i * TAU) / 6) * R * 0.2);
    g.closePath();
    g.stroke();
  }
  function draw(g, kind, c, dark, k) {
    const fade = (r, stops, x = 0, y = 0) => { const f = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, s]) => f.addColorStop(o, s)); return f; };
    const down = (y0, y1, stops) => { const f = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, s]) => f.addColorStop(o, s)); return f; };
    const disc = (r, f, x = 0, y = 0) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    switch (kind) {
      case "dot":
        disc(56, fade(56, [[0, c], [0.42, c], [0.7, c + "A0"], [1, c + "00"]]));
        break;
      case "crystal":
        if (dark)
          disc(76, fade(76, [[0, c + "38"], [1, c + "00"]]));
        g.strokeStyle = c;
        crystal(g, k);
        break;
      case "ember":
        disc(80, fade(80, [[0, c + (dark ? "90" : "70")], [0.4, c + "24"], [1, c + "00"]]));
        disc(30, fade(30, [[0, dark ? "#FFF6DC" : tone(c, 0.25)], [0.5, c], [1, c + "00"]]));
        break;
      case "light": {
        // A small flame and the light it gives. No lamp under it.
        disc(80, fade(80, [[0, c + (dark ? "78" : "66")], [0.32, c + "30"], [1, c + "00"]], 0, 4));
        const tongue = (u, y, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(0, y - 78 * u); g.bezierCurveTo(3 * u, y - 52 * u, 17 * u, y - 36 * u, 17 * u, y - 17 * u); g.bezierCurveTo(17 * u, y - 5 * u, 9 * u, y, 0, y); g.bezierCurveTo(-9 * u, y, -17 * u, y - 5 * u, -17 * u, y - 17 * u); g.bezierCurveTo(-17 * u, y - 36 * u, -3 * u, y - 52 * u, 0, y - 78 * u); g.fill(); };
        // Many thin ones inside each other: brighter towards the heart, and no edge anywhere.
        const [far, near] = dark ? ["#FF9238", "#FFF4D2"] : ["#E9801F", "#FFCB5C"], ch = (s, o) => parseInt(s.slice(o, o + 2), 16);
        for (let i = 0; i < 14; i++) {
          const u = i / 13, z = u * u * (3 - 2 * u), [r, e, b] = [1, 3, 5].map((o) => Math.round(mix(ch(far, o), ch(near, o), z)));
          tongue(1.12 - 0.72 * u, 38 - 5 * u, `rgb(${r} ${e} ${b} / ${mix(0.12, 0.5, u)})`);
        }
        break;
      }
      case "plum": {
        // Five round petals, each lying over the next, thin enough to see through, with a fine edge; the threads in the middle are gold.
        for (let i = 0; i < 5; i++) {
          g.save();
          g.rotate((i * TAU) / 5 + k * 0.3);
          g.beginPath();
          g.moveTo(0, -2);
          g.bezierCurveTo(-16, -12, -40, -26, -36, -50);
          g.bezierCurveTo(-32, -74, -9, -77, 0, -73 + k);
          g.bezierCurveTo(9, -77, 32, -74, 36, -50);
          g.bezierCurveTo(40, -26, 16, -12, 0, -2);
          g.fillStyle = down(0, -76, [[0, tone(c, -0.2) + "F0"], [0.4, c + "D8"], [1, tone(c, 0.5) + "C8"]]);
          g.fill();
          g.strokeStyle = tone(c, dark ? 0.55 : -0.06) + "C0";
          g.lineWidth = 2.2;
          g.stroke();
          g.restore();
        }
        g.strokeStyle = dark ? "#FFE3A6" : "#F6D48C";
        g.lineWidth = 1.8;
        g.lineCap = "round";
        for (let i = 0; i < 15; i++) {
          const a = (i * TAU) / 15 + k, r = i % 2 ? 31 : 23, x = Math.sin(a) * r, y = -Math.cos(a) * r;
          g.beginPath();
          g.moveTo(Math.sin(a) * 5, -Math.cos(a) * 5);
          g.quadraticCurveTo(x * 0.6 + y * 0.08, y * 0.6 - x * 0.08, x, y);
          g.stroke();
          disc(2.7, dark ? "#FFEFC4" : "#FBE3AC", x, y);
        }
        break;
      }
      case "petal": {
        g.beginPath();
        g.moveTo(0, 54);
        g.bezierCurveTo(-34, 44, -66, -8, -42, -42);
        g.bezierCurveTo(-28, -60, -10, -58, 0, -48);
        g.bezierCurveTo(10, -58, 28, -60, 42, -42);
        g.bezierCurveTo(66, -8, 34, 44, 0, 54);
        g.fillStyle = down(54, -56, [[0, tone(c, -0.05)], [0.5, c], [1, tone(c, 0.38)]]);
        g.fill();
        break;
      }
      case "rose": {
        g.beginPath();
        g.moveTo(0, 62);
        g.bezierCurveTo(-58, 34, -66, -44, -24, -58);
        g.bezierCurveTo(-10, -62, -4, -50, 2, -47);
        g.bezierCurveTo(12, -58, 30, -62, 44, -44);
        g.bezierCurveTo(68, -10, 44, 40, 0, 62);
        g.fillStyle = down(62, -60, [[0, tone(c, 0.42)], [0.35, tone(c, 0.12)], [1, c]]);
        g.fill();
        // The rim that curls over.
        g.strokeStyle = tone(c, 0.5) + "B0";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(-50, -34);
        g.bezierCurveTo(-36, -64, -12, -58, 2, -45);
        g.bezierCurveTo(16, -58, 36, -58, 47, -36);
        g.stroke();
        break;
      }
      case "leaf": {
        g.beginPath();
        g.moveTo(0, -76);
        g.bezierCurveTo(15, -36, 13, 26, 0, 72);
        g.bezierCurveTo(-13, 26, -15, -36, 0, -76);
        const f = g.createLinearGradient(-13, 0, 13, 0);
        f.addColorStop(0, tone(c, -0.1));
        f.addColorStop(0.49, c);
        f.addColorStop(0.51, tone(c, 0.25));
        f.addColorStop(1, tone(c, 0.1));
        g.fillStyle = f;
        g.fill();
        g.strokeStyle = tone(c, 0.45) + "C0";
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(0, -70);
        g.lineTo(0, 76);
        g.stroke();
        break;
      }
      case "blossom":
        for (let i = 0; i < 4; i++) {
          g.save();
          g.rotate((i * TAU) / 4 + 0.4);
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(-34, -20, -28, -66, 0, -68);
          g.bezierCurveTo(28, -66, 34, -20, 0, 0);
          g.fillStyle = down(0, -68, [[0, tone(c, -0.12)], [1, tone(c, 0.3)]]);
          g.fill();
          g.restore();
        }
        disc(10, tone(c, -0.3));
        break;
      case "hibiscus":
        for (let i = 0; i < 5; i++) {
          g.save();
          g.rotate((i * TAU) / 5);
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(-22, -14, -50, -44, -30, -68);
          g.bezierCurveTo(-18, -80, -8, -70, 2, -74);
          g.bezierCurveTo(16, -80, 36, -72, 36, -54);
          g.bezierCurveTo(38, -34, 16, -14, 0, 0);
          g.fillStyle = down(0, -74, [[0, tone(c, -0.42)], [0.35, c], [1, tone(c, 0.24)]]);
          g.fill();
          g.strokeStyle = tone(c, -0.2) + "50";
          g.lineWidth = 1.4;
          g.beginPath();
          for (const x of [-14, 2, 17]) {
            g.moveTo(0, -16);
            g.quadraticCurveTo(x * 0.5, -38, x, -60);
          }
          g.stroke();
          g.restore();
        }
        g.strokeStyle = "#F4C15A";
        g.lineWidth = 4.5;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(16, -14, 24, -38);
        g.stroke();
        for (const [x, y] of [[24, -42], [18, -36], [29, -35], [20, -27], [26, -28]])
          disc(3.2, "#FFDF8E", x, y);
        break;
      case "star": {
        disc(80, fade(80, [[0, c + (dark ? "70" : "48")], [0.35, c + "1C"], [1, c + "00"]]));
        g.fillStyle = c;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? 9 : i % 4 ? 46 : 74, a = (i * TAU) / 8;
          if (i)
            g.quadraticCurveTo(Math.sin(a - TAU / 16) * 9, -Math.cos(a - TAU / 16) * 9, Math.sin(a) * r, -Math.cos(a) * r);
          else
            g.moveTo(0, -r);
        }
        g.closePath();
        g.fill();
        break;
      }
      case "bat": {
        // One wing and half the body, from the middle to the right: the page folds it.
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, -17);
        g.lineTo(5, -28);
        g.lineTo(9, -14);
        g.bezierCurveTo(20, -10, 28, -16, 34, -30);
        g.bezierCurveTo(54, -26, 70, -10, 78, 14);
        g.bezierCurveTo(68, 6, 58, 8, 53, 18);
        g.bezierCurveTo(44, 8, 34, 9, 28, 20);
        g.bezierCurveTo(20, 13, 11, 16, 7, 24);
        g.lineTo(0, 34);
        g.closePath();
        g.fill();
        break;
      }
    }
  }
  /** Out of focus. Where the browser cannot do it, made small and large again. */
  function soften(c, px) {
    const out = document.createElement("canvas");
    out.width = out.height = SPRITE;
    const g = out.getContext("2d");
    if (typeof g.filter === "string") {
      g.filter = `blur(${px}px)`;
      g.drawImage(c, 0, 0);
      return out;
    }
    const s = Math.max(6, Math.round(SPRITE / (px * 1.6))), small = document.createElement("canvas");
    small.width = small.height = s;
    small.getContext("2d").drawImage(c, 0, 0, s, s);
    g.imageSmoothingQuality = "high";
    g.drawImage(small, 0, 0, SPRITE, SPRITE);
    return out;
  }
  function sprite(kind, color, dark, k, blur) {
    const key = [kind, color, dark, k, blur].join(), old = made.get(key);
    if (old)
      return old;
    let c = document.createElement("canvas");
    c.width = c.height = SPRITE;
    const g = c.getContext("2d");
    g.translate(SPRITE / 2, SPRITE / 2);
    draw(g, kind, color, dark, k);
    // Kept off the edge, so that the blur is not cut.
    if (blur) {
      const s = document.createElement("canvas");
      s.width = s.height = SPRITE;
      s.getContext("2d").drawImage(c, SPRITE * 0.14, SPRITE * 0.14, SPRITE * 0.72, SPRITE * 0.72);
      c = soften(s, blur * SPRITE * 0.36);
    }
    made.set(key, c);
    return c;
  }
  /* ---------- the moon, and the fireworks ---------- */
  /** The moon goes up slowly, and next time somewhere else: standing still it would lie under the same words all day. */
  function rising(t, w, h) { const way = t / 95 + 0.06, n = Math.floor(way); return [w * (n ? mix(0.12, 0.88, rnd(n, 21)) : 0.84), h * (1.18 - 1.36 * (way - n))]; }
  function moon(g, dark, t, w, h) {
    const r = Math.max(26, Math.min(40, w * 0.03)), [x, y] = rising(t, w, h), c = dark ? "#F0E2B6" : "#F3DFA6", breath = 1 + 0.03 * Math.sin(t * 0.4);
    const halo = g.createRadialGradient(x, y, r * 0.9, x, y, r * 4 * breath);
    halo.addColorStop(0, c + (dark ? "58" : "80"));
    halo.addColorStop(0.35, c + "24");
    halo.addColorStop(1, c + "00");
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, y, r * 4.2, 0, TAU);
    g.fill();
    const f = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
    f.addColorStop(0, dark ? "#FFF8DF" : "#FFF6D8");
    f.addColorStop(0.7, c);
    f.addColorStop(1, dark ? "#DCC88F" : "#E9CB82");
    g.fillStyle = f;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function crescent(g, dark, t, w, h) {
    const r = Math.max(22, Math.min(34, w * 0.026)), [x, y] = rising(t, w, h), c = dark ? "#F3D78F" : "#D2A244";
    const halo = g.createRadialGradient(x, y, 0, x, y, r * 3.4);
    halo.addColorStop(0, c + (dark ? "3C" : "30"));
    halo.addColorStop(1, c + "00");
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, y, r * 3.4, 0, TAU);
    g.fill();
    g.save();
    g.translate(x, y);
    g.rotate(-0.5 + 0.03 * Math.sin(t * 0.35));
    const f = g.createLinearGradient(-r, -r, r, r);
    f.addColorStop(0, dark ? "#FFF1C4" : "#E9C676");
    f.addColorStop(1, c);
    g.fillStyle = f;
    // Slender: the outer circle, less one a little smaller and to the side.
    g.beginPath();
    g.arc(0, 0, r, 0.72, TAU - 0.72);
    const px = r * Math.cos(0.72), py = r * Math.sin(0.72), q = r * 0.2, R = Math.hypot(px - q, py), a = Math.atan2(py, px - q);
    g.arc(q, 0, R, -a, a, true);
    g.closePath();
    g.fill();
    g.restore();
  }
  /** A few at a time at the most, each with a rhythm of its own. */
  function fireworks(g, dark, t, w, h) {
    const INKS = dark ? ["#F3D08A", "#FFE9B8", "#E9B9C6", "#BFD2F2"] : ["#C4933A", "#D3A650", "#C9788C", "#7E9ACB"];
    g.lineCap = "round";
    for (let s = 0; s < 4; s++) {
      const P = 7.4 + s * 1.1, at = t + s * 2.6, n = Math.floor(at / P), u = at - n * P, q = n * 7 + s * 131, x = w * mix(0.08, 0.92, rnd(q, 1)), y = h * mix(0.14, 0.5, rnd(q, 2)), R = mix(70, 150, rnd(q, 3)) * Math.max(0.7, Math.min(1.15, w / 1300)), c = INKS[Math.floor(rnd(q, 4) * INKS.length)];
      if (u < 1.1) {
        // On its way up: a thread that thins out.
        const v = 1 - (1 - u / 1.1) ** 2, y1 = mix(y + R * 1.9, y, v), f = g.createLinearGradient(0, y1, 0, y1 + 46);
        f.addColorStop(0, c);
        f.addColorStop(1, c + "00");
        g.globalAlpha = 0.75 * (1 - v * 0.6);
        g.strokeStyle = f;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x, y1);
        g.lineTo(x + 3 * (1 - v), y1 + 46 * (1 - v * 0.6));
        g.stroke();
        continue;
      }
      const e = u - 1.1, life = 3.6;
      if (e > life)
        continue;
      const reach = (z) => 1 - Math.exp(-2.6 * Math.max(0, z)), N = 58, fall = 9 * e * e;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU + rnd(q + i, 5) * 0.09, long = R * (i % 3 ? mix(0.8, 1, rnd(q + i, 6)) : mix(0.42, 0.6, rnd(q + i, 6))), r1 = long * reach(e), r0 = long * reach(e - 0.34 - e * 0.12), dx = Math.cos(a), dy = Math.sin(a);
        const dim = Math.max(0, 1 - e / (life * mix(0.72, 1, rnd(q + i, 7)))), glint = e > 1.3 ? 0.55 + 0.45 * Math.sin(e * 15 + i * 2.3) : 1;
        g.globalAlpha = 0.85 * dim * glint;
        g.strokeStyle = c;
        g.lineWidth = mix(0.7, 1.5, dim);
        g.beginPath();
        g.moveTo(x + dx * r0, y + dy * r0 + fall * 0.8);
        g.lineTo(x + dx * r1, y + dy * r1 + fall);
        g.stroke();
        g.globalAlpha *= 0.9;
        g.fillStyle = c;
        g.beginPath();
        g.arc(x + dx * r1, y + dy * r1 + fall, 1.35, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  /** The animals of the Chinese years, each drawn with a few lines in a square of 200, all looking to the right. "x,y x,y …": one line; "|": the next. */
  const LINES = {
    rat: "172,118 158,104 143,97|143,97 142,82 130,71 115,74 109,87 116,100 130,104|110,92 90,88 64,96 44,118 38,144 46,164 62,173 90,174 112,173 130,174 134,168 126,162 136,150 143,138 156,135 169,127 172,118|86,132 69,139 64,156 76,171|42,158 26,168 13,156 14,134 26,118 20,102 8,98|150,111 152,112|162,125 180,133|160,128 174,142",
    ox: "145,70 132,66 116,62 98,68 76,80 52,80 36,88 30,104 28,122 34,140 28,156 30,176 28,188 42,188 43,172 48,156 60,142 80,150 100,150 116,144 118,160 116,176 114,188 128,188 130,172 134,154 142,138 151,126 152,114|152,114 162,118 174,122 182,116 180,106 170,94 161,80 154,72|154,72 170,66 177,50 170,30|146,69 160,59 167,48 170,30|144,77 131,75 121,84 133,88 145,83|32,96 20,108 16,128 18,146 11,157 16,168 23,157 18,146|160,91 162,92",
    tiger: "143,66 141,53 151,48 158,60 170,65 178,77 188,87 187,97 176,102 164,106 154,113|143,66 132,73 116,80 92,84 66,80 46,86 36,100 34,118 32,136 24,152 26,172 24,186 42,186 42,174 46,158 60,142 82,146 104,142 106,160 102,178 102,186 120,186 122,172 126,154 134,138 148,148 154,162 150,175 165,176 169,160 161,142 155,127 154,113|37,98 20,96 9,80 13,58 28,48 36,57|60,81 57,94 62,107|76,82 73,97 79,111|92,84 89,99 95,113|108,82 106,96 112,109|123,77 122,90 129,102|41,118 50,124 54,120|38,134 46,138 51,134|168,78 172,79|148,84 158,88|147,95 158,96",
    rabbit: "140,72 128,52 118,30 121,14 133,21 143,44 149,67|134,75 116,62 98,44 95,28 107,28 122,41|149,67 161,75 171,89 168,99 156,105 147,107 151,123 147,141 143,157 147,170 158,178 151,185 134,185 130,172 126,160|134,75 126,87 116,97 96,104 74,113 56,130 46,152 52,180 70,186 100,186 116,185 114,176 104,173|104,173 113,158 102,143 84,145|46,158 34,153 27,163 35,174 50,173|156,85 158,86|164,94 180,92|163,97 178,102",
    dragon: "147,44 135,47 120,54 109,67 104,87 113,103 122,114 129,122 131,124 128,129 122,134 114,135 105,134 101,129 96,118 94,105 88,89 74,77 56,73 38,80 25,93 21,110 22,127 29,141 34,151 34,161 31,169 23,174 14,178|153,68 144,70 136,74 133,79 132,81 136,85 146,94 155,108 161,128 151,148 134,162 112,164 91,158 78,142 72,126 69,111 68,103 62,98 56,95 50,97 43,103 39,113 38,125 42,136 46,149 44,163 37,175 24,178 14,178|150,45 160,40 172,44 184,50 192,60 186,68 176,68|176,68 164,70 158,76 172,80 166,88 152,84 142,72|156,42 148,28 134,22 122,10|142,25 140,14|152,44 138,40 122,44|146,50 128,48 110,56|186,56 198,48 196,32|180,68 194,78 190,96|148,104 166,108 172,122 184,120|172,122 180,130|172,122 168,134|92,140 88,160 98,172 92,184|98,172 106,182|98,172 112,172|50,96 52,114 64,122 60,134|64,122 72,130|168,52 171,53",
    snake: "146,44 138,48 127,56 121,69 119,83 124,96 129,106 131,114 132,118 127,123 120,127 110,127 98,126 86,122 70,120 54,128 44,145 51,163 64,175 82,180 100,181 117,180 131,178 143,180 157,180 171,173 180,163 182,152 180,144|154,60 147,63 141,68 138,74 137,81 141,88 147,98 152,110 152,126 143,140 128,149 110,151 94,150 80,146 74,144 70,147 68,147 70,148 76,153 86,157 100,159 116,159 133,158 146,162 155,164 164,162 172,157 177,151 180,144|149,43 160,38 174,44 181,52 174,59 162,61 151,61|181,52 190,52 196,47|190,52 196,57|164,47 166,48",
    horse: "142,45 143,31 150,43 159,55 171,69 179,79 174,89 164,88 154,83 146,85 142,99 146,114 142,128|142,45 128,51 117,67 108,84 96,94 76,98 56,92 40,100 34,116 38,132 32,146 20,158 16,174 10,187 22,188 28,174 34,162 48,152 60,138 82,142 104,138 110,154 108,172 104,188 116,188 120,172 122,154 128,141 142,143 154,142 154,150 148,162 157,166 165,152 168,138 158,130 142,128|141,42 124,38 108,46 98,60 88,62|132,50 114,55 102,70 88,76|121,62 108,72 98,84 82,88|39,103 22,97 9,108 4,130 8,152 15,134 22,121 35,114|158,61 160,62",
    goat: "138,52 134,38 122,26 106,22 92,30 86,44 90,56|131,56 125,43 114,35 104,36 97,44 90,56|138,52 146,60 155,72 163,80 166,86 161,91 152,90 146,90 141,94|152,91 154,100 149,113 145,104 143,94|130,60 118,59 106,66 118,70 129,67|141,94 138,108 142,122 140,136|124,70 116,84 104,96 84,102 62,102 46,106 36,116 33,130 36,142 34,152 28,162 31,176 29,190 38,190 39,176 40,164 50,152 58,142 76,146 96,146 112,144 124,148 125,160 124,176 121,190 130,190 132,176 133,160 136,150 150,152 152,158 149,170 156,171 160,158 163,147 152,142 140,136|38,112 28,104 25,93 33,97 43,107|145,69 147,70",
    monkey: "108,82 101,62 108,44 126,35 144,41 152,56|152,56 162,66 162,80 150,88 134,88 122,80|152,56 142,48 134,54 126,52 120,62 122,80|102,56 92,54 86,64 92,75 103,73|108,82 90,99 76,124 72,150 82,172 104,183 130,184 148,184 148,175 132,171|132,171 147,152 143,135 127,136 108,153|134,88 137,100 146,110|116,102 126,120 144,128 158,122 166,114|146,110 156,108|164,118 154,106 158,92 170,90 183,93 186,106 177,117 164,118|170,90 172,82 181,78 180,86 170,90|76,162 54,168 35,152 33,126 46,110 60,117 57,131 46,130|140,62 142,63",
    rooster: "138,53 133,38 143,42 147,29 153,40 163,34 161,50|161,50 167,58 181,65 166,69|166,69 168,82 160,90 155,78|155,78 155,96 157,116 147,136 128,148 108,152 92,146 78,133|138,53 133,69 122,86 106,96 88,94|88,94 74,74 58,48 38,32 17,40|17,40 36,48 48,64 56,82|56,82 38,64 20,62 6,80|6,80 24,78 40,87 52,100|52,100 36,95 22,104 17,122|17,122 34,113 52,117 78,133|126,102 119,121 100,131 78,120|126,102 110,104 94,106|112,152 110,168 112,184|98,189 112,184 126,189|128,148 131,164 136,180|122,185 136,180 150,185|156,57 158,58",
    dog: "134,54 128,34 143,39 152,51 160,61 175,67 184,75 179,85 163,89 151,93|151,93 151,110 153,128 147,150 147,172 156,180 150,185 132,185 130,167 126,146|134,54 126,66 122,82 106,98 86,118 70,142 64,166 70,185 100,186 122,186 122,178 108,175|108,175 115,158 102,144 84,149|66,172 46,175 30,160 30,138 44,128 55,139 47,150|123,82 136,94 151,94|153,63 155,64|176,69 179,74",
    pig: "150,85 141,66 124,60 124,78 134,94|124,72 100,65 70,66 44,80 32,104 34,130 42,148 42,166 41,180 58,180 62,165 69,155 90,160 112,156 116,168 115,180 132,180 135,164 143,149 155,139 165,129|150,85 162,94 172,103|172,103 183,104 187,115 183,126 173,130 165,129|172,103 169,116 173,130|33,108 19,106 12,94 20,86 28,94 20,104 6,104|156,104 158,105|179,111 180,113|178,120 179,122|152,130 158,126 164,120",
  };
  const grains = new Map();
  /** The lines as grains lying on them, evenly: smooth curves through the points above. */
  function grainsOf(a) {
    const had = grains.get(a);
    if (had)
      return had;
    const out = [], GAP = 1.5;
    for (const line of LINES[a].split("|")) {
      const p = line.split(" ").map((s) => s.split(",").map(Number)), way = [];
      for (let i = 0; i < p.length - 1; i++)
        for (let k = 0; k < 14; k++) {
          const [o, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]], u = k / 14;
          way.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - o[j]) * u + (2 * o[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - o[j] - 3 * c[j] + d[j]) * u * u * u)));
        }
      way.push(p[p.length - 1]);
      let left = 0;
      for (let i = 1; i < way.length; i++) {
        const [x, y] = way[i - 1], dx = way[i][0] - x, dy = way[i][1] - y, l = Math.hypot(dx, dy);
        let u = left;
        for (; u < l; u += GAP)
          out.push({ x: x + (dx * u) / l, y: y + (dy * u) / l });
        left = u - l;
      }
    }
    grains.set(a, out);
    return out;
  }
  /** Seconds: one round, how long the dust needs to come together, until when it stays, until when it has blown away. */
  const ROUND = 48, COME = 8, STAY = 24, GONE = 33;
  /** The wind brings gold dust together into the animal of the year, a light runs over it, and the wind takes it away again. */
  function figure(g, a, dark, t, w, h) {
    // Whoever opens a page finds it there: the scene starts at 40 seconds, and a picture at rest shows this moment.
    const at = t - 40 + 12, u = wrap(at, ROUND), n = Math.floor(at / ROUND);
    if (u > GONE)
      return;
    const S = Math.min(h * 0.5, w * (w < 700 ? 0.68 : 0.32), 460), k = S / 200, spot = wrap(n, 3), slow = (v) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
    const X = w * (w < 700 ? 0.5 : [0.7, 0.3, 0.52][spot]) - S / 2 + 5 * Math.sin(t * 0.23), Y = h * [0.46, 0.52, 0.42][spot] - S / 2 + 4 * Math.sin(t * 0.31);
    const inks = GOLD_LEAF[dark ? 1 : 0], shine = wrap(u * 38, 330) - 60;
    grainsOf(a).forEach((o, i) => {
      const r = rnd(i, 21), q = rnd(i, 22), p = rnd(i, 23) * TAU;
      // It comes on the wind from the left, the near end first, and leaves to the right, the front first.
      const come = slow((u - r * 2.2 - (o.x / 200) * 2.2) / (COME - 4.4)), go = u < STAY ? 0 : ((u - STAY - r * 2 - (1 - o.x / 200) * 2.4) / (GONE - STAY - 4.4)), away = Math.min(1, Math.max(0, go)) ** 1.7;
      const alpha = come ** 1.4 * (1 - away) ** 1.3;
      if (alpha < 0.02)
        return;
      const f = 1 - come, x = X + o.x * k + (r - 0.5) * 1.5 - f * (90 + 200 * q) + away * (120 + 230 * q) + (f + away) * 16 * Math.sin(t * 1.1 + p);
      const y = Y + o.y * k + (q - 0.5) * 1.5 + f * (r - 0.65) * 190 + away * (r - 0.7) * 200 + (f + away) * 14 * Math.cos(t * 0.9 + p);
      const lit = Math.exp(-(((o.x + o.y * 0.35 - shine) / 17) ** 2)), s = (mix(1.1, 2.1, q * q) + (i % 23 === 0 ? 0.7 : 0) + lit * 0.7) * 2.5;
      g.globalAlpha = Math.min(1, alpha * (0.62 + 0.28 * Math.sin(t * mix(0.8, 2, r) + p) + 0.4 * lit));
      g.drawImage(sprite("ember", inks[i % inks.length], dark, 0, 0), x - s, y - s, s * 2, s * 2);
    });
    g.globalAlpha = 1;
  }
  /** One moment of it (`t`, seconds) on a window of `w` by `h` px. */
  function paintScene(g, fest, dark, t, w, h, animal) {
    const S = SCENES[fest], wind = carried(t);
    g.globalAlpha = 1;
    if (fest === "cny" && animal)
      figure(g, animal, dark, t, w, h);
    if (S.solo === "moon")
      moon(g, dark, t, w, h);
    else if (S.solo === "crescent")
      crescent(g, dark, t, w, h);
    else if (S.solo === "fireworks")
      fireworks(g, dark, t, w, h);
    S.air.forEach((d, k) => {
      const n = Math.max(2, Math.round((d.n * w * h) / 1e6)), inks = d.ink[dark ? 1 : 0];
      for (let i = 0; i < n; i++) {
        const q = i + k * 1000 + 1, z = rnd(q, 5), size = mix(d.size[0], d.size[1], z), pad = size * 2 + d.sway, p = rnd(q, 6) * TAU, H = h + 2 * pad, W = w + 2 * pad;
        // Shared out evenly from side to side and from top to bottom, then nudged: a few things fallen together by chance would look like a heap.
        const fx = (i + rnd(q, 8)) / n, fy = wrap(i * 0.618034 + rnd(q, 7) * 0.22, 1), img = sprite(d.kind, inks[Math.floor(rnd(q, 11) * inks.length)], dark, d.kind === "crystal" || d.kind === "plum" ? Math.floor(rnd(q, 12) * 4) : 0, d.blur ?? 0);
        let a = mix(d.a[0], d.a[1], z);
        g.save();
        if (d.kind === "bat") {
          // Across the window, now one way and now the other, in long shallow bows.
          const way = rnd(q, 13) < 0.5 ? -1 : 1, x = wrap(fx * W + way * mix(24, 44, z) * t, W) - pad, y = h * mix(0.06, 0.86, fy) + Math.sin(t * mix(0.4, 0.7, rnd(q, 9)) + p) * d.sway, beat = Math.sin(t * mix(9, 6.5, z) + p), glide = Math.sin(t * 0.7 + p) > 0.45 ? 0.25 : 1;
          g.globalAlpha = a;
          g.translate(x, y - beat * glide * size * 0.12);
          g.rotate(way * 0.12 * Math.cos(t * 0.55 + p));
          for (const s of [-1, 1]) {
            g.save();
            g.scale(s, 1);
            g.transform(0.8 + 0.2 * beat * glide, -0.3 * beat * glide, 0, 1, 0, 0);
            g.drawImage(img, SPRITE / 2, 0, SPRITE / 2, SPRITE, 0, -size, size, size * 2);
            g.restore();
          }
          g.restore();
          continue;
        }
        const v = mix(d.v[0], d.v[1], z), swing = Math.sin(t * mix(0.3, 0.62, rnd(q, 9)) + p) + 0.35 * Math.sin(t * mix(0.8, 1.3, rnd(q, 10)) + p * 2);
        g.translate(wrap(fx * W + d.wind * wind * mix(0.8, 1.2, z), W) - pad + swing * d.sway * 0.74, wrap(fy * H + v * t, H) - pad);
        let s = size;
        if (d.kind === "dot")
          s = size * (d.blur ? 1.4 : 1.43);
        else if (d.kind === "crystal") {
          g.rotate(p + t * mix(-0.32, 0.32, rnd(q, 13)));
          g.scale(1, 0.72 + 0.28 * Math.cos(t * mix(0.3, 0.7, rnd(q, 14)) + p));
          a *= 0.86 + 0.14 * Math.sin(t * 1.3 + p);
        }
        else if (d.kind === "star")
          a *= 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(t * mix(0.6, 1.5, rnd(q, 12)) + p * 3)) ** 1.6;
        // A spark glimmers; a flame flickers and leans, never two in step.
        else if (d.kind === "ember") {
          s = size * 2.6;
          a *= 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * mix(0.9, 2.2, rnd(q, 12)) + p * 3));
        }
        else if (d.kind === "light") {
          s = size * 2;
          const beat = 0.6 * Math.sin(t * 6.3 + p) + 0.4 * Math.sin(t * 10.1 + p * 2);
          g.rotate(0.12 * Math.sin(t * 0.9 + p) + 0.03 * beat);
          g.scale(1 - 0.03 * beat, 1 + 0.07 * beat);
          a *= 0.94 + 0.06 * beat;
        }
        else if (d.kind === "hibiscus" || d.kind === "blossom" || d.kind === "plum") {
          g.rotate(p + t * mix(0.15, 0.4, rnd(q, 13)) * (rnd(q, 14) < 0.5 ? -1 : 1));
          g.scale(1, (d.kind === "plum" ? 0.74 : 0.62) + (d.kind === "plum" ? 0.26 : 0.38) * Math.cos(t * mix(0.35, 0.7, rnd(q, 15)) + p));
        }
        else { // A petal, a leaf: it turns over as it falls, and seen from the side it is thin.
          const turn = Math.cos(t * mix(0.5, 1, rnd(q, 13)) + p);
          g.rotate(p + swing * 0.7 + (d.kind === "leaf" ? 1.1 : 0));
          g.scale(d.kind === "leaf" ? 0.6 + 0.4 * Math.abs(turn) : 0.34 + 0.66 * Math.abs(turn), 1);
        }
        if (d.blur && d.kind !== "dot")
          s /= 0.72;
        g.globalAlpha = a;
        g.drawImage(img, -s, -s, s * 2, s * 2);
        g.restore();
      }
    });
    g.globalAlpha = 1;
  }

  return { SCENES, paintScene };
});
