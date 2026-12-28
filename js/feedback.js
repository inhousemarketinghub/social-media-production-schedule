/* Feedback: the header button, the form and the list.
   Rules, wording and the list's HTML come from js/feedback-rules.js; this file
   only talks to the page and to Supabase. Uses the page's globals sb, ui, toast.
   The draft survives closing the dialog and is cleared only after a send. */
(function () {
  const R = window.FeedbackRules;
  const T = R.TEXT;
  const el = id => document.getElementById(id);
  const blank = () => ({ kind: 'bug', message: '', files: [] });
  let draft = blank(), busy = false, items = [], filter = 'all', me = null, live = null;
  const isAdmin = () => !!me && me.role === 'admin';

  function fillText() {
    el('fbTitle').textContent = T.title;
    el('fbSub').textContent = T.subtitle;
    el('fbKind').querySelectorAll('button').forEach(b => { b.textContent = R.KIND_LABEL[b.dataset.v]; });
    el('fbAttach').textContent = T.attach;
    el('fbHint').textContent = T.attachHint;
    el('fbSend').textContent = T.send;
  }

  function renderForm() {
    el('fbKind').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === draft.kind));
    const m = el('fbMsg');
    m.placeholder = draft.kind === 'bug' ? T.placeholderBug : T.placeholderIdea;
    if (m.value !== draft.message) m.value = draft.message;
    el('fbFiles').innerHTML = draft.files.map((f, i) =>
      `<span class="fbchip"><span title="${R.esc(f.name)}">${R.esc(f.name)}</span><button type="button" data-fb-remove="${i}" aria-label="${_t('Remove')}"${busy ? ' disabled' : ''}>×</button></span>`).join('');
  }

  /* While sending, the form is locked so nothing changes under the upload. */
  function setBusy(on) {
    busy = on;
    const btn = el('fbSend');
    btn.disabled = on;
    btn.textContent = on ? T.sending : T.send;
    el('fbMsg').readOnly = on;
    el('fbAttach').disabled = on;
    el('fbKind').querySelectorAll('button').forEach(b => { b.disabled = on; });
    renderForm();
  }

  function addFiles(list) {
    const r = R.pickFiles(draft.files, Array.from(list));
    draft.files = r.files;
    r.errors.forEach(e => toast(e, 3000));
    renderForm();
  }

  function renderList() { el('fbList').innerHTML = R.listHtml(items, { admin: isAdmin(), filter }); }

  async function load() {
    try {
      const { data, error } = await sb.from('sm_feedback')
        .select('id,created_at,submitted_by,page,kind,message,attachments,status')
        .order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      const paths = data.flatMap(r => (r.attachments || []).map(f => f.path));
      const urls = new Map();
      if (paths.length) {
        const { data: signed } = await sb.storage.from(R.BUCKET).createSignedUrls(paths, 3600);
        (signed || []).forEach(u => { if (u.path && u.signedUrl) urls.set(u.path, u.signedUrl); });
      }
      items = data.map(r => ({ ...r, files: (r.attachments || []).map(f => ({ name: f.name, type: f.type, size: f.size, url: urls.get(f.path) || null })) }));
      renderList();
    } catch (e) {
      el('fbList').innerHTML = `<p class="hint">${R.esc(T.loadFailed)}</p>`;
    }
  }

  /* The new ones themselves too: a buddy may bring them (notice.js). */
  let news = [];
  async function refreshCount() {
    const { count, data, error } = await sb.from('sm_feedback').select('id,kind,message,created_at', { count: 'exact' }).eq('status', 'new').order('created_at', { ascending: false }).limit(30);
    if (!error) { news = data || []; if (window.Notice) Notice.look(); }
    const c = el('fbCount');
    if (error || !count) { c.hidden = true; return; }
    c.textContent = count;
    c.hidden = false;
  }

  function open() {
    el('fbOv').classList.add('show');
    renderForm();
    load();
    requestAnimationFrame(() => Motion.thumbs(el('fbOv')));
    setTimeout(() => el('fbMsg').focus(), 30);
  }

  async function send() {
    if (busy) return;
    const problem = R.checkMessage(draft.message);
    if (problem) { toast(problem); return; }
    setBusy(true);
    const r = await R.submit(draft, {
      uid: me && me.uid,
      page: R.contextLabel(ui),
      newId: () => crypto.randomUUID(),
      progress: (i, n) => toast(T.uploading.replace('{i}', i).replace('{n}', n), 60000),
      upload: (path, f, type) => sb.storage.from(R.BUCKET).upload(path, f, { contentType: type }),
      insert: row => sb.from('sm_feedback').insert(row),
    });
    if (r.ok) draft = blank();
    setBusy(false);
    if (!r.ok) { toast(T.failed, 3000); return; }
    toast(T.sent);
    load();
    if (isAdmin()) refreshCount();
  }

  function start(who) {
    me = who;
    if (!isAdmin()) return;
    refreshCount();
    if (!live) {
      live = sb.channel('sm-feedback')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'sm_feedback' }, () => {
          refreshCount();
          if (el('fbOv').classList.contains('show')) load();
        })
        .subscribe();
    }
  }

  el('fbClose').onclick = () => el('fbOv').classList.remove('show');
  el('fbKind').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b || busy) return;
    draft.kind = b.dataset.v;
    renderForm();
  });
  el('fbMsg').addEventListener('input', e => { draft.message = e.target.value; });
  /* A pasted screenshot becomes an attachment. Pastes that carry text paste as text. */
  el('fbMsg').addEventListener('paste', e => {
    const cd = e.clipboardData;
    const imgs = Array.from((cd && cd.files) || []).filter(f => f.type.startsWith('image/'));
    if (busy || !imgs.length || cd.getData('text')) return;
    e.preventDefault();
    addFiles(imgs.map(f => new File([f], R.pastedName(f.type, new Date()), { type: f.type })));
  });
  el('fbAttach').onclick = () => el('fbInput').click();
  el('fbInput').addEventListener('change', e => { if (!busy) addFiles(e.target.files); e.target.value = ''; });
  el('fbFiles').addEventListener('click', e => {
    const b = e.target.closest('[data-fb-remove]');
    if (!b || busy) return;
    draft.files.splice(Number(b.dataset.fbRemove), 1);
    renderForm();
  });
  el('fbSend').onclick = send;
  el('fbList').addEventListener('change', async e => {
    const s = e.target.closest('[data-fb-status]');
    if (!s) return;
    const { error } = await sb.from('sm_feedback').update({ status: s.value }).eq('id', s.dataset.fbStatus);
    if (error) { toast(T.failed, 3000); load(); return; }
    const it = items.find(x => x.id === s.dataset.fbStatus);
    if (it) it.status = s.value;
    renderList();
    refreshCount();
  });
  el('fbList').addEventListener('click', e => {
    const b = e.target.closest('[data-fb-filter]');
    if (!b) return;
    filter = b.dataset.fbFilter;
    renderList();
  });

  fillText();
  renderForm();
  window.Feedback = { start, open, news: () => news };
})();
