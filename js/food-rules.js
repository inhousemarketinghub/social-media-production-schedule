/* Snacks for the buddies: which ones are on the plate, who loves what, and where they lie. Nothing is counted: the plate follows from
   the schedule itself, so work finished in Notion or on another device brings a snack too, and a tick that is taken back takes it along.
   Only what was eaten is stored, as part of My view (look-rules.js). Pure functions, so Node can test them. In the page this is window.FoodRules (FR in js/buddy.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.FoodRules = make(); })(globalThis, function () {
  /* One for every kind of work. A shoot brings two: when it is shot, and when the assets are handed over. */
  const OF = { pre: 'toast', shoot: 'popcorn', asset: 'icecream', edit: 'boba', design: 'cake', post: 'durian' }, FOODS = Object.values(OF);
  /* Everyone eats everything; two of them love each. */
  const LOVES = { rat: 'toast', dog: 'toast', rabbit: 'popcorn', rooster: 'popcorn', dragon: 'icecream', goat: 'icecream', ox: 'boba', horse: 'boba', tiger: 'cake', snake: 'cake', monkey: 'durian', pig: 'durian' };
  /* It lies there for a week. By then nobody ticks the same work again, so remembering the latest few hundred is enough. */
  const KEEP = 7 * 864e5, MEMORY = 300;
  const clean = raw => Array.isArray(raw) ? [...new Set(raw.filter(k => typeof k === 'string' && k && k.length <= 100))].slice(-MEMORY) : [];
  /* fed: the keys of what was eaten. The oldest comes first. */
  function snacks(tasks, { now, fed }) {
    const had = new Set(fed), out = [], add = (key, food, at) => { const t = Date.parse(at || ''); if (t >= now - KEEP && !had.has(key)) out.push({ key, food, at: t }); };
    tasks.forEach(t => {
      if (t.stage !== 'shoot') { if (t.done) add(t.id, OF[t.stage], t.doneAt); return; }
      if (t.shot || t.done) add(t.id, OF.shoot, t.shotAt || t.doneAt); if (t.done) add(t.id + ':a', OF.asset, t.doneAt);
    });
    return out.sort((a, b) => a.at - b.at);
  }
  /* Where they lie, as x, y, z on the plate, and how big they are: one is big, many are small. The latest five are to be seen. */
  const SHOW = 5, SIZE = [0, .84, .7, .62, .57, .55], LAY = [[], [[0, 0, 0]], [[-.29, 0, 0], [.29, 0, .06]], [[-.36, 0, -.12], [.36, 0, -.12], [0, 0, .28]], [[-.36, 0, -.05], [.36, 0, -.05], [0, .4, -.2], [0, 0, .3]], [[-.38, 0, -.05], [.38, 0, -.05], [-.2, .42, -.2], [.2, .42, -.18], [0, 0, .32]]];
  const lay = n => ({ at: LAY[Math.min(n, SHOW)], size: SIZE[Math.min(n, SHOW)] });
  return { FOODS, LOVES, SHOW, clean, snacks, lay };
});
