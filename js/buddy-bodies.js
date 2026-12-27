/* Working Buddy, the bodies: twelve little animals of our own, made like toys from a studio: a big lump of mochi on a tiny dressed body. Each was sculpted by tools/buddies
   (buddies/*.bin); here it gets its paint, a face that can feel something, joints and studio light. Needs three.js. */
globalThis.BuddyBodies = (function () {
  const SRC = 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js', V = typeof document === 'object' && document.currentScript ? new URL(document.currentScript.src).search : '', TAU = Math.PI * 2, HALF = Math.PI / 2;
  const mix = (a, b, t) => a + (b - a) * t, lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  /* ---------- the twelve, in the order of the years ----------
     h: how tall. bend: where the soft part of the ears begins. tail: how much it swings.
     f: the printed part of the face. ink: every line. mouth: height and half width. tooth: where the sculpted one hangs. blush: colour, x, y, size.
     The eyes are beads and the brows are felt: those are real pieces. base: how this one stands. */
  const CAV = ['#8E4A44', '#6E3330'], TONGUE = ['#FFB3AB', '#F58E89'];
  const one = (h, bend, tail, ink, my, tooth, blush, base = {}, more = {}) => ({ c: 1.2, h, w: 1.05, bend, tail, f: { cy: 1.4, ink, mouth: { y: my, w: more.mw || .155, h: more.mh || .27, cav: CAV, tongue: TONGUE }, tooth, blush }, base: { mc: .32, mw: .46, ...base }, ...more });
  const ZOO = {
    rat: one(2.6, 2.1, 1.6, '#3A3A5C', 1.295, .0, ['#FF9AA8', .74, 1.2, .17], { brow: -.1, wink: 0 }),
    ox: one(2.5, 2.1, 1, '#5A2E22', 1.19, .06, ['#FF9C90', .78, 1.24, .15], { lid: .34, brow: -.25 }),
    tiger: one(2.4, 2.0, 1, '#4E241A', 1.295, .055, ['#FF7F78', .74, 1.2, .16], { brow: .06 }),
    rabbit: one(2.86, 2.15, 0, '#6A4540', 1.295, .012, ['#FF9A9A', .74, 1.2, .18], { brow: -.2, tip: .05 }),
    dragon: one(2.62, 2.1, 1, '#1F4A45', 1.175, -.055, ['#FF9C86', .76, 1.17, .16], { armL: .24, armR: .24 }, { mw: .175, glasses: 1 }),
    snake: one(2.6, 2.6, 1, '#2F4A22', 1.25, .05, ['#FF9F8C', .76, 1.18, .15], { lid: .22, mc: .18, armL: .14, armR: .14 }),
    horse: one(2.8, 2.2, 1.6, '#3E2118', 1.2, .05, ['#FF9583', .76, 1.2, .16], { lid: -.12, brow: -.1 }),
    goat: one(2.5, 2.3, 0, '#5B4468', 1.27, -.03, ['#FF9FB0', .72, 1.2, .17], { lid: .46, brow: -.3, tip: .04 }),
    monkey: one(2.6, 2.2, 1.4, '#4A2618', 1.25, .06, ['#FF8F7C', .72, 1.2, .17], { brow: -.1 }),
    rooster: one(2.8, 2.2, 1, '#7A3A12', 1.2, .04, ['#FF8A5C', .76, 1.18, .17], { brow: .3, mc: 0 }),
    dog: one(2.5, 2.2, 3, '#5A3620', 1.27, .05, ['#FF9C8C', .74, 1.2, .17], { lid: -.1, brow: -.2, mc: .5 }),
    pig: one(2.7, 2.3, 1.4, '#8A3E50', 1.18, .05, ['#FF7F97', .76, 1.2, .18], { brow: -.15 }),
  };
  /* Unpacks what tools/buddies/pack.mjs made: gzip, then every number is the difference to the one before, low and high bytes apart. */
  async function unpack(file) {
    const b = new Uint8Array(await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let o = 4 + n;
    const take = (out, w, bytes, s = 1) => { const l = out.length; if (o + l * bytes > b.length) throw new Error('cut off'); let j = o; for (let k = 0; k < w; k++) { let p = 0; for (let i = k; i < l; i += w, j++) { let z = b[j]; for (let a = 1; a < bytes; a++) z |= b[j + a * l] << 8 * a; p += z >>> 1 ^ -(z & 1); out[i] = s === 1 ? p : p * s; } } o += l * bytes; return out; };
    return list.map(q => ({ ...q, position: take(new Float32Array(q.n * 3), 3, 2, q.s), normal: take(new Int8Array(q.n * 3), 3, 1), color: take(new Uint8Array(q.n * 3), 3, 1), aux: take(new Uint8Array(q.n * 2), 2, 1), index: take(new (q.n > 65535 ? Uint32Array : Uint16Array)(q.m), 3, 3) }));
  }
  let T = null; const CAST = {}, coming = {}, LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  async function open(kind) {
    const r = await fetch(`buddies/${kind}.bin${V}`); if (!r.ok) throw new Error(kind); const parts = {};
    (await unpack(await r.arrayBuffer())).forEach(q => { const g = new T.BufferGeometry(), put = (n, a, w, unit) => g.setAttribute(n, new T.BufferAttribute(a, w, unit)); put('position', q.position, 3); put('normal', q.normal, 3, true); put('color', Float32Array.from(q.color, v => LIN[v]), 3); put('aux', q.aux, 2, true); g.setIndex(new T.BufferAttribute(q.index, 1)); g.computeBoundingSphere(); parts[q.name] = { g, at: q.at, info: q.info }; });
    CAST[kind] = parts;
  }
  /* Only the ones that are asked for: each is a file of its own. */
  const load = async kinds => { T = T || await import(SRC); await Promise.all(kinds.map(k => coming[k] = coming[k] || open(k).catch(e => { delete coming[k]; throw e; }))); return T; };

  /* ---------- vinyl ----------
     aux: how open to the light a point is, and how rough. A face is printed on top; its eyes are varnished. */
  function vinyl(face) {
    const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, sheen: .35, sheenRoughness: .55, sheenColor: new T.Color('#FFF1E6'), clearcoat: 0 }), u = m.userData.u = { uBend: { value: new T.Vector3(0, 0, 99) }, ...(face ? { tFace: { value: face.tex }, uFace: { value: new T.Vector3(face.span, face.cy, 0) }, uEye: { value: face.eyes }, uOpen: { value: new T.Vector2(1, 1) } } : {}) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aux; varying vec2 vAux; varying vec3 vAt; varying vec3 vOut; uniform vec3 uBend;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vAt = position; vOut = normal; { float k = max(0., position.y - uBend.z); transformed.x += uBend.x * k * k; transformed.z += uBend.y * k * k; transformed.y -= (uBend.x * uBend.x + uBend.y * uBend.y) * k * k * .4; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vAux; varying vec3 vAt; varying vec3 vOut;${face ? ' vec3 inkOf(vec4 f) { if (f.a < .004) return vec3(0.); vec3 c = min(mix(f.rgb * 12.92, 1.055 * pow(f.rgb, vec3(1. / 2.4)) - .055, step(.0031308, f.rgb)) / f.a, 1.); return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); } uniform sampler2D tFace; uniform vec3 uFace; uniform vec4 uEye[2]; uniform vec2 uOpen;' : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nfloat rough = vAux.y > .5 ? (vAux.y * 255. - 128.) / 127. : vAux.y * 255. / 127., metal = step(.501, vAux.y), gloss = 0.;
          ${face ? 'if (vOut.z > .02) { vec4 f = texture2D(tFace, vec2(vAt.x / uFace.x + .5, (vAt.y - uFace.y) / uFace.x + .5)); float fade = smoothstep(.02, .14, vOut.z); diffuseColor.rgb = diffuseColor.rgb * (1. - f.a * fade) + inkOf(f) * f.a * fade; for (int i = 0; i < 2; i++) { vec2 q = (vAt.xy - uEye[i].xy) / uEye[i].zw; gloss = max(gloss, smoothstep(1.02, .94, length(q)) * uOpen[i]); } }' : ''}
          float ao = vAux.x; diffuseColor.rgb *= mix(vec3(.46, .27, .30), vec3(1.), smoothstep(-.05, .95, ao));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(rough, .07, gloss);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
        .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * .28 * (1. - metal) * smoothstep(.2, 1., ao);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'vinyl' + (face ? 'face' : ''); return m;
  }

  /* ---------- the printed face ---------- */
  const SPAN = 1.9;
  function printer(F, E, PX) {
    const c = document.createElement('canvas'); c.width = c.height = PX; const x = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.premultiplyAlpha = true; tex.anisotropy = 4; const eyes = E.map(([a, d, , r]) => new T.Vector4(a, d, r, r));
    const line = (w, color = F.ink) => { x.lineWidth = w; x.strokeStyle = color; x.lineCap = x.lineJoin = 'round'; x.stroke(); }, alpha = a => Math.round(a * 255).toString(16).padStart(2, '0'), glow = (cx, cy, r, color, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, color + alpha(a)); g.addColorStop(.45, color + alpha(a * .55)); g.addColorStop(1, color + '00'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }, down = (y0, y1, l) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, l[0]); g.addColorStop(1, l[1]); return g; };
    /* An eye that is shut: a rainbow when happy, a hammock when asleep. Tells whether the bead is to be seen. */
    function eye(s, p) {
      const { x: X, y: Y } = eyes[(s + 1) / 2], wink = p.wink > .5 && s > 0, smile = p.arc > .5 || wink; if (!smile && p.lid <= .86) return 1;
      const r = .135, k = smile ? 1 : -1; x.beginPath(); x.moveTo(X - r, Y - .05 * k); x.quadraticCurveTo(X, Y + .15 * k, X + r, Y - .05 * k); line(.05); return 0;
    }
    /* One soft hole, warm brown inside, and the tongue fills the bottom of it. Tells how far the sculpted tooth has to move. */
    function mouth(p) {
      const M = F.mouth, my = M.y, w = M.w * p.mw * 1.45, c = p.mc * .06, q = lim((F.tooth / w + 1) / 2, .05, .95), dip = 4 * q * (1 - q);
      if (p.grit > .4 && p.mo < .3) { const g = Math.min(w, .15); x.beginPath(); x.moveTo(-g, my - .02); x.bezierCurveTo(-g * .7, my + .055, -g * .25, my + .055, 0, my + .01); x.bezierCurveTo(g * .25, my - .035, g * .6, my - .03, g, my + .015); line(.038); return -.004; }
      if (p.mo < .2) { x.beginPath(); x.moveTo(-w, my + c); x.quadraticCurveTo(0, my - c * 1.3, w, my + c); line(.038); return c * (1 - 1.15 * dip) - .004; }
      const o = p.mw < .55, h = p.mo * M.h, top = my + .03, path = () => { x.beginPath(); if (o) { x.ellipse(0, top - h * .5, Math.max(w * 1.15, .1), h * .52, 0, 0, TAU); return; } x.moveTo(-w, top + c * .5); x.quadraticCurveTo(0, top - c * .7, w, top + c * .5); x.bezierCurveTo(w * 1.02, top - h * 1.3, -w * 1.02, top - h * 1.3, -w, top + c * .5); x.closePath(); };
      path(); x.save(); x.clip(); x.fillStyle = down(top, top - h, M.cav); x.fillRect(-1, 0, 2, 3); x.fillStyle = down(top - h * .5, top - h, M.tongue); x.beginPath(); x.ellipse(0, top - h * .94, w * .82, h * .4, 0, 0, TAU); x.fill(); x.globalAlpha = .6; x.fillStyle = '#FFD2CB'; x.beginPath(); x.ellipse(0, top - h * .66, w * .34, h * .05, 0, 0, TAU); x.fill(); x.globalAlpha = 1; x.restore(); path(); line(.03);
      return o ? .02 : top + c * (.5 - .6 * dip) - my - .008;
    }
    let was = ''; return { tex, eyes, span: SPAN, draw(p) {
      const key = ['lid', 'mw', 'mc', 'mo', 'grit', 'blush'].map(k => Math.round(p[k] * 160)).join() + (p.arc > .5) + (p.wink > .5); if (key === was) return null; was = key; const S = PX / SPAN; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, PX, PX); x.setTransform(S, 0, 0, -S, PX / 2, PX / 2 + F.cy * S);
      const [bc, bx, by, br] = F.blush; [-1, 1].forEach(s => { x.save(); x.translate(s * bx, by); x.scale(1, .72); glow(0, 0, br * 1.4, bc, .62 + p.blush * .3); x.restore(); }); const o = [-1, 1].map(s => eye(s, p)); o.tooth = mouth(p); tex.needsUpdate = true; return o;
    } };
  }

  /* How a body stands when nothing happens. */
  const REST = { y: 0, lean: 0, tip: 0, yaw: 0, flip: 0, sq: 0, armL: .3, armR: .3, swL: 0, swR: 0, legL: 0, legR: 0, lid: 0, low: 0, arc: 0, wink: 0, brow: 0, browY: 0, mw: .6, mc: .4, mo: 0, grit: 0, blush: 0, lx: 0, ly: 0, focus: 0, off: 0, fix: 0, sniff: 0, wag: 0, roll: 0, cup: 0, bowl: 0, sip: 0, reach: 0, hxL: .55, hyL: .35, hzL: .15, exL: .1, hxR: .55, hyR: .35, hzR: .15, exR: .1, chest: 0, hip: 0, face: 0, feet: 0, ptL: 0, ptR: 0, hdL: 0, hdR: 0, wideL: 0, wideR: 0, hold: 0 };
  /* The parachute: eight puffed cushions in its own colour and white, on eight strings. The flames under its feet are for the way up. */
  const SILK = { rat: '#F7C948', ox: '#C99A6B', tiger: '#FF8A3D', rabbit: '#FF9BB8', dragon: '#4FC3A1', snake: '#9CCB5A', horse: '#E2574C', goat: '#B9A4F0', monkey: '#FFD23F', rooster: '#F0553B', dog: '#5AA9F0', pig: '#FF8FA3' };
  function chute(kind) {
    const R = 1.55, EDGE = 1.24, FLAT = .86, N = 8, rim = R * Math.cos(EDGE) * FLAT, top = new T.Group(), geo = [], silk = c => new T.MeshPhysicalMaterial({ color: c, roughness: .42, sheen: .5, sheenRoughness: .5, side: T.DoubleSide }), mats = [silk(SILK[kind]), silk('#FFFFFF'), new T.MeshStandardMaterial({ color: '#F4F1E8', roughness: .8 })];
    for (let i = 0; i < N; i++) {
      const g = new T.SphereGeometry(R, 10, 14, i / N * Math.PI * 2, Math.PI * 2 / N, 0, EDGE), a = g.attributes.position, uv = g.attributes.uv; for (let j = 0; j < a.count; j++) { const puff = Math.sin(uv.getX(j) * Math.PI), low = 1 - uv.getY(j), k = 1 + .085 * puff * Math.min(1, low * 2.4); a.setXYZ(j, a.getX(j) * k, a.getY(j) * FLAT * (1 + .03 * puff) + .1 * puff * low ** 4, a.getZ(j) * k); }
      g.computeVertexNormals(); geo.push(g); top.add(new T.Mesh(g, mats[i % 2]));
      const at = i / N * Math.PI * 2, r = R * Math.sin(EDGE), from = new T.Vector3(-Math.cos(at) * r, rim, Math.sin(at) * r), to = new T.Vector3(Math.sign(from.x) * .34, -1.45, .1), s = new T.CylinderGeometry(.014, .014, from.distanceTo(to), 6), m = new T.Mesh(s, mats[2]); geo.push(s); m.position.copy(from).lerp(to, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), from.clone().sub(to).normalize()); top.add(m);
    }
    const flame = (c, r, h) => { const g = new T.ConeGeometry(r, h, 18, 1, true).translate(0, h / 2, 0).rotateX(Math.PI), m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .92, side: T.DoubleSide, toneMapped: false }); geo.push(g); mats.push(m); return new T.Mesh(g, m); }, fire = new T.Group();
    [-1, 1].forEach(s => { const f = new T.Group(); f.add(flame('#FF7A2F', .2, 1), flame('#FFD75E', .12, .62)); f.children[1].position.z = .22; f.position.x = s * .3; fire.add(f); });
    return { top, fire, free() { geo.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); } };
  }
  function build(kind, px = 768) {
    const Z = ZOO[kind], parts = CAST[kind], root = new T.Group(), turn = new T.Group(), rig = new T.Group(), plain = vinyl(), E = parts.head.info.eyes, pr = printer(Z.f, E, px), ON = ['browL', 'browR', 'teeth', 'eyeL', 'eyeR'], faceM = vinyl({ tex: pr.tex, eyes: pr.eyes.map(e => new T.Vector4(e.x, e.y - parts.head.at[1], e.z, e.w)), span: SPAN, cy: Z.f.cy - parts.head.at[1] }), J = {}, own = [plain, faceM];
    turn.position.y = Z.c; rig.position.y = -Z.c; root.add(turn); turn.add(rig); for (const [n, q] of Object.entries(parts)) { const g = J[n] = new T.Group(); g.position.set(...q.at); if (ON.includes(n)) g.position.sub(new T.Vector3(...parts.head.at)); const m = new T.Mesh(q.g, n === 'head' ? faceM : plain); m.castShadow = m.receiveShadow = true; g.add(m); (ON.includes(n) ? J.head : rig).add(g); } faceM.userData.u.uBend.value.z = Z.bend - parts.head.at[1];
    const closet = {}, kits = {}; /* what it has in its hands now, and all that was ever made */ let hands = null, worn = null, crown = null, air = null, specs = null, whisk = [], seen = [1, 1]; faceM.userData.u.uOpen.value.set(0, 0); if (Z.glasses) {
      const gold = new T.MeshStandardMaterial({ color: '#F0C060', metalness: 1, roughness: .22 }), glass = new T.MeshPhysicalMaterial({ color: '#FFFFFF', transparent: true, opacity: .14, roughness: .02, metalness: 0, clearcoat: 1, depthWrite: false }), geo = []; own.push(gold, glass); specs = new T.Group(); const add = (g, m, x, y, z) => { geo.push(g); const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
      const hy = parts.head.at[1], tube = (p, r) => new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v => new T.Vector3(...v))), 24, r, 8), ex = (E[1][0] - E[0][0]) / 2, ey = (E[0][1] + E[1][1]) / 2, ez = Math.max(...E.map(e => e[2])) + .11, r = .235; specs.userData.y = specs.position.y = ey - hy; J.head.add(specs);
      /* they sit crooked, until he puts them straight */
      [-1, 1].forEach(s => { const g = new T.Group(); g.position.set(s * ex, 0, ez); g.rotation.y = s * .42; g.add(add(new T.TorusGeometry(r, .021, 12, 56), gold, 0, 0, 0), add(new T.CircleGeometry(r, 40), glass, 0, 0, 0)); specs.add(g, add(tube([[s * (ex + r * .92), .01, ez - .1], [s * 1.0, .03, ez - .36], [s * 1.03, .02, -.1]], .016), gold, 0, 0, 0)); }); specs.add(add(tube([[-(ex - r * .92), .02, ez + .09], [-.2, .06, ez + .22], [0, .075, ez + .25], [.2, .06, ez + .22], [ex - r * .92, .02, ez + .09]], .019), gold, 0, 0, 0));
      const silk = new T.MeshPhysicalMaterial({ color: '#F9745A', roughness: .4, sheen: .3 }), W = parts.head.info.whisk; own.push(silk); whisk = [-1, 1].map(s => { const p = [[-s * .05, .03, -.08], [s * .05, .02, .04], [s * .16, -.02, .07], [s * .24, -.1, .06], [s * .3, -.19, .03], [s * .38, -.23, -.01], [s * .46, -.2, -.05]], g = new T.Group(), k = tube(p, .034), a = k.attributes.position, c = new T.CatmullRomCurve3(p.map(v => new T.Vector3(...v))); for (let i = 0; i <= 24; i++) { const o = c.getPointAt(i / 24); for (let j = 0; j <= 8; j++) { const q = i * 9 + j, f = 1 - .72 * i / 24; a.setXYZ(q, o.x + (a.getX(q) - o.x) * f, o.y + (a.getY(q) - o.y) * f, o.z + (a.getZ(q) - o.z) * f); } } g.position.set(s * W[0], W[1] - hy, W[2]); const m = add(k, silk, 0, 0, 0); m.castShadow = false; g.add(m); J.head.add(g); return g; }); own.push({ dispose: () => geo.forEach(g => g.dispose()) });
    }
    /* A glass of water and a bowl of rice: only made when somebody needs them. */
    const things = {}, thing = n => things[n] = things[n] || (() => { const g = new T.Group(), geo = [], add = (q, m, x, y, z, r = 0) => { geo.push(q); own.push(m); const o = new T.Mesh(q, m); o.position.set(x, y, z); o.rotation.z = r; o.castShadow = true; g.add(o); return o; }, mat = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: .3, ...o });
      if (n === 'cup') { add(new T.CylinderGeometry(.215, .18, .32, 36), mat('#3FA9F5', { roughness: .12, clearcoat: 1 }), 0, -.05, 0); add(new T.CylinderGeometry(.26, .21, .56, 36, 1, true), mat('#F4FBFF', { transparent: true, opacity: .42, roughness: .03, side: T.DoubleSide, depthWrite: false }), 0, .03, 0).castShadow = false; const lip = add(new T.TorusGeometry(.26, .02, 10, 40), mat('#FFFFFF', { roughness: .1 }), 0, .31, 0); lip.rotation.x = HALF; const foot = add(new T.CylinderGeometry(.212, .212, .05, 36), mat('#EAF6FF', { roughness: .1 }), 0, -.24, 0); foot.castShadow = false; add(new T.CylinderGeometry(.03, .03, .8, 14), mat('#FF5A6E'), .05, .24, 0, -.2); }
      else { const line = [[0, -.12], [.1, -.12], [.11, -.08], [.2, -.02], [.255, .1], [.235, .1], [0, .02]].map(p => new T.Vector2(...p)); add(new T.LatheGeometry(line, 40), mat('#EF5350', { clearcoat: .8, side: T.DoubleSide }), 0, 0, 0); const rice = add(new T.SphereGeometry(.225, 28, 18), mat('#FFFDF6', { roughness: .8 }), 0, .07, 0); rice.scale.y = .72; const leaf = add(new T.SphereGeometry(.05, 12, 8), mat('#5CBF6A'), .07, .22, .1); leaf.scale.y = .5; add(new T.CylinderGeometry(.014, .01, .56, 8), mat('#8A5A3A'), .13, .3, -.02, -.5); add(new T.CylinderGeometry(.014, .01, .56, 8), mat('#8A5A3A'), .19, .29, .03, -.5); }
      own.push({ dispose: () => geo.forEach(q => q.dispose()) }); rig.add(g); return g; })(), spot = new T.Vector3();
    ['armL', 'armR'].forEach(n => { J[n].rotation.order = 'YXZ'; }); const ease = (a, lo, hi) => { const t = lim((a - lo) / (hi - lo)); return t * t * (3 - 2 * t); }, arm = a => Math.min(a, 2.05);
    /* Arms that can go anywhere. `reach` 0 = the arm turns in its joint, as always; 1 = its wrist is at [hx outwards, hy up, hz to the front], the sleeve stretches and bends there like a cartoon's (`ex`: how
       far the elbow sticks out) and the hand keeps its size. The points are moved here and not on the graphics card, so the shadow follows. Only made for somebody who dances. */
    const limbs = {}, bow = new T.Vector3(), way = new T.Vector3(), axis = new T.Vector3(), front = new T.Vector3(), end = new T.Vector3(), joint = new T.Vector3();
    const limb = (n, s, k, h) => {
      const m = J[n].children[0], g0 = parts[n].g;
      if (k < .01) { m.geometry = g0; return; }
      const a = limbs[n] = limbs[n] || (() => { const g = g0.clone(), P = g0.attributes.position.array, low = P.reduce((v, y, i) => i % 3 === 1 ? Math.min(v, y) : v, 0); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(P.length), 3)); own.push(g); return { g, sleeve: -low - .2 }; })();
      const P = g0.attributes.position.array, N = g0.attributes.normal, O = a.g.attributes.position.array, M = a.g.attributes.normal.array, o = parts[n].at, hi = ease(h[1], .5, 1.1), len = a.sleeve;
      m.geometry = a.g; m.frustumCulled = false;
      end.set(0, -len, 0).applyEuler(J[n].rotation).add(J[n].position).lerp(way.set(s * h[0], h[1], h[2]), k);
      joint.copy(J[n].position).lerp(way.set(o[0] + s * hi * .2, o[1] - hi * .1, o[2] + hi * .32), k);
      bow.set((joint.x + end.x) / 2 + s * h[3] * k, mix(joint.y, end.y, .4 + h[4]), mix(joint.z, end.z, .5 + .3 * hi * k)).sub(joint); end.sub(joint);
      J[n].position.copy(joint); J[n].rotation.set(0, 0, 0);
      for (let i = 0; i < P.length; i += 3) {
        const d = -P[i + 1], t = lim(d / len), q = 1 - t, past = d < 0 ? d : Math.max(0, d - len), tip = h[5] * lim((past - .05) / .1), big = (1 + .22 * k * t) * (1 - .42 * tip);
        way.set(2 * q * bow.x + 2 * t * (end.x - bow.x), 2 * q * bow.y + 2 * t * (end.y - bow.y), 2 * q * bow.z + 2 * t * (end.z - bow.z)).normalize();
        axis.set(-way.y, way.x, 0); if (axis.lengthSq() < .01) axis.set(1, 0, 0); axis.normalize(); front.crossVectors(way, axis);
        const x = P[i] * big, z = P[i + 2] * big, w = past * (1 + .8 * k * t + 1.1 * tip);
        O[i] = 2 * q * t * bow.x + t * t * end.x + way.x * w + axis.x * x + front.x * z; O[i + 1] = 2 * q * t * bow.y + t * t * end.y + way.y * w + axis.y * x + front.y * z; O[i + 2] = 2 * q * t * bow.z + t * t * end.z + way.z * w + axis.z * x + front.z * z;
        const j = i / 3, nx = N.getX(j), ny = -N.getY(j), nz = N.getZ(j);
        M[i] = way.x * ny + axis.x * nx + front.x * nz; M[i + 1] = way.y * ny + axis.y * nx + front.y * nz; M[i + 2] = way.z * ny + axis.z * nx + front.z * nz;
      }
      a.g.attributes.position.needsUpdate = a.g.attributes.normal.needsUpdate = true;
    };
    return { kind, root, c: Z.c, h: Z.h, w: Z.w, base: Z.base, pose(p, t, w = { x: 0, y: 0 }) {
      root.position.y = p.y; root.rotation.y = p.yaw * .8; turn.rotation.set(p.lean * .7 + p.flip, 0, p.tip * .8 + (p.roll || 0)); rig.scale.set(1 - p.sq * .5, 1 + p.sq, 1 - p.sq * .5);
      /* the head is heavy: it comes a little after the body */
      J.head.rotation.set(p.lean * .5 - p.ly * .1 + w.y * .1, p.yaw * .22 + p.lx * .12 + p.face, p.tip * .5 - w.x * .22 + Math.sin(t * 1.1) * .012); faceM.userData.u.uBend.value.set(-w.x * .9 + p.sniff * Math.sin(t * 22) * .06, -w.y * .5, faceM.userData.u.uBend.value.z);
      const L = arm(p.armL), R = arm(p.armR), up = a => ease(a, .7, 1.7); J.armL.rotation.set(-p.swL * .8, up(L) * .55, -L - up(L) * .5); J.armR.rotation.set(-p.swR * .8, -up(R) * .55, R + up(R) * .5); [['armL', L, -1], ['armR', R, 1]].forEach(([n, a, s]) => { const k = up(a), o = parts[n].at; J[n].position.set(o[0] + s * k * .22, o[1] - k * .1, o[2] + k * .34); }); 
      J.body.scale.set(1 + .2 * p.chest, 1 + .12 * p.chest, 1 + .42 * p.chest); J.body.position.z = .17 * p.chest; J.body.position.x = p.hip; J.body.rotation.z = p.hip * .5; J.head.position.set(parts.head.at[0], parts.head.at[1] + .05 * Math.max(0, p.chest), parts.head.at[2] - .06 * p.chest);
      limb('armL', -1, p.reach, [p.hxL, p.hyL, p.hzL + .2 * p.chest, p.exL, p.hdL, p.ptL]); limb('armR', 1, p.reach, [p.hxR, p.hyR, p.hzR + .2 * p.chest, p.exR, p.hdR, p.ptR]); if (J.legL) { J.legL.position.x = parts.legL.at[0] - .28 * p.feet; J.legR.position.x = parts.legR.at[0] + .28 * p.feet; J.legL.rotation.set(-p.legL * .75, -.4 * p.feet, -p.wideL * .6); J.legR.rotation.set(-p.legR * .75, .4 * p.feet, p.wideR * .6); }
      if (J.tail) J.tail.rotation.set(0, Math.sin(t * 2.4) * .1 * Z.tail + Math.sin(t * 21) * .42 * p.wag, -w.x * .5 + (Math.sin(t * 2.4) * .07 + w.y * .3) * Z.tail); if (specs) { specs.rotation.z = -.09 * (1 - lim(p.fix)); specs.position.y = specs.userData.y + p.fix * .02; } ['browL', 'browR'].forEach((n, i) => { const a = parts[n].at, h = parts.head.at, m = Math.max(0, p.brow); J[n].position.set(a[0] - (i ? 1 : -1) * m * .03, a[1] - h[1] + p.browY * 1.2 - m * .05 + (p.arc > .5 ? .04 : 0), a[2] - h[2] - Math.max(0, p.browY) * .12 + m * .02); J[n].rotation.z = (i ? 1 : -1) * lim(p.brow, -1, 1) * .62; }); whisk.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * (Math.sin(t * 1.9 + i) * .08 - w.y * .5) - w.x * .3; });
      for (const n of ['cup', 'bowl']) { const on = p[n] > .06; if (on || things[n]) { const g = thing(n); g.visible = on; if (on) { J.armR.updateWorldMatrix(true, false); J.armR.localToWorld(spot.set(.02, -.47, .04)); rig.worldToLocal(spot); g.position.set(spot.x + .04, spot.y + .12, spot.z + .24); g.scale.setScalar(Math.min(1, p[n])); g.rotation.z = n === 'cup' ? .12 + Math.max(0, p.sip || 0) * .5 : 0; } } }
      /* The firecrackers and the scroll hang from its hands and always face the viewer, whichever way it walks. When it needs its hands they are put away. */
      if (hands) [['armL', hands.left, -1], ['armR', hands.right, 1]].forEach(([n, g, s]) => {
        g.visible = p.hold > .03; if (!g.visible) return; J[n].updateWorldMatrix(true, false); J[n].localToWorld(spot.set(0, -.5, .06)); rig.worldToLocal(spot); g.position.copy(spot); g.scale.setScalar(Math.min(1, p.hold));
        g.rotation.set(0, -root.rotation.y, -w.x * (s < 0 ? .7 : .3) + Math.sin(t * 1.5 + s) * (s < 0 ? .05 : .02) + (p.pop || 0) * Math.sin(t * 47) * (s < 0 ? .1 : 0));
      });
      const o = pr.draw(p); if (o) seen = o; ['eyeL', 'eyeR'].forEach((n, i) => { const e = J[n], a = parts[n].at, h = parts.head.at, l = lim(p.lid, -.3, .86) * (p.brow < -.4 && p.lid < .7 ? .2 : 1), k = (l < 0 ? 1 - l * .9 : 1) * (p.off > .5 ? .78 : 1); e.visible = !!seen[i]; e.position.set(a[0] - h[0] + lim(p.lx, -1, 1) * .035, a[1] - h[1] + p.ly * .03 - Math.max(0, l) * .02, a[2] - h[2] - Math.abs(lim(p.lx, -1, 1)) * .008); e.scale.set(k * (1 + Math.max(0, l) * .12), k * (1 - Math.max(0, l) * .92), 1); });
      if (o) { const a = parts.teeth.at, h = parts.head.at; J.teeth.position.set(a[0] - h[0], a[1] - h[1] + o.tooth, a[2] - h[2] + Math.min(0, o.tooth) * .3); }
    }, /* open: the parachute, jet: the flames, both 0 to 1. Only made for somebody who flies. */
    fly(open, jet, t) {
      if (!air) { if (open <= 0 && jet <= 0) return; air = chute(kind); own.push(air.top, air.fire); own.push({ dispose: air.free }); turn.add(air.top, air.fire); air.fire.position.y = .06 - Z.c; }
      air.top.visible = open > .01; air.fire.visible = jet > .01; const k = open < 1 ? 1 + 2.2 * (open - 1) ** 3 + 1.2 * (open - 1) ** 2 : 1; air.top.scale.set(Math.max(.05, k), Math.max(.05, open < 1 ? .6 * open + .4 * k : 1), Math.max(.05, k)); air.top.position.y = Z.h - Z.c + .05 + .35 * open;
      air.fire.children.forEach((f, i) => f.scale.set(.85 + .15 * Math.sin(t * 71 + i), jet * (1 + .25 * Math.sin(t * 53 + i * 2)), 1));
    }, 
    /* What it wears today: the paper hat on the birthday, something of its own on a festival (buddy-wear.js). Made the first time it is needed. It sits where the head is,
       a little to the side of ears, horns and combs. */
    wear(what, year) {
      const W = globalThis.BuddyWear, now = W ? W.wears(kind, what) : null; if (now === worn) return; worn = now; for (const k in closet) closet[k].visible = k === now; for (const k in kits) { kits[k].left.visible = kits[k].right.visible = false; kits[k].around.visible = k === now; } hands = kits[now] || null; if (!now || closet[now]) return;
      const [x, z, tilt] = { rat: [0, .1, 0], ox: [.1, .12, 0], tiger: [0, .1, 0], rabbit: [0, .08, 0], dragon: [-.42, .16, .3], snake: [.1, .1, 0], horse: [.02, .16, 0], goat: [0, .1, 0], monkey: [-.4, .14, .32], rooster: [-.42, .16, .34], dog: [0, .1, 0], pig: [0, .06, 0] }[kind];
      /* From above: what is the first thing under it? Looked for once, while the head is still bare. */
      if (!crown) { root.updateMatrixWorld(true); const mid = J.head.getWorldPosition(new T.Vector3()), ray = new T.Raycaster(new T.Vector3(mid.x + x, mid.y + 6, mid.z + z), new T.Vector3(0, -1, 0)), hit = ray.intersectObject(root, true)[0]; crown = hit ? J.head.worldToLocal(hit.point.clone()) : new T.Vector3(x, .9, z); }
      /* Festival things are a little larger than the paper hat. The pig's head ends in a pinch, like a dumpling: over it, not on its tip. */
      const { top, hands: held, free } = W.makeWear(T, now, kind, year), big = now === 'bday' ? 1 : 1.2; closet[now] = top; if (held) { hands = kits[now] = held; rig.add(hands.left, hands.right); root.add(hands.around); } own.push({ dispose: free }); top.position.copy(crown); top.scale.setScalar(big); top.position.y -= .05 * big + (now !== 'bday' && kind === 'pig' ? .2 : 0); if (now === 'year' && kind === 'goat') top.position.y += .1; top.rotation.set(-.06, 0, tilt || -.1);
      /* A hat as wide as that sits in the middle, over a comb or a tuft, and nearly level. */
      if (now === 'newyear') { top.rotation.z = tilt ? .07 : -.05; top.position.x -= x * .82; top.position.y += tilt ? .14 : 0; top.position.z += tilt ? .12 : 0; } J.head.add(top);
    },
    /* The gold around the animal of the year, or the light of a sparkler, goes on by so many seconds. */
    shine(dt) { if (hands) hands.move(dt); },
    /* Red with anger, 0 to 1. */
    heat(k) { plain.color.setRGB(1, 1 - .5 * k, 1 - .56 * k); faceM.color.copy(plain.color); },
    free() { own.forEach(m => m.dispose && m.dispose()); pr.tex.dispose(); } };
  }

  /* ---------- light: a photo studio, two big soft boxes and a rim from behind ---------- */
  function studio(renderer) {
    renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; const scene = new T.Scene(), room = new T.Scene(), wall = (c, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(...c), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.background = new T.Color('#B9BCC4'); wall([7, 6.8, 6.5], 4.5, 5.5, -5.5, 5, 5); wall([2.6, 2.8, 3.1], 3, 6, 7, 2.5, 3); wall([4, 4, 4], 7, 3, 0, 8, -2); wall([.5, .42, .42], 12, 12, 0, -5, 0); const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, .035).texture; scene.environmentIntensity = .5; pm.dispose();
    const lamp = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); return l; }, key = lamp('#FFF2E2', 2.35, -3.4, 5.6, 5.2); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; key.castShadow = true; key.shadow.mapSize.set(2048, 1024); key.shadow.radius = 5; key.shadow.normalBias = .055; key.shadow.bias = -.0006; key.shadow.intensity = .72; scene.add(key.target);
    /* The shadow only has to cover the stretch where somebody stands. */
    scene.userData.cover = (from, to) => { const c = (from + to) / 2, h = (to - from) / 2 + 2.6, s = key.shadow.camera; key.position.x = c - 3.4; key.target.position.set(c, 1.2, 0); Object.assign(s, { left: -h, right: h, top: 3.2, bottom: -3.2, near: 1, far: 20 }); s.updateProjectionMatrix(); }; scene.userData.cover(0, 0); lamp('#DDE8FF', .5, 5, 2, 4); lamp('#FFFFFF', 1.7, 3, 4, -6); scene.add(new T.HemisphereLight('#FFFFFF', '#E9C7C0', .34)); return scene;
  }
  return { load, unpack, picture: k => `buddies/${k}.webp${V}`, has: k => !!CAST[k], build, studio, REST, KINDS: Object.keys(ZOO), get T() { return T; } };
})();
if (typeof module === 'object' && module.exports) module.exports = globalThis.BuddyBodies;
