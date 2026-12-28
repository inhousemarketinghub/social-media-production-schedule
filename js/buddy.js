/* Working Buddy: up to three little ones at the bottom right. They walk about, watch what happens to the schedule and react to it
   with a face, a movement and a line of text, make jokes, and look after the person. What was finished brings them a snack. Bodies: buddy-bodies.js,
   words: buddy-lines.js and buddy-moods.js, what they put on: buddy-wear.js, what they react to and when they remind: buddy-rules.js, snacks: food-rules.js and buddy-food.js. Who was chosen is part of My view (look.js). Loaded last. */
window.Buddy = (function () {
  const B = window.BuddyBodies, L = window.BuddyLines, BM = window.BuddyMoods, BR = window.BuddyRules, TAU = Math.PI * 2, MAX = BR.MAX;
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), any = l => l[Math.floor(Math.random() * l.length)], between = (a, b) => a + Math.random() * (b - a), ease = u => u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
  /* set: what this person chose. away: who was sent home for a while. mem: what they remember to know when it is time for a break.
     The last two stay on this device, and are nobody else's: me says whose they are. */
  let set = BR.clean(null), away = [], mem = BR.arrive(null, Date.now()), me = null, kept = 0; const DAY = 'sm-buddy', same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const store = () => { kept = Date.now(); try { localStorage.setItem(DAY, JSON.stringify({ me, away, mem })); } catch (e) { /* private mode */ } };
  function recall() { let o = null; try { o = JSON.parse(localStorage.getItem(DAY) || 'null'); } catch (e) { /* a broken copy is no copy */ } if (!o || o.me !== me) o = {}; away = Array.isArray(o.away) ? o.away.filter(k => BR.KINDS.includes(k)) : []; mem = BR.arrive(o.mem, Date.now()); }
  /* Everyone has a name of its own, until somebody gives it another one. */
  const given = k => `${L[k].name} ${L[k].en}`, called = k => set.names[k] || given(k);
  /* What they say comes in two languages (buddy-lines.js): the person chooses which. */
  const tongue = () => BR.speaks(set), lines = k => tongue() === 'en' ? L[k].english : L[k];

  /* ---------- faces ---------- */
  const FACE = {
    strain: { lid: .45, low: .4, brow: .4, mc: -.2, grit: 1, mw: .8, blush: 1, focus: 1 },
    calm: {}, happy: { arc: 1, mc: 1, mo: .55, mw: .9, blush: 1, browY: .04 }, excited: { lid: -.2, low: .1, mc: .9, mo: 1, mw: .92, blush: .9, browY: .09, brow: -.15, focus: .6 }, proud: { lid: .3, low: .3, mc: .9, mo: .36, mw: .7, blush: .4, lean: -.12, focus: 1 },
    sad: { lid: .4, brow: -.8, mc: -1, mw: .55, armL: .06, armR: .06, sq: -.05, focus: 1 }, angry: { lid: .24, brow: .5, mc: -.6, grit: 1, mw: .88, blush: .9, armL: 1, armR: 1, focus: 1 }, surprised: { lid: -.2, mc: 0, mo: .95, mw: .42, browY: .13, brow: -.25, armL: .95, armR: .95, focus: 1, off: 1 },
    cute: { arc: 1, mc: .8, mo: .34, mw: .62, blush: 1, tip: .12 }, wink: { wink: 1, mc: .9, mo: .35, mw: .8, blush: .7, tip: -.12, focus: 1 }, sleepy: { lid: 1, low: .5, mc: .1, mo: .18, mw: .35, tip: .1, lean: .1, armL: .1, armR: .1 },
    /* The proper ones keep their face, more or less. */
    stern: { lid: .3, brow: .12, mc: .35, mw: .7, blush: .3, focus: 1 }, blank: { lid: .3, mc: 0, mo: .3, mw: .28, brow: -.3, browY: .05 },
  };
  /* ---------- movements ----------
     d: seconds. at(b): once at the start. run(b, s, u, g): s seconds in, u from 0 to 1, g is the pose to change. */
  const jump = (b, v) => { if (b.y <= .001) { b.vy = v; b.vsq += v * .5; } }, MOVE = {
    hop: { d: .62, at: b => jump(b, 5.4) }, nod: { d: .8, run: (b, s, u, g) => { g.lean += Math.max(0, Math.sin(s * 14)) * .22; } },
    cheer: { d: 1.9, run: (b, s, u, g) => { g.armL = 2.7 + Math.sin(s * 17) * .3; g.armR = 2.7 - Math.sin(s * 17) * .3; if (u < .8) jump(b, 5); } },
    spin: { d: .8, at: b => jump(b, 6.6), run: (b, s, u, g) => { b.spin = ease(u) * TAU; g.armL = g.armR = 1.5; } }, flip: { d: .84, at: b => jump(b, 8.4), run: (b, s, u, g) => { b.flip = -ease(lim(u * 1.06)) * TAU; g.armL = g.armR = .9; g.legL = g.legR = .7; } },
    dance: { d: 2.7, run: (b, s, u, g) => { const k = Math.sin(s * 9); g.tip += k * .2; g.yaw = k * .35; g.armL = 1.5 + k; g.armR = 1.5 - k; g.legL = Math.max(0, k) * .6; g.legR = Math.max(0, -k) * .6; b.lift = Math.abs(k) * .14; } },
    stomp: { d: 2, run: (b, s, u, g) => { const k = Math.sin(s * 15); g.legL = Math.max(0, k) * 1.1; g.legR = Math.max(0, -k) * 1.1; g.tip += k * .1; g.armL = 1.1 + k * .3; g.armR = 1.1 - k * .3; if (Math.sign(k) !== b.beat) { b.beat = Math.sign(k); b.vsq -= 1.5; puff(b); } } },
    slump: { d: 3, run: (b, s, u, g) => { g.lean += .2 * lim(s * 3); g.sq -= .05; g.yaw = Math.sin(s * 2.2) * .2; if (s > b.drip) { b.drip = s + .55; tear(b); } } },
    shake: { d: .8, run: (b, s, u, g) => { g.yaw = Math.sin(s * 22) * .45 * (1 - u); } }, wave: { d: 1.9, run: (b, s, u, g) => { g.armR = 2.5 + Math.sin(s * 13) * .4; g.tip -= .09; } }, stretch: { d: 1.8, run: (b, s, u, g) => { const k = Math.sin(u * Math.PI); g.armL = g.armR = .3 + 2.6 * k; g.sq += .09 * k; g.lean -= .1 * k; } },
    photo: { d: 1.3, run: (b, s, u, g) => { g.armL = g.armR = 1.1; g.swL = g.swR = 1.1; if (u > .45 && !b.shot) { b.shot = true; b.flash = 1; b.vsq -= 1.2; } } }, sniff: { d: 1.5, run: (b, s, u, g) => { g.sniff = 1; g.lean += .18; g.yaw = Math.sin(s * 3) * .5; } }, giggle: { d: 1.1, run: (b, s, u, g) => { g.tip += Math.sin(s * 26) * .1; g.sq += Math.sin(s * 26) * .03; g.armL = g.armR = .7; } },
    peek: { d: 2.4, run: (b, s, u, g) => { g.yaw = u < .2 || u > .85 ? 0 : 2.7 + (u > .5 && u < .72 ? -.9 : 0); } }, dash: { d: 9, at: b => { b.path = [Math.max(60, home(b) - (P.phone ? 200 : 300)), home(b)]; b.fast = true; }, run: (b, s, u, g) => { if (!b.path.length && b.tx === null) b.move = null; } },
    /* the slow ones need a moment */
    huh: { d: 1.35, run: (b, s, u, g) => { Object.assign(g, FACE.blank, { arc: 0, blush: 0, tip: .2 * Math.sin(Math.min(1, s * 3) * 1.57), yaw: s > .7 ? -.45 : .3 }); g.armL = .3; g.armR = s > .3 ? 2.75 + Math.sin(s * 16) * .12 : .3; } },
    /* the fierce ones fight the air */
    punch: { d: 1.5, run: (b, s, u, g) => { const k = Math.sin(s * 16); g.swL = 1.5 * Math.max(0, k); g.swR = 1.5 * Math.max(0, -k); g.armL = g.armR = .5; g.yaw = k * .4; g.lean += .12; b.lift = Math.abs(Math.sin(s * 8)) * .1; } },
    rage: { d: 2.5, run: (b, s, u, g) => { g.armL = g.armR = 1.3 + Math.sin(s * 30) * .25; g.yaw = Math.sin(s * 34) * .1; g.sq += .05 * Math.sin(s * 28); if (u < .85) jump(b, 3.6); if (s > b.drip) { b.drip = s + .34; b.vsq -= 1; puff(b); } } },
    /* an act */
    bow: { d: 1.5, run: (b, s, u, g) => { const k = Math.sin(u * Math.PI); g.lean += .62 * k; g.swL = -.5 * k; g.armR = .3 + 1.5 * k; g.armL = .3 + 1.5 * k; } }, wiggle: { d: 1.7, run: (b, s, u, g) => { g.yaw = Math.PI; g.tip += Math.sin(s * 15) * .24; g.armL = g.armR = 1.9; } }, fright: { d: 1.4, at: b => jump(b, 6), run: (b, s, u, g) => { g.off = 1; g.armL = 2.6 + Math.sin(s * 34) * .2; g.armR = 2.6 - Math.sin(s * 34) * .2; } },
    /* the sugar has to go somewhere */
    zoom: { d: 2.2, at: b => { const h = home(b); b.path = [h - 120, h + 34, h - 90, h]; b.fast = true; }, run: (b, s, u, g) => { if (!b.path.length && b.tx === null && s > .4) b.move = null; } }, buzz: { d: 1.5, run: (b, s, u, g) => { g.yaw = Math.sin(s * 40) * .16; g.tip += Math.sin(s * 33) * .09; g.armL = 2.4 + Math.sin(s * 29) * .5; g.armR = 2.4 - Math.sin(s * 29) * .5; if (u < .8) jump(b, 2.9); } }, twirl: { d: 1.1, at: b => jump(b, 5.6), run: (b, s, u, g) => { b.spin = ease(u) * TAU * 2; g.armL = g.armR = 1.6; } },
    /* the dragon: one nod, glasses straight, and then nobody looks */
    approve: { d: 1.9, run: (b, s, u, g) => { g.lean += Math.max(0, Math.sin(s * 5)) * .26 * (u < .7 ? 1 : 0); g.armL = .08; g.armR = u > .62 ? 2.3 : .08; g.swR = u > .62 ? .9 : 0; g.fix = u > .72 ? 1 : 0; } }, secret: { d: 3.4, run: (b, s, u, g) => { const k = Math.sin(s * 10); Object.assign(g, FACE.happy); g.tip += k * .3; g.yaw = Math.sin(s * 5) * .7; g.armL = 1.6 + k * 1.1; g.armR = 1.6 - k * 1.1; g.legL = Math.max(0, k) * .9; g.legR = Math.max(0, -k) * .9; b.lift = Math.abs(k) * .22; g.sq += Math.abs(k) * .08; } }, ahem: { d: 1.2, run: (b, s, u, g) => { Object.assign(g, FACE.calm); g.arc = 0; g.lx = u < .5 ? -1 : 1; g.armL = .08; g.armR = 2.2; g.swR = 1; g.fix = 1; } },
    /* the nine others, each with a habit */
    nibble: { d: 1.4, run: (b, s, u, g) => { const k = Math.sin(s * 34); g.armL = g.armR = 1.95; g.lean += .06 + k * .035; g.mo = .3 + k * .22; g.mw = .4; g.arc = 0; } },
    sway: { d: 3, run: (b, s, u, g) => { const k = Math.sin(s * 2.1 * 1.5); g.tip += k * .2; g.sq += Math.abs(k) * .03; g.mo = .18 + .14 * Math.sin(s * 7); g.armL = .5 + k * .3; g.armR = .5 - k * .3; } },
    slither: { d: 2.3, run: (b, s, u, g) => { const k = s * 6.4; g.tip += Math.sin(k) * .26; g.yaw = Math.cos(k) * .6; g.sq += Math.sin(k * 2) * .05; g.armL = .7 + Math.sin(k) * .6; g.armR = .7 - Math.sin(k) * .6; } },
    gallop: { d: 1.8, run: (b, s, u, g) => { const k = Math.sin(s * 24); g.legL = k * 1.2; g.legR = -k * 1.2; g.swL = -k * 1.1; g.swR = k * 1.1; g.lean += .16; g.yaw = -.7; b.lift = Math.abs(Math.cos(s * 24)) * .2; } },
    doze: { d: 3.2, run: (b, s, u, g) => { if (u < .68) { Object.assign(g, { arc: 0, lid: 1, mo: .14, mw: .34, armL: .1, armR: .1 }); g.lean += .34 * ease(u / .68); } else { if (!b.shot) { b.shot = true; jump(b, 3.6); } Object.assign(g, { arc: 0, lid: -.2, mo: .7, mw: .4, browY: .1, armL: 1, armR: 1 }); } } },
    swagger: { d: 2.4, run: (b, s, u, g) => { const n = Math.floor(u * 3); if (n !== b.beat) { b.beat = n; b.vsq -= 1.4; } g.yaw = [-.6, .6, 0][n] || 0; g.tip += [.16, -.16, 0][n] || 0; g.armL = [.9, 2.3, 2.4][n]; g.armR = [2.3, .9, 2.4][n]; g.lean -= .1; } },
    crow: { d: 2, run: (b, s, u, g) => { if (u < .24) { g.lean += .4 * u / .24; g.sq -= .08; g.mo = 0; } else { const k = Math.sin(s * 42); g.arc = 0; g.lean -= .3; g.sq += .1; g.mo = 1; g.mw = .8; g.grit = 0; g.lid = .5; g.armL = g.armR = 1.5 + k * .5; g.yaw = k * .06; if (s > b.drip) { b.drip = s + .5; puff(b); } } } },
    wag: { d: 1.7, run: (b, s, u, g) => { g.wag = 1; g.yaw = Math.sin(s * 21) * .2; g.tip += Math.sin(s * 10.5) * .07; g.armL = g.armR = 1.5 + Math.sin(s * 21) * .3; if (u < .8) jump(b, 2.7); } },
    roll: { d: 1.15, at: b => jump(b, 5.2), run: (b, s, u, g) => { b.roll = -ease(u) * TAU; g.armL = g.armR = 1.2; g.legL = g.legR = .5; } },
    /* looking after somebody: it always does the thing itself, first */
    sip: { d: 4.4, run: (b, s, u, g) => { const k = lim(Math.sin(lim(u * 1.15 - .1) * Math.PI) * 2.2); g.cup = u < .94 ? 1 : 0; g.armR = 2.05; g.armL = .4; g.sip = k; g.tip += .1 * k; g.lean -= .1 * k; if (k > .6) { g.arc = 1; g.mw = .3; g.mo = .3 + .12 * Math.sin(s * 11); g.sq += .018 * Math.sin(s * 11); } } },
    munch: { d: 4.4, run: (b, s, u, g) => { g.bowl = u < .94 ? 1 : 0; g.armR = 1.95; g.armL = 1.2 + Math.max(0, Math.sin(s * 6)) * .8; g.arc = 1; g.mw = .5; g.mo = .2 + .2 * Math.abs(Math.sin(s * 9)); g.lean += .06 * Math.sin(s * 6); } },
    march: { d: 9, at: b => { const h = home(b); b.path = [h - (P.phone ? 50 : 80), h]; b.fast = false; }, run: (b, s, u, g) => { if (!b.path.length && b.tx === null && s > .4) b.move = null; } },
    gaze: { d: 6, run: (b, s, u, g) => { g.arc = 0; g.yaw = -.85; g.lx = -1; g.ly = .8; g.armR = .3; g.armL = 2.05; g.lean -= .06; g.mo = .2; g.mw = .4; } },
    wrist: { d: 3, run: (b, s, u, g) => { const k = Math.sin(s * 15); g.armL = 1.25 + k * .4; g.armR = 1.25 + k * .4; g.swL = 1 + Math.cos(s * 15) * .5; g.swR = 1 + Math.cos(s * 15) * .5; } },
    breathe: { d: 24, run: (b, s, u, g) => { const k = .5 - .5 * Math.cos(s / 8 * TAU); g.arc = 0; g.lid = 1; g.sq += .1 * k - .03; g.armL = g.armR = .2 + 1.5 * k; g.lean -= .07 * k; g.mw = .3; g.mo = k > .5 ? .05 : .32; } },
    eat: { d: 1.85, run: (b, s, u, g) => { const k = Math.sin(s * 17); g.arc = 1; g.armL = g.armR = 1.95; g.mo = .2 + .34 * Math.abs(k); g.mw = .52; g.blush = 1; g.lean += .04 + k * .03; g.sq += k * .022; g.yaw = .001; } },
    look: { d: 1.8, run: (b, s, u, g) => { g.yaw = Math.sin(u * TAU) * .7; } },
    /* angry, and dancing it off. Each one is a whole phrase built around the moves its dance is known for, copied from the videos count by count (from moving pictures: a still does not show a shake):
       pop = low, one elbow up, the other hand points straight at the floor between the feet, and the feet snap open, shut, open, shut; an arm is flung out as it turns side on, chops down past the face
       twice, lies flat in front of the chest, palm down, and sinks slowly while the chest shakes, fast, all the way; three pumps at the belt; round to the front, arms flung wide, and there it stands.
       flick = one arm stays open to the side, its hand hanging; the other hand goes dot, dot, dot along it, from the wrist over the middle to its own shoulder, and rests there while the hips bounce; both
       scoop low past the knees and the same goes to the other side; then both arms are thrown up and open. swing = one arm flung high and the other low, then a deep lean with a hand
       shaking at the forehead and one at the belly, and high knees. fan = the joke among them ("so fond of you, and you smell"): both hands on the heart, a curious sniff, it starts back; then one hand lies
       flat over nose and mouth and the other fans the air away beside it, three times a side, eyes laughing, while it steps left and right: over on one beat, down into the knees on the next; and at the end it shoos you off. A hand's place is [out, up, front, elbow out, elbow up], see `reach` in the bodies. A beat is .4 s. No music: they dance in somebody's office. */
    pop: { d: 8.8, run: (b, s, u, g) => {
      const n = Math.floor(s / .4 + 1e-6), f = s / .4 - n, pump = Math.sin(Math.min(1, f * 1.5) * Math.PI), snap = lim(f * 3.2), side = () => { g.yaw = -1.25; g.face = .72; place(g, 'L', [.6, .3, -.05, .1]); };
      if (n !== b.beat) { b.beat = n; b.vsq -= n > 16 ? 1.3 : .25; if (n === 0 || n === 4 || n === 12 || n === 20) { puff(b); vein(b); } }
      g.lid = .3;
      if (s < 3.2) { const open = n % 2 === 0, k = open ? snap : 1 - snap; g.feet = -.6 + 2.1 * k; g.wideL = g.wideR = .15 + .45 * k; g.sq += -.03 - .06 * k; b.lift = .05 * Math.sin(lim(f * 2.4) * Math.PI); place(g, 'R', [-.04, .34, .86, .2]); g.ptR = 1; place(g, 'L', [1.02, .74 + .08 * k, .1, .5, -1.5]); g.lean -= .12; g.ly = -.6; g.yaw = .1; g.tip += .08; g.hip = .04 * (open ? 1 : -1); }
      else if (s < 4) { const k = lim((s - 3.2) / .3), t = lim((s - 3.6) / .3); place(g, 'R', [1.42 - 1.1 * t, 1.12 + .5 * t, .35 + .5 * t, .1]); place(g, 'L', [.9 - .3 * t, .8 - .5 * t, .1 - .15 * t, .4 * (1 - t), -1 + t]); g.legL = 1.7 * Math.sin(k * Math.PI); b.lift = .1 * Math.sin(k * Math.PI); g.yaw = .3 - 1.55 * t; g.face = .72 * t; g.tip -= .16 * (1 - t); b.side = .06 * k * (1 - t); }
      else if (s < 4.8) { const h = Math.abs(Math.cos(f * Math.PI)); side(); place(g, 'R', [-.02 - .1 * (1 - h), 1.02 + 1.05 * h, .85 + .15 * (1 - h), .35 + .4 * (1 - h), .3]); g.lean -= .1 * h; g.sq += .07 * h; }
      else if (s < 6.8) { const k = (s - 4.8) / 2, low = lim(k * 1.5), shake = Math.sin(s * Math.PI * 2 * 5); side(); place(g, 'R', [-.12, 1.02 - .66 * low + .02 * shake, 1.02 + .05 * shake, .75, .6]); g.chest = .3 + 1.25 * shake; g.lean += .06 - .2 * low; g.sq += -.03 * low; g.hip = .05 - .2 * low; b.side = .05 * low; g.tip += .05; }
      else if (s < 8) { const q = n - 17, r = q % 2 === 0; side(); place(g, 'R', [-.12, .4 + .4 * pump, .98, .75, .6]); g.chest = .6 - .75 * pump; g.lean += -.16 + .16 * pump; g.hip = r ? -.16 + .08 * pump : .14 - .08 * pump; b.side = .05 - .06 * (q + f); g[r ? 'legR' : 'legL'] = 1 * pump; g.sq += .06 * pump; g.tip += r ? .1 : .02; }
      else { const k = lim((s - 8) / .22), hit = Math.exp(-(s - 8.2) * 7) * (s > 8.2 ? 1 : 0); g.yaw = -1.25 * (1 - k); g.face = .72 * (1 - k) ; place(g, 'R', [-.12 + 1.52 * k, .4 + .34 * k, .98 - .7 * k, .75 - .7 * k]); place(g, 'L', [.6 + .8 * k, .3 + .44 * k, -.05 + .33 * k, .1]); g.feet = 1.15 * k; g.wideL = g.wideR = .5 * k; g.chest = .75 * k + .2 * hit; g.lean -= .14 * k; g.sq += -.1 * k + .08 * hit + .01 * Math.sin(s * 9); g.tip -= .08 * k; }
    } },
    flick: { d: 8.2, run: (b, s, u, g) => {
      const n = Math.floor(s / .4 + 1e-6), mixed = (p, q, k) => p.map((v, i) => v + (q[i] - v) * lim(k));
      if (n !== b.beat) { b.beat = n; b.vsq -= 1; if (n === 1 || n === 10 || n === 18) { puff(b); vein(b); } }
      const two = s >= 3.6, t = two ? s - 3.6 : s, o = two ? 'R' : 'L', w = two ? 'L' : 'R', m = two ? -1 : 1, along = lim((t - .4) / 1.1), open = [1.42, 1.3 - .4 * along, .3, .05, -.9];
      const DOTS = [[-.35, 1.75, 1, .3], [-1, 1.12, .95, .2], [-.3, 1, 1.2, .35], [.6, 1.14, .92, .85]];
      if (s >= 6.4) { const k = (s - 6.4) / .45, up = lim((s - 6.85) / .28), sway = Math.sin((s - 7.1) * Math.PI / .4) * (s > 7.1 ? 1 : 0); const low = mixed([.6, 1, .92, .5], [.1, .36, 1.05, .3], k), high = [1.2, 1.98, .35, .12]; place(g, 'L', mixed(low, high, up)); place(g, 'R', mixed(low, high, up)); g.lean += .34 * Math.sin(lim((s - 6.4) / .7) * Math.PI) - .12 * up; g.sq += -.14 * lim(k) * (1 - up) + .04 * up; g.feet = 1.1 * up; g.wideL = g.wideR = .5 * up; b.lift = .12 * Math.sin(up * Math.PI); g.chest = .35 * up; g.hip = .2 * sway; g.tip += -.08 * sway; b.side = -.1 * (1 - up); return; }
      if (t < 2.8) { const j = Math.min(3, Math.floor(t / .5 + 1e-6)), f = t / .5 - j, go = lim(f / .42), hop = Math.sin(go * Math.PI), tap = f > .42 && f < .72 && j < 3 ? Math.sin((f - .42) / .3 * Math.PI) : 0; const at = j < 3 ? mixed(DOTS[j], DOTS[j + 1], go) : DOTS[3].slice();
        if (j < 3) { at[1] += .5 * hop * (j ? 1 : 0) - .1 * tap; at[2] += .2 * hop; } const beat = Math.sin(t * Math.PI / .4), rest = t > 1.6 ? 1 : 0;
        place(g, o, open); place(g, w, at); g.yaw = m * (-.3 + .22 * along); g.face = m * (-.22 + .3 * along); g.tip += m * (.24 - .42 * along); b.side = m * (-.2 + .32 * along); g.feet = .8; g[two ? 'wideR' : 'wideL'] = .7; g.sq += -.05 - .06 * along - .05 * tap; g.hip = m * (-.1 + .24 * along + .13 * rest * beat); g[two ? 'legR' : 'legL'] = .55 * rest * Math.max(0, beat); g.sq -= .05 * rest * Math.abs(beat); }
      else { const k = (t - 2.8) / .8, dip = Math.sin(k * Math.PI); place(g, o, [.7 - 1.35 * k, .95 - .6 * dip, .7 + .35 * k, .2]); place(g, w, [.5 + .85 * k, 1.05 - .68 * dip, .95 - .5 * k, .25]); g.lean += .42 * dip; g.tip += m * (-.18 - .06 * k); b.side = m * (.12 + .08 * k); g.yaw = m * (-.08 + .38 * k); g.sq -= .15 * dip; g.feet = .9; g.wideL = g.wideR = .5; }
    } },
    swing: { d: 6.4, run: (b, s, u, g) => {
      const n = Math.floor(s / .4), t = s < 2.4 ? s : s - 2.4, k = Math.sin(s * 25);
      if (n !== b.beat) { b.beat = n; b.vsq -= 1; if (n === 1 || n === 7 || n === 12 || n === 15) { puff(b); vein(b); } }
      if (s >= 4.8) { const q = Math.min(3, Math.floor((s - 4.8) / .4)), r = q % 2 === 0, f = Math.sin((s - 4.8 - q * .4) / .4 * Math.PI);
        place(g, r ? 'L' : 'R', [.5, 1.62, 1.08, .4]); place(g, r ? 'R' : 'L', [1.2, 1.05, .35, 0]); g[r ? 'legR' : 'legL'] = 1.9 * f; g[r ? 'wideR' : 'wideL'] = .5 * f; g.tip += r ? .22 : -.22; b.side = r ? -.14 : .14; g.yaw = r ? -.25 : .25; b.lift = .12 * f; }
      else if (t < .5) { place(g, 'R', [1.2, 2.05, .4, .05]); place(g, 'L', [1.3, .42, .3, 0]); g.tip -= .16; b.side = -.04; g.wideL = g.wideR = .7; g.sq += .08; g.lean -= .12; b.lift = .1 * Math.sin(t / .5 * Math.PI); }
      else { place(g, 'R', [.86 + .1 * k, 1.62 + .12 * k, .92, .62]); place(g, 'L', [-.04, .44 + .06 * k, .7, .55]); g.tip += .25 + .05 * k; g.yaw = -.34; b.side = -.2 + .03 * k; g.wideR = 1.1; g.legL = .4; g.sq += -.07 + .07 * k; g.lean += .05; }
    } },
    fan: { d: 8.64, run: (b, s, u, g) => {
      const B = .48, n = Math.floor(s / B + 1e-6), mixed = (p, q, k) => p.map((v, i) => v + (q[i] - v) * lim(k)), hump = (v, a, z) => v > a && v < z ? Math.sin((v - a) / (z - a) * Math.PI) : 0, COVER = [-.1, 1.42, 1.26, .95, .66];
      if (n !== b.beat) { b.beat = n; if (n === 1 || n === 3) love(b, n > 1 ? .5 : -.5); if (n >= 6 && n < 16 && n % 2 === 0) whiff(b, 1); if (n === 16) whiff(b, 1, 1.6); }
      /* The groove, measured on somebody who dances it: two beats a side. On the first it goes over, quickly; on the second it sits down into the knees there and drifts back a little while the other
         foot closes and taps. It never stops, and the hips go first, the body follows and the head comes last. */
      const over = t => { const k = Math.floor(t / (2 * B)), v = t - k * 2 * B, to = k % 2 ? -1 : 1; return to * (v < .44 ? -.65 + 1.7 * ease(v / .44) : 1.05 - .4 * ease((v - .44) / .52)); };
      const groove = far => {
        const v = s % (2 * B), to = Math.floor(s / (2 * B)) % 2 ? -1 : 1, lead = to > 0 ? 'R' : 'L', rear = to > 0 ? 'L' : 'R', out = hump(v, 0, .3), close = hump(v, .3, .72), down = Math.cos((v - .1) / B * TAU);
        b.side = far * over(s) / 1.05 * ease(lim(s / .35)); b.lift = .07 * hump(v, .06, .46); g.hip = .17 * over(s + .07); g.tip += .2 * over(s - .06); g.face = -.05 * over(s - .14); g.lean += .04 * down;
        g.sq += -.05 * down - .05 * hump(v, .42, .86); g.feet = .35 + .75 * hump(v, .02, .62); g['wide' + lead] = 1.3 * out; g['leg' + lead] = .7 * out; g['wide' + rear] = .9 * close; g['leg' + rear] = 1.5 * close;
      };
      /* It laughs, however cross it was a moment ago. */
      Object.assign(g, { arc: 1, wink: 0, lid: 0, low: 0, grit: 0, brow: -.2, browY: .05, mc: 1, mo: .3, mw: .7, blush: 1 });
      if (s < 4 * B) { const push = hump(s % (2 * B), .4, .9); groove(.34); ['L', 'R'].forEach(k => place(g, k, [.1, .8 + .04 * push, 1.02 + .2 * push, .55, .25])); }
      else if (s < 6 * B) { const v = s - 4 * B, near = lim(v / .22), back = lim((v - .64) / .12), at = over(4 * B) / 1.05 * .34; g.arc = 0; g.sniff = 1 - back; g.lid = -.12 - .14 * back; g.mc = .1; g.mo = .12 + .5 * back; g.mw = .34; g.brow = -.35 * back; g.browY = .04 + .1 * back; g.lean += .3 * ease(near) - .52 * ease(back); g.yaw = .3 * Math.sin(v * 10) * (1 - back); g.sq += .1 * back; b.side = at * (1 - ease(near)) + over(6 * B) / 1.05 * .37 * ease(lim((v - .64) / .32)); b.lift = .1 * Math.sin(back * Math.PI); ['L', 'R'].forEach(k => place(g, k, mixed([.62, .5, .5, .2], [1.05, 1.1, .5, .1], back))); }
      else if (s < 16 * B) { const away = .5 - .5 * Math.cos((s - 6 * B) / .32 * TAU); groove(.37); place(g, 'L', COVER); place(g, 'R', mixed([.3, .92, 1.36, .6, .35], [1.45, 1.5, .8, .3, 0], away)); g.mo = 0; g.mw = .4; g.yaw = .06; g.lean += .03 * away + .1 * lim((s - 12 * B) / .5); }
      else { const v = s - 16 * B, k = lim(v / .18), hit = Math.exp(-v * 5), laugh = Math.sin(s * 34) * (1 - lim((v - .55) / .35)); place(g, 'L', COVER); place(g, 'R', mixed([.3, .92, 1.36, .6, .35], [1.45, 1.7 + .05 * laugh, .5, .12, 0], k)); g.mo = 0; g.mw = .4; g.tip += -.2 * k + .03 * laugh; g.yaw = .16 * k; g.lean -= .1 * k; g.sq += -.08 * hit + .02 * laugh; g.feet = .8 * k; g.legR = .5 * k; g.wideR = .9 * k; b.side = .37 * over(16 * B) / 1.05 * (1 - ease(k)) - .1 * ease(k); }
    } },
  };
  /* Puts a hand somewhere: [out, up, front, elbow out, elbow down: 0 = hanging between the two, .6 = level with the hand]. */
  const place = (g, n, [x, y, z, e, d = 0]) => { g.reach = 1; g['hx' + n] = x; g['hy' + n] = y; g['hz' + n] = z; g['ex' + n] = e; g['hd' + n] = d; };
  /* Which dance comes next: all of them before one comes again, and never the same twice in a row. */
  const DANCES = ['pop', 'flick', 'swing', 'fan'], dances = b => DANCES.includes(b.move) || b.moves.some(m => DANCES.includes(m)); let bag = [], danced = '';
  const nextDance = () => { if (!bag.length) { bag = DANCES.filter(d => d !== danced); bag.sort(() => Math.random() - .5); if (danced) bag.splice(1 + Math.floor(Math.random() * bag.length), 0, danced); } return danced = bag.shift(); };
  /* It blows up in its own way, for a good two seconds, and then it dances. */
  const tantrum = l => { const out = []; let s = 0; for (const m of l) if (s < 2.2) { out.push(m); s += MOVE[m].d; } return [...out, nextDance()]; };
  /* What each event does to everyone, and what each does in its own way. [face, movements, extra] */
  const PARTY = ['excited', ['cheer', 'twirl', 'dance'], 'party'], ACT = { bday: PARTY, bdlate: PARTY, noted: ['happy', ['nod', 'hop'], 'hearts'], hi: ['happy', ['wave']], add: ['excited', ['hop', 'nod']], done: ['happy', ['cheer'], 'confetti'], all: ['excited', ['flip', 'dash', 'dance'], 'party'], late: ['proud', ['spin', 'nod'], 'confetti'], del: ['sad', ['slump']], undo: ['surprised', ['spin']], later: ['proud', ['nod', 'stretch']], sooner: ['surprised', ['hop']], edit: ['wink', ['nod']], heavy: ['angry', ['stomp']], poke: ['cute', ['giggle'], 'hearts'], land: ['happy', []], idle: ['surprised', ['hop', 'wave']], rest: ['cute', ['stretch']], wake: ['surprised', ['hop', 'shake']], well: ['cute', ['hop', 'giggle'], 'hearts'],
    cross: ['angry', ['shake', 'stomp']], mad: ['angry', ['rage', 'stomp']], sulk: ['angry', ['shake']], peace: ['cute', ['hop', 'giggle'], 'hearts'], fest: ['excited', ['cheer', 'twirl'], 'confetti'],
    'care-water': ['happy', ['sip']], 'care-walk': ['happy', ['march', 'wave']], 'care-far': ['calm', ['gaze']], 'care-eyes': ['sleepy', ['stretch']], 'care-stretch': ['cute', ['stretch', 'stretch']], 'care-wrist': ['happy', ['wrist']], 'care-lunch': ['happy', ['munch']], 'care-breath': ['cute', ['stretch']], 'care-home': ['happy', ['wave', 'hop']] };
  const OWN = {
    rat: { mad: ['angry', ['twirl', 'rage']], idle: ['surprised', ['peek', 'hop']], hi: ['wink', ['nibble', 'wave']], add: ['surprised', ['peek']], done: ['excited', ['nibble', 'twirl'], 'confetti'], all: ['excited', ['twirl', 'dash', 'dance'], 'party'], del: ['sad', ['look', 'slump']], undo: ['wink', ['twirl']], edit: ['wink', ['nibble']], heavy: ['angry', ['shake', 'stomp']], late: ['wink', ['nibble', 'hop'], 'confetti'] },
    ox: { cross: ['sad', ['sway']], mad: ['angry', ['stomp', 'rage']], idle: ['sleepy', ['sway']], hi: ['cute', ['sway']], add: ['happy', ['hop', 'sway']], done: ['happy', ['sway', 'cheer'], 'confetti'], all: ['happy', ['sway', 'cheer', 'sway'], 'party'], late: ['happy', ['sway'], 'confetti'], undo: ['cute', ['sway']], sooner: ['surprised', ['huh']], heavy: ['sad', ['slump']], later: ['cute', ['sway']] },
    snake: { cross: ['stern', ['shake']], mad: ['angry', ['slither', 'rage']], idle: ['stern', ['shake', 'nod']], hi: ['stern', ['bow']], add: ['proud', ['hop', 'nod', 'slither']], done: ['proud', ['slither'], 'confetti'], all: ['excited', ['slither', 'twirl', 'slither'], 'party'], late: ['proud', ['slither'], 'confetti'], undo: ['stern', ['shake']], edit: ['proud', ['nod']], heavy: ['angry', ['shake', 'slither']], poke: ['wink', ['slither'], 'hearts'], sooner: ['proud', ['slither']], land: ['stern', ['shake']] },
    horse: { mad: ['angry', ['gallop', 'rage']], idle: ['surprised', ['fright', 'gallop']], hi: ['excited', ['gallop', 'wave']], add: ['excited', ['zoom']], done: ['excited', ['gallop', 'spin'], 'confetti'], all: ['excited', ['gallop', 'dash', 'flip', 'twirl'], 'party'], late: ['excited', ['gallop', 'cheer'], 'confetti'], undo: ['excited', ['spin', 'gallop']], later: ['excited', ['gallop']], sooner: ['excited', ['buzz', 'gallop']], edit: ['excited', ['hop']], heavy: ['angry', ['gallop', 'stomp']], poke: ['excited', ['giggle', 'gallop'], 'hearts'], pick: ['excited', []], land: ['excited', ['cheer']], wake: ['surprised', ['fright', 'gallop']] },
    goat: { cross: ['sleepy', ['doze']], mad: ['angry', ['fright', 'rage']], idle: ['sleepy', ['doze']], hi: ['sleepy', ['doze']], add: ['surprised', ['hop', 'doze']], done: ['cute', ['sway'], 'confetti'], all: ['happy', ['cheer', 'sway', 'doze'], 'party'], late: ['cute', ['doze'], 'confetti'], undo: ['surprised', ['hop']], later: ['sleepy', ['stretch']], sooner: ['surprised', ['fright']], heavy: ['sad', ['slump']], edit: ['cute', ['sway']] },
    monkey: { cross: ['proud', ['shake']], mad: ['angry', ['rage', 'shake']], idle: ['surprised', ['look', 'hop']], hi: ['proud', ['swagger']], add: ['proud', ['swagger']], done: ['proud', ['swagger', 'spin'], 'confetti'], all: ['excited', ['flip', 'dash', 'bow'], 'party'], late: ['proud', ['swagger'], 'confetti'], del: ['surprised', ['shake', 'look']], undo: ['proud', ['twirl']], edit: ['proud', ['swagger']], heavy: ['angry', ['shake', 'stomp']], poke: ['proud', ['swagger'], 'hearts'], land: ['proud', ['bow']] },
    rooster: { mad: ['angry', ['crow', 'rage']], idle: ['angry', ['crow', 'hop']], hi: ['angry', ['crow']], add: ['angry', ['stomp']], done: ['proud', ['crow', 'hop'], 'confetti'], all: ['excited', ['crow', 'dash', 'crow'], 'party'], late: ['proud', ['crow'], 'confetti'], undo: ['proud', ['nod']], sooner: ['excited', ['crow']], heavy: ['angry', ['rage', 'crow']], poke: ['cute', ['shake'], 'hearts'], land: ['angry', ['stomp']], wake: ['angry', ['crow']] },
    dog: { cross: ['sad', ['shake']], idle: ['excited', ['hop', 'wag']], hi: ['excited', ['wag', 'wag']], add: ['excited', ['wag']], done: ['excited', ['wag', 'spin'], 'confetti'], all: ['excited', ['wag', 'dash', 'twirl', 'wag'], 'party'], late: ['excited', ['wag'], 'confetti'], del: ['sad', ['sniff', 'slump']], undo: ['excited', ['wag']], later: ['happy', ['wag']], sooner: ['excited', ['wag']], edit: ['happy', ['wag']], heavy: ['angry', ['shake', 'stomp']], poke: ['cute', ['wag'], 'hearts'], land: ['excited', ['wag']], wake: ['excited', ['wag']], well: ['excited', ['wag'], 'hearts'] },
    pig: { cross: ['surprised', ['fright']], mad: ['angry', ['rage', 'roll']], idle: ['surprised', ['fright', 'sniff']], hi: ['happy', ['sniff', 'wave']], add: ['excited', ['sniff', 'hop']], done: ['happy', ['roll', 'cheer'], 'confetti'], all: ['excited', ['roll', 'dash', 'roll', 'dance'], 'party'], late: ['happy', ['roll'], 'confetti'], undo: ['surprised', ['sniff', 'hop']], edit: ['happy', ['twirl']], heavy: ['surprised', ['fright', 'slump']], poke: ['cute', ['giggle'], 'hearts'], land: ['cute', ['roll']] },
    tiger: { cross: ['angry', ['punch']], mad: ['angry', ['rage', 'punch', 'stomp']], idle: ['angry', ['stomp', 'punch']], hi: ['proud', ['punch']], add: ['angry', ['punch']], done: ['proud', ['punch', 'hop'], 'confetti'], all: ['excited', ['rage', 'dash', 'flip'], 'party'], late: ['proud', ['stomp'], 'confetti'], heavy: ['angry', ['rage', 'stomp']], sooner: ['angry', ['punch']], poke: ['cute', ['shake'], 'hearts'], land: ['angry', ['stomp']], rest: ['angry', ['stomp']], undo: ['proud', ['nod']] },
    rabbit: { cross: ['blank', ['huh']], mad: ['angry', ['hop', 'rage', 'hop']], idle: ['blank', ['huh', 'hop']], add: ['surprised', ['hop', 'huh', 'hop']], done: ['happy', ['huh', 'cheer'], 'confetti'], all: ['happy', ['huh', 'cheer', 'dance'], 'party'], late: ['happy', ['nod', 'hop'], 'confetti'], undo: ['surprised', ['huh']], sooner: ['surprised', ['huh', 'hop']], edit: ['happy', ['huh']], pick: ['blank', []] },
    dragon: { cross: ['stern', ['ahem']], mad: ['angry', ['rage', 'shake']], peace: ['stern', ['ahem'], 'hearts'], idle: ['stern', ['ahem', 'bow']], hi: ['stern', ['bow']], add: ['proud', ['hop', 'approve']], done: ['stern', ['approve'], 'confetti'], all: ['stern', ['approve', 'secret', 'ahem'], 'party'], late: ['stern', ['approve', 'bow'], 'confetti'], undo: ['stern', ['approve']], later: ['stern', ['approve']], edit: ['stern', ['nod']], poke: ['stern', ['ahem'], 'hearts'], land: ['stern', ['ahem']], rest: ['stern', ['stretch']], heavy: ['angry', ['shake', 'stomp']] },
  };
  /* What they do when nobody looks, and how fast they walk. */
  const TOY = { rat: ['nibble', 'peek', 'sniff'], ox: ['sway', 'stretch', 'sniff'], tiger: ['punch', 'stomp', 'shake'], rabbit: ['huh', 'sniff', 'stretch'], dragon: ['approve', 'secret', 'ahem'], snake: ['slither', 'look', 'nod'], horse: ['gallop', 'zoom', 'buzz'], goat: ['doze', 'stretch', 'sway'], monkey: ['swagger', 'dance', 'look'], rooster: ['crow', 'stomp', 'look'], dog: ['wag', 'sniff', 'twirl'], pig: ['roll', 'sniff', 'giggle'] };
  const JOKER = { rat: 'wink', ox: 'cute', tiger: 'proud', rabbit: 'blank', dragon: 'stern', snake: 'stern', horse: 'excited', goat: 'sleepy', monkey: 'proud', rooster: 'angry', dog: 'excited', pig: 'happy' };
  const PACE = { rat: 88, ox: 34, tiger: 96, rabbit: 40, dragon: 54, snake: 62, horse: 124, goat: 36, monkey: 78, rooster: 84, dog: 104, pig: 58 };

  /* ---------- the stage ---------- */
  const P = { w: 0, h: 0, s: 40, floor: 12, phone: false }, LOW = 270; let el = null, canvas, say, heardBy, missed = false, ren, scene, cam, crew = [], bits = [], raf = 0, last = 0, clock = 0, frame = 0, mouse = { x: 0, y: 0, at: 0 }, starting = null, failed = false, shades;
  const home = b => { const i = crew.indexOf(b), n = crew.length, wide = P.phone ? 84 : 106; return P.w - (P.phone ? 50 : 60) - (n - 1 - i) * wide; }, roam = b => lim(home(b) - BR.stroll(PACE[b.kind], Math.random()) * (P.phone ? .6 : 1), 60, P.w - 54);
  function fit(high) {
    P.w = document.documentElement.clientWidth; P.phone = innerWidth < 700; P.s = P.phone ? 34 : 40; P.floor = P.phone ? 82 : 12; P.h = high ? innerHeight : Math.min(LOW, innerHeight);
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.setSize(P.w, P.h); Object.assign(cam, { left: 0, right: P.w / P.s, bottom: -P.floor / P.s, top: (P.h - P.floor) / P.s }); cam.updateProjectionMatrix();
  }
  async function stage() {
    await B.load([]); const T = B.T; canvas = document.createElement('canvas'); ren = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); el = document.createElement('div'); el.id = 'bd'; canvas.setAttribute('aria-hidden', 'true'); say = document.createElement('div'); say.className = 'bd-say'; heardBy = document.createElement('div'); heardBy.className = 'bd-live'; heardBy.setAttribute('role', 'status'); const veil = document.createElement('div'); veil.className = 'bd-dim'; el.append(veil, canvas, say, heardBy); document.body.append(el);
    scene = B.studio(ren); cam = new T.OrthographicCamera(0, 1, 1, 0, -30, 30); cam.rotation.x = -.13; fit();
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(4,40,38,.42)'); g.addColorStop(.5, 'rgba(4,40,38,.2)'); g.addColorStop(1, 'rgba(4,40,38,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); shades = new T.CanvasTexture(c);
    const heart = new T.Shape(); heart.moveTo(0, -.12); heart.bezierCurveTo(-.2, .02, -.13, .16, 0, .07); heart.bezierCurveTo(.13, .16, .2, .02, 0, -.12); const vein = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, c]) => { const s = new T.Shape(); s.moveTo(a * .035, c * .17); s.quadraticCurveTo(a * .045, c * .045, a * .17, c * .035); s.lineTo(a * .17, c * .08); s.quadraticCurveTo(a * .09, c * .09, a * .08, c * .17); return s; });
    /* The flash of a firecracker: a star of eight points. */
    const flash = new T.Shape(Array.from({ length: 16 }, (_, i) => new T.Vector2(Math.sin(i * TAU / 16) * (i % 2 ? .06 : i % 4 ? .13 : .2), Math.cos(i * TAU / 16) * (i % 2 ? .06 : i % 4 ? .13 : .2))));
    GEO = { vein: new T.ShapeGeometry(vein), paper: new T.PlaneGeometry(.1, .16), heart: new T.ShapeGeometry(heart), drop: new T.SphereGeometry(.055, 14, 10), puff: new T.SphereGeometry(.13, 16, 12), flash: new T.ShapeGeometry(flash), glint: new T.CircleGeometry(.05, 4), shred: new T.PlaneGeometry(.075, .11) };
    addEventListener('resize', () => { fit(P.h > LOW); stray(); }); addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY, at: clock }; }, { passive: true });
    /* A finger has no B key and no right-click: a small button puts them away. */
    const min = document.createElement('button'); min.type = 'button'; min.className = 'bd-min'; min.setAttribute('aria-label', _t('Put your buddies away')); min.title = _t('Put away'); min.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>'; min.onclick = () => send(chosen()); el.append(min);
  }
  let GEO = null;
  function join(kind, quiet) {
    const T = B.T, r = B.build(kind), b = { kind, r, x: 0, y: 0, vx: 0, vy: 0, sq: 0, vsq: 0, yaw: 0, spin: 0, flip: 0, roll: 0, lift: 0, side: 0, flash: 0, face: 'calm', until: 0, move: null, moves: [], tx: null, path: [], fast: false, next: 2, blink: 2, step: 0, wob: { x: 0, y: 0, vx: 0, vy: 0 }, cur: { ...B.REST, ...r.base }, beat: 0, drip: 0, room: 0, charge: 0, fly: null, chute: 0, temper: BR.EVEN, heat: 0, fume: 0, bang: 0, job: null, then: null };
    b.shade = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shades, transparent: true, depthWrite: false })); b.shade.renderOrder = -1; scene.add(b.shade, r.root);
    b.hit = document.createElement('button'); b.hit.type = 'button'; b.hit.className = 'bd-hit'; b.hit.setAttribute('aria-label', _t`${called(kind)}, your Working Buddy`); el.append(b.hit); hands(b); crew.push(b); b.x = P.w + 70; b.path = [home(b)]; b.fast = true; dress(); if (!quiet) setTimeout(() => wish() || cheers() || feel(b, 'hi', {}, true), 1100); return b;
  }
  function leave(b) { crew = crew.filter(x => x !== b); if (b.food) { scene.remove(b.food.m); b.food = null; } label(); if (caring && caring.b === b) rested(true); scene.remove(b.r.root, b.shade); b.r.free(); b.shade.geometry.dispose(); b.shade.material.dispose(); b.hit.remove(); if (b.job) b.job.stop(); if (speaker === b) hush(); low(); }
  /* The picture is only as high as the window while somebody is carried or falls, or a snack is in the air. */
  const low = () => { if (P.h > LOW && !crew.some(b => b.held || b.fell || b.fly || b.job) && !grab && !tossed.some(o => o.t < o.d)) fit(false); };
  /* Nobody stays outside: called back while still running off, or the window got narrower. */
  const stray = () => crew.forEach(b => { if (b.held || ![b.x, b.tx ?? 0, ...b.path].some(x => x > P.w - 40)) return; b.tx = null; b.path = [home(b)]; b.fast = true; if (!b.asleep && b.until === 1e9) b.until = clock; });
  /* A phone has room for one: the first that was chosen. */
  /* The tutorial has the word: they are not to be seen then (app.css), and they start nothing. */
  const tutored = () => document.body.classList.contains('tut-on');
  /* ---------- making room ----------
     They step aside while somebody scrolls or carries a card (that one is in the CSS), and come back a moment later. Not while they ask or count,
     and never from a mouse that comes to them: whoever wants to touch one has to find it there. Away already, they are back at once. */
  let duckT = 0, at = null; const close = () => { if (!at) return false; const m = new DOMMatrix(getComputedStyle(el).transform); return BR.near(at, [...el.querySelectorAll('.bd-hit,.bd-dish:not([hidden])')].map(n => n.getBoundingClientRect()), { x: m.m41, y: m.m42 }); };
  const stay = () => { clearTimeout(duckT); el.classList.remove('duck'); }, duck = () => { if (!el || !crew.length || caring || crew.some(b => b.held || b.fly || b.job) || close()) return; el.classList.add('duck'); clearTimeout(duckT); duckT = setTimeout(stay, 900); };
  addEventListener('scroll', () => duck(), { passive: true, capture: true });
  document.addEventListener('pointermove', e => { at = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; if (el && el.classList.contains('duck') && close()) stay(); }, { passive: true });
  const small = matchMedia('(max-width:699px)'), 
    /* Chinese New Year: the animal of the year drops by for the first five days, when it is not one of theirs. Only where there is room, never in somebody's place, and nothing is stored. */
    visitor = () => { const f = fest(); return f && f.animal && f.hello && !small.matches && set.who.length && !set.who.includes(f.animal) ? f.animal : null; }, chosen = () => { const v = visitor(), l = set.who.slice(0, small.matches ? 1 : MAX); return v ? [...l, v] : l; }, team = () => chosen().filter(k => !away.includes(k)); small.addEventListener('change', () => sync(true));
  /* ---------- going home for a while ----------
     Sent home is not the same as not chosen: they come back with B, with the little tab at the edge, or from the menu. */
  let tab = null; const keys = matchMedia('(hover:hover)');
  function flap() {
    if (!tab) { tab = document.createElement('button'); tab.type = 'button'; tab.className = 'bd-tab'; tab.setAttribute('aria-label', _t('Call your buddies back')); tab.title = _t('Call your buddies back (B)'); tab.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="4.4" cy="9.4" rx="1.9" ry="2.4"/><ellipse cx="8" cy="5.4" rx="1.9" ry="2.5"/><ellipse cx="12.4" cy="5.4" rx="1.9" ry="2.5"/><ellipse cx="15.9" cy="9.4" rx="1.9" ry="2.4"/><path d="M10.2 9.4c2.4 0 4.9 2.7 4.9 5.1 0 1.6-1.2 2.4-2.6 2.2-.9-.1-1.5-.4-2.3-.4s-1.4.3-2.3.4c-1.4.2-2.6-.6-2.6-2.2 0-2.4 2.5-5.1 4.9-5.1z"/></svg>'; tab.onclick = back; document.body.append(tab); }
    tab.classList.toggle('show', set.on && chosen().length > 0 && !team().length); if (bell('follow')) Notice.follow();
  }
  function back() { const t = document.querySelector('#toast.act'); if (t && t.textContent.includes(_t('went home'))) t.classList.remove('show'); away = []; store(); sync(); }
  function send(l) {
    if (caring && (l.length > 1 || caring.b.kind === l[0] || crew.length === 1)) rested(true); const name = l.length > 1 ? _t('Your buddies') : set.names[l[0]] || L[l[0]].name; away = [...new Set([...away, ...l])]; store(); hush();
    /* They run off the page the way they came. */
    crew.filter(b => l.includes(b.kind)).forEach(b => { b.asleep = false; b.fly = null; b.charge = 0; b.face = 'happy'; b.until = 1e9; b.moves = []; b.move = null; b.tx = null; b.path = [P.w + 90]; b.fast = true; b.next = clock + 9; }); setTimeout(sync, Motion.calm() ? 0 : 760, true);
    toast(`${name} ${_t('went home')}`, 4200, { label: keys.matches ? _t('Call back (B)') : _t('Call back'), run: back });
  }
  /* Switched off in Settings, or nobody chosen: then there is nobody to call either. */
  const toggle = () => { if (!me || !set.on || !chosen().length) return; if (chosen().some(k => away.includes(k))) back(); else send(chosen()); };
  const inField = () => { const a = document.activeElement; return !!a && (a.isContentEditable || (['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) && a.type !== 'checkbox')); };
  document.addEventListener('keydown', e => {
    if ((e.code !== 'KeyB' && e.key.toLowerCase() !== 'b') || e.repeat || e.metaKey || e.ctrlKey || e.altKey || composing(e) || topOv() || inField()) return;
    if (menuFor) { if (!menuFor.classList.contains('bd-hit')) return; closeMenu(); } if (!me || !set.on || !chosen().length) return; e.preventDefault(); toggle();
  });
  /* After a change in Settings, and at the start: whoever should be here comes, the others leave. */
  let guest = null;
  async function sync(quiet) {
    guest = visitor();
    const none = () => !me || !set.on || !team().length; flap(); if (none()) { document.body.classList.remove('has-bd'); if (caring) rested(true); crew.slice().forEach(leave); if (ren) ren.clear(); cancelAnimationFrame(raf); raf = 0; if (bell('follow')) Notice.follow(); return; }
    try { await (starting = starting || stage()); failed = false; } catch (e) { starting = null; failed = true; document.body.classList.remove('has-bd'); return; }
    const was = crew.map(b => b.kind).join(); crew.slice().forEach(b => { if (!team().includes(b.kind)) leave(b); }); try { await B.load(team()); } catch (e) { if (!missed) toast(_t('Could not fetch your buddy. Check your connection.'), 3200); missed = true; }
    /* Settings may have changed while they were on their way. */
    if (none()) return; crew.slice().forEach(b => { if (!team().includes(b.kind)) leave(b); });
    crew.forEach(b => b.hit.setAttribute('aria-label', _t`${called(b.kind)}, your Working Buddy`)); team().filter(B.has).forEach((k, i) => { if (!crew.some(b => b.kind === k)) join(k, quiet || i > 0); }); crew.sort((a, b) => set.who.indexOf(a.kind) - set.who.indexOf(b.kind)); if (was !== crew.map(b => b.kind).join()) crew.forEach(b => { if (!b.held) { b.tx = null; b.path = [home(b)]; } }); stray(); document.body.classList.toggle('has-bd', crew.length > 0); serve(); if (!raf && crew.length) { last = 0; raf = requestAnimationFrame(tick); }
  }
  /* After signing in. id: whose buddies they are. */
  function start(id) { me = id || 'me'; recall(); set = Look.get().buddy; store(); return sync(); }
  /* My view changed, here or on another device. */
  function look() { const next = Look.get().buddy; serve(); dress(); if (same(next, set) && guest === visitor()) return; set = next; if (me) return sync(); }

  /* ---------- small things in the air ---------- */
  const PAPER = ['#70D4E5', '#F692BE', '#F7D368', '#84DA8E', '#E8674A', '#BCA8E6'];
  function bit(kind, x, y, z, o) { if (bits.length > 160) return; const T = B.T, m = new T.Mesh(GEO[kind], new T.MeshBasicMaterial({ color: o.color, side: T.DoubleSide, transparent: true, opacity: o.a ?? 1 })); m.position.set(x, y, z); scene.add(m); bits.push({ m, vx: 0, vy: 0, g: 0, spin: 0, grow: 0, life: 1, a: 1, t: 0, ...o }); }
  const paper = (b, n, wide = 1) => { if (Motion.calm()) return; for (let i = 0; i < n; i++) bit('paper', b.x / P.s, b.y + 1.6, 1.4, { color: any(fest() ? Festival.THEMES[fest().id].c : PAPER), vx: between(-3.4, 3.4) * wide, vy: between(4, 8.6), g: 9.5, drag: 1.5, spin: between(4, 12), life: between(1.5, 2.5) }); };
  const hearts = b => { if (Motion.calm()) return; for (let i = 0; i < 5; i++) setTimeout(() => bit('heart', b.x / P.s + between(-.7, .7), b.y + between(1.5, 2.1), 1.5, { color: any(['#FF6F91', '#FF9BB3']), vy: between(.9, 1.5), vx: between(-.2, .2), sway: 1, life: 1.5 }), i * 130); };
  const love = (b, x) => { if (!Motion.calm()) bit('heart', b.x / P.s + x, b.y + 1.7, 1.6, { color: '#FF6F91', vy: 1.1, vx: x * .3, sway: 1, life: 1.2 }); };
  /* The smell in that dance, on its way out: to the side `s` where the hand fans it. */
  const whiff = (b, s, big = 1) => { if (!Motion.calm()) [[0, 0, 1], [.2, .13, .7], [-.16, .16, .6]].forEach(([x, y, k]) => bit('puff', b.x / P.s + s * (1 + x), b.y + 1.4 + y, 1.5, { color: '#C9DC9A', a: .5, vx: s * (1.5 + .5 * k) * big, vy: .5 + .3 * k, grow: 2.2 * k * big, life: .75 })); };
  /* The sign of anger from the comics: four bent strokes. */
  const vein = b => { if (!Motion.calm()) bit('vein', b.x / P.s + any([-.72, .72]), b.y + b.r.h * .84, 1.8, { color: '#E5322D', vy: .3, grow: .7, life: .8 }); };
  const tear = b => { if (!Motion.calm()) bit('drop', b.x / P.s + any([-.64, .64]), b.y + 1.24, 1.3, { color: '#7CC7F2', a: .9, vx: between(-.25, .25), g: 5, vy: .4, life: .75 }); };
  const puff = (b, at = 1.9) => { if (!Motion.calm()) [-1, 1].forEach(s => bit('puff', b.x / P.s + s * .98, b.y + at, .6, { color: '#FFFFFF', a: .75, vx: s * 1.5, vy: .9, grow: 1.6, life: .6 })); };
  function drift(dt) {
    bits = bits.filter(p => { p.t += dt; if (p.t >= p.life) { scene.remove(p.m); p.m.material.dispose(); return false; } p.vy -= p.g * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy = Math.max(p.vy, -2.4); } p.m.position.x += (p.vx + (p.sway ? Math.sin(p.t * 6) * .5 : 0)) * dt; p.m.position.y += p.vy * dt; p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * .7 * dt; if (p.grow) p.m.scale.addScalar(p.grow * dt); p.m.material.opacity = p.a * lim((p.life - p.t) / (p.life * .35)); return true; });
  }

  /* ---------- talking: one at a time, letter by letter ---------- */
  const short = s => { let n = 0, out = ''; for (const c of s) { n += c > '\u2E7F' ? 2 : 1; if (n > 17) return out.replace(/[\s:,(（·-]+$/, '') + '…'; out += c; } return out; };
  let speaker = null, typed = 0, off = 0, told = {}, caring = null;
  const hush = () => { if (!say) return; if (caring && !caring.till) caring = null; clearInterval(typed); clearTimeout(off); say.classList.remove('show'); speaker = null; };
  function talk(b, e, o = {}) {
    /* What it asks or counts stays until it is answered. */
    if (caring) return; const W = lines(b.kind), all = e.startsWith('care-') ? W.care[e.slice(5)] : e.startsWith('tip-') ? W.tip[e.slice(4)] : e === 'bin' || e === 'fan' || BR.MOODS.includes(e) ? BM.moodLines(tongue(), b.kind, e, (fest() || {}).id || null, (fest() || {}).animal !== b.kind ? null : b.kind === visitor() ? 'guest' : 'own', fest()) : W[e]; if (!all || !all.length || !crew.includes(b)) return; const key = b.kind + e + (e === 'fest' ? fest().id + (fest().animal || '') + (fest().year || '') + (fest().eve || '') + (visitor() || '') : ''), me = short(Profile.called()), { line: raw, had } = BR.pick(all, told[key] || [], !!o.t, Math.random, !me ? '' : o.me || !told[key] ? 'first' : 'any'); told[key] = had; hush(); speaker = b;
    const text = BR.withName(raw, me).replace('{n}', () => o.t ? short(nameOf(o.t)) : '').replace('{d}', o.d || ''), w = [...text]; heardBy.textContent = called(b.kind) + ': ' + text; say.className = 'bd-say show'; say.innerHTML = (crew.length > 1 ? `<small>${esc(called(b.kind))}</small>` : '') + '<span></span><i></i>' + (o.ask || ''); const [on, rest] = say.querySelectorAll('span,i'); let n = Motion.calm() ? w.length : 1;
    const put = () => { on.textContent = w.slice(0, n).join(''); rest.textContent = w.slice(n).join(''); }; put(); if (n < w.length) typed = setInterval(() => { n++; put(); if (n >= w.length) clearInterval(typed); }, 42);
    /* As wide as its text, not wider. */
    say.getAnimations().forEach(a => a.cancel()); say.style.width = ''; say.style.left = '0px'; const range = document.createRange(); range.selectNodeContents(say); const box = [...range.getClientRects()], wide = Math.max(...box.map(r => r.right)) - Math.min(...box.map(r => r.left)); if (wide > 0) say.style.width = Math.ceil(wide) + 31 + 'px';
    if (!Motion.calm()) say.animate([{ transform: say.style.transform + ' scale(.5)' }, { transform: say.style.transform + ' scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.45,1)' }); off = setTimeout(hush, o.ask ? 30000 : 1900 + w.length * 130);
  }
  /* The bubble stays above its head and inside the window; only its tip follows further. */
  function follow() { if (!speaker) return; const w = say.offsetWidth, up = !!speaker.fly, x = lim(up ? speaker.x - w - 1.75 * P.s : speaker.x - w / 2, 12, P.w - w - 12); say.classList.toggle('side', up); say.style.left = x + 'px'; say.style.setProperty('--tx', lim(speaker.x - x, 24, w - 24) + 'px'); say.style.bottom = Math.min(innerHeight - say.offsetHeight - 10, P.floor + (speaker.y + speaker.lift + (up ? .4 : 1) * speaker.r.h + (!up && newYear ? .6 : 0)) * P.s + 16) + 'px'; }

  /* ---------- feeling something ---------- */
  function feel(b, e, o = {}, speak) {
    const [face, moves, more] = (OWN[b.kind] || {})[e] || (e === 'chat' ? [JOKER[b.kind], [any(TOY[b.kind])]] : ACT[e]) || ['calm', []]; b.asleep = false; b.face = face;
    /* Anything else that happens, and it has forgotten that it was angry. */
    if (b.temper.mad && !['cross', 'mad', 'sulk'].includes(e)) b.temper = BR.EVEN;
    b.until = clock + (e === 'del' ? 3.4 : e === 'all' ? 9 : 5); b.moves = Motion.calm() ? [] : moves.slice(); b.move = null; b.next = clock + 7; if (!moves.includes('dash')) { b.path = []; b.tx = null; if (b.x > P.w - 60) { b.path = [home(b)]; b.fast = true; } }
    if (more === 'confetti') paper(b, 26); if (more === 'party') { paper(b, 60, 1.7); [900, 1900, 3000].forEach(ms => setTimeout(() => crew.includes(b) && paper(b, 34, 1.5), ms)); } if (more === 'hearts') hearts(b); if (e === 'del') setTimeout(() => { if (b.face === 'sad' && clock > b.until - .6) { b.face = 'cute'; b.until = clock + 2; b.moves = Motion.calm() ? [] : ['hop']; } }, 3200); if (speak) talk(b, e, o);
  }
  /* Everyone reacts, one of them says something. What came after wins: nobody reacts late to the thing before. */
  let turn = 0; const here = b => !b.held && !b.charge && !b.fly && !b.job;
  function on(e, o = {}) { serve(true); if (!crew.length || (caring && caring.till)) return; const nth = ++turn, calm = crew.filter(b => here(b) && !b.temper.mad),
    /* Whoever sulks is left alone, unless nobody else is there to say it. In its own year the animal of the year says the greeting. */
    up = calm.length ? calm : crew.filter(here), lead = (e === 'fest' && up.find(b => b.kind === (fest() || {}).animal)) || any(up) || crew[0], hand = crew.some(b => b.job) && (e === 'done' || e === 'late'), big = !hand && (set.talk === 'all' || BR.BIG.includes(e));
    /* hand: one of them is throwing the card away and says so; nobody says something else beside it. */
    /* The only one there is still lending a hand: it says it when it is back. */
    if (!up.length) { const b = crew.find(x => x.job); if (b && !hand) b.then = () => feel(b, e, o, big); return; }
    up.forEach(b => { const mine = b === lead; setTimeout(() => nth === turn && crew.includes(b) && here(b) && feel(b, e, o, mine && big), mine ? 0 : between(120, 420)); }); }
  /* ---------- lending a hand ----------
     A card was ticked and is about to leave the page: one of them leaps onto it and throws it away in its own way (buddy-chores.js). Nothing waits for it. Not for people who
     asked for less motion or switched it off, not over a window, and not for something out of sight. */
  const env = b => ({
    up: py => (innerHeight - py - P.floor) / P.s, top: () => (innerHeight - P.floor) / P.s, tall: b.r.h, px: () => P.s, home: () => home(b), wide: () => P.w,
    puff: () => puff(b, .2), land() { b.vsq -= 2.6; puff(b, 0); },
    spark: (x, y, color) => bit('puff', x / P.s, (innerHeight - y - P.floor) / P.s, 1.6, { color, a: .95, vx: between(-.5, .5), vy: between(.5, 1.7), grow: -1.1, life: between(.5, .8) }),
    crumb() { for (let i = 0; i < 7; i++) bit('paper', b.x / P.s + between(-.2, .2), b.y + 1.2, 2, { color: '#FFFFFF', vx: between(-2, 2), vy: between(1.4, 3.6), g: 11, spin: 8, life: between(.5, .8) }); },
  });
  /* The cards somebody is on the way to or holds: { n: the card, chore, c: a copy of it, r: where it is, held: the buddy has the copy, so the card itself is not to be seen }. */
  let bins = [];
  /* ready: the mouse is down on the tick, not yet up. Whoever is there soonest goes: one who is just done beside it hops on, before one sets out from the corner.
     When all of them are busy, the nearest is called away, and what it was throwing flies off by itself. */
  function bin(n, ready) {
    if (tutored() || !set.help || Motion.calm() || !crew.length || caring || topOv() || menuFor) return; const r = n.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    const mine = bins.find(x => x.n === n); if (mine) { if (!ready) mine.chore.sure(); return; }
    const far = b => Math.hypot(b.x - r.left - r.width / 2, innerHeight - P.floor - b.y * P.s - r.top), able = crew.filter(b => (b.job ? b.job.free() : here(b)) && !b.asleep && !b.temper.mad && !b.food), b = (able.length ? able : crew.filter(x => x.job)).sort((p, q) => far(p) - far(q))[0]; if (!b) return;
    if (speaker === b) hush(); if (b.job) b.job.release(); fit(true);
    const x = { n, r, held: false }; x.chore = window.BuddyChores.makeChore(env(b), { kind: b.kind, what: 'bin', target: n, from: { x: b.x, y: b.y }, sure: !ready, there() { if (set.talk === 'all' || BR.BIG.includes('done')) talk(b, 'bin', {}); if (bins.includes(x) && n.isConnected && !n._leaving) { x.r = n.getBoundingClientRect(); x.c = copyOf(n); x.held = true; hide(n); x.chore.take(x.c, x.r); } } });
    x.c = copyOf(n); bins.push(x); Object.assign(b, { moves: [], move: null, path: [], tx: null, spin: 0, flip: 0, roll: 0, until: 1e9, job: x.chore, then: null });
  }
  const hide = n => { if (n.style.visibility !== 'hidden') n.style.visibility = 'hidden'; }, show = x => { if (x.held) x.n.style.visibility = ''; };
  const copyOf = n => { const c = n.cloneNode(true), was = n.querySelectorAll('input'); c.className += ' bd-card' + (n.closest('#dash') ? ' solid' : ''); [c, ...c.querySelectorAll('*')].forEach(e => ['id', 'data-id', 'data-key', 'data-leave', 'data-tick', 'tabindex'].forEach(a => e.removeAttribute(a))); c.inert = true; c.style.setProperty('--c', getComputedStyle(n).getPropertyValue('--c')); c.querySelectorAll('input').forEach((i, k) => { i.checked = was[k].checked; }); return c; };
  /* Every picture. Some lists drop a card at once, without the moment it usually stays: then it gets the copy from when it set out. A press that did not come: forgotten. */
  const early = () => { for (const x of [...bins]) {
    if (x.n._leaving || !x.n.isConnected) { hide(x.n); if (!x.held) x.chore.take(x.c, x.r); bins = bins.filter(y => y !== x); }
    else if (!x.chore.isSure() && !crew.some(b => b.job === x.chore)) bins = bins.filter(y => y !== x); else if (x.held) hide(x.n); else x.r = x.n.getBoundingClientRect();
  } };
  /* The page is about to be drawn again without what was ticked. Before: how each of these cards looks and where it is. After (what is handed to back): a card that went folds
     away unseen, and whoever still waits for it gets the copy; one that stays after all is there again. more: something else that was ticked is still on its way out. */
  function part(back) {
    const l = bins.filter(x => x.n.isConnected).map(x => ({ x, c: x.held ? null : copyOf(x.n), r: x.n.getBoundingClientRect() }));
    back((gone, more) => { for (const { x, c, r } of l) { if (gone(x.n)) { hide(x.n); if (c && !x.held) x.chore.take(c, r); } else if (more) continue; else { show(x); x.chore.leave(); } bins = bins.filter(y => y !== x); } });
  }
  function finish(b) { const then = b.then; b.job = b.then = null; b.until = clock; b.next = clock + 4; b.vy = 0; if (b.x > P.w - 40) { b.path = [home(b)]; b.fast = true; } low(); if (then) then(); }
  /* The birthday: a paper hat all day, and one party. When nobody was here that day, up to three days later. */
  let ofYear = '', newYear = false; /* the animal of the year, while Chinese New Year is on; and whether New Year is */
  const dress = () => { ofYear = (fest() || {}).animal || ''; newYear = (fest() || {}).id === 'newyear'; const what = Profile.birthday() ? 'bday' : (fest() || {}).id || null; crew.forEach(b => b.r.wear(what === 'cny' && b.kind === fest().animal ? 'year' : what, (fest() || {}).year)); };
  /* Any other day: what the festival brings, if there is one (Look.fest), and on the day itself its greeting, the first time they come that day. */
  const fest = () => Look.fest(), CHEER = 'sm-buddy-fest';
  function cheers() { const f = fest(), d = f && f.id + today(); if (!f || !f.hello || !crew.length || caring) return false; try { if (localStorage.getItem(CHEER) === d) return false; localStorage.setItem(CHEER, d); } catch (e) { /* private mode: then every time */ } on('fest'); return true; }
  function wish() { const e = crew.length && !caring && Profile.wish(); if (!e) return false; Profile.wished(); on(e); return true; }
  function saw(before, after) { serve(true); const x = crew.length && BR.eventOf(before, after, { today: today(), cap: capDays() }); if (x) on(x.e, x); }

  /* ---------- the mouse rests on something that wants attention ----------
     The page marks it (data-say). One of those who are awake says what is wrong, in its own way; the others go on with what they do. Not when the mouse
     only passes, not twice in a row about the same, never over something else that is said, and not for somebody who only wants the big moments. */
  const REST = 450, TWICE = 8000, LIKE = { full: 'heavy', fine: 'well' }; let rest = 0, said = { key: '', at: 0 }, tipped = null;
  function hint(n, k) {
    if (!n.isConnected || !n.matches(':hover') || set.talk !== 'all' || caring || topOv() || menuFor || ['drag', 'tut-on'].some(c => document.body.classList.contains(c)) || (speaker && heardBy.textContent !== tipped)) return;
    const at = n.closest('[data-id]'), t = at && state.tasks[at.dataset.id], key = k + (t ? t.cid : ''), b = any(awake()); if (!b || (key === said.key && Date.now() - said.at < TWICE)) return;
    said = { key, at: Date.now() }; ++turn; feel(b, LIKE[k] || 'idle'); talk(b, 'tip-' + k, { t }); tipped = heardBy.textContent;
  }
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || !crew.length) return; const n = e.target.closest && e.target.closest('[data-say]'); if (n && n.contains(e.relatedTarget)) return; clearTimeout(rest); if (n && !e.buttons) rest = setTimeout(hint, REST, n, n.dataset.say); });

  /* ---------- looking after the person ----------
     It does the thing itself first, then asks. Two answers: do it, or not now. No answer: it lets go by itself. */
  const CARE = { water: _t('Drink water'), walk: _t('Walk a bit'), far: _t('Look far away'), eyes: _t('Rest your eyes'), stretch: _t('Stretch'), wrist: _t('Loosen your wrists'), lunch: _t('Lunch'), breath: _t('Breathe'), home: _t('Time to go home') }, SECS = { far: 20, eyes: 300, breath: 24 };
  /* The few words of the bubble itself, in their language too: the answers under a question, and the breath it counts. */
  const ASK = { zh: { go: '开始', ok: '好了', later: '等下', stop: '停', in: '吸……', out: '呼……' }, en: { go: 'Start', ok: 'Done', later: 'Later', stop: 'Stop', in: 'In…', out: 'Out…' } };
  function care(k) {
    const up = awake(); if (!up.length) return; if (caring) rested(true); const b = any(up), nth = ++turn, A = ASK[tongue()]; up.forEach(x => feel(x, 'care-' + k, {}));
    talk(b, 'care-' + k, { ask: `<div class="bd-ask"><button type="button" data-care="yes">${SECS[k] ? A.go : A.ok}</button><button type="button" data-care="later">${A.later}</button></div>` }); caring = { k, b, nth }; mem = BR.cared(mem, k, Date.now()); store();
  }
  /* Some of it takes a while: the buddies do it together with the person, and count. */
  function begin() {
    const c = caring, b = c.b, k = c.k; c.till = Date.now() + SECS[k] * 1000; if (k === 'eyes') { crew.forEach(nap); el.classList.add('dim'); } else crew.forEach(x => { x.face = 'calm'; x.until = 1e9; x.path = []; x.tx = null; x.moves = Motion.calm() ? [] : k === 'far' ? ['gaze', 'gaze', 'gaze', 'gaze'] : ['breathe']; x.move = null; });
    const at = say.contains(document.activeElement); clearInterval(typed); clearTimeout(off); speaker = b; say.className = 'bd-say show count'; say.style.width = ''; say.innerHTML = `<b></b><div class="bd-ask"><button type="button" data-care="stop">${ASK[tongue()].stop}</button></div>`; if (at) say.querySelector('button').focus({ preventScroll: true }); const t = say.firstChild, from = Date.now();
    const show = () => { const left = Math.max(0, Math.ceil((c.till - Date.now()) / 1000)), s = (Date.now() - from) / 1000; t.textContent = k === 'breath' ? ASK[tongue()][s % 8 < 4 ? 'in' : 'out'] : left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : left; if (!left) rested(); }; c.tick = setInterval(show, 200); show();
  }
  function rested(cut) { const c = caring; if (!c) return; clearInterval(c.tick); caring = null; el.classList.remove('dim'); hush(); crew.forEach(x => { x.asleep = false; x.moves = []; x.move = null; x.face = 'calm'; x.until = clock; }); if (!cut) praise(c.b); }
  const praise = b => { const x = crew.includes(b) ? b : crew[0]; if (x) crew.forEach(y => feel(y, 'well', {}, y === x)); };
  document.addEventListener('click', e => { if (!caring || !el) return; const a = e.target.closest && e.target.closest('[data-care]'), v = a && a.dataset.care; if (v === 'yes') { if (SECS[caring.k]) begin(); else { const b = caring.b; caring = null; praise(b); } } else if (v === 'later') { const b = caring.b; mem = BR.later(mem, caring.k, Date.now()); store(); caring = null; hush(); crew.forEach(x => { if (x === b) feel(x, 'poke', {}); else { x.moves = []; x.move = null; x.path = []; x.tx = null; x.until = clock; } }); } else if (v === 'stop' || e.target.classList.contains('bd-dim')) rested(true); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && caring && caring.till && !topOv()) { e.stopPropagation(); rested(true); } }, true);

  /* ---------- nobody asked ----------
     care: when it is time, see buddy-rules.js. idle: nothing was touched for five minutes. Said once, then quiet until somebody is back.
     chat: now and then, only to a person who is there and wants to hear everything. None of it while a window or a menu is open, while
     something is typed or dragged, while they look after somebody, on a page nobody looks at, or from one that sleeps. */
  const WAIT = { idle: 300, chat: [600, 1200], look: 5 }; let touched = Date.now(), still = touched, wrote = 0, elsewhere = false, nudged = false, joke = 0; const awake = () => crew.filter(b => !b.asleep && !b.temper.mad && here(b));
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(n => addEventListener(n, () => { touched = still = Date.now(); nudged = false; if (n === 'keydown' && inField()) wrote = touched; }, { passive: true, capture: true }));
  addEventListener('blur', () => { elsewhere = true; });
  const busy = now => !!(tutored() || document.body.classList.contains('nt-open') || topOv() || menuFor || document.querySelector('#fPanel.show') || speaker || now - wrote < 15000 || document.body.classList.contains('drag'));
  /* This week holds more than fits. */
  const full = () => { const n = nowWeek(); return SR.selfDays(liveTasks().filter(t => t.month === n.ym && t.week === n.w)) > capDays(); };
  function idle() { const l = awake(), b = any(l); if (b) l.forEach(x => feel(x, 'idle', {}, x === b)); }
  function chat() { const b = any(awake()); if (b) feel(b, (fest() || {}).hello && Math.random() < .3 ? 'fest' : 'chat', {}, true); }
  function watch() {
    if (!me) return; dress(); if (!justNow()) serve(); const now = Date.now(); if (!joke) joke = now + between(...WAIT.chat) * 1000; if (touched > mem.touched) { mem = (elsewhere ? BR.arrive : BR.touch)(mem, touched); elsewhere = !document.hasFocus(); if (now - kept > 30000) store(); }
    if (document.hidden || caring) { still = now; return; } if (busy(now) || !awake().length) return; if (now - touched < 60000 && wish()) return;
    const k = BR.careDue(mem, now, set, { full: full() }); if (k) return care(k);
    if (!nudged && now - still > WAIT.idle * 1000) { nudged = true; idle(); } else if (now > joke && now - touched < 60000) { joke = 0; if (set.talk === 'all') chat(); }
  }
  setInterval(watch, WAIT.look * 1000);
  addEventListener('online', () => { if (me) sync(true); });
  /* Another tab may have reminded meanwhile, or sent them home. Two windows side by side hear it at once. */
  addEventListener('storage', e => { if (!me || e.key !== DAY) return; const was = away.join(); recall(); if (was !== away.join()) sync(true); });
  document.addEventListener('visibilitychange', () => { if (!me) return; if (document.hidden) store(); else { touched = still = Date.now(); recall(); sync(true); } });

  /* ---------- poked too often ----------
     One stroke is nice. Many in a row and it has enough; if that does not help it blows up, goes red, dances it off, and turns its back for a while
     (poked in buddy-rules.js). It makes up by itself, and at once for a snack. */
  function prod(b) {
    const { t, what } = BR.poked(b.temper, Date.now()); b.temper = t;
    /* Poked while it blows up or dances: it goes on, only angrier. */
    if (dances(b) && (what === 'sulk' || what === 'hmph')) { vein(b); puff(b); b.vsq -= 1.6; return; }
    if (['poke', 'cross', 'sulk'].includes(what)) feel(b, what, {}, true);
    if (what === 'mad') {
      feel(b, 'mad', {}, true); if (b.moves.length) b.moves = tantrum(b.moves); [0, 350, 700, 1100, 1600].forEach(ms => setTimeout(() => { if (crew.includes(b) && b.temper.mad) { vein(b); puff(b); } }, ms));
      crew.forEach(x => { if (x !== b && here(x) && !x.asleep && !x.temper.mad) Object.assign(x, { face: 'surprised', until: clock + 2.2, moves: Motion.calm() ? [] : ['fright'], move: null, path: [], tx: null }); });
    }
    if (['grr', 'hmph', 'cross'].includes(what)) { vein(b); b.vsq -= 1.6; b.until = Math.max(b.until, clock + 2); }
  }
  /* The one with the notifications opens them (notice.js). Whoever goes on poking means the buddy: from cross on it is about that again. */
  const bell = f => { try { return window.Notice && Notice[f] ? Notice[f] : null; } catch (e) { return null; } }, ring = (b, key) => { const n = bell('tap'); if (!n) return; if (b.temper.mad || b.temper.n >= BR.CROSS) Notice.leave(); else n(b.kind, key); };
  /* How it stands there meanwhile: its back to the person, arms folded, one foot tapping, and now and then a look over the shoulder. */
  function sulk(b, g) {
    b.face = 'angry'; b.until = clock + 1; b.next = clock + 2; if (b.move || b.moves.length || b.tx !== null) return;
    g.yaw = clock % 4.4 > 3.5 ? 2 : 3.9; g.armL = g.armR = 1.15; g.swL = g.swR = 1.35; g.legR = Math.max(0, Math.sin(clock * 9)) * .5; if (clock > b.fume) { b.fume = clock + 1.5; puff(b); }
  }

  /* ---------- hands: stroke, carry, right-click ---------- */
  function hands(b) {
    let from = null, far = false, hold = 0, since = 0, tapped = 0, opening = 0; const h = b.hit;
    h.addEventListener('pointerdown', e => { if (e.button) return; h.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, dx: e.clientX - b.x, dy: innerHeight - e.clientY - P.floor - b.y * P.s }; far = false; since = Date.now(); clearTimeout(hold); hold = setTimeout(() => { if (from && !far) ready(b); }, BR.HOLD); });
    h.addEventListener('pointermove', e => {
      if (!from) return; if (!far && Math.hypot(e.clientX - from.x, e.clientY - from.y) < (b.charge ? 18 : 6)) return; if (!far) { far = true; clearTimeout(hold); b.charge = 0; b.fly = null; b.held = true; b.asleep = false; b.temper = BR.EVEN; b.face = ((OWN[b.kind].pick || [])[0]) || 'surprised'; b.until = 1e9; b.moves = []; b.move = null; b.path = []; b.tx = null; fit(true); talk(b, 'pick'); }
      const x = lim(e.clientX - from.dx, 40, P.w - 40), y = Math.max(0, (innerHeight - e.clientY - P.floor - from.dy) / P.s); b.vx = b.vx * .7 + (x - b.x) * 12 * .3; b.x = x; b.y = y; b.vy = 0;
    });
    const end = e => { clearTimeout(hold); if (!from) return; from = null; if (far) { b.held = false; b.fell = b.y > .6; b.vx = lim(b.vx, -900, 900); b.until = clock + 1.2; low(); }
      else if (b.charge) { b.charge = 0; if (e.type === 'pointerup') launch(b, BR.push(Date.now() - since)); else b.until = clock; }
      /* A finger cannot right-click: twice in a row opens the menu, a moment later, because somebody who goes on tapping means something else. */
      else if (e.type === 'pointerup') {
        const now = Date.now(), twice = e.pointerType === 'touch' && now - tapped < 400 && !opening && b.temper.n < 2, { clientX, clientY } = e; clearTimeout(opening); opening = 0; tapped = now;
        if (twice) opening = setTimeout(() => { opening = 0; tapped = 0; b.temper = BR.EVEN; menu(b, clientX, clientY); }, 320); if (!b.fly) { prod(b); ring(b); }
      } };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); prod(b); ring(b, true); } });
    h.addEventListener('contextmenu', e => { e.preventDefault(); if (e.pointerType !== 'touch') { const r = h.getBoundingClientRect(); menu(b, e.clientX || r.left + 20, e.clientY || r.top + 20); } });
  }
  /* Held down it gets ready, let go it takes off, and a parachute brings it back to its corner. Not while somebody rests their eyes, and not for people who asked for less motion. */
  function ready(b) { if (Motion.calm() || (caring && caring.till) || b.fly || b.fell || b.y > 1.2) return; b.charge = clock; b.temper = BR.EVEN; b.drip = clock + .35; b.asleep = false; b.face = 'strain'; b.until = 1e9; b.moves = []; b.move = null; b.path = []; b.tx = null; b.spin = b.flip = b.roll = 0; }
  function launch(b, push) {
    fit(true); b.fly = { s: 0, high: Math.max(2.5, ((P.h - P.floor) / P.s - b.r.h - 2) * push), x: b.x }; b.face = 'excited'; b.until = 1e9; b.vsq += 5; for (let i = 0; i < 3; i++) puff(b, 0); talk(b, 'fly');
    crew.forEach(x => { if (x !== b && here(x) && !x.asleep && !x.move) { x.face = 'surprised'; x.until = clock + 1.6; } });
  }
  function rename(k) { openSettings(null, 'buddy'); setTimeout(() => { const n = document.getElementById('bdn-' + k); if (n) { n.scrollIntoView({ block: 'center' }); n.focus(); n.select(); } }, 450); }
  function menu(b, x, y) { openMenu(b.hit, [{ v: 'name', l: _t('Rename') }, { v: 'who', l: _t('Choose buddies') }, { v: 'nap', l: b.asleep ? _t('Wake up') : _t('Take a nap') }, ...(away.some(k => chosen().includes(k)) ? [{ v: 'back', l: _t('Call the others back'), hint: 'B', cls: 'sep' }, { v: 'home', l: _t('Send home') }] : crew.length > 1 ? [{ v: 'home', l: _t('Send home'), cls: 'sep' }, { v: 'all', l: _t('Send everyone home'), hint: 'B' }] : [{ v: 'home', l: _t('Send home'), hint: 'B', cls: 'sep' }]), ...(bell('lines') ? Notice.lines(b.kind) : [])], { at: { x, y }, pick: v => { if (bell('picked') && Notice.picked(v)) return; if (v === 'name') rename(b.kind); if (v === 'who') { openSettings(null, 'buddy'); setTimeout(() => { const n = document.querySelector('.bd-who'); if (n) n.scrollIntoView({ block: 'center' }); }, 450); } if (v === 'nap') { if (b.asleep) feel(b, 'wake', {}, true); else nap(b); } if (v === 'home') send([b.kind]); if (v === 'all') send(chosen()); if (v === 'back') back(); } }); }
  const nap = b => { b.asleep = true; b.temper = BR.EVEN; b.face = 'sleepy'; b.until = 1e9; b.moves = []; b.move = null; b.path = []; b.tx = null; if (speaker === b && !(caring && caring.till)) hush(); };

  /* ---------- snacks ----------
     Finished work brings one, see food-rules.js: it flies from the click to a plate beside the buddies. A click on the plate and everybody
     who is there gets a share; dragged to one of them, only that one eats and the others look on. Nobody is ever hungry, and nobody asks for food.
     served: what is on the plate, tossed: what is in the air, grab: what a hand holds. */
  const F = window.BuddyFood, FR = window.FoodRules, FULL = .74, BITES = [[.45, .46], [.95, .3], [1.45, 0]]; let served = [], tossed = [], grab = null, dish = null, laid = false, pressed = null;
  addEventListener('pointerdown', e => { pressed = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true); const justNow = () => !!pressed && Date.now() - pressed.t < 4000;
  /* From the window to the stage: x in px, y in the buddies' own measure. */
  const stand = (x, y) => ({ x, y: (innerHeight - y - P.floor) / P.s }), spot = () => crew.length ? home(crew[0]) - (P.phone ? 66 : 92) : P.w - 150;
  const lies = p => { const l = served.slice(-FR.SHOW), i = l.indexOf(p), s = FR.lay(l.length); return i < 0 ? null : { x: dish.x + s.at[i][0] * P.s, y: s.at[i][1] + .13, z: s.at[i][2] - .9, s: s.size }; }, onto = p => lies(p) || { x: dish.x, y: .3, z: -1, s: .3 };
  const mouth = b => ({ x: b.x + Math.sin(b.cur.yaw * .8) * .9 * P.s, y: b.y + b.lift + 1.32 - FULL, z: 1.7, s: FULL });
  function toss(o) { scene.add(o.m); tossed.push({ t: -(o.lag || 0), up: 1.4, d: .8, turn: TAU, ...o }); if (P.h <= LOW) fit(true); }
  function table() {
    if (dish) return; const T = B.T, g = F.plate(T), shade = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shades, transparent: true, depthWrite: false })); shade.renderOrder = -1; g.scale.setScalar(.001); scene.add(g, shade);
    const h = document.createElement('button'); h.type = 'button'; h.className = 'bd-dish'; h.innerHTML = '<i></i>'; h.hidden = true; el.append(h); dish = { g, shade, h, x: spot(), k: 0, vk: 0, sq: 0, vsq: 0 }; offer(h);
  }
  function label() { if (!dish) return; const n = served.length; dish.h.hidden = !n || !crew.length; dish.h.firstChild.textContent = n > 1 ? n : ''; dish.h.setAttribute('aria-label', _t`${n} snack${n > 1 ? 's' : ''} for your buddies. Click to share, drag to feed one.`); dish.h.title = keys.matches ? _t('Click to share, drag to feed one') : ''; }
  /* The plate as the schedule says it should be. mine: this person has just done something, so it comes from there. What was there before the page was opened simply lies there. */
  function serve(mine) {
    if (!me || !ren) return; table(); const want = FR.snacks(liveTasks(), { now: Date.now(), fed: Look.get().fed }), now = new Set(want.map(w => w.key)), still = !laid || Motion.calm() || !crew.length; laid = true;
    served.filter(p => !now.has(p.key)).forEach(p => { served = served.filter(x => x !== p); tossed = tossed.filter(x => x.p !== p); if (grab && grab.p === p) grab = null; if (p.m.visible) cloud(p.m.position.x, p.m.position.y + .3); scene.remove(p.m); low(); });
    want.filter(w => !served.some(p => p.key === w.key)).forEach((w, i) => {
      const m = F.model(B.T, w.food), p = { ...w, m, on: still }; served.push(p); if (still) return scene.add(m);
      const from = mine && justNow() ? stand(pressed.x, pressed.y) : { x: dish.x, y: innerHeight / P.s + 1 }; m.scale.setScalar(.01);
      toss({ m, p, from: { ...from, z: 2, s: .3 }, to: () => onto(p), d: mine ? .95 : .7, lag: .18 + i * .16, end() { p.on = true; dish.vsq -= 2.4; low(); } });
    });
    label();
  }
  const cloud = (x, y) => { if (!Motion.calm()) [-1, 0, 1].forEach(s => bit('puff', x + s * .2, y, 1, { color: '#FFFFFF', a: .8, vx: s * 1.1, vy: .8, grow: 1.2, life: .5 })); };
  const crumbs = (b, food) => { if (!Motion.calm()) for (let i = 0; i < 7; i++) bit('drop', b.x / P.s + between(-.2, .2), b.y + 1.15, 2, { color: F.CRUMB[food], vx: between(-1.9, 1.9), vy: between(1.4, 3.4), g: 11, life: between(.45, .75) }); };

  /* One snack: for one of them, or shared by all who are there. held: it comes from the hand, not from the plate. */
  function share(only, held) {
    const p = held || served.filter(x => x.on).at(-1), who = only ? [only] : crew.filter(here); if (!p || !who.length || (caring && caring.till)) return false;
    const from = held ? { x: grab.x, y: grab.y, z: 2, s: FULL } : onto(p), lead = who.find(b => FR.LOVES[b.kind] === p.food) || any(who); served = served.filter(x => x !== p); if (held) grab = null; dish.vsq += 2.2; label();
    who.forEach((b, i) => {
      const m = i ? p.m.clone(true) : p.m, o = { food: p.food, lead: b === lead, alone: !!only && crew.length > 1 }; m.visible = true; if (Motion.calm()) { scene.remove(m); return glad(b, o); }
      Object.assign(b, { asleep: false, moves: [], move: null, path: [], tx: null, fast: false, face: 'excited', until: clock + 3, next: clock + 7, temper: BR.EVEN }); toss({ m, b, from, to: () => mouth(b), d: held ? .22 : .62, up: held ? .1 : 1.5, lag: held ? 0 : i * .13, turn: held ? 0 : TAU, end: () => bite(b, m, o) });
    });
    if (who.length > 1 && !caring) hush(); Look.set({ fed: [...Look.get().fed, p.key] }); return true;
  }
  function bite(b, m, o) {
    low(); if (!crew.includes(b)) return scene.remove(m); if (b.food) scene.remove(b.food.m); b.food = { ...o, m, at: clock, n: 0, s: FULL }; Object.assign(b, { asleep: false, path: [], tx: null, moves: ['eat'], move: null, face: 'happy', until: clock + 2.4, next: clock + 8 });
    if (o.alone) { const l = crew.filter(x => x !== b && here(x) && !x.asleep && !x.food), one = any(l); l.forEach(x => Object.assign(x, { envy: b, moves: [], move: null, path: [], tx: null, face: 'surprised', until: clock + 1.1 })); if (one) setTimeout(() => crew.includes(one) && talk(one, 'envy'), 260); }
  }
  /* What it does when it has eaten its favourite. */
  const TREAT = { rat: 'twirl', ox: 'sway', tiger: 'punch', rabbit: 'dance', dragon: 'secret', snake: 'slither', horse: 'gallop', goat: 'sway', monkey: 'swagger', rooster: 'crow', dog: 'wag', pig: 'roll' };
  function glad(b, o) {
    const love = FR.LOVES[b.kind] === o.food; b.temper = BR.EVEN; b.face = love ? 'excited' : 'cute'; b.until = clock + (love ? 5 : 3.5); b.moves = Motion.calm() ? [] : love ? ['hop', TREAT[b.kind], 'hop'] : ['hop', 'giggle']; b.move = null; hearts(b); if (love) paper(b, 22); if (o.lead) talk(b, love ? 'love' : 'eat');
    crew.forEach(x => { if (x.envy === b) { x.envy = null; x.face = 'cute'; x.until = clock + 2; } });
  }
  /* What they look at: the snack in somebody's hand, the one that is coming, or the lucky one. */
  function eyes(b) { if (grab) return { x: grab.x, y: grab.y - 1 }; const o = tossed.find(x => x.t > 0 && (x.b === b || (!x.b && !b.food))); return o ? { x: o.m.position.x * P.s, y: o.m.position.y - 1 } : b.envy && b.envy.food ? { x: b.envy.x, y: 0 } : null; }
  const reach = () => grab && crew.filter(b => here(b) && !b.food && Math.abs(grab.x - b.x) < 66 && grab.y < b.r.h + 1).sort((a, b) => Math.abs(grab.x - a.x) - Math.abs(grab.x - b.x))[0];
  function crave(b, g) {
    if ((grab && reach() === b) || tossed.some(o => o.b === b && o.t > 0)) Object.assign(g, { arc: 0, mo: 1, mw: .72, mc: .8, browY: .1, lid: -.15, armL: 1.5, armR: 1.5, blush: 1 });
    else if (grab && !b.asleep) Object.assign(g, { arc: 0, mo: .3, mw: .5, mc: .7, lid: -.1 }); else if (b.envy && b.face === 'calm') Object.assign(g, FACE.sad);
  }
  /* Something is on its way: then every frame counts, and the picture is as high as the window. */
  const cooking = () => !!grab || tossed.length > 0 || crew.some(b => b.food) || (!!dish && Math.abs(dish.vk) + Math.abs(dish.vsq) > .01);
  function kitchen(dt) {
    if (!dish) return; const want = served.length && crew.length ? 1 : 0, to = f => 1 - Math.exp(-dt * f); dish.x = dish.k < .02 ? spot() : dish.x + (spot() - dish.x) * to(6);
    dish.vk += ((want - dish.k) * 170 - dish.vk * 15) * dt; dish.k = Math.max(0, dish.k + dish.vk * dt); dish.vsq += (-190 * dish.sq - 13 * dish.vsq) * dt; dish.sq = lim(dish.sq + dish.vsq * dt, -.3, .3);
    const k = Math.max(.001, dish.k) * .84; dish.g.position.set(dish.x / P.s, .01, -.9); dish.g.scale.set(k * (1 - dish.sq * .4), k * (1 + dish.sq * 2), k); dish.g.visible = dish.shade.visible = dish.k > .02; dish.shade.position.set(dish.x / P.s, .02, -2); dish.shade.scale.set(2.1 * k, .5 * k, 1); dish.h.style.transform = `translate(${dish.x - 36}px,${-P.floor}px)`;
    served.forEach(p => {
      if (!p.on) return; const l = lies(p), m = p.m; m.visible = !!l; if (!l) return; const x = l.x / P.s, y = l.y * dish.k + dish.sq * .5, s = Math.max(.001, l.s * dish.k), f = p.set ? to(12) : 1; p.set = true;
      m.position.set(m.position.x + (x - m.position.x) * f, m.position.y + (y - m.position.y) * f, m.position.z + (l.z - m.position.z) * f); m.scale.setScalar(m.scale.x + (s - m.scale.x) * f); m.rotation.z *= 1 - f;
    });
    const ended = []; tossed = tossed.filter(o => {
      o.t += dt; o.m.visible = o.t >= 0; if (o.t < 0) return true; const u = lim(o.t / o.d), e = ease(u), a = o.from, z = o.to(); o.m.position.set((a.x + (z.x - a.x) * e) / P.s, a.y + (z.y - a.y) * e + o.up * 4 * u * (1 - u), 2.4 + (z.z - 2.4) * e); o.m.scale.setScalar(a.s + (z.s - a.s) * e); o.m.rotation.z = -o.turn * (1 - e); if (o.p) o.p.set = true;
      if (o.b && o.d - o.t < .16 && !o.hop) { o.hop = true; if (o.up > 1) jump(o.b, 3.2); } if (u < 1) return true; o.m.rotation.z = 0; ended.push(o.end); return false;
    }); ended.forEach(f => f());
    crew.forEach(b => {
      const f = b.food; if (b.envy && b.face === 'calm' && !b.envy.food) b.envy = null; if (!f) return; const t = clock - f.at, next = BITES[f.n]; if (next && t > next[0]) { f.n++; f.s = next[1]; crumbs(b, f.food); b.vsq -= 1.5; }
      const at = mouth(b), s = f.m.scale.x + (f.s - f.m.scale.x) * to(26); f.m.scale.setScalar(Math.max(.001, s)); f.m.position.set(at.x / P.s, at.y + FULL - s * .98 + Math.sin(clock * 17) * .03, 1.7); f.m.rotation.z = Math.sin(clock * 9) * .07; if (t > 1.8) { scene.remove(f.m); b.food = null; glad(b, f); }
    });
    if (grab) { const m = grab.p.m; m.visible = true; m.position.set(grab.x / P.s, grab.y, 2.4); m.scale.setScalar(m.scale.x + (FULL - m.scale.x) * .3); m.rotation.z = lim(-grab.v * .02, -.5, .5); grab.v *= .85; }
  }
  /* The hand at the plate. */
  function offer(h) {
    let from = null, far = false; const at = e => { const s = stand(e.clientX, e.clientY); return { x: s.x, y: Math.max(0, s.y - .4) }; };
    h.addEventListener('pointerdown', e => { if (e.button) return; h.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY }; far = false; });
    h.addEventListener('pointermove', e => {
      if (!from) return; const q = at(e);
      if (!far) {
        if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return; far = true; const p = served.filter(x => x.on).at(-1); if (!p || (caring && caring.till)) return; p.on = false; grab = { p, ...q, v: 0 }; fit(true);
        crew.forEach(b => { if (here(b) && !b.food) Object.assign(b, { asleep: false, moves: [], move: null, path: [], tx: null, next: clock + 9 }); });
      }
      if (grab) { grab.v += q.x - grab.x; grab.x = q.x; grab.y = q.y; }
    });
    const end = e => {
      if (!from) return; from = null; if (!far) { if (e.type === 'pointerup') share(); return; } if (!grab) return; const b = e.type === 'pointerup' && reach(), { p, x, y } = grab; if (b && share(b, p)) return;
      grab = null; toss({ m: p.m, p, from: { x, y, z: 2, s: FULL }, to: () => onto(p), d: .45, up: .5, turn: 0, end() { p.on = true; dish.vsq -= 1.8; low(); } });
    };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) share(); } });
  }

  /* ---------- every frame ---------- */
  const SLOW = new Set(['lid', 'low', 'brow', 'browY', 'mw', 'mc', 'mo', 'blush', 'glow', 'lx', 'ly', 'hold']);
  /* New Year: a sparkler, one after the other and never all the time. */
  const sparkles = b => newYear && !Motion.calm() && (clock + crew.indexOf(b) * 8.5) % 26 < 12;
  /* The animal of the year holds up a string of firecrackers and a scroll, as long as it does not need its hands for something else. */
  function carry(b, g) {
    const spark = sparkles(b); if ((b.kind !== ofYear && !spark) || !here(b) || b.move || b.job || b.asleep || b.held || b.fly || b.food || b.charge || b.chute > 0 || b.y > 0 || b.temper.mad || g.cup || g.bowl || g.reach) return;
    g.hold = 1; if (spark) { /* Drawn slowly through the air, as one does. */ g.armR = 1.72 + Math.sin(clock * 2.1) * .2; g.swR *= .3; return; }
    g.armL = 1.62 + Math.sin(clock * 1.5) * .03; g.armR = 1.5; g.swL *= .12; g.swR *= .12;
  }
  /* Gold circles around it, and now and then the firecrackers go off for a second: sparks and torn red paper. Gives back how much they shake, 0 to 1. */
  function festive(b, dt, calm) {
    if (newYear && here(b) && !calm && b.cur.hold > .6) {
      b.r.shine(dt); if (Math.random() < dt * 22) { const a = Math.random() * TAU, out = b.cur.armR - 1.5; bit('glint', b.x / P.s + b.side + 1.3 + out * .1, b.y + 1.75 + out * .5, 1.9, { color: any(['#FFC93C', '#FFE27A', '#F2A93A']), vx: Math.cos(a) * between(.6, 1.9), vy: Math.sin(a) * between(.6, 1.9) + .4, g: 3.4, spin: 5, life: between(.35, .7) }); }
      return 0;
    }
    if (b.kind !== ofYear || !here(b)) return 0;
    b.r.shine(calm ? 0 : dt); if (calm || b.cur.hold < .95) { b.bang = Math.max(b.bang, clock + 2); return 0; }
    if (clock < b.bang) return 0; if (clock > b.bang + 1.5) { b.bang = clock + between(14, 24); return 0; }
    const x = b.x / P.s + b.side - 1.02, y = b.y + .95 - (clock - b.bang) * .2;
    if (Math.random() < dt * 34) {
      const a = Math.random() * TAU, at = between(-.75, 0); bit('flash', x, y + at, 1.9, { color: any(['#FFF3B8', '#FFD45A']), a: .95, grow: 3, spin: .1, life: .14 });
      for (let i = 0; i < 2; i++) bit('glint', x, y + at, 1.95, { color: any(['#FFC93C', '#FFE27A', '#F29A2E']), vx: Math.cos(a + i * 2) * between(1, 2.6), vy: Math.sin(a + i * 2) * between(1, 2.6), g: 4, spin: 5, life: between(.3, .55) });
      bit('shred', x, y + at, 1.8, { color: any(['#D8232A', '#E8443F', '#B3161C']), vx: between(-1.7, 1.7), vy: between(.4, 2.8), g: 6, drag: 1.4, spin: between(5, 12), life: between(1, 1.7) });
    }
    return 1;
  }
  function live(b, dt) {
    const calm = Motion.calm(), r = b.r; if (clock > b.until) { b.face = 'calm'; b.until = 1e9; } const g = { ...B.REST, ...r.base, ...FACE[b.face] }; b.lift = b.side = 0;
    /* one movement after the other */
    if (!b.move && b.moves.length && !b.held) { b.move = b.moves.shift(); b.since = clock; b.shot = false; b.drip = .3; b.beat = -1; b.spin = b.flip = b.roll = 0; const m = MOVE[b.move]; if (m.at) m.at(b); if (DANCES.includes(b.move)) { b.path = []; b.tx = null; talk(b, b.move === 'fan' ? 'fan' : 'dance'); } }
    if (b.move) { const m = MOVE[b.move], s = clock - b.since; if (s >= m.d) { b.move = null; b.spin = b.flip = b.roll = 0; } else if (m.run) m.run(b, s, s / m.d, g); }
    if (b.job) { const m = b.job.step(dt, g); b.face = m.face; b.until = 1e9; b.x = m.x; b.y = m.y; b.vx = b.vy = 0; if (m.done) finish(b); }
    const cooling = !!b.temper.mad && here(b), heat = b.temper.mad ? (b.move === 'fan' ? .25 : 1) : b.temper.n >= BR.CROSS && Date.now() - b.temper.at < 4000 ? .45 : 0;
    if (cooling && Date.now() >= b.temper.mad) feel(b, 'peace', {}, !speaker || speaker === b); else if (cooling) sulk(b, g);
    if (Math.abs(heat - b.heat) > .004) { b.heat += (heat - b.heat) * (1 - Math.exp(-dt * (heat > b.heat ? 6 : 2))); r.heat(b.heat); }
    /* on its own: a few steps, or something it likes to do. While one of them dances the others stay where they are and watch. */
    if (!cooling && !crew.some(x => DANCES.includes(x.move)) && !b.move && !b.moves.length && here(b) && !b.asleep && b.tx === null && !b.path.length && clock > b.next && !calm) { b.next = clock + between(4, 9); const c = Math.random(); if (c < .55) b.path = [roam(b)]; else if (c < .8) b.moves = [any(TOY[b.kind])]; else b.moves = [any(['hop', 'look', 'stretch'])]; if (['tiger', 'horse', 'dog'].includes(b.kind) && c < .2) b.fast = true; }
    /* Whatever kept it, it does not stay out there: back to its corner. */
    if (here(b) && b.y === 0 && b.tx === null && !b.path.length && !DANCES.includes(b.move) && Math.abs(home(b) - b.x) > 6 && b.x < P.w - 40) b.path = [home(b)];
    if (b.tx === null && b.path.length) { b.tx = b.path.shift(); const d = Math.abs(b.tx - b.x); b.fast = b.fast || d > 100; b.top = BR.pace(d, { walk: PACE[b.kind], run: P.phone ? 330 : 560, back: Math.abs(b.tx - home(b)) < 1, fast: b.fast }); }
    if (b.tx !== null && here(b)) {
      const d = b.tx - b.x, go = Math.sign(d) * (calm ? Math.abs(d) : BR.stride(Math.abs(d), b.top, dt)); b.x += go; b.vx = dt ? go / dt : 0; b.step += Math.abs(go) / (b.fast ? 26 : 13); const k = Math.sin(b.step), amp = b.fast ? 1.05 : .6;
      g.yaw = Math.sign(d) * (b.fast ? 1.15 : .95); g.legL = k * amp; g.legR = -k * amp; g.swL = -k * amp * .9; g.swR = k * amp * .9; g.lean += b.fast ? .2 : .05; g.tip += Math.cos(b.step) * .06; b.lift = Math.abs(Math.cos(b.step)) * (b.fast ? .16 : .07);
      if (Math.abs(b.tx - b.x) < .8) { b.tx = null; if (!b.path.length) { b.fast = false; b.next = clock + between(2.5, 6); } }
    } else if (here(b) && Math.abs(b.vx) > 1 && b.y > 0) { b.x = lim(b.x + b.vx * dt, 40, P.w - 40); } else if (!b.held) b.vx = 0;
    /* gravity, and the soft landing */
    if (b.held) { const k = Math.sin(clock * 20); g.armL = 2.2 + k * .5; g.armR = 2.2 - k * .5; g.legL = k * .7; g.legR = -k * .7; g.tip += lim(-b.vx * .0016, -.6, .6); b.vx *= 1 - 5 * dt; }
    else if (b.fly) {
      const y = b.y, f = BR.flight(b.fly.s += dt, b.fly.high), swing = Math.sin((b.fly.s - .8) * 2.6) * f.open * lim(f.y / 2), end = Math.min(home(b), P.w - 1.6 * P.s - 20); b.y = f.y; b.x = b.fly.x + (end - b.fly.x) * ease(lim(b.fly.s / 2.4)) + swing * 14; b.vx = swing * 60; b.vy = dt ? (f.y - y) / dt * .3 : 0;
      if (f.up) { g.armL = g.armR = .12; g.sq += .1; g.mo = 1; for (let i = 0; i < 2; i++) bit('puff', b.x / P.s + between(-.4, .4), b.y - .2, .3, { color: any(['#FFD75E', '#FF9B3D', '#FF7A2F', '#FFFFFF']), a: .9, vx: between(-.6, .6), vy: -2.5, grow: -1.4, life: .45 }); }
      else { g.armL = g.armR = 2.5; g.legL = Math.sin(clock * 3.1) * .5; g.legR = Math.sin(clock * 3.1 + 1.4) * .5; g.tip += swing * .17; if (b.face === 'excited' && b.fly.s > 1.6) b.face = 'happy'; }
      b.chute = f.open; if (f.done) { b.fly = null; b.vx = b.vy = 0; b.vsq -= 2.6; feel(b, 'land', {}, true); }
    }
    else if (!b.job && (b.y > 0 || b.vy > 0)) { b.vy -= 21 * dt; b.y += b.vy * dt; if (b.y <= 0) { b.vsq -= lim(-b.vy * .42, 0, 6); b.y = 0; const hard = -b.vy; b.vy = b.fell && hard > 7 ? hard * .32 : 0; if (b.fell && !b.vy) { b.fell = false; feel(b, 'land', {}, true); low(); } } }
    if (b.charge) { const k = lim((clock - b.charge) / 1.1); g.sq -= .06 + .24 * k; g.lean += .1 * k; g.tip += Math.sin(clock * 62) * (.02 + .05 * k); g.armL = g.armR = .5 + .5 * k; if (clock > b.drip) { b.drip = clock + .2 - .1 * k; puff(b, 0); } }
    if (!b.fly && b.chute > 0) { b.chute = Math.max(0, b.chute - dt * 4); if (!b.chute) low(); } r.fly(b.chute, b.fly && b.fly.s < .8 ? 1 - b.fly.s / .8 * .5 : 0, clock);
    b.vsq += (-190 * b.sq - 13 * b.vsq) * dt; b.sq = lim(b.sq + b.vsq * dt, -.3, .3); g.sq += b.sq; if (b.asleep) g.sq += Math.sin(clock * 1.8) * .025; else g.sq += Math.sin(clock * 2.3 + b.r.w * 9) * .009;
    /* ears, leaf and lamp come after the body */
    const w = b.wob; w.vx += (-120 * (w.x - lim(b.vx * .0016, -.9, .9)) - 7 * w.vx) * dt; w.x += w.vx * dt; w.vy += (-150 * (w.y - lim(-b.vy * .07, -.7, .7)) - 7 * w.vy) * dt; w.y += w.vy * dt;
    /* eyes: they follow the pointer, and blink */
    if (!b.asleep) { g.lx = b.tx !== null ? 0 : lim((mouse.x - b.x) / 420, -1, 1); g.ly = lim((innerHeight - mouse.y - P.floor - 1.4 * P.s) / 420, -.8, 1); const star = crew.find(x => x !== b && (x.fly || DANCES.includes(x.move))) || eyes(b); if (star) { g.lx = lim((star.x - b.x) / 160, -1, 1); g.ly = lim((star.y - b.y) / 5, -.8, 1); } if (g.yaw === 0) g.yaw = g.lx * .28; } if (clock > b.blink) { if (clock > b.blink + .13) b.blink = clock + between(1.8, 5); else if (!g.arc) g.lid = Math.max(g.lid, 1); }
    crave(b, g); carry(b, g); const c = b.cur; for (const k in g) if (typeof g[k] === 'number') { const f = k === 'arc' || k === 'wink' ? 1 : 1 - Math.exp(-dt * (k === 'lid' ? 34 : k === 'yaw' ? 11 : SLOW.has(k) ? 13 : 24)); c[k] += (g[k] - c[k]) * f; } c.lamp = g.lamp; b.flash *= Math.exp(-dt * 7);
    const bang = festive(b, dt, calm);
    // Near the edge of the window a dance steps in first, or an arm would be cut off.
    b.room += ((DANCES.includes(b.move) ? Math.max(0, b.x - P.w + 2.1 * P.s) : 0) - b.room) * (1 - Math.exp(-dt * 14)); b.side -= b.room / P.s;
    r.root.position.x = b.x / P.s + b.side; r.pose({ ...c, y: b.y + b.lift, yaw: c.yaw + b.spin, flip: b.flip, roll: b.roll, flash: b.flash, pop: bang }, clock, w); const up = b.y + b.lift; b.shade.position.set(b.x / P.s + b.side, .03, -2); b.shade.scale.set(2.3 * r.w / (1 + up * .16), .5 / (1 + up * .16), 1); b.shade.material.opacity = 1 / (1 + up * .9);
    const hw = r.w * 1.7 * P.s, hh = r.h * P.s; b.hit.style.cssText = `width:${hw}px;height:${hh}px;transform:translate(${b.x - hw / 2}px,${-(P.floor + up * P.s)}px)${b.job ? ';pointer-events:none' : ''}`; b.headAt = P.floor + up * P.s + hh; b.hitW = hw;
  }
  function tick(now) {
    raf = requestAnimationFrame(tick); if (document.hidden || tutored()) { last = 0; return; } const dt = last ? Math.min(.05, (now - last) / 1000) : .016; frame++;
    /* Nothing much going on: every second frame is enough. */
    if (frame % 2 && !bits.length && !cooking() && crew.every(b => !b.move && here(b) && !b.chute && b.tx === null && b.y === 0)) return; last = now; clock += dt; crew.forEach(b => live(b, dt)); if (bins.length) early(); kitchen(dt); drift(dt); follow(); if (bell('follow')) Notice.follow(); { const at = crew.map(b => b.x / P.s); if (at.length) scene.userData.cover(Math.min(...at), Math.max(...at)); } ren.render(scene, cam);
  }

  /* ---------- their page in Settings, and their faces in its list ---------- */
  const glance = () => set.on ? `<span class="nf">${set.who.map(k => `<img src="${B.picture(k)}" alt="${esc(set.names[k] || L[k].name)}">`).join('')}</span>` : _t('Off');
  function change(o) { Look.set({ buddy: { ...set, ...o } }); if (document.querySelector('#setOv.show')) Look.panel(); }
  function panel() {
    const row = (label, body, id) => `<div class="gr"><label for="${id}">${label}</label><div class="gv">${body}</div></div>`;
    return `<div class="grp" data-key="bdg">${row(_t('Show at the bottom right'), `<span class="sw"><input type="checkbox" id="bdOn" ${set.on ? 'checked' : ''}><i></i></span>`, 'bdOn')}<div class="bd-who" role="group" aria-label="${_t('Who')}">${BR.KINDS.map(k => { const on = set.who.includes(k); return `<button type="button" class="bd-c${on ? ' on' : ''}" data-bd="${k}" aria-pressed="${on}"><img src="${B.picture(k)}" alt="" width="132" height="132" loading="lazy"><i>${L[k].sex}</i><b>${esc(set.names[k] || L[k].name)}</b>${set.names[k] ? '' : `<em>${L[k].en}</em>`}<small>${_t(L[k].about)}</small></button>`; }).join('')}</div>${set.who.map(k => row(`<img class="bd-f" src="${B.picture(k)}" alt="">${_t('Name')}`, `<input id="bdn-${k}" data-bdn="${k}" class="bd-n" maxlength="${BR.NAME}" autocomplete="off" placeholder="${given(k)}" value="${esc(set.names[k] || '')}">`, 'bdn-' + k)).join('')}${row(_t('Talks'), `<select id="bdTalk"><option value="all"${set.talk === 'all' ? ' selected' : ''}>${_t('After everything you do')}</option><option value="big"${set.talk === 'big' ? ' selected' : ''}>${_t('Only at big moments')}</option></select>`, 'bdTalk')}${row(_t('Buddy speaks'), `<select id="bdSpeak">${[['en', 'English'], ['zh', '中文']].map(([v, l]) => `<option value="${v}"${tongue() === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`, 'bdSpeak')}${row(_t('Interactive responses'), `<span class="sw"><input type="checkbox" id="bdHelp" ${set.help ? 'checked' : ''}><i></i></span>`, 'bdHelp')}${row(_t('Looks after you'), `<select id="bdCare">${[['hour', _t('About every hour')], ['half', _t('About every half hour')], ['off', _t('Not at all')]].map(([v, l]) => `<option value="${v}"${set.care === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`, 'bdCare')}${set.care === 'off' ? '' : `<div class="bd-k" role="group" aria-label="${_t('What it reminds you of')}">${Object.entries(CARE).map(([k, l]) => `<button type="button" data-bdk="${k}" class="${set.skip.includes(k) ? '' : 'on'}" aria-pressed="${!set.skip.includes(k)}">${l}</button>`).join('')}</div>`}</div><p class="gf" data-key="bdf">${failed ? (B.T ? _t('This browser cannot show them.') : _t('Could not load them. Check the internet, then reload the page.')) : `${_t('Choose up to three. Leave a name empty to use its own. Finished work brings a snack:')} ` + (keys.matches ? _t('click') : _t('tap')) + ` ${_t('the plate to share it, or drag it to one of them.')} ` + (keys.matches ? _t('Click one to stroke it, drag it to carry it, right-click it for more. Hold it down and let go: it takes off. Press B to send them home or call them back.') : _t('Tap one to stroke it, drag it to carry it, tap it twice for more. Hold it down and let go: it takes off.'))}</p>`;
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-bd]'); if (!b) return; const k = b.dataset.bd, has = set.who.includes(k); if (!has && set.who.length >= MAX) { toast(_t('Three at a time. Tap one of them to send it home first.'), 3200); return; } away = away.filter(x => x !== k); store(); change({ on: true, who: has ? set.who.filter(x => x !== k) : [...set.who, k] }); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-bdk]'); if (!b) return; const k = b.dataset.bdk; change({ skip: set.skip.includes(k) ? set.skip.filter(x => x !== k) : [...set.skip, k] }); });
  document.addEventListener('change', e => { const n = e.target.dataset && e.target.dataset.bdn; if (n) { const v = e.target.value.trim(), names = { ...set.names }; if (v && v !== given(n)) names[n] = v; else delete names[n]; change({ names }); } if (e.target.id === 'bdCare') change({ care: e.target.value }); if (e.target.id === 'bdOn') { away = []; store(); change({ on: e.target.checked, who: set.who.length ? set.who : BR.DEFAULT.who }); } if (e.target.id === 'bdTalk') change({ talk: e.target.value }); if (e.target.id === 'bdSpeak') change({ speak: e.target.value }); if (e.target.id === 'bdHelp') change({ help: e.target.checked }); });
  /* For the notifications (notice.js): where the one that brings them stands. kind: the one that was chosen; when it is not here, whoever stands furthest right. home: its place, wherever it is walking now. */
  const bearer = kind => { const l = crew.slice(), b = l.find(x => x.kind === kind) || l.sort((x, y) => home(y) - home(x))[0]; return b ? { kind: b.kind, name: called(b.kind), hit: b.hit, x: b.x, home: home(b), top: b.headAt || 0, wide: b.hitW || 0, up: !!(b.fly || b.held) } : null; };
  return { bearer, stage: () => el, tab: () => tab && tab.classList.contains('show') ? tab : null, faces: () => set.on ? set.who.map(k => ({ kind: k, name: set.names[k] || L[k].name, pic: B.picture(k) })) : [], quiet: () => hush(), share: k => share(crew.find(b => b.kind === k)), plate: () => served.map(p => p.food), start, look, on, saw, bin, part, dress, wish, panel, glance, toggle, care, idle, chat, watch, WAIT, get: () => ({ ...set, away, mem }), crew: () => crew.map(b => ({ kind: b.kind, x: Math.round(b.x), y: +b.y.toFixed(2), face: b.face, move: b.move, asleep: !!b.asleep, fly: !!b.fly, job: b.job ? b.job.way : '', home: Math.round(home(b)) })), says: () => speaker ? say.innerText : '' };
})();
