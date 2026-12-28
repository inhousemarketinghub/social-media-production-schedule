/* Insights: how the posts of each project did. A page beside Schedule and Template with the accounts and posts of a month, the rows on the
   Posting step of a card, and the window where an admin connects accounts. The numbers are read by a cloud function on a timer
   (supabase/functions/social); this page only shows what is kept, and links posts to cards. Rules: js/insights-rules.js. Loaded after find.js. */
window.Insights = (function () {
  const IR = window.InsightsRules, OV = '#insOv', LEFT = 'sm-to-meta', KEPT = 'sm-from-meta', body = $('#insBody');
  const NAMES = { ig: 'Instagram', fb: 'Facebook', tiktok: 'TikTok', xhs: _t('Xiaohongshu'), douyin: _t('Douyin') };
  /* Plain marks of our own, not the logos: a square with a lens, a round with an f-like stroke, and a note for the ones that come later. */
  const pic = d => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`, MARK = { ig: pic('<rect x="2.4" y="2.4" width="11.2" height="11.2" rx="3.4"/><circle cx="8" cy="8" r="2.6"/><path d="M11.1 4.9h.01"/>'), fb: pic('<circle cx="8" cy="8" r="5.8"/><path d="M10 5.4H9.2c-.8 0-1.2.4-1.2 1.2v6.6M6.4 8.6h3"/>') }, mark = p => `<i class="in-m ${p}">${MARK[p] || pic('<circle cx="8" cy="8" r="5.8"/><path d="M6.6 5.6l4 2.4-4 2.4z"/>')}</i>`;
  const KINDS = { reel: 'Reels', post: _t('Post¦kind'), video: _t('Video') }, OUT = pic('<path d="M6.5 3.5H3.8v8.7h8.7V9.5M9 3h4v4M13 3L7.6 8.4"/>'), X = pic('<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>');
  /* on: the database knows Insights. known: the cloud answered whether it is set up. ready: the app has its keys from Meta. door: whose accounts the admin may choose from. */
  let src = null, on = false, ready = false, door = '', data = { accounts: [], posts: [], days: [], state: null }, at = 0, busy = null, came = null, me = '', known = false, guess = new Map(), seen = '', turns = 0, writing = 0, line = Promise.resolve(), sort = 'date', timer = 0;
  /* The window: brand, the project that gets an account. list: what this person manages, null while it is asked. */
  let win = null;

  /* ---------- where it comes from ---------- */
  const cloud = sb => {
    const rows = async (t, id) => { const out = []; for (let i = 0; ; i += 1000) { const { data: d, error } = await sb.from(t).select('*').order(id).range(i, i + 999); if (error) throw error; out.push(...d); if (d.length < 1000) return out; } };
    return {
      read: async () => { const [accounts, posts, days, state] = await Promise.all([rows('sm_social_accounts', 'id'), rows('sm_social_posts', 'id'), rows('sm_social_days', 'id'), rows('sm_social_state', 'id')]); return { accounts, posts, days, state: state[0] || null }; },
      card: async (post, cid, not) => { const { error } = await sb.rpc('sm_social_card', { p_post: post, p_cid: cid, p_not: not }); if (error) throw error; },
      ask: async (action, o = {}) => { const { data: d, error } = await sb.functions.invoke('social', { body: { action, ...o } }); if (!error) return d; const said = error.context && error.context.json ? await error.context.json().catch(() => null) : null; return { ok: false, error: (said && said.error) || 'No answer. Check the internet and try again.' }; },
    };
  };
  const asked = async (a, o) => { let r; try { r = await src.ask(a, o); } catch (e) { r = null; } return r || { ok: false, error: 'No answer. Check the internet and try again.' }; };
  const openTasks = () => allTasks().filter(t => t.stage === 'post');
  function keep(d) {
    const of = new Map(d.accounts.map(a => [a.id, a])); data = { ...d, posts: d.posts.filter(p => of.has(p.account)).map(p => ({ ...p, brand: of.get(p.account).brand, platform: of.get(p.account).platform })) }; seen = ''; think();
  }
  /* Worked out anew only when a card or a post changed. */
  function think() { const now = on ? allTasks().filter(t => t.stage === 'post').map(t => [t.cid, t.brand, t.item, t.title, t.date, t.doneAt].join()).join('|') + data.posts.map(p => p.cid + p.nots.length).join() : ''; if (now === seen) return; seen = now; guess = on ? IR.suggest(data.posts, allTasks()) : new Map(); }
  async function load(now) {
    if (!src || (!now && Date.now() - at < 3e5)) return; if (busy) return busy; at = Date.now(); const t = turns; let old = false;
    /* What was asked for before somebody linked a post knows nothing of it: then it is asked for again. */
    busy = (async () => { try { const d = await src.read(); on = true; if (t === turns && !writing) keep(d); else old = true; } catch (e) { /* a database without it, or no connection: what is there stays */ } busy = null; if (old && !writing) return load(true); if (old) at = 0; renderSoon(); redraw(); })(); return busy;
  }
  async function use(source, id = '') {
    src = source; me = id; await load(true); if (!on) return; if (isAdmin) await know(); const c = answer(); if (!c) return;
    if (!c.code) { toast(_t('Meta was not connected. Try again.'), 5000); return; }
    win = { brand: c.brand, list: null }; ui.view = 'insights'; render(); draw(); openOv(OV); const r = await asked('finish', { code: c.code, back: here() }); if (!r.ok) { win = { brand: '', list: null }; draw(); toast(_t(r.error), 6000); return; } door = r.door; ready = known = true; choose(c.brand);
  }
  async function know() { const r = await asked('state'); known = !!r.ok; if (known) { ready = !!r.ready; door = r.door || ''; } redraw(); }
  const shown = () => on && (isAdmin || data.accounts.length > 0);

  /* ---------- to Meta and back, as with Google Calendar (invite.js) ---------- */
  const tab = (v, k = LEFT) => { try { const was = sessionStorage.getItem(k); if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); return was; } catch (e) { return null; } }, here = () => location.origin + location.pathname.replace(/index\.html$/, '');
  async function toMeta(brand) { const w = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''), r = await asked('start', { state: w, back: here() }); if (!r.ok || !r.url) { toast(r.error ? _t(r.error) : _t('Could not open Meta. Try again in a moment.'), 4500); return; } tab(JSON.stringify({ w, me, brand })); location.assign(r.url); }
  function back() {
    let k = null; try { k = JSON.parse(tab('') || 'null'); } catch (e) { /* not ours */ } const q = new URLSearchParams(location.search), s = q.get('state') || ''; if (!k || s !== k.w || !(q.has('code') || q.has('error'))) return;
    came = { code: q.get('code') || '', who: k.me, brand: k.brand, at: Date.now() }; tab(JSON.stringify(came), KEPT); history.replaceState(null, '', location.pathname);
  }
  function answer() { let c = came; const k = tab('', KEPT); came = null; if (!c && k) { try { c = JSON.parse(k); } catch (e) { return null; } } return c && { brand: c.brand, code: c.who === me && Date.now() - c.at < 6e5 ? c.code : '' }; }

  /* ---------- numbers ---------- */
  const said = v => v === null || v === undefined ? '—' : IR.short(v), full = v => v === null || v === undefined ? _t('Not known') : Number(v).toLocaleString('en');
  const ARROW = { up: pic('<path d="M8 13V3.5M4 7.2L8 3.2l4 4"/>'), down: pic('<path d="M8 3v9.5M4 8.8l4 4 4-4"/>') };
  /* The change against the time before. Fewer paid views is a choice, not a failure, so that one has no colour. */
  const delta = (p, plain) => p === null || p === undefined ? '' : p === 0 ? `<span class="in-d">${_t('No change')}</span>` : `<span class="in-d${plain ? '' : p > 0 ? ' up' : ' down'}">${ARROW[p > 0 ? 'up' : 'down']}<span class="sr">${p > 0 ? _t('up') : _t('down')}</span>${Math.abs(p)}%</span>`;
  /* The bar has two colours only when both are known and something was paid for; the words say it as well, so it never hangs on the colour. */
  function split(v) {
    if (v.total === null) return ''; if (v.organic === null) return `<span class="in-s">${_t('Organic and paid together')}</span>`; if (!v.paid) return `<span class="in-s">${v.paid === null ? _t('Organic. Paid is not known') : _t('All organic')}</span>`;
    return `<span class="in-bar" aria-hidden="true"><i style="flex-grow:${Math.max(v.organic, v.total * .02)}"></i><i class="paid" style="flex-grow:${Math.max(v.paid, v.total * .02)}"></i></span><span class="in-s"><span title="${full(v.organic)}">${_t('Organic')} <b>${said(v.organic)}</b></span><span title="${full(v.paid)}">${_t('Paid')} <b>${said(v.paid)}</b></span></span>`;
  }
  const dayShort = d => SR.dayLong ? SR.dayLong(d) : d, dm = d => Lang.zh ? `${+d.slice(5, 7)}月${+d.slice(8)}日` : `${+d.slice(8)} ${monthShort(d.slice(0, 7))}`, cardOf = cid => cid ? allTasks().find(t => t.cid === cid && t.stage === 'post') || allTasks().find(t => t.cid === cid) || null : null, web = u => /^https:\/\//.test(u) ? esc(u) : '', nameOf = t => SR.shortTitle(t.title) || t.item;
  const line1 = s => String(s || '').split('\n').map(x => x.trim()).find(Boolean) || '', nameFor = p => { const t = cardOf(p.cid); return t ? nameOf(t) : line1(p.text) || _t('Without words'); }, thumb = (p, big = '') => `<span class="in-th${big}">${mark(p.platform)}${web(p.thumb) || /^data:image\//.test(p.thumb) ? `<img src="${esc(p.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`;

  const post = id => data.posts.find(p => p.id === id);

  /* ---------- which days, and which account ---------- */
  /* period: '7', '28', '90' or 'month'; back: how many times earlier. cur: the account that is looked at. metric and part: what the line shows. */
  let period = '28', back0 = 0, cur = '', metric = 'views', part = 'all', rank = 'organic', kind = 'all', loose = false, more = false;
  const thisMonth = () => IR.dayOf(new Date().toISOString()).slice(0, 7);
  const span = () => IR.span(period, { back: back0, ym: ui.month }, Date.now()), title = s => period === 'month' ? monthLabel(ui.month) : s.from.slice(0, 7) === s.to.slice(0, 7) && !Lang.zh ? `${+s.from.slice(8)} – ${dm(s.to)}` : `${dm(s.from)} – ${dm(s.to)}`, latest = () => period === 'month' ? ui.month >= thisMonth() : !back0;
  /* The arrows and Today of the toolbar. false: the month is meant, and the page turns that itself. */
  function step(n) { if (period === 'month') { more = false; if (n) return false; ui.month = thisMonth(); render(); return true; } back0 = n ? Math.max(0, back0 - n) : 0; more = false; render(); return true; }

  /* ---------- the page ---------- */
  const brandsShown = () => ui.brand === 'all' ? state.settings.brands : state.settings.brands.filter(b => b.id === ui.brand);
  /* When the numbers on this page were read. An account that is behind says so itself. */
  const newest = l => l.map(a => a.read_at || '').sort().pop() || '';
  function when(l) { const s = newest(l); if (!s) return _t('Not read yet'); const m = Math.max(0, Math.round((Date.now() - Date.parse(s)) / 6e4)); return m < 2 ? _t('Updated just now') : m < 60 ? _t`Updated ${m} min ago` : m < 2880 ? _t`Updated ${Math.round(m / 60)} h ago` : _t`Updated ${dayShort(IR.dayOf(s))}`; }
  const group = (name, k, items, now) => `<span class="seg" role="group" aria-label="${name}"><i class="thumb" data-live></i>${items.map(([v, t]) => `<button type="button" data-in="${k}" data-v="${v}" aria-pressed="${now === v}" class="${now === v ? 'on' : ''}">${t}</button>`).join('')}</span>`;
  function tileHtml(a, s, on) {
    const all = IR.measure(a.id, 'all', s, data.days), o = IR.measure(a.id, 'organic', s, data.days);
    return `<button type="button" class="card in-a${on ? ' on' : ''}" data-key="ac:${esc(a.id)}" data-in="account" data-v="${esc(a.id)}" aria-pressed="${on}"><span class="in-ah">${mark(a.platform)}<span class="two"><b>${esc(a.handle ? '@' + a.handle : a.name)}</b><small>${NAMES[a.platform]}${ui.brand === 'all' ? ' · ' + esc(brandOf(a.brand).name) : ''}</small></span>${a.state === 'ok' && !a.note ? '' : `<i class="in-dot" role="img" aria-label="${_t('Needs a look')}" title="${_t('Needs a look')}"></i>`}</span>
      <span class="in-an"><span><b title="${full(o.total)}">${said(o.total)}</b><small>${_t('Organic views')}</small>${delta(o.change)}</span><span><b title="${full(all.total)}">${said(all.total)}</b><small>${_t('All views')}</small>${delta(all.change, true)}</span></span></button>`;
  }
  /* What is to be said about an account that is connected: its note, that it is behind, or that it is being read for the first time. */
  function saidOf(a, m, last) {
    if (a.state === 'again') return `<p class="in-w" role="status">${_t('Meta does not let Schedule in any more. The numbers stand still.')}${isAdmin ? ` <button type="button" class="link" data-in="connect" data-v="${esc(a.brand)}">${_t('Connect again')}</button>` : ''}</p>`; if (a.state === 'off') return `<p class="in-w">${a.read_at ? _t`Not connected any more. Last read on ${dayShort(IR.dayOf(a.read_at))}.` : _t('Not connected any more.')}</p>`;
    const l = []; if (a.note) l.push(_t(a.note)); if (a.read_at) { if (Date.parse(last) - Date.parse(a.read_at) > 432e5) l.push(_t`Last read on ${dayShort(IR.dayOf(a.read_at))}.`); if (m.days && m.days + 2 < m.of) l.push(_t`${m.days} of ${m.of} days read.`); else if (m.total === null && !a.note) l.push(_t('No totals for these days.')); }
    else if (!a.note) l.push(a.tried_at && !(data.state && data.state.running_since) ? _t('Not everything is read yet. It goes on by itself.') : _t('Reading the numbers. This takes a minute or two.')); return l.length ? `<p class="in-w">${l.map(esc).join(' ')}</p>` : '';
  }
  const TABS = () => [['views', _t('Views¦number'), 'all', _t('How often it was shown or played. Paid also counts ads that are not posts of the account, so the posts below add up to less.')], ['reach', _t('Viewers'), 'reach', _t('People, each counted once.')], ['interactions', _t('Interactions'), 'interactions', _t('Likes, comments, shares, saves and what else people did.')], ['watched', _t('Watch time'), 'watched', _t('How long the videos were played, all together.')], ['followers', _t('Followers'), 'followers', _t('How many there were on each day.')]];
  const cutTo = (t, n) => { const l = Array.from(t); return l.length > n ? l.slice(0, n - 1).join('').trimEnd() + '…' : t; };
  function summary(o, all, paid, best) {
    const l = []; if (o.change !== null) l.push(o.change > 0 ? _t`Organic views are up ${o.change}%.` : o.change < 0 ? _t`Organic views are down ${-o.change}%.` : _t('Organic views are as before.')); if (paid.total && all.total) l.push(_t`${Math.round(paid.total / all.total * 1000) / 10}% of all views came from ads.`); if (best && IR.views(best.numbers).organic !== null) l.push(_t`Most organic views: “${cutTo(nameFor(best), 40)}”.`); return l.length ? `<p class="in-sum">${esc(l.join(Lang.zh ? '' : ' '))}</p>` : '';
  }
  function overviewHtml(a, s, posts, last) {
    const m = k => IR.measure(a.id, k, s, data.days), all = m('all'), organic = m('organic'), paid = m('paid'), tabs = TABS().map(t => [...t, m(t[2])]).filter(t => t[0] === 'views' || t[4].days > 0); if (!tabs.some(t => t[0] === metric)) metric = 'views';
    const t = tabs.find(x => x[0] === metric), key = metric === 'views' ? part : t[2], v = metric === 'views' ? { all, organic, paid }[part] : t[4], num = metric === 'watched' ? IR.length : said, on = new Map(); posts.forEach(p => { const day = IR.metaDay(Date.parse(p.posted_at)), d = day < s.from ? s.from : day; on.set(d, [...(on.get(d) || []), nameFor(p)]); });
    const names = { all: _t('All views'), organic: _t('Organic views'), paid: _t('Paid views') }, side = ([k, x, sub]) => `<button type="button" class="in-pt ${k}${part === k ? ' on' : ''}" data-in="part" data-v="${k}" aria-pressed="${part === k}"><small>${names[k]}</small><b>${x.total === null ? '—' : full(x.total)}</b>${delta(x.change, k !== 'organic')}${sub ? `<small>${sub}</small>` : ''}</button>`;
    const hint = metric === 'reach' && (period === '90' || period === 'month') ? _t('People, each counted once. Meta counts them over 7 or 28 days only, so here only the line of each day is shown.') : t[3], share = paid.total !== null && all.total ? _t`${Math.round(paid.total / all.total * 1000) / 10}% of all` : '';
    return `<section class="card in-o1" data-key="in:over"><header><h3>${esc(a.handle ? '@' + a.handle : a.name)}</h3><span class="in-s">${NAMES[a.platform]}</span>${web(a.url) ? `<a class="round in-o" href="${web(a.url)}" target="_blank" rel="noopener" aria-label="${_t`Open ${esc(a.name)}`}">${OUT}</a>` : ''}</header>${saidOf(a, all.days ? all : organic, last)}${summary(organic, all, paid, IR.sorted(posts.filter(p => !p.gone), 'organic')[0])}
      <div class="in-ts" role="group" aria-label="${_t('What the line shows')}">${tabs.map(([k, l, , , x]) => `<button type="button" data-in="metric" data-v="${k}" aria-pressed="${metric === k}" class="${metric === k ? 'on' : ''}"><small>${l}</small><b title="${full(x.total)}">${k === 'watched' ? IR.length(x.total) : said(x.total)}</b>${k === 'followers' ? x.gained ? `<span class="in-d${x.gained > 0 ? ' up' : ' down'}">${x.gained > 0 ? '+' : ''}${full(x.gained)}</span>` : '' : delta(x.change, k === 'views')}</button>`).join('')}</div>
      <div class="in-g${metric === 'views' ? ' two' : ''}">${window.InsightsChart.html({ days: s.days, was: s.was, line: v.line, before: v.before, look: key === 'organic' ? 'organic' : key === 'paid' ? 'paid' : 'plain', show: num, name: metric === 'views' ? names[part] : t[1], day: dm, posts: on })}${metric === 'views' ? `<div class="in-pts" role="group" aria-label="${_t('Organic or paid')}">${[['all', all], ['organic', organic], ['paid', paid, share]].map(side).join('')}</div>` : ''}</div><p class="in-h1">${hint}</p></section>`;
  }
  const usualHtml = p => { const u = IR.usual(p, data.posts, Date.now()); return u === null ? '' : `<span class="in-u${u >= 1.5 ? ' hi' : ''}" title="${_t('Organic views against the usual post of this format')}">${_t`${u < .1 ? '<0.1' : Math.round(u * 10) / 10}× usual`}</span>`; };
  function bestHtml(posts) {
    const use = rank === 'organic' && !posts.some(p => IR.views(p.numbers).organic !== null) ? 'views' : rank, of = { organic: p => IR.views(p.numbers).organic, views: p => IR.views(p.numbers).total, acts: p => IR.acts(p.numbers) }[use], l = IR.sorted(posts.filter(p => !p.gone && of(p) !== null), use).slice(0, 5), word = { organic: _t('organic views'), views: _t('views'), acts: _t('interactions') }[use]; if (!posts.some(p => !p.gone && (IR.views(p.numbers).total !== null || IR.acts(p.numbers) !== null))) return '';
    return `<section class="card in-b" data-key="in:best"><header><h3>${_t('Best posts')}</h3><span class="in-f">${group(_t('Best by'), 'rank', [['organic', _t('Organic')], ['views', _t('All views')], ['acts', _t('Interactions')]], use)}</span></header><div class="in-bs">${!l.length ? `<p class="in-0">${_t('No numbers yet.')}</p>` : l.map((p, i) => `<button type="button" data-key="be:${esc(p.id)}" data-in="post" data-v="${esc(p.id)}">${thumb(p, ' big')}<span class="in-no" aria-hidden="true">${i + 1}</span><b title="${full(of(p))}">${said(of(p))}</b> <small>${word}</small><span class="in-bn">${esc(nameFor(p))}</span><small>${KINDS[p.kind]} · ${dm(IR.dayOf(p.posted_at))}</small>${usualHtml(p)}</button>`).join('')}</div></section>`;
  }
  function formatsHtml(posts) {
    const l = IR.formats(posts.filter(p => !p.gone)), top = Math.max(...l.map(f => f.organic || 0), 1); if (l.length < 2 || !l.some(f => f.organic !== null)) return '';
    return `<section class="card in-fm" data-key="in:format"><header><h3>${_t('By format')}</h3></header><p class="in-s">${_t('What a usual post of each brought')}</p>${[...l].sort((a, b) => (b.organic || 0) - (a.organic || 0)).map(f => `<div data-key="fo:${f.kind}"><span class="in-fh"><b>${KINDS[f.kind]}</b><small>${_t`${f.posts} posts`}</small></span><span class="in-fb" aria-hidden="true"><i style="width:${Math.max(1, (f.organic || 0) / top * 100)}%"></i></span><span class="in-s"><span><b>${said(f.organic)}</b> ${_t('organic views')}</span><span><b>${said(f.acts)}</b> ${_t('interactions')}</span></span></div>`).join('')}</section>`;
  }
  function linkHtml(p, big) {
    const t = cardOf(p.cid), g = !t && cardOf(guess.get(p.id)), id = esc(p.id);
    if (t) return `<span class="in-k"><span class="tg in-on">${_t('Linked')}</span><button type="button" class="link" data-in="open" data-v="${id}">${_t('Open card')}</button>${canWrite && big ? `<button type="button" class="link" data-in="off" data-v="${id}">${_t('Unlink')}</button>` : ''}</span>`;
    if (!canWrite) return `<span class="in-k"><span class="tg">${_t('No card')}</span></span>`;
    return g ? `<span class="in-k ask"><span>${_t`Is this “${esc(nameOf(g))}”?`}</span><button type="button" class="addb" data-in="yes" data-v="${id}">${_t('Link')}</button><button type="button" class="link" data-in="no" data-v="${id}">${_t('Not this')}</button></span>` : `<span class="in-k"><span class="tg">${_t('No card')}</span><button type="button" class="link" data-in="pick" data-v="${id}">${_t('Choose a card')}</button></span>`;
  }
  function postHtml(p) {
    const v = IR.views(p.numbers), n = p.numbers, cell = (l, x, show = said) => `<span class="in-n"><b title="${show === said ? full(x) : ''}">${show(x === undefined ? null : x)}</b><small>${l}</small></span>`;
    return `<li class="in-r" data-key="po:${esc(p.id)}"><button type="button" class="in-pic" data-in="post" data-v="${esc(p.id)}" tabindex="-1" aria-hidden="true">${thumb(p)}</button><div class="in-t"><button type="button" class="in-name" data-in="post" data-v="${esc(p.id)}">${esc(nameFor(p))}</button>
      <small>${KINDS[p.kind]} · ${dayShort(IR.dayOf(p.posted_at))}${p.gone ? ` · <span class="late">${_t`Deleted on ${NAMES[p.platform]}`}</span>` : ''}</small>${linkHtml(p)}</div>
      <div class="in-x"><span class="in-vw"><b title="${full(v.total)}">${said(v.total)}</b> <small>${_t('Views¦number')}</small>${usualHtml(p)}</span>${split(v)}</div><div class="in-ns">${cell(_t('Viewers'), n.reach)}${cell(_t('Interactions'), IR.acts(n))}${cell(_t('Shares'), n.shares)}${cell(_t('Watched'), n.watch, IR.length)}</div></li>`;
  }
  const chosen = posts => IR.sorted(posts.filter(p => (kind === 'all' || (kind === 'reel' ? p.kind !== 'post' : p.kind === 'post')) && (!loose || (!cardOf(p.cid) && !p.gone))), sort);
  function listHtml(posts) {
    const l = chosen(posts), open = posts.filter(p => !cardOf(p.cid) && !p.gone).length, show = more ? l : l.slice(0, 10);
    return `<section class="card in-ps" data-key="in:posts"><header><h3>${_t('All posts')}</h3><span class="in-s">${posts.length}</span><span class="in-f">${group(_t('Format'), 'kind', [['all', _t('All')], ['reel', _t('Videos')], ['post', _t('Pictures¦posts')]], kind)}${open || loose ? `<button type="button" class="btn sm in-l${loose ? ' on' : ''}" data-in="loose" aria-pressed="${loose}">${_t`Without a card ${open}`}</button>` : ''}<select id="inSort" aria-label="${_t('Sort')}">${[['date', _t('Newest first')], ['organic', _t('Most organic views')], ['views', _t('Most views')], ['acts', _t('Most interactions')], ['watch', _t('Watched longest')]].map(([k, t]) => `<option value="${k}"${k === sort ? ' selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="btn sm" data-in="export"${l.length ? '' : ' disabled'}>${_t('Export')}</button></span></header>
      ${l.length ? `<ul>${show.map(postHtml).join('')}</ul>${l.length > show.length ? `<button type="button" class="in-more" data-in="more">${_t`Show all ${l.length}`}</button>` : ''}` : `<p class="in-0">${!posts.length ? _t('Nothing was posted in these days.') : loose && !open ? _t('Every post has its card.') : _t('No post like that in these days.')}</p>`}<p class="in-h1">${_t('A post shows everything since it went out, not only these days. Stories are not counted.')}</p></section>`;
  }
  const postsOf = (a, s) => data.posts.filter(p => p.account === a.id && IR.inside(p, s));
  function shownAccounts() { const ids = new Map(brandsShown().map((b, i) => [b.id, i])); return data.accounts.filter(a => ids.has(a.brand)).sort((a, b) => ids.get(a.brand) - ids.get(b.brand) || (a.id < b.id ? 1 : -1)); }
  function view() {
    load(); think(); const s = span(), accounts = shownAccounts(), a = accounts.find(x => x.id === cur) || accounts[0];
    const v = { title: data.accounts.length ? title(s) : _t('Insights'), hint: accounts.length ? _t`${when(accounts)}. Meta needs up to two days to count.` : '', extra: (data.accounts.length ? group(_t('Which days'), 'period', [['7', _t('7 days')], ['28', _t('28 days')], ['90', _t('90 days')], ['month', _t('Month')]], period) : '') + `<div class="seg" role="group" aria-label="${_t('Project')}">${segHtml([{ v: 'all', l: _t('All') }, ...state.settings.brands.map(b => ({ v: b.id, l: b.short || b.name, logo: logoHtml(b) }))], ui.brand, 'brand')}</div>` };
    if (!a) { v.html = emptyHtml(data.accounts.length ? _t('No account for this project yet') : _t('See how your posts did'), isAdmin ? _t('Connect the Facebook Page and the Instagram account of a project. Schedule only looks, it never posts.') : _t('An admin connects the accounts first.'), isAdmin ? `<br><button type="button" class="btn ink" data-in="connect" data-v="${ui.brand === 'all' ? '' : esc(ui.brand)}">${_t('Connect accounts')}</button>` : ''); return v; }
    cur = a.id; const posts = postsOf(a, s), last = newest(accounts), f = formatsHtml(posts);
    const b = bestHtml(posts); v.html = `<div class="ins" data-key="v:ins"><div class="in-as" role="group" aria-label="${_t('Accounts')}">${accounts.map(x => tileHtml(x, s, x === a)).join('')}</div>${overviewHtml(a, s, posts, last)}${b ? `<div class="in-2${f ? ' two' : ''}">${b}${f}</div>` : ''}${listHtml(posts)}</div>`; return v;
  }
  const bar = () => isAdmin && data.accounts.length ? `<button type="button" class="btn sm" data-in="window">${_t('Accounts')}</button>` : '';
  /* The list as it is on the page, for a spreadsheet. */
  function rowsOf(l) { return [[_t('Date'), _t('Account'), _t('Platform'), _t('Format'), _t('Card'), _t('Caption'), _t('All views'), _t('Organic views'), _t('Paid views'), _t('Viewers'), _t('Interactions'), _t('Likes'), _t('Comments'), _t('Shares'), _t('Saves'), _t('Clicks'), _t('Seconds watched'), _t('Address')], ...l.map(p => { const v = IR.views(p.numbers), n = p.numbers, t = cardOf(p.cid), a = data.accounts.find(x => x.id === p.account) || {}; return [IR.dayOf(p.posted_at), a.handle || a.name, NAMES[p.platform], KINDS[p.kind], t ? nameOf(t) : '', p.text, v.total, v.organic, v.paid, n.reach, IR.acts(n), n.likes, n.comments, n.shares, n.saves, n.clicks, n.watch, p.url]; })]; }
  function exported() { const s = span(), a = data.accounts.find(x => x.id === cur); if (!a) return; const u = URL.createObjectURL(new Blob([IR.csv(rowsOf(chosen(postsOf(a, s))))], { type: 'text/csv;charset=utf-8' })), l = Object.assign(document.createElement('a'), { href: u, download: `${(a.handle || a.name).replace(/[^\w.-]+/g, '-')} ${NAMES[a.platform]} ${s.from} ${s.to}.csv` }); document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

  /* ---------- one post ---------- */
  /* The same content on the other platform: the same words within a day. */
  const sameAs = p => { const t = line1(p.text); return t ? data.posts.filter(q => q.id !== p.id && q.brand === p.brand && q.account !== p.account && line1(q.text) === t && Math.abs(Date.parse(q.posted_at) - Date.parse(p.posted_at)) < 864e5) : []; };
  function detailHtml(p) {
    const v = IR.views(p.numbers), n = p.numbers, u = IR.usual(p, data.posts, Date.now()), young = Date.now() - Date.parse(p.posted_at) < 2592e5, cell = (l, x, show = full) => x === null || x === undefined ? '' : `<div><dt>${l}</dt><dd>${show(x)}</dd></div>`, others = sameAs(p);
    return `<div class="in-de"><div class="in-dt">${thumb(p, ' big')}<div><p class="in-s">${NAMES[p.platform]} · ${KINDS[p.kind]} · ${dayShort(IR.dayOf(p.posted_at))}${p.gone ? ` · <span class="late">${_t`Deleted on ${NAMES[p.platform]}`}</span>` : ''}</p><p class="in-cp" tabindex="0">${esc(p.text) || _t('Without words')}</p>${web(p.url) && !p.gone ? `<a class="btn sm" href="${web(p.url)}" target="_blank" rel="noopener">${_t('Open post')}</a>` : ''}</div></div>
      <div class="grp"><div class="gr in-kr"><span class="gl">${_t('Card')}</span>${linkHtml(p, true)}</div></div>
      <div class="in-v"><b title="${full(v.total)}">${full(v.total)}</b><span>${_t('Views¦number')}</span></div>${split(v)}<p class="in-h1">${u !== null ? u >= 1 ? _t`${Math.round(u * 10) / 10} times the organic views of a usual ${KINDS[p.kind]} here.` : _t`${Math.round(u * 100)}% of the organic views of a usual ${KINDS[p.kind]} here.` : young ? _t('Still new. It is compared after three days.') : _t('Not enough posts of this format to compare with yet.')}</p>
      <dl class="in-dl">${cell(_t('Viewers'), n.reach)}${cell(_t('Interactions'), IR.acts(n))}${cell(_t('Likes'), n.likes)}${cell(_t('Comments'), n.comments)}${cell(_t('Shares'), n.shares)}${cell(_t('Saves'), n.saves)}${cell(_t('Clicks'), n.clicks)}${cell(_t('Watched on average'), n.watch, IR.length)}${cell(_t('Watched all together'), n.watched, IR.length)}</dl>
      ${others.length ? `<h4 class="gh">${_t('The same content elsewhere')}</h4><div class="grp">${others.map(q => { const w = IR.views(q.numbers); return `<button type="button" class="gr in-e nav" data-in="post" data-v="${esc(q.id)}">${mark(q.platform)}<span class="two"><span>${NAMES[q.platform]}</span><small>${said(w.total)} ${_t('Views¦number')}${w.organic === null ? '' : ` · ${_t('Organic')} ${said(w.organic)}`}</small></span><svg class="nc" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></button>`; }).join('')}</div><p class="gf">${_t('A Reels shared to both can be counted by Meta on both, so the two are not added up.')}</p>` : ''}</div>`;
  }
  function openPost(id, from) { if (!post(id)) return; const was = $(OV).classList.contains('show'); win = { post: id, brand: '', list: null }; draw(); if (!was) openOv(OV, from); else body.scrollTop = 0; }

  /* ---------- a post and its card ---------- */
  /* The same content sent to Facebook and Instagram is asked about once: the same words, within a day, and the same likely card. */
  function twins(id) { const p = post(id), g = guess.get(id), t = p && line1(p.text); return !g || !t ? [id] : [id, ...data.posts.filter(q => q.id !== id && q.account !== p.account && guess.get(q.id) === g && line1(q.text) === t && Math.abs(Date.parse(q.posted_at) - Date.parse(p.posted_at)) < 864e5).map(q => q.id)]; }
  async function link(ids, cid, not = '') {
    if (!canWrite) return; const l = [].concat(ids).map(post).filter(Boolean).map(p => ({ p, was: { cid: p.cid, nots: p.nots } })), show = () => { think(); render(true); redraw(); }; if (!l.length) return; l.forEach(({ p }) => Object.assign(p, { cid, nots: not ? [...p.nots, not] : p.nots.filter(x => x !== cid) })); show();
    turns++; writing++; let bad = 0; const mine = line = line.then(async () => { for (const x of l) try { await src.card(x.p.id, cid, not); } catch (e) { Object.assign(post(x.p.id) || x.p, x.was); bad++; } }); await mine; turns++; writing--; if (!at) load(true); if (bad) { show(); toast(_t('Not saved. Check the internet and try again.'), 4500); return; }
    const undo = { label: _t('Undo'), run: () => link(l.map(x => x.p.id), l[0].was.cid) }; if (cid) toast(l.length > 1 ? _t('Linked to the card, both posts.') : _t('Linked to the card.'), 4000, undo); else if (!not) toast(_t('Not linked any more.'), 4000, undo);
  }
  function pick(b, p) {
    const at = Date.parse(p.posted_at), l = [...new Map(openTasks().filter(t => t.brand === p.brand && t.title).map(t => [t.cid, t])).values()].sort((a, c) => Math.abs(Date.parse(a.date || a.month + '-15') - at) - Math.abs(Date.parse(c.date || c.month + '-15') - at)).slice(0, 60);
    openMenu(b, l.map(t => ({ v: t.cid, l: nameOf(t), hint: t.date ? dayShort(t.date) : monthShort(t.month) })), { tall: true, find: _t('Search a card'), none: _t('This project has no cards yet'), pick: cid => link(p.id, cid) });
  }
  /* On the Posting step of a card: the posts that belong to it, one that may, and a way to choose. */
  function rows(cid) {
    if (!on) return ''; const t = cardOf(cid); if (!t || !data.accounts.some(a => a.brand === t.brand)) return ''; think(); const mine = data.posts.filter(p => p.cid === cid), may = canWrite ? data.posts.filter(p => guess.get(p.id) === cid) : [];
    const one = (p, ask) => { const v = IR.views(p.numbers); return `<div class="gr in-e" data-key="ie:${esc(p.id)}">${mark(p.platform)}<span class="two"><span>${NAMES[p.platform]} · ${dayShort(IR.dayOf(p.posted_at))}</span><small>${ask ? esc(line1(p.text) || _t('Without words')) : `${said(v.total)} ${_t('Views¦number')}${v.paid ? ` · ${_t('Organic')} ${said(v.organic)} · ${_t('Paid')} ${said(v.paid)}` : ''} · ${said(p.numbers.likes)} ${_t('Likes')}`}</small></span>${web(p.url) ? `<a class="round in-o" href="${web(p.url)}" target="_blank" rel="noopener" aria-label="${_t('Open post')}">${OUT}</a>` : ''}${!canWrite ? '' : ask ? `<button type="button" class="addb" data-in="yes" data-v="${esc(p.id)}">${_t('Link')}</button>` : `<button type="button" class="round in-o" data-in="off" data-v="${esc(p.id)}" aria-label="${_t('Unlink')}" title="${_t('Unlink')}">${X}</button>`}</div>`; };
    return mine.length || may.length || canWrite ? `<h4 class="gh" data-key="ih">${_t('Published posts')}</h4><div class="grp" data-key="ig">${mine.map(p => one(p)).join('')}${may.map(p => one(p, true)).join('')}${canWrite ? `<button type="button" class="gr act" data-in="find" data-v="${esc(cid)}">${_t('Choose a post')}</button>` : ''}</div>` : '';
  }
  function findPost(b, cid) {
    const t = cardOf(cid); if (!t) return; const at = Date.parse(t.date || t.month + '-15'), l = data.posts.filter(p => p.brand === t.brand && !p.gone && p.cid !== cid && !cardOf(p.cid)).sort((a, c) => Math.abs(Date.parse(a.posted_at) - at) - Math.abs(Date.parse(c.posted_at) - at)).slice(0, 60);
    openMenu(b, l.map(p => ({ v: p.id, l: line1(p.text).slice(0, 60) || _t('Without words'), hint: `${NAMES[p.platform]}, ${dayShort(IR.dayOf(p.posted_at))}` })), { tall: true, find: _t('Search a post'), none: _t('No post without a card'), pick: id => link(id, cid) });
  }

  /* ---------- the window: accounts ---------- */
  const redraw = () => { if (win && $(OV).classList.contains('show')) draw(); try { if (typeof ed !== 'undefined' && ed) drawEditor(false); } catch (e) { /* goes on without it */ } };
  /* Connected and in order: shown ticked and left alone, Disconnect is on the other page. */
  const connected = (id, brand) => data.accounts.some(x => x.id === id && x.brand === brand && x.state === 'ok');
  function draw() {
    if (win.post) { const p = post(win.post); if (p) { $('#insTitle').textContent = nameFor(p); Motion.morph(body, detailHtml(p)); return; } win = null; closeOv(OV); return; }
    const live = data.accounts.filter(a => a.state !== 'off'); $('#insTitle').textContent = win.brand ? _t`Accounts of ${brandOf(win.brand).name}` : _t('Accounts');
    if (win.brand) {
      const l = win.list, n = win.on ? win.on.size : 0, has = a => connected(a.id, win.brand);
      Motion.morph(body, !l ? `<p class="gf first" role="status">${_t('Asking Meta which accounts you manage…')}</p>` : `<p class="gf first">${_t`Tick what belongs to ${esc(brandOf(win.brand).name)}. Schedule only looks, it never posts.`}</p><div class="grp">${l.length ? l.map(a => { const other = a.brand && a.brand !== win.brand; return `<label class="gr in-p" data-key="ip:${esc(a.id)}">${mark(a.platform)}<span class="two"><span>${esc(a.name)}</span><small>${other ? _t`Belongs to ${esc(brandOf(a.brand).name)}` : NAMES[a.platform] + (a.handle ? ' · @' + esc(a.handle) : '') + (has(a) ? ' · ' + _t('Connected') : '')}</small></span><input type="checkbox" data-in-a="${esc(a.id)}"${has(a) || win.on.has(a.id) ? ' checked' : ''}${other || has(a) ? ' disabled' : ''}></label>`; }).join('') : `<p class="gf first">${_t('Meta shows no Page that you manage.')}</p>`}</div>
        <p class="gf">${_t('Not in the list? Only business accounts that you manage are there.')} <button type="button" class="link" data-in="other">${_t('Use another Facebook account')}</button></p><div class="in-go"><button type="button" class="btn" data-in="window">${_t('Back')}</button><button type="button" class="btn ink" data-in="save"${n && !win.busy ? '' : ' disabled'}>${win.busy ? _t('Connecting…') : _t('Connect')}</button></div>`); return;
    }
    Motion.morph(body, (!known ? `<p class="gf first">${_t('Could not ask whether Meta is set up. Check the internet and open this again.')}</p>` : ready ? '' : `<p class="gf first">${_t('Meta is not set up for Schedule yet. The keys of the app are missing.')}</p>`) + [...state.settings.brands, ...[...new Set(live.map(a => a.brand))].filter(b => !state.settings.brands.some(x => x.id === b)).map(b => ({ id: b, name: _t('Removed project'), off: true }))].map(b => `<h4 class="gh in-h">${b.off ? '' : logoHtml(b)}${esc(b.name)}</h4><div class="grp" data-key="ib:${esc(b.id)}">${live.filter(a => a.brand === b.id).map(a => `<div class="gr in-e" data-key="iw:${esc(a.id)}">${mark(a.platform)}<span class="two"><span>${esc(a.name)}</span><small${a.state === 'again' ? ' class="late"' : ''}>${a.state === 'again' ? _t('Has to be connected again') : NAMES[a.platform] + (a.handle ? ' · @' + esc(a.handle) : '')}</small></span><button type="button" class="link" data-in="cut" data-v="${esc(a.id)}" aria-label="${_t`Disconnect ${esc(a.name)}`}">${_t('Disconnect')}</button></div>`).join('')}${b.off ? '' : `<button type="button" class="gr act" data-in="connect" data-v="${esc(b.id)}"${ready ? '' : ' disabled'}>${_t('Connect Facebook or Instagram')}</button>`}</div>`).join('')
      + `<p class="gf">${_t('TikTok, Xiaohongshu and Douyin come later.')}</p>${live.length ? `<div class="in-go"><button type="button" class="btn" data-in="refresh">${_t('Read again now')}</button></div>` : ''}`);
  }
  /* The row in Settings, for an admin. It opens the same window. */
  const row = () => !on || !isAdmin ? '' : `<button type="button" class="gr nav" data-key="s:social" data-in="window"><span class="nt">${MARK.ig}</span><span class="two">${_t('Social accounts')}<small>${_t('Where Insights reads the numbers')}</small></span><span class="nv${data.accounts.some(a => a.state === 'again') ? ' late' : ''}">${data.accounts.some(a => a.state === 'again') ? _t('Connect again') : data.accounts.filter(a => a.state !== 'off').length || ''}</span><svg class="nc" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></button>`;
  function open(from) { if (!isAdmin || !on) return; win = { brand: '', list: null }; if (!known || !ready) know(); draw(); openOv(OV, from); }
  /* Has this project accounts that are connected? Then it cannot be removed. */
  const has = brand => data.accounts.some(a => a.brand === brand && a.state !== 'off');
  async function choose(brand) {
    if (!brand) { open(); return; } if (!ready) { open(); return; } if (!door) { toMeta(brand); return; } const mine = win = { brand, list: null, on: new Set(), busy: false }; draw(); if (!$(OV).classList.contains('show')) openOv(OV);
    const r = await asked('accounts'); if (win !== mine) return; if (!r.ok) { if (/Connect/.test(r.error)) { door = ''; toMeta(brand); return; } win = { brand: '', list: null }; draw(); toast(_t(r.error), 5000); return; } mine.list = r.accounts; mine.on = new Set(r.accounts.filter(a => a.brand === brand && !connected(a.id, brand)).map(a => a.id)); draw();
  }
  async function save() {
    const w = win; w.busy = true; draw(); const r = await asked('connect', { brand: w.brand, ids: [...w.on] }); w.busy = false; if (!r.ok) { draw(); toast(_t(r.error), 5500); return; }
    if (ui.brand !== 'all' && ui.brand !== w.brand) ui.brand = w.brand; win = { brand: '', list: null }; closeOv(OV); toast(_t('Connected. The numbers come in within a few minutes.'), 5000); await load(true); watch(24);
  }
  /* After connecting, or Read again now: looked at every five seconds until it is there. */
  function watch(n) { clearTimeout(timer); if (n > 0) timer = setTimeout(async () => { await load(true); if (data.state && data.state.running_since || data.accounts.some(a => a.state === 'ok' && !a.read_at)) watch(n - 1); }, 5000); }
  async function cut(id) {
    const a = data.accounts.find(x => x.id === id); if (!a) return; if (!await ask(_t`Disconnect ${a.name}?`, _t('Schedule stops reading it at once. The numbers and links that are there stay.'), [{ label: _t('Cancel'), value: null }, { label: _t('Disconnect'), value: 'yes', cls: 'danger' }])) return;
    const r = await asked('disconnect', { id }); if (!r.ok) { toast(_t(r.error), 4500); return; } await load(true); toast(_t('Disconnected.'), 3000);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-in]'); if (!b || b.disabled) return; const k = b.dataset.in, v = b.dataset.v, p = post(v);
    ({ yes: () => link(twins(v), guess.get(v)), no: () => link(twins(v), '', guess.get(v)), off: () => link(v, ''), pick: () => pick(b, p), find: () => findPost(b, v), post: () => openPost(v, b), account: () => { cur = v; more = false; render(); }, metric: () => { metric = v; render(true); }, part: () => { part = v; render(true); }, rank: () => { rank = v; render(true); }, kind: () => { kind = v; more = false; render(true); }, period: () => { period = v; back0 = 0; more = false; render(); }, loose: () => { loose = !loose; more = false; render(true); }, more: () => { more = true; render(true); }, export: exported, window: () => { if ($(OV).classList.contains('show') && !(win && win.post)) { win = { brand: '', list: null }; draw(); } else open(b); }, connect: () => { const l = state.settings.brands; choose(v || (l.length === 1 ? l[0].id : '')); }, other: () => toMeta(win.brand), save, cut: () => cut(v),
      open: () => { const t = p && cardOf(p.cid); if (t) { if (win && win.post && $(OV).classList.contains('show')) closeOv(OV); openTask(t.id, { from: b }); } }, refresh: async () => { const r = await asked('refresh'); toast(r.ok ? _t('Reading the numbers. This takes a minute or two.') : _t(r.error), 4500); if (r.ok) watch(24); } }[k] || (() => {}))();
  });
  document.addEventListener('change', e => { const t = e.target; if (t.id === 'inSort') { sort = t.value; render(true); } if (t.dataset && t.dataset.inA && win && win.on) { if (t.checked) win.on.add(t.dataset.inA); else win.on.delete(t.dataset.inA); draw(); } });
  /* Meta's picture addresses run out after some days: then the mark of the platform stands there. */
  document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('.in-th')) e.target.remove(); }, true);
  return { cloud, use, back, load, view, step, latest, bar, rows, row, open, has, shown };
})();
