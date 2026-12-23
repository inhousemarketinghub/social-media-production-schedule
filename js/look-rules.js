/* How each person wants to see the schedule: what gives a card its colour, which colours, which stage icons, the calendar,
   and when the phone reminds.
   Pure functions, so Node can test them. In the page this is window.LookRules (LR). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.LookRules = make(); })(globalThis, function () {
  /* No colour at all: the clear white glass of the Assets boxes. */
  const GLASS = 'glass', MAX_WEEKS = 8, MAX_ICON = 60000;
  const STAGES = ['pre', 'shoot', 'edit', 'design', 'post'], ICONS_FOR = [...STAGES, 'asset'];
  const DEFAULT = {
    by: 'type', type: { reels: '#70D4E5', post: '#F692BE', general: GLASS },
    stage: { pre: '#F7D368', shoot: '#F39E84', edit: '#B2D26C', design: '#BCA8E6', post: '#76D0BC' },
    icon: { pre: 'list', shoot: 'camera', edit: 'scissors', design: 'picture', post: 'upload', asset: 'folder' },
    weeks: 0, cover: false, remind: '08:00',
  };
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
    };
  }

  return { GLASS, MAX_WEEKS, MAX_ICON, STAGES, ICONS_FOR, DEFAULT, SWATCHES, TIMES, clock, hex, rgb, toHsl, fromHsl, contrast, paint, isPicture, withDefaults };
});
