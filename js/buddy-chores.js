/* The buddies lend a hand: one leaps from its corner to the thing that was just changed, does something with it, and goes home again. A finished card that leaves the page is
   thrown away, each buddy in its own way. It only plays along: the change itself has long been made, nothing waits for it, and nothing it touches can be clicked. The sister
   product has the same (components/buddy/chores.ts there, where they also switch ads off and on): change both.
   x is in px of the window, y in the buddies' own measure above the floor, u runs from 0 to 1. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.BuddyChores = make(); })(globalThis, function () {
  const WAY = { rat: "sneak", ox: "toss", tiger: "crumple", rabbit: "vanish", dragon: "burn", snake: "crumple", horse: "kick", goat: "eat", monkey: "surf", rooster: "blow", dog: "sneak", pig: "eat" };
  /** Seconds the work itself takes. */
  const LONG = { toss: 1, crumple: 1.15, kick: .95, eat: 1.5, burn: 1.25, sneak: .4, vanish: 1.05, surf: 1.15, blow: 1.2, off: 1, on: .9 };
  /** The light on a row now: pressed again, the new one takes its place. */
  const VEILS = new WeakMap();
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);
  /** From one spot to another in a leap. */
  const leap = (a, b, u) => ({ x: a.x + (b.x - a.x) * ease(u), y: a.y + (b.y - a.y) * u + Math.max(1.1, Math.abs(b.y - a.y) * .16) * 4 * u * (1 - u) });
  /** Longer for a longer way, but it is there with the click: a hand needs about a tenth of a second from down to up. */
  const leapTime = (a, b, px, back = false) => { const d = Math.hypot(b.x - a.x, (b.y - a.y) * px); return back ? lim(.34 + d / 3600, .34, .6) : lim(.1 + d / 7000, .13, .26); };
  /** How long it stands ready for a press that does not come. */
  const READY = .8;
  function makeChore(env, o) {
    const way = WAY[o.kind], what = o.what;
    let phase = "go", t = 0, from = o.from, ghost = null, extra = null, beat = 0, gone = false, sure = false, told = false, off = false;
    let r = o.target.getBoundingClientRect();
    /* On top of the card, or beside the switch; never with its head outside the window. */
    const perch = () => ({ x: lim(what === "bin" ? r.left + r.width / 2 : r.left + r.width + 34, 52, env.wide() - 52), y: Math.max(0, Math.min(env.up(what === "bin" ? r.top + 3 : r.bottom + 4), env.top() - env.tall - .15)) });
    let here = perch(), long = leapTime(from, here, env.px());
    const next = (p) => { phase = p; t = 0; beat = 0; };
    const home = (x = here) => { from = x; long = leapTime(from, { x: env.home(), y: 0 }, env.px(), true); next("back"); };
    /* Once at u. */
    const once = (u, at, f) => { const k = Math.round(at * 1000); if (u >= at && beat < k) {
      beat = k;
      f();
    } };
    const put = (x, y, turn, s, more = {}) => {
      if (!ghost)
        return;
      const e = ghost.style;
      e.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${(s * (more.sx ?? 1)).toFixed(3)},${s.toFixed(3)})`;
      e.opacity = String(more.o ?? 1);
      e.filter = more.f ?? "";
      if (more.round !== undefined)
        e.borderRadius = more.round + "px";
    };
    const drop = () => { ghost?.remove(); ghost = null; };
    /** Without the buddy: up and away. */
    const fling = () => { const e = ghost; ghost = null; if (!e)
      return; e.style.setProperty("--fx", (r.left + r.width / 2 > env.wide() / 2 ? 1 : -1) * 420 + "px"); e.classList.add("bd-fling"); setTimeout(() => e.remove(), 420); };
    /* ---------- getting rid of a card ---------- */
    function bin(u, s, g, at) {
      const side = here.x > env.wide() / 2 ? 1 : -1, out = (side > 0 ? env.wide() - r.left : r.right) + 80, high = r.height / 2 + 62;
      if (way === "crumple") {
        const k = lim(u / .5), f = lim((u - .58) / .42);
        if (u < .58) {
          put(Math.sin(s * 60) * 3 * k, -high * .5 * k, Math.sin(s * 44) * 22 * k, 1 - .8 * ease(k), { sx: 1 - .45 * k, round: 14 + 60 * k });
          g.armL = g.armR = 1.7 + Math.sin(s * 40) * .5;
          g.lean += .15;
          return { face: "strain" };
        }
        once(u, .58, env.puff);
        put(side * out * f, -high * .5 - 90 * 4 * f * (1 - f) * .4, side * 900 * f, .2, { sx: .55, round: 74, o: 1 - lim((f - .8) / .2) });
        g.yaw = side * .9;
        g.swL = 1.6;
        g.armL = .6;
        g.lean += .2;
        return { face: "proud" };
      }
      if (way === "kick") {
        const f = lim((u - .38) / .62);
        g.yaw = -side * .5;
        if (u < .38) {
          const k = u / .38;
          g.lean -= .3 * k;
          g.legR = -1.2 * k;
          g.armL = g.armR = 1.6 * k;
          put(0, 0, Math.sin(s * 50) * 1.5, 1);
          return { face: "strain" };
        }
        once(u, .38, env.puff);
        g.legR = 1.6 * (1 - f);
        g.lean += .1;
        g.armL = g.armR = 2;
        put(side * out * f, -260 * 4 * f * (1 - f * .75) * .6, side * 760 * f, 1 - .45 * f, { o: 1 - lim((f - .8) / .2) });
        return { face: "excited" };
      }
      if (way === "eat") {
        const n = Math.min(3, Math.floor(u * 4)), left = [1, .66, .36, 0][n], k = lim(u / .22);
        [.25, .5, .75].forEach((q) => once(u, q, env.crumb));
        put(0, -(r.height / 2 + 46) * k, Math.sin(s * 26) * 3, Math.max(.01, .62 * left + .38 * (1 - k)), { round: 14 + n * 10, o: left ? 1 : 0 });
        g.arc = u > .8 ? 1 : 0;
        g.armL = g.armR = 1.95;
        g.mo = .25 + .6 * Math.abs(Math.sin(s * 13));
        g.mw = .75;
        g.blush = 1;
        return { face: "happy" };
      }
      if (way === "burn") {
        const k = lim((u - .2) / .8);
        if (u > .2 && u < .8 && Math.random() < .6)
          env.spark(r.left + Math.random() * r.width, r.top + r.height * (1 - k * .8), ["#FF9E45", "#FFC27A", "#E5622D"][Math.floor(Math.random() * 3)]);
        put(0, 0, 0, 1, { o: 1 - k ** 1.6, f: `sepia(${lim(k * 1.6)}) saturate(${1 + 3 * k}) hue-rotate(${-18 * k}deg) brightness(${1 + .5 * Math.sin(k * 3.14) - .5 * k})` });
        if (ghost)
          ghost.style.clipPath = `inset(0 0 ${(k * 100).toFixed(1)}% 0)`;
        g.lean += .34 * Math.sin(lim(u * 1.4) * 3.14);
        g.mo = u > .12 && u < .8 ? 1 : 0;
        g.mw = .5;
        g.armL = g.armR = .2;
        g.fix = u > .85 ? 1 : 0;
        return { face: "stern" };
      }
      if (way === "vanish") {
        const k = lim(u / .8);
        if (u > .5 && u < .85 && Math.random() < .5)
          env.spark(r.left + r.width / 2 + (Math.random() - .5) * 70, r.top - 40 + (Math.random() - .5) * 60, ["#F2C96B", "#F6A5C0", "#8DB8F7"][Math.floor(Math.random() * 3)]);
        put(0, -high * ease(k) * .9, 0, Math.max(.01, 1 - ease(lim((k - .3) / .7))), { sx: Math.cos(k * 15) });
        g.armL = g.armR = u < .8 ? 2.2 + Math.sin(s * 9) * .2 : 1.2;
        if (u > .82) {
          g.yaw = Math.sin(s * 8) * .6;
          return { face: "blank" };
        }
        return { face: "excited" };
      }
      if (way === "surf") {
        /* Always to the right: that is where it lives, so it comes back on foot. */
        const k = lim((u - .15) / .85), y = -70 * Math.sin(k * 4.4), X = (env.wide() - r.left + 140) * k * k;
        put(X, y, -12 * Math.sin(k * 6.28), 1);
        g.yaw = .9;
        g.armL = 1.9;
        g.armR = 1.1 + Math.sin(s * 8) * .3;
        g.lean -= .14;
        g.tip += Math.sin(s * 7) * .1;
        return { face: "proud", at: { x: at.x + X, y: at.y - y / env.px() } };
      }
      if (way === "blow") {
        const k = lim((u - .3) / .7);
        if (u < .3) {
          g.lean -= .5 * u / .3;
          g.sq += .12 * u / .3;
          g.mo = 0;
          put(0, 0, 0, 1);
          return { face: "strain" };
        }
        once(u, .3, env.puff);
        once(u, .5, env.puff);
        g.mo = 1;
        g.mw = .8;
        g.lean += .28;
        g.armL = g.armR = 1.5 + Math.sin(s * 40) * .4;
        g.yaw = side * .5;
        put(side * out * k, -130 * k + Math.sin(k * 11) * 34, Math.sin(k * 9) * 38, 1 - .3 * k, { o: 1 - lim((k - .7) / .3) });
        return { face: "angry" };
      }
      /* toss, and the first half of sneaking it away */
      const k = lim(u / (way === "sneak" ? 1 : .42)), f = lim((u - .5) / .5);
      g.armL = g.armR = 2.75;
      if (way === "sneak" || u < .5) {
        put(0, -high * 1.55 * ease(k), Math.sin(s * 9) * 3, 1 - .22 * k);
        return { face: way === "sneak" ? "wink" : "strain" };
      }
      once(u, .5, env.puff);
      g.armL = g.armR = 2.75 - 1.6 * f;
      g.lean += .3 * (1 - f);
      put(side * out * f, -high * 1.55 - 120 * 4 * f * (1 - f) * .5, side * 620 * f, .78 - .3 * f, { o: 1 - lim((f - .8) / .2) });
      return { face: "happy" };
    }
    /* ---------- putting to sleep, waking up ---------- */
    /** The row the switch belongs to, as far as it can be seen. */
    function veil() {
      const row = (o.target.closest("tr,[data-row]") ?? o.target), b = row.getBoundingClientRect();
      let l = Math.max(0, b.left), w = Math.min(env.wide(), b.right);
      for (let p = row.parentElement; p; p = p.parentElement)
        if (p.scrollWidth > p.clientWidth + 2 && getComputedStyle(p).overflowX !== "visible") {
          const q = p.getBoundingClientRect();
          l = Math.max(l, q.left);
          w = Math.min(w, q.right);
          break;
        }
      VEILS.get(row)?.remove();
      const e = document.createElement("div");
      VEILS.set(row, e);
      e.className = `bd-veil ${what}`;
      e.setAttribute("aria-hidden", "true");
      e.style.cssText = `left:${l}px;top:${b.top}px;width:${Math.max(0, w - l)}px;height:${b.height}px;--at:${Math.round(r.left + r.width / 2 - l)}px`;
      e.append(document.createElement("i"));
      document.body.append(e);
      return e;
    }
    function light(u, s, g) {
      once(u, .02, env.puff);
      if (what === "off") {
        /* It presses the switch, yawns, and is nearly asleep itself. */
        if (u < .16) {
          g.lean += .4;
          g.yaw = -.7;
          g.armL = 1.9;
          g.swL = 1.2;
          return { face: "calm" };
        }
        if (u < .6) {
          const k = Math.sin((u - .16) / .44 * 3.14);
          g.armL = g.armR = .3 + 2.5 * k;
          g.sq += .08 * k;
          g.mo = .9 * k;
          g.mw = .5;
          g.lid = .9 * k;
          g.arc = 0;
          return { face: "sleepy" };
        }
        g.lid = 1;
        g.lean += .2 + .05 * Math.sin(s * 3);
        return { face: "sleepy" };
      }
      if (u < .16) {
        g.lean += .4;
        g.yaw = -.7;
        g.armL = 1.9;
        g.swL = 1.2;
        return { face: "excited" };
      }
      if (Math.random() < .3)
        env.spark(r.right + Math.random() * 120, r.top + Math.random() * r.height, ["#F2C96B", "#FFE2A0", "#F7B07A"][Math.floor(Math.random() * 3)]);
      const k = Math.abs(Math.sin(s * 9));
      g.armL = g.armR = 2.6 + Math.sin(s * 17) * .25;
      g.sq += .06 * k;
      g.lift = .3 * k;
      return { face: "excited" };
    }
    const press = () => { if (sure)
      return; sure = true; if (what !== "bin")
      extra = veil(); };
    if (o.sure !== false)
      press();
    return {
      what, way, target: o.target, sure: press, isSure: () => sure,
      free: () => phase === "back" || (phase === "work" && t > .18),
      release() { gone = off = true; fling(); const e = extra; extra = null; if (e)
        setTimeout(() => e.remove(), 1200); },
      take(copy, rect) {
        if (gone && !off) {
          copy.remove();
          return;
        }
        r = rect;
        ghost = copy;
        copy.classList.add("bd-card");
        copy.setAttribute("aria-hidden", "true");
        Object.assign(copy.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
        document.body.append(copy);
        if (off)
          fling();
        else if (phase === "wait")
          next("work");
      },
      leave() { drop(); if (phase !== "back")
        home(); },
      stop() { gone = true; drop(); extra?.remove(); extra = null; },
      step(dt, g) {
        t += dt;
        let face = "excited", at = here, spin = 0;
        if (phase === "go") {
          if (!ghost && o.target.isConnected) {
            r = o.target.getBoundingClientRect();
          }
          here = perch();
          const u = lim(t / long);
          at = leap(from, here, u);
          g.armL = g.armR = 2.3;
          g.legL = .6;
          g.legR = -.5;
          g.yaw = Math.sign(here.x - from.x) * .8;
          g.lean += .2 * Math.cos(u * 3.14);
          if (u >= 1) {
            env.land();
            next("wait");
          }
        }
        else if (phase === "wait") {
          if (o.target.isConnected) {
            r = o.target.getBoundingClientRect();
            here = perch();
            at = here;
          }
          g.armL = g.armR = 1.4 + Math.sin(t * 22) * .2;
          g.lean += .1;
          face = what === "off" ? "calm" : "proud";
          if (sure && !told) {
            told = true;
            o.there?.();
          }
          if (sure && (ghost || what !== "bin")) {
            if (phase === "wait")
              next("work");
          }
          else if (t > (sure ? 1.6 : READY))
            home();
        }
        else if (phase === "work") {
          const u = lim(t / LONG[what === "bin" ? way : what]);
          if (what === "bin") {
            const m = bin(u, t, g, here);
            face = m.face;
            spin = m.spin ?? 0;
            if (m.at)
              at = m.at;
          }
          else {
            face = light(u, t, g).face;
            at = { x: here.x, y: here.y + (g.lift || 0) };
            delete g.lift;
          }
          if (u >= 1) {
            if (what === "bin" && way === "surf") {
              drop();
              gone = true;
              return { x: env.wide() + 80, y: 0, face: "happy", done: true, spin: 0 };
            }
            if (way !== "sneak" || what !== "bin")
              drop();
            home(at);
          }
        }
        else {
          const to = { x: env.home(), y: 0 }, u = lim(t / long);
          at = leap(from, to, u);
          g.armL = g.armR = way === "sneak" && what === "bin" ? 2.75 : 1.8;
          g.legL = -.4;
          g.legR = .5;
          face = "happy";
          if (ghost) {
            put(at.x - (r.left + r.width / 2), -(r.height / 2 + 62) * 1.55 + (from.y - at.y) * env.px(), Math.sin(t * 14) * 5, .78 - .4 * u, { o: 1 - lim((u - .75) / .25) });
          }
          if (u >= 1) {
            gone = true;
            drop();
            extra?.remove();
            extra = null;
            env.land();
            return { x: to.x, y: 0, face, done: true, spin: 0 };
          }
        }
        return { x: at.x, y: Math.max(0, at.y), face, done: false, spin };
      },
    };
  }

  return { WAY, LONG, leap, leapTime, makeChore };
});
