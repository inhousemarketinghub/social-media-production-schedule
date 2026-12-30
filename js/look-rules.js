/* How each person wants to see the schedule: what gives a card its colour, which colours, which stage icons, the background,
   the calendar, when the phone reminds and of what, who keeps them company and what those have eaten, who they are, whom they
   invite to a shoot, what of the tutorial they have seen, and which notifications a buddy need not bring again.
   Pure functions, so Node can test them. In the page this is window.LookRules (LR). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./buddy-rules.js'), require('./profile-rules.js'), require('./food-rules.js'), require('./invite-rules.js'), require('./tutorial-rules.js'), require('./notice-rules.js'), require('./backdrop-rules.js')); else root.LookRules = make(root.BuddyRules, root.ProfileRules, root.FoodRules, root.InviteRules, root.TutorialRules, root.NoticeRules, root.BackdropRules); })(globalThis, function (BR, PR, FR, IR, TR, NR, BD) {
  /* No colour at all: the clear white glass of the Assets boxes. */
  const GLASS = 'glass', MAX_WEEKS = 8, MAX_ICON = 60000;
  const STAGES = ['pre', 'shoot', 'edit', 'design', 'post'], ICONS_FOR = [...STAGES, 'asset'];
  const DEFAULT = {
    by: 'type', type: { reels: '#70D4E5', post: '#F692BE', general: GLASS },
    stage: { pre: '#F7D368', shoot: '#F39E84', edit: '#B2D26C', design: '#BCA8E6', post: '#76D0BC' },
    icon: { pre: 'list', shoot: 'camera', edit: 'scissors', design: 'picture', post: 'upload', asset: 'folder' },
    weeks: 0, cover: false, remind: '08:00', bg: { mode: 'waves', c1: '#86D4E0', c2: '#F6AACC', c3: GLASS, speed: 10, opacity: 40 }, buddy: BR.DEFAULT, me: PR.DEFAULT, fed: [], cal: IR.DEFAULT, tour: TR.DEFAULT, lang: 'en', notify: { today: true, risk: true, late: true, week: true, plan: true, feedback: true }, bell: NR.DEFAULT, pic: BD.DEFAULT, festbg: true,
  };
  /* Behind the schedule. waves: it moves, still: the same colours at rest, clean: nothing at all. opacity: 0 to 100, how much the calendar and the other panels hide of what is behind them, a festival's snow included; at 100 nothing shows through.
     On a festival (festival.js) one thing moves behind the schedule (scenery.js), unless somebody switched that off (festbg), and the buddies dress up; the colours never change. */
  const BG_MODES = ['waves', 'still', 'clean'], SETS = [['Shoreline', '#86D4E0', '#F6AACC', GLASS], ['Peach', '#FFB08A', '#F9A3BC', GLASS], ['Matcha', '#A9D18E', '#E3E8A0', GLASS], ['Lavender', '#B9A8F2', '#9CCBF5', GLASS], ['Ocean', '#7FB2F0', '#7FDCC8', GLASS], ['Berry', '#EE92C2', '#B69CF0', GLASS], ['Latte', '#D9B08C', '#F0D3B4', GLASS], ['Candy', '#9DB4F5', '#F7A8C4', '#8FDCC0']];
  /* How fast the waves run, as a slider from 0 to FASTEST: 10 is the speed they always had, the ends are about three times slower and faster. */
  const FASTEST = 20, tempo = v => 3.5 ** ((v - 10) / 10), speedOf = v => { const n = v === '' || v === null || typeof v === 'object' ? NaN : Math.round(Number(v)); return n >= 0 && n <= FASTEST ? n : DEFAULT.bg.speed; };
  /* What one opacity makes of the parts of a panel. paper: its plain ground, pools: the colours at rest on it, sea: the moving water, fest: what moves inside the panel on a festival. At 40 it is as it always was. */
  const share = v => Math.max(0, Math.min(1, v)), opacityOf = v => { const n = v === '' || v === null || typeof v === 'object' || typeof v === 'boolean' ? NaN : Math.round(Number(v)); return n >= 0 && n <= 100 ? n : DEFAULT.bg.opacity; };
  const sheer = o => { const v = o / 100; return { paper: v, pools: share(v / .4), sea: share(1.25 * v), fest: +share((1 - v) / .6).toFixed(3) }; };
  /* The message says what is planned for today, so it can only come in the morning: every half hour from 6:00 to 12:00. */
  const TIMES = Array.from({ length: 13 }, (_, i) => `${String(6 + (i >> 1)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`), clock = t => t.replace(/^0/, '');
  /* The colours the cards were designed with keep the ink that was picked by eye. */
  const INK = { '#70D4E5': [8, 112, 138], '#F692BE': [186, 40, 106], '#84DA8E': [26, 124, 58], '#F7D368': [138, 102, 0], '#F39E84': [166, 62, 34], '#B2D26C': [82, 110, 16], '#BCA8E6': [98, 70, 146], '#76D0BC': [18, 108, 88] };
  const SWATCHES = [GLASS, '#70D4E5', '#8DB8F7', '#A9A4F5', '#CFA1EE', '#F692BE', '#F58E8E', '#F7B07A', '#F7D368', '#C6DC72', '#84DA8E', '#76D0BC', '#B9C3C7', '#2F4B8F', '#2D6A4F', '#8C2F4B'];

  /* ---------- colour ---------- */
  /* "70d4e5", "#7de" or "#70D4E5" -> "#70D4E5"; anything else -> "". */
  function hex(v) {
    const s = String(v ?? '').trim().replace(/^#/, ''), l = /^[0-9a-f]{3}$/i.test(s) ? [...s].map(c => c + c).join('') : s;
    return /^[0-9a-f]{6}$/i.test(l) ? '#' + l.toUpperCase() : '';
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), toHex = c => '#' + c.map(n => Math.round(n).toString(16).padStart(2, '0')).join('').toUpperCase();
  function toHsl(h) {
    const [r, g, b] = rgb(h).map(n => n / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo; if (!d) return { h: 0, s: 0, l };
    const s = d / (1 - Math.abs(2 * l - 1)), a = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: a * 60, s, l };
  }
  function fromHsl(h, s, l) { const f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return toHex([f(0), f(8), f(4)]); }
  const light = c => { const [r, g, b] = c.map(n => { const x = n / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const TEXT = [4, 50, 47], mix = (c, a) => c.map(n => n * a + 255 * (1 - a));
  /* What a card needs to be drawn in this colour. c: the glass, cd: its edge and icon, deep: so dark that the words on it turn white. */
  function paint(v) {
    if (v === GLASS) return { c: [255, 255, 255], cd: [95, 116, 112], glass: true, deep: false };
    const c = rgb(v), low = mix(c, .7), deep = contrast(low, TEXT) < 4.5; if (INK[v]) return { c, cd: INK[v], glass: false, deep };
    const k = toHsl(v); let l = Math.min(k.l, .42), cd = rgb(fromHsl(k.h, k.s, l)); while (l > .08 && contrast(cd, low) < 3.2) { l -= .02; cd = rgb(fromHsl(k.h, k.s, l)); }
    return { c, cd, glass: false, deep };
  }

  /* The six pools of the water in the chosen colours, per theme. c: colour, a: how much of it at most.
     The first two were picked by eye. Any other colour is made light enough (or, at night, dark enough) that the words on it stay easy to read. */
  const WASH = { '#86D4E0': { light: [[134, 212, 224], .5], dark: [[20, 140, 165], .34] }, '#F6AACC': { light: [[246, 170, 204], .44], dark: [[190, 60, 120], .36] } };
  const PAPER = { light: [251, 252, 250], dark: [14, 35, 33] }, SMALL = { light: [82, 103, 100], dark: [169, 186, 182] }, WHERE = { 1: [0, 0, 0, 0, 0, 0], 2: [0, 0, 1, 1, 0, 0], 3: [0, 2, 1, 1, 0, 2] };
  const over = (c, base, a) => c.map((n, i) => n * a + base[i] * (1 - a));
  /* What lies over it in some places: the light of the total in Workload, and of this week with its own grey. */
  const VEIL = { light: [[[255, 255, 255], .34], [[255, 232, 140], .58], [[255, 238, 170], .4]], dark: [[[255, 255, 255], .04], [[255, 184, 45], .15, [195, 209, 205]]] };
  const clear = (c, t) => contrast(c, SMALL[t]) >= 4.5 && VEIL[t].every(([o, a, text]) => contrast(over(o, c, a), text || SMALL[t]) >= 4.5);
  function wash(v, theme) {
    if (WASH[v]) return WASH[v][theme]; const k = toHsl(v), c = rgb(theme === 'dark' ? fromHsl(k.h, Math.min(k.s, .75), Math.max(.3, Math.min(k.l, .42))) : fromHsl(k.h, k.s, Math.max(k.l, .66)));
    let a = theme === 'dark' ? .36 : .52; while (a > .08 && !clear(over(c, PAPER[theme], a), theme)) a -= .02; return [c, a];
  }
  /* Where pools run into each other the water has a colour between them. The words stay readable there too. */
  const PARTS = []; for (let i = 0; i <= 10; i++) for (let j = 0; i + j <= 10; j++) PARTS.push([i / 10, j / 10, (10 - i - j) / 10]);
  function meet(l, t) {
    const ok = () => PARTS.every(k => { if (!l[2] && k[2]) return true; const sum = f => l.reduce((s, x, i) => s + f(x) * k[i], 0); return clear(over([0, 1, 2].map(n => sum(x => x[0][n])), PAPER[t], sum(x => x[1])), t); });
    if (l.length > 1) while (!ok() && l.some(x => x[1] > .08)) l = l.map(([c, a]) => [c, Math.max(.08, a - .02)]); return l;
  }
  function water(bg) { const l = [bg.c1, bg.c2, bg.c3].filter(v => v !== GLASS); if (bg.mode === 'clean' || !l.length) return null; return Object.fromEntries(['light', 'dark'].map(t => { const m = meet(l.map(v => wash(v, t)), t); return [t, WHERE[l.length].map(i => ({ c: m[i][0], a: m[i][1] }))]; })); }

  /* The same water at rest, as a CSS picture: every pool where it has its middle. k: how strong. CALM: under the moving water, and without it.
     a: how solid the paper under it is. */
  const SPOTS = ['44% 46% at 8% 96%', '50% 50% at 56% 80%', '40% 46% at 100% 84%', '42% 46% at 6% 20%', '50% 44% at 56% 6%', '42% 48% at 98% 26%'], PLAIN = { light: '251 252 250', dark: '14 35 33' }, CALM = { light: [.64, .92], dark: [.7, .92] };
  const rest = (w, t, k, a = 1) => (w ? w[t].map((o, i) => `radial-gradient(${SPOTS[i]},rgba(${o.c.map(Math.round)},${(o.a * k).toFixed(3)}),transparent)`) : []).concat(`rgb(${PLAIN[t]}/${a})`).join(',');

  /* ---------- what is stored ---------- */
  /* An uploaded icon is a small PNG the page drew itself. Anything else is not put on the page. */
  const isPicture = v => typeof v === 'string' && v.length <= MAX_ICON && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(v);
  const color = (v, d) => v === GLASS ? GLASS : hex(v) || d;
  const each = (of, from, fix) => Object.fromEntries(Object.entries(of).map(([k, d]) => [k, fix((from || {})[k], d)]));
  function withDefaults(raw, icons) {
    const o = raw && typeof raw === 'object' ? raw : {}, n = Math.round(Number(o.weeks));
    return {
      by: o.by === 'stage' ? 'stage' : 'type', type: each(DEFAULT.type, o.type, color), stage: each(DEFAULT.stage, o.stage, color),
      icon: each(DEFAULT.icon, o.icon, (v, d) => isPicture(v) || (typeof v === 'string' && Object.hasOwn(icons || {}, v)) ? v : d), weeks: n >= 1 && n <= MAX_WEEKS ? n : 0, cover: o.cover === true, remind: TIMES.includes(o.remind) ? o.remind : DEFAULT.remind,
      bg: { ...each(DEFAULT.bg, o.bg, color), mode: BG_MODES.includes((o.bg || {}).mode) ? o.bg.mode : DEFAULT.bg.mode, speed: speedOf((o.bg || {}).speed), opacity: opacityOf((o.bg || {}).opacity) }, buddy: BR.clean(o.buddy), me: PR.clean(o.me), fed: FR.clean(o.fed), cal: IR.clean(o.cal), tour: TR.clean(o.tour),
      /* The language of the page and of the messages on the phone (js/lang.js). */
      lang: o.lang === 'zh' ? 'zh' : 'en',
      /* What the phone tells (js/reminders.js). Only a plain no switches something off, here and in the cloud. */
      notify: each(DEFAULT.notify, o.notify, v => v !== false),
      /* Whether a buddy brings the notifications, which one, and what was opened or cleared (js/notice.js). */
      bell: NR.clean(o.bell),
      /* A picture of one's own behind the page (js/backdrop.js), and whether a festival may move something there. */
      pic: BD.clean(o.pic), festbg: o.festbg !== false,
    };
  }

  /* The guests of a shoot may have begun twice, on devices that could not see each other (invite-rules.js, join): then the two
     lists are joined instead of merged, because neither knows what the other took off. */
  const apart = (mine, theirs) => IR.apart(mine.cal, theirs.cal), rejoin = (mine, theirs) => ({ ...theirs, cal: IR.join(mine.cal, theirs.cal) });
  return { GLASS, MAX_WEEKS, MAX_ICON, STAGES, ICONS_FOR, DEFAULT, SWATCHES, TIMES, BG_MODES, FASTEST, tempo, sheer, SETS, CALM, water, rest, clock, hex, rgb, toHsl, fromHsl, contrast, paint, isPicture, withDefaults, apart, rejoin };
});
