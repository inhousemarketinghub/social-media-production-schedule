/* Searching the contents: what is found and in which order. Pure functions on top of js/schedule-rules.js and js/dash-rules.js, so Node can
   test them. In the page this is window.FindRules (FR in js/find.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./schedule-rules.js'), require('./dash-rules.js')); else root.FindRules = make(root.ScheduleRules, root.DashRules); })(globalThis, function (SR, DR) {
  /* FEW: before anything is typed, MOST: how many are listed at once. */
  const FEW = 6, MOST = 40, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /* Letter for letter as long as what it was made from, so that a place in it is the same place in the name. */
  const plain = s => [...String(s || '')].map(c => { const l = c.normalize('NFKC').toLowerCase(); return /[\u2018\u2019]/.test(c) ? "'" : l.length === c.length ? l : c; }).join(''), wordsOf = q => plain(q).split(/\s+/).filter(Boolean);
  const monthOf = ym => { const [y, m] = String(ym || '').split('-'); return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${y}` : ''; }, order = t => SR.STAGE_ORDER.indexOf(t.stage);

  /* One line per content. t: the card a press opens, which is where the work is. post: its posting. */
  function entry(l, project) {
    const format = SR.formatOf(l), has = SR.hasStatus(l), post = l.filter(t => t.stage === 'post').sort((a, b) => !!a.done - !!b.done)[0], next = has && DR.nextOf(l), first = [...l].sort((a, b) => order(a) - order(b)), t = next && !next.plan ? next : next ? first[0] : has && post || first.find(x => !SR.stageDone(x)) || first[0], state = has ? SR.stateOf(l) : '';
    const name = SR.shortTitle((l.find(x => x.title) || {}).title) || t.item, date = post && post.date || '', at = post || t;
    return { cid: t.cid, id: t.id, t, name, brand: t.brand, format, state, date, month: at.month, week: at.week, when: date || SR.weekStart(at.month, at.week) || at.month, more: plain([t.item, project(t.brand), format, SR.STATUS[state], monthOf(at.month), monthOf(t.cycle), date && SR.dayLong(date)].filter(Boolean).join(' ')) };
  }
  /* Smaller is better: the topic starts with the words, a word of it does, they are in it somewhere, or only what stands around it fits. */
  function rank(e, words) {
    const n = plain(e.name), all = words.join(' '), named = SR.STATES.find(s => plain(SR.STATUS[s]) === all);
    /* The name of a Status alone asks for that Status: "Planning" is not "Done Planning". */
    if (named) return e.state === named ? 0 : n.includes(all) ? 3 : -1;
    const starts = w => n.startsWith(w) || n.split(/[\s\-–—:：/("'“]+/).some(x => x.startsWith(w)); if (!words.every(w => n.includes(w) || e.more.includes(w))) return -1;
    if (n === all) return 0; if (n.startsWith(words[0]) && words.every(starts)) return 1; if (words.every(starts)) return 2; if (words.every(w => n.includes(w))) return 3; return words.some(w => n.includes(w)) ? 4 : 5;
  }
  function search(tasks, q, { today, project }) {
    const by = new Map(), words = wordsOf(q); tasks.forEach(t => { if (by.has(t.cid)) by.get(t.cid).push(t); else by.set(t.cid, [t]); }); const all = [...by.values()].map(l => entry(l, project));
    if (!words.length) return all.filter(e => e.state && e.state !== 'posted').sort((a, b) => a.when.localeCompare(b.when) || a.name.localeCompare(b.name)).slice(0, FEW);
    /* As good as each other: what is still to go out first, the nearest day first; after it what is out, the newest first. */
    const out = e => e.state === 'posted' ? 1 : 0; return all.map(e => ({ ...e, r: rank(e, words) })).filter(e => e.r >= 0).sort((a, b) => a.r - b.r || out(a) - out(b) || (out(a) ? b.when.localeCompare(a.when) : a.when.localeCompare(b.when)) || a.name.localeCompare(b.name));
  }
  /* The name in pieces, 1 for the ones that were typed. */
  function marks(name, q) {
    const s = plain(name), on = Array(name.length).fill(0), out = []; wordsOf(q).forEach(w => { for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + w.length)) on.fill(1, i, i + w.length); });
    for (let i = 0; i < name.length; i++) { const last = out[out.length - 1]; if (last && last[1] === on[i]) last[0] += name[i]; else out.push([name[i], on[i]]); } return out;
  }
  /* A name in a short list, as in the people of a step: which of them have every word that was typed, anywhere in the name. Nothing typed: all. */
  const names = (list, q) => { const w = wordsOf(q); return (list || []).map((n, i) => [plain(n), i]).filter(([n]) => w.every(x => n.includes(x))).map(([, i]) => i); };
  return { search, marks, names, FEW, MOST };
});
