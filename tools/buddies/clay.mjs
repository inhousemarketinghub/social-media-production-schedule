/* The workshop: every toy is one soft form, described by distances and cut out of a fine grid, then painted point by point.
   One unit is about half a toy, y is up, z looks at you. */
import fs from 'node:fs'; import { pack } from './pack.mjs';
const { min, max, abs, sqrt, sin, cos, atan2, exp, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const len = (x, y, z) => sqrt(x * x + y * y + z * z), smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = len(x / rx, y / ry, z / rz), b = len(x / rx / rx, y / ry / ry, z / rz / rz); return b < 1e-9 ? -min(rx, ry, rz) : a * (a - 1) / b; };
/* the same, turned around its middle: a about z, b about x */
const ellT = (x, y, z, cx, cy, cz, rx, ry, rz, a, b = 0) => { x -= cx; y -= cy; z -= cz; const c = cos(-a), s = sin(-a), X = x * c - y * s; let Y = x * s + y * c; const d = cos(-b), e = sin(-b), Z = Y * e + z * d; Y = Y * d - z * e; return ell(X, Y, Z, 0, 0, 0, rx, ry, rz); };
const seg = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)); return len(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - mix(ra, rb, t); };
const ring = (x, y, z, cy, R, r, deep = 1, cz = 0) => { z = (z - cz) / deep; const q = sqrt(x * x + z * z) - R; return sqrt(q * q + (y - cy) * (y - cy)) - r; };
const box = (x, y, z, cx, cy, cz, w, h, d, r) => { const a = abs(x - cx) - w + r, b = abs(y - cy) - h + r, c = abs(z - cz) - d + r; return len(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r; };
/* a tube along points, r(t) thick. Gives the distance and how far along. */
function tube(pts, r, n = 26, flat = 1) {
  const P = [], at = t => { const m = pts.length - 1, f = clamp(t) * m, i = min(m - 1, Math.floor(f)), u = f - i, p = k => pts[clamp(k, 0, m)], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)); };
  for (let i = 0; i <= n; i++) P.push([...at(i / n), r(i / n)]); const lo = [0, 1, 2].map(k => min(...P.map(p => p[k] - p[3])) - .25), hi = [0, 1, 2].map(k => max(...P.map(p => p[k] + p[3])) + .25);
  return (x, y, z) => { if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) return [.25, 0, 9]; let best = 9, bt = 0, side = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)), ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, ez = (z - a[2] - dz * t) * flat, d = len(ex, ey, ez) - mix(a[3], b[3], t); if (d < best) { best = d; bt = (i + t) / n; side = sqrt(ex * ex + ey * ey) / mix(a[3], b[3], t); } } return [flat > 1 ? best * .75 : best, bt, side]; };
}
/* ---------- paint ---------- */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : [0, 1, 2].map(i => mix(a[i], b[i], t)), edge = (d, s = .012) => clamp(.5 - d / s);
/* a brush stroke seen from the front, thick at one end */
const stroke = (x, y, ax, ay, bx, by, ra, rb) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)), ex = x - ax - dx * t, ey = y - ay - dy * t; return sqrt(ex * ex + ey * ey) - mix(ra, rb, t); };
const noise = (x, y, z) => (sin(x * 9.1 + y * 3.7) * sin(y * 8.3 + z * 4.9) * sin(z * 7.7 + x * 5.3));

/* ---------- from form to skin ---------- */
function cut(d, [x0, x1, y0, y1, z0, z1], h) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, v = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[id(i, j, k)] = d(x0 + i * h, y0 + j * h, z0 + k * h);
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map(q => v[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let m = 0; c.forEach((q, n) => { if (q < 0) m |= 1 << n; }); if (!m || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); sx += mix(a & 1, b & 1, t); sy += mix(a >> 1 & 1, b >> 1 & 1, t); sz += mix(a >> 2, b >> 2, t); n++; } cell[id(i, j, k)] = P.length; P.push([x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h]);
  }
  const quad = (a, b, c, e, turn) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; turn ? I.push(a, b, c, a, c, e) : I.push(a, c, b, a, e, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = v[id(i, j, k)] < 0; if (o !== v[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], o); if (o !== v[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], o); if (o !== v[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], o); }
  const e = h * .35, grad = (x, y, z) => { const a = d(x + e, y, z) - d(x - e, y, z), b = d(x, y + e, z) - d(x, y - e, z), c = d(x, y, z + e) - d(x, y, z - e), l = len(a, b, c) || 1; return [a / l, b / l, c / l, l / e / 2]; };
  const N = P.map(p => { let g; for (let s = 0; s < 3; s++) { g = grad(...p); const m = clamp(d(...p) / max(.4, g[3]), -h, h) * .9; p[0] -= g[0] * m; p[1] -= g[1] * m; p[2] -= g[2] * m; } return grad(...p); }); return { P, N, I };
}
/* How much of the room a point can see: soft darkness in the folds. */
const DIRS = (() => { const l = [[0, 0, 1, 1]]; for (let i = 0; i < 6; i++) l.push([cos(i * PI / 3) * .72, sin(i * PI / 3) * .72, .69, .8]); return l; })();
function shade(d, p, n) { const a = abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]], l = len(...u), t = u.map(c => c / l), b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; let o = 0, w = 0; for (const [x, y, z, k] of DIRS) for (const h of [.05, .13, .3]) { const q = [0, 1, 2].map(i => p[i] + (t[i] * x + b[i] * y + n[i] * z) * h); o += k * clamp((h * .86 - d(...q)) / h); w += k; } return clamp(1 - 1.25 * o / w); }

/* A part: name, pivot, box, h, layers of [d(x,y,z), paint(x,y,z,n) -> [colour, roughness, negative for metal], h, box], near: what else throws shade on it.
   Every trim is a form of its own, set into the big one: so the joints are as sharp as on a real toy. */
const all = q => (x, y, z) => { let m = 9; for (const l of q.layers) { const v = l[0](x, y, z); if (v < m) m = v; } return m; }, flat = (c, r) => () => [c, r];
function make(name, parts) {
  const list = parts.map(q => {
    const P = [], N = [], I = [], C = []; for (const [d, paint, h = q.h, box = q.box] of q.layers) { const c = cut(d, box, h * (h < .01 ? 1.35 : 1.8)), o = P.length; if (!c.P.length) throw new Error(name + ' ' + q.name + ': an empty layer'); c.P.forEach((p, i) => { P.push(p); N.push(c.N[i]); C.push(paint(...p, c.N[i])); }); for (const i of c.I) I.push(i + o); }
    const n = P.length, s = 3.2 / 32767, near = q.near || all(q), pos = new Int16Array(n * 3), nor = new Int8Array(n * 3), col = new Uint8Array(n * 3), aux = new Uint8Array(n * 2);
    P.forEach((p, i) => { const g = N[i], [c, r] = C[i], ao = shade(near, p, g); for (let k = 0; k < 3; k++) { pos[i * 3 + k] = Math.round((p[k] - q.at[k]) / s); nor[i * 3 + k] = Math.round(g[k] * 127); col[i * 3 + k] = clamp(Math.round(c[k]), 0, 255); } aux[i * 2] = Math.round(ao * 255); aux[i * 2 + 1] = Math.round(r < 0 ? 128 + -r * 127 : r * 127); });
    return { name: q.name, at: q.at, info: q.info, n, m: I.length, s, pos, nor, col, aux, idx: Uint32Array.from(I) };
  }), file = pack(list); fs.writeFileSync(new URL(`../../buddies/${name}.bin`, import.meta.url), file); console.log(name, list.reduce((a, q) => a + q.n, 0), 'points', Math.round(file.length / 1024) + ' KB');
}
const turnBox = b => b && [-b[1], -b[0], ...b.slice(2)], flipX = p => ({ ...p, name: p.name.replace('L', 'R'), at: [-p.at[0], p.at[1], p.at[2]], box: turnBox(p.box), layers: p.layers.map(([d, c, h, b]) => [(x, y, z) => d(-x, y, z), (x, y, z, n) => c(-x, y, z, [-n[0], n[1], n[2]]), h, turnBox(b)]), near: p.near && ((x, y, z) => p.near(-x, y, z)) });
/* Where the front of a form is, seen from the front. */
const surf = (d, x, y) => { let z = 1.5; for (let i = 0; i < 400 && z > -1; i++) { const v = d(x, y, z); if (v < .001) return z; z -= max(v * .6, .002); } return 0; };
/* Eyebrows, teeth and eyes are pieces of their own: they move. at: the point they turn around. */
const piece = (name, at, size, d, paint, h = .009) => ({ name, at, h, box: [at[0] - size[0], at[0] + size[0], at[1] - size[1], at[1] + size[1], at[2] - size[2], at[2] + size[2]], layers: [[d, paint]] });
const IVORY = [[255, 250, 238], .12];
/* K: the body is small under a big head. What is worn is made in full size and then shrunk. */
const K = .9, HEAD = [0, .66, 0], ARM = [-.43, .86, .02], LEG = [-.21, .34, .02], big = f => (x, y, z) => K * f(x / K, y / K, z / K), tiny = b => b && b.map(v => v * K);
const shrink = p => ({ ...p, at: tiny(p.at), h: p.h * K, box: tiny(p.box), layers: p.layers.map(([d, c, h, b]) => [big(d), (x, y, z, n) => c(x / K, y / K, z / K, n), h && h * K, tiny(b)]), near: p.near && big(p.near) });
/* The head: a lump of mochi that sat down. Heavy cheeks, a flat chin. flat: how boxy the top is. */
const soft = x => sqrt(x * x + .012);
const mochi = (flat = 0) => (x, y, z) => { const a = soft(x); let d = ell(a, y, z, 0, 1.5, -.02, .93, .79, .72); if (flat) d = smin(d, ell(a, y, z, .3, 1.72, -.02, .56, .52, .58), flat); d = smin(d, ell(a, y, z, .4, 1.21, .05, .61, .53, .62), .36); return smin(d, ell(a, y, z, 0, 1.06, .02, .82, .45, .6), .3); };
/* The face: two black beads far apart, short brows, one tooth. Both eyes are not the same size: that is the joke. */
function face(skin, o) {
  const tilt = (x, y) => { const e = .02, z = surf(skin, x, y), dx = surf(skin, x + e, y) - surf(skin, x - e, y), l = sqrt(1 + (dx / e / 2) ** 2); return [z, -dx / e / 2 / l, 1 / l]; }, eyes = [];
  const lash = o.lash || 0; const bead = (name, s, k) => { const X = s * .635, Y = 1.375, [Z, n, c] = tilt(X, Y), rx = .098 * k, ry = .114 * k; eyes.push([X, Y, Z, rx]); const loc = (x, z) => [(x - X) * c - (z - Z) * n, (x - X) * n + (z - Z) * c]; return piece(name, [X, Y, Z], [.24, .2, .18], (x, y, z) => { const [u, w] = loc(x, z), e = ell(u, y, w, 0, Y, -.008, rx, ry, .06); return lash ? min(e, seg(u * s, y, w, rx * .72, Y + ry * .62, .0, rx * 1.38, Y + ry * 1.12, .012, .017, .009), seg(u * s, y, w, rx * .92, Y + ry * .3, -.004, rx * 1.62, Y + ry * .55, .006, .016, .008)) : e; }, (x, y, z) => { const [u] = loc(x, z), v = y - Y; return [blend(blend(o.eye, [255, 255, 255], edge(sqrt((u + .03 * k) ** 2 + (v - .042 * k) ** 2) - .035 * k, .008)), [255, 255, 255], .8 * edge(sqrt((u - .034 * k) ** 2 + (v + .044 * k) ** 2) - .014 * k, .008)), .06]; }, .0062); };
  const l = bead('eyeL', -1, 1.1), r = bead('eyeR', 1, .92), brow = (name, s) => { const X = s * .625, Y = 1.6, b = o.brow, at = u => surf(skin, X + u, Y) + .004; return piece(name, [X, Y, surf(skin, X, Y)], [.2, .1, .16], (x, y, z) => min(seg(x, y, z, X - b[0], Y, at(-b[0]), X, Y + .012, at(0), b[1], b[1]), seg(x, y, z, X, Y + .012, at(0), X + b[0], Y, at(b[0]), b[1], b[1])), flat(o.browC, .6), .0085); };
  const [tx, ty, tw, th] = o.tooth, tz = surf(skin, tx, ty), tooth = o.tongue ? piece('teeth', [tx, ty, tz], [.14, .22, .16], (x, y, z) => { const X = abs(x - tx); return min(seg(x, y, z, tx, ty + .02, tz - .02, tx, ty - .07, tz + .035, .03, .026), seg(X, y, z, 0, ty - .07, tz + .035, .045, ty - .135, tz + .05, .024, .011)); }, flat(hex(o.tongue), .3), .0065) : piece('teeth', [tx, ty, tz], [.12, .15, .1], (x, y, z) => box(x, y, z, tx, ty - th / 2 + .012, tz - .006, tw, th / 2 + .012, .034, .03), () => IVORY, .0065);
  return { eyes, list: [l, r, brow('browL', -1), brow('browR', 1), tooth] };
}

/* ---------- a wardrobe: the forms most of them share, in full size (shrink() makes them small) ---------- */
const onHead = f => (x, y, z) => f(x * K, y * K, z * K) / K, torso = (x, y, z) => smin(ell(x, y, z, 0, .58, 0, .5, .3, .42), ell(x, y, z, 0, .82, 0, .4, .22, .34), .16), hips = (x, y, z) => ell(x, y, z, 0, .35, 0, .37, .15, .31);
const sleeve = (r0 = .135, r1 = .155, y1 = .53) => (x, y, z) => seg(x, y, z, ARM[0], .82, .02, ARM[0], y1, .03, r0, r1), cuff = (at, R = .125, r = .04) => (x, y, z) => ring(x - ARM[0], y, z, at, R, r, 1, .03), paw = (r = .12, at = .4) => (x, y, z) => ell(x, y, z, ARM[0], at, .035, r, r * .96, r);
const shin = (r = .12) => (x, y, z) => seg(x, y, z, LEG[0], .2, 0, LEG[0], .4, 0, r, r + .005), shoe = (x, y, z) => smin(ell(x, y, z, LEG[0], .13, .07, .175, .13, .255), seg(x, y, z, LEG[0], .16, 0, LEG[0], .22, 0, .135, .135), .06), sole = (x, y, z) => smax(smax(ell(x, y, z, LEG[0], .065, .07, .2, .14, .28), y - .07, .03), -y, .03);
/* Finds the room a form takes up, so nothing is ever cut off. */
function room(d, light) { const s = .07, b = [9, -9, 9, -9, 9, -9]; for (let z = -1.3; z < 1.4; z += s) for (let y = -.1; y < 3.2; y += s) for (let x = -1.75; x < 1.75; x += s) if (d(x, y, z) < .075) { b[0] = min(b[0], x); b[1] = max(b[1], x); b[2] = min(b[2], y); b[3] = max(b[3], y); b[4] = min(b[4], z); b[5] = max(b[5], z); } return b.map((v, i) => v + (i % 2 ? .09 : -.09)); }
const fit = q => ({ ...q, layers: q.layers.map(([d, c, h, b]) => [d, c, h, b || room(d)]) });
/* head: { form: all of it, layers, info, list: eyes, brows, tooth }. o: what is worn. */
function toy(head, o) {
  const d = onHead(head.form), near = (x, y, z) => min((o.core || torso)(x, y, z), hips(x, y, z), d(x, y, z)), q = (name, at, h, layers) => fit({ name, at, h, layers }), body = { ...q('body', [0, 0, 0], .0135, o.body), near }, arm = q('armL', ARM, .013, o.arm), leg = o.leg && q('legL', LEG, .014, o.leg);
  return [{ ...q('head', HEAD, .0165, head.layers), near: big(near), info: head.info }, ...head.list, ...[body, arm, flipX(arm), ...(leg ? [leg, flipX(leg)] : [])].map(shrink), ...(o.tail ? [q('tail', o.tailAt || [.05, .3, -.24], .013, o.tail)] : [])];
}
export { min, max, abs, sqrt, sin, cos, atan2, exp, PI, clamp, mix, step, len, smin, smax, ell, ellT, seg, ring, box, tube, hex, blend, edge, stroke, noise, make, flipX, flat, surf, piece, IVORY, K, HEAD, ARM, LEG, big, tiny, shrink, soft, mochi, face, onHead, torso, hips, sleeve, cuff, paw, shin, shoe, sole, toy };
