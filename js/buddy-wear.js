/* What the buddies put on: a paper hat on the birthday, and something of its own on every festival. Small things made of simple shapes, each standing on 0 0 0 with
   its front to z; buddy-bodies.js puts it where that buddy's head is free. The sister product wears exactly the same (components/buddy/wear.ts there): change both. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./numerals.js')); else root.BuddyWear = make(root.Numerals); })(globalThis, function ({ reachOf, styleOf }) {
  const BARE = { raya: ["pig", "dog"] };
  const wears = (kind, what) => (what && !BARE[what]?.includes(kind) ? what : null);
  /** Its year, as it is written on paper. */
  const SIGN = { rat: "鼠", ox: "牛", tiger: "虎", rabbit: "兔", dragon: "龙", snake: "蛇", horse: "马", goat: "羊", monkey: "猴", rooster: "鸡", dog: "狗", pig: "猪" };
  /** `year`: at New Year, the one that begins. */
  function makeWear(T, what, kind, year = new Date().getFullYear()) {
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
    let hands = null;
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
      /* A small top hat of midnight velvet, worn a little to one side: a soft crown, a curled brim, a silk ribbon in the colour of the year, and a gold button in the form of the
         fireworks of that year. In the hand a sparkler. Made like their clothes: soft, round and full. Nothing thin (at this size wire looks ragged) and no figures: the owner found both ugly. */
      newyear() {
        const { enamel, form } = styleOf(year);
        const velvet = mat("#1A1F3C", { roughness: 1, clearcoat: 0, sheen: 1, sheenRoughness: .42, sheenColor: new T.Color("#8C98E0"), side: T.DoubleSide }), silk = mat(enamel, { roughness: .32, clearcoat: .35, sheen: .5, sheenRoughness: .3, sheenColor: new T.Color("#FFFFFF") }), gold = mat("#EFC462", { metalness: .5, roughness: .24, clearcoat: .9 });
        const hat = new T.Group();
        hat.position.set(.13, .015, .03);
        hat.rotation.set(-.05, .25, -.2);
        top.add(hat);
        const smooth = (at, n) => new T.CatmullRomCurve3(at.map(([x, y]) => new T.Vector3(x, y, 0)), false, "centripetal").getPoints(n).map((p) => new T.Vector2(Math.max(0, p.x), p.y));
        // From the edge of the brim, over it, up the crown with its slight waist, over the soft edge to the hollow on top.
        const body = new T.LatheGeometry(smooth([[.24, -.004], [.36, -.006], [.45, .002], [.476, .022], [.462, .044], [.4, .04], [.335, .038], [.306, .06], [.294, .14], [.296, .24], [.316, .34], [.338, .398], [.342, .432], [.322, .462], [.28, .472], [.2, .46], [.1, .45], [0, .448]], 140), 72);
        // The brim is oval and curls up at the sides.
        const curl = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), out = Math.max(0, (r - .3) / .176);
          if (y < .1)
            p.setY(i, y + .085 * out * out * (x / (r || 1)) ** 2 - .03 * out * (z / (r || 1)) ** 2);
          p.setZ(i, z * .93);
        } g.computeVertexNormals(); return g; };
        put(curl(body), velvet, 0, 0, 0, 0, 0, 0, hat);
        // The ribbon lies around the crown and is a little fuller in its middle; one fold runs along it.
        const band = new T.LatheGeometry(smooth([[.298, .05], [.32, .06], [.326, .088], [.318, .108], [.322, .13], [.317, .154], [.294, .164]], 40), 72);
        band.scale(1, 1, .93);
        put(band, silk, 0, 0, 0, 0, 0, 0, hat);
        // A cushion: a flat form, blown up.
        const cushion = (s, d, soft) => { const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: 10, curveSegments: 40 }); g.translate(0, 0, -d / 2); g.computeVertexNormals(); return g; };
        const side = new T.Group();
        side.position.set(.02, .14, .3);
        hat.add(side);
        // The button: the outline of this year's firework with all its corners rounded.
        const s = new T.Shape(), M = 180, round = form === "ring" || form === "double" || form === "willow", R = round ? .125 : form === "heart" ? .16 : .185;
        for (let i = 0; i <= M; i++) {
          let r = 0;
          for (let j = -2; j <= 2; j++)
            r += Math.max(.2, reachOf(form, (i + j * .55) / M * TAU)) ** 1.25 / 5;
          const a = i / M * TAU;
          if (i)
            s.lineTo(Math.sin(a) * r * R, Math.cos(a) * r * R);
          else
            s.moveTo(0, r * R);
        }
        if (form === "ring" || form === "double") {
          const hole = new T.Path();
          hole.absarc(0, 0, R * .56, 0, TAU, true);
          s.holes.push(hole);
        }
        if (form === "double" || form === "willow")
          put(ball(R * (form === "double" ? .34 : .5)).scale(1, 1, .6), form === "double" ? gold : silk, 0, .004, form === "double" ? .04 : .05, 0, 0, 0, side);
        put(cushion(s, .014, .013), gold, 0, .004, .03, -.06, 0, 0, side);
        // The sparkler: a thin wire, grey where it has burnt, and at its end a small burst of light that is another one every moment.
        const left = new T.Group(), right = new T.Group(), around = new T.Group(), stick = new T.Group(), L = .92, wire = mat("#8C8F99", { metalness: .6, roughness: .4 }), burnt = mat("#5A5148", { roughness: .9 });
        put(new T.CylinderGeometry(.013, .013, L, 8), wire, 0, L / 2 - .1, .04, 0, 0, 0, stick);
        put(new T.CylinderGeometry(.026, .026, L * .42, 10), burnt, 0, L * .66, .04, 0, 0, 0, stick);
        stick.rotation.z = -.35;
        right.add(stick);
        const light = (seed) => paint(192, 192, (g) => {
          g.translate(96, 96);
          const r = (i, q) => { const v = Math.sin(i * 91.7 + q * 47.3 + seed * 13.1) * 43758.5453; return v - Math.floor(v); };
          const f = g.createRadialGradient(0, 0, 0, 0, 0, 52);
          f.addColorStop(0, "#FFF6D8");
          f.addColorStop(.22, "#FFD977");
          f.addColorStop(.6, "#FFC24A40");
          f.addColorStop(1, "#FFC24A00");
          g.fillStyle = f;
          g.beginPath();
          g.arc(0, 0, 52, 0, TAU);
          g.fill();
          g.lineCap = "round";
          for (let i = 0; i < 34; i++) {
            const a = r(i, 1) * TAU, far = 34 + 56 * r(i, 2), c = i % 3 ? "#E9A22B" : "#FFCF5E";
            g.strokeStyle = c;
            g.lineWidth = 1.2 + 1.3 * r(i, 3);
            g.beginPath();
            g.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
            g.lineTo(Math.cos(a) * far, Math.sin(a) * far);
            g.stroke();
            if (i % 2) {
              g.fillStyle = c;
              for (let j = 0; j < 4; j++) {
                const b = a + (j - 1.5) * .5, u = far + 5;
                g.beginPath();
                g.moveTo(Math.cos(a) * far, Math.sin(a) * far);
                g.lineTo(Math.cos(a) * far + Math.cos(b) * (u - far), Math.sin(a) * far + Math.sin(b) * (u - far));
                g.stroke();
              }
            }
          }
        });
        const flares = [1, 2, 3].map((s) => { const m = new T.MeshBasicMaterial({ map: light(s), transparent: true, depthWrite: false, toneMapped: false }); junk.push(m); const o = put(new T.PlaneGeometry(.92, .92), m, 0, L * .88, .1, 0, 0, 0, stick); o.castShadow = false; o.raycast = () => { }; return o; });
        let t = 0, nth = -1;
        hands = { left, right, around, move(dt) { t += dt; const n = Math.floor(t / .07); if (n === nth)
            return; nth = n; const v = Math.sin(n * 12.9898) * 43758.5453, q = v - Math.floor(v); flares.forEach((o, i) => { o.visible = i === n % 3; o.rotation.z = q * TAU; o.scale.setScalar(.82 + .3 * q); }); } };
        hands.move(0);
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
      /* The animal of the year, dressed for its year: a small gold crown lined with red silk, in one hand a string of firecrackers, in the other
         a red scroll with its year on it, and gold dust that circles around it. */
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
        // The scroll: red paper flecked with gold, four words from top to bottom, a gold rod at both ends. The hand holds it by its edge.
        const right = new T.Group(), left = new T.Group(), H = 1.36, W = .42, page = paint(192, 622, (x) => {
          x.fillStyle = "#C9171E";
          x.fillRect(0, 0, 192, 622);
          x.fillStyle = "#E9A83A";
          for (let i = 0; i < 90; i++) {
            const q = Math.sin(i * 91.7) * 4375.5, u = q - Math.floor(q), v = (i * .618) % 1;
            x.globalAlpha = .25 + .5 * u;
            x.fillRect(12 + u * 168, 12 + v * 598, 2 + 4 * u, 2 + 3 * (1 - u));
          }
          x.globalAlpha = 1;
          x.strokeStyle = "#F6C24E";
          x.lineWidth = 7;
          x.strokeRect(11, 11, 170, 600);
          x.fillStyle = "#FFE79A";
          x.textAlign = "center";
          x.textBaseline = "middle";
          x.font = "900 142px 'Kaiti SC',STKaiti,KaiTi,'Songti SC','Noto Serif SC',serif";
          x.lineWidth = 5;
          x.strokeStyle = "#FFE79A";
          [...`${SIGN[kind]}年大吉`].forEach((s, i) => { x.fillText(s, 96, 90 + i * 148); x.strokeText(s, 96, 90 + i * 148); });
        });
        const sheet = new T.PlaneGeometry(W, H, 8, 24), q = sheet.attributes.position;
        for (let i = 0; i < q.count; i++)
          q.setZ(i, .02 * Math.sin(q.getY(i) * 4.4 + 1));
        sheet.computeVertexNormals();
        put(sheet, mat("#FFFFFF", { map: page, roughness: .62, clearcoat: 0, side: T.DoubleSide }), .15, -.12, -.09, 0, 0, 0, right);
        [H / 2, -H / 2].forEach((y) => { put(new T.CylinderGeometry(.036, .036, W + .1, 16).rotateZ(HALF), gold, .15, y - .12, -.08, 0, 0, 0, right); [-1, 1].forEach((s) => put(ball(.052), gold, .15 + s * (W / 2 + .06), y - .12, -.08, 0, 0, 0, right)); });
        // The firecrackers: pairs of red tubes with gold ends, plaited on a cord, under a gold knot.
        const tube = mat("#D81F26", { roughness: .32, clearcoat: .8 }), cord = mat("#B3161C", { roughness: .7 });
        put(new T.CylinderGeometry(.014, .014, 0.98, 8), cord, 0, -.33, 0, 0, 0, 0, left);
        put(ball(.075).scale(1.25, .8, .8), gold, 0, -.02, .05, 0, 0, 0, left);
        for (let i = 0; i < 5; i++)
          for (const s of [-1, 1]) {
            const one = new T.Group();
            put(new T.CylinderGeometry(.07, .07, .21, 18), tube, 0, 0, 0, 0, 0, 0, one);
            [-1, 1].forEach((e) => put(new T.CylinderGeometry(.073, .073, .034, 18), gold, 0, e * .1, 0, 0, 0, 0, one));
            one.position.set(s * .098, -.17 - i * .145, i % 2 ? .035 : -.035);
            one.rotation.z = s * .62;
            left.add(one);
          }
        put(new T.ConeGeometry(.05, .2, 16), gold, 0, -.9, 0, 0, 0, 0, left);
        // The gold: fine grains and a few that flash, rising around it in a slow spiral.
        const N2 = 380, around = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 40 }, night: { value: 0 } },
          vertexShader: `attribute vec4 seed; uniform float t, px; varying float vA; varying float vG;
        void main() { float u = fract(seed.y + t * (.055 + .05 * seed.z)), a = 6.2832 * (floor(seed.x * 3.) / 3. + .13 * seed.x) + u * 6.6 + t * .55, r = (1.02 + .34 * seed.z) * (1. - .3 * u * u);
        vG = step(.9, seed.w); vA = smoothstep(0., .1, u) * (1. - smoothstep(.7, 1., u)) * mix(.62 + .38 * sin(t * 4. + seed.x * 60.), pow(.5 + .5 * sin(t * 2.4 + seed.x * 90.), 3.), vG);
        // It goes around the buddy, not across its face.
        vA *= 1. - smoothstep(-.1, .5, sin(a)) * (1. - smoothstep(.62, .9, abs(cos(a)))) * step(.3, u) * .86;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(cos(a) * r, .02 + u * 2.75, sin(a) * r * .8, 1.); gl_Position = p; gl_PointSize = px * projectionMatrix[1][1] * mix(.05 + .075 * seed.w, .6, vG); }`,
          fragmentShader: `uniform float night; varying float vA; varying float vG;
        void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = length(q), dot_ = 1. - smoothstep(.45, 1., d), ray = pow(max(0., 1. - d), 1.6) * max(1. - smoothstep(0., .13, abs(q.x)), 1. - smoothstep(0., .13, abs(q.y))) + pow(max(0., 1. - d * 2.6), 2.);
        float s = mix(dot_, min(1., ray * 1.5), vG); gl_FragColor = vec4(mix(mix(vec3(.82, .5, .04), vec3(.95, .68, .22), night), mix(vec3(1., .8, .3), vec3(1., .94, .7), night), mix(.6 * dot_, smoothstep(.35, 1., ray), vG)), s * vA); }`,
        }));
        {
          const at2 = new Float32Array(N2 * 3), seed = new Float32Array(N2 * 4);
          for (let i = 0; i < N2 * 4; i++) {
            const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
            seed[i] = v - Math.floor(v);
          }
          around.geometry.setAttribute("position", new T.BufferAttribute(at2, 3));
          around.geometry.setAttribute("seed", new T.BufferAttribute(seed, 4));
        }
        junk.push(around.geometry, around.material);
        around.frustumCulled = false;
        around.raycast = () => { };
        const size = new T.Vector2();
        around.onBeforeRender = (it) => { it.getDrawingBufferSize(size); around.material.uniforms.px.value = size.y / 2; };
        hands = { left, right, around, move(dt) { around.material.uniforms.t.value += dt; const page = document.documentElement; around.material.uniforms.night.value = page.classList.contains("dark") || page.dataset.theme === "dark" ? 1 : 0; } };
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
    return { top, hands, free() { junk.forEach((j) => j.dispose()); } };
  }

  return { BARE, wears, makeWear };
});
