/* The monthly template's rules: one line per content, where its steps stand, what a change in it has to write, and the month
   that is made from it. Pure functions on top of js/schedule-rules.js, so Node can test them.
   A step stands in a column: 1 to 4 are the weeks of the month its content belongs to, 0 is W4 of the month before,
   5 and 6 are W1 and W2 of the month after. In the page this is window.TemplateRules (TR in js/template.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = (require('./lang.js'), make(require('./schedule-rules.js'))); else root.TemplateRules = make(root.ScheduleRules); })(globalThis, function (SR) {
  const ORDER = SR.STAGE_ORDER, KIND = { general: 0, reels: 1, post: 2 }, NEED = { reels: ['shoot', 'edit', 'post'], post: ['design', 'post'], general: ['pre'] }, CAN = { reels: ['shoot', 'edit', 'post'], post: ['shoot', 'design', 'post'], general: ORDER }, AT = { pre: 1, shoot: 1, edit: 2, design: 2, post: 3 };
  const typeOf = item => /^reel/i.test(item || '') ? 'reels' : /^post/i.test(item || '') ? 'post' : 'general', numOf = item => (String(item).match(/\d+/) || [''])[0];
  /* A template task says its week and which batch it belongs to, counted from the month it is done in. cycleNext: how that was stored first. */
  const rel = t => t.cycleRel != null ? Number(t.cycleRel) || 0 : t.cycleNext ? 1 : 0, col = t => Number(t.week) - 4 * rel(t), place = c => { const r = c < 1 ? Math.ceil((1 - c) / 4) : c > 4 ? -Math.ceil((c - 4) / 4) : 0; return { week: c + 4 * r, cycleRel: r }; };
  const weekText = c => { const { week, cycleRel: r } = place(c), n = Math.abs(r); return 'W' + week + (r ? `, ${n > 1 ? n + ' months' : 'month'} ${r > 0 ? 'before' : 'after'}` : ''); }, addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number), i = y * 12 + m - 1 + n; return Math.floor(i / 12) + '-' + String(i % 12 + 1).padStart(2, '0'); };
  /* The weekday a content is posted on, 0 is Monday, or null for any day. */
  const dayOf = t => { const n = Number(t.day); return t.day == null || t.day === '' || !Number.isInteger(n) || n < 0 || n > 6 ? null : n; };

  /* ---------- one line per content ---------- */
  function lines(tasks, brands) {
    const by = new Map(), rank = b => { const i = brands.indexOf(b); return i < 0 ? brands.length : i; }, out = [];
    tasks.forEach(t => { if (!by.has(t.item)) by.set(t.item, new Map()); const m = by.get(t.item); if (!m.has(t.brand)) m.set(t.brand, []); m.get(t.brand).push(t); });
    by.forEach((m, item) => {
      /* Brands that work in the same weeks share a line. */
      const same = new Map(); [...m].sort((a, b) => rank(a[0]) - rank(b[0])).forEach(([b, l]) => { const k = l.map(t => t.stage + col(t)).sort().join(); if (!same.has(k)) same.set(k, []); same.get(k).push(b); });
      same.forEach(bs => {
        const steps = new Map(); bs.forEach(b => { const seen = {}; m.get(b).forEach(t => { const at = t.stage + col(t), k = at + '#' + (seen[at] = (seen[at] || 0) + 1); if (!steps.has(k)) steps.set(k, { stage: t.stage, col: col(t), tasks: [] }); steps.get(k).tasks.push(t); }); });
        const s = [...steps.values()].sort(inOrder); out.push({ key: item + '|' + bs.join(), item, type: typeOf(item), brands: bs, steps: s, a: s[0].col, z: s[s.length - 1].col });
      });
    });
    return out.sort((a, b) => KIND[a.type] - KIND[b.type] || (a.type === 'general' ? a.a - b.a : 0) || numOf(a.item) - numOf(b.item) || a.item.localeCompare(b.item) || rank(a.brands[0]) - rank(b.brands[0]));
  }
  const inOrder = (a, b) => a.col - b.col || ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage);
  function patched(t, p) { const n = { ...t, ...p }; if ('cycleRel' in p) delete n.cycleNext; ['day', 'format'].forEach(k => { if (k in p && p[k] === undefined) delete n[k]; }); return n; }
  /* The new list, or null when there is nothing to write. */
  function moveStep(tasks, line, stage, from, to) {
    const ids = line.steps.filter(s => s.stage === stage && s.col === from).flatMap(s => s.tasks.map(t => t.id)); if (from === to || !tasks.some(t => ids.includes(t.id))) return null;
    return tasks.map(t => ids.includes(t.id) ? patched(t, place(to)) : t);
  }
  /* The step that stands on the wrong side of this one after the move, if any. */
  const turned = (line, stage, from, to) => { const k = ORDER.indexOf(stage); return line.steps.find(s => !(s.stage === stage && s.col === from) && (ORDER.indexOf(s.stage) < k ? s.col > to : ORDER.indexOf(s.stage) > k && s.col < to)); };
  /* A normal month: its own contents, plus what the months before and after leave in it. */
  const load = (tasks, w) => tasks.filter(t => Number(t.week) === w && t.owner !== 'outsource' && t.stage !== 'post').reduce((a, t) => a + (Number(t.days) || 0), 0);
  const nextNo = (tasks, type) => Math.max(0, ...tasks.filter(t => typeOf(t.item) === type).map(t => Number(numOf(t.item)) || 0)) + 1;

  /* ---------- the sheet of one line ----------
     A draft: { ids, base, type, single: a Static Post - Single Image, num, name, brands, steps: [{ stage, col, by: { brand: { id, owner, days, day, note } } }] }. base: the rows as they were. */
  function draft(l) {
    const d = { ids: l.steps.flatMap(s => s.tasks.map(t => t.id)), type: l.type, single: l.steps.some(s => s.tasks.some(t => t.format === SR.SINGLE)), num: numOf(l.item), name: l.item, brands: [...l.brands], steps: l.steps.map(s => ({ stage: s.stage, col: s.col, by: Object.fromEntries(s.tasks.map(t => [t.brand, { id: t.id, owner: t.owner === 'outsource' ? 'outsource' : 'personal', days: Number(t.days) || 0, day: dayOf(t), note: t.note || '' }])) })) };
    /* Something like "Reels, extra" has no number: it keeps its name. */
    if (d.type !== 'general' && itemOf(d) !== l.item) d.type = 'general'; d.base = rows(d); return d;
  }
  const itemOf = d => d.type === 'general' ? d.name.trim() : (d.type === 'reels' ? 'Reels ' : 'Post ') + d.num;
  const allowed = d => CAN[d.type === 'general' ? typeOf(d.name) : d.type];
  function fill(s, brands) { brands.forEach(b => { if (!s.by[b]) s.by[b] = { owner: 'personal', days: SR.DEFAULT_DAYS[s.stage], day: null, note: '', ...Object.values(s.by)[0], id: null }; }); return s; }
  const startSteps = (type, brands) => NEED[type].map(s => fill({ stage: s, col: AT[s], by: {} }, brands));
  const fresh = (type, tasks, brands) => ({ ids: [], base: [], type, single: false, num: type === 'general' ? '' : String(nextNo(tasks, type)), name: '', brands: [...brands], steps: startSteps(type, brands) });
  /* What stands in the way of saving: a sentence, or { twice, item } when that brand has this content already. */
  function wrong(d, tasks) {
    const item = itemOf(d); if (d.type !== 'general' && !Number(d.num)) return _t('Give it a number, like 5 for Reels 5.'); if (!item) return _t('Give it a name first.'); if (!d.brands.length) return _t('Pick at least one project.'); if (!d.steps.length) return _t('Add at least one step.');
    const twice = d.brands.find(b => tasks.some(t => t.item === item && t.brand === b && !d.ids.includes(t.id))); return twice === undefined ? null : { twice, item };
  }
  const rows = d => d.steps.flatMap(s => d.brands.map(b => { const t = s.by[b], post = s.stage === 'post', out = !post && t.owner === 'outsource'; return { id: t.id, item: itemOf(d), brand: b, stage: s.stage, owner: out ? 'outsource' : 'personal', days: post || out ? 0 : Number(t.days) || 0, ...place(s.col), note: String(t.note || '').trim(), ...(post && dayOf(t) !== null ? { day: dayOf(t) } : {}), ...(d.single ? { format: SR.SINGLE } : {}) }; }));
  /* Only what was changed here is written, so a change someone else made meanwhile stays. The new list, or null when there is nothing to write. */
  function planLine(d, tasks, o) {
    const want = rows(d), live = new Set(tasks.map(t => t.id)), base = new Map(d.base.map(r => [r.id, r])), keep = new Set(want.map(r => r.id)), diff = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]).map(k => [k, b[k]]));
    const patch = new Map(want.filter(r => base.has(r.id)).map(r => [r.id, diff(base.get(r.id), r)])), changed = r => Object.keys(patch.get(r.id) || {}).length > 0, less = d.ids.filter(id => !keep.has(id));
    const touched = less.length > 0 || want.some(r => !base.has(r.id) || changed(r)); if (!touched) return null;
    const gone = d.ids.length > 0 && !d.ids.some(id => live.has(id)), out = tasks.filter(t => !less.includes(t.id)).map(t => { const p = patch.get(t.id); return p && Object.keys(p).length ? patched(t, p) : t; });
    want.forEach(r => { if (!r.id) out.push({ ...r, id: o.uid() }); else if (!live.has(r.id) && (changed(r) || gone)) out.push(r); });
    return out.length === tasks.length && out.every((t, i) => t === tasks[i]) ? null : out;
  }
  function copyLine(tasks, l, o) { const item = l.type === 'general' || !numOf(l.item) ? l.item + ' copy' : (l.type === 'reels' ? 'Reels ' : 'Post ') + nextNo(tasks, l.type); return [...tasks, ...rows({ ...draft(l), type: 'general', name: item }).map(r => ({ ...r, id: o.uid() }))]; }

  /* ---------- a month from it ----------
     One content is one content, also when its work starts a month early or it is posted a month late. */
  function make(tasks, to, brands, o) {
    return lines(tasks, brands).flatMap(l => l.brands.flatMap(b => (b === 'all' ? brands : [b]).flatMap(brand => {
      const share = b === 'all' ? brands.length : 1, mine = l.steps.flatMap(s => s.tasks.filter(t => t.brand === b).map(t => ({ t, stage: s.stage, week: place(s.col).week, month: addMonths(to, -place(s.col).cycleRel) })));
      const p = mine.find(s => s.stage === 'post' && dayOf(s.t) !== null), date = p ? SR.addDays(SR.weekStart(p.month, p.week), dayOf(p.t)) : '', cid = o.cid();
      return mine.map(({ t, stage, week, month }) => SR.normTask(SR.newRow(stage, { id: o.uid(), cid, item: l.item, title: '', brand, owner: t.owner, days: share > 1 ? SR.halfRound((Number(t.days) || 0) / share) : Number(t.days) || 0, note: t.note || '', month, week, cycle: to, date, format: t.format || '', lead: o.lead || '' })));
    })));
  }
  /* Without Content Planning and Drafting where the batch has them already: one of each is enough, and people make them by hand as well.
     A project with more than one line of a kind (for Reels, for Posts) is told apart by the whole name. */
  function missing(made, tasks) {
    const job = t => t.stage === 'pre' && (/^\s*content (planning|drafting)\b/i.exec(t.item) || [])[1], word = t => (job(t) || '').toLowerCase(), name = t => t.item.trim().toLowerCase(), split = t => new Set(made.filter(x => word(x) === word(t) && x.brand === t.brand).map(name)).size > 1;
    return made.filter(t => !job(t) || !tasks.some(x => word(x) === word(t) && (!split(t) || name(x) === name(t)) && batchOf(x) === batchOf(t) && (x.brand === t.brand || x.brand === 'all')));
  }
  /* What a month will be, said before it is made. */
  function summary(list) {
    if (!list.length) return null; const by = new Map(); list.forEach(t => by.set(t.cid, [...(by.get(t.cid) || []), t])); const all = [...by.values()], n = k => all.filter(l => typeOf(l[0].item) === k).length, days = list.map(t => SR.weekStart(t.month, t.week)).sort(), posts = all.filter(l => l.some(t => t.stage === 'post'));
    return { reels: n('reels'), post: n('post'), general: n('general'), from: days[0], to: SR.addDays(days[days.length - 1], 6), posts: posts.length, dated: posts.filter(l => l[0].date).length };
  }
  const batchOf = t => t.cycle || t.month;
  function nextFree(tasks, from) { const used = new Set(tasks.map(batchOf)); let m = from; while (used.has(m)) m = addMonths(m, 1); return m; }
  /* For each brand: how many contents come, how many this month has, and how many of the new ones it has already by the same name. */
  function byBrand(made, tasks, ym, brands) {
    const some = (l, b) => { const m = new Map(); l.forEach(t => { if (t.brand === b) m.set(t.cid, t.item); }); return [...m.values()]; }, old = tasks.filter(t => batchOf(t) === ym);
    return brands.map(brand => { const come = some(made, brand), had = some(old, brand); return { brand, adds: come.length, there: had.length, twice: come.filter(i => had.includes(i)).length }; });
  }
  const already = (tasks, ym) => new Set(tasks.filter(t => batchOf(t) === ym).map(t => t.cid)).size;

  /* ---------- the first template, from a month that has everything ----------
     Its contents with all their steps, wherever those are. Reels and Post are told apart by a number; one that has none gets the next. */
  function fromMonth(tasks, ym, o) {
    /* A second shoot was an accident of that month, not its rule. */
    const all = tasks.filter(t => batchOf(t) === ym), mine = all.filter(t => SR.shootNo(t, all.filter(x => x.cid === t.cid)) < 2), by = new Map(), days = new Set(), names = new Map(), gap = t => { const n = s => { const [y, m] = s.split('-').map(Number); return y * 12 + m; }; return n(ym) - n(t.month); };
    mine.forEach(t => by.set(t.cid, [...(by.get(t.cid) || []), t])); const used = new Set(), key = (t, item) => t.brand + '|' + item;
    const list = [...by].map(([cid, l]) => ({ cid, t: l[0], type: typeOf(l[0].item), date: (l.find(t => t.date) || {}).date || '9' })).sort((a, b) => a.date.localeCompare(b.date) || a.cid.localeCompare(b.cid)), give = (c, item) => { used.add(key(c.t, item)); names.set(c.cid, item); };
    list.forEach(c => { if ((c.type === 'general' || Number(numOf(c.t.item))) && !used.has(key(c.t, c.t.item))) give(c, c.t.item); });
    list.filter(c => !names.has(c.cid)).forEach(c => { const word = c.type === 'general' ? c.t.item : c.type === 'reels' ? 'Reels' : 'Post'; let n = c.type === 'general' ? 2 : 1; while (used.has(key(c.t, `${word} ${n}`))) n++; give(c, `${word} ${n}`); });
    return mine.map(t => { const k = SR.dayKey(t), again = k && days.has(k); if (k) days.add(k); return { id: o.uid(), item: names.get(t.cid), brand: t.brand, stage: t.stage, owner: t.owner, days: again || t.owner === 'outsource' || t.stage === 'post' ? 0 : k ? SR.dayTotal(mine.filter(x => SR.dayKey(x) === k)) : Number(t.days) || 0, week: Math.min(4, t.week), cycleRel: gap(t), note: t.note || '', ...(t.format ? { format: t.format } : {}) }; });
  }

  return { fromMonth, col, place, weekText, dayOf, typeOf, lines, moveStep, turned, load, nextNo, draft, itemOf, allowed, fill, startSteps, fresh, wrong, planLine, copyLine, make, missing, summary, byBrand, nextFree, already };
});
