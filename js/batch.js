/* The batch a Content Drafting card is about, to look through once it is ticked: every content that is not made yet, with a tick that says it is
   planned. The rules are in js/dash-rules.js. Loaded after dash-rules.js. */
window.Batch = (function () {
  const DR = window.DashRules, box = $('#batchBody'); let card = null;
  const count = n => _t`${n} content${n === 1 ? '' : 's'}`, open_ = () => !!card && $('#batchOv').classList.contains('show');
  /* What the message says about the contents that went along with the tick. */
  const say = (m, on) => _t`${monthShort(m.month)} batch · ${count(m.n)} ${on ? _t('Done Planning') : _t('back to Planning')}`;
  const offer = id => ({ label: _t('Check'), run: () => open(state.tasks[id]) });
  const row = c => `<label class="ow" data-key="b:${esc(c.cid)}"><input type="checkbox" class="tick" data-batch="${esc(c.t.id)}" ${c.state === 'planned' ? 'checked' : ''} ${canWrite && !c.fixed ? '' : 'disabled'} aria-label="${_t`${esc(nameOf(c.t))} is planned`}">${logoHtml(brandOf(c.t.brand))}<span class="ox"><b>${esc(nameOf(c.t))}</b><small>${esc(_t`${typeLabel(c.t.item)}${rankMap[c.cid] ? ' ' + rankMap[c.cid] : ''} · Posting ${c.post.date ? SR.dayLong(c.post.date) : weekName(c.post.month, c.post.week)}${c.fixed ? ` ${_t('· A step is done already')}` : ''}`)}</small></span><span class="stp s-${c.state}">${SR.STATUS[c.state]}</span></label>`;
  function draw(live = true) {
    const b = DR.batchOf(liveTasks(), card), left = b.list.filter(c => c.state === 'none').length; $('#batchTitle').textContent = _t`${monthShort(b.month)} batch`;
    Motion.morph(box, `<p class="gf" data-key="say">${b.list.length ? _t('Take the tick off what is not planned yet. It goes back to Planning, and its card gets a yellow dot.') : _t('No content of this batch is waiting to be made.')}</p>${b.list.length ? `<div class="ows" data-key="l">${b.list.map(row).join('')}</div>` : ''}<p class="gf" data-key="sum">${[b.list.length && (left ? _t`${left} not planned yet` : _t('All planned')), b.further && _t`${b.further} being made or posted already`].filter(Boolean).join(' · ')}</p>`, live);
  }
  /* c: the card, as it is saved or as it stands in the editor. */
  function open(c, from) { if (!c) return; card = c; draw(false); openOv('#batchOv', from); }
  /* Something was changed, here or by somebody else. */
  const look = () => { if (!open_()) return; card = { ...card, ...(ed ? {} : state.tasks[card.id]) }; draw(); };
  box.addEventListener('change', e => { const t = state.tasks[e.target.dataset.batch]; if (!t) { draw(); return; } setPlan(t, e.target.checked, true); if (ed) drawEditor(); });
  /* How far it is, for the card itself: "7 of 9 planned". */
  const far = c => { const b = DR.batchOf(liveTasks(), c), n = b.list.length + b.further; return { month: b.month, n, text: n ? _t`${n - b.list.filter(x => x.state === 'none').length} of ${n} planned` : _t('None yet') }; };
  return { say, offer, open, look, far };
})();
