/* A picture of one's own behind the page: what is stored of it, and how much paper goes over it so that the words on it stay easy to read, whatever it shows.
   Pure functions, so Node can test them. In the page this is window.BackdropRules (BD in js/look-rules.js and js/backdrop.js). Lead Gen OS has the same (lib/backdrop.ts): change both. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.BackdropRules = make(); })(globalThis, function () {
  /* on: it is what lies behind the page. id: the file, '' = none yet. low, high: its darkest and its lightest parts, as greys from 0 to 1. tint: its colour as a whole, seen until it is here.
     show: how much of it is seen, 100 = as clear as reading allows. panel: how opaque the calendar and the other panels are over it (without a picture that is bg.opacity). */
  const DEFAULT = { on: false, id: '', low: 0, high: 1, tint: '', show: 100, panel: 60 };
  const LONG = 2400, HEAVY = 900000, MOST = 40 * 1048576, ID = /^[0-9a-f-]{36}\.(webp|jpg)$/;
  const PAPER = { light: [251, 252, 250], dark: [14, 35, 33] }, INK = { light: [4, 50, 47], dark: [242, 246, 244] }, NEED = 3.2;
  const line = c => { const x = c / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }, light = ([r, g, b]) => .2126 * line(r) + .7152 * line(g) + .0722 * line(b);
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const part = (v, d) => { const n = typeof v === 'number' ? v : NaN; return n >= 0 && n <= 1 ? Math.round(n * 1000) / 1000 : d; };
  const hundred = (v, d) => { const n = v === '' || v === null || typeof v === 'object' || typeof v === 'boolean' ? NaN : Math.round(Number(v)); return n >= 0 && n <= 100 ? n : d; };
  function clean(raw) {
    const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, id = typeof o.id === 'string' && ID.test(o.id) ? o.id : '';
    return { on: o.on === true && !!id, id, low: part(o.low, 0), high: part(o.high, 1), tint: /^#[0-9A-F]{6}$/.test(o.tint) ? o.tint : '', show: hundred(o.show, 100), panel: hundred(o.panel, 60) };
  }
  /* How much paper goes over it in this theme, 0 to 1: only as much as large words need on its darkest parts (by night: on its lightest). With as much as the small ones need, two thirds of every
     photo were gone; those have a soft light of paper around them instead (css/app.css, data-pic). */
  function veil(p, theme) {
    const v = 255 * (theme === 'dark' ? p.high : p.low); let a = 0; while (a < .94 && contrast(INK[theme], PAPER[theme].map(n => n * a + v * (1 - a))) < NEED) a += .01;
    return +(1 - (1 - a) * p.show / 100).toFixed(3);
  }
  /* What a small copy of the picture says about it. px: r g b a, one after the other. The outermost four in a hundred do not count: a few dark dots are no dark picture. */
  function measure(px) {
    const l = [], sum = [0, 0, 0]; let n = 0; for (let i = 0; i < px.length; i += 4) { const c = [px[i], px[i + 1], px[i + 2]]; l.push(light(c)); c.forEach((v, k) => { sum[k] += v; }); n++; } l.sort((a, b) => a - b);
    const grey = L => { const c = L <= .0031308 ? L * 12.92 : 1.055 * L ** (1 / 2.4) - .055; return Math.round(Math.max(0, Math.min(1, c)) * 1000) / 1000; }, at = k => l[Math.min(l.length - 1, Math.max(0, Math.round(k * (l.length - 1))))];
    return { low: grey(at(.04)), high: grey(at(.96)), tint: '#' + sum.map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('').toUpperCase() };
  }
  /* As large as it is kept: never larger than it was. */
  const fit = (w, h, long = LONG) => { const k = Math.min(1, long / Math.max(w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };
  return { DEFAULT, LONG, HEAVY, MOST, PAPER, INK, clean, veil, measure, fit, contrast };
});
