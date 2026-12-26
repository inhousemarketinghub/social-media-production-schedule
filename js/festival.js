/* The festivals: on which days each one is on, and what the page looks like then. The buddies put something on (buddy-wear.js) and greet with it
   (buddy-moods.js), and the background takes the festival's colours and small drawings. The sister product has the same days, colours and drawings (lib/festival.ts there):
   change both. Pure: a date goes in, a festival comes out. In the page this is window.Festival. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Festival = make(); })(globalThis, function () {
  const FESTS = ["newyear", "cny", "valentine", "raya", "dragonboat", "midautumn", "merdeka", "halloween", "deepavali", "christmas"];
  /** Days that move from year to year. Chinese calendar: Hong Kong Observatory. Raya: the day expected in Malaysia. */
  const CNY = ["2026-02-17", "2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03", "2031-01-23", "2032-02-11", "2033-01-31", "2034-02-19", "2035-02-08", "2036-01-28"];
  const RAYA = ["2026-03-21", "2027-03-10", "2028-02-27", "2029-02-15", "2030-02-05", "2031-01-25", "2032-01-15", "2033-01-04", "2033-12-24", "2034-12-13", "2035-12-02", "2036-11-20"];
  const HAJI = ["2026-05-27", "2027-05-16", "2028-05-05", "2029-04-24", "2030-04-13", "2031-04-02", "2032-03-22", "2033-03-12", "2034-03-01", "2035-02-19", "2036-02-08"];
  const DRAGON = ["2026-06-19", "2027-06-09", "2028-05-28", "2029-06-16", "2030-06-05", "2031-06-24", "2032-06-12", "2033-06-01", "2034-06-20", "2035-06-10", "2036-05-30"];
  const MOON = ["2026-09-25", "2027-09-15", "2028-10-03", "2029-09-22", "2030-09-12", "2031-10-01", "2032-09-19", "2033-09-08", "2034-09-27", "2035-09-16", "2036-10-04"];
  /** Announced only a year or two ahead: from 2028 on these are estimates, to be checked. After the last one it is not kept. */
  const DEEPAVALI = ["2026-11-08", "2027-10-28", "2028-10-17", "2029-11-05", "2030-10-26", "2031-11-14"];
  const SPANS = [
    { id: "newyear", days: ["01-01"], from: -1, to: 2, hello: [0, 2] },
    { id: "cny", days: CNY, from: -7, to: 14, hello: [0, 4] },
    { id: "valentine", days: ["02-14"], from: -1, to: 0, hello: [0, 0] },
    { id: "raya", days: RAYA, from: -4, to: 6, hello: [0, 3] },
    { id: "raya", days: HAJI, from: -1, to: 1, hello: [0, 1] },
    { id: "dragonboat", days: DRAGON, from: -3, to: 0, hello: [0, 0] },
    { id: "midautumn", days: MOON, from: -6, to: 0, hello: [0, 0] },
    { id: "merdeka", days: ["08-31"], from: -6, to: 0, hello: [0, 0] },
    { id: "merdeka", days: ["09-16"], from: -2, to: 0, hello: [0, 0] },
    { id: "halloween", days: ["10-31"], from: -5, to: 0, hello: [0, 0] },
    { id: "deepavali", days: DEEPAVALI, from: -4, to: 1, hello: [0, 1] },
    { id: "christmas", days: ["12-25"], from: -10, to: 1, hello: [-1, 1] },
  ];
  const DAY = 864e5;
  const utc = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  /** What is on that day, or null. Two at once: the one whose day it is, then the shorter one, because the longer one is there again tomorrow. */
  function festivalOn(now) {
    const today = utc(now), y = now.getFullYear();
    let best = null, long = Infinity;
    for (const s of SPANS) {
      const days = s.days.flatMap((d) => (d.length > 5 ? [d] : [y - 1, y, y + 1].map((n) => `${n}-${d}`)));
      for (const d of days) {
        const at = Date.parse(d + "T00:00:00Z"), n = Math.round((today - at) / DAY);
        if (n < s.from || n > s.to)
          continue;
        const hello = n >= s.hello[0] && n <= s.hello[1], size = s.to - s.from + (hello ? 0 : 100);
        if (size >= long)
          continue;
        const end = new Date(at + s.to * DAY);
        long = size;
        best = { id: s.id, hello, until: new Date(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) };
      }
    }
    return best;
  }
  const isFest = (v) => FESTS.includes(v);
  const THEMES = {
    newyear: { name: ["New Year", "元旦"], c: ["#F7D368", "#8DB8F7", "#CFA1EE"], art: ["burst", "star", "ribbon", "spark"], go: "fall" },
    cny: { name: ["Chinese New Year", "农历新年"], c: ["#F58E8E", "#F7D368", "#F7B07A"], art: ["lantern", "plum", "coin", "packet"], go: "fall" },
    valentine: { name: ["Valentine's Day", "情人节"], c: ["#F692BE", "#F58E8E", "#CFA1EE"], art: ["heart", "letter", "heart", "spark"], go: "rise" },
    raya: { name: ["Hari Raya", "开斋节 / 哈芝节"], c: ["#84DA8E", "#F7D368", "#76D0BC"], art: ["ketupat", "lamp", "star", "leaf"], go: "fall" },
    dragonboat: { name: ["Dragon Boat Festival", "端午节"], c: ["#A9D18E", "#76D0BC", "#F7D368"], art: ["zongzi", "bamboo", "wave", "leaf"], go: "fall" },
    midautumn: { name: ["Mid-Autumn Festival", "中秋节"], c: ["#F7B07A", "#A9A4F5", "#F7D368"], art: ["lantern", "moon", "mooncake", "cloud"], go: "rise" },
    merdeka: { name: ["Merdeka and Malaysia Day", "国庆日 / 马来西亚日"], c: ["#8DB8F7", "#F58E8E", "#F7D368"], art: ["hibiscus", "bunting", "star", "leaf"], go: "fall" },
    halloween: { name: ["Halloween", "万圣节"], c: ["#F7B07A", "#CFA1EE", "#A9A4F5"], art: ["pumpkin", "bat", "ghost", "candy"], go: "rise" },
    deepavali: { name: ["Deepavali", "屠妖节"], c: ["#F7B07A", "#EE92C2", "#F7D368"], art: ["diya", "marigold", "rangoli", "spark"], go: "rise" },
    christmas: { name: ["Christmas", "圣诞节"], c: ["#84DA8E", "#F58E8E", "#9CCBF5"], art: ["tree", "bauble", "snow", "snow", "gift"], go: "fall" },
  };
  /* The drawings, each in a box of 100 by 100 with its middle at 0 0. */
  const around = (n, f) => Array.from({ length: n }, (_, i) => f((360 / n) * i, i)).join("");
  const line = (d, c, w = 5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fill = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const turn = (deg, s) => `<g transform="rotate(${Math.round(deg)})">${s}</g>`;
  const HEART = "M0 34C-46 4-36-30-15-30-6-30 0-22 0-15 0-22 6-30 15-30 36-30 46 4 0 34z";
  const FIVE = "M0-36L10-12 36-10 16 7 22 32 0 18-22 32-16 7-36-10-10-12z";
  const LEAF = "M0-38C22-16 20 16 0 38-20 16-22-16 0-38z";
  const ART = {
    star: fill(FIVE, "#F0B93A"),
    spark: fill("M0-26C3-6 6-3 26 0 6 3 3 6 0 26-3 6-6 3-26 0-6-3-3-6 0-26z", "#F0B93A"),
    burst: around(12, (d, i) => turn(d, line(i % 2 ? "M0-16V-28" : "M0-16V-42", i % 2 ? "#5B8DEF" : "#E8674A") + dot(0, i % 2 ? -36 : -48, 2.6, "#F0B93A"))),
    ribbon: line("M-34-20C-18-36-12-4 0-14S20-24 14-2 24 24 36 14", "#B07BE0", 7),
    heart: fill(HEART, "#EE5D86"),
    letter: `<rect x="-34" y="-24" width="68" height="48" rx="7" fill="#F9A3BC"/>${line("M-30-19L0 6 30-19", "#EE5D86", 4)}<g transform="translate(0 6) scale(.38)">${fill(HEART, "#D9345F")}</g>`,
    lantern: line("M0-46V-32M0 28V46M-6 34V44M6 34V44", "#D9942B", 3.4) + `<ellipse cx="0" cy="-2" rx="36" ry="27" fill="#E5534B"/>` + line("M-16-26C-26-12-26 10-16 22M16-26C26-12 26 10 16 22M0-29V25", "#F2A07E", 3) + `<rect x="-14" y="-34" width="28" height="8" rx="3" fill="#F0B93A"/><rect x="-14" y="22" width="28" height="8" rx="3" fill="#F0B93A"/>`,
    plum: around(5, (d) => turn(d, dot(0, -19, 14, "#F27F9C"))) + dot(0, 0, 8, "#F7D368") + around(5, (d) => turn(d + 36, line("M0-7V-16", "#D9345F", 2.4))),
    coin: `<circle r="30" fill="#F0B93A"/><circle r="23" fill="none" stroke="#D9942B" stroke-width="3"/><rect x="-9" y="-9" width="18" height="18" rx="2" fill="#D9942B"/>`,
    packet: `<rect x="-24" y="-36" width="48" height="72" rx="6" fill="#E5534B"/>${fill("M-24-30C-10-8 10-8 24-30V-32Q24-36 20-36H-20Q-24-36-24-32z", "#C93F3A")}${dot(0, -8, 9, "#F0B93A")}`,
    ketupat: `<g transform="rotate(45)"><rect x="-25" y="-25" width="50" height="50" rx="5" fill="#8CC63F"/>${around(4, (d, i) => `<rect x="${-25 + i * 12.5}" y="-25" width="6.2" height="50" fill="#6BA82F"/><rect x="-25" y="${-25 + i * 12.5}" width="50" height="6.2" fill="#A9D95B" opacity=".75"/>`)}</g>` + line("M0-35C-4-46 6-48 2-54M-5 35C-10 44-4 48-12 54M5 35C10 44 4 48 12 54", "#6BA82F", 4),
    lamp: fill("M-20 34H20L14 14H-14z", "#3E9E86") + `<rect x="-9" y="2" width="18" height="13" rx="3" fill="#F0B93A"/>` + fill("M0-34C15-14 13 2 0 2S-15-14 0-34z", "#F5993D") + fill("M0-18C7-8 6 0 0 0S-7-8 0-18z", "#F7D368"),
    leaf: turn(28, fill(LEAF, "#6DBE73") + line("M0-28V30", "#4A9C56", 3)),
    zongzi: fill("M0-36C6-36 40 22 36 28S-32 34-36 28-6-36 0-36z", "#6BA84F") + fill("M0-36C-4-20-14 20-12 31H-30C-34 31-37 30-36 27-34 18-6-36 0-36z", "#4F8E3C") + line("M-25 8C-8 16 8 16 25 8M-17-8C-6-2 6-2 17-8", "#F3E3B0", 4),
    bamboo: line("M-12 44V-44", "#5FA95B", 9) + line("M-17-14H-7M-17 16H-7", "#3F8442", 4) + fill("M-8-14C10-34 28-32 38-26 24-14 8-8-8-14z", "#86C96F") + fill("M-8 16C8 0 24 4 32 10 20 20 4 22-8 16z", "#86C96F"),
    wave: line("M-40 6C-30-14-16-14-10 0S8 12 14 0 32-14 40 2", "#4FB3BF", 6) + line("M-26 22C-18 10-8 12-4 20S10 28 16 20", "#8FD3D8", 5),
    moon: `<circle r="33" fill="#F7D368"/>` + dot(-11, -9, 6, "#EBBE4A") + dot(12, 5, 8, "#EBBE4A") + dot(-6, 15, 4, "#EBBE4A"),
    mooncake: around(12, (d) => turn(d, dot(0, -26, 9, "#D9903F"))) + `<circle r="27" fill="#E6A654"/><circle r="17" fill="none" stroke="#B9702B" stroke-width="3"/>` + around(4, (d) => turn(d + 45, fill("M0-14C6-8 6-4 0 0-6-4-6-8 0-14z", "#B9702B"))),
    cloud: line("M-36 14H34C44 14 44-4 30-4 30-22 6-26 0-10-8-20-26-14-22 0-40-4-44 14-36 14z", "#A9A4F5", 5),
    hibiscus: around(5, (d) => turn(d, fill("M0 0C-26-12-20-40 0-42 20-40 26-12 0 0z", "#E5484D") + line("M0-10V-30", "#F28C8C", 2.6))) + dot(0, 0, 7, "#B8293A") + line("M2-2L22-22", "#F7D368", 5) + dot(24, -24, 5, "#F0B93A"),
    bunting: line("M-46-18C-20-4 20-4 46-18", "#6C86B8", 3) + fill("M-38-13L-18-8-30 18z", "#E5484D") + fill("M-11-6H11L0 24z", "#F7D368") + fill("M38-13L18-8 30 18z", "#3F6FC4"),
    pumpkin: `<ellipse cx="-17" cy="4" rx="17" ry="25" fill="#E9822E"/><ellipse cx="17" cy="4" rx="17" ry="25" fill="#E9822E"/><ellipse cx="0" cy="4" rx="17" ry="27" fill="#F59A45"/>` + line("M0-24C0-34 6-36 10-38", "#5F9E48", 6) + fill("M-18-2L-10-12-4-1zM18-2L10-12 4-1zM-20 9C-8 15 8 15 20 9 14 26-14 26-20 9z", "#8A4A1C"),
    bat: fill("M0-8L-5-18-9-8C-20-22-36-22-46-12-34-12-30 0-28 8-20 0-12 4-8 14L0 22 8 14C12 4 20 0 28 8 30 0 34-12 46-12 36-22 20-22 9-8L5-18z", "#7B5FC0"),
    ghost: fill("M-24 32V-8C-24-44 24-44 24-8V32L14 22 5 32-5 22-14 32z", "#C9BDF0") + dot(-8, -10, 4, "#5F4A9C") + dot(8, -10, 4, "#5F4A9C") + `<ellipse cx="0" cy="3" rx="4" ry="6" fill="#5F4A9C"/>`,
    candy: fill("M-18 0L-40-14V14zM18 0L40-14V14z", "#F7B07A") + dot(0, 0, 20, "#E9822E") + line("M-10-12C0-6 0 6-10 12M6-16C14-8 14 8 6 16", "#FBE0B8", 4),
    diya: fill("M-38 4H38C34 30 16 34 0 34S-34 30-38 4z", "#D9682E") + line("M-30 14C-14 20 14 20 30 14", "#F7D368", 4) + fill("M0-38C15-18 13 0 0 0S-15-18 0-38z", "#F5993D") + fill("M0-20C7-10 6-2 0-2S-7-10 0-20z", "#F7D368"),
    marigold: around(14, (d) => turn(d, dot(0, -25, 9, "#F0922E"))) + around(9, (d) => turn(d + 12, dot(0, -14, 8, "#F7B23E"))) + dot(0, 0, 9, "#E57A24"),
    rangoli: around(8, (d, i) => turn(d, fill("M0-10C-10-20-8-34 0-40 8-34 10-20 0-10z", i % 2 ? "#D9488F" : "#8E5BD0"))) + dot(0, 0, 8, "#F0B93A") + around(8, (d) => turn(d + 22.5, dot(0, -40, 3, "#F0B93A"))),
    tree: `<rect x="-6" y="28" width="12" height="14" rx="2" fill="#A8713F"/>` + fill("M0-34L16-10H9L24 10H15L32 30H-32L-15 10H-24L-9-10H-16z", "#4FA66A") + `<g transform="translate(0 -36) scale(.32)">${fill(FIVE, "#F0B93A")}</g>` + dot(-7, 4, 3.6, "#E5534B") + dot(9, 17, 3.6, "#F0B93A") + dot(-12, 22, 3.6, "#5B8DEF"),
    bauble: `<rect x="-7" y="-36" width="14" height="10" rx="3" fill="#D9942B"/>` + line("M0-36C-7-46 7-48 3-38", "#D9942B", 3) + `<circle r="27" fill="#E5534B"/>` + line("M-26-4C-10 4 10 4 26-4M-25 8C-10 16 10 16 25 8", "#F9D9C8", 4),
    snow: around(6, (d) => turn(d, line("M0 0V-38M0-22L-9-31M0-22L9-31M0-11L-6-17M0-11L6-17", "#7FB2E8", 4.4))),
    gift: `<rect x="-28" y="-12" width="56" height="42" rx="5" fill="#5BB07A"/><rect x="-32" y="-20" width="64" height="14" rx="4" fill="#4A9C68"/><rect x="-6" y="-20" width="12" height="50" fill="#E5534B"/>` + line("M0-20C-22-22-20-40-8-36-2-34 0-26 0-20 0-26 2-34 8-36 20-40 22-22 0-20z", "#E5534B", 5),
  };
  /** One tile of a layer, in px: it repeats, so moving it by its own size starts over without a seam. */
  const TILE = 720;
  /** [x, y, size, turned by] on a tile. Near: few and large. Far: more and small, slower, so there is some depth. */
  const NEAR = [[120, 130, .92, -10], [470, 90, .7, 14], [610, 380, .98, -8], [260, 420, .74, 10], [430, 620, .86, -14], [90, 610, .66, 8]];
  const FAR = [[300, 60, .4, 16], [650, 180, .34, -20], [60, 320, .36, 12], [400, 280, .42, -12], [560, 540, .34, 24], [200, 560, .38, -18], [690, 660, .4, 6], [330, 690, .32, -8]];
  /** The drawings of one layer as an SVG picture. tint: what each of their colours becomes (lib/look.ts, `festTint`). */
  function tile(id, far = false, tint = (c) => c) {
    const art = THEMES[id].art, spots = far ? FAR : NEAR;
    const all = spots.map(([x, y, s, r], i) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${ART[art[(i + (far ? 2 : 0)) % art.length]]}</g>`).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}">${all.replace(/#[0-9A-F]{6}/g, tint)}</svg>`;
  }
  /** As a CSS picture. */
  const tileUrl = (id, far = false, tint) => `url("data:image/svg+xml,${encodeURIComponent(tile(id, far, tint)).replace(/'/g, "%27")}")`;
  /** Every colour the drawings of a festival use: what the words on them are measured against. */
  const artColors = (id) => [...new Set(THEMES[id].art.flatMap((a) => ART[a].match(/#[0-9A-F]{6}/g) ?? []))];

  return { FESTS, THEMES, ART, TILE, festivalOn, isFest, tile, tileUrl };
});
