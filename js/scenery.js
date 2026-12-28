/* What moves on a festival: one thing, and nothing else. Snow at Christmas, gold dust that gathers into the animal of the year at Chinese New Year, fireworks that write the year at New Year, bats at Halloween.
   Kept as bare as it can be: no picture behind it, no colour laid over the page, no second motif for decoration. What makes it look good is depth: far ones small, slow and
   faint, near ones larger and out of focus, all in the same slow wind. Nothing is stored: where everything is follows from the time alone, so a picture at rest is just one
   moment of it. The sister product has the same (lib/scenery.ts there): change both. In the page this is window.Scenery. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./numerals.js')); else root.Scenery = make(root.Numerals); })(globalThis, function ({ FIGURES, TALL, WIDE, figuresOf, room, styleOf }) {
  const SNOW = [["#9FBFE2", "#B1CBE8"], ["#EAF2FC"]], ICE = [["#7FA6D2", "#92B4DA", "#6F9ACB"], ["#EAF3FF", "#D6E6FA"]];
  /** Gold leaf, crumbled; red paper; and the light of a small oil lamp. */
  const GOLD = [["#CF9F45", "#DDB564"], ["#F2D391", "#E6BD6C"]], GOLD_LEAF = [["#B67E1E", "#C68F2C", "#A86F14"], ["#F6D995", "#EBC171", "#FFE9B8"]], PAPER = [["#C9252B", "#D8383A", "#B81D26"], ["#E8443F", "#F26156", "#D93A3B"]], LAMP = [["#E39A34", "#EDB04E"], ["#FFC766", "#FFDC94"]];
  const SCENES = {
    /* Fireworks that write the year; before midnight the old one, whose last figure then bursts into the new one (`writeYear`). Between them round ones, now and then in the colour of that year. */
    newyear: { solo: "fireworks", air: [] },
    /* What lies in the street after the firecrackers: torn red paper, coming down like snow, with gold dust in it; between them a few red paper cuts from the window, turning. Now and then the
       gold gathers into the animal of the year (`figure`). */
    cny: { air: [
        { kind: "dot", n: 60, size: [0.9, 1.7], v: [10, 17], sway: 9, wind: 0.7, a: [0.5, 0.95], ink: GOLD },
        { kind: "shred", n: 30, size: [2.2, 3.8], v: [16, 27], sway: 16, wind: 0.9, a: [0.55, 0.9], ink: PAPER },
        { kind: "shred", n: 9, size: [4.6, 7], v: [28, 42], sway: 24, wind: 1.2, a: [0.85, 1], ink: PAPER },
        { kind: "papercut", n: 3, size: [17, 23], v: [12, 18], sway: 18, wind: 0.7, a: [0.5, 0.68], ink: PAPER },
        { kind: "papercut", n: 2.6, size: [30, 42], v: [20, 29], sway: 26, wind: 1, a: [0.88, 1], ink: PAPER },
        { kind: "shred", n: 2, size: [13, 20], v: [52, 74], sway: 34, wind: 1.9, a: [0.3, 0.46], ink: PAPER, blur: 0.22 },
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
    /* The festival of lights: a few sparks going up, far and fine, then soft ones, and a handful of small flames, each alive. Few: it is a quiet light, not a fire. */
    deepavali: { air: [
        { kind: "ember", n: 58, size: [0.8, 1.6], v: [-8, -14], sway: 9, wind: 0.5, a: [0.5, 0.9], ink: LAMP },
        { kind: "ember", n: 13, size: [1.9, 3], v: [-15, -24], sway: 16, wind: 0.8, a: [0.65, 0.95], ink: LAMP },
        { kind: "light", n: 3, size: [6, 9], v: [-10, -16], sway: 14, wind: 0.6, a: [0.6, 0.8], ink: LAMP },
        { kind: "light", n: 2.4, size: [12, 17], v: [-17, -25], sway: 22, wind: 0.8, a: [0.88, 1], ink: LAMP },
        { kind: "dot", n: 1.6, size: [12, 19], v: [-34, -50], sway: 30, wind: 1.3, a: [0.2, 0.32], ink: LAMP, blur: 0.3 },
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
      case "papercut": {
        // Red paper, folded and cut with scissors: the whole round first, then everything that falls out of it. `k`: which of the four.
        const N = [8, 6, 8, 4][k], turn = (n, f) => { for (let i = 0; i < n; i++) {
          g.save();
          g.rotate((i * TAU) / n);
          f(i);
          g.restore();
        } };
        const drop = (y0, y1, wide, x = 0) => { g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + wide, mix(y0, y1, 0.35), x + wide * 0.8, mix(y0, y1, 0.85), x, y1); g.bezierCurveTo(x - wide * 0.8, mix(y0, y1, 0.85), x - wide, mix(y0, y1, 0.35), x, y0); g.fill(); };
        const slit = (r, a0, a1, thick) => { g.lineWidth = thick; g.beginPath(); g.arc(0, 0, r, a0 - TAU / 4, a1 - TAU / 4); g.stroke(); };
        const sheet = g.createLinearGradient(-60, -60, 60, 60);
        sheet.addColorStop(0, tone(c, 0.12));
        sheet.addColorStop(1, tone(c, -0.08));
        g.fillStyle = sheet;
        g.lineCap = "round";
        if (k === 3) { // A square on its corner, as it hangs on the door.
          g.save();
          g.rotate(TAU / 8);
          g.beginPath();
          g.rect(-52, -52, 104, 104);
          g.fill();
          g.restore();
          turn(4, () => { g.save(); g.rotate(TAU / 8); for (let i = -4; i <= 4; i++)
            disc(6.6, sheet, i * 11.6, -52); g.restore(); });
        }
        else {
          disc(62, sheet);
          turn(N * 2, (i) => disc(i % 2 ? 8 : 11.5, sheet, 0, -62));
        }
        g.globalCompositeOperation = "destination-out";
        g.fillStyle = g.strokeStyle = "#000";
        if (k === 3) {
          turn(4, () => {
            g.save();
            g.rotate(TAU / 8);
            for (let i = -4; i <= 4; i++)
              disc(2.6, "#000", i * 11.6, -52.5);
            g.lineWidth = 2.6;
            g.beginPath();
            g.moveTo(-41, -43);
            g.lineTo(41, -43);
            g.stroke();
            // The corners: a cloud each.
            g.restore();
            drop(-52, -40, 5);
            slit(46, -0.16, -0.05, 2.6);
            slit(46, 0.05, 0.16, 2.6);
          });
          slit(35, 0, TAU, 2.4);
        }
        else {
          turn(N * 2, (i) => (i % 2 ? disc(3, "#000", 0, -62) : drop(-69, -58, 4.6)));
          turn(N * 6, () => { g.lineWidth = 1.7; g.beginPath(); g.moveTo(0, -54.5); g.lineTo(0, -51); g.stroke(); });
          if (k === 0)
            turn(N, () => { drop(-30, -47, 6.6); slit(41, TAU / 16 - 0.1, TAU / 16 + 0.1, 3); g.save(); g.rotate(TAU / 16); drop(-27, -36, 3.4); g.restore(); g.lineWidth = 1.8; for (const s of [-1, 1]) {
              g.beginPath();
              g.moveTo(s * 9, -30);
              g.quadraticCurveTo(s * 14, -38, s * 7.6, -48);
              g.stroke();
            } });
          else if (k === 1)
            turn(N, () => {
              g.lineWidth = 2.5;
              for (const s of [-1, 1]) {
                g.beginPath();
                g.moveTo(s * 2.4, -29);
                g.bezierCurveTo(s * 5, -46, s * 22, -47, s * 18.5, -36.5);
                g.bezierCurveTo(s * 16, -31, s * 9.5, -35, s * 13, -39.5);
                g.stroke();
              }
              drop(-34, -48, 3.2);
              g.save();
              g.rotate(TAU / 12);
              drop(-28, -38, 4.2);
              g.restore();
            });
          else { // A lattice of the old windows around a plum blossom.
            g.lineWidth = 2.6;
            for (const o of [0, TAU / 8]) {
              g.save();
              g.rotate(o);
              g.strokeRect(-33.5, -33.5, 67, 67);
              g.restore();
            }
            turn(N, () => { drop(-37.5, -45.5, 2.8); g.save(); g.rotate(TAU / 16); drop(-28.5, -34, 2.6); g.restore(); });
          }
          slit(25.5, 0, TAU, 2.2);
        }
        if (k === 2)
          turn(5, () => { drop(-5, -21, 8.4); }); // the blossom
        else {
          g.font = `900 ${k === 3 ? 46 : 32}px "Kaiti SC", STKaiti, KaiTi, "Songti SC", "Noto Serif SC", serif`;
          g.textAlign = "center";
          g.textBaseline = "alphabetic";
          const m = g.measureText("福"), up = m.actualBoundingBoxAscent || 27, low = m.actualBoundingBoxDescent || 5;
          g.fillText(k === 1 ? "春" : "福", 0, (up - low) / 2);
          g.lineWidth = k === 3 ? 1.5 : 1.1;
          g.strokeText(k === 1 ? "春" : "福", 0, (up - low) / 2);
        }
        g.globalCompositeOperation = "source-over";
        break;
      }
      case "shred": {
        // A scrap of a burst firecracker: torn at the ends, a little lighter where it was folded.
        const T = [[[-26, -58], [8, -66], [30, -50], [22, -4], [34, 44], [6, 60], [-22, 52], [-30, 6]], [[-40, -34], [2, -46], [42, -30], [36, 22], [10, 40], [-34, 30]], [[-16, -68], [18, -60], [14, -16], [24, 30], [8, 68], [-20, 58], [-12, 8], [-24, -30]], [[-36, -44], [30, -52], [40, 8], [8, 50], [-30, 26]]];
        g.beginPath();
        T[k].forEach(([x, y]) => g.lineTo(x, y));
        g.closePath();
        const f = g.createLinearGradient(-40, -20, 40, 20);
        f.addColorStop(0, tone(c, 0.2));
        f.addColorStop(0.48, c);
        f.addColorStop(0.52, tone(c, -0.18));
        f.addColorStop(1, tone(c, -0.04));
        g.fillStyle = f;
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
      case "grain":
        // A spark by day: no light around it, which a bright page swallows, but a full little grain with a bright side.
        disc(74, fade(74, [[0, tone(c, -0.12)], [0.5, c + "E6"], [0.68, c + "50"], [1, c + "00"]]));
        g.translate(-13, -15);
        disc(20, fade(20, [[0, tone(c, 0.72)], [1, tone(c, 0.72) + "00"]]));
        g.translate(13, 15);
        break;
      case "flake": {
        // A scrap of gold leaf, turning as it falls (`k`, 0 to 7): edge on it is a dark line, flat to the light it flashes.
        const turn = Math.abs(Math.cos((k * Math.PI) / 8)), face = [0.62, 0.34, 0.08, -0.12, -0.3, -0.12, 0.14, 0.4][k], f = g.createLinearGradient(-40, -50, 40, 50);
        g.rotate(0.5 + k * 0.16);
        g.scale(Math.max(0.16, turn), 1);
        g.beginPath();
        [[-44, -50], [18, -62], [52, -14], [34, 46], [-16, 60], [-50, 12]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        f.addColorStop(0, tone(c, face));
        f.addColorStop(0.45, tone(c, Math.min(0.9, face + 0.22)));
        f.addColorStop(1, tone(c, face - 0.42));
        g.fillStyle = f;
        g.fill();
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
    const N = c.width, out = document.createElement("canvas");
    out.width = out.height = N;
    const g = out.getContext("2d");
    if (typeof g.filter === "string") {
      g.filter = `blur(${px}px)`;
      g.drawImage(c, 0, 0);
      return out;
    }
    const s = Math.max(6, Math.round(N / (px * 1.6))), small = document.createElement("canvas");
    small.width = small.height = s;
    small.getContext("2d").drawImage(c, 0, 0, s, s);
    g.imageSmoothingQuality = "high";
    g.drawImage(small, 0, 0, N, N);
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
  const slow = (v) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
  /** A firework that has burst `e` seconds ago, reaching `R` px: round and full, no two sparks alike. An outer crown in one colour (`c`) and a heart in another (`c2`), or, one in three, a golden willow whose
    long threads hang down; every spark has a glowing head and a tail that thins out, and at the end they crackle. `q`: which one. (In the form of a star or a heart they were too orderly, not brilliant.) */
  function burst(g, c, c2, dark, x, y, R, e, q) {
    const willow = rnd(q, 44) < 0.34, life = willow ? 3.9 : 3.7;
    if (e < 0 || e > life)
      return;
    const reach = (z) => 1 - Math.exp(-(willow ? 2 : 2.7) * Math.max(0, z)), drop = (z) => { const v = Math.max(0, z); return ((willow ? 13 : 9) * v * v) / (1 + 0.32 * v); }, lines = slow((willow ? 2.7 : 2) - e), dust = 1 - 0.75 * lines;
    g.lineCap = "round";
    // The flash it begins with.
    if (e < 0.5) {
      g.globalAlpha = (1 - e / 0.5) ** 2 * (dark ? 0.8 : 0.55);
      const s = R * (0.25 + 0.7 * e);
      g.drawImage(sprite("ember", c2, dark, 0, 0), x - s, y - s, s * 2, s * 2);
    }
    const ring = (N, far, loose, color, k, heavy) => {
      const bit = dark ? "ember" : "grain", fine = dark ? 1 : 0.56, head = sprite(bit, color, dark, 0, 0), spark = sprite(bit, c2, dark, 0, 0);
      for (let i = 0; i < N; i++) {
        const j = q + i + k * 200, a = ((i + rnd(j, 5) * 0.7) / N) * TAU, long = R * far * (i % 4 === 3 ? mix(0.45, 0.8, rnd(j, 6)) : mix(1 - loose, 1, rnd(j, 6))), die = life * mix(0.66, 1, rnd(j, 7)), dim = Math.max(0, 1 - e / die) * (dark ? 1 : 1 - slow((e - 1.3) / (willow ? 1.7 : 1.1)));
        if (dim <= (dark ? 0 : 0.01))
          continue;
        const dx = Math.cos(a), dy = Math.sin(a), at = (z) => [x + dx * long * reach(z), y + dy * long * reach(z) + drop(z) * mix(0.8, 1.15, rnd(j, 8))], [x1, y1] = at(e), glint = e > 1.2 ? 0.5 + 0.5 * Math.sin(e * mix(13, 21, rnd(j, 9)) + i * 2.3) : 1, al = Math.min(1, dim * 2.6) * heavy * (dark ? 1 : Math.min(1, 0.15 + e * 2.4)), tail = (willow ? 0.62 : 0.4) + 0.24 * e;
        // By day a spark goes out with its line: what is left of it would be a ring of dots, not of lights.
        // While it flies out it draws a line that thins out behind it; as it slows down the line crumbles into dust that hangs in the air and glitters.
        if (lines > 0.02) {
          let [px, py] = [x1, y1];
          g.strokeStyle = color;
          for (let m = 1; m <= 4; m++) {
            const [nx, ny] = at(e - tail * (m / 4) ** 1.5);
            g.globalAlpha = al * lines * [0, 0.9, 0.62, 0.36, 0.16][m];
            g.lineWidth = [0, 1.9, 1.4, 1, 0.7][m];
            g.beginPath();
            g.moveTo(px, py);
            g.lineTo(nx, ny);
            g.stroke();
            [px, py] = [nx, ny];
          }
        }
        if (e > 0.7)
          for (let m = 1; m <= (dark ? 7 : 2); m++) {
            const back = e - m * (willow ? 0.16 : 0.12), k2 = j * 7 + m, lit = (0.5 + 0.5 * Math.sin(e * mix(9, 19, rnd(k2, 17)) + k2)) ** (dark ? 2 : 1) * (1 - m / 8.5);
            if (back < 0.3 || lit < 0.08)
              continue;
            const [nx, ny] = at(back), o = (1.5 + 2.3 * rnd(k2, 18)) * fine;
            g.globalAlpha = Math.min(1, al * dust * lit * 1.3);
            g.drawImage(m % 2 ? head : spark, nx + (rnd(k2, 19) - 0.5) * 5 * m ** 0.6 - o, ny + (rnd(k2, 20) - 0.5) * 5 * m ** 0.6 - o, o * 2, o * 2);
          }
        const s = mix(2.8, 5.4, rnd(j, 10)) * mix(0.7, 1, dim) * fine;
        g.globalAlpha = al * mix(0.4, 1, glint);
        g.drawImage(head, x1 - s, y1 - s, s * 2, s * 2);
        // The crackle: tiny flashes around the head, each on for a moment only.
        if (e > 1.3 && i % 2 === 0) {
          const beat = Math.floor(e * 11 + rnd(j, 12) * 9), on = rnd(j + beat, 13);
          if (on > 0.62) {
            const u = 3 + 8 * rnd(j + beat, 14), b = rnd(j + beat, 15) * TAU, m = 1.5 + 2.6 * rnd(j + beat, 16);
            g.globalAlpha = Math.min(1, dim * 2.2) * 0.95;
            g.drawImage(sprite("star", c2, dark, 0, 0), x1 + Math.cos(b) * u - m, y1 + Math.sin(b) * u - m, m * 2, m * 2);
          }
        }
      }
    };
    if (willow) {
      ring(84, 1.05, 0.4, dark ? "#F3D08A" : "#B87608", 1, 0.95);
      ring(26, 0.5, 0.4, c, 2, 0.85);
    }
    else {
      ring(92, 1, 0.2, c, 1, 1);
      ring(40, 0.58, 0.3, c2, 2, 0.95);
      ring(16, 0.26, 0.4, c, 3, 0.9);
    }
    g.globalAlpha = 1;
  }
  /** How many can be on at once at the most, each with a rhythm of its own. */
  const SHELLS = 4;
  /** Firework `s` at that moment: the how manieth it is (`n`), how long ago it went up (`u`, seconds), where it bursts and how far it reaches. Never over the figures: the place is settled as it goes up, so it cannot jump. */
  function shell(s, year, t, w, h) {
    const P = 6.8 + s * 1.1, at = t + s * 2.6, n = Math.floor(at / P), u = at - n * P, q = n * 7 + s * 131, x = w * mix(0.08, 0.92, rnd(q, 1)), R = mix(105, 190, rnd(q, 3)) * Math.max(0.66, Math.min(1.15, w / 1300)), y = h * mix(0.14, 0.5, rnd(q, 2)), at0 = yearPlace(year, t - u, w, h);
    // One that would burst over the figures bursts above them or, where there is no room, below.
    if ((at0.u > FALL + 2 && at0.u < YEAR_ROUND - 4.7) || Math.abs(x - at0.X) > at0.wide + R * 0.8 || Math.abs(y - at0.Y) > at0.tall + R * 0.8)
      return { n, u, q, x, y, R };
    const up = at0.Y - at0.tall - R * 0.8;
    return { n, u, q, x, y: up > R * 0.5 ? up : at0.Y + at0.tall + R * 0.8, R };
  }
  /** In several colours, each with a heart of gold; one of them is the colour of the year. */
  function fireworks(g, dark, t, w, h, year) {
    const own = styleOf(year).ink[dark ? 1 : 0][dark ? 0 : 1], INKS = dark ? ["#F6CF7E", "#FF9FB6", "#A9C6FF", own, "#D3B4FF"] : ["#C27F0C", "#D63A68", "#2F66D0", own, "#7F47C6"], gold = dark ? "#FFE3A6" : "#C98608";
    for (let s = 0; s < SHELLS; s++) {
      const { n, u, q, x, y, R } = shell(s, year, t, w, h), i = wrap(n * 2 + s * 3, INKS.length), c = INKS[i], c2 = i ? gold : INKS[1 + wrap(n, 4)];
      if (u < 1.1) {
        const v = 1 - (1 - u / 1.1) ** 2;
        thread(g, c, x, mix(y + R * 1.9, y, v), v);
      }
      else
        burst(g, c, c2, dark, x, y, R, u - 1.1, q);
    }
  }
  /** What goes up before it bursts; `v`: how far it has come, 0 to 1. */
  function thread(g, c, x, y, v) {
    const f = g.createLinearGradient(0, y, 0, y + 46);
    f.addColorStop(0, c);
    f.addColorStop(1, c + "00");
    g.globalAlpha = 0.75 * (1 - v * 0.6);
    g.strokeStyle = f;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 3 * (1 - v), y + 46 * (1 - v * 0.6));
    g.stroke();
  }
  /* ---------- the year, written by fireworks ---------- */
  /** A figure drawn as with a broad pen: full where it goes down, fine where it goes across, in gold with a soft light around it. Painted once, `CELL` px square with the figure in the middle; and places
    on it for the sparks. (Five lines side by side were too heavy, a hairline too thin.) */
  const CELL = 480, FINE = 2.4;
  const written = new Map();
  /** How wide the pen is on its way from `a` to `b`. */
  const pen = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return 2.1 + 5.2 * Math.abs((b[1] - a[1]) / d) ** 1.6; };
  function figureOf(d, own, dark) {
    const key = [d, own, dark].join(), old = written.get(key);
    if (old)
      return old;
    const sheet = () => { const c = document.createElement("canvas"); c.width = c.height = CELL; return [c, c.getContext("2d", { willReadFrequently: true })]; }, [c, o] = sheet();
    // The strokes in white; `less`: that much finer all along.
    const write = (o, less) => {
      o.translate(CELL / 2, CELL / 2);
      o.scale(FINE, FINE);
      o.translate(-WIDE / 2, -TALL / 2);
      o.lineCap = o.lineJoin = "round";
      o.strokeStyle = "#FFF";
      for (const s of FIGURES[d]) {
        const closed = Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < 1, wide = s.map((p, i) => (i ? pen(s[i - 1], p) : pen(p, s[1])));
        // The width changes little by little, never from one point to the next.
        const soft = wide.map((_, i) => { let sum = 0, n = 0; for (let j = -3; j <= 3; j++) {
          const k = closed ? wrap(i + j, s.length) : i + j;
          if (wide[k] !== undefined) {
            sum += wide[k];
            n++;
          }
        } return sum / n; });
        for (let i = 1; i < s.length; i++)
          for (let j = 0; j < 5; j++) {
            const at = (u) => [mix(s[i - 1][0], s[i][0], u), mix(s[i - 1][1], s[i][1], u)];
            o.lineWidth = mix(soft[i - 1], soft[i], (j + 0.5) / 5) - less;
            o.beginPath();
            o.moveTo(...at(j / 5));
            o.lineTo(...at((j + 1) / 5));
            o.stroke();
          }
      }
      o.setTransform(1, 0, 0, 1, 0, 0);
    };
    write(o, 0);
    const px = o.getImageData(0, 0, CELL, CELL).data, ink = new Uint8Array(CELL * CELL);
    for (let i = 0; i < ink.length; i++)
      ink[i] = px[i * 4 + 3];
    const on = placesOn(ink, CELL, 230);
    if (!dark) {
      const it = foiled(c, o, sheet, write, on, ink, own);
      written.set(key, it);
      return it;
    }
    // Its metal: gold, or for the figure that is new this year the colour of the year; light and dark by turns, as on something polished, with a fine grain that glitters.
    o.globalCompositeOperation = "source-in";
    const f = o.createLinearGradient(CELL * 0.2, CELL * 0.06, CELL * 0.8, CELL * 0.94), l = own ? [own[1], own[0], own[1]] : ["#E2A744", "#FFF0C4", "#D9983A"];
    [l[0], l[1], l[2], l[1], l[0]].forEach((s, i) => f.addColorStop([0, 0.28, 0.5, 0.74, 1][i], s));
    o.fillStyle = f;
    o.fillRect(0, 0, CELL, CELL);
    o.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 1800; i++) {
      o.globalAlpha = 0.15 + 0.45 * rnd(i, 61);
      o.fillStyle = "#FFF9E4";
      const s = 1 + 1.4 * rnd(i, 63);
      o.fillRect(rnd(i, 64) * CELL, rnd(i, 65) * CELL, s, s);
    }
    const [out, p] = sheet();
    p.shadowColor = own ? own[1] : "#F2B84C";
    p.shadowBlur = 34;
    p.globalAlpha = 0.75;
    p.drawImage(c, 0, 0);
    p.shadowBlur = 0;
    p.globalAlpha = 1;
    p.drawImage(c, 0, 0);
    const it = { lines: out, ink, on };
    written.set(key, it);
    return it;
  }
  /** By day no light can be added to the page: it is bright already, and gold on it looks beige. There a figure is foil, stamped on paper: a bright breath around it, a soft shadow that lifts it, a fine
    dark edge that makes what is inside look bright, and a face on which the light never stands still (`shine`). */
  function foiled(c, o, sheet, write, on, ink, own) {
    const [face, a] = sheet();
    write(a, 0.95);
    o.globalCompositeOperation = "source-in";
    o.fillStyle = metal(own)[0];
    o.fillRect(0, 0, CELL, CELL);
    const [out, p] = sheet();
    p.shadowColor = "#FFFDF4";
    p.shadowBlur = 46;
    p.drawImage(c, 0, 0);
    p.drawImage(c, 0, 0);
    p.shadowColor = `${metal(own)[0]}66`;
    p.shadowBlur = 11;
    p.shadowOffsetY = 6;
    p.drawImage(c, 0, 0);
    // Two sets of grains: while one glitters the other rests.
    const grain = [0, 1].map((n) => { const [m, q] = sheet(); q.fillStyle = "#FFF"; for (let i = 0; i < 1500; i++) {
      const z = i + n * 5000, s = 1 + 1.8 * rnd(z, 63);
      q.globalAlpha = 0.3 + 0.7 * rnd(z, 61);
      q.fillRect(rnd(z, 64) * CELL, rnd(z, 65) * CELL, s, s);
    } return m; });
    return { lines: out, ink, on, foil: { face, grain } };
  }
  /** From the dark places of the foil to where the light falls. */
  const metal = (own) => (own ? [tone(own[1], -0.38), tone(own[1], -0.08), own[0], tone(own[0], 0.45), "#F6FFFB"] : ["#7A4A08", "#B8791A", "#E0A73A", "#F8D987", "#FFFCEE"]);
  let plate = null;
  /** The face of a figure at this moment. One light for the whole year: it passes over the figures as over one sheet (`from`: how far to the right this one stands, in its own px). */
  function shine(it, own, t, from) {
    if (!plate) {
      plate = document.createElement("canvas");
      plate.width = plate.height = CELL;
    }
    const o = plate.getContext("2d"), m = metal(own), LONG = 560, at = wrap(from - t * 36, LONG), f = o.createLinearGradient(-at - LONG, -(at + LONG) * 0.5, -at + 2 * LONG, (-at + 2 * LONG) * 0.5);
    for (let n = 0; n < 3; n++)
      [[0, 0], [0.2, 1], [0.38, 2], [0.47, 3], [0.52, 4], [0.57, 3], [0.68, 2], [0.86, 1]].forEach(([z, i]) => f.addColorStop((n + z) / 3, m[i]));
    f.addColorStop(1, m[0]);
    o.globalAlpha = 1;
    o.globalCompositeOperation = "copy";
    o.drawImage(it.foil.face, 0, 0);
    o.globalCompositeOperation = "source-in";
    o.fillStyle = f;
    o.fillRect(0, 0, CELL, CELL);
    o.globalCompositeOperation = "source-atop";
    it.foil.grain.forEach((q, n) => { o.globalAlpha = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.7 + n * Math.PI)); o.drawImage(q, 0, 0); });
    return plate;
  }
  /** Seconds: one round, when the old year becomes the new one, when it falls. */
  const YEAR_ROUND = 48, TURN = 10, FALL = 33;
  /** Where the figures of that moment are, or will be: the middle, half as wide and half as tall; `k`: px for one unit of a figure; `u`: seconds into the round. */
  function yearPlace(year, t, w, h) {
    // Whoever opens a page finds the new year there (the scene starts at 40 seconds), and a picture at rest shows this moment.
    const at = t - 40 + 16, full = figuresOf(year).reduce((s, d) => s + room(d), 0), phone = w < 700, k = Math.min(w * (phone ? 0.84 : 0.34), h * 0.62, 520) / full, spot = wrap(Math.floor(at / YEAR_ROUND), 3);
    return { X: w * (phone ? 0.5 : [0.5, 0.68, 0.32][spot]), Y: h * (phone ? 0.5 : [0.42, 0.6, 0.52][spot]), wide: (full * k) / 2, tall: (TALL * k) / 2, k, u: wrap(at, YEAR_ROUND) };
  }
  /** By night. One firework for each figure: they go up one after the other, burst, and the sparks fly to their places and write the year. On the last days of the old year that is the old one: then the
    figures that change burst again, and their sparks write the new. At the end all of it comes down like a willow. */
  function yearByNight(g, year, eve, t, w, h) {
    const dark = true, { X, Y: mid, wide, k, u } = yearPlace(year, t, w, h);
    if (u > FALL + 4)
      return;
    const now = figuresOf(year), was = eve ? figuresOf(year - 1) : now, own = styleOf(year).ink[dark ? 1 : 0], side = (CELL / FINE) * k, Y = mid + 3 * Math.sin(t * 0.3), last = now.length - 1;
    let left = X - wide;
    now.forEach((d, i) => {
      const cx = left + (room(d) * k) / 2;
      left += room(d) * k;
      const up = i * 0.42, turn = was.length === now.length && was[i] !== d ? TURN + (last - i) * 0.3 : Infinity, second = u >= turn, b = second ? turn : up + 1.2, e = u - b, it = figureOf(second || turn === Infinity ? d : was[i], i === last && (second || turn === Infinity) ? own : null, dark);
      const mine = i === last && (second || turn === Infinity), c = mine ? own[0] : dark ? "#F3D08A" : "#B27E22", inks = mine ? own : GOLD_LEAF[dark ? 1 : 0];
      if (e < 0) {
        if (u > up) {
          const v = 1 - (1 - (u - up) / 1.2) ** 2;
          thread(g, c, cx, mix(Y + side * 1.5, Y, v), v);
        }
        return;
      }
      const f = u - FALL - i * 0.22, stay = f > 0 ? 1 - slow(f / 1.3) : 1, lit = slow((e - 1.5) / 1.3) * stay;
      // The old figure goes out as it bursts, in a firework of the new year's colour.
      if (second)
        burst(g, own[dark ? 0 : 1], dark ? "#FFE3A6" : "#D09A30", dark, cx, Y, side * 0.95, e, 3);
      if (second && e < 0.5) {
        g.globalAlpha = 0.9 * (1 - e / 0.5);
        g.drawImage(figureOf(was[i], null, dark).lines, cx - side / 2, Y - side / 2, side, side);
      }
      if (lit > 0.01) {
        g.globalAlpha = (dark ? 0.92 : 0.84) * lit;
        g.drawImage(it.lines, cx - side / 2, Y - side / 2, side, side);
        // Now and then a light runs over them, from the first to the last.
        const s = wrap(u - 13, 8) / 0.9 - i * 0.55;
        if (s > 0 && s < 1 && u > 12) {
          g.globalAlpha = 0.75 * lit * Math.sin(s * Math.PI);
          if (dark)
            g.globalCompositeOperation = "lighter";
          g.drawImage(it.lines, cx - side / 2, Y - side / 2, side, side);
          g.globalCompositeOperation = "source-over";
        }
      }
      if (lit > 0.4) {
        // Gold dust comes off it, slowly; and a small comet runs along each figure, one after the other.
        for (let j = 0; j < 16; j++) {
          const v = wrap(t * mix(0.16, 0.3, rnd(j + i * 50, 71)) + rnd(j + i * 50, 72), 1), p = it.on[Math.floor(rnd(j + i * 50, 73) * it.on.length)] ?? [0.5, 0.5], s = mix(1.4, 2.8, rnd(j + i * 50, 74));
          g.globalAlpha = lit * Math.sin(v * Math.PI) * 0.8;
          g.drawImage(sprite("ember", inks[j % inks.length], dark, 0, 0), cx + (p[0] - 0.5) * side + 9 * Math.sin(v * 4 + j) - s, Y + (p[1] - 0.5) * side + 46 * v ** 1.5 - s, s * 2, s * 2);
        }
        const c1 = wrap(u - 12.5, 9) - i * 0.75, way = FIGURES[second || turn === Infinity ? d : was[i]].flat();
        if (u > 12.5 && c1 > 0 && c1 < 1.5)
          for (let j = 0; j < 26; j++) {
            const v = (c1 - j * 0.014) / 1.15;
            if (v < 0 || v > 1)
              continue;
            const z = v * (way.length - 1), [a, b] = [way[Math.floor(z)], way[Math.ceil(z)]], s = (1 - j / 26) * 8 + 1.2;
            g.globalAlpha = (1 - j / 26) ** 1.4 * lit;
            g.drawImage(sprite("ember", dark ? "#FFF3CF" : "#F0B53A", dark, 0, 0), cx + (mix(a[0], b[0], z % 1) - WIDE / 2) * k - s, Y + (mix(a[1], b[1], z % 1) - TALL / 2) * k - s, s * 2, s * 2);
          }
      }
      const from = second ? figureOf(was[i], null, dark).on : null, home = (p) => [cx + (p[0] - 0.5) * side, Y + (p[1] - 0.5) * side];
      it.on.forEach((p, j) => {
        const q = j + i * 400 + (second ? 7000 : 0), r = rnd(q, 41), a = rnd(q, 42) * TAU, far = side * mix(0.24, 0.62, rnd(q, 43)), alive = j % 4 === 0, to = home(p), o = from ? home(from[j % from.length]) : [cx, Y];
        const place = (z) => { const v = Math.max(0, z), out = far * (1 - Math.exp(-3 * v)), s = slow((v - 0.45 - 0.5 * r) / 1.7); return [mix(o[0] + Math.sin(a) * out, to[0], s), mix(o[1] - Math.cos(a) * out + 7 * v * v, to[1], s)]; };
        let [x, y] = place(e), al = 0.95, trail = e < 2.4 ? 0.09 : 0, [x0, y0] = [x, y];
        const there = slow((e - 2.1) / 1.2);
        if (f > 0) {
          // Down it comes, each spark in a long bow.
          const bow = (z) => [to[0] + Math.sin(a) * 16 * z, to[1] + (9 + 26 * r) * z * z - 10 * z * Math.cos(a)];
          [x, y] = bow(f);
          al = Math.max(0, 1 - f / mix(1.6, 3, r)) * 0.9;
          trail = 0.22;
          [x0, y0] = bow(Math.max(0, f - trail));
        }
        else if (trail)
          [x0, y0] = place(e - trail);
        if (f <= 0)
          al *= alive ? mix(1, (0.5 + 0.5 * Math.sin(t * mix(1.1, 2.6, r) + a)) ** 3, there) : 1 - there;
        if (al < 0.02)
          return;
        if (trail) {
          g.globalAlpha = al * 0.7;
          g.strokeStyle = c;
          g.lineWidth = 1.1;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x, y);
          g.stroke();
        }
        const s = alive && there > 0.9 && f <= 0 ? (j % 12 === 0 ? 5 + 7 * r : 1.5 + 2 * r) : mix(2.2, 4.4, r);
        g.globalAlpha = al;
        g.drawImage(sprite(alive && j % 12 === 0 ? "star" : "ember", inks[j % inks.length], dark, 0, 0), x - s, y - s, s * 2, s * 2);
      });
    });
    g.globalAlpha = 1;
  }
  /* By day a spark on a bright page is a dark dot, and some hundred of them on their way to a figure looked like a swarm of ants. So there it is powder: tens of thousands of grains, each so fine that nobody
     sees one, only the cloud and how it flows; and it takes shape along one front, from left to right, never everywhere at once. Drawn by the graphics card, because of the number. */
  const GRAINS = 30000;
  const POWDER_V = `
  attribute vec4 a; attribute vec4 r;
  uniform vec2 mid, box; uniform float side, z, t, mode, px; uniform vec3 deep, gold, pale, deep0, gold0, pale0;
  varying vec4 c;
  float ease(float v) { v = clamp(v, 0., 1.); return v * v * (3. - 2. * v); }
  float hash(float v) { return fract(sin(v * 91.345) * 47453.5453); }
  // Where the air goes: large slow bows with smaller ones in them.
  vec2 air(vec2 p, float t) { return vec2(sin(p.y * 7. + t * .9 + sin(p.x * 5. - t * .5) * 1.3), cos(p.x * 6. - t * .7 + sin(p.y * 8. + t * .6) * 1.2)) + .45 * vec2(sin(p.y * 17. - t * 1.3 + p.x * 6.), cos(p.x * 15. + t * 1.1 - p.y * 7.)); }
  float front(vec2 p) { return clamp(1.5 * p.x + .3125 * p.y + .5, 0., 1.); }
  void main() {
    vec2 home = a.xy, old = a.zw, p; float al = 1., fine = r.w, was = 0.;
    if (mode < .5) {
    // A firework: fine rays of powder, all of them full from the middle to the tip, so that nothing gathers in lumps where they slow down. They blur, hang in the air as smoke, and flow into the figure.
    float ray = floor(r.x * 110.), an = (ray + .5 * hash(ray)) / 110. * 6.28318, far = mix(.36, .5, hash(ray + 3.)), way = sqrt(r.y);
    float open = 1. - exp(-3.6 * z), loose = ease((z - .25) / 1.1); vec2 d = vec2(cos(an), sin(an)), side2 = vec2(-d.y, d.x);
    p = d * far * open * way * mix(1., .55 + .95 * r.z, loose) + side2 * (r.z - .5) * (.004 + .16 * loose * loose) + d * (fine - .5) * .16 * loose; p.y += .03 * z * z;
    p += air(p * .9, t) * .045 * loose;
    float s = ease((z - .75 - front(home) * .8 - r.z * .35) / 1.35);
    vec2 bow = air(mix(p, home, s) * 1.2, t * .8) * .05 * sin(s * 3.14159);
    p = mix(p, home, s) + bow; al = ease(z / .12) * mix(mix(1., .42, loose), 1., s * s);
    al *= 1. - ease((z - 2.35 - front(home) * .8) / .6);
    } else if (mode < 1.5) {
    // The old figure goes off as a firework, and in the same moment the new one draws together inside it: a third of the powder flies out with the rays, the rest is thrown up a little and falls into place.
    float ray = floor(r.x * 110.), an = (ray + .5 * hash(ray)) / 110. * 6.28318; vec2 d = vec2(cos(an), sin(an)), side2 = vec2(-d.y, d.x);
    if (r.z < .34) {
      float open = 1. - exp(-3.2 * z), loose = ease((z - .5) / 1.2);
      p = d * mix(.5, .68, hash(ray + 3.)) * open * sqrt(r.y) + side2 * (fine - .5) * (.004 + .12 * loose); p.y += .035 * z * z; p += air(p, t) * .03 * loose;
      was = step(.5, hash(ray + 11.)); al = ease(z / .08) * (1. - ease((z - .55 - .5 * r.y) / .9));
    } else {
      float open = 1. - exp(-4. * z), s = ease((z - .3 - front(home) * .45 - (r.z - .34) * .35) / 1.2);
      vec2 cloud = mix(old, d * sqrt(-log(1. - r.y * .97)) * .17, ease(z / .5)); cloud += d * .06 * open + air(cloud, t) * .035 * open;
      p = mix(cloud, home, s) + air(mix(cloud, home, s) * 1.2, t * .8) * .04 * sin(s * 3.14159); was = 1. - ease((z - .15 - .3 * r.y) / .4);
      al = ease(z / .1) * mix(.6, 1., s * s) * (1. - ease((z - 1.85 - front(home) * .45) / .5));
    }
    } else {
    // The wind takes it along: finer and finer, until it is not there any more.
    float go = front(home) * .9 + r.z * .35, v = max(0., z - go), an = r.x * 6.28318, wide = 1. - exp(-1.6 * v); p = home + vec2(cos(an), sin(an)) * r.y * .2 * wide + vec2(.13 * v * v + .04 * v, -.06 * v * v) + air(home * 1.1 + v * .15, t * .7) * .08 * wide;
    al = smoothstep(0., .1, z - go) * mix(1., .4, ease(v / .5)) * (1. - ease(v / mix(1., 1.9, fine)));
    }
    vec2 at = (mid + p * side) / box; gl_Position = vec4(at.x * 2. - 1., 1. - at.y * 2., 0., 1.);
    // Dark, golden and bright grains among each other, and each turns: that is what glitters.
    float turn = .5 + .5 * sin(t * mix(3., 8., r.y) + r.x * 40.), m = fract(fine * 7.) * .75 + turn * .35;
    vec3 d3 = mix(deep, deep0, was), g3 = mix(gold, gold0, was), p3 = mix(pale, pale0, was);
    gl_PointSize = px * mix(.8, 1.5, fine * fine * fine); c = vec4(m < .5 ? mix(d3, g3, m * 2.) : mix(g3, p3, m * 2. - 1.), al * mix(.45, .9, fine));
  }`;
  const POWDER_F = `precision mediump float; varying vec4 c; void main() { float o = c.a * (1. - smoothstep(.32, .5, length(gl_PointCoord - .5))); gl_FragColor = vec4(c.rgb * o, o); }`;
  let powder;
  /** The graphics card, asked once. Without one the figures simply come and go along the front. */
  function powderOf() {
    if (powder !== undefined)
      return powder && !powder.lost ? powder : null;
    powder = null;
    const cv = document.createElement("canvas"), gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl)
      return null;
    const pr = gl.createProgram();
    for (const [kind, code] of [[gl.VERTEX_SHADER, POWDER_V], [gl.FRAGMENT_SHADER, POWDER_F]]) {
      const sh = gl.createShader(kind);
      gl.shaderSource(sh, code);
      gl.compileShader(sh);
      gl.attachShader(pr, sh);
    }
    gl.bindAttribLocation(pr, 0, "a");
    gl.bindAttribLocation(pr, 1, "r");
    gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS) !== true)
      return null;
    gl.useProgram(pr);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const it = { cv, gl, made: new Map(), lost: false, at: Object.fromEntries(["mid", "box", "side", "z", "t", "mode", "px", "deep", "gold", "pale", "deep0", "gold0", "pale0"].map((n) => [n, gl.getUniformLocation(pr, n)])) };
    cv.addEventListener("webglcontextlost", () => { it.lost = true; });
    return (powder = it);
  }
  /** `GRAINS` places in the strokes of a figure, -.5 to .5, from top to bottom: so the grains of two figures find each other without crossing. */
  const strewn = new Map();
  function strew(d) {
    const old = strewn.get(d);
    if (old)
      return old;
    const { ink } = figureOf(d, null, false), full = [];
    for (let i = 0; i < ink.length; i++)
      if (ink[i] > 130)
        full.push(i);
    const out = new Float32Array(GRAINS * 2);
    for (let j = 0; j < GRAINS; j++) {
      const i = full[Math.floor(((j + rnd(j, 91)) / GRAINS) * full.length)] ?? 0;
      out[j * 2] = ((i % CELL) + rnd(j, 92)) / CELL - 0.5;
      out[j * 2 + 1] = (Math.floor(i / CELL) + rnd(j, 93)) / CELL - 0.5;
    }
    strewn.set(d, out);
    return out;
  }
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  /** All the powder of this moment, in one picture of the piece of the window where it can be. */
  function drawPowder(g, clouds, side, t, left, top, wide, high) {
    const P = clouds.length ? powderOf() : null;
    if (!P)
      return;
    const { gl, cv, at } = P, k = g.getTransform().a || 1, W = Math.round(wide * k), H = Math.round(high * k);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(at.box, wide, high);
    gl.uniform1f(at.side, side);
    gl.uniform1f(at.t, t % 600);
    gl.uniform1f(at.px, k * Math.max(0.8, Math.min(1.15, side / 190)));
    for (const c of clouds) {
      const key = `${c.d},${c.was}`;
      let b = P.made.get(key);
      if (!b) {
        const a = strew(c.d), o = strew(c.was), all = new Float32Array(GRAINS * 8);
        for (let j = 0; j < GRAINS; j++)
          all.set([a[j * 2], a[j * 2 + 1], o[j * 2], o[j * 2 + 1], rnd(j, 94), rnd(j, 95), rnd(j, 96), rnd(j, 97)], j * 8);
        b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
        P.made.set(key, b);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      const m = metal(c.own), m0 = metal(null);
      [["deep", m[0]], ["gold", c.own ? m[2] : "#C9860F"], ["pale", m[3]], ["deep0", m0[0]], ["gold0", "#C9860F"], ["pale0", m0[3]]].forEach(([n, s]) => gl.uniform3f(at[n], ...rgb(s)));
      gl.uniform2f(at.mid, c.x - left, c.y - top);
      gl.uniform1f(at.z, c.z);
      gl.uniform1f(at.mode, c.mode);
      gl.drawArrays(gl.POINTS, 0, GRAINS);
    }
    g.globalAlpha = 1;
    g.drawImage(cv, left, top, wide, high);
  }
  let slate = null;
  /** The figure as far as the front has come (`laid`), and gone behind it where it goes (`gone`); 0 to 1 is the way over the figure, the same as `front` in the powder. */
  function along(it, own, t, from, laid, gone) {
    if (!slate) {
      slate = document.createElement("canvas");
      slate.width = slate.height = CELL;
    }
    const o = slate.getContext("2d"), soft = 0.34, sweep = (at, stops) => { const on = (v) => [CELL / 2 + (CELL * 1.5 * (v - 0.5)) / 2.348, CELL / 2 + (CELL * 0.3125 * (v - 0.5)) / 2.348], f = o.createLinearGradient(...on(at - soft), ...on(at)); f.addColorStop(0, stops[0]); f.addColorStop(1, stops[1]); o.fillStyle = f; o.fillRect(0, 0, CELL, CELL); };
    o.globalCompositeOperation = "copy";
    o.drawImage(it.lines, 0, 0);
    o.globalCompositeOperation = "source-over";
    o.drawImage(shine(it, own, t, from), 0, 0);
    o.globalCompositeOperation = "destination-in";
    if (laid < 1 + soft)
      sweep(laid, ["#000", "#0000"]);
    if (gone > 0)
      sweep(gone, ["#0000", "#000"]);
    return slate;
  }
  /** By day. A firework of gold powder for each figure: it opens, hangs in the air like smoke, and flows into the figure from left to right; behind the front the powder is foil. On the last days of the old
    year that is the old one: then the figures that change turn to powder and flow into the new ones. At the end the wind takes them along. */
  function yearByDay(g, year, eve, t, w, h) {
    const { X, Y: mid, wide, k, u } = yearPlace(year, t, w, h);
    if (u > FALL + 4)
      return;
    const now = figuresOf(year), was = eve ? figuresOf(year - 1) : now, own = styleOf(year).ink[0], side = (CELL / FINE) * k, Y = mid + 3 * Math.sin(t * 0.3), last = now.length - 1, clouds = [], RISE = 1.1, no = 2;
    let left = X - wide;
    now.forEach((d, i) => {
      const cx = left + (room(d) * k) / 2;
      left += room(d) * k;
      const turn = was.length === now.length && was[i] !== d ? TURN + (last - i) * 0.3 : Infinity, e = u - i * 0.36 - RISE, z = u - turn, f = u - FALL - i * 0.3, first = turn === Infinity ? d : was[i], mineNow = i === last;
      if (e < 0) {
        if (e > -RISE) {
          const v = 1 - (e / RISE) ** 2;
          thread(g, "#B27E22", cx, mix(Y + side * 1.5, Y, v), v);
        }
        return;
      }
      const show = (n, own, laid, gone) => {
        const it = figureOf(n, own, false);
        if (laid <= 0 || gone >= 1.34)
          return;
        g.globalAlpha = 1;
        const at = [cx - side / 2, Y - side / 2, side, side], from = (cx - X) * (CELL / side);
        if (laid >= 1.34 && gone <= 0) {
          g.drawImage(it.lines, ...at);
          g.drawImage(shine(it, own, t, from), ...at);
        }
        else
          g.drawImage(along(it, own, t, from, laid, gone), ...at);
      };
      // How far the front is, 0 to 1 over the figure and a little more until its soft edge is through.
      const come = (e - 1.95) / 0.85, ink = turn === Infinity && mineNow ? own : null;
      if (z < 3.4)
        show(first, ink, come, turn === Infinity ? (f > 0 ? f / 0.9 : 0) : z / 0.22);
      if (e < 4.4)
        clouds.push({ d: first, was: first, mode: 0, z: e, x: cx, y: Y, own: ink });
      if (z > 0) {
        const mine = mineNow ? own : null;
        show(d, mine, (z - 1.5) / 0.6, f > 0 ? f / 0.9 : 0);
        if (z < 3.2)
          clouds.push({ d, was: was[i], mode: 1, z, x: cx, y: Y, own: mine });
      }
      if (f > 0)
        clouds.push({ d, was: d, mode: 2, z: f, x: cx, y: Y, own: mineNow ? own : null });
      // The same firework as by night, in the colour of the new year.
      if (z > 0)
        burst(g, own[1], "#C98608", false, cx, Y, side * 0.95, z, 3);
      // Gold dust comes off it, slowly and little of it: a little powder, and a few scraps of leaf that turn over as they fall and flash when they catch the light.
      const lit = turn === Infinity ? slow((e - 3.2) / 0.8) * (1 - slow(f / 0.6)) : z < 0 ? slow((e - 3.2) / 0.8) * (1 - slow((z + 0.6) / 0.6)) : slow((z - 2.4) / 0.8) * (1 - slow(f / 0.6));
      if (lit < 0.02)
        return;
      const n = z > 0 || turn === Infinity ? d : was[i], mine = mineNow && (z > 0 || turn === Infinity), it = figureOf(n, mine ? own : null, false);
      for (let j = 0; j < 20; j++) {
        const q = j + i * 120, big = j % 4 === 0, v = wrap(t * (big ? mix(0.08, 0.13, rnd(q, 71)) : mix(0.11, 0.19, rnd(q, 71))) + rnd(q, 72), 1), p = it.on[Math.floor(rnd(q, 73) * it.on.length)] ?? [0.5, 0.5], s = big ? mix(1.8, 3, rnd(q, 74)) : mix(0.8, 1.5, rnd(q, 74)), gold = mine ? own[j % 2] : ["#D08A0E", "#B9760A", "#E3A31C"][j % 3];
        g.globalAlpha = lit * Math.min(1, v * 9, (1 - v) * 2.2);
        g.drawImage(big ? sprite("flake", gold, false, Math.floor(wrap(t * mix(5, 9, rnd(q, 75)) + j, 8)), 0) : sprite("grain", gold, false, 0, 0), cx + (p[0] - 0.5) * side + (big ? 18 : 12) * Math.sin(v * 5 + q) * Math.min(1, v * 3) - s, Y + (p[1] - 0.5) * side + (big ? 110 : 70) * v ** 1.35 - s, s * 2, s * 2);
      }
      // It glitters: here and there a small star.
      it.on.forEach((p, j) => { if (j % 24)
        return; const q = j + i * 400, r = rnd(q, 41), al = 0.95 * lit * (0.5 + 0.5 * Math.sin(t * mix(1.1, 2.6, r) + rnd(q, 42) * TAU)) ** 3, s = 7 + 7 * r; if (al < 0.02)
        return; g.globalAlpha = al; g.drawImage(sprite("star", mine ? own[j % 2] : "#D9920C", false, 0, 0), cx + (p[0] - 0.5) * side - s, Y + (p[1] - 0.5) * side - s, s * 2, s * 2); });
    });
    drawPowder(g, clouds, side, t, X - wide - side * 0.5, Y - side, 2 * wide + side * no * 0.75, side * 2);
    g.globalAlpha = 1;
  }
  function writeYear(g, year, eve, dark, t, w, h) { (dark ? yearByNight : yearByDay)(g, year, eve, t, w, h); }
  /* ---------- the animal of the year ---------- */
  /** The twelve drawings: white lines on black, one small picture each, fetched only at Chinese New Year and only the one of this year. */
  /* V: the version this script was loaded with, so a drawing that is redrawn is fetched anew. */
  const ART = "zodiac/", SIDE = 640, V = typeof document === "object" && document.currentScript ? new URL(document.currentScript.src).search : "";
  const drawings = new Map();
  /** `n` places on the lines of a drawing (`ink`: how much line there is at each point of a square of `side`), as evenly as chance allows, from left to right. */
  function placesOn(ink, side, n) {
    const out = [], cell = 9, used = new Set();
    for (let i = 0; i < n * 60 && out.length < n; i++) {
      const x = Math.floor(rnd(i, 31) * side), y = Math.floor(rnd(i, 32) * side), at = Math.floor(y / cell) * 1000 + Math.floor(x / cell);
      if (ink[y * side + x] > 120 && !used.has(at)) {
        used.add(at);
        out.push([(x + 0.5) / side, (y + 0.5) / side]);
      }
    }
    return out.sort((a, b) => a[0] - b[0]);
  }
  function ripe(im) {
    const sheet = () => { const c = document.createElement("canvas"); c.width = c.height = SIDE; return [c, c.getContext("2d")]; };
    const [lines, g] = sheet();
    g.drawImage(im, 0, 0, SIDE, SIDE);
    const px = g.getImageData(0, 0, SIDE, SIDE), d = px.data, ink = new Uint8Array(SIDE * SIDE);
    for (let i = 0; i < ink.length; i++) {
      ink[i] = d[i * 4 + 3] = d[i * 4];
    }
    g.putImageData(px, 0, 0);
    return { on: placesOn(ink, SIDE, 1100), gold: [["#A06A12", "#BF8622", "#8C5A0E"], ["#FFE9B4", "#F0C36C", "#D99B3C"]].map((c) => {
        const [out, o] = sheet();
        o.drawImage(lines, 0, 0);
        o.globalCompositeOperation = "source-in";
        const f = o.createLinearGradient(SIDE * 0.15, 0, SIDE * 0.85, SIDE);
        c.forEach((s, i) => f.addColorStop(i / 2, s));
        o.fillStyle = f;
        o.fillRect(0, 0, SIDE, SIDE);
        return out;
      }) };
  }
  /** The drawing, once it is here. Until then, and if it cannot be had, there is none. */
  function drawingOf(a) {
    if (!drawings.has(a)) {
      drawings.set(a, null);
      if (typeof Image !== "undefined") {
        const im = new Image();
        im.decoding = "async";
        im.onload = () => { drawings.set(a, ripe(im)); came.forEach((f) => f()); };
        im.src = `${ART}${a}.webp${V}`;
      }
    }
    return drawings.get(a);
  }
  const came = new Set();
  /** Tells when a drawing has come: a picture at rest is painted once more then. Gives back how to stop listening. */
  function onDrawing(f) { came.add(f); return () => { came.delete(f); }; }
  /** Seconds: one round, how long the dust needs to come together, until when it stays, until when it has blown away. */
  const ROUND = 48, COME = 8, STAY = 26, GONE = 34;
  let stage = null;
  /** Gives back where it is (x, y, how far it reaches), so that nothing large falls across it.
    The wind brings gold dust; where it settles the lines of the animal of the year appear, fine as filigree; a light runs over them, and the wind takes them away again. */
  function figure(g, a, dark, t, w, h) {
    // Whoever opens a page finds it there: the scene starts at 40 seconds, and a picture at rest shows this moment.
    const at = t - 40 + 12, u = wrap(at, ROUND), n = Math.floor(at / ROUND), it = drawingOf(a);
    if (u > GONE + 1.5 || !it)
      return null;
    const phone = w < 700, S = Math.min(h * 0.34, w * (phone ? 0.5 : 0.21), 300), spot = wrap(n, 3);
    const X = w * (phone ? 0.5 : [0.7, 0.3, 0.52][spot]) - S / 2 + 5 * Math.sin(t * 0.23), Y = h * (phone ? 0.5 : [0.73, 0.67, 0.61][spot]) - S / 2 + 4 * Math.sin(t * 0.31), inks = GOLD_LEAF[dark ? 1 : 0];
    // Where the edge of the drawing is now, 0 to 1 from left to right: it is laid down behind the edge while it comes, and is gone behind it while it goes.
    const soft = 0.22, laid = mix(-soft, 1 + soft, slow((u - 1.6) / (COME - 1.6))), gone = mix(-soft, 1 + soft, slow((u - STAY) / (GONE - STAY - 1))), shine = wrap(u, 7.5) / 3.4;
    stage = stage || document.createElement("canvas");
    if (stage.width !== SIDE)
      stage.width = stage.height = SIDE;
    const o = stage.getContext("2d");
    o.globalCompositeOperation = "source-over";
    o.clearRect(0, 0, SIDE, SIDE);
    o.drawImage(it.gold[dark ? 1 : 0], 0, 0);
    const sweep = (from, to, stops) => { const f = o.createLinearGradient(from * SIDE, 0, to * SIDE, SIDE * 0.18); stops.forEach(([k, s]) => f.addColorStop(k, s)); o.fillStyle = f; o.fillRect(0, 0, SIDE, SIDE); };
    if (shine < 1) {
      const x = mix(-0.3, 1.2, shine);
      o.globalCompositeOperation = "source-atop";
      const c = dark ? "255 252 236" : "255 214 120";
      sweep(x - 0.12, x + 0.12, [[0, `rgb(${c} / 0)`], [0.5, `rgb(${c} / .95)`], [1, `rgb(${c} / 0)`]]);
    }
    o.globalCompositeOperation = "destination-in";
    if (laid < 1 + soft)
      sweep(laid - soft, laid, [[0, "#000"], [1, "#0000"]]);
    if (gone > -soft)
      sweep(gone - soft, gone, [[0, "#0000"], [1, "#000"]]);
    g.globalAlpha = dark ? 0.92 : 0.9;
    g.drawImage(stage, X, Y, S, S);
    const whole = u > COME && u < STAY, N = it.on.length;
    for (let i = 0; i < N; i++) {
      // At rest only a few of the grains are still to be seen, glimmering on the lines; the others are on their way.
      const alive = i % 17 === 0;
      if (whole && !alive)
        continue;
      const [ox, oy] = it.on[i], r = rnd(i, 21), q = rnd(i, 22), p = rnd(i, 23) * TAU;
      const near = mix(-soft, 1 + soft, slow((u - 1.6) / (COME - 1.6))) - ox - (q - 0.5) * 0.3, come = slow(1 + near / (0.4 + 0.75 * r)), off = gone - soft * 0.6 - ox + (q - 0.5) * 0.24, away = Math.min(1, Math.max(0, off / (0.55 + 0.4 * r)));
      if (come < 0.02 || away >= 1)
        continue;
      const f = 1 - come, twinkle = 0.5 + 0.5 * Math.sin(t * mix(1.1, 2.6, r) + p);
      let al = f > 0 ? come ** 1.3 * 0.95 : away > 0 ? (1 - away) ** 1.2 * 0.95 : alive ? twinkle ** 3 : Math.max(0, 1 - near * 3);
      if (away <= 0 && f <= 0 && alive)
        al = twinkle ** 3;
      if (al < 0.02)
        continue;
      const x = X + ox * S - f * (70 + 260 * q) + away ** 1.6 * (90 + 210 * q) + (f + away) * 13 * Math.sin(t * 1.1 + p), y = Y + oy * S + f * (r - 0.6) * 230 + away ** 1.6 * (r - 0.72) * 170 + (f + away) * 11 * Math.cos(t * 0.9 + p);
      const s = alive && !f && !away ? 3.2 + 4.6 * q : mix(1.1, 2.3, q * q) * 2.2;
      g.globalAlpha = Math.min(1, al);
      g.drawImage(sprite(alive && i % 34 === 0 ? "star" : "ember", inks[i % inks.length], dark, 0, 0), x - s, y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    return [X + S / 2, Y + S / 2, S * 0.5];
  }
  /** One moment of it (`t`, seconds) on a window of `w` by `h` px. `animal`: Chinese New Year; `year`, and whether it has yet to begin (`eve`): New Year. */
  function paintScene(g, fest, dark, t, w, h, animal, year, eve = false) {
    const S = SCENES[fest], wind = carried(t);
    g.imageSmoothingQuality = "high";
    g.globalAlpha = 1;
    const shy = fest === "cny" && animal ? figure(g, animal, dark, t, w, h) : null;
    if (S.solo === "moon")
      moon(g, dark, t, w, h);
    else if (S.solo === "crescent")
      crescent(g, dark, t, w, h);
    else if (S.solo === "fireworks" && year) {
      writeYear(g, year, eve, dark, t, w, h);
      fireworks(g, dark, t, w, h, year);
    }
    S.air.forEach((d, k) => {
      const n = Math.max(2, Math.round((d.n * w * h) / 1e6)), inks = d.ink[dark ? 1 : 0];
      for (let i = 0; i < n; i++) {
        const q = i + k * 1000 + 1, z = rnd(q, 5), size = mix(d.size[0], d.size[1], z), pad = size * 2 + d.sway, p = rnd(q, 6) * TAU, H = h + 2 * pad, W = w + 2 * pad;
        // Shared out evenly from side to side and from top to bottom, then nudged: a few things fallen together by chance would look like a heap.
        const fx = (i + rnd(q, 8)) / n, fy = wrap(i * 0.618034 + rnd(q, 7) * 0.22, 1), img = sprite(d.kind, inks[Math.floor(rnd(q, 11) * inks.length)], dark, d.kind === "crystal" ? Math.floor(rnd(q, 12) * 4) : d.kind === "papercut" ? (i + k) % 4 : d.kind === "shred" ? i % 4 : 0, d.blur ?? 0);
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
        const x = wrap(fx * W + d.wind * wind * mix(0.8, 1.2, z), W) - pad + swing * d.sway * 0.74, y = wrap(fy * H + v * t, H) - pad;
        g.translate(x, y);
        // Something large on its way across the animal of the year fades until it is past.
        if (shy && size > 9)
          a *= Math.min(1, Math.max(0, (Math.hypot(x - shy[0], y - shy[1]) - shy[2] - size * 0.4) / 70));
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
        else if (d.kind === "hibiscus" || d.kind === "blossom") {
          g.rotate(p + t * mix(0.15, 0.4, rnd(q, 13)) * (rnd(q, 14) < 0.5 ? -1 : 1));
          g.scale(1, 0.62 + 0.38 * Math.cos(t * mix(0.35, 0.7, rnd(q, 15)) + p));
        }
        // A paper cut sways, so that the word in it can be read, and turns a little to the side. By day it is thin, for it passes behind words.
        else if (d.kind === "papercut") {
          a *= dark ? 0.8 : 0.5;
          g.rotate(0.3 * Math.sin(t * mix(0.25, 0.45, rnd(q, 13)) + p));
          g.scale(0.8 + 0.2 * Math.cos(t * mix(0.4, 0.7, rnd(q, 15)) + p), 1);
        }
        else if (d.kind === "shred") {
          g.rotate(p + t * mix(0.5, 1.4, rnd(q, 13)) * (rnd(q, 14) < 0.5 ? -1 : 1));
          g.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(t * mix(0.8, 1.9, rnd(q, 15)) + p)));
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

  return { SCENES, SHELLS, shell, onDrawing, paintScene, placesOn };
});
