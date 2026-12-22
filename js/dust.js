/* Silver dust over a week of the calendar. It drifts like powder in slow water and glints; opened, it scatters from where you
   clicked; covered again, it flies back. Drawn by the graphics chip: every grain's place is worked out from the time alone, so
   nothing is stored or simulated. One hidden canvas draws for all weeks. In the page this is window.Dust.
   For anyone who asks for less motion it lies still and simply fades. */
(function () {
  const less = matchMedia('(prefers-reduced-motion: reduce)'), list = document.getElementsByClassName('dust');
  /* EDGE: room around a week for grains that drift out, FLY: while it scatters. SPEED: px a second the opening runs outwards. LIFE: seconds a grain flies. */
  const EDGE = 26, FLY = 150, SPEED = 1500, LIFE = 1.25, BACK = .8, PER = 3.4, MAX = 60000;
  let gl = null, cv, sheet, grain, buf, quad, raf = 0, from = 0, broken = false;

  /* Slow folds, like silk under water: 0 in a valley, 1 on a crest. Both programs share them, so the grains glint where the sheet shines. */
  const FOLDS = `
    precision highp float; uniform vec2 uSize, uSpot; uniform float uT, uDark, uTau, uSeed;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    float folds(vec2 p){
      float t = uT * .11; vec2 q = vec2(p.x / 520. + uSeed, p.y / 170.);
      vec2 w = vec2(noise(q * vec2(1.4, 1.1) + vec2(-t * 2.2, t)), noise(q * vec2(1.9, 1.5) + vec2(5.2 - t * 1.7, 3.1 - t * .8)));
      float a = sin(q.x * 5.2 + q.y * 4.1 + w.x * 7.5 - t * 6.), b = sin(q.x * 9.1 - q.y * 3.2 + w.y * 6.4 - t * 8.5);
      return clamp(.52 + .33 * a + .17 * b, 0., 1.);
    }
    /* Seconds since the opening reached this spot; below 0 it has not. */
    float since(vec2 p, float r){ return uTau < 0. ? -1. : uTau - (distance(p, uSpot) + r * 90.) / ${SPEED}.; }`;
  /* The sheet of the finest powder, too fine to see single grains. */
  const SHEET = [`attribute vec2 a; varying vec2 vP; uniform vec2 uAll; uniform float uEdge; void main(){ vP = a * uAll - uEdge; vec2 c = a * 2. - 1.; gl_Position = vec4(c.x, -c.y, 0, 1); }`, `
    ${FOLDS} varying vec2 vP;
    void main(){
      float s = folds(vP), n = hash(floor(vP * 1.6) + 3.), m = noise(vP * .55), d = since(vP, noise(vP / 26.));
      float edge = smoothstep(-10., 17., min(vP.y, uSize.y - vP.y) + (n - .5) * 13. + (noise(vP / vec2(38., 9.)) - .5) * 13.);
      float shine = smoothstep(.5, .98, s), low = smoothstep(.42, .0, s);
      vec3 day = vec3(.872, .889, .904) + shine * vec3(.126, .11, .096) - low * vec3(.112, .098, .083), night = vec3(.40, .455, .47) + shine * vec3(.34, .33, .33) - low * vec3(.16, .15, .145);
      vec3 c = mix(day, night, uDark) + (n - .5) * .055 + (m - .5) * .04;
      float a = mix(.93, .88, uDark) * edge * (1. - smoothstep(-.03, .1, d));
      gl_FragColor = vec4(c * a, a);
    }`];
  /* The grains that can be seen. a: place (0 to 1), two chances. */
  const GRAIN = [`${FOLDS} attribute vec4 a; uniform vec2 uAll; uniform float uEdge, uDpr; varying vec4 vC;
    void main(){
      float r = a.z, k = a.w, big = step(.98, r); vec2 p = a.xy * uSize;
      p.x = mod(p.x + uT * mix(5., 17., k), uSize.x);
      float w = p.x * .021 + a.y * 5. + uT * .55; p += vec2(sin(w * 1.3 + k * 6.3), cos(w + k * 6.3)) * mix(3., 9., r);
      float s = folds(p), tw = pow(.5 + .5 * sin(uT * mix(1.1, 3.4, k) + r * 251.), 10.);
      float shade = mix(.69, 1., fract(r * 57.3)) + (s - .5) * .16, glint = tw * (.35 + 1.2 * s);
      float d = since(p, k), al = mix(.35, .85, fract(r * 91.7));
      if (d > 0.) {
        vec2 dir = p - uSpot; dir = dir / max(length(dir), 1.); float ang = (fract(r * 33.1) - .5) * 2.1, ca = cos(ang), sa = sin(ang); dir = mat2(ca, sa, -sa, ca) * dir;
        float go = (1. - exp(-2.6 * d)) / 2.6; p += dir * go * mix(90., 430., k * k + .12) + vec2(sin(d * 5. + r * 40.), cos(d * 4.3 + k * 40.)) * 15. * d; p.y -= 34. * d * d;
        al *= 1. - smoothstep(.12, mix(.55, ${LIFE}, fract(r * 17.7)), d); glint = max(glint, .75 * exp(-5. * d) * step(.5, k));
      }
      float edge = smoothstep(-14., 16., min(p.y, uSize.y - p.y) + (k - .5) * 22.); al *= d > 0. ? 1. : edge;
      vec3 day = mix(vec3(shade * .93, shade * .965, shade), vec3(1.), clamp(glint, 0., 1.)), night = mix(vec3(shade * .80, shade * .87, shade * .89), vec3(1.), clamp(glint, 0., 1.));
      vC = vec4(mix(day, night, uDark), clamp(al + glint * .5, 0., 1.) * step(.001, al));
      vec2 c = (p + uEdge) / uAll * 2. - 1.; gl_Position = vec4(c.x, -c.y, 0, 1);
      gl_PointSize = uDpr * (mix(.85, 1.5, fract(r * 13.7)) + glint * mix(.75, 2.9, big)) * (d > 0. ? 1.25 - .4 * d : 1.);
    }`, `precision mediump float; varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5), a = vC.a * smoothstep(.5, .28, d); gl_FragColor = vec4(vC.rgb * a, a); }`];

  function program([v, f]) {
    const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
    gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u, a: gl.getAttribLocation(p, 'a') };
  }
  function ready() {
    if (gl || broken) return !!gl;
    try {
      cv = document.createElement('canvas'); gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL');
      cv.addEventListener('webglcontextlost', () => { gl = null; });
      sheet = program(SHEET); grain = program(GRAIN); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const d = new Float32Array(MAX * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random();
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    } catch (e) { console.warn('Dust:', e.message); gl = null; broken = true; document.documentElement.classList.add('no-dust'); }
    return !!gl;
  }

  /* One week. The canvas is a little larger than its week, so the grains at the edge are not cut off. */
  function paint(el, now) {
    const s = el._d || (el._d = { seed: Math.random() * 40 }), host = el.parentElement; if (!host) return;
    if (!s.w) { s.w = el.offsetWidth; s.h = el.offsetHeight; } if (!s.w || !s.h) return;
    if (!s.open) { const w = el.offsetWidth, h = el.offsetHeight; if (w !== s.w || h !== s.h) { s.w = w; s.h = h; } }
    const r = el.getBoundingClientRect(); if (r.bottom < -FLY || r.top > innerHeight + FLY) { if (s.open && !s.open.back && now > s.open.t + 2500) el.remove(); return; }
    let tau = -1;
    if (s.open) {
      const run = (Math.hypot(Math.max(s.open.x, s.w - s.open.x), s.h) + 90) / SPEED, at = Math.max(0, now - s.open.t) / 1000, left = 1 - at / BACK;
      if (!s.open.back) { if (at > run + LIFE) { el.remove(); return; } tau = at; } else if (left > 0) tau = (run + .7) * left ** 1.7; else s.open = null;
    }
    const e = s.open ? FLY : EDGE, k = Math.min(2, devicePixelRatio || 1), W = s.w + 2 * e, H = s.h + 2 * e, pw = Math.round(W * k), ph = Math.round(H * k), c = el.firstElementChild;
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; c.style.cssText = `left:${-e}px;top:${-e}px;width:${W}px;height:${H}px`; }
    if (cv.width < pw) cv.width = pw; if (cv.height < ph) cv.height = ph;
    gl.viewport(0, cv.height - ph, pw, ph); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - ph, pw, ph); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const dark = document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0, t = less.matches ? 12 : (now - from) / 1000 + 12;
    const put = ({ p, u, a }, b, n, mode, count) => {
      gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, 0, 0);
      gl.uniform2f(u.uSize, s.w, s.h); gl.uniform2f(u.uAll, W, H); gl.uniform1f(u.uEdge, e); gl.uniform1f(u.uT, t); gl.uniform1f(u.uDark, dark); gl.uniform1f(u.uTau, tau); gl.uniform1f(u.uSeed, s.seed); gl.uniform2f(u.uSpot, s.open ? s.open.x : 0, s.open ? s.open.y : 0); if (u.uDpr) gl.uniform1f(u.uDpr, k); gl.drawArrays(mode, 0, count);
    };
    put(sheet, quad, 2, gl.TRIANGLE_STRIP, 4); put(grain, buf, 4, gl.POINTS, Math.min(MAX, Math.round(s.w * s.h / PER)));
    const g = c.getContext('2d'); g.clearRect(0, 0, pw, ph); g.drawImage(cv, 0, 0, pw, ph, 0, 0, pw, ph);
  }
  function tick(now) {
    raf = 0; if (!list.length || !ready()) return; from = from || now;
    [...list].forEach(el => paint(el, now)); if (!less.matches && !document.hidden) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && list.length) raf = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', wake); less.addEventListener('change', wake); addEventListener('scroll', () => { if (less.matches) wake(); }, { passive: true });

  /* The place on the dust where the pointer is, or its middle. */
  const spot = (el, e) => { const r = el.getBoundingClientRect(); return e && (e.clientX || e.clientY) ? { x: e.clientX - r.left, y: e.clientY - r.top } : { x: r.width / 2, y: r.height / 2 }; };
  const html = '<div class="dust" data-key="dust" data-live aria-hidden="true"><canvas></canvas></div>';
  /* The dust leaves the page's own bookkeeping (js/motion.js skips what is _leaving), scatters and takes itself away. */
  function scatter(el, layer, e) {
    if (less.matches || !ready()) { el.remove(); return; }
    const p = spot(el, e), r = el.getBoundingClientRect(), l = layer.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    el._leaving = true; el.classList.add('go'); el.style.cssText = `left:${r.left - l.left}px;top:${r.top - l.top}px;width:${w}px;height:${h}px`; layer.append(el);
    el._d = { ...(el._d || { seed: 1 }), w, h, open: { ...p, t: performance.now() } }; wake();
  }
  function gather(el, p) { if (less.matches || !ready()) return; el._d = { seed: Math.random() * 40, open: { ...p, t: performance.now(), back: true } }; wake(); }
  window.Dust = { html, wake, scatter, gather };
})();
