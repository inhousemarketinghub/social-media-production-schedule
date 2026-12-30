/* What makes every year its own at New Year: the form and the colour the buddies wear (buddy-wear.js), and the colour that is among the fireworks (scenery.js). Both follow from its last figure, so
   nothing has to be added when a new year comes. The sister product has the same (lib/numerals.ts there): change both. In the page this is window.Numerals. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Numerals = make(); })(globalThis, function () {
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
  /** How far the form reaches in this direction (`a`, from straight up, clockwise), 0 to 1. */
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

  return { styleOf, reachOf };
});
