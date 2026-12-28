/* The dashboard above the toolbar: how far this month is, the reminder to plan the next one, and what needs a hand.
   Always this month and all projects: it stands above the toolbar, so neither the arrows nor the filters change it.
   The rules are in js/dash-rules.js. In the page this is window.Dash; js/app.js draws it on every render(). */
window.Dash = (function () {
  const DR = window.DashRules, CR = window.CalendarRules, WORD = SR.STATUS, FOLD = 'sm-dash-fold', FEW = 3;
  /* pick: the Status whose contents are listed, more: all lines of Needs attention, edit: the ticks are open although every project is planned, shut: Needs attention is folded. */
  let pick = '', more = false, edit = false, shut = matchMedia('(max-width:700px)').matches;
  try { const f = localStorage.getItem(FOLD); if (f) shut = f === '1'; } catch (e) { /* private mode: it starts as the screen suggests */ }
  const month = ym => Lang.zh ? monthShort(ym) : new Date(ym + '-15').toLocaleString('en', { month: 'long' }), given = () => ({ tasks: allTasks(), settings: state.settings, today: today() });
  const attrs = (t, k = t.stage) => `data-id="${esc(t.id)}" data-k="${k}" data-c="${esc(t.cid)}" role="group" tabindex="0"`;

  /* foot: the last line of the card. */
  function progress(ym, behind, foot) {
    const cs = DR.contents(allTasks(), ym), n = s => cs.filter(c => c.state === s).length, left = cs.length - n('posted'), late = cs.filter(c => CR.isLate(c.post, today())).length;
    if (!cs.length) return `<section class="oc op" data-key="o:p"><div class="ot"><p class="oh"><b>0</b><span>${_t`to post in ${month(ym)}`}</span></p><p class="os">${_t('Nothing has a posting week in this month yet.')}</p></div>${foot}</section>`;
    const known = new Set(state.settings.brands.map(b => b.id)), rows = [...state.settings.brands.map(b => ({ b, l: cs.filter(c => c.post.brand === b.id) })), { b: { id: '', name: _t('All projects') }, l: cs.filter(c => !known.has(c.post.brand)) }].filter(r => r.l.length);
    const block = c => `<div class="ob s-${c.state}" data-key="ob:${esc(c.cid)}" ${attrs(c.post)} aria-label="${esc(nameOf(c.post))}, ${WORD[c.state]}" title="${esc(nameOf(c.post))} · ${WORD[c.state]}"><span>${esc(nameOf(c.post))}</span></div>`;
    return `<section class="oc op" data-key="o:p"><div class="ot"><p class="oh"><b>${n('posted')}</b><span>${_t`of ${cs.length} posted in ${month(ym)}`}</span></p><p class="os"><span title="${_t('The arrows and filters below do not change this')}">${_t('All projects.')}</span> ${left ? _t`${left} to go until ${SR.dayLong(DR.lastDay(ym))}.` : _t('Everything is out.')}${late ? `<button type="button" class="bad" data-o="late" data-say="late" title="${_t('Show everything that is late')}">${_t`${late} posting${late > 1 ? 's' : ''} late`}</button>` : left && !behind ? `<em class="good" data-say="fine">${_t('Nothing late')}</em>` : ''}</p>`
      + `</div><div class="ost" role="group" aria-label="${_t('Status')}">${DR.STATES.map(s => `<button type="button" class="osb${pick === s ? ' on' : ''}" data-key="os:${s}" data-o="state" data-s="${s}" aria-expanded="${pick === s}" title="${_t`${pick === s ? _t('Hide') : _t('Show')} these contents`}"><b>${n(s)}</b><span><i class="s-${s}"></i>${WORD[s]}</span></button>`).join('')}</div>${pick ? listed(cs.filter(c => c.state === pick)) : ''}`
      + rows.map(r => `<div class="or${wide.has(r.b.id) ? ' wide' : ''}" data-key="or:${esc(r.b.id)}"><button type="button" class="onm" data-o="row" data-b="${esc(r.b.id)}" aria-expanded="${wide.has(r.b.id)}" title="${wide.has(r.b.id) ? _t('Hide the names') : _t('Show the names')}">${r.b.id ? logoHtml(r.b) : ''}<b>${esc(r.b.name)}</b><small>${n2(r.l)}</small></button><div class="obs" style="--n:${Math.max(6, ...rows.map(x => x.l.length))}">${r.l.map(block).join('')}</div>${wide.has(r.b.id) ? `<div class="onames" data-key="on" data-leave>${r.l.map(c => `<div class="onl" ${attrs(c.post)}><i class="s-${c.state}"></i><b>${esc(nameOf(c.post))}</b><small>${WORD[c.state]}${CR.isLate(c.post, today()) ? ', <span class="late" data-say="late">' + _t('late') + '</span>' : ''}</small></div>`).join('')}</div>` : ''}</div>`).join('') + foot + '</section>';
  }
  /* The contents of one Status, each with the tick for what comes next. */
  function listed(l) {
    const line = c => { const x = DR.nextOf(c.l), t = x && (x.plan ? x.t : x), name = esc(nameOf(c.post)), late = t && CR.isLate(x.plan ? c.post : t, today());
      return `<div class="ow" data-key="ol:${esc(c.cid)}" data-leave ${attrs(t || c.post)}>${!t ? '<span class="okd" aria-hidden="true">✓</span>' : x.plan ? tickHtml('plan', false, _t('Planned'), nameOf(t)) : tickHtml('stage', false, t.stage === 'shoot' ? _t('Shot') : _t`${stageOf(t.stage).name} done`, nameOf(t))}${logoHtml(brandOf(c.post.brand))}<span class="ox"><b>${name}</b><small>${t ? _t`Next: ${x.plan ? _t('Plan') : stageOf(t.stage).short}${late ? ', <span class="late" data-say="late">' + _t('late') + '</span>' : ''}` : WORD.posted}</small></span></div>`; };
    return `<div class="ows stl" data-key="ol">${l.map(line).join('') || `<p class="os">${_t('Nothing here now.')}</p>`}</div>`;
  }
  /* Projects whose contents are listed by name below their bars. */
  const wide = new Set();
  const n2 = l => _t`${l.filter(c => c.state === 'posted').length} of ${l.length}`;

  /* From the second-to-last week on, one tick per project; all ticked, it becomes a few quiet words. ask: it stands by itself, for it wants something. */
  function plan() {
    const all = given(), p = DR.planning(all.today), left = DR.toPlan(all); if (!left) return { html: '' }; const name = month(p.month), there = DR.contents(all.tasks, p.month);
    if (!left.length && !edit) return { html: `<div class="on-ok" data-key="o:n"><h3><span class="okd" aria-hidden="true">✓</span>${_t`${name} is planned`}</h3><button type="button" data-o="edit">${_t('Change')}</button></div>` };
    const row = b => {
      const its = there.filter(c => c.post.brand === b.id), n = its.length, bare = its.filter(c => c.state === 'none').length, on = !left.includes(b.id);
      return `<label class="ow${on ? ' done' : ''}" data-key="on:${esc(b.id)}"><input type="checkbox" class="tick" data-plan="${esc(b.id)}" ${on ? 'checked' : ''} ${canWrite ? '' : 'disabled'} aria-label="${_t`${esc(b.name)} is planned`}">${logoHtml(b)}<span class="ox"><b>${esc(b.name)}</b><small>${on ? _t('Planned') : n ? _t`${n} already in ${name}${bare ? (bare === n ? _t(', not planned yet') : _t`, ${bare} not planned yet`) : ''}` : _t`Nothing in ${name} yet`}</small></span></label>`;
    };
    return { ask: true, html: `<section class="oc on-ask" data-key="o:n"><div><h3 data-say="month">${_t`Plan ${name}`}</h3><p class="os">${_t`Starts ${SR.dayLong(SR.weekStart(p.month, 1))}. Tick a project once its contents are decided.`}</p></div><div class="ows">${state.settings.brands.map(row).join('')}</div>`
      + `<div class="onb">${left.length ? '' : `<button type="button" class="btn" data-o="edit">${_t('Done')}</button>`}<button type="button" class="btn ink" data-o="gen" ${canWrite ? '' : 'disabled'}>${_t`Generate ${name}`}</button></div></section>` };
  }

  function why(x) {
    if (x.kind === 'plan') return _t`${month(x.t.cycle || x.t.month)} batch, not planned yet`;
    if (x.asset) return _t`Assets were due ${SR.dayLong(x.due)}`; const s = stageOf(x.t.stage).name, d = CR.lastOf(x.t), out = x.post && CR.dayOf(x.post);
    return x.kind === 'late' ? _t`${s} was due ${d ? SR.dayLong(d) : _t('in') + ' ' + weekName(x.t.month, x.t.week)}` : _t`Posts ${out ? out === today() ? _t('today') : SR.dayLong(out) : _t('this week')}, ${s.toLowerCase()} is not done`;
  }
  function attention(l) {
    /* Who is not planned yet has places of its own: behind many late things nobody would see it. */
    const wait = l.filter(x => x.kind === 'plan'), show = more ? l : [...l.filter(x => x.kind !== 'plan').slice(0, FEW), ...wait.slice(0, FEW)], rest = more ? 0 : l.length - show.length;
    if (!l.length) return `<div class="oa none" data-key="o:a"><h3 data-say="fine">${_t('Needs attention')}</h3><p class="os">${_t('Nothing is late and nothing is in a hurry.')}</p></div>`;
    const line = x => `<div class="ow" data-key="da:${esc(x.t.id)}${x.asset ? ':a' : ''}" data-leave ${attrs(x.t, x.asset ? 'asset' : x.t.stage)}>${x.kind === 'plan' ? tickHtml('plan', false, _t('Planned'), nameOf(x.t)) : x.asset ? tickHtml('asset', x.t.done, _t('Assets handed over'), nameOf(x.t)) : tickHtml('stage', SR.stageDone(x.t), x.t.stage === 'shoot' ? _t('Shot') : _t`${stageOf(x.t.stage).name} done`, nameOf(x.t))}${logoHtml(brandOf(x.t.brand))}<span class="ox"><b>${esc(nameOf(x.t))}</b><small class="${x.kind}" data-say="${x.asset ? 'asset' : x.kind}">${why(x)}</small></span></div>`;
    return `<div class="oa${shut ? ' shut' : ''}" data-key="o:a"><h3><button type="button" class="ofold" data-o="fold" aria-expanded="${!shut}" aria-controls="oList">${_t('Needs attention')}<small class="${l.some(x => x.kind === 'late') ? 'bad' : ''}">${l.length}</small><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button></h3>`
      + `<div class="ofb" id="oList"${shut ? ' inert' : ''}><div><div class="ogs">${[['late', _t('Overdue')], ['risk', _t('At risk')], ['plan', _t('Not planned')]].map(([k, w]) => { const s = show.filter(x => x.kind === k), n = l.filter(x => x.kind === k).length; return s.length ? `<div class="og" data-key="g:${k}" style="--n:${s.length}"><h4 class="ogh">${w}<small>${n}</small></h4><div class="ows">${s.map(line).join('')}</div></div>` : ''; }).join('')}</div>${more || rest ? `<button type="button" class="btn sm" data-o="more">${more ? _t('Show less') : _t`Show ${rest} more`}</button>` : ''}</div></div></div>`;
  }
  /* Nothing in the schedule yet: nothing to say about it. */
  function html() {
    if (!allTasks().length) return ''; const l = DR.attention(allTasks(), today(), assetOpt()), p = plan(), foot = `<div class="of" data-key="o:f">${attention(l)}${p.ask ? '' : p.html}</div>`;
    return `<div class="agl dsh" data-key="v:dash">${Sea.html(56, 56)}${progress(nowWeek().ym, l.some(x => x.kind === 'late'), foot)}${p.ask ? p.html : ''}</div>`;
  }

  const box = document.querySelector('#dash');
  /* What was pressed may be gone once it has done its work. The keyboard then goes on with what is there instead, not at the top of the page. */
  const gone = n => { for (; n && n !== box; n = n.parentElement) if (n._leaving) return true; return false; };
  const land = (...to) => setTimeout(() => { const a = document.activeElement; if (a && a !== document.body && !gone(a)) return; const n = to.map(s => typeof s === 'string' ? box.querySelector(s) : s()).find(Boolean); if (n) n.focus({ preventScroll: true }); }, 0);
  const ticks = (w = '.oa') => [...box.querySelectorAll(w + ' .tick')].filter(n => !gone(n));
  box.addEventListener('change', async e => {
    if (e.target.closest('.stl')) { const at = ticks('.stl').indexOf(e.target); land(() => ticks('.stl')[at] || ticks('.stl').at(-1), '.osb.on'); return; }
    if (e.target.closest('.oa')) { const at = ticks().indexOf(e.target); land(() => ticks()[at] || ticks().at(-1), '.ofold', '.oa .ow'); return; }
    const id = e.target.dataset.plan, on = e.target.checked, w = id === undefined ? null : DR.tickPlan(id, on, given()); if (!w) return; edit = false;
    if (w.tasks) { setTick(w.tasks, 'stage', on); land('[data-o="edit"]'); }
    if (!w.planned) return; const name = state.settings.brands.find(b => b.id === id).name, next = SR.withDefaults({ ...state.settings, planned: w.planned });
    if (!await commitMeta(`${on ? _t('Planned') : _t('Not planned')} ${month(DR.planning(today()).month)} · ${name}`, 'settings', next)) render(true); land('[data-o="edit"]');
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-o]'), o = b && b.dataset.o; if (!o) return;
    if (o === 'gen') { Template.askMonth(b, DR.planning(today()).month); return; }
    if (o === 'late') { showLate(true); const v = document.querySelector('.bar'); if (v) v.scrollIntoView({ block: 'start', behavior: Motion.calm() ? 'auto' : 'smooth' }); return; }
    if (o === 'row') { if (wide.has(b.dataset.b)) wide.delete(b.dataset.b); else wide.add(b.dataset.b); }
    if (o === 'state') pick = pick === b.dataset.s ? '' : b.dataset.s;
    if (o === 'more') more = !more; if (o === 'edit') edit = !edit;
    if (o === 'fold') { shut = !shut; try { localStorage.setItem(FOLD, shut ? '1' : '0'); } catch (err) { /* private mode: until the page closes */ } }
    render(true); if (o === 'edit') land(edit ? '[data-plan]' : '[data-o="edit"]');
  });
  /* Safari does not hold the page still when something above the screen changes height, so what you were about to tap would move away. */
  if (window.ResizeObserver && window.CSS && !CSS.supports('overflow-anchor', 'auto')) {
    /* y: where the page was. At its very end a page that got shorter is pulled up by the browser already, so that is not where it was. */
    const doc = document.documentElement; let h = 0, y = scrollY, all = doc.scrollHeight;
    addEventListener('scroll', () => { const n = doc.scrollHeight, pulled = n < all && scrollY < y && scrollY >= n - innerHeight - 1; if (!pulled) y = scrollY; all = n; }, { passive: true });
    new ResizeObserver(() => { const now = box.offsetHeight, d = now - h; h = now; if (d && box.getBoundingClientRect().bottom + scrollY - d <= y) scrollTo(0, y + d); y = scrollY; all = doc.scrollHeight; }).observe(box);
  }
  return { html, why };
})();
