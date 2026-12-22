/* Schedule rules: how a database row becomes a task and back, who does a task,
   the optional work day, Notion ids and settings defaults.
   Pure functions, no page or network access, so Node can test them.
   In the page this is window.ScheduleRules (SR in the main script). */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.ScheduleRules = m; })(this, function () {
  /* Stages that can be given a day. Pre-production has none; Posting uses its posting date. */
  const WORK_DAY_STAGES = ['design', 'shoot', 'edit'];
  /* What every shoot in one shoot-together group shares. Asset passed, days and note stay per content. */
  const SHARED_GROUP_FIELDS = ['month', 'week', 'workDate', 'owner', 'assignee'];
  const DEFAULT_SPECIALIST = 'Yiwen';
  const DEFAULT_NOTION = { dc: '16a7ce8e74e18000b10ecfddbe7e1655', '2990': '29c7ce8e74e1807198d0fb297f821fcd' };
  const MAX_NAME = 100;

  function rowToTask(r) {
    return {
      id: r.id, cid: r.content_id || ('c_' + r.id), month: r.month, week: Number(r.week), stage: r.stage, brand: r.brand || '',
      item: r.item, title: r.title || '', owner: r.owner, days: Number(r.days) || 0, cycle: r.cycle || r.month,
      date: r.post_date || '', note: r.note || '', done: !!r.done, shot: !!r.shot || (r.stage === 'shoot' && !!r.done),
      doneAt: r.done_at || '', shotAt: r.shot_at || '',
      workDate: r.work_date || '', assignee: r.assignee || '', shootGroup: r.shoot_group || '',
    };
  }

  /* shotCols: the database has the shot / shot_at / done_at columns. */
  function taskToRow(t, o) {
    const opt = o || {};
    const r = {
      id: t.id, content_id: t.cid || ('c_' + t.id), month: t.month, week: Number(t.week), stage: t.stage, brand: t.brand || '',
      item: t.item, title: t.title || '', owner: t.owner, days: Number(t.days) || 0, cycle: t.cycle || t.month,
      post_date: t.date || null, note: t.note || '', done: !!t.done, updated_at: opt.now || new Date().toISOString(),
      work_date: t.workDate || null, assignee: t.assignee || '', shoot_group: t.shootGroup || null,
    };
    if (opt.shotCols) { r.shot = !!t.shot; r.shot_at = t.shotAt || null; r.done_at = t.doneAt || null; }
    return r;
  }

  /* Posting is always Self. Only Design / Shoot / Edit keep a day, only outsourced work keeps a name,
     only Shooting keeps a shoot group. Returns a copy. */
  function normTask(t) {
    const o = { ...t };
    if (o.stage === 'post') o.owner = 'personal';
    if (!WORK_DAY_STAGES.includes(o.stage)) o.workDate = '';
    o.assignee = o.owner === 'outsource' ? Array.from(String(o.assignee || '').trim()).slice(0, MAX_NAME).join('') : '';
    if (o.stage !== 'shoot') o.shootGroup = '';
    return o;
  }

  function whoLabel(t, specialist) {
    if (t.stage === 'post') return '';
    if (t.owner === 'outsource') return t.assignee || 'Outsource';
    return String(specialist || '').trim() || DEFAULT_SPECIALIST;
  }

  /* Outsourced names already used, once each, A to Z, for the name suggestions. */
  function knownNames(tasks) {
    const seen = new Map();
    (tasks || []).forEach(t => { const n = String(t.assignee || '').trim(); if (n && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n); });
    return [...seen.values()].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  }

  /* '2026-12-16' -> 'Wed 16 Dec' */
  function workDayLabel(ds) {
    if (!ds) return '';
    const [y, m, d] = String(ds).split('-').map(Number);
    const x = new Date(y, m - 1, d);
    return x.toLocaleString('en', { weekday: 'short' }) + ' ' + d + ' ' + x.toLocaleString('en', { month: 'short' });
  }

  /* The Notion page id in a link, or a bare id.
     A page opened as a side peek carries it in p=; otherwise it ends the link's last part, either as
     32 hex characters or dashed, after the page name and a '-'. A name can hold hex letters too, so the
     id must start the part or follow a '-'. */
  function notionId(s) {
    const raw = String(s || '').trim();
    const p = raw.match(/[?&]p=([0-9a-f]{32})(?:[&#]|$)/i);
    if (p) return p[1].toLowerCase();
    const seg = raw.split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop();
    const u = seg.match(/(?:^|-)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
    if (u) return u[1].replace(/-/g, '').toLowerCase();
    const m = seg.match(/(?:^|-)([0-9a-f]{32})$/i);
    return m ? m[1].toLowerCase() : '';
  }

  /* A brand's Notion project is filled in only when the key is missing: '' means it was cleared on purpose. */
  function withDefaults(settings) {
    const s = { ...(settings || {}) };
    s.specialist = String(s.specialist || '').trim() || DEFAULT_SPECIALIST;
    s.brands = (s.brands || []).map(b => (!('notion' in b) && DEFAULT_NOTION[b.id]) ? { ...b, notion: DEFAULT_NOTION[b.id] } : b);
    return s;
  }

  /* ---------- shoot together ----------
     Shoots filmed in one session share a shootGroup id. They share week, day, Done by and whether
     the shoot happened; each content keeps its own Asset passed, days and note. */
  const UNSHOT = { done: false, shot: false, doneAt: '', shotAt: '' };
  const isShot = t => !!(t.shot || t.done);
  const inGroup = (x, g) => !!g && x.stage === 'shoot' && x.shootGroup === g;
  const nameOf = x => String(x.title || x.item || '');
  const changed = (a, b) => Object.keys({ ...a, ...b }).some(k => a[k] !== b[k]);

  function groupMembers(t, tasks) {
    if (!t.shootGroup) return [t];
    return [t, ...(tasks || []).filter(x => x.id !== t.id && inGroup(x, t.shootGroup))];
  }

  /* m takes the shared fields of lead, and its shot state too when withShot. */
  function follow(m, lead, withShot) {
    const o = { ...m };
    SHARED_GROUP_FIELDS.forEach(k => { if (lead[k] !== undefined) o[k] = lead[k]; });
    if (withShot === false) return o;
    if (!isShot(lead) && isShot(m)) Object.assign(o, UNSHOT);
    else if (isShot(lead) && !isShot(m)) { o.shot = true; o.shotAt = lead.shotAt || ''; }
    return o;
  }

  /* next is a member just changed, prev its version before. Returns the other members that must change with it.
     Shot / not shot spreads only when next's own shot state changed, so a move or an edit never wipes
     another member's Asset passed, even when the group's states already disagree. */
  function spread(next, tasks, prev) {
    if (!next.shootGroup) return [];
    const withShot = !prev || isShot(prev) !== isShot(next);
    return (tasks || []).filter(x => x.id !== next.id && inGroup(x, next.shootGroup))
      .map(m => { const u = follow(m, next, withShot); return changed(m, u) ? u : null; }).filter(Boolean);
  }

  /* self: the shoot being saved, its shared fields final. picked: ids ticked in Shot with.
     Returns self with its group, and every other task that changes. */
  function applyShotWith(self, picked, tasks, newId) {
    const all = tasks || [];
    const byId = new Map(all.map(t => [t.id, t]));
    const old = self.shootGroup || '';
    const pick = new Set((picked || []).filter(id => id !== self.id && byId.has(id)));
    const out = new Map();
    const put = (orig, u) => { if (changed(orig, u)) out.set(u.id, u); };
    const others = g => all.filter(x => x.id !== self.id && inGroup(x, g));
    if (!pick.size) {
      if (old) others(old).forEach(x => put(x, { ...x, shootGroup: '' }));
      return { self: { ...self, shootGroup: '' }, writes: [...out.values()] };
    }
    const gid = old || newId;
    const s = { ...self, shootGroup: gid };
    if (old) others(old).filter(x => !pick.has(x.id)).forEach(x => put(x, { ...x, shootGroup: '' }));
    const left = new Set();
    pick.forEach(id => {
      const x = byId.get(id);
      if (x.shootGroup && x.shootGroup !== gid) left.add(x.shootGroup);
      /* Only a newcomer takes the shoot's shot state; members already in the group keep theirs. */
      put(x, { ...follow(x, s, x.shootGroup !== gid), shootGroup: gid });
    });
    left.forEach(g => { const rest = others(g).filter(x => !pick.has(x.id)); if (rest.length === 1) put(rest[0], { ...rest[0], shootGroup: '' }); });
    return { self: s, writes: [...out.values()] };
  }

  /* After deleting ids, a group left with one member ends. */
  function leaveOnDelete(ids, tasks) {
    const all = tasks || [];
    const gone = new Set(ids || []);
    const groups = new Set(all.filter(t => gone.has(t.id) && t.shootGroup).map(t => t.shootGroup));
    const out = [];
    groups.forEach(g => { const rest = all.filter(t => !gone.has(t.id) && inGroup(t, g)); if (rest.length === 1) out.push({ ...rest[0], shootGroup: '' }); });
    return out;
  }

  /* The content that names the group: earliest posting date (undated last), then name, then id. */
  function groupLead(members) {
    return members.slice().sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || nameOf(a).localeCompare(nameOf(b)) || String(a.id).localeCompare(String(b.id)))[0];
  }

  /* One cell's cards: members of a group that are all still to shoot become one entry.
     members: the ones in list (what is shown). all: every still-to-shoot member of the group in the same
     cell, from tasks, so a filter that hides some members does not change the card's "+N" or days —
     ticking the card ticks all of them. Without tasks, all = members. */
  function collapse(list, tasks) {
    const key = t => (t.stage === 'shoot' && t.shootGroup && !isShot(t)) ? t.shootGroup : '';
    const groups = new Map();
    list.forEach(t => { const g = key(t); if (g) groups.set(g, [...(groups.get(g) || []), t]); });
    const out = [], placed = new Set();
    list.forEach(t => {
      const g = key(t), ms = g ? groups.get(g) : null;
      const all = ms && tasks ? tasks.filter(x => inGroup(x, g) && !isShot(x) && x.month === t.month && x.week === t.week) : ms;
      if (!ms || all.length < 2) { out.push({ t, members: null }); return; }
      if (placed.has(g)) return;
      placed.add(g);
      const lead = groupLead(ms);
      out.push({ t: lead, members: [lead, ...ms.filter(x => x !== lead)], all: [lead, ...all.filter(x => x.id !== lead.id)] });
    });
    return out;
  }

  /* The Shot with list: shoots of other contents still to shoot, plus this group's members. */
  function candidates(self, tasks, brand) {
    const mine = self.shootGroup || '';
    return (tasks || []).filter(x => x.stage === 'shoot' && x.id !== self.id && x.cid !== self.cid && (!isShot(x) || inGroup(x, mine)))
      .sort((a, b) => ((a.brand === brand ? 0 : 1) - (b.brand === brand ? 0 : 1)) || (a.date || '9999').localeCompare(b.date || '9999') || nameOf(a).localeCompare(nameOf(b)))
      .map(x => ({ id: x.id, name: nameOf(x), date: x.date || '', checked: inGroup(x, mine) }));
  }

  /* After the shoot, a member's tick only switches Asset passed. Anything else: null, use the usual cycle. */
  function groupTick(t, tasks) {
    if (t.stage !== 'shoot' || !t.shootGroup || !isShot(t)) return null;
    if (!(tasks || []).some(x => x.id !== t.id && inGroup(x, t.shootGroup))) return null;
    return t.done ? 's' : 1;
  }

  return {
    WORK_DAY_STAGES, SHARED_GROUP_FIELDS, DEFAULT_SPECIALIST, DEFAULT_NOTION, MAX_NAME,
    rowToTask, taskToRow, normTask, whoLabel, knownNames, workDayLabel, notionId, withDefaults,
    isShot, groupMembers, spread, applyShotWith, leaveOnDelete, groupLead, collapse, candidates, groupTick,
  };
});
