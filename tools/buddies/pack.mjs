/* A figurine as one small file: every number as the difference to the one before, low and high bytes apart, then gzip.
   js/buddy-bodies.js (unpack) reads it. parts: [{name, at, info, n, m, s, pos, nor, col, aux, idx}] */
import zlib from 'node:zlib';
export function pack(parts) {
  const out = [], zig = d => (d << 1) ^ (d >> 31);
  /* wrap: for bytes, so a difference is a byte again. */
  const put = (a, w, bytes, get, wrap) => { const l = a.length, lanes = Array.from({ length: bytes }, () => Buffer.alloc(l)); let j = 0; for (let k = 0; k < w; k++) { let p = 0; for (let i = k; i < l; i += w) { const v = get(a[i]); let d = v - p; p = v; if (wrap) d = d << 24 >> 24; const z = zig(d); for (let b = 0; b < bytes; b++) lanes[b][j] = z >>> 8 * b & 255; j++; } } out.push(...lanes); };
  /* A point keeps 14 bits: a 25th of a pixel on the page. */
  const head = parts.map(q => { put(q.pos, 3, 2, v => v >> 2); put(q.nor, 3, 1, v => v, true); put(q.col, 3, 1, v => v, true); put(q.aux, 2, 1, v => v, true); put(q.idx, 3, 3, v => v); return { name: q.name, at: q.at, info: q.info, n: q.n, m: q.m, s: q.s * 4 }; });
  const j = Buffer.from(JSON.stringify(head)), l = Buffer.alloc(4); l.writeUInt32LE(j.length); return zlib.gzipSync(Buffer.concat([l, j, ...out]), { level: 9 });
}
