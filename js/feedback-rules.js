/* Feedback rules: limits, wording, safe storage names and the list's HTML.
   Pure functions, no page or network access, so Node can test them.
   In the page this is window.FeedbackRules; js/feedback.js does the I/O. */
(function (root, make) { if (typeof module === 'object' && module.exports) require('./lang.js'); const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.FeedbackRules = m; })(this, function () {
  const KINDS = ['bug', 'idea'];
  const STATUSES = ['new', 'in_progress', 'done', 'wont_do'];
  const KIND_LABEL = { bug: _t('Bug'), idea: _t('Feature idea') };
  const STATUS_LABEL = { new: _t('New'), in_progress: _t('In progress'), done: _t('Done'), wont_do: _t("Won't do") };
  const MAX_FILES = 5;
  const MAX_FILE_BYTES = 52428800;
  const MAX_MESSAGE = 5000;
  const BUCKET = 'sm-feedback';
  const TEXT = {
    title: _t('Feedback'),
    subtitle: _t('Found a bug or have an idea? Tell us here — screenshots and videos help.'),
    placeholderBug: _t('What happened, and what did you expect? Which page?'),
    placeholderIdea: _t('What would you like it to do, and why would it help?'),
    attach: _t('Attach files'),
    attachHint: _t('Images, videos or any file · up to 5 files, 50 MB each · you can also paste a screenshot'),
    send: _t('Send'),
    sending: _t('Sending…'),
    uploading: _t('Uploading {i} of {n}…'),
    sent: _t('Thank you — sent.'),
    failed: _t('Could not send. Please try again.'),
    loadFailed: _t('Could not load feedback. Reload the page.'),
    from: _t('Sent from'),
    all: _t('All submissions'),
    mine: _t('What you sent'),
    none: _t('Nothing yet.'),
    filterAll: _t('All'),
  };
  const SUB_LABEL = { week: _t('To-do'), matrix: _t('Board'), cal: _t('Calendar'), capacity: _t('Workload') };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');

  /* Storage only accepts plain characters in a path, so the stored name drops
     everything else; the original name is kept separately for display. */
  function safeKey(name) {
    const base = String(name ?? '').split(/[\\/]/).pop() || '';
    const m = base.match(/\.[A-Za-z0-9]{1,8}$/);
    const ext = m ? m[0] : '';
    const stem = base.slice(0, base.length - ext.length)
      .replace(/[^A-Za-z0-9._-]+/g, '_')
      .replace(/^[_.]+|[_.]+$/g, '')
      .slice(0, 90);
    return (stem || 'file') + ext;
  }
  function uploadPath(uid, id, name) { return `${uid}/${id}/${safeKey(name)}`; }

  /* The database keeps file names to 200 characters. Count whole characters
     (an emoji is one), so a cut never leaves half of one behind. */
  function shortName(name) {
    const s = String(name ?? '');
    const chars = Array.from(s);
    if (chars.length <= 200) return s;
    const m = s.match(/\.[A-Za-z0-9]{1,8}$/);
    const ext = m ? m[0] : '';
    return chars.slice(0, 200 - ext.length).join('') + ext;
  }

  /* Upload the files, then save the row. Takes its own copy of the draft first,
     so edits made while files upload change nothing about what is sent.
     io: {uid, page, newId(), progress(i, n), upload(path, file, type), insert(row)}.
     Returns {ok: true} or {ok: false, error}. */
  async function submit(draft, io) {
    const kind = draft.kind, message = String(draft.message).trim(), files = draft.files.slice();
    try {
      const attachments = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        io.progress(i + 1, files.length);
        const path = uploadPath(io.uid, io.newId(), f.name);
        const type = f.type || 'application/octet-stream';
        const { error } = await io.upload(path, f, type);
        if (error) return { ok: false, error };
        attachments.push({ path, name: shortName(f.name), type, size: f.size });
      }
      const { error } = await io.insert({ kind, message, page: io.page, attachments });
      if (error) return { ok: false, error };
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  }

  function pickFiles(current, incoming) {
    const files = [...current], errors = [];
    for (const f of incoming) {
      if (f.size > MAX_FILE_BYTES) { errors.push(_t`${f.name} is larger than 50 MB.`); continue; }
      if (files.length >= MAX_FILES) { errors.push(_t`Up to ${MAX_FILES} files.`); break; }
      files.push(f);
    }
    return { files, errors };
  }

  function checkMessage(text) {
    const t = String(text ?? '').trim();
    if (!t) return _t('Please write a few words first.');
    if (t.length > MAX_MESSAGE) return _t`Up to ${MAX_MESSAGE} characters.`;
    return null;
  }

  function monthLabel(ym) {
    const [y, m] = String(ym || '').split('-').map(Number);
    if (!y || !m) return '';
    return new Date(y, m - 1, 1).toLocaleString('en', { month: 'short' }) + ' ' + y;
  }
  function contextLabel(ui) {
    if (ui.view === 'template') return _t('Template');
    const month = monthLabel(ui.month);
    return 'Schedule · ' + (SUB_LABEL[ui.sub] || ui.sub) + (month ? ' · ' + month : '');
  }

  function pastedName(mime, d) {
    let ext = (String(mime).split('/')[1] || 'png').toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
    return `screenshot-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
  }

  function countByStatus(items) {
    const c = { all: items.length };
    STATUSES.forEach(s => { c[s] = 0; });
    items.forEach(x => { if (x.status in c) c[x.status]++; });
    return c;
  }

  function sizeText(b) { return b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB'; }

  /* Same format as fmtStamp in index.html. */
  function whenText(iso) {
    const d = new Date(iso);
    if (!iso || isNaN(d)) return '';
    let hh = d.getHours(); const ap = hh < 12 ? 'am' : 'pm'; hh = hh % 12 || 12;
    return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} · ${hh}:${pad(d.getMinutes())} ${ap}`;
  }

  function fileHtml(f) {
    const name = esc(f.name), size = esc(sizeText(f.size)), url = f.url ? esc(f.url) : '';
    const type = String(f.type || '');
    if (url && type.startsWith('image/')) return `<a href="${url}" target="_blank" rel="noopener" title="${name}"><img src="${url}" alt="${name}"></a>`;
    if (url && type.startsWith('video/')) return `<video controls preload="metadata" src="${url}"></video>`;
    if (url) return `<a class="fbfile" href="${url}" target="_blank" rel="noopener">${name} <span>${size}</span></a>`;
    return `<span class="fbfile">${name} <span>${size}</span></span>`;
  }

  function itemHtml(item, opt) {
    const admin = !!(opt && opt.admin), st = String(item.status);
    const status = admin
      ? `<select class="fbst s-${esc(st)}" data-fb-status="${esc(item.id)}" aria-label="${_t('Status')}">${STATUSES.map(s => `<option value="${s}"${s === st ? ' selected' : ''}>${esc(STATUS_LABEL[s])}</option>`).join('')}</select>`
      : `<span class="fbst s-${esc(st)}">${esc(STATUS_LABEL[st] || st)}</span>`;
    const who = admin ? ` · ${esc(item.submitted_by)}` : '';
    const files = (item.files || []).length ? `<div class="fbatt">${item.files.map(fileHtml).join('')}</div>` : '';
    return `<div class="fbitem"><div class="fbtop"><div class="fbmeta"><b>${esc(KIND_LABEL[item.kind] || item.kind)}</b> · ${esc(whenText(item.created_at))}${who}`
      + `<br><span>${esc(TEXT.from)}: ${esc(item.page || '—')}</span></div>${status}</div>`
      + `<p class="fbmsg">${esc(item.message)}</p>${files}</div>`;
  }

  function listHtml(items, opt) {
    const admin = !!(opt && opt.admin), filter = (opt && opt.filter) || 'all';
    const c = countByStatus(items);
    const label = k => k === 'all' ? TEXT.filterAll : STATUS_LABEL[k];
    const seg = ['all', ...STATUSES].map(k => `<button type="button" data-fb-filter="${k}"${k === filter ? ' class="on"' : ''}>${esc(label(k))} <b>${c[k]}</b></button>`).join('');
    const shown = items.filter(x => filter === 'all' || x.status === filter);
    const body = shown.length ? shown.map(x => itemHtml(x, { admin })).join('') : `<p class="hint">${esc(TEXT.none)}</p>`;
    return `<div class="sec">${esc(admin ? TEXT.all : TEXT.mine)}</div><div class="seg fbfilter">${seg}</div>${body}`;
  }

  return {
    KINDS, STATUSES, KIND_LABEL, STATUS_LABEL, MAX_FILES, MAX_FILE_BYTES, MAX_MESSAGE, BUCKET, TEXT,
    esc, safeKey, uploadPath, shortName, submit, pickFiles, checkMessage, contextLabel, pastedName, countByStatus, sizeText, whenText, itemHtml, listHtml,
  };
});
