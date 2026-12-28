/* People: who may use Schedule, and whose Claude may. One window for the admin; every change counts at once, there is no Save.
   What anybody may really do is decided by the database (supabase/migrations/20261226_sm_people.sql), this only shows it and asks for
   changes. Everybody's own link to Claude is known here too, for their Profile. Loaded after app.js. */
window.People = (function () {
  const LINKED = ['view', 'edit'], SCHEDULE = [['admin', _t('Admin')], ['editor', _t('Can edit')], ['viewer', _t('View only')], ['off', _t('Remove')]];
  /* list: everybody, null while it could not be read. mine: my own Claude: no, ask, view or edit. seen: who asked before, told once. */
  let src = null, me = null, list = null, mine = 'no', seen = new Set(), turn = 0, saving = 0, before = Promise.resolve(), err = '', typed = '', role = 'viewer', pending = null;
  let asking = false;
  const can = () => !!me && me.admin, waiting = () => (list || []).filter(p => p.claude === 'ask'), name = p => p.name || p.email, find = m => list.find(p => p.email === m);

  function cloud(sb) {
    const ok = ({ data, error }) => { if (error) throw error; return data; }, one = r => { if (!ok(r).length) throw new Error(_t('Nothing was changed')); }, access = (email, v, was) => { const q = sb.from('sm_claude_access').update({ access: v }).eq('email', email); return (was ? q.eq('access', was) : q).select('email'); };
    return {
      list: async () => ok(await sb.rpc('sm_people')), role: async (email, v) => one(await sb.from('sm_allowed_users').update({ role: v }).eq('email', email).select('email')), claude: async (email, v) => one(await access(email, v)),
      /* Only somebody who is still waiting gets an answer, and lowering never opens what was turned off a moment ago. */
      answer: async (email, v) => ok(await access(email, v, 'ask')).length > 0, lower: async email => { ok(await access(email, 'view', 'edit')); },
      /* Somebody who was taken off before comes back with what they had set up, but not with their Claude. */
      add: async (email, v) => { ok(await access(email, 'no')); one(await sb.from('sm_allowed_users').upsert({ email, role: v }).select('email')); },
      mine: async email => { const r = ok(await sb.from('sm_claude_access').select('access').eq('email', email).maybeSingle()); return r ? r.access : 'no'; }, leave: async () => { ok(await sb.rpc('sm_claude_leave')); },
      hear: f => { sb.channel('sm-people').on('postgres_changes', { event: '*', schema: 'public', table: 'sm_claude_access' }, f).subscribe(); },
    };
  }
  async function start(c, who) { src = c; me = who; await load(true); src.hear(() => load()); }
  /* Of two answers only the one that was asked for last counts, and none while something is being saved: saving reads again by itself. */
  async function load(quiet) {
    if (!src) return; const at = ++turn; let l = null, m = null; asking = true;
    try { [l, m] = await Promise.all([me.admin ? src.list() : [], src.mine(me.email)]); } catch (e) { /* what was known stays */ }
    if (at === turn) asking = false; if (at !== turn || saving) return; if (!l) { show(); return; } list = l; mine = m; const asks = waiting(), fresh = asks.filter(p => !seen.has(p.email)); seen = new Set(asks.map(p => p.email));
    if (fresh.length && !quiet) toast(_t`${name(fresh[fresh.length - 1])} wants to link Claude. See People.`, 5000); show();
  }
  function show() { $('#meBtn').classList.toggle('ask', can() && !!waiting().length); if ($('#pplOv').classList.contains('show')) draw(); Profile.look(); }

  /* ---------- the window ---------- */
  const face = p => `<span class="av" aria-hidden="true"><b>${esc(name(p).split(/[\s@]+/).filter(Boolean).slice(0, p.name ? 2 : 1).map(w => [...w][0]).join('').toUpperCase())}</b></span>`, who = (p, sub, note) => `<div class="who">${face(p)}<span><b>${esc(name(p))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${note ? `<small class="pp-n">${esc(note)}</small>` : ''}</span></div>`;
  const pick = (what, p, now, l) => `<select data-pp="${what}" data-m="${esc(p.email)}" aria-label="${what === 'role' ? 'Schedule' : 'Claude'}, ${esc(name(p))}">${l.map(([v, t]) => `<option value="${v}"${v === now ? ' selected' : ''}>${t}</option>`).join('')}</select>`, cell = (l, x) => `<div class="c"><i>${l}</i>${x}</div>`;
  const claudeOf = p => p.claude === 'ask' ? `<em>${_t('Waiting')}</em>` : !LINKED.includes(p.claude) ? `<em>${_t('Not linked')}</em>` : pick('claude', p, p.role === 'viewer' ? 'view' : p.claude, [...(p.role === 'viewer' ? [] : [['edit', _t('Can edit')]]), ['view', _t('View only')], ['no', _t('Turn off')]]);
  /* notion: false when Notion does not know them; a database that does not say it claims nothing. */
  const unknown = p => p.notion === false, note = p => unknown(p) ? _t('Not known in Notion yet') : '';
  const line = p => `<div class="gr pp" data-key="${esc(p.email)}">${who(p, p.name ? p.email : p.signed_in ? '' : _t('Has not signed in yet'), note(p))}${cell('Schedule', pick('role', p, p.role, SCHEDULE))}${cell('Claude', claudeOf(p))}</div>`;
  /* Everyone has to be known in Notion. Who would be kept out is said before it is switched on; admins always get in. */
  const names = l => { const n = l.map(name); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + _t(' and ') + n[n.length - 1]; };
  function mustHtml(own) {
    if (!me.must) return ''; const on = pending === null ? !!me.must() : pending, out = list.filter(p => unknown(p) && p.role !== 'admin'), n = out.length === 1 ? _t('1 person') : out.length + ` ${_t('people')}`, stuck = !on && unknown(own);
    const foot = stuck ? _t('Link Notion in your Profile first: Notion does not know you yet, and you would be the first one kept out.') : !out.length ? _t('Notion knows everyone here. Admins always get in.')
      : on ? _t`${n} cannot open Schedule until Notion knows them: ${esc(names(out))}. They only see a screen to link Notion.` : _t`Switched on now, ${n} would not get in: ${esc(names(out))}. They link Notion in their Profile, or sign in with the email Notion has.`;
    return `<h4 class="gh">Notion</h4><div class="grp"><label class="gr pp-m" data-say="${_t('With this on, nobody uses Schedule unless Notion knows who they are. Admins always get in.')}"><span><b>${_t('Everyone must be known in Notion')}</b></span><span class="sw"><input type="checkbox" id="ppMust"${on ? ' checked' : ''}${stuck ? ' disabled' : ''}><i></i></span></label></div><p class="gf">${foot}</p>`;
  }
  async function setMust(v) { pending = !!v; show(); const ok = await me.setMust(!!v); pending = null; if (!ok) toast(_t('Not saved. Check the internet and try again.'), 4500); show(); }
  function draw() {
    const body = $('#pplBody'); if (!list) { Motion.morph(body, asking ? `<p class="gf first" role="status">${_t('Loading the list…')}</p>` : `<p class="gf first" role="alert">${_t('Could not read the list. Check the internet.')}</p><button type="button" class="btn" data-pa="reload">${_t('Try again')}</button>`); return; }
    const asks = waiting(), own = find(me.email) || {}, btn = (v, l, p, cls) => `<button type="button" class="btn pp-s${cls}" data-pa="${v}" data-m="${esc(p.email)}">${l}</button>`;
    Motion.morph(body, `${asks.length ? `<h4 class="gh">${_t('Waiting for you')}</h4><div class="grp">${asks.map(p => `<div class="gr pp-w" data-key="ask ${esc(p.email)}">${who(p, _t('Wants to link Claude'))}<span class="pp-b">${btn('no', _t('Decline'), p, '')}${btn('yes', p.role === 'viewer' ? _t('Approve, view only') : _t('Approve, can edit'), p, ' ink')}</span></div>`).join('')}</div>` : ''}
      <div class="gh pp-h"><span>${asks.length ? _t('Everyone') : ''}</span><span>Schedule</span><span>Claude</span></div>
      <div class="grp"><div class="gr pp" data-key="me">${who({ name: _t('You'), email: me.email }, me.email, note(own))}${cell('Schedule', `<em class="r">${_t('Admin')}</em>`)}${cell('Claude', `<em>${LINKED.includes(own.claude) ? _t('Linked') : _t('Not linked')}</em>`)}</div>${list.filter(p => p.email !== me.email).map(line).join('')}</div>
      <p class="gf">${_t('Changes here count right away. Claude can never do more than the person can, and it can never delete.')}</p>
      ${mustHtml(own)}
      <h4 class="gh">${_t('Add a person')}</h4><form class="grp" id="ppAdd" novalidate><div class="gr pp-a"><input type="email" id="ppMail" placeholder="${_t('Email')}" aria-label="${_t('Email')}" autocomplete="off" value="${esc(typed)}"><select id="ppRole" aria-label="${_t('Access')}">${SCHEDULE.slice(1, 3).map(([v, t]) => `<option value="${v}"${v === role ? ' selected' : ''}>${t}</option>`).join('')}</select><button class="btn ink pp-s">${_t('Add')}</button></div></form>
      <p class="gf${err ? ' pp-err' : ''}" role="status">${err || _t('They sign in with Google, using this email. No email is sent, so tell them yourself.')}</p>`, true);
  }
  function open(from) { err = ''; role = 'viewer'; draw(); openOv('#pplOv', from); load(); }

  /* ---------- changes: shown at once, taken back when they could not be saved ---------- */
  /* One write after the other: of two choices in a row the last one has to be the one that stays. */
  async function save(change, write) {
    const was = list, mine = before; let next; before = new Promise(r => { next = r; }); list = structuredClone(list); change(list); saving++; show(); await mine; let ok = true; try { await write(); } catch (e) { ok = false; list = was; toast(_t('Not saved. Check the internet and try again.'), 4500); }
    next(); saving--; show(); await load(); return ok;
  }
  const put = (m, o, write) => save(l => Object.assign(l.find(p => p.email === m), o), write), undo = run => ({ label: _t('Undo'), run });
  async function setRole(m, v) {
    const p = find(m), was = p.role, lower = v === 'viewer' && p.claude === 'edit';
    if (v === 'off') { if (await save(l => l.splice(l.findIndex(x => x.email === m), 1), () => src.role(m, 'off'))) toast(_t`${name(p)} cannot open Schedule any more.`, 6000, undo(() => save(l => l.push(p), () => src.role(m, was)))); return; }
    await put(m, { role: v, ...(lower ? { claude: 'view' } : {}) }, async () => { await src.role(m, v); if (lower) await src.lower(m); });
  }
  async function setClaude(m, v) { const p = find(m), was = p.claude; if (await put(m, { claude: v }, () => src.claude(m, v)) && v === 'no') toast(_t`Claude is off for ${name(p)}.`, 6000, undo(() => put(m, { claude: was }, () => src.claude(m, was)))); }
  async function answer(m, yes) { const p = find(m); if (!p) return; const v = !yes ? 'no' : p.role === 'viewer' ? 'view' : 'edit'; let there = false; if (await put(m, { claude: v }, async () => { there = await src.answer(m, v); })) toast(!there ? _t('This request is gone, so nothing was changed.') : yes ? _t`${name(p)} can use Schedule in Claude now.` : _t('Not approved.'), 3500); }
  async function add() {
    const m = typed.trim().toLowerCase(); err = !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(m) ? _t('Type the full email.') : m === me.email || find(m) ? _t('This person is already here.') : ''; if (err) { draw(); $('#ppMail').focus(); return; }
    const t = typed, r = role; typed = ''; role = 'viewer'; if (await save(l => l.push({ email: m, role: r, name: '', signed_in: false, claude: 'no' }), () => src.add(m, r))) toast(_t('Added.'), 2500); else { typed = t; role = r; show(); }
  }
  /* My own link, from Profile. False: it could not be done. */
  async function leave() { try { await src.leave(); } catch (e) { return false; } mine = 'no'; show(); await load(); return true; }

  const body = $('#pplBody');
  body.addEventListener('change', e => { const s = e.target, { pp, m } = s.dataset; if (s.id === 'ppMust') { setMust(s.checked); return; } if (s.id === 'ppRole') role = s.value; if (pp === 'role') setRole(m, s.value); if (pp === 'claude') setClaude(m, s.value); });
  body.addEventListener('input', e => { if (e.target.id === 'ppMail') typed = e.target.value; });
  body.addEventListener('click', e => { const b = e.target.closest('[data-pa]'); if (!b) return; if (b.dataset.pa === 'reload') { load(); draw(); } else answer(b.dataset.m, b.dataset.pa === 'yes'); });
  body.addEventListener('submit', e => { e.preventDefault(); add(); });
  return { cloud, start, load, open, can, leave, claude: () => mine, asks: () => can() ? waiting().length : 0 };
})();
