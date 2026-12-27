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
    { id: "newyear", days: ["01-01"], from: -5, to: 4, hello: [-1, 2] },
    // To the fifteenth day, the Lantern Festival: as long as people wish each other a happy new year.
    { id: "cny", days: CNY, from: -14, to: 14, hello: [0, 14] },
    { id: "valentine", days: ["02-14"], from: -7, to: 0, hello: [0, 0] },
    { id: "raya", days: RAYA, from: -14, to: 14, hello: [0, 14] },
    { id: "raya", days: HAJI, from: -5, to: 3, hello: [0, 1] },
    { id: "dragonboat", days: DRAGON, from: -7, to: 1, hello: [0, 0] },
    { id: "midautumn", days: MOON, from: -14, to: 1, hello: [0, 0] },
    { id: "merdeka", days: ["08-31"], from: -14, to: 1, hello: [0, 0] },
    { id: "merdeka", days: ["09-16"], from: -3, to: 0, hello: [0, 0] },
    { id: "halloween", days: ["10-31"], from: -13, to: 0, hello: [0, 0] },
    { id: "deepavali", days: DEEPAVALI, from: -14, to: 3, hello: [0, 1] },
    { id: "christmas", days: ["12-25"], from: -24, to: 1, hello: [-1, 1] },
  ];
  /** So many days before its day a festival takes over from another one that is on. */
  const NEAR = 2;
  /** The twelve animals of the Chinese calendar, in their order. 2020 was the year of the rat. */
  const ANIMALS = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig"];
  const animalOf = (year) => ANIMALS[(((year - 4) % 12) + 12) % 12];
  const DAY = 864e5;
  const utc = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  /** What is on that day, or null. Two at once: the one that is being wished (both: the one whose day is closest), then the one whose day comes within two days, then the one that was there first, so that
    two that overlap do not take turns. */
  function festivalOn(now) {
    const today = utc(now), y = now.getFullYear();
    let best = null, least = Infinity;
    for (const s of SPANS) {
      const days = s.days.flatMap((d) => (d.length > 5 ? [d] : [y - 1, y, y + 1].map((n) => `${n}-${d}`)));
      for (const d of days) {
        const at = Date.parse(d + "T00:00:00Z"), n = Math.round((today - at) / DAY);
        if (n < s.from || n > s.to)
          continue;
        const hello = n >= s.hello[0] && n <= s.hello[1], rank = hello ? Math.abs(n) : n < 0 && n >= -NEAR ? 100 - n : 1000 + (at + s.from * DAY - today) / DAY;
        if (rank >= least)
          continue;
        const end = new Date(at + s.to * DAY);
        least = rank;
        best = { id: s.id, hello, until: new Date(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()), ...(s.id === "cny" ? { animal: animalOf(+d.slice(0, 4)) } : s.id === "newyear" ? { year: +d.slice(0, 4), eve: n < 0 } : {}) };
      }
    }
    return best;
  }
  const isFest = (v) => FESTS.includes(v);
  /** To look at one on localhost: "deepavali", "cny" (the next one to come), "cny-tiger" (as in a year of the tiger), "newyear" (the next one to come, on its last evening), "newyear-2030", "newyear-2030-day" (when it has begun). Anything else: null. */
  function tryOut(v, now) {
    const [id, animal, day] = (v ?? "").split("-");
    if (!isFest(id))
      return null;
    const next = CNY.find((d) => Date.parse(d + "T00:00:00Z") + 14 * DAY >= utc(now));
    return { id, hello: true, until: now, ...(id === "cny" ? { animal: ANIMALS.find((a) => a === animal) ?? animalOf(next ? +next.slice(0, 4) : now.getFullYear()) } : {}), ...(id === "newyear" ? { year: /^\d{4}$/.test(animal) ? +animal : now.getFullYear() + (now.getMonth() > 5 ? 1 : 0), eve: day !== "day" } : {}) };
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
