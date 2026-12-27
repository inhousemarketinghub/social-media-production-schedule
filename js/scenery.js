/* What moves on a festival: one thing, and nothing else. Snow at Christmas, red lanterns rising at Chinese New Year, bats at Halloween.
   Kept as bare as it can be: no picture behind it, no colour laid over the page, no second motif for decoration. What makes it look good is depth: far ones small, slow and
   faint, near ones larger and out of focus, all in the same slow wind. Nothing is stored: where everything is follows from the time alone, so a picture at rest is just one
   moment of it. The sister product has the same (lib/scenery.ts there): change both. In the page this is window.Scenery. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Scenery = make(); })(globalThis, function () {
  const SNOW = [["#9FBFE2", "#B1CBE8"], ["#EAF2FC"]], ICE = [["#7FA6D2", "#92B4DA", "#6F9ACB"], ["#EAF3FF", "#D6E6FA"]];
  const SCENES = {
    /* Fireworks in fine gold lines, one after the other, far away. */
    newyear: { solo: "fireworks", air: [] },
    /* Red lanterns, let go, rising slowly. */
    cny: { air: [
        { kind: "lantern", n: 5, size: [9, 15], v: [-6, -10], sway: 10, wind: 0.3, a: [0.4, 0.62], ink: [["#D8352F"], ["#E2463A"]], blur: 0.04 },
        { kind: "lantern", n: 4, size: [18, 27], v: [-12, -18], sway: 16, wind: 0.5, a: [0.8, 0.95], ink: [["#D42B2A"], ["#E0402F"]] },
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
    /* Small lamps of clay, each with its flame. */
    deepavali: { air: [
        { kind: "diya", n: 6, size: [7, 11], v: [-5, -9], sway: 9, wind: 0.25, a: [0.5, 0.7], ink: [["#B4603A"], ["#A9572F"]], blur: 0.03 },
        { kind: "diya", n: 4, size: [15, 22], v: [-10, -16], sway: 14, wind: 0.4, a: [0.9, 1], ink: [["#A9532D"], ["#B9643A"]] },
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
      case "lantern": {
        disc(80, fade(80, [[0, (dark ? "#FF9A4A" : "#FFB070") + (dark ? "66" : "4D")], [1, "#FF9A4A00"]], 0, -8), 0, 0);
        // The body, lit from inside, with its ribs.
        g.save();
        g.translate(0, -8);
        g.beginPath();
        g.ellipse(0, 0, 47, 37, 0, 0, TAU);
        g.fillStyle = fade(50, [[0, "#FFB45E"], [0.32, tone(c, 0.18)], [0.78, c], [1, tone(c, -0.28)]], 0, 5);
        g.fill();
        g.clip();
        g.strokeStyle = tone(c, -0.35) + "66";
        g.lineWidth = 1.6;
        for (const r of [12, 25, 37]) {
          g.beginPath();
          g.ellipse(0, 0, r, 37, 0, 0, TAU);
          g.stroke();
        }
        g.restore();
        const gold = g.createLinearGradient(-20, 0, 20, 0);
        gold.addColorStop(0, "#B98431");
        gold.addColorStop(0.5, "#F6DD9B");
        gold.addColorStop(1, "#B98431");
        g.fillStyle = gold;
        g.beginPath();
        g.roundRect(-19, -50, 38, 8, 3);
        g.roundRect(-17, 26, 34, 7, 3);
        g.fill();
        g.strokeStyle = "#C9983F";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -50);
        g.lineTo(0, -60);
        g.moveTo(0, 33);
        g.lineTo(0, 42);
        g.stroke();
        g.strokeStyle = tone(c, -0.1);
        g.lineWidth = 1.8;
        g.beginPath();
        for (let i = -3; i <= 3; i++) {
          g.moveTo(i * 0.9, 42);
          g.lineTo(i * 2.1, 73 - Math.abs(i) * 1.5);
        }
        g.stroke();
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
      case "diya": {
        // The bowl; its flame is drawn apart, because it lives.
        g.beginPath();
        g.moveTo(-50, 16);
        g.bezierCurveTo(-34, 12, 34, 12, 54, 10);
        g.bezierCurveTo(48, 40, 24, 52, 0, 52);
        g.bezierCurveTo(-26, 52, -44, 38, -50, 16);
        g.fillStyle = down(10, 54, [[0, tone(c, 0.28)], [0.4, c], [1, tone(c, -0.35)]]);
        g.fill();
        g.beginPath();
        g.ellipse(2, 14, 50, 7, -0.05, 0, TAU);
        g.fillStyle = "#F7C566";
        g.fill();
        g.strokeStyle = tone(c, 0.35);
        g.lineWidth = 2.5;
        g.stroke();
        g.fillStyle = "#F6D58A";
        for (let i = -2; i <= 2; i++)
          disc(2.6, "#F6D58A", i * 14, 34 - Math.abs(i) * 2.4);
        break;
      }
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
  function flame(g, s, t, p, dark) {
    const beat = 1 + 0.07 * Math.sin(t * 7.1 + p) + 0.05 * Math.sin(t * 11.7 + p * 2), lean = 0.09 * Math.sin(t * 2.3 + p) + 0.04 * Math.sin(t * 5.9 + p), H = s * 0.86 * beat;
    const glow = g.createRadialGradient(0, -s * 0.2, 0, 0, -s * 0.2, s * 1.7);
    glow.addColorStop(0, dark ? "rgb(255 176 74 / .5)" : "rgb(255 176 74 / .42)");
    glow.addColorStop(1, "rgb(255 176 74 / 0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, -s * 0.2, s * 1.7 * beat, 0, TAU);
    g.fill();
    const tongue = (k, c0, c1) => { const x = lean * s * 2.2 * k, y = s * 0.16, f = g.createLinearGradient(0, y, 0, y - H * k); f.addColorStop(0, c0); f.addColorStop(1, c1); g.fillStyle = f; g.beginPath(); g.moveTo(x, y - H * k); g.bezierCurveTo(s * 0.12 * k + x * 0.6, y - H * k * 0.6, s * 0.3 * k, y - H * k * 0.3, 0, y); g.bezierCurveTo(-s * 0.3 * k, y - H * k * 0.3, -s * 0.12 * k + x * 0.6, y - H * k * 0.6, x, y - H * k); g.fill(); };
    tongue(1, "#FFB23E", "#F0782C");
    tongue(0.62, "#FFF6D2", "#FFD673");
  }
  /** One moment of it (`t`, seconds) on a window of `w` by `h` px. */
  function paintScene(g, fest, dark, t, w, h) {
    const S = SCENES[fest], wind = carried(t);
    g.globalAlpha = 1;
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
        const fx = (i + rnd(q, 8)) / n, fy = wrap(i * 0.618034 + rnd(q, 7) * 0.22, 1), img = sprite(d.kind, inks[Math.floor(rnd(q, 11) * inks.length)], dark, d.kind === "crystal" ? Math.floor(rnd(q, 12) * 4) : 0, d.blur ?? 0);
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
        else if (d.kind === "lantern" || d.kind === "diya") {
          g.rotate(0.07 * Math.sin(t * 0.8 + p));
          s = size * 1.7;
        }
        else if (d.kind === "hibiscus" || d.kind === "blossom") {
          g.rotate(p + t * mix(0.15, 0.4, rnd(q, 13)) * (rnd(q, 14) < 0.5 ? -1 : 1));
          g.scale(1, 0.62 + 0.38 * Math.cos(t * mix(0.35, 0.7, rnd(q, 15)) + p));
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
        if (d.kind === "diya") {
          g.translate(s * 0.02 * (d.blur ? 0.72 : 1), s * 0.02);
          flame(g, s * (d.blur ? 0.72 : 1), t, p, dark);
        }
        g.restore();
      }
    });
    g.globalAlpha = 1;
  }

  return { SCENES, paintScene };
});
