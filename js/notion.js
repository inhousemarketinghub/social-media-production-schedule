/* Notion on the page: who can be picked for a stage, which content has which page, how the sync is doing, what was deleted
   lately, and the links to the projects. It reads the tables the sync keeps (supabase/functions/notion-sync) and can ask
   the sync to run; it never talks to Notion itself. Loaded after app.js. */
window.Notion = (function () {
  const MIN = 60000, STOPPED = 30 * MIN, KEEP = 30;
  /* jobs: the task each step has in Notion's Task List, by the card; null while the database does not know tasks.
     src: where all of this comes from, see cloud(). st: how the last run went. Without a source nothing is connected. */
  let src = null, st = null, links = new Map(), jobs = null, known = null, busy = false, fixing = -1, typed = '';
  const shown = new Set(), $id = i => document.getElementById(i);
  const ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5"/></svg>', CHEV = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>';
  const CROSS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>', PEN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13l.7-3L10.8 2.9a1.3 1.3 0 011.8 0l.5.5a1.3 1.3 0 010 1.8L6 12.3z"/></svg>';
  const rowsOf = cid => allTasks().filter(t => t.cid === cid).sort((a, b) => stageIdx(a.stage) - stageIdx(b.stage)), alive = cid => allTasks().some(t => t.cid === cid);
  const many = n => n === 1 ? _t('1 content') : n + ` ${_t('contents')}`;

  /* ---------- where it comes from ---------- */
  /* read() is null when the database has no sync yet. The saved tasks are only fetched for what was deleted. */
  const cloud = sb => {
    const all = (table, cols, key, more = q => q) => SR.readAll(last => { const q = more(sb.from(table).select(cols, { count: 'exact' }).order(key).limit(1000)); return last === null ? q : q.gt(key, last); }, key);
    return {
      async read() {
        const { data, error } = await sb.from('sm_notion_state').select('enabled,last_ok_at,last_error,summary,projects').eq('id', 1).maybeSingle();
        if (error) { if (/42P01|PGRST205/.test(error.code)) return null; throw error; } if (!data) return null;
        const [people, list, bin, tasks] = await Promise.all([/* The pictures of people came later than their names. */ all('sm_notion_people', 'id,name,uses,avatar', 'id').catch(() => all('sm_notion_people', 'id,name,uses', 'id')), all('sm_notion_links', 'content_id,page_id,state,trashed_by,trashed_at,error', 'content_id'), all('sm_notion_links', 'content_id,saved_rows', 'content_id', q => q.eq('state', 'trashed')), all('sm_notion_tasks', 'task_id,content_id,page_id,state,who,status,sent_at,finished_at,error', 'task_id').catch(() => null)]);
        const saved = new Map(bin.map(l => [l.content_id, l.saved_rows])); return { state: data, people, tasks, links: list.map(l => ({ ...l, saved_rows: saved.get(l.content_id) || null })) };
      },
      async run(action, contentIds) {
        const { data, error } = await sb.functions.invoke('notion-sync', { body: { action, contentIds } }); if (!error) return data;
        const said = error.context && error.context.json ? await error.context.json().catch(() => null) : null; return { ok: false, error: said && said.error ? _t(said.error) : _t('The sync did not answer') };
      },
      watch(hear) { sb.channel('sm-notion').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sm_notion_state' }, p => hear(p.new)).subscribe(); },
    };
  };
  async function use(source) { src = source; if (await load() && src.watch) src.watch(hear); }
  async function load() {
    if (!src) return false; let r; try { r = await src.read(); } catch (e) { return false; } /* What was known stays. */
    if (!r) { st = null; draw(); return false; }
    st = r.state; jobs = r.tasks ? new Map(r.tasks.map(j => [j.task_id, j])) : null; links = new Map(r.links.map(l => [l.content_id, l])); if (r.people.length) state.people = r.people;
    const now = new Set(r.links.filter(l => l.state === 'trashed').map(l => l.content_id)), fresh = known ? r.links.filter(l => l.state === 'trashed' && l.trashed_by === 'notion' && !known.has(l.content_id)) : []; known = now;
    renderSoon(); draw(); /* The open editor says how the task of its step is doing. */ if (jobs && typeof ed !== 'undefined' && ed && !ed.busy && !ed.practice) drawEditor(); if (fresh.length) told(fresh); return true;
  }
  /* The sync writes its state at the start and at the end; only the end brings something new. */
  const mark = s => s ? JSON.stringify([s.enabled, s.last_ok_at, s.last_error]) : '';
  function hear(s) { if (mark(s) !== mark(st)) load(); }

  /* ---------- asking the sync ---------- */
  async function run(action, ids) {
    if (!src || busy) return { ok: true, busy: true }; busy = true; draw();
    let r; try { r = await src.run(action, ids); } catch (e) { r = null; } busy = false;
    await load(); draw(); if (r && r.ok && !r.busy && (r.pulled || r.deleted || r.restored)) catchUp();
    return r || { ok: false, error: _t('The sync did not answer') };
  }
  const say = (r, ok) => toast(!r.ok ? `${_t('Not synced.')} ` + _t(r.error) : r.off ? _t('The sync is switched off') : r.busy ? _t('A sync is running already') : ok, r.ok ? 2400 : 4500);
  async function syncNow() { const r = await run('run'), n = (r.problems || []).length; say(r, n ? _t`Synced, except ${many(n)}` : r.left ? _t('Synced in part. The rest follows with the next sync.') : _t('Synced with Notion')); }
  /* Which of the people is signed in here, and did they link their Notion account? person is '' when nobody is found. null: no answer. */
  async function whoAmI() { if (!src || !on()) return null; try { const r = await src.run('me'); return r && r.ok && !r.off ? { person: r.person || '', linked: !!r.linked } : null; } catch (e) { return null; } }

  /* ---------- one content ---------- */
  const on = () => !!st && st.enabled, pageOf = cid => { const l = links.get(cid); return l && l.state !== 'lost' ? SR.notionId(l.page_id) : ''; };
  /* What deleting all of a content means, for the question. */
  const fate = cid => has(cid) ? 'page' : on() && links.has(cid) ? 'kept' : '';
  const has = cid => !!pageOf(cid), hrefOf = id => 'https://www.notion.so/' + id;
  const openLink = (id, words = _t`Open in Notion${ARROW}`) => `<a class="nlink" href="${hrefOf(id)}" target="_blank" rel="noopener">${words}</a>`, openJob = id => openLink(id, _t`Open task${ARROW}`), link = cid => has(cid) ? openLink(pageOf(cid)) : '';
  /* ---------- opening a page ----------
     On a computer in the Notion app: the same address with notion: in front wakes it up. Asked for a new tab it also comes to the front; without that
     it swaps the page somebody is reading, and stays behind this window. A page cannot ask whether the app is there, but when it
     comes to the front this window loses the focus. If not, the browser is offered, and remembered for this computer. A phone finds its app by itself. */
  const WEB = 'sm-notion-web', desk = /^Win/.test(navigator.platform) || (/^Mac/.test(navigator.platform) && !(navigator.maxTouchPoints > 1)); let web = false, waiting = null;
  try { web = localStorage.getItem(WEB) === '1'; } catch (e) { /* private mode */ }
  function openIn(where) { web = where === 'web'; try { localStorage.setItem(WEB, web ? '1' : '0'); } catch (e) { /* private mode: until the page closes */ } draw(); }
  function visit(url) {
    const tab = () => window.open(url, '_blank', 'noopener'); if (!desk || web) { tab(); return; }
    if (waiting) waiting(); let asked = false; const left = () => { stop(); if (asked) $('#toast').classList.toggle('show', false); }, t = setTimeout(() => { asked = true; toast(_t('Did Notion not open?'), 8000, { label: _t('Open in browser'), run: () => { stop(); openIn('web'); tab(); } }); }, 2000);
    const stop = waiting = () => { clearTimeout(t); removeEventListener('blur', left); waiting = null; }; addEventListener('blur', left); location.href = url.replace('https:', 'notion:') + '?deepLinkOpenNewTab=true';
  }
  const go = cid => visit(hrefOf(pageOf(cid)));

  /* ---------- the task of a step ----------
     Sent by the sync, never by a button. What stands here is what Notion says now: who has it, and its Status there. */
  const jobOf = t => { const j = jobs && on() && jobs.get(t.id); return j && j.page_id && j.state !== 'gone' ? j : null; }, tasksOff = () => (on() && st.summary && st.summary.tasksOff) || '';
  /* Somebody finished it in Notion, and here it still waits for the tick. */
  const finished = t => { const j = jobOf(t); return !!j && j.status === 'Done' && !SR.stageDone(t); };
  const tag = t => finished(t) ? `<span class="tg fin" title="${_t('Marked done in Notion. Check it, then tick it here')}">${_t('Done in Notion')}</span>` : '';
  /* The line of the editor: { text, cls, id }, id: the task to open, or null when there is nothing to say. r: the step as it is typed, l: all of its content, now: the step as
     it is saved, null for a new one. */
  function job(r, l, now) {
    if (!on() || !jobs) return null; const why = SR.taskWait(r, l, specialist()), has = jobOf(r), j = jobs.get(r.id), at = v => { const d = new Date(v); return isNaN(d) ? '' : ' · ' + dayMonth(ymd(d)); }, key = t => JSON.stringify([SR.whoKeys(t, specialist()), t.workDate, SR.spanOf(t), t.workDate ? '' : [t.month, t.week], t.title]);
    /* Also when the content was planned, or the step ticked, a moment ago. */
    const typed = !now || key(now) !== key(r) || SR.taskWait(now, rowsOf(now.cid), specialist()) !== why;
    if (has) {
      const id = SR.notionId(has.page_id), names = has.who.map(personName).join(' + ') || _t('Nobody'), s = has.status;
      if (typed) return { text: why === '' || why === 'done' ? _t('Updated when you save') : _t('Archived in Notion when you save'), id }; if (s === 'Archive') return { text: why === 'planning' ? _t('Archived until the content is planned') : _t('Archived in Notion'), id };
      if (s === 'Done') return SR.stageDone(r) || why === 'done' ? { text: _t`Done · ${names}`, id } : { text: _t('Marked done in Notion') + at(has.finished_at), cls: 'fin', id };
      return { text: _t`Sent to ${names}${at(has.sent_at)}` + (s && s !== 'Not started' ? ' · ' + _t(s) : ''), id };
    }
    if (why === 'step' || why === 'done') return null; if (why === 'single') return { text: _t('Only a Reels or a Post gets one') }; if (why === 'nobody') return { text: r.people.length ? _t('Not sent: nobody here is in Notion') : _t('Not sent: nobody is on this step') };
    if (why === 'planning') return { text: _t('Sent once the content is planned') }; const same = f => !!now && f(now) === f(r), people = t => SR.notionPeople(t, specialist());
    /* What was deleted there comes back for somebody new only, and what was over for another person or date. */
    if (j && j.state === 'gone' && now && people(r).every(p => people(now).includes(p))) return { text: _t('Deleted in Notion') }; if (j && j.state === 'skip' && same(t => key({ ...t, title: '' }))) return { text: _t('Not sent: its date was over when tasks began') }; if (typed) return { text: _t('Sent after you save') };
    if (j && j.error) return { text: _t`Could not be sent: ${j.error}`, cls: 'late' }; if (tasksOff()) return { text: _t('Not sent. Settings, Notion says why'), cls: 'late' };
    return { text: stopped() ? _t('Not sent yet: the sync has stopped') : _t('Not sent yet. It goes out by itself'), cls: stopped() ? 'late' : '' };
  }

  /* ---------- how it is doing ---------- */
  const okAt = () => Date.parse((st && st.last_ok_at) || '') || 0, stopped = () => on() && (okAt() ? Date.now() - okAt() > STOPPED : !!st.last_error);
  const held = () => ((on() && st.summary && st.summary.held) || []).filter(alive);
  const clock = ms => { const d = new Date(ms); return ymd(d) === today() ? Lang.zh ? `今天 ${d.getHours()}:${pad2(d.getMinutes())}` : d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }).toLowerCase() : stampText(d.toISOString()); };
  const ago = ms => { const m = Math.max(1, Math.round((Date.now() - ms) / MIN)); return m < 60 ? m + ` ${_t('min ago')}` : m < 48 * 60 ? Math.round(m / 60) + ` ${_t('h ago')}` : Math.round(m / 1440) + ` ${_t('days ago')}`; };
  /* Only what is different is drawn again, so a pressed button keeps its place. */
  function put(id, html) { const e = $id(id); if (e._html === html) return; e._html = html; e.innerHTML = html; e.querySelectorAll('.trow').forEach(r => flip(r, shown.has(r.dataset.c))); }
  function flip(row, open) { row.classList.toggle('open', open); row.querySelector('.tg0').setAttribute('aria-expanded', open); }

  function bar() {
    const b = $id('nBar'), h = held().length, s = stopped(), me = $('#meBtn'); b.hidden = !s && !h; me.classList.toggle('stop', s); me.title = s ? _t('Notion sync stopped') : _t('Account and settings');
    put('nBar', s ? `<p><b>${_t('Notion sync stopped')}</b><small>${okAt() ? `${_t('Last synced')} ` + ago(okAt()) : _t('Never synced')}${st.last_error ? ' · ' + esc(st.last_error) : ''}</small></p>${canWrite ? `<button class="btn sm" data-n="details">${_t('Details')}</button>` : ''}`
      : h ? `<p><b>${_t`${many(h)} ${h === 1 ? 'was' : 'were'} deleted in Notion`}</b><small>${_t('Nothing is deleted here yet')}</small></p><button class="btn sm" data-n="review">${_t('Review')}</button>` : '');
  }
  /* Why no tasks are sent, in the language of the page: the name of a field stands in it. */
  const offText = s => { const [, a, b] = s.match(/^The Task List has no field "(.+)" any more$/) || s.match(/^The field "(.+)" of the Task List (?:was changed to another type|has no option "(.+)" any more)$/) || []; return !a ? _t(s) : b ? _t`The field "${a}" of the Task List has no option "${b}" any more` : /another type/.test(s) ? _t`The field "${a}" of the Task List was changed to another type` : _t`The Task List has no field "${a}" any more`; };
  const failedJobs = () => jobs && on() ? [...jobs.values()].filter(j => j.error && state.tasks[j.task_id]) : [];
  const failed = () => on() ? [...links.values()].filter(l => l.error && alive(l.content_id)) : [];
  /* In a few words, for the list in Settings. where: what opens a page on this computer, '' when there is nothing to choose. */
  const brief = () => !st || (!on() && !okAt()) ? { text: _t('Not connected'), bad: false } : !on() ? { text: _t('Switched off'), bad: false } : stopped() ? { text: _t('Stopped'), bad: true } : failed().length + failedJobs().length ? { text: failed().length + failedJobs().length + ` ${_t('not synced')}`, bad: true } : tasksOff() ? { text: _t('Tasks are not sent'), bad: true } : { text: okAt() ? _t`Synced ${ago(okAt())}` : _t('Working'), bad: false }, where = () => !desk || !st ? '' : web ? 'web' : 'app';
  function settings() {
    const s = stopped(), when = okAt() ? `${_t('Last synced')} ` + clock(okAt()) : _t('Never synced'), row = (dot, a, b) => `<div class="gr"><span class="dot${dot}"></span><span class="two">${a}${b ? `<small>${b}</small>` : ''}</span>${on() && canWrite ? `<button class="btn sm" data-n="sync"${busy ? ' disabled' : ''}>${busy ? _t('Syncing') : _t('Sync now')}</button>` : ''}</div>`;
    put('nState', !st || (!on() && !okAt()) ? row(' none', _t('Not connected yet')) : !on() ? row(' none', _t('Switched off'), when) : row(s ? ' off' : '', s ? _t('Stopped') : _t('Working'), when) + (st.last_error ? `<div class="gr"><span class="two late">${esc(st.last_error)}<small>${s ? _t('Nothing was changed on either side since.') : _t('It is tried again every minute.')}</small></span></div>` : '')
      + (!jobs || !on() ? '' : tasksOff() ? `<div class="gr"><span class="dot off"></span><span class="two late">${_t('Notion tasks are not sent')}<small>${esc(offText(tasksOff()))}</small></span></div>` : `<div class="gr"><span class="dot"></span><span class="two">${_t('Notion tasks')}<small>${_t('Every planned Shoot, Edit and Design step gets one in the Task List')}</small></span></div>`));
    const bad = [...failed().map(l => ({ l, name: nameOf(rowsOf(l.content_id)[0]) })), ...failedJobs().map(j => ({ l: j, name: `${nameOf(state.tasks[j.task_id])} · ${_t('Notion task')}` }))];
    put('nIssues', bad.length ? `<h4 class="gh">${_t('Not synced')}</h4><div class="grp">${bad.map(({ l, name }) => `<div class="gr"><span class="two"><span>${esc(name)}</span><small>${esc(l.error)}</small></span>${link(l.content_id)}</div>`).join('')}</div>` : '');
    const l = recent();
    put('nTrash', l.length ? `<h4 class="gh">${_t('Recently deleted')}</h4><div class="grp">${l.map(x => trow(x.cid, x.rows, _t`${x.by === 'notion' ? _t('Deleted in Notion') : _t('Deleted here')} · ${dayMonth(ymd(new Date(x.at)))} · ${x.left === 1 ? _t('1 day') : x.left + ` ${_t('days')}`} left`, canWrite ? `<button class="btn sm" data-n="restore" data-c="${esc(x.cid)}">${_t('Restore')}</button>` : '')).join('')}</div><p class="gf">${_t`Press one to see what is in it.${canWrite ? ` ${_t('Restore brings back the tasks here, and the page in Notion if it had one.')}` : ''}`}</p>` : '');
  }
  /* A quiet line below the title: what is saved here goes to Notion by itself, and this says when that last happened. */
  function when() { const n = $('#nAgo'), t = !on() ? '' : busy ? _t('Syncing with Notion…') : okAt() ? _t`Synced with Notion ${ago(okAt())}` : ''; n.textContent = t; n.hidden = !t || stopped(); }
  setInterval(() => { if (!document.hidden) when(); }, MIN);
  const seen = sel => $(sel).classList.contains('show');
  function draw() { bar(); when(); if (seen('#setOv')) { settings(); Settings.draw(); } if (seen('#revOv')) reviewRows(); }

  /* ---------- what was deleted ---------- */
  const recent = () => [...links.values()].filter(l => l.state === 'trashed' && (l.saved_rows || []).length && !alive(l.content_id)).map(l => { const at = Date.parse(l.trashed_at) || Date.now(); return { cid: l.content_id, by: l.trashed_by, at, left: Math.min(KEEP, Math.max(1, KEEP - Math.floor((Date.now() - at) / 864e5))), rows: l.saved_rows.map(SR.rowToTask) }; }).sort((a, b) => b.at - a.at);
  /* Everything about a content, to decide whether it should come back. */
  function detail(cid, rows) {
    const l = rows.slice().sort((a, b) => stageIdx(a.stage) - stageIdx(b.stage)), t = l[0], notes = [...new Set(l.map(x => x.note).filter(Boolean))];
    return `<div class="tdin"><p class="full">${esc(t.title || t.item)}</p><p>${esc([brandOf(t.brand).name, typeLabel(t.item), t.cycle ? _t`${monthShort(t.cycle)} batch` : ''].filter(Boolean).join(' · '))}</p>`
      + l.map(x => { const done = SR.stageDone(x); return `<div class="srow"><i class="${done ? 'on' : ''}"${done ? ` title="${_t('Done')}"` : ''}>${done ? ICON.check : ''}</i><b>${stageOf(x.stage).short}</b><span>${whenText(x)}</span><span>${x.stage === 'post' ? '' : esc([SR.whoLabel(x, specialist(), personName), x.days ? dd(x.days) : ''].filter(Boolean).join(' · '))}</span></div>`; }).join('')
      + (notes.length ? `<p class="note">${notes.map(esc).join('<br>')}</p>` : '') + link(cid) + '</div>';
  }
  const trow = (cid, rows, sub, btn) => `<div class="gr trow" data-c="${esc(cid)}"><div class="tl"><button type="button" class="tg0" data-n="peek" data-c="${esc(cid)}" aria-expanded="false">${CHEV}<span class="two"><span>${esc(nameOf(rows[0]))}</span><small>${sub}</small></span></button>${btn}</div><div class="tdet"><div>${detail(cid, rows)}</div></div></div>`;
  /* Bringing back and deleting here are steps of your own, so they can be undone. The page in Notion follows with the next sync. */
  async function restore(cid) {
    const x = recent().find(l => l.cid === cid); if (!x) return; const name = nameOf(x.rows[0]); shown.delete(cid);
    if (await commit(`${_t('Restore')} ` + name, SR.settleDays(x.rows, [], allTasks()))) { draw(); toast(`${_t('Restored ·')} ` + name); }
  }
  function told(list) {
    if (!canWrite) return;
    const rows = list.map(l => (l.saved_rows || []).map(SR.rowToTask)).filter(l => l.length); if (!rows.length) return;
    toast(`${_t('Deleted in Notion ·')} ` + (rows.length === 1 ? nameOf(rows[0][0]) : many(rows.length)), 9000, { label: _t('View'), run: () => { shown.clear(); rows.forEach(r => shown.add(r[0].cid)); $id('nTrash')._html = null; toSettings('nTrash'); } });
  }
  function toSettings(id) { if (seen('#setOv')) { Settings.go('notion'); settings(); } else openSettings($('#meBtn'), 'notion'); if (id) setTimeout(() => $id(id).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 260); }

  /* ---------- many deleted at once: somebody has to say so ---------- */
  function reviewRows() {
    const l = held().map(rowsOf); if (!l.length) { closeOv('#revOv'); return; } $id('revTitle').textContent = _t`${many(l.length)} ${l.length === 1 ? 'was' : 'were'} deleted in Notion`; $id('revFoot').hidden = !canWrite;
    put('revRows', l.map(r => { const p = r.find(x => x.stage === 'post'); return trow(r[0].cid, r, `${esc(typeLabel(r[0].item))} · ${p ? `${_t('Posting')} ` + whenText(p) : r.length + ` ${_t('stages')}`}`, ''); }).join(''));
  }
  async function decide(what, btn) {
    const ids = held(), n = ids.length; if (!n) return;
    if (what === 'back') { btn.disabled = true; const r = await run('restore', ids); btn.disabled = false; const not = ids.filter(c => (r.held || []).includes(c)).length, lost = (r.lost || []).length; if (r.ok && !r.busy && !not) closeOv('#revOv'); say(r, not ? _t`${not} of ${n} ${not === 1 ? _t('is') : _t('are')} not back in Notion yet. Try again in a minute.` : lost ? _t`${lost} of ${n} cannot be found in Notion any more. ${lost === 1 ? _t('It is') : _t('They are')} still here.` : _t`Back in Notion · ${many(n)}`); return; }
    const p = SR.planDelete(allTasks().filter(t => ids.includes(t.cid)).map(t => t.id), allTasks()); closeOv('#revOv');
    if (await commit(_t`Delete ${many(n)}`, p.writes, p.dels)) { draw(); toast(_t`Deleted · ${many(n)}`); }
  }

  /* ---------- the projects of the brands ---------- */
  const idOf = i => SR.notionId(sBrands[i].notion || ''), idNow = () => typed.trim() ? SR.notionId(typed) || null : '', touched = () => idNow() !== idOf(fixing);
  /* The name comes from Notion, once a day. The pencil shows the link itself. */
  function projects(list) {
    const names = (st && st.projects) || {}, ed = (i, label) => canWrite ? label(i) : '';
    $id('projRows').innerHTML = list.map((b, i) => {
      const id = SR.notionId(b.notion || ''), name = esc(b.name || _t('New project'));
      if (fixing === i) return `<div class="gr fix"><label for="nLink">${name}</label><input class="field" id="nLink" value="${esc(typed)}" placeholder="${_t('Paste the Notion link')}" aria-describedby="nErr" autocomplete="off" spellcheck="false"><button type="button" class="round" data-n="projno" aria-label="${_t('Cancel')}" title="${_t('Cancel')}">${CROSS}</button><button type="button" class="round ok" data-n="projok" aria-label="${_t('Save the link')}" title="${_t('Save the link')}">${ICON.check}</button><small class="nerr" id="nErr" role="alert" hidden>${_t('This is not a link to a Notion page. Copy the link in Notion and paste it here.')}</small></div>`;
      if (!id) return `<div class="gr">${logoHtml(b)}<span class="projn"><b>${name}</b><small>${_t('Not linked')}</small></span>${ed(i, n => `<button type="button" class="btn sm" data-n="proj" data-i="${n}">${_t('Add link')}</button>`)}</div>`;
      return `<div class="gr">${logoHtml(b)}<span class="projn"><b>${name}</b><small>${esc((names[id] && names[id].name) || _t('Notion page'))}</small></span>${openLink(id)}${ed(i, n => `<button type="button" class="round x0" data-n="proj" data-i="${n}" aria-label="${_t('Change the link')}" title="${_t('Change the link')}">${PEN}</button>`)}</div>`;
    }).join('');
  }
  function shut(focus) { const i = fixing; fixing = -1; typed = ''; projects(sBrands); const b = focus && document.querySelector(`#projRows [data-n=proj][data-i="${i}"]`); if (b) b.focus(); if (window.Settings) Settings.foot(); }
  function wrong() { const f = $id('nLink'); f.setAttribute('aria-invalid', 'true'); $id('nErr').hidden = false; f.focus(); return false; }
  /* The tick saves only this link: whatever else is typed in Settings waits for Save. */
  async function keep(focus) {
    const i = fixing, b = sBrands[i], id = idNow(); if (id === null) return wrong(); if (id === idOf(i)) { shut(focus); return true; }
    const there = state.settings.brands.some(x => x.id === b.id);
    if (there && !await commitMeta(`${_t('Notion link of')} ` + b.name, 'settings', { ...state.settings, brands: state.settings.brands.map(x => x.id === b.id ? { ...x, notion: id } : x) })) return false;
    b.notion = id; shut(focus); if (there) toast((id ? `${_t('Link saved ·')} ` : `${_t('Link removed ·')} `) + b.name); return true;
  }
  /* Save at the bottom of Settings takes an open field along. False when it holds something that is no link. */
  function take() { if (fixing < 0) return true; const id = idNow(); if (id === null) return wrong(); sBrands[fixing].notion = id; shut(false); return true; }
  const forget = () => { fixing = -1; typed = ''; };

  /* ---------- buttons ---------- */
  const act = {
    details: () => toSettings(), sync: syncNow, restore: b => restore(b.dataset.c), review: b => { shown.clear(); reviewRows(); openOv('#revOv', b); }, revdel: b => decide('del', b), revback: b => decide('back', b),
    peek: b => { const c = b.dataset.c, open = !shown.has(c); shown[open ? 'add' : 'delete'](c); flip(b.closest('.trow'), open); },
    proj: async b => { const i = Number(b.dataset.i); if (fixing >= 0 && touched() && !await keep(false)) return; fixing = i; const id = idOf(i); typed = id ? hrefOf(id) : ''; projects(sBrands); const f = $id('nLink'); f.focus(); f.select(); },
    projok: () => keep(true), projno: () => shut(true),
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (b) { act[b.dataset.n](b); return; }
    /* With a key held down the browser does what it always does with a link. */
    const a = e.target.closest('a.nlink'); if (a && desk && !web && !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); visit(a.href); return; }
    /* Pressing anywhere else closes the field when nothing was changed. */
    if (fixing >= 0 && seen('#setOv') && !e.target.closest('.gr.fix') && !touched()) shut(false);
  });
  $id('projRows').addEventListener('input', e => { if (e.target.id !== 'nLink') return; typed = e.target.value; e.target.removeAttribute('aria-invalid'); $id('nErr').hidden = true; });
  $id('projRows').addEventListener('keydown', e => { if (e.target.id !== 'nLink' || composing(e) || !['Enter', 'Escape'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Enter') keep(true); else shut(true); });
  /* "Stopped" and "3 h ago" are about the time that passes. */
  setInterval(draw, MIN);

  return { job, tag, openJob, cloud, use, whoAmI, load, draw, settings, state: brief, where, typing: () => fixing >= 0 && touched(), projects, take, forget, has, fate, link, go, openIn, url: cid => has(cid) ? hrefOf(pageOf(cid)) : '' };
})();
