/* The Template: one line per content, its steps in the weeks they are done. A click opens the sheet of one line, a drag
   moves a step within its line. Rules come from js/template-rules.js, colours and icons from js/look.js; picking up,
   menus, sheets and saving come from js/app.js. Loaded after it. */
window.Template = (function () {
  const TR = window.TemplateRules, DAYS = [_t('Monday'), _t('Tuesday'), _t('Wednesday'), _t('Thursday'), _t('Friday'), _t('Saturday'), _t('Sunday')], body = $('#tplBody'), ov = $('#tplOv');
  const list = () => state.template.tasks || [], using = () => liveOf(list()), brandIds = () => brandsNow().map(b => b.id), newIds = { uid, cid: cidOf }, madeBy = () => ({ ...newIds, lead: (window.Profile && Profile.person && Profile.person()) || '' }), outside = c => c < 1 || c > 4, nameOfBrand = b => brandOf(b).short || brandOf(b).name;
  /* A filter hides lines by brand and type. By who does it, it hides steps, but the line stays whole when it is opened. */
  const fits = t => visible({ ...t, month: '', stage: 'post' }, true), byWho = s => s.tasks.some(t => visible({ ...t, month: '' }, true));
  const lines = () => TR.lines(list().filter(fits), brandIds()), find = key => lines().find(l => l.key === key);

  /* ---------- the page ---------- */
  function chips(s) {
    const by = new Map(); s.tasks.forEach(t => { const d = TR.dayOf(t), v = s.stage === 'post' ? d === null ? '' : DAYS[d].slice(0, 3) : t.owner === 'outsource' ? _t('Out') : dd(Number(t.days) || 0); by.set(v, [...(by.get(v) || []), t.brand]); });
    if (by.size === 1) { const v = [...by.keys()][0]; return `<span class="tg${v ? '' : ' any'}">${v || _t('Any day')}</span>`; }
    return `<span class="two">${[...by].map(([v, bs]) => `<span class="tg">${bs.map(b => logoHtml(brandOf(b))).join('')}${v || _t('Any')}</span>`).join('')}</span>`;
  }
  function cardHtml(l, s) {
    const out = s.stage !== 'post' && s.tasks.every(t => t.owner === 'outsource'), id = esc(s.tasks[0].id);
    return `<div class="tk ${Look.of(l.type, s.stage)}${out ? ' out' : ''}" data-key="t:${id}" data-leave data-id="${id}" data-line="${esc(l.key)}" data-col="${s.col}" data-k="${s.stage}" role="group" tabindex="0" aria-label="${_t`${esc(l.item)}, ${stageOf(s.stage).name}, ${TR.weekText(s.col)}. Press Enter to open.`}"><span class="si">${Look.icon(s.stage)}</span><b>${stageOf(s.stage).short}</b>${chips(s)}${canWrite ? `<button type="button" class="more" data-more aria-label="${_t`More for ${esc(l.item)}, ${stageOf(s.stage).short}`}" title="${_t('More')}" aria-haspopup="menu"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3.4" cy="8" r="1.35"/><circle cx="8" cy="8" r="1.35"/><circle cx="12.6" cy="8" r="1.35"/></svg></button>` : ''}</div>`;
  }
  function rowHtml(l, next, cols) {
    const steps = l.steps.filter(byWho), a = steps[0].col, z = steps[steps.length - 1].col, colour = Look.of(l.type, steps[0].stage).replace(/ (glass|deep)/g, '');
    return `<tr class="${next && next.type !== l.type ? 'gap' : ''}" data-key="r:${esc(l.key)}"><td><button type="button" class="lname" data-edit="${esc(l.key)}"><b>${esc(l.item)}</b><span>${l.brands.map(b => logoHtml(brandOf(b))).join('')}</span></button></td>` + cols.map(c => {
      const here = steps.filter(s => s.col === c), on = a !== z && c >= a && c <= z;
      return `<td class="drop${outside(c) ? ' far' : ''}${on ? ` ln ${colour}${c === a ? ' fst' : ''}${c === z ? ' lst' : ''}` : ''}${here.length ? '' : ' no'}" data-w="${c}" data-line="${esc(l.key)}">${here.length ? `<span class="sh">${TR.weekText(c)}</span>` : ''}${here.map(s => cardHtml(l, s)).join('')}</td>`;
    }).join('') + '</tr>';
  }
  function loadHtml(cols) {
    const cap = capDays();
    return `<tr class="load" data-key="r:load"><td>${_t`${esc(specialistName())}'s days`}<small>${_t('in a normal month')}</small></td>${cols.map(c => { if (outside(c)) return '<td class="far no"></td>'; const d = TR.load(using(), c); return `<td class="${d > cap ? 'over' : ''}"><span class="sh">W${c}</span><b>${d}</b> ${_t`of ${cap}`}<span class="lbar"><i style="width:${Math.min(100, d / cap * 100)}%"></i></span></td>`; }).join('')}</tr>`;
  }
  function view() {
    const v = { title: _t('Monthly template'), extra: '' };
    if (!list().length) { v.hint = _t('The rule every month runs on.'); v.html = emptyHtml(_t('No template yet'), _t('Add the contents you make every month, or start from a month that already has them.'), `<br><button class="btn ink" id="buildTpl" ${canWrite ? '' : 'disabled'}>${_t`Build template from ${monthLabel(ui.month)}`}</button>`); return v; }
    v.hint = `${_t('One line per content, the same every month.')} ` + (innerWidth <= 700 ? _t('Tap a step to change it.') : _t('Drag a step to another week, or click it to change it. Days are for each project.'));
    const ls = lines().filter(l => l.steps.some(byWho)), cols = []; for (let c = Math.min(0, ...ls.map(l => l.a)), z = Math.max(6, ...ls.map(l => l.z)); c <= z; c++) cols.push(c);
    const before = cols.filter(c => c < 1).length, after = cols.filter(c => c > 4).length;
    v.html = `<div class="mx-box" data-key="v:tpl">${Sea.html(48, 96)}<div class="mx-wrap"><table class="tl"><thead><tr class="g"><th></th><th class="far" colspan="${before}">${_t('Month before')}</th><th colspan="4">${_t('The month')}</th><th class="far" colspan="${after}">${_t('Month after')}</th></tr><tr><th>${_t('Content')}</th>${cols.map(c => `<th class="${outside(c) ? 'far' : ''}">W${TR.place(c).week}</th>`).join('')}</tr></thead><tbody>`
      + (ls.map((l, i) => rowHtml(l, ls[i + 1], cols)).join('') || `<tr data-key="r:none"><td colspan="${cols.length + 1}">${_t('Nothing fits the filter.')}</td></tr>`) + loadHtml(cols) + '</tbody></table></div></div>';
    return v;
  }
  /* Dropped in another week of its line. A week that gets too full asks first, as everywhere. */
  const asWeeks = l => l.map(t => ({ ...t, days: Number(t.days) || 0, month: 'tpl' }));
  function move(key, stage, from, to, sure) {
    const l = find(key), out = l && TR.moveStep(list(), l, stage, from, to); if (!out) return;
    if (!sure && SR.overtime(asWeeks(list()), asWeeks(out), capDays())) { willOvertime(asWeeks(list()), asWeeks(out), true).then(ok => { if (ok) move(key, stage, from, to, true); }); return; }
    const odd = TR.turned(l, stage, from, to), short = stageOf(stage).short;
    saveTemplate(out, _t`Move ${l.item} · ${short}`); Moves.undoToast(_t`${l.item} · ${short} is now in ${TR.weekText(to)}${odd ? _t`. ${stageOf(odd.stage).short} is in ${TR.weekText(odd.col)}, so the order is turned around` : ''}`, odd ? 4600 : 2400);
  }

  /* ---------- the sheet of one line ----------
     d: the draft (see TR.draft), plus isNew, busy, first: how it opened, odd: brands that are not in Settings, type0: its own type with its steps. */
  let d = null, made = 0;
  const plain = () => JSON.stringify([d.type, d.single, d.num, d.name, d.brands, d.steps]), named = steps => { steps.forEach(s => { s.key = s.key || 's' + ++made; }); return steps; };
  const seg = (attr, items, cur, label) => `<div class="seg" role="group" aria-label="${label}"><i class="thumb" data-live></i>${items.map(([v, l]) => `<button type="button" ${attr} data-v="${v}" class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
  const line = (key, label, value, id) => `<div class="gr" data-key="${key}">${id ? `<label for="${id}">${label}</label>` : `<span class="gl">${label}</span>`}<div class="gv">${value}</div></div>`;
  const stepper = (by, input, off) => `<span class="step${off ? ' off' : ''}"><button type="button" data-step="-${by}" aria-label="${_t('Less')}">−</button>${input}<button type="button" data-step="${by}" aria-label="${_t('More')}">+</button></span>`;
  function start(draft, isNew, from) { d = Object.assign(draft, { isNew, odd: draft.brands.filter(b => !brandIds().includes(b)) }); named(d.steps); d.type0 = clone({ type: d.type, num: d.num, name: d.name, steps: d.steps }); d.first = plain(); draw(false); openOv('#tplOv', from); body.scrollTop = 0; }
  function open(key, from, stage) {
    const l = find(key); if (!l) return; hidePop(true); start(TR.draft(l), false, from);
    if (stage) setTimeout(() => { const n = body.querySelector(`[data-stage="${stage}"]`); if (n) n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 260);
  }
  function add(from) { if (!canWrite) return; const want = ui.brand !== 'all' ? [ui.brand] : brandIds(); start({ ...TR.fresh(['post', 'single'].includes(ui.type) ? 'post' : 'reels', list(), want), single: ui.type === 'single' }, true, from); }
  function brandRow(s, i, b) {
    const t = s.by[b], n = esc(nameOfBrand(b)), at = `data-i="${i}" data-b="${esc(b)}"`, away = t.owner === 'outsource';
    return line('b:' + esc(b), logoHtml(brandOf(b)) + n, s.stage === 'post' ? `<select ${at} data-day aria-label="${_t`Posting day of ${n}`}"><option value="">${_t('Any day')}</option>${DAYS.map((l, k) => `<option value="${k}"${t.day === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`
      : seg(`data-who ${at}`, [['personal', _t('Self')], ['outsource', _t('Outsource')]], t.owner, `${_t('Who does it,')} ` + n) + stepper(.5, `<input ${at} data-days inputmode="decimal" value="${t.days || ''}" placeholder="0" aria-label="${_t`Days for ${n}`}">`, away));
  }
  function stepHtml(s, i, lo, hi) {
    let weeks = ''; for (let c = lo; c <= hi; c++) weeks += `<option value="${c}"${c === s.col ? ' selected' : ''}>${TR.weekText(c)}</option>`;
    return `<div data-key="${s.key}" data-stage="${s.stage}" data-leave><h4 class="gh th"><span class="si">${Look.icon(s.stage)}</span>${stageOf(s.stage).name}<button type="button" class="link" data-rm="${i}">${_t('Remove')}</button></h4><div class="grp">${line('week', _t('Week'), `<select id="tw${i}" data-week="${i}">${weeks}</select>`, 'tw' + i)}${d.brands.map(b => brandRow(s, i, b)).join('')}</div></div>`;
  }
  function draw(live = true) {
    $('#tplTitle').textContent = d.isNew ? _t('New content') : TR.itemOf(d) || _t('Content'); $('#tDel').hidden = d.isNew || !canWrite; $('#tSave').textContent = d.isNew ? _t('Add') : _t('Save'); $('#tSave').disabled = !canWrite;
    d.steps.sort((a, b) => a.col - b.col || stageIdx(a.stage) - stageIdx(b.stage)); const at = d.steps.map(s => s.col), lo = Math.min(0, ...at), hi = Math.max(6, ...at), left = canWrite ? TR.allowed(d).filter(s => !d.steps.some(x => x.stage === s)) : [];
    Motion.morph(body, `<div class="grp" data-key="info">${line('kind', _t('Kind'), seg('data-kind', [['content', _t('Content')], ['task', _t('Task')]], d.type === 'general' ? 'task' : 'content', _t('Kind')))}`
      + (d.type === 'general' ? '' : line('type', _t('Format'), `<select id="tType">${Object.entries(FORMAT_NAME).map(([v, l]) => `<option value="${v}"${v === (d.single ? 'single' : d.type) ? ' selected' : ''}>${l}</option>`).join('')}</select>`, 'tType'))
      + (d.type === 'general' ? line('name', _t('Name'), `<input class="plain" id="tName" value="${esc(d.name)}" placeholder="Content Planning" maxlength="200">`, 'tName') : line('num', _t('No.'), stepper(1, `<input id="tNum" inputmode="numeric" value="${esc(d.num)}">`), 'tNum'))
      + line('brands', _t('Projects'), [...brandIds(), ...d.odd].map(b => `<button type="button" class="bpick${d.brands.includes(b) ? ' on' : ''}" data-brand="${esc(b)}" aria-pressed="${d.brands.includes(b)}">${logoHtml(brandOf(b))}${esc(nameOfBrand(b))}</button>`).join('')) + '</div>'
      + d.steps.map((s, i) => stepHtml(s, i, lo, hi)).join('')
      + (left.length ? `<div class="adds" data-key="add">${left.map(s => `<button type="button" class="btn" data-addst="${s}"><span class="si">${Look.icon(s)}</span>${_t`Add ${stageOf(s).name}`}</button>`).join('')}</div>` : '') + '<p class="gf bad" id="tBad" data-key="bad" role="alert" hidden></p>', live);
    if (!canWrite) body.querySelectorAll('button,input,select').forEach(n => { n.disabled = true; });
    requestAnimationFrame(() => Motion.thumbs(ov));
  }
  const say = m => { const n = $('#tBad'); n.textContent = m; n.hidden = !m; if (m) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  /* Another type has other steps. Back to its own type: its own steps are back too. */
  function setType(v) {
    d.single = v === 'single'; if (d.single) v = 'post'; if (v === d.type) { draw(); return; } const own = d.type0, single = d.single;
    if (v === own.type) Object.assign(d, clone(own), { single }); else { d.type = v; d.num = v === 'general' ? '' : String(TR.nextNo(list(), v)); d.steps = d.isNew ? [] : d.steps.filter(s => TR.allowed(d).includes(s.stage)); if (!d.steps.length) d.steps = named(TR.startSteps(v, d.brands)); }
    d.steps.forEach(s => TR.fill(s, d.brands)); draw();
  }
  function addStep(stage) { const last = d.steps[d.steps.length - 1]; d.steps.push(...named([TR.fill({ stage, col: last ? Math.min(6, last.col + 1) : 1, by: {} }, d.brands)])); draw(); }
  function press(e) {
    const b = e.target.closest('button'); if (!b || !d || !canWrite) return; const x = b.dataset;
    if ('brand' in x) { d.brands = [...brandIds(), ...d.odd].filter(y => y === x.brand ? !d.brands.includes(y) : d.brands.includes(y)); d.steps.forEach(s => TR.fill(s, d.brands)); draw(); }
    else if ('kind' in x) { if ((x.v === 'task') !== (d.type === 'general')) { const was = d.single ? 'single' : d.type, back = d.back; setType(x.v === 'task' ? 'general' : back && back !== 'general' ? back : 'reels'); d.back = was; } }
    else if (x.rm) { d.steps.splice(Number(x.rm), 1); draw(); } else if (x.addst) addStep(x.addst);
    else if ('who' in x) { const s = d.steps[x.i], t = s.by[x.b]; t.owner = x.v; if (x.v === 'personal' && !t.days) t.days = SR.DEFAULT_DAYS[s.stage]; draw(); }
    else if (b.id === 'tSave') save(); else if (b.id === 'tDel') remove(d.ids, d.type0.name);
  }
  function type(e) {
    const t = e.target, x = t.dataset; if (!d) return;
    if (t.id === 'tType') setType(t.value); else if (t.id === 'tName') d.name = t.value; else if (t.id === 'tNum') d.num = t.value.replace(/\D/g, '').replace(/^0+/, ''); else if ('days' in x) d.steps[x.i].by[x.b].days = Math.max(0, SR.halfRound(parseFloat(t.value) || 0));
    else if (x.week) { d.steps[x.week].col = Number(t.value); draw(); } else if ('day' in x) d.steps[x.i].by[x.b].day = t.value === '' ? null : Number(t.value);
    if (!d.isNew) $('#tplTitle').textContent = TR.itemOf(d) || _t('Content'); say('');
  }
  const shut = () => { d = null; closeMenu(); closeOv('#tplOv'); };
  async function close() {
    if (!d) { closeOv('#tplOv'); return; }
    if (canWrite && plain() !== d.first && await ask(_t('Discard changes?'), _t('This content has changes that are not saved yet.'), [{ label: _t('Keep editing'), value: null, cls: 'ink' }, { label: _t('Discard'), value: 'go', cls: 'danger' }]) !== 'go') return;
    shut();
  }
  async function save() {
    if (!d || !canWrite || d.busy) return; const mine = d, bad = TR.wrong(d, list()); if (bad) { say(bad.twice === undefined ? bad : _t`${bad.item} is already in the template for ${brandOf(bad.twice).name}.`); return; }
    const plan = () => TR.planLine(mine, list(), newIds), item = TR.itemOf(d), first = plan(); if (!first) { shut(); return; }
    mine.busy = true;
    try {
      if (!await willOvertime(asWeeks(list()), asWeeks(first)) || d !== mine) return;
      /* Someone else may have changed something while the question was open. */
      const out = plan(); shut(); if (!out) return;
      if (await saveTemplate(out, (mine.isNew ? `${_t('Add')} ` : `${_t('Edit')} `) + item + ` ${_t('in the template')}`)) toast(`${mine.isNew ? _t('Added') : _t('Saved')} · ${item}`); else if (canWrite && !d) { d = mine; draw(false); openOv('#tplOv'); }
    } finally { mine.busy = false; }
  }

  /* ---------- delete, duplicate ---------- */
  const idsOf = l => l.steps.flatMap(s => s.tasks.map(t => t.id)), without = ids => list().filter(t => !ids.includes(t.id));
  async function remove(ids, item) {
    if (await ask(_t`Delete ${item} from the template?`, _t('Months you already generated stay as they are.'), [{ label: _t('Cancel'), value: null }, { label: _t('Delete'), value: 'go', cls: 'danger' }]) !== 'go') return;
    if (d) shut(); const out = without(ids); if (out.length === list().length) { toast(_t('Someone else deleted this already.'), 3000); return; }
    if (await saveTemplate(out, _t`Delete ${item} in the template`)) toast(_t`Deleted · ${item}`);
  }
  async function drop(l, s) { if (l.steps.length === 1) { remove(idsOf(l), l.item); return; } const short = stageOf(s.stage).short; if (await saveTemplate(without(s.tasks.map(t => t.id)), _t`Remove ${l.item} · ${short}`)) toast(_t`${short} removed from ${l.item}`); }
  async function copy(l) { const out = TR.copyLine(list(), l, newIds), item = out[out.length - 1].item; if (await saveTemplate(out, `${_t('Duplicate')} ` + l.item)) toast(_t`${item} added, the same as ${l.item}`); }
  function menu(el, x, y) {
    const { line: key, k } = el.dataset, l = find(key), s = l && l.steps.find(n => n.stage === k && n.col === Number(el.dataset.col)); if (!s) return; hidePop(true);
    const weeks = () => openMenu(el, Array.from({ length: 7 }, (_, c) => ({ v: String(c), l: TR.weekText(c), hint: c === s.col ? _t('Here now') : '' })), { at: { x, y }, pick: c => { if (Number(c) !== s.col) move(key, k, s.col, Number(c)); } });
    const go = { week: weeks, edit: () => open(key, el, k), copy: () => copy(l), drop: () => drop(l, s), del: () => remove(idsOf(l), l.item) };
    openMenu(el, [{ v: 'edit', l: `${_t('Edit')} ` + l.item }, { v: 'week', l: _t('Move to…') }, { v: 'copy', l: _t('Duplicate line') }, { v: 'drop', l: _t`Remove ${stageOf(k).short}`, cls: 'del' }, { v: 'del', l: _t('Delete line…'), cls: 'del' }], { at: { x, y }, pick: v => go[v]() });
  }

  /* ---------- a template from a month, a month from the template ---------- */
  async function build() { const out = TR.fromMonth(liveTasks(), ui.month, newIds); if (!out.length) { toast(_t`No contents in ${monthLabel(ui.month)} to build from`); return; } if (await saveTemplate(out, _t('Build template'))) toast(`${_t('Template built from')} ` + monthLabel(ui.month)); }
  /* on: the brands to make it for. A template line for all brands is split between all of them first, so that leaving one out changes nothing for the others. */
  let had = 0, on = new Set();
  const forMonth = to => TR.missing(TR.make(using(), to, brandIds(), madeBy()), allTasks()).filter(t => on.has(t.brand));
  /* What the template is for: the brands of Settings, and whatever else has lines in it, like General or a brand that was taken out. */
  const inTpl = made => [...new Set([...brandIds(), ...made.map(t => t.brand)])];
  function preview() {
    const to = $('#aMonth').value, s = TR.summary(forMonth(to)), full = TR.make(using(), to, brandIds(), madeBy()), made = TR.missing(full, allTasks()), left = [...new Set(full.filter(t => !made.includes(t) && on.has(t.brand)).map(t => `${brandOf(t.brand).name} ${t.item}`))], all = TR.byBrand(made, liveTasks(), to, inTpl(full)), has = all.filter(b => on.has(b.brand)).reduce((n, b) => n + b.there, 0), total = all.filter(b => on.has(b.brand)).reduce((n, b) => n + b.adds, 0); had = TR.already(liveTasks(), to); const day = ds => SR.dayShort(ds), week = ds => { const w = SR.weekOf(ds); return weekName(w.ym, w.w); };
    $('#aGo').textContent = _t`Generate ${total} content${total === 1 ? '' : 's'}`; $('#aGo').disabled = !s || !canWrite;
    const rows = `<div class="grp abr" role="group" aria-label="${_t('Projects')}">${all.map(b => `<label class="gr"><input type="checkbox" class="tick lg" data-gb="${esc(b.brand)}" ${on.has(b.brand) ? 'checked' : ''} ${b.adds ? '' : 'disabled'}>${logoHtml(brandOf(b.brand))}<span class="ab"><b>${esc(brandOf(b.brand).name)}</b><small>${b.adds ? _t`Adds ${b.adds}` : full.some(t => t.brand === b.brand) ? _t('Nothing new') : _t('Nothing in the template')}${b.there ? ` ${_t`· ${b.there} already there`}` : ''}${b.twice ? ` · <span class="late">${_t`${b.twice} by the same name`}</span>` : ''}</small></span></label>`).join('')}</div>`;
    $('#aSay').innerHTML = rows + (s ? `<div class="grp">${line('n', _t('Contents'), [[s.reels, 'Reels'], [s.post, 'Post'], [s.general, _t('other')]].filter(x => x[0]).map(x => x.join(' ')).join(', '))}${line('from', _t('First work'), _t`${week(s.from)}, from ${day(s.from)}`)}${line('to', _t('Last week'), _t`${week(s.to)}, until ${day(s.to)}`)}${s.posts ? line('dated', _t('Posting day filled in'), _t`${s.dated} of ${s.posts}`) : ''}</div>${has ? `<p class="gf warn">${_t`${monthLabel(to)} already has ${has} content${has > 1 ? 's' : ''}. The new ones come on top.`}</p>` : ''}${left.length ? `<p class="gf">${_t`There already, so not made again: ${esc(left.join(', '))}.`}</p>` : ''}` : `<p class="gf">${all.some(b => b.adds) ? _t('Tick at least one brand.') : _t('The template has nothing for your brands yet.')}</p>`);
  }
  /* month: the one to fill, else the next that is still free. */
  function askMonth(from, month) { if (!list().length) { toast(_t('The template is empty')); return; } fillMonths($('#aMonth'), month || TR.nextFree(liveTasks(), nowWeek().ym)); on = new Set(ui.brand !== 'all' && brandIds().includes(ui.brand) ? [ui.brand] : inTpl(TR.make(using(), $('#aMonth').value, brandIds(), madeBy()))); preview(); openOv('#applyOv', from); }
  async function generate() {
    const to = $('#aMonth').value, out = forMonth(to), n = new Set(out.map(t => t.cid)).size; if (!n || !canWrite) return;
    /* Someone else filled this month while the window was open: say so first. */
    if (TR.already(liveTasks(), to) !== had) { preview(); toast(_t`Someone else just changed ${monthLabel(to)}. Look again.`, 4500); return; }
    closeOv('#applyOv'); Object.assign(ui, { view: 'schedule', sub: 'matrix', month: to }); const saved = commit(`${_t('Generate')} ` + monthLabel(to), out), step = Moves.mark(); if (await saved) Moves.undoToast(_t`${n} contents made for ${monthLabel(to)}`, 9000, step);
  }

  root.addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (b) open(b.dataset.edit, b); else if (e.target.closest('#buildTpl')) build(); });
  ov.addEventListener('click', press); ov.addEventListener('input', type);
  /* A number still being typed is not rounded under the fingers: only when the field is left. */
  ov.addEventListener('focusout', e => { if (e.target.dataset && 'days' in e.target.dataset) setTimeout(() => { if (d) draw(); }, 0); });
  $('#aSay').addEventListener('change', e => { const b = e.target.dataset.gb; if (b === undefined) return; if (e.target.checked) on.add(b); else on.delete(b); preview(); const f = $('#aSay').querySelector(`[data-gb="${b}"]`); if (f) f.focus(); });
  $('#aMonth').addEventListener('change', preview); $('#aGo').onclick = generate;
  return { view, move, open, add, menu, askMonth, close, save };
})();
