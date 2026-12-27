/* The figures of a year, and what makes every year its own: used on New Year by the sky (scenery.js); the buddies wear the form and the colour (buddy-wear.js). Drawn as the middle line of
   each figure, so that light can run along it: no font is needed, and it looks the same everywhere. Every year has a form of firework and a colour, taken from its last figure,
   so nothing has to be added when a new year comes. The sister product has the same (lib/numerals.ts there): change both. In the page this is window.Numerals. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Numerals = make(); })(globalThis, function () {
  const WIDE = 100, TALL = 160;
  const bow = (a, b, c, d, n = 22) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
  const line = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); return Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n]); };
  /** All the way around, from the top. */
  const oval = (x, y, rx, ry) => Array.from({ length: 49 }, (_, i) => [x + rx * Math.sin((i / 48) * Math.PI * 2), y - ry * Math.cos((i / 48) * Math.PI * 2)]);
  /** The strokes of 0 to 9, each a row of points close together. */
  const FIGURES = [
    [oval(50, 80, 40, 67)],
    [[[26, 40], ...line([26, 40], [54, 13]), ...line([54, 13], [54, 147])]],
    [[[12, 50], ...bow([12, 50], [14, 0], [88, 0], [88, 50]), ...bow([88, 50], [88, 84], [22, 112], [12, 147]), ...line([12, 147], [90, 147])]],
    [[[14, 13], ...line([14, 13], [84, 13]), ...line([84, 13], [47, 63]), ...bow([47, 63], [104, 60], [104, 147], [47, 147]), ...bow([47, 147], [28, 147], [15, 138], [10, 120])]],
    [[[70, 147], ...line([70, 147], [70, 13]), ...line([70, 13], [8, 106]), ...line([8, 106], [94, 106])]],
    [[[84, 13], ...line([84, 13], [27, 13]), ...line([27, 13], [20, 71]), ...bow([20, 71], [44, 50], [90, 58], [90, 101]), ...bow([90, 101], [90, 156], [24, 160], [10, 124])]],
    [[[74, 13], ...bow([74, 13], [44, 34], [10, 70], [10, 106])], oval(50, 106, 40, 41)],
    [[[10, 13], ...line([10, 13], [90, 13]), ...bow([90, 13], [62, 52], [42, 96], [36, 147])]],
    [oval(50, 45, 33, 32), oval(50, 112, 39, 35)],
    [[[26, 147], ...bow([26, 147], [56, 126], [90, 90], [90, 54])], oval(50, 54, 40, 41)],
  ];
  /** The one is slender: it takes less room. */
  const room = (d) => (d === 1 ? 82 : 122);
  const figuresOf = (year) => [...String(year)].map(Number);
  /** By the last figure of the year. The form says the figure: a star of seven points in 2027, a lying eight in 2028, a willow of nine long branches in 2029, a ring in 2030. */
  const STYLES = [
    { form: "ring", ink: [["#8A6BC4", "#6B4DA8"], ["#D9C8FF", "#A98BE6"]], enamel: "#6B4DA8" },
    { form: "heart", ink: [["#D2607C", "#B23F5E"], ["#FFC4D2", "#EE8CA5"]], enamel: "#C23A5E" },
    { form: "double", ink: [["#3E8FB8", "#22708F"], ["#BDE8FA", "#77C1E2"]], enamel: "#22789C" },
    { form: "clover", ink: [["#4F9A5C", "#357A44"], ["#C4F0C8", "#84CC90"]], enamel: "#3B8A4C" },
    { form: "butterfly", ink: [["#D9784A", "#B8562B"], ["#FFD2B8", "#F2A079"]], enamel: "#D0622F" },
    { form: "star5", ink: [["#869620", "#667413"], ["#E7F1A6", "#BFCF5C"]], enamel: "#76881A" },
    { form: "flower", ink: [["#B665A8", "#944487"], ["#F6C8EE", "#D98BCB"]], enamel: "#A24A94" },
    { form: "star7", ink: [["#1E9A80", "#0C7460"], ["#A9F2DD", "#4FCBAC"]], enamel: "#0B7A64" },
    { form: "infinity", ink: [["#4C74CC", "#3155A6"], ["#C6D8FF", "#86A8F2"]], enamel: "#2F56AE" },
    { form: "willow", ink: [["#B5533C", "#933A26"], ["#FFC9B8", "#EE9078"]], enamel: "#A8412B" },
  ];
  const styleOf = (year) => STYLES[((year % 10) + 10) % 10];
  /** How far a spark flies in this direction (`a`, from straight up, clockwise), 0 to 1: that is what gives a firework its form. */
  function reachOf(form, a) {
    const TAU = Math.PI * 2, petals = (n, low) => low + (1 - low) * Math.abs(Math.cos((a * n) / 2)) ** 0.8;
    const star = (n, q) => { const b = Math.PI / n, x = (((a % (2 * b)) + 2 * b) % (2 * b)), f = Math.min(x, 2 * b - x); return (q * Math.sin(b)) / (Math.sin(f) + q * Math.sin(b - f)); };
    switch (form) {
      case "ring":
      case "double":
      case "willow": return 1;
      case "clover": return petals(3, 0.22);
      case "butterfly": return petals(4, 0.2) * (Math.cos(a) > 0 ? 1 : 0.74);
      case "flower": return petals(6, 0.5);
      case "star5": return star(5, 0.42);
      case "star7": return star(7, 0.5);
      case "infinity": return Math.sqrt(Math.max(0, -Math.cos(2 * a)));
      case "heart": {
        const up = ((a % TAU) + TAU) % TAU, x = Math.min(up, TAU - up) / Math.PI;
        return 0.5 + 0.5 * Math.sin(Math.min(1, x / 0.24) * Math.PI * 0.5) - 0.42 * Math.sin(Math.max(0, (x - 0.24) / 0.76) * Math.PI) ** 1.2 * 0.6;
      }
    }
  }

  return { WIDE, TALL, FIGURES, room, figuresOf, styleOf, reachOf };
});
