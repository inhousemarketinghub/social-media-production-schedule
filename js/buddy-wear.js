/* What the buddies put on: a paper hat on the birthday, and something of its own on every festival. Small things made of simple shapes, each standing on 0 0 0 with
   its front to z; buddy-bodies.js puts it where that buddy's head is free. The sister product wears exactly the same (components/buddy/wear.ts there): change both. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.BuddyWear = make(); })(globalThis, function () {
  const BARE = { raya: ["pig", "dog"] };
  const wears = (kind, what) => (what && !BARE[what]?.includes(kind) ? what : null);
  function makeWear(T, what) {
    const top = new T.Group(), junk = [], TAU = Math.PI * 2, HALF = Math.PI / 2;
    const mat = (color, o = {}) => { const m = new T.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .3, clearcoatRoughness: .4, ...o }); junk.push(m); return m; };
    const put = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, to = top) => { junk.push(g); const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; to.add(o); return o; };
    const ball = (r) => new T.SphereGeometry(r, 22, 16), drum = (a, b, h) => new T.CylinderGeometry(a, b, h, 40), ring = (r, t) => new T.TorusGeometry(r, t, 12, 44).rotateX(HALF);
    /** A flat shape with a little body. */
    const slab = (s, d = .06) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 16 }).translate(0, 0, -d / 2);
    /** A tube along these points that gets thinner: from r0 to r1. */
    function horn(points, r0, r1) {
      const N = 26, S = 28, c = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), g = new T.TubeGeometry(c, N, 1, S), a = g.attributes.position;
      for (let i = 0; i <= N; i++) {
        const o = c.getPointAt(i / N), r = r0 + (r1 - r0) * (i / N) ** .85;
        for (let j = 0; j <= S; j++) {
          const q = i * (S + 1) + j;
          a.setXYZ(q, o.x + (a.getX(q) - o.x) * r, o.y + (a.getY(q) - o.y) * r, o.z + (a.getZ(q) - o.z) * r);
        }
      }
      g.computeVertexNormals();
      return g;
    }
    /** A picture painted by hand, as a texture. */
    function paint(w, h, f) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      f(c.getContext("2d"));
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      junk.push(t);
      return t;
    }
    const heart = () => { const s = new T.Shape(); s.moveTo(0, -.17); s.bezierCurveTo(-.3, .03, -.19, .23, 0, .1); s.bezierCurveTo(.19, .23, .3, .03, 0, -.17); return s; };
    const star = (n, R, r) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) {
      const a = i / (n * 2) * TAU + HALF, q = i % 2 ? r : R;
      if (i)
        s.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      else
        s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
    } s.closePath(); return s; };
    const mix = (a, b, u) => a + (b - a) * u;
    let back = null;
    const GOLD = { metalness: .85, roughness: .28 };
    const MAKE = {
      /* A paper cone with stripes, a ruffle and a pompom. */
      bday() {
        const tex = paint(256, 128, (g) => { g.fillStyle = "#FF8FB4"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#FFF3C9"; for (let i = -2; i < 10; i++) {
          g.beginPath();
          g.moveTo(i * 32, 128);
          g.lineTo(i * 32 + 14, 128);
          g.lineTo(i * 32 + 62, 0);
          g.lineTo(i * 32 + 48, 0);
          g.fill();
        } });
        const paper = mat("#FFFFFF", { map: tex, roughness: .42, clearcoat: .5 }), fluff = mat("#FFD75E", { roughness: .8, clearcoat: 0 });
        put(new T.ConeGeometry(.33, .66, 40, 1, true), paper, 0, .33);
        put(ring(.33, .055), fluff);
        put(ball(.115), fluff, 0, .68);
      },
      /* A midnight top hat with a gold band and a star. */
      newyear() {
        const felt = mat("#27356B", { roughness: .7 }), gold = mat("#F4C04A", GOLD);
        put(drum(.52, .52, .05), felt, 0, .02);
        put(drum(.35, .3, .5), felt, 0, .28);
        put(drum(.315, .308, .11), gold, 0, .1);
        put(slab(star(5, .15, .066)), gold, 0, .3, .35, -.08);
      },
      /* A red silk cap with a gold rim and knob, and 福 on a gold plate. */
      cny() {
        const silk = mat("#D8322C", { roughness: .4, sheen: .6 }), gold = mat("#F4C04A", GOLD);
        const luck = mat("#FFFFFF", { roughness: .5, map: paint(128, 128, (g) => { g.fillStyle = "#F6C64F"; g.fillRect(0, 0, 128, 128); g.translate(64, 68); g.rotate(Math.PI / 4); g.fillStyle = "#B3201C"; g.font = "bold 74px 'PingFang SC','Microsoft YaHei','Noto Sans SC',serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("福", 0, 0); }) });
        put(new T.SphereGeometry(.42, 36, 18, 0, TAU, 0, HALF).scale(1, .86, 1), silk);
        put(ring(.42, .05), gold);
        put(ball(.085), gold, 0, .41);
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU;
          put(new T.TubeGeometry(new T.CatmullRomCurve3([.05, .4, .8, 1.2, 1.5].map((u) => new T.Vector3(Math.sin(a) * .425 * Math.sin(u), .366 * Math.cos(u), Math.cos(a) * .425 * Math.sin(u)))), 14, .011, 6), gold);
        }
        put(new T.PlaneGeometry(.24, .24), luck, 0, .13, .45, -.25, 0, Math.PI / 4);
      },
      /* The animal of the year, dressed for its year: a small gold crown lined with red silk, and on its back a long cape of red
         silk with a gold hem, closed in front with a gold clasp and a tassel. */
      year() {
        const gold = mat("#FFC93C", { metalness: .55, roughness: .24, clearcoat: 1, side: T.DoubleSide }), silk = mat("#D9262B", { roughness: .5, sheen: .8 }), ruby = mat("#E3182D", { roughness: .06, clearcoat: 1 });
        // The crown: one band that rises to seven soft points.
        const N = 140, R = .36, rows = 6, at = [], ix = [], g = new T.BufferGeometry();
        for (let i = 0; i <= N; i++) {
          const a = i / N * TAU, tall = .13 + .2 * Math.abs(Math.cos(a * 3.5)) ** 1.7;
          for (let k = 0; k <= rows; k++) {
            const v = k / rows, r = R + .075 * v * v;
            at.push(Math.sin(a) * r, v * tall, Math.cos(a) * r);
          }
        }
        for (let i = 0; i < N; i++)
          for (let k = 0; k < rows; k++) {
            const q = i * (rows + 1) + k;
            ix.push(q, q + rows + 1, q + 1, q + 1, q + rows + 1, q + rows + 2);
          }
        g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
        g.setIndex(ix);
        g.computeVertexNormals();
        put(g, gold);
        put(ring(R, .042), gold, 0, .01);
        put(new T.SphereGeometry(R - .02, 32, 14, 0, TAU, 0, HALF).scale(1, .62, 1), silk, 0, .02);
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * TAU;
          put(ball(.036), gold, Math.sin(a) * (R + .075), .35, Math.cos(a) * (R + .075));
          put(ball(i ? .03 : .058).scale(1, 1.25, .6), ruby, Math.sin(a) * (R + .035), .12, Math.cos(a) * (R + .035), 0, a);
        }
        // The cape: open in front, wider towards the hem, in soft folds.
        const cloth = paint(1024, 256, (x) => {
          x.fillStyle = "#D3232A";
          x.fillRect(0, 0, 1024, 256);
          x.strokeStyle = x.fillStyle = "#F7C755";
          x.fillRect(0, 226, 1024, 30);
          x.fillRect(0, 214, 1024, 4);
          x.fillRect(0, 0, 20, 256);
          x.fillRect(1004, 0, 20, 256);
          // Clouds, the way they are embroidered.
          x.lineWidth = 3.4;
          x.lineCap = "round";
          for (let i = 0; i < 9; i++) {
            const u = 78 + i * 108, v = i % 2 ? 158 : 96;
            x.beginPath();
            x.arc(u, v, 13, -.4, Math.PI * 1.5);
            x.stroke();
            x.beginPath();
            x.arc(u + 20, v + 3, 9, Math.PI, Math.PI * 2.4);
            x.stroke();
            x.beginPath();
            x.moveTo(u - 26, v + 17);
            x.lineTo(u + 38, v + 17);
            x.stroke();
          }
        });
        const cape = new T.Group(), W = 90, D = 14, p = [], uv = [], ci = [], c = new T.BufferGeometry();
        for (let i = 0; i <= W; i++)
          for (let k = 0; k <= D; k++) {
            const u = i / W, v = k / D, a = Math.PI + (u - .5) * 2 * mix(1.75, 1.42, v), r = mix(.42, .92, v ** .8) + .035 * v * Math.cos(u * 46);
            p.push(Math.sin(a) * r, mix(.88, .1, v), Math.cos(a) * r * .84);
            uv.push(u, 1 - v);
          }
        for (let i = 0; i < W; i++)
          for (let k = 0; k < D; k++) {
            const q = i * (D + 1) + k;
            ci.push(q, q + D + 1, q + 1, q + 1, q + D + 1, q + D + 2);
          }
        c.setAttribute("position", new T.Float32BufferAttribute(p, 3));
        c.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        c.setIndex(ci);
        c.computeVertexNormals();
        put(c, mat("#FFFFFF", { map: cloth, roughness: .55, sheen: .7, side: T.DoubleSide }), 0, 0, 0, 0, 0, 0, cape);
        put(drum(.085, .085, .035).rotateX(HALF), gold, 0, .7, .47, -.12, 0, 0, cape);
        put(ball(.045).scale(1, 1, .5), ruby, 0, .7, .495, 0, 0, 0, cape);
        put(new T.ConeGeometry(.045, .17, 18), silk, 0, .53, .485, 0, 0, 0, cape);
        put(ball(.028), gold, 0, .61, .485, 0, 0, 0, cape);
        back = cape;
      },
      /* Two hearts that wobble on springs. */
      valentine() {
        const band = mat("#FF9FBE"), red = mat("#F0386B", { roughness: .25, clearcoat: 1 });
        put(new T.TorusGeometry(.4, .035, 10, 40, Math.PI).scale(1, .3, 1), band, 0, -.04);
        [-1, 1].forEach((s) => { const p = []; for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          p.push(new T.Vector3(s * (.17 + .11 * u) + Math.cos(u * 34) * .035, .08 + u * .3, Math.sin(u * 34) * .035));
        } put(new T.TubeGeometry(new T.CatmullRomCurve3(p), 120, .012, 6), band); put(slab(heart(), .1), red, s * .3, .56, 0, 0, 0, -s * .2); });
      },
      /* A ketupat: a woven pouch of young palm leaves. */
      raya() {
        const weave = mat("#FFFFFF", { roughness: .6, map: paint(128, 128, (g) => { for (let i = 0; i < 4; i++)
            for (let j = 0; j < 4; j++) {
              const up = (i + j) % 2;
              g.fillStyle = up ? "#A7D84F" : "#6FB23A";
              g.fillRect(i * 32, j * 32, 32, 32);
              g.fillStyle = up ? "#C2E877" : "#5A9A2E";
              if (up)
                g.fillRect(i * 32 + 12, j * 32, 5, 32);
              else
                g.fillRect(i * 32, j * 32 + 12, 32, 5);
            } }) }), leaf = mat("#8CC63F", { side: T.DoubleSide });
        put(new T.BoxGeometry(.42, .42, .3, 1, 1, 1), weave, 0, .29, 0, 0, 0, Math.PI / 4);
        [-1, 1].forEach((s) => put(new T.TubeGeometry(new T.CatmullRomCurve3([[0, .56, 0], [s * .06, .7, .02], [s * .2, .8, .04], [s * .32, .74, .06]].map((p) => new T.Vector3(...p))), 20, .024, 6).scale(1, 1, 1.4), leaf));
      },
      /* A rice dumpling in bamboo leaves, tied with string. */
      dragonboat() {
        const leaf = mat("#5E9E43", { roughness: .55, flatShading: true }), dark = mat("#477F33", { roughness: .55 }), cord = mat("#F3E3B0", { roughness: .8 });
        put(new T.ConeGeometry(.42, .6, 4, 1), leaf, 0, .28, 0, 0, Math.PI / 4);
        put(new T.TorusGeometry(.33, .022, 8, 4), cord, 0, .14, 0, HALF, 0, Math.PI / 4);
        put(new T.TorusGeometry(.2, .022, 8, 4), cord, 0, .32, 0, HALF, 0, Math.PI / 4);
        [-1, 1].forEach((s) => { put(new T.TorusGeometry(.075, .02, 8, 20), cord, s * .08, .35, .17, 0, s * .4); put(ball(.09).scale(.6, 2, .3), dark, s * .1, .66, 0, 0, 0, -s * .5); });
      },
      /* A mooncake, tilted so that its pattern shows. */
      midautumn() {
        const crust = mat("#D9903F", { roughness: .55 }), face = mat("#F2BE72", { roughness: .5 }), mark = mat("#A8622A", { roughness: .6 }), cake = new T.Group();
        put(drum(.36, .36, .2), crust, 0, 0, 0, 0, 0, 0, cake);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * TAU;
          put(new T.CylinderGeometry(.1, .1, .2, 16), crust, Math.cos(a) * .34, 0, Math.sin(a) * .34, 0, 0, 0, cake);
        }
        put(drum(.34, .34, .03), face, 0, .105, 0, 0, 0, 0, cake);
        put(ring(.27, .02), mark, 0, .12, 0, 0, 0, 0, cake);
        put(ball(.05).scale(1, .5, 1), mark, 0, .12, 0, 0, 0, 0, cake);
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU;
          put(ball(.06).scale(1.5, .4, .8), mark, Math.cos(a) * .145, .12, Math.sin(a) * .145, 0, -a, 0, cake);
        }
        cake.position.set(0, .29, .05);
        cake.rotation.x = 1.05;
        top.add(cake);
      },
      /* The national flower: a red hibiscus with two leaves. */
      merdeka() {
        const petal = mat("#E4322F", { roughness: .45, sheen: .5, side: T.DoubleSide }), heartRed = mat("#A81E22"), pollen = mat("#FFD23F"), leaf = mat("#4FA64B"), flower = new T.Group();
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * TAU + HALF, g = ball(.19).scale(.95, 1.25, .28);
          put(g, petal, Math.cos(a) * .2, Math.sin(a) * .2, .02 + (i % 2) * .02, 0, .25, a - HALF, flower);
        }
        put(ball(.085), heartRed, 0, 0, .06, 0, 0, 0, flower);
        put(new T.CapsuleGeometry(.024, .28, 6, 12), pollen, .03, .04, .22, HALF - .25, 0, 0, flower);
        for (let i = 0; i < 7; i++)
          put(ball(.028), pollen, .03 + Math.cos(i * 2.4) * .05, .08 + Math.sin(i * 2.4) * .05, .28 + i * .014, 0, 0, 0, flower);
        flower.position.set(0, .3, .1);
        flower.rotation.x = -.35;
        top.add(flower);
        [-1, 1].forEach((s) => put(ball(.15).scale(1.7, .25, .8), leaf, s * .32, .1, -.02, 0, s * .4, s * .35));
      },
      /* A witch's hat, bent at the tip. */
      halloween() {
        const felt = mat("#4A3578", { roughness: .8, clearcoat: 0 }), band = mat("#F08A2C"), gold = mat("#F4C04A", GOLD);
        put(drum(.6, .6, .045), felt, 0, .02);
        put(ring(.59, .025), felt, 0, .02);
        put(horn([[0, .02, 0], [0, .32, 0], [.05, .56, 0], [.2, .74, .02], [.36, .7, .04]], .35, .035), felt);
        put(ring(.325, .05), band, 0, .1);
        put(new T.TorusGeometry(.075, .022, 8, 4), gold, 0, .1, .37, -.1, 0, Math.PI / 4);
      },
      /* A garland of marigolds, with a small lamp in front. */
      deepavali() {
        const orange = mat("#F28A1E", { roughness: .75, flatShading: true, clearcoat: 0 }), yellow = mat("#FFC52E", { roughness: .75, flatShading: true, clearcoat: 0 }), clay = mat("#C9552A"), fire = mat("#FFB52E", { emissive: "#FF8A1E", emissiveIntensity: .8 });
        for (let i = 0; i < 13; i++) {
          const a = i / 13 * TAU;
          put(new T.IcosahedronGeometry(.115, 1), i % 2 ? yellow : orange, Math.cos(a) * .42, .05, Math.sin(a) * .42, i, i * 2);
        }
        put(new T.SphereGeometry(.16, 24, 12, 0, TAU, HALF, HALF).scale(1.15, .8, 1), clay, 0, .3, .1);
        put(drum(.18, .16, .03), clay, 0, .3, .1);
        put(ball(.07).scale(.8, 1.7, .8), fire, 0, .42, .1);
        put(new T.ConeGeometry(.045, .12, 14), fire, 0, .54, .1);
      },
      /* Santa's hat, with the tip hanging to one side. */
      christmas() {
        const red = mat("#DE2F33", { roughness: .7, sheen: .6, clearcoat: 0 }), fur = mat("#FFFDF8", { roughness: .95, clearcoat: 0 });
        put(horn([[0, 0, 0], [0, .26, 0], [.08, .46, 0], [.27, .56, .03], [.45, .44, .06]], .38, .07), red);
        put(ring(.38, .095), fur, 0, .04);
        put(ball(.135), fur, .48, .38, .07);
      },
    };
    MAKE[what]();
    return { top, back, free() { junk.forEach((j) => j.dispose()); } };
  }

  return { BARE, wears, makeWear };
});
