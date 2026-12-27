/* The festivals: on which days each one is on, and what the page looks like then. The buddies put something on (buddy-wear.js) and greet with it
   (buddy-moods.js), and the background takes the festival's light and weather (scenery.js). The sister product has the same days and colours (lib/festival.ts there): change
   both. Pure: a date goes in, a festival comes out. In the page this is window.Festival. */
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
  /** The twelve animals of the Chinese calendar, in their order. 2020 was the year of the rat. */
  const ANIMALS = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig"];
  const animalOf = (year) => ANIMALS[(((year - 4) % 12) + 12) % 12];
  const DAY = 864e5;
  const utc = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  /** What is on that day, or null. Two at once: the one whose day it is (both: the shorter one, the longer one is there again tomorrow), then the one that comes next, so that two close together do not alternate. */
  function festivalOn(now) {
    const today = utc(now), y = now.getFullYear();
    let best = null, long = Infinity;
    for (const s of SPANS) {
      const days = s.days.flatMap((d) => (d.length > 5 ? [d] : [y - 1, y, y + 1].map((n) => `${n}-${d}`)));
      for (const d of days) {
        const at = Date.parse(d + "T00:00:00Z"), n = Math.round((today - at) / DAY);
        if (n < s.from || n > s.to)
          continue;
        const hello = n >= s.hello[0] && n <= s.hello[1], size = hello ? s.to - s.from : 100 + (n <= 0 ? -n : 50 + n);
        if (size >= long)
          continue;
        const end = new Date(at + s.to * DAY);
        long = size;
        best = { id: s.id, hello, until: new Date(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()), ...(s.id === "cny" ? { animal: animalOf(+d.slice(0, 4)) } : {}) };
      }
    }
    return best;
  }
  const isFest = (v) => FESTS.includes(v);
  /** To look at one on localhost: "deepavali", "cny" (the next one to come), "cny-tiger" (as in a year of the tiger). Anything else: null. */
  function tryOut(v, now) {
    const [id, animal] = (v ?? "").split("-");
    if (!isFest(id))
      return null;
    const next = CNY.find((d) => Date.parse(d + "T00:00:00Z") + 14 * DAY >= utc(now));
    return { id, hello: true, until: now, ...(id === "cny" ? { animal: ANIMALS.find((a) => a === animal) ?? animalOf(next ? +next.slice(0, 4) : now.getFullYear()) } : {}) };
  }
  /**
   * name: English, Chinese. c: the colours of the paper bits the buddies throw then. What moves behind the pages is in lib/scenery.ts.
   * No festival colours a page: the background keeps the person's own colours, always.
   */
  const THEMES = {
    newyear: { name: ["New Year", "元旦"], c: ["#E6D3A8", "#D6CFE6", "#E9DDC6"] },
    cny: { name: ["Chinese New Year", "农历新年"], c: ["#EFBDB4", "#F0D6B0", "#EAC4BE"] },
    valentine: { name: ["Valentine's Day", "情人节"], c: ["#F0C4CE", "#E6D0DE", "#F3D8D2"] },
    raya: { name: ["Hari Raya", "开斋节 / 哈芝节"], c: ["#B9DAC7", "#EADDB2", "#BFDAD3"] },
    dragonboat: { name: ["Dragon Boat Festival", "端午节"], c: ["#BDD6C7", "#C6DAD6", "#D9E1C3"] },
    midautumn: { name: ["Mid-Autumn Festival", "中秋节"], c: ["#C6CAE6", "#EBDAB4", "#D2CFE6"] },
    merdeka: { name: ["Merdeka and Malaysia Day", "国庆日 / 马来西亚日"], c: ["#C0D1EB", "#F0C9C4", "#F0E0B5"] },
    halloween: { name: ["Halloween", "万圣节"], c: ["#D0C4E4", "#EED2B6", "#CDC8DE"] },
    deepavali: { name: ["Deepavali", "屠妖节"], c: ["#F0CDA6", "#EBC2D0", "#F2DBAA"] },
    christmas: { name: ["Christmas", "圣诞节"], c: ["#B4CDE8", "#CFDEEE", "#C2CEE6"] },
  };

  return { FESTS, ANIMALS, THEMES, animalOf, festivalOn, isFest, tryOut };
});
