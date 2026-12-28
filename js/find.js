/* ⌘K (Ctrl+K on Windows): search the contents of every month and every project. The rules are in js/find-rules.js. Loaded after dash-rules.js.
   Arrows and Enter, or a press, open one in the editor. */
window.Find = (function () {
  const FR = window.FindRules, box = $('#findIn'), out = $('#findList'), mac = /Mac|iP(hone|ad|od)/.test(navigator.platform), KEY = matchMedia('(pointer:coarse)').matches ? '' : mac ? '⌘K' : 'Ctrl+K'; let list = [], at = 0;
  const isOpen = () => (topOv() || {}).id === 'findOv', shown = () => Math.min(list.length, FR.MOST), project = id => { const b = brandOf(id); return `${b.name} ${b.short || ''}`; };
  const when = e => !e.state ? weekName(e.month, e.week) : `${e.state === 'posted' ? _t('Posted') : _t('Posting')} ${e.date ? SR.dayLong(e.date) : weekName(e.month, e.week)}`;
  const name = e => FR.marks(e.name, box.value).map(([s, on]) => on ? `<mark>${esc(s)}</mark>` : esc(s)).join('');
  const row = (e, i) => `<div class="fd${i === at ? ' on' : ''}" id="find${i}" role="option" data-i="${i}" aria-selected="${i === at}">${logoHtml(brandOf(e.brand))}<span class="ox"><b>${name(e)}</b><small>${esc([when(e), e.format].filter(Boolean).join(' · '))}</small></span>${e.state ? `<span class="stp s-${e.state}">${SR.STATUS[e.state]}</span>` : ''}</div>`;
  function draw() {
    const q = box.value.trim(); out.innerHTML = list.length ? (q ? '' : `<p class="fdh">${_t('Next to post')}</p>`) + list.slice(0, FR.MOST).map(row).join('') + (list.length > FR.MOST ? `<p class="fdh">${_t`${FR.MOST} of ${list.length} shown. Type more to narrow it down.`}</p>` : '') : `<p class="fdn">${q ? _t`Nothing found for “${esc(q)}”` : _t('Nothing is waiting to be posted.')}</p>`;
    box.setAttribute('aria-activedescendant', list.length ? 'find' + at : ''); const n = out.querySelector('.on'); if (n) n.scrollIntoView({ block: 'nearest' });
  }
  function look() { list = FR.search(liveTasks(), box.value, { today: today(), project }); at = 0; draw(); }
  const close = () => closeOv('#findOv');
  /* What was found may be gone by now: someone else can delete it meanwhile. */
  function go(i) { const e = list[i]; if (!e) return; close(); if (state.tasks[e.id]) openTask(e.id); else toast(_t('Someone else deleted this already.'), 3000); }
  /* from: the button it grows out of. words: what is asked already. The editor asks about its changes first; any other window is finished first. */
  async function open(from, words = '') {
    if (!liveTasks().length) return; const ov = topOv(); if (ov && ov.id === 'taskOv') { await closeEditor(); if (topOv()) return; } else if (ov) return;
    closeMenu(); hidePop(true); box.value = words; look(); openOv('#findOv', from); box.focus({ preventScroll: true });
  }
  box.addEventListener('input', look);
  /* Enter ends here: the editor it opens would hear the same key, and save and close at once. */
  box.addEventListener('keydown', e => {
    if (composing(e)) return; const n = shown();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) { at = (at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; draw(); } } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(at); }
  });
  out.addEventListener('click', e => { const r = e.target.closest('[data-i]'); if (r) go(Number(r.dataset.i)); });
  /* The one under the mouse is the one Enter opens. Only when it really moves: scrolling with the keys must not change it. */
  out.addEventListener('pointermove', e => { const r = e.target.closest('[data-i]'); if (!r || !(e.movementX || e.movementY) || Number(r.dataset.i) === at) return; const was = out.querySelector('.on'); at = Number(r.dataset.i); [was, r].forEach((x, i) => { if (x) { x.classList.toggle('on', !!i); x.setAttribute('aria-selected', !!i); } }); box.setAttribute('aria-activedescendant', r.id); });
  document.addEventListener('keydown', e => {
    if (String(e.key).toLowerCase() !== 'k' || e.shiftKey || e.altKey || !(mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) || composing(e)) return;
    e.preventDefault(); if (e.repeat) return undefined; if (isOpen()) { close(); return undefined; } return open();
  });
  /* The button beside the account button says its keys. */
  const btn = $('#findBtn'); if (btn) btn.title = _t('Search contents') + (KEY ? ' (' + KEY + ')' : '');
  return { open, KEY };
})();
