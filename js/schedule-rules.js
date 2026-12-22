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

  /* The Notion page id at the end of a link, or a bare id. The end only: a page name can hold hex letters too. */
  function notionId(s) {
    const x = String(s || '').trim().split(/[?#]/)[0].replace(/\/+$/, '').replace(/-/g, '');
    const m = x.match(/[0-9a-f]{32}$/i);
    return m ? m[0].toLowerCase() : '';
  }

  /* A brand's Notion project is filled in only when the key is missing: '' means it was cleared on purpose. */
  function withDefaults(settings) {
    const s = { ...(settings || {}) };
    s.specialist = String(s.specialist || '').trim() || DEFAULT_SPECIALIST;
    s.brands = (s.brands || []).map(b => (!('notion' in b) && DEFAULT_NOTION[b.id]) ? { ...b, notion: DEFAULT_NOTION[b.id] } : b);
    return s;
  }

  return {
    WORK_DAY_STAGES, SHARED_GROUP_FIELDS, DEFAULT_SPECIALIST, DEFAULT_NOTION, MAX_NAME,
    rowToTask, taskToRow, normTask, whoLabel, knownNames, workDayLabel, notionId, withDefaults,
  };
});
