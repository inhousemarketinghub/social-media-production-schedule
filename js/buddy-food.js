/* Working Buddy, the snacks: six of them, made like the buddies, from a toy studio. One for every kind of work, see food-rules.js.
   Each is about 1 high and stands on its own foot. Needs three.js, which buddy-bodies.js brings. */
globalThis.BuddyFood = (function () {
  let T = null; const done = {}, TAU = Math.PI * 2;
  const mat = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: .46, clearcoat: .55, clearcoatRoughness: .28, sheen: .25, sheenColor: new T.Color('#FFF1E6'), ...o });
  const put = (g, geo, m, x = 0, y = 0, z = 0, r) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (r) o.rotation.set(...r); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const ball = (r, w = 24) => new T.SphereGeometry(r, w, Math.round(w * .7));
  const MAKE = {
    /* before anything is shot: breakfast */
    toast(g) {
      const s = k => { const p = new T.Shape(); p.moveTo(-.33 * k, .02); p.quadraticCurveTo(-.37 * k, .02, -.37 * k, .07); p.lineTo(-.37 * k, .5 * k); p.bezierCurveTo(-.54 * k, .6 * k, -.46 * k, .9 * k, -.2 * k, .88 * k); p.bezierCurveTo(-.08 * k, .87 * k, .08 * k, .87 * k, .2 * k, .88 * k); p.bezierCurveTo(.46 * k, .9 * k, .54 * k, .6 * k, .37 * k, .5 * k); p.lineTo(.37 * k, .07); p.quadraticCurveTo(.37 * k, .02, .33 * k, .02); p.closePath(); return p; };
      const slab = (k, d, b) => new T.ExtrudeGeometry(s(k), { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 18 }), crust = mat('#C9793A'), soft = mat('#FFE7B8', { roughness: .8, clearcoat: .1 }), kaya = mat('#7FBF4D', { roughness: .2, clearcoat: 1 }), inner = new T.Group(); inner.rotation.set(-.12, .34, 0); g.add(inner);
      put(inner, slab(.98, .09, .035), crust, 0, .03, -.2); put(inner, slab(.99, .05, .03), kaya, 0, .03, -.05); [-.2, .12].forEach((x, i) => put(inner, ball(.07), kaya, x, .06 + i * .03, .08).scale.set(1.2, 1, .7));
      put(inner, slab(.98, .09, .035), crust, 0, .03, .08); put(inner, slab(.84, .02, .012), soft, 0, .09, .185); put(inner, new T.BoxGeometry(.24, .2, .07, 4, 4, 4), mat('#FFD54A', { roughness: .22, clearcoat: 1 }), .02, .5, .25, [0, 0, .24]);
    },
    /* shot */
    popcorn(g) {
      const N = 14, red = mat('#E8433F'), white = mat('#FFFAF2'); for (let i = 0; i < N; i++) put(g, new T.CylinderGeometry(.37, .265, .56, 4, 1, true, i / N * TAU, TAU / N), i % 2 ? red : white, 0, .29, 0).material.side = T.DoubleSide; put(g, new T.CylinderGeometry(.265, .255, .03, 40), white, 0, .015, 0); put(g, new T.TorusGeometry(.37, .018, 10, 48), white, 0, .57, 0, [Math.PI / 2, 0, 0]);
      const corn = ['#FFF4D2', '#FFE7A3', '#FFFBEF'].map(c => mat(c, { roughness: .7, clearcoat: .15 })); let k = 7; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647;
      [[0, .62, 0], [.2, .6, .12], [-.2, .6, .12], [.02, .6, .27], [.23, .6, -.12], [-.23, .6, -.12], [0, .6, -.22], [.11, .75, .12], [-.12, .75, .1], [0, .76, -.08], [.16, .72, 0], [-.17, .73, -.02], [.01, .87, .04], [.35, .57, .06], [-.34, .58, .08]].forEach(([x, y, z], i) => { for (let j = 0; j < 4; j++) put(g, ball(.075 + rnd() * .03, 14), corn[(i + j) % 3], x + (rnd() - .5) * .13, y + (rnd() - .5) * .1, z + (rnd() - .5) * .13); });
    },
    /* assets handed over, before it melts */
    icecream(g) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#E7AE62'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#B9742F'; x.lineWidth = 6; for (let i = -128; i < 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1);
      put(g, new T.ConeGeometry(.235, .5, 36), mat('#FFFFFF', { map: t, roughness: .6, clearcoat: .2 }), 0, .25, 0, [Math.PI, 0, 0]); const pink = mat('#FF9DB8', { roughness: .36 }), mint = mat('#9FE3CB', { roughness: .36 });
      put(g, ball(.265, 32), pink, 0, .6, 0); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; put(g, ball(.075), pink, Math.cos(a) * .215, .5 - (i % 3) * .022, Math.sin(a) * .215); } put(g, ball(.215, 32), mint, .01, .88, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; put(g, ball(.055), mint, .01 + Math.cos(a) * .175, .8 - (i % 2) * .02, Math.sin(a) * .175); }
      put(g, ball(.075), mat('#E5324B', { roughness: .12, clearcoat: 1 }), .03, 1.1, .02); put(g, new T.CylinderGeometry(.009, .009, .13, 6), mat('#5E8F3C'), .06, 1.2, .02, [0, 0, -.4]); ['#FFD23F', '#5AA9F0', '#FF6F61', '#FFFFFF'].forEach((q, i) => put(g, new T.CapsuleGeometry(.013, .045, 3, 8), mat(q), Math.sin(i * 1.7) * .13, .97 - i * .02, .15 + i * .008, [.4, 0, i * 1.1]));
    },
    /* edited: the drink of late evenings */
    boba(g) {
      const tea = mat('#D79C68', { roughness: .16, clearcoat: 1 }), pearl = mat('#33201C', { roughness: .12, clearcoat: 1 }), clear = mat('#FFFFFF', { transparent: true, opacity: .34, roughness: .04, depthWrite: false }), rim = mat('#FFFFFF');
      put(g, new T.CylinderGeometry(.285, .215, .6, 44), tea, 0, .31, 0); put(g, new T.CylinderGeometry(.287, .278, .07, 44), mat('#F5DDBE', { roughness: .3 }), 0, .585, 0); put(g, new T.CylinderGeometry(.22, .2, .03, 40), rim, 0, .015, 0);
      [[.055, .222, 13, 0], [.125, .23, 13, .24], [.19, .238, 9, .1]].forEach(([y, r, n, o]) => { for (let i = 0; i < n; i++) put(g, ball(.042, 14), pearl, Math.cos(i / n * TAU + o) * (r - .012), y + .02, Math.sin(i / n * TAU + o) * (r - .012)); });
      put(g, new T.TorusGeometry(.292, .026, 12, 48), rim, 0, .625, 0, [Math.PI / 2, 0, 0]); put(g, new T.SphereGeometry(.28, 36, 16, 0, TAU, 0, Math.PI / 2), clear, 0, .63, 0).castShadow = false; put(g, new T.CylinderGeometry(.05, .05, .78, 18), mat('#FF5A6E', { roughness: .25 }), .06, .84, .02, [0, 0, -.2]);
    },
    /* designed: the pretty one */
    cake(g) {
      const inner = new T.Group(); inner.rotation.y = -.5; g.add(inner); const wedge = (h, r, b = .018) => { const s = new T.Shape(), a = .42; s.moveTo(0, -.46); s.lineTo(Math.sin(a) * r, -.46 + Math.cos(a) * r); s.quadraticCurveTo(0, -.46 + r * 1.1, -Math.sin(a) * r, -.46 + Math.cos(a) * r); s.closePath(); return new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 16 }).rotateX(Math.PI / 2).rotateY(Math.PI).translate(0, h, 0); };
      const sponge = mat('#FFD98A', { roughness: .85, clearcoat: .05 }), cream = mat('#FFF8EE', { roughness: .35 }), jam = mat('#F0536E', { roughness: .16, clearcoat: 1 }), pink = mat('#FFB3C7', { roughness: .32 });
      put(inner, wedge(.16, .92), sponge, 0, .02, 0); put(inner, wedge(.045, .93), cream, 0, .2, 0); put(inner, wedge(.03, .92), jam, 0, .26, 0); put(inner, wedge(.14, .92), sponge, 0, .31, 0); put(inner, wedge(.09, .95, .03), pink, 0, .49, 0);
      [[-.2, .36], [0, .42], [.2, .36]].forEach(([x, z]) => put(inner, ball(.085), cream, x, .63, -z)); const b = new T.Group(); b.position.set(0, .6, -.06); inner.add(b); const berry = put(b, ball(.165, 28), jam, 0, .15, 0); berry.scale.set(1, 1.18, 1); for (let i = 0; i < 16; i++) { const a = i * 2.4, y = .92 - i / 16 * 1.5, r = Math.sqrt(1 - Math.min(.98, y * y)); put(b, ball(.013, 8), mat('#FFE08A'), Math.cos(a) * r * .166, .15 + y * .195, Math.sin(a) * r * .166); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, l = put(b, new T.ConeGeometry(.038, .13, 8), mat('#5CB85A'), Math.cos(a) * .06, .35, Math.sin(a) * .06); l.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); }
    },
    /* posted: the king of fruits */
    durian(g) {
      const R = .42, skin = mat('#93A83C', { roughness: .62, clearcoat: .25 }), tip = mat('#B7C456', { roughness: .55, clearcoat: .3 }), husk = mat('#FFF0C9', { roughness: .7, clearcoat: .1 }), flesh = mat('#FFD04A', { roughness: .24, clearcoat: .9 }), N = 210, up = new T.Vector3(0, 1, 0), open = new T.Vector3(-.12, .12, 1).normalize(), v = new T.Vector3(); const body = put(g, ball(R, 40), skin, 0, .47, 0); body.scale.set(1, 1.06, 1);
      const cone = new T.ConeGeometry(.058, .13, 6); for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; v.set(Math.cos(a) * r, y, Math.sin(a) * r); if (v.dot(open) > .8) continue; const o = put(g, cone, i % 3 ? skin : tip, v.x * R * 1.08, .47 + v.y * R * 1.14, v.z * R * 1.08); o.quaternion.setFromUnitVectors(up, v); }
      const face = new T.Group(); face.position.set(open.x * R * .86, .47 + open.y * R, open.z * R * .8); g.add(face); const bed = put(face, ball(.27, 30), husk); bed.scale.set(1, 1.08, .42); [[-.085, .06, .1, .115, .14], [.095, .01, .1, .1, .15], [-.03, -.13, .1, .1, .085]].forEach(([x, y, z, a, b]) => put(face, ball(1, 24), flesh, x, y, z).scale.set(a, b, .085)); put(g, new T.CylinderGeometry(.045, .06, .16, 14), mat('#8A6A3A'), .02, 1.0, 0, [0, 0, -.14]);
    },
  };
  /* A durian is made of more than two hundred pieces. Everything of one material becomes one piece, or a phone would have to draw each of them. */
  function pack(g) {
    const by = new Map(), out = new T.Group(); g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh) by.set(o.material, [...(by.get(o.material) || []), o]); });
    by.forEach((l, m) => {
      const parts = l.map(o => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld)), geo = new T.BufferGeometry();
      [['position', 3], ['normal', 3], ['uv', 2]].forEach(([n, w]) => { const a = new Float32Array(parts.reduce((s, p) => s + p.attributes.position.count, 0) * w); let at = 0; parts.forEach(p => { a.set(p.attributes[n].array, at); at += p.attributes[n].array.length; }); geo.setAttribute(n, new T.BufferAttribute(a, w)); });
      parts.forEach(p => p.dispose()); l.forEach(o => o.geometry.dispose()); const one = put(out, geo, m); one.castShadow = l[0].castShadow;
    });
    return out;
  }
  function model(three, kind) { T = three; if (!done[kind]) { const g = new T.Group(); MAKE[kind](g); done[kind] = pack(g); } return done[kind].clone(true); }
  /* A white plate with a rim, its middle at 0. */
  function plate(three) { T = three; const g = new T.Group(), p = [[0, .02], [.5, .02], [.56, .03], [.86, .13], [.9, .15], [.88, .165], [.82, .15], [.54, .07], [0, .06]].map(q => new T.Vector2(...q)); put(g, new T.LatheGeometry(p, 56), mat('#FFFFFF', { roughness: .18, clearcoat: 1, side: T.DoubleSide })); put(g, new T.TorusGeometry(.885, .016, 8, 64), mat('#0F8A7C'), 0, .158, 0, [Math.PI / 2, 0, 0]); return g; }
  return { KINDS: Object.keys(MAKE), model, plate, CRUMB: { toast: '#E3A35C', popcorn: '#FFE7A3', icecream: '#FFB6CB', boba: '#5A3A30', cake: '#FFC4D2', durian: '#FFD04A' } };
})();
if (typeof module === 'object' && module.exports) module.exports = globalThis.BuddyFood;
