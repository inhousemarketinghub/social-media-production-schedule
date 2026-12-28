/* Insights: how the posts of each project did. A page beside Schedule and Template with the accounts and posts of a month, the rows on the
   Posting step of a card, and the window where an admin connects accounts. The numbers are read by a cloud function on a timer
   (supabase/functions/social); this page only shows what is kept, and links posts to cards. Rules: js/insights-rules.js. Loaded after find.js. */
window.Insights = (function () {
  const IR = window.InsightsRules, OV = '#insOv', LEFT = 'sm-to-meta', KEPT = 'sm-from-meta', body = $('#insBody');
  const NAMES = { ig: 'Instagram', fb: 'Facebook', tiktok: 'TikTok', xhs: _t('Xiaohongshu'), douyin: _t('Douyin') };
  /* Plain marks of our own, not the logos: a square with a lens, a round with an f-like stroke, and a note for the ones that come later. */
  const pic = d => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`, MARK = { ig: pic('<rect x="2.4" y="2.4" width="11.2" height="11.2" rx="3.4"/><circle cx="8" cy="8" r="2.6"/><path d="M11.1 4.9h.01"/>'), fb: pic('<circle cx="8" cy="8" r="5.8"/><path d="M10 5.4H9.2c-.8 0-1.2.4-1.2 1.2v6.6M6.4 8.6h3"/>') }, mark = p => `<i class="in-m ${p}">${MARK[p] || pic('<circle cx="8" cy="8" r="5.8"/><path d="M6.6 5.6l4 2.4-4 2.4z"/>')}</i>`;
  /* The formats by the names they have on the cards. */
  const KINDS = { reel: SR.FORMATS[0], single: SR.SINGLE, carousel: SR.FORMATS[1], video: _t('Video') }, OUT = pic('<path d="M6.5 3.5H3.8v8.7h8.7V9.5M9 3h4v4M13 3L7.6 8.4"/>'), X = pic('<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>');
  /* on: the database knows Insights. known: the cloud answered whether it is set up. ready: the app has its keys from Meta. door: whose accounts the admin may choose from. */
  let src = null, on = false, ready = false, door = '', data = { accounts: [], posts: [], days: [], state: null }, at = 0, busy = null, came = null, me = '', known = false, guess = new Map(), merged = [], byAccount = new Map(), whole = false, failed = 0, retry = 0, last = '', version = 0, joined = '', seen = '', turns = 0, writing = 0, line = Promise.resolve(), sort = 'date', timer = 0;
  /* The window: brand, the project that gets an account. list: what this person manages, null while it is asked. */
  let win = null;

  /* ---------- where it comes from ---------- */
  const cloud = sb => {
    /* A thousand lines an answer. The first says how many there are, the others are asked for side by side. */
    const rows = async (t, more = q => q) => { const ask1 = i => more(sb.from(t).select('*', i ? {} : { count: 'exact' })).order('id').range(i, i + 999), first = await ask1(0); if (first.error) throw first.error; const out = [first.data], at = []; for (let i = 1000; i < (first.count || 0); i += 1000) at.push(i); for (let k = 0; k < at.length; k += 6) (await Promise.all(at.slice(k, k + 6).map(ask1))).forEach(x => { if (x.error) throw x.error; out.push(x.data); }); return out.flat(); };
    return {
      /* what: 'light' only the accounts and whether something is being read; 'near' the posts as well, for the cards; 'whole' also every day, for this page.
         since: only what changed after that moment, and the last weeks. */
      read: async (what, since) => {
        const later = (col, days) => q => since ? q.or(`${col}.gte.${new Date(Date.now() - days * 864e5).toISOString().slice(0, 10)},read_at.gt."${since}"`) : q;
        const [accounts, state, posts, days] = await Promise.all([rows('sm_social_accounts'), rows('sm_social_state'), what === 'light' ? null : rows('sm_social_posts', later('posted_at', 100)), what === 'whole' ? rows('sm_social_days', later('day', 10)) : null]); return { accounts, posts, days, state: state[0] || null, part: !!since };
      },
      card: async (post, cid, not) => { const { error } = await sb.rpc('sm_social_card', { p_post: post, p_cid: cid, p_not: not }); if (error) throw error; },
      ask: async (action, o = {}) => { const { data: d, error } = await sb.functions.invoke('social', { body: { action, ...o } }); if (!error) return d; const said = error.context && error.context.json ? await error.context.json().catch(() => null) : null; return { ok: false, error: (said && said.error) || 'No answer. Check the internet and try again.' }; },
    };
  };
  const asked = async (a, o) => { let r; try { r = await src.ask(a, o); } catch (e) { r = null; } return r || { ok: false, error: 'No answer. Check the internet and try again.' }; };
  const openTasks = () => liveTasks().filter(t => t.stage === 'post');
  const plus = (old, now) => { const m = new Map(old.map(x => [x.id, x])); now.forEach(x => m.set(x.id, x)); return [...m.values()]; };
  function keep(d) {
    const of = new Map(d.accounts.map(a => [a.id, a])), posts = (d.part ? plus(data.posts, d.posts) : d.posts).filter(p => of.has(p.account)).map(p => ({ ...p, brand: of.get(p.account).brand, platform: of.get(p.account).platform })), days = !d.days ? data.days : d.part ? plus(data.days, d.days) : d.days;
    data = { accounts: d.accounts, state: d.state, posts, days }; byAccount = new Map(d.accounts.map(a => [a.id, []])); days.forEach(x => { const l = byAccount.get(x.account); if (l) l.push(x); }); version++; think();
  }
  /* Worked out anew only when a card or a post changed. */
  function think() {
    if (!on) return; const links = version + ' ' + data.posts.map(p => p.cid + p.nots.length).join(), cards = liveTasks().filter(t => t.stage === 'post').map(t => [t.cid, t.brand, t.item, t.format, t.title, t.date, t.doneAt].join()).join('|');
    if (links !== joined) { joined = links; merged = IR.merge(data.posts); } if (links + cards !== seen) { seen = links + cards; guess = IR.suggest(data.posts, liveTasks()); }
  }
  async function load(now) {
    if (!src || (!now && Date.now() - at < 3e5)) return; if (busy) return busy; at = Date.now(); const t = turns; let old = false;
    /* What was asked for before somebody linked a post knows nothing of it: then it is asked for again. */
    busy = (async () => {
      const all = whole || ui.view === 'insights', since = all === whole && last ? last : '', from = new Date(Date.now() - 12e4).toISOString();
      try { const d = await src.read(all ? 'whole' : 'near', since); on = true; failed = 0; if (t === turns && !writing) { whole = all; last = from; keep(d); } else old = true; }
      /* A database without it, or no connection: what is there stays, and this page tries again by itself after half a minute, never at once. */
      catch (e) { failed = Date.now(); if (ui.view === 'insights' && on) { clearTimeout(retry); retry = setTimeout(() => { if (failed && ui.view === 'insights') load(true); }, 3e4); } }
      busy = null; if (old && !writing) return load(true); if (old) at = 0; renderSoon(); redraw();
    })(); return busy;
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
  /* preset: a ready-made answer, or 'own' for the days in own0; cmp0: the stretch to hold them against when it was chosen by hand. cur: the account that is looked at, or 'all'
     of the project. metric and part: what the line shows. order: how the list of projects is sorted. */
  let preset = 'last-30', own0 = null, cmp0 = null, cur = 'all', metric = 'views', part = 'all', rank = 'organic', kind = 'all', loose = false, more = false, order = '';
  const span = () => { const p = preset === 'own' ? own0 : IR.presets(Date.now()).find(x => x.v === preset && !x.none) || IR.lastDays(30, Date.now()); return IR.span({ from: p.from, to: p.to, was: cmp0 }, Date.now()); };
  const dmy = d => dm(d) + (Lang.zh ? '' : ' ' + d.slice(0, 4)), long = d => Lang.zh ? d.slice(0, 4) + '年' + dm(d) : dmy(d);
  /* The ready-made answers in words. */
  const PRESET = { 'this-week': _t('This week'), 'last-week': _t('Last week'), 'this-month': _t('This month'), 'last-month': _t('Last month'), 'last-6m': _t('Last 6 months'), 'this-year': _t('This year'), 'last-year': _t('Last year'), 'last-30': _t('Last 30 days'), 'last-90': _t('Last 90 days') };
  function when0(b) {
    const s = span(), l = IR.presets(Date.now()).map(p => ({ ...p, l: PRESET[p.v] }));
    RangePick.open({ from: s.from, to: s.to, was: cmp0, last: IR.lastDays(1, Date.now()).to, before: IR.before, presets: l, others: l.filter(p => ['last-week', 'last-month', 'last-6m', 'last-year'].includes(p.v)), apply: (from, to, was, p) => { preset = p || 'own'; own0 = { from, to }; cmp0 = was; more = false; render(true); } }, b);
  }

  /* ---------- the page ---------- */
  /* The project that is looked at; '' means all of them, side by side. */
  const project = () => ui.brand !== 'all' ? ui.brand : brandsNow().length === 1 ? brandsNow()[0].id : '', accountsOf = b => data.accounts.filter(a => a.brand === b).sort((x, y) => x.id < y.id ? 1 : -1), idsOf = l => l.map(a => a.id);
  /* When the numbers on this page were read. An account that is behind says so itself. */
  const newest = l => l.map(a => a.read_at || (a.listed_at && a.tried_at) || '').sort().pop() || '';
  function when(l) { const s = newest(l); if (!s) return _t('Not read yet'); const m = Math.max(0, Math.round((Date.now() - Date.parse(s)) / 6e4)); return m < 2 ? _t('Updated just now') : m < 60 ? _t`Updated ${m} min ago` : m < 2880 ? _t`Updated ${Math.round(m / 60)} h ago` : _t`Updated ${dayShort(IR.dayOf(s))}`; }
  const group = (name, k, items, now) => `<span class="seg" role="group" aria-label="${name}"><i class="thumb" data-live></i>${items.map(([v, t]) => `<button type="button" data-in="${k}" data-v="${v}" aria-pressed="${now === v}" class="${now === v ? 'on' : ''}">${t}</button>`).join('')}</span>`;
  const DOWN = pic('<path d="M4 6.2l4 4 4-4"/>'), CAL = pic('<rect x="2.4" y="3.4" width="11.2" height="10.2" rx="2.6"/><path d="M2.4 6.8h11.2M5.4 2v2.4M10.6 2v2.4"/>');
  /* The toolbar of this page: which project, and which days. Both are lists that grow with the team: one button each, however many there are. */
  function barHtml(b) {
    const s = span();
    return `<div class="in-tb"><span class="in-wy">${b && brandsNow().length > 1 ? `<button type="button" class="in-up" data-in="brand" data-v="all" aria-label="${_t('Back to all projects')}">${pic('<path d="M10 3L5 8l5 5"/>')}<span>${_t('All projects')}</span></button>` : ''}<button type="button" class="in-pj" data-in="project" aria-haspopup="listbox" aria-label="${_t`Project: ${esc(b ? b.name : _t('All projects'))}`}">${b ? logoHtml(b) : ''}<b>${esc(b ? b.name : _t('All projects'))}</b>${DOWN}</button></span>${data.accounts.length ? `<button type="button" class="btn in-wh" data-in="when" aria-haspopup="dialog" aria-expanded="${RangePick.isOpen()}">${CAL}<span><b>${RangePick.label(s.from, s.to)}</b><i>${_t('vs.')} ${RangePick.label(s.was[0], s.was[s.was.length - 1])}</i></span></button>` : ''}</div>`;
  }
  function projects(b) { openMenu(b, [{ v: 'all', l: _t('All projects'), keep: true }, ...brandsNow().map(x => ({ v: x.id, l: x.name, ic: logoHtml(x), hint: accountsOf(x.id).length ? '' : _t('No account') }))], { tall: true, ...(brandsNow().length > 6 ? { find: _t('Search a project'), lost: _t('No project by that name') } : {}), pick: v => { ui.brand = v; cur = 'all'; more = false; render(true); } }); }
  /* What is to be said about an account that is connected: its note, that it is behind, or that it is being read for the first time. */
  function saidOf(a, m, last, name = '') {
    const say = (t, x = '') => `<p class="in-w" role="status">${name ? `<b>${esc(name)}</b> ` : ''}${t}${x}</p>`;
    if (a.state === 'again') return say(_t('Meta does not let Schedule in any more. The numbers stand still.'), isAdmin ? ` <button type="button" class="link" data-in="connect" data-v="${esc(a.brand)}">${_t('Connect again')}</button>` : ''); if (a.state === 'off') return say(a.read_at ? _t`Not connected any more. Last read on ${dayShort(IR.dayOf(a.read_at))}.` : _t('Not connected any more.'));
    const l = []; if (a.note) l.push(_t(a.note)); if (a.read_at) { if (Date.parse(last) - Date.parse(a.read_at) > 432e5) l.push(_t`Last read on ${dayShort(IR.dayOf(a.read_at))}.`); if (m.days && m.days + 2 < m.of) l.push(_t`${m.days} of ${m.of} days read.`); else if (!m.days && !a.note) l.push(_t('No totals for these days.')); if ((a.totals || {}).more) l.push(_t('Older days are still being read.')); }
    else if (!a.note) l.push(a.tried_at && !(data.state && data.state.running_since) ? _t('Not everything is read yet. It goes on by itself.') : _t('Reading the numbers. This takes a minute or two.')); return l.length ? say(l.map(esc).join(' ')) : '';
  }

  /* ---------- all projects, side by side ---------- */
  function projectsHtml(s) {
    const l = brandsNow().map(b => { const a = accountsOf(b.id), m = k => IR.measure(idsOf(a), k, s, byAccount); return { b, a, followers: a.length ? IR.measure(idsOf(a), 'followers', s, byAccount) : { total: null }, posts: { total: a.length ? merged.filter(p => p.brand === b.id && !p.gone && IR.inside(p, s)).length : null }, organic: m('organic'), all: m('all'), acts: m('interactions') }; });
    const cols = [['followers', _t('Followers')], ['posts', _t('Posts')], ['organic', _t('Organic views')], ['all', _t('All views')], ['acts', _t('Interactions')]]; if (order) l.sort((x, y) => (x[order].total === null) - (y[order].total === null) || y[order].total - x[order].total);
    return `<section class="card in-pr" data-key="in:projects"><table><thead><tr><th scope="col">${_t('Project')}</th>${cols.map(([k, t]) => `<th scope="col" aria-sort="${order === k ? 'descending' : 'none'}"><button type="button" data-in="order" data-v="${k}" class="${order === k ? 'on' : ''}">${t}${order === k ? DOWN : ''}</button></th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr data-key="pj:${esc(x.b.id)}"><th scope="row"><button type="button" data-in="brand" data-v="${esc(x.b.id)}">${logoHtml(x.b)}<span class="two"><b>${esc(x.b.name)}</b><span class="in-ms">${x.a.length ? x.a.map(a => mark(a.platform)).join('') : `<small>${_t('No account yet')}</small>`}${x.a.some(a => a.state === 'again' || a.note) ? `<i class="in-dot" role="img" aria-label="${_t('Needs a look')}" title="${_t('Needs a look')}"></i>` : ''}</span></span></button></th>${cols.map(([k, t]) => `<td data-l="${t}"><b title="${full(x[k].total)}">${said(x[k].total)}</b>${k === 'followers' ? x[k].gained ? `<span class="in-d${x[k].gained > 0 ? ' up' : ' down'}">${x[k].gained > 0 ? '+' : ''}${full(x[k].gained)}</span>` : '' : delta(x[k].change, k === 'all')}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
  }

  /* ---------- one project ---------- */
  /* Everything the accounts of the project brought, all days that Meta tells of. Each platform counts only what was seen on it, so they can be added up. */
  function lifeHtml(accounts) {
    const l = accounts.map(a => ({ a, ...IR.life(a, data.posts, byAccount) })), sum = k => { const v = l.map(x => x[k]).filter(x => x !== null); return v.length ? v.reduce((t, x) => t + x, 0) : null; }, since = l.map(x => x.since).filter(Boolean).sort()[0], all = sum('all'), organic = l.some(x => x.all !== null && x.organic === null) ? null : sum('organic'), blank = l.filter(x => x.all === null && x.a.state === 'ok').map(x => NAMES[x.a.platform] + ' ' + short(x.a));
    const stat = (k, t, extra = '') => `<div><span class="in-lt">${t}</span><b class="in-big" title="${full(sum(k))}">${sum(k) !== null && sum(k) < 1e5 ? full(sum(k)) : said(sum(k))}</b>${extra}${l.length > 1 ? `<span class="in-lp">${l.slice(0, 4).map(x => `<span title="${esc(NAMES[x.a.platform])}: ${full(x[k])}">${mark(x.a.platform)}<span class="sr">${NAMES[x.a.platform]}</span>${said(x[k])}</span>`).join('')}${l.length > 4 ? `<span>${_t`and ${l.length - 4} more`}</span>` : ''}</span>` : ''}</div>`;
    return `<section class="card in-li" data-key="in:life"><header><h3>${_t('All time')}</h3></header><div class="in-l4">${stat('followers', _t('Followers'))}${stat('posts', _t('Posts'))}${stat('all', _t('Views¦number'), split({ total: all, organic, paid: organic === null || all === null ? null : Math.max(0, all - organic) }))}${stat('acts', _t('Interactions'))}</div>${since ? `<p class="in-h1">${accounts.some(a => (a.totals || {}).more) ? _t`Views and interactions since ${long(since)}, ads included. Older days are still being read, so this goes on growing for some hours.` : _t`Views and interactions since ${long(since)}, ads included. Meta tells nothing of the time before two years ago; from here on it goes on adding up.`}${blank.length ? ' ' + _t`Without ${esc(blank.join(', '))}: Meta does not give it there.` : ''}</p>` : ''}</section>`;
  }
  const TABS = () => [['views', _t('Views¦number'), 'all', _t('How often it was shown or played. Paid also counts ads that are not posts of the account, so the posts below add up to less.')], ['reach', _t('Viewers'), 'reach', _t('People, each counted once.')], ['interactions', _t('Interactions'), 'interactions', _t('Likes, comments, shares, saves and what else people did. By day Facebook only tells the likes and other reactions.')], ['watched', _t('Watch time'), 'watched', _t('How long the videos were played, all together.')], ['followers', _t('Followers'), 'followers', _t('How many there were on each day.')]];
  const cutTo = (t, n) => { const l = Array.from(t); return l.length > n ? l.slice(0, n - 1).join('').trimEnd() + '…' : t; };
  function summary(o, all, paid, best) {
    const l = []; if (o.change !== null) l.push(o.change > 0 ? _t`Organic views are up ${o.change}%.` : o.change < 0 ? _t`Organic views are down ${-o.change}%.` : _t('Organic views are as before.')); if (paid.total && all.total) l.push(_t`${Math.round(paid.total / all.total * 1000) / 10}% of all views came from ads.`); if (best && IR.views(best.numbers).organic !== null) l.push(_t`Most organic views: “${cutTo(nameFor(best), 40)}”.`); return l.length ? `<p class="in-sum">${esc(l.join(Lang.zh ? '' : ' '))}</p>` : '';
  }
  const short = a => a.handle ? '@' + a.handle : a.name;
  /* The accounts of this project. More than fit on one line go on beside it. */
  const tabsHtml = accounts => accounts.length < 2 ? `<h3 class="in-one">${mark(accounts[0].platform)}${esc(short(accounts[0]))}</h3>` : `<div class="in-acs" role="group" aria-label="${_t('Account')}"><button type="button" data-in="account" data-v="all" class="${cur === 'all' ? 'on' : ''}" aria-pressed="${cur === 'all'}">${_t('All accounts')}</button>${accounts.map(a => `<button type="button" data-in="account" data-v="${esc(a.id)}" class="${cur === a.id ? 'on' : ''}" aria-pressed="${cur === a.id}" title="${NAMES[a.platform]}">${mark(a.platform)}<span class="sr">${NAMES[a.platform]}</span>${esc(short(a))}${a.state === 'ok' && !a.note ? '' : `<i class="in-dot" role="img" aria-label="${_t('Needs a look')}"></i>`}</button>`).join('')}</div>`;
  function overviewHtml(accounts, l, s, posts, last) {
    const ids = idsOf(l), m = k => IR.measure(ids, k, s, byAccount), all = m('all'), organic = m('organic'), paid = m('paid'), tabs = TABS().map(t => [...t, m(t[2])]).filter(t => t[0] === 'views' || (t[4].days > 0 && (t[0] !== 'reach' || l.length < 2))); if (!tabs.some(t => t[0] === metric)) metric = 'views';
    const t = tabs.find(x => x[0] === metric), key = metric === 'views' ? part : t[2], v = metric === 'views' ? { all, organic, paid }[part] : t[4], num = metric === 'watched' ? IR.length : said, on = new Map(); posts.forEach(p => { const day = IR.metaDay(Date.parse(p.posted_at)), d = day < s.from ? s.from : day; on.set(d, [...(on.get(d) || []), nameFor(p)]); });
    const names = { all: _t('All views'), organic: _t('Organic views'), paid: _t('Paid views') }, side = ([k, x, sub]) => `<button type="button" class="in-pt ${k}${part === k ? ' on' : ''}" data-in="part" data-v="${k}" aria-pressed="${part === k}"><small>${names[k]}</small><b>${x.total === null ? '—' : full(x.total)}</b>${delta(x.change, k !== 'organic')}${sub ? `<small>${sub}</small>` : ''}</button>`;
    const hint = metric === 'reach' && t[4].counted === 28 && s.days.length > 28 ? _t('People, each counted once. Meta counts them over 28 days at most, so this is the last 28 of these days.') : metric === 'reach' && ![7, 28].includes(s.days.length) ? _t('People, each counted once. Meta counts them over 7 or 28 days only, so here only the line of each day is shown.') : t[3], share = paid.total !== null && all.total ? _t`${Math.round(paid.total / all.total * 1000) / 10}% of all` : '', gone = t[4].without.map(id => data.accounts.find(a => a.id === id)).filter(Boolean).map(a => NAMES[a.platform] + ' ' + short(a));
    const notes = [hint, metric === 'views' && all.mixed ? _t('On Instagram Meta counts plays on Facebook of shared Reels in the total, so paid can be a little too high.') : '', gone.length ? _t`Without ${esc(gone.join(', '))}: Meta does not give it there.` : '', metric === 'followers' && l.length > 1 ? _t('Somebody who follows several accounts is counted on each.') : ''].filter(Boolean).join(' ');
    return `<section class="card in-o1" data-key="in:over"><header>${tabsHtml(accounts)}${l.length === 1 && web(l[0].url) ? `<a class="round in-o" href="${web(l[0].url)}" target="_blank" rel="noopener" aria-label="${_t`Open ${esc(l[0].name)}`}">${OUT}</a>` : ''}</header>${l.map(a => { const x = IR.measure(a.id, 'all', s, byAccount); return saidOf(a, x.days ? x : IR.measure(a.id, 'organic', s, byAccount), last, l.length > 1 ? short(a) : ''); }).join('')}${summary(organic, all, paid, IR.sorted(posts.filter(p => !p.gone), 'organic')[0])}
      <div class="in-ts" role="group" aria-label="${_t('What the line shows')}">${tabs.map(([k, n, , , x]) => `<button type="button" data-in="metric" data-v="${k}" aria-pressed="${metric === k}" class="${metric === k ? 'on' : ''}"><small>${n}</small><b title="${full(x.total)}">${k === 'watched' ? IR.length(x.total) : said(x.total)}</b>${k === 'followers' ? x.gained ? `<span class="in-d${x.gained > 0 ? ' up' : ' down'}">${x.gained > 0 ? '+' : ''}${full(x.gained)}</span>` : '' : delta(x.change, k === 'views')}</button>`).join('')}</div>
      <div class="in-g${metric === 'views' ? ' two' : ''}">${window.InsightsChart.html({ days: s.days, was: s.was, line: v.line, before: v.before, look: key === 'organic' ? 'organic' : key === 'paid' ? 'paid' : 'plain', show: num, name: metric === 'views' ? names[part] : t[1], day: dm, posts: on })}${metric === 'views' ? `<div class="in-pts" role="group" aria-label="${_t('Organic or paid')}">${[['all', all], ['organic', organic], ['paid', paid, share]].map(side).join('')}</div>` : ''}</div><p class="in-h1">${notes}</p></section>`;
  }
  const marks = p => (p.parts || [p]).map(q => mark(q.platform)).join('');
  const usually = p => p.parts && p.parts.length > 1 ? IR.usual(p, merged, Date.now()) : IR.usual(p.parts ? p.parts[0] : p, data.posts, Date.now());
  const usualHtml = p => { const u = usually(p); return u === null ? '' : `<span class="in-u${u >= 1.5 ? ' hi' : ''}" title="${_t('Organic views against the usual post of this format')}">${_t`${u < .1 ? '<0.1' : Math.round(u * 10) / 10}× usual`}</span>`; };
  function bestHtml(posts) {
    const use = rank === 'organic' && !posts.some(p => IR.views(p.numbers).organic !== null) ? 'views' : rank, of = { organic: p => IR.views(p.numbers).organic, views: p => IR.views(p.numbers).total, acts: p => IR.acts(p.numbers) }[use], l = IR.sorted(posts.filter(p => !p.gone && of(p) !== null), use).slice(0, 5), word = { organic: _t('organic views'), views: _t('views'), acts: _t('interactions') }[use]; if (!posts.some(p => !p.gone && (IR.views(p.numbers).total !== null || IR.acts(p.numbers) !== null))) return '';
    return `<section class="card in-b" data-key="in:best"><header><h3>${_t('Best posts')}</h3><span class="in-f">${group(_t('Best by'), 'rank', [['organic', _t('Organic')], ['views', _t('All views')], ['acts', _t('Interactions')]], use)}</span></header><div class="in-bs">${!l.length ? `<p class="in-0">${_t('No numbers yet.')}</p>` : l.map((p, i) => `<button type="button" data-key="be:${esc(p.id)}" data-in="post" data-v="${esc(p.id)}">${thumb(p, ' big')}<span class="in-no" aria-hidden="true">${i + 1}</span><b title="${full(of(p))}">${said(of(p))}</b> <small>${word}</small><span class="in-bn">${esc(nameFor(p))}</span><small>${dm(IR.dayOf(p.posted_at))} · ${KINDS[p.kind]}</small>${usualHtml(p)}</button>`).join('')}</div></section>`;
  }
  function formatsHtml(posts) {
    const l = IR.formats(posts.filter(p => !p.gone)), top = Math.max(...l.map(f => f.organic || 0), 1); if (l.length < 2 || !l.some(f => f.organic !== null)) return '';
    return `<section class="card in-fm" data-key="in:format"><header><h3>${_t('By format')}</h3></header><p class="in-s">${_t('What a usual post of each brought')}</p>${[...l].sort((a, b) => (b.organic || 0) - (a.organic || 0)).map(f => `<div data-key="fo:${f.kind}"><span class="in-fh"><b>${KINDS[f.kind]}</b><small>${_t`${f.posts} posts`}</small></span><span class="in-fb" aria-hidden="true"><i style="width:${Math.max(1, (f.organic || 0) / top * 100)}%"></i></span><span class="in-s"><span><b>${said(f.organic)}</b> ${_t('organic views')}</span><span><b>${said(f.acts)}</b> ${_t('interactions')}</span></span></div>`).join('')}</section>`;
  }
  function linkHtml(p, big) {
    const parts = p.parts || [p], t = cardOf(p.cid), g = !t && parts.map(q => cardOf(guess.get(q.id))).find(Boolean), id = esc((g && parts.find(q => guess.get(q.id) === g.cid) || parts.find(q => q.cid === p.cid) || p).id);
    if (t) return `<span class="in-k"><span class="tg in-on">${_t('Linked')}</span><button type="button" class="link" data-in="open" data-v="${id}">${_t('Open card')}</button>${canWrite && big ? `<button type="button" class="link" data-in="off" data-v="${id}">${_t('Unlink')}</button>` : ''}</span>`;
    if (!canWrite) return `<span class="in-k"><span class="tg">${_t('No card')}</span></span>`;
    return g ? `<span class="in-k ask"><span>${_t`Is this “${esc(nameOf(g))}”?`}</span><button type="button" class="addb" data-in="yes" data-v="${id}">${_t('Link')}</button><button type="button" class="link" data-in="no" data-v="${id}">${_t('Not this')}</button></span>` : `<span class="in-k"><span class="tg">${_t('No card')}</span><button type="button" class="link" data-in="pick" data-v="${id}">${_t('Choose a card')}</button></span>`;
  }
  function postHtml(p) {
    const v = IR.views(p.numbers), n = p.numbers, cell = (l, x, show = said) => `<span class="in-n"><b title="${show === said ? full(x) : ''}">${show(x === undefined ? null : x)}</b><small>${l}</small></span>`;
    return `<li class="in-r" data-key="po:${esc(p.id)}"><button type="button" class="in-pic" data-in="post" data-v="${esc(p.id)}" tabindex="-1" aria-hidden="true">${thumb(p)}</button><div class="in-t"><button type="button" class="in-name" data-in="post" data-v="${esc(p.id)}">${esc(nameFor(p))}</button>
      <small>${dayShort(IR.dayOf(p.posted_at))} · ${KINDS[p.kind]}${cur === 'all' ? ` <span class="in-ms">${marks(p)}<span class="sr">${(p.parts || [p]).map(q => NAMES[q.platform]).join(', ')}</span></span>` : ''}${p.gone ? ` · <span class="late">${_t`Deleted on ${NAMES[p.platform]}`}</span>` : ''}</small>${linkHtml(p)}</div>
      <div class="in-x"><span class="in-vw"><b title="${full(v.total)}">${said(v.total)}</b> <small>${_t('Views¦number')}</small>${usualHtml(p)}</span>${split(v)}${missingHtml(p)}</div><div class="in-ns">${cell(_t('Interactions'), IR.acts(n))}${cell(_t('Likes'), n.likes)}${cell(_t('Comments'), n.comments)}${cell(_t('Shares'), n.shares)}</div></li>`;
  }
  const missingHtml = p => (p.missing || []).length ? `<span class="in-s">${_t`Without ${p.missing.map(x => NAMES[x]).join(', ')}`}</span>` : '';
  const chosen = posts => IR.sorted(posts.filter(p => (kind === 'all' || p.kind === kind) && (!loose || (!cardOf(p.cid) && !p.gone))), sort);
  function listHtml(posts) {
    const kinds = ['reel', 'single', 'carousel', 'video'].filter(k => k !== 'video' || posts.some(p => p.kind === k)); if (!kinds.includes(kind)) kind = 'all'; const l = chosen(posts), open = posts.filter(p => !cardOf(p.cid) && !p.gone).length, show = more ? l : l.slice(0, 10);
    return `<section class="card in-ps" data-key="in:posts"><header><h3>${_t('Posts of these days')}</h3><span class="in-s">${posts.length}</span><span class="in-f"><select id="inSort" aria-label="${_t('Sort')}">${[['date', _t('Newest first')], ['organic', _t('Most organic views')], ['views', _t('Most views')], ['acts', _t('Most interactions')], ['watch', _t('Watched longest')]].map(([k, t]) => `<option value="${k}"${k === sort ? ' selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="btn sm" data-in="export"${l.length ? '' : ' disabled'}>${_t('Export')}</button></span>
      <div class="in-kd" role="group" aria-label="${_t('Show only')}">${['all', ...kinds].map(k => `<button type="button" data-in="kind" data-v="${k}" class="${kind === k ? 'on' : ''}" aria-pressed="${kind === k}">${k === 'all' ? _t('All formats') : KINDS[k]}<small>${k === 'all' ? posts.length : posts.filter(p => p.kind === k).length}</small></button>`).join('')}${open || loose ? `<i class="in-dv" aria-hidden="true"></i><button type="button" class="in-l${loose ? ' on' : ''}" data-in="loose" aria-pressed="${loose}">${_t('Without a card')}<small>${open}</small></button>` : ''}</div></header>
      ${l.length ? `<ul>${show.map(postHtml).join('')}</ul>${l.length > show.length ? `<button type="button" class="in-more" data-in="more">${_t`Show all ${l.length}`}</button>` : ''}` : `<p class="in-0">${!posts.length ? _t('Nothing was posted in these days.') : loose && !open ? _t('Every post has its card.') : _t('No post like that in these days.')}</p>`}<p class="in-h1">${_t('A post shows everything since it went out, not only these days. Stories are not counted.')}</p></section>`;
  }
  const postsOf = (l, s) => (l.length > 1 ? merged.filter(p => p.brand === l[0].brand) : data.posts.filter(p => p.account === l[0].id)).filter(p => IR.inside(p, s));
  /* The accounts that are looked at: one, or all of the project. */
  const looked = accounts => { if (accounts.length < 2) return accounts; const a = accounts.find(x => x.id === cur); if (!a) cur = 'all'; return a ? [a] : accounts; };
  function view() {
    if (!whole && on && !busy && !failed) load(true); else load(); think(); const s = span(), id = project(), b = id ? state.settings.brands.find(x => x.id === id) : null, accounts = id ? accountsOf(id) : data.accounts;
    const v = { title: _t('Insights'), hint: accounts.length ? _t`${when(accounts)}. Meta needs up to two days to count.` : '', extra: barHtml(b) };
    if (!accounts.length) { v.html = emptyHtml(data.accounts.length ? _t('No account for this project yet') : _t('See how your posts did'), isAdmin ? _t('Connect the Facebook Page and the Instagram account of a project. Schedule only looks, it never posts.') : _t('An admin connects the accounts first.'), isAdmin ? `<br><button type="button" class="btn ink" data-in="connect" data-v="${esc(id)}">${_t('Connect accounts')}</button>` : ''); return v; }
    if (!whole) { v.hint = ''; v.html = `<div class="ins" data-key="v:wait"><section class="card in-wt" role="status"><p>${failed ? _t('The numbers could not be read. It tries again by itself.') : _t('Getting the numbers…')}</p>${failed ? `<button type="button" class="btn" data-in="again">${_t('Try again')}</button>` : ''}</section></div>`; return v; }
    if (!id) { v.html = `<div class="ins" data-key="v:ins">${projectsHtml(s)}</div>`; return v; }
    const l = looked(accounts), posts = postsOf(l, s), f = formatsHtml(posts), best = bestHtml(posts); v.html = `<div class="ins" data-key="v:ins">${lifeHtml(accounts)}${overviewHtml(accounts, l, s, posts, newest(accounts))}${best ? `<div class="in-2${f ? ' two' : ''}">${best}${f}</div>` : ''}${listHtml(posts)}</div>`; return v;
  }
  const bar = () => isAdmin && data.accounts.length ? `<button type="button" class="btn sm" data-in="window">${_t('Accounts')}</button>` : '';
  /* The list as it is on the page, for a spreadsheet. */
  function rowsOf(l) { return [[_t('Date'), _t('Account'), _t('Platform'), _t('Format'), _t('Card'), _t('Caption'), _t('All views'), _t('Organic views'), _t('Paid views'), _t('Viewers'), _t('Interactions'), _t('Likes'), _t('Comments'), _t('Shares'), _t('Saves'), _t('Clicks'), _t('Seconds watched'), _t('Address')], ...l.map(p => { const v = IR.views(p.numbers), n = p.numbers, t = cardOf(p.cid), parts = p.parts || [p]; return [IR.dayOf(p.posted_at), parts.map(q => { const a = data.accounts.find(x => x.id === q.account) || { name: '' }; return a.handle || a.name; }).join(' + '), parts.map(q => NAMES[q.platform]).join(' + '), KINDS[p.kind], t ? nameOf(t) : '', p.text, v.total, v.organic, v.paid, n.reach, IR.acts(n), n.likes, n.comments, n.shares, n.saves, n.clicks, n.watch, p.url]; })]; }
  function exported() { const s = span(), b = brandOf(project()), l = looked(accountsOf(project())); if (!l.length) return; const u = URL.createObjectURL(new Blob([IR.csv(rowsOf(chosen(postsOf(l, s))))], { type: 'text/csv;charset=utf-8' })), a = Object.assign(document.createElement('a'), { href: u, download: `${b.name.replace(/[^\p{L}\p{N}.-]+/gu, '-')}${l.length > 1 ? '' : ' ' + NAMES[l[0].platform]} ${s.from} ${s.to}.csv` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }

  /* ---------- one post ---------- */
  /* All that is the same content as this post, itself among them. */
  const partsOf = id => { const g = merged.find(m => m.parts.some(q => q.id === id)); return g ? g.parts : [post(id)].filter(Boolean); };
  function detailHtml(one) {
    const parts = partsOf(one.id), p = parts.length > 1 && !win.solo ? merged.find(m => m.parts === parts) : one, v = IR.views(p.numbers), n = p.numbers, u = usually(p), young = Date.now() - Date.parse(p.posted_at) < 2592e5, cell = (l, x, show = full) => x === null || x === undefined ? '' : `<div><dt>${l}</dt><dd>${show(x)}</dd></div>`;
    return `<div class="in-de"><div class="in-dt">${thumb(p, ' big')}<div><p class="in-s">${KINDS[p.kind]} · ${dayShort(IR.dayOf(p.posted_at))}${p.gone ? ` · <span class="late">${_t`Deleted on ${NAMES[p.platform]}`}</span>` : ''}</p><p class="in-cp" tabindex="0">${esc(p.text) || _t('Without words')}</p>${parts.filter(q => web(q.url) && !q.gone).map(q => `<a class="btn sm" href="${web(q.url)}" target="_blank" rel="noopener">${_t`Open on ${NAMES[q.platform]}`}</a>`).join(' ')}</div></div>
      <div class="grp"><div class="gr in-kr"><span class="gl">${_t('Card')}</span>${linkHtml(p, true)}</div></div>
      ${parts.length > 1 ? `<div class="in-acs in-ds" role="group" aria-label="${_t('Platform')}"><button type="button" data-in="whole" data-v="${esc(one.id)}" class="${win.solo ? '' : 'on'}" aria-pressed="${!win.solo}">${_t('Together')}</button>${parts.map(q => `<button type="button" data-in="solo" data-v="${esc(q.id)}" class="${win.solo && q.id === one.id ? 'on' : ''}" aria-pressed="${!!win.solo && q.id === one.id}">${mark(q.platform)}${NAMES[q.platform]}</button>`).join('')}</div>` : ''}
      <div class="in-v"><b>${v.total === null ? '—' : full(v.total)}</b><span>${_t('Views¦number')}${p === one ? ' · ' + NAMES[p.platform] : ''}</span></div>${split(v)}${missingHtml(p)}<p class="in-h1">${n.mixed ? _t('On Instagram Meta counts plays on Facebook of shared Reels in the total, so paid can be a little too high.') + ' ' : ''}${u !== null ? u >= 1 ? _t`${Math.round(u * 10) / 10} times the organic views of a usual ${KINDS[p.kind]} here.` : _t`${Math.round(u * 100)}% of the organic views of a usual ${KINDS[p.kind]} here.` : young ? _t('Still new. It is compared after three days.') : _t('Not enough posts of this format to compare with yet.')}</p>
      <dl class="in-dl">${cell(_t('Viewers'), n.reach)}${cell(_t('Interactions'), IR.acts(n))}${cell(_t('Likes'), n.likes)}${cell(_t('Comments'), n.comments)}${cell(_t('Shares'), n.shares)}${cell(_t('Saves'), n.saves)}${cell(_t('Clicks'), n.clicks)}${cell(_t('Watched on average'), n.watch, IR.length)}${cell(_t('Watched all together'), n.watched, IR.length)}</dl></div>`;
  }
  function openPost(id, from, solo = false) { if (!post(id)) return; const was = $(OV).classList.contains('show'); win = { post: id, solo, brand: '', list: null }; draw(); if (!was) openOv(OV, from); else body.scrollTop = 0; }

  /* ---------- a post and its card ---------- */
  /* The same content on several platforms is one answer. On a card each post stands for itself. */
  const both = (id, b) => b && b.closest && b.closest('#taskOv') ? [id] : partsOf(id).map(p => p.id);
  async function link(ids, cid, not = '', quiet = false) {
    if (!canWrite) return; const l = [].concat(ids).map(post).filter(Boolean).map(p => ({ p, was: { cid: p.cid, nots: p.nots } })), show = () => { think(); render(true); redraw(); }; if (!l.length) return; l.forEach(({ p }) => Object.assign(p, { cid, nots: not ? [...p.nots, not] : p.nots.filter(x => x !== cid) })); show();
    turns++; writing++; let bad = 0; const mine = line = line.then(async () => { for (const x of l) try { await src.card(x.p.id, cid, not); } catch (e) { Object.assign(post(x.p.id) || x.p, x.was); bad++; } }); await mine; turns++; writing--; if (!at) load(true); if (bad) { show(); toast(_t('Not saved. Check the internet and try again.'), 4500); return; }
    const undo = { label: _t('Undo'), run: async () => { const back = new Map(); l.forEach(x => back.set(x.was.cid, [...(back.get(x.was.cid) || []), x.p.id])); for (const [c, one] of back) await link(one, c, '', true); } }; if (quiet) return; if (cid) toast(l.length > 1 ? _t('Linked to the card, both posts.') : _t('Linked to the card.'), 4000, undo); else if (!not) toast(_t('Not linked any more.'), 4000, undo);
  }
  function pick(b, p) {
    const at = Date.parse(p.posted_at), l = [...new Map(openTasks().filter(t => t.brand === p.brand && t.title).map(t => [t.cid, t])).values()].sort((a, c) => Math.abs(Date.parse(a.date || a.month + '-15') - at) - Math.abs(Date.parse(c.date || c.month + '-15') - at)).slice(0, 60);
    openMenu(b, l.map(t => ({ v: t.cid, l: nameOf(t), hint: t.date ? dayShort(t.date) : monthShort(t.month) })), { tall: true, find: _t('Search a card'), none: _t('This project has no cards yet'), pick: cid => link(both(p.id), cid) });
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
    Motion.morph(body, (!known ? `<p class="gf first">${_t('Could not ask whether Meta is set up. Check the internet and open this again.')}</p>` : ready ? '' : `<p class="gf first">${_t('Meta is not set up for Schedule yet. The keys of the app are missing.')}</p>`) + [...brandsNow().sort((a, b) => (b.id === ui.brand) - (a.id === ui.brand)), ...state.settings.brands.filter(b => b.off && live.some(a => a.brand === b.id)), ...[...new Set(live.map(a => a.brand))].filter(b => !state.settings.brands.some(x => x.id === b)).map(b => ({ id: b, name: _t('Removed project'), off: true, gone: true }))].map(b => `<h4 class="gh in-h">${b.gone ? '' : logoHtml(b)}${esc(b.name)}${b.off && !b.gone ? ` <small>${_t('Inactive, so not read for now')}</small>` : ''}</h4><div class="grp" data-key="ib:${esc(b.id)}">${live.filter(a => a.brand === b.id).map(a => `<div class="gr in-e" data-key="iw:${esc(a.id)}">${mark(a.platform)}<span class="two"><span>${esc(a.name)}</span><small${a.state === 'again' ? ' class="late"' : ''}>${a.state === 'again' ? _t('Has to be connected again') : NAMES[a.platform] + (a.handle ? ' · @' + esc(a.handle) : '')}</small></span><button type="button" class="link" data-in="cut" data-v="${esc(a.id)}" aria-label="${_t`Disconnect ${esc(a.name)}`}">${_t('Disconnect')}</button></div>`).join('')}${b.off ? '' : `<button type="button" class="gr act" data-in="connect" data-v="${esc(b.id)}"${ready ? '' : ' disabled'}>${_t('Connect Facebook or Instagram')}</button>`}</div>`).join('')
      + `<p class="gf">${_t('TikTok, Xiaohongshu and Douyin come later.')}</p>${live.length ? `<div class="in-go"><button type="button" class="btn" data-in="refresh">${_t('Read again now')}</button></div>` : ''}`);
  }
  /* The row in Settings, for an admin. It opens the same window. */
  const row = () => !on || !isAdmin ? '' : `<button type="button" class="gr nav" data-key="s:social" data-in="window"><span class="nt">${MARK.ig}</span><span class="two">${_t('Social accounts')}<small>${_t('Where Insights reads the numbers')}</small></span><span class="nv${data.accounts.some(a => a.state === 'again' && !asleep(a.brand)) ? ' late' : ''}">${data.accounts.some(a => a.state === 'again' && !asleep(a.brand)) ? _t('Connect again') : data.accounts.filter(a => a.state !== 'off').length || ''}</span><svg class="nc" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></button>`;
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
  /* After connecting, or Read again now: every five seconds it is asked whether the reading is over, and only now and then for the numbers. */
  function watch(n) { clearTimeout(timer); if (n > 0) timer = setTimeout(async () => { let d = null; try { d = await src.read('light'); } catch (e) { /* the next time */ } const more = !d || !!(d.state && d.state.running_since) || d.accounts.some(a => a.state === 'ok' && !a.read_at && !asleep(a.brand)); if (!more || n % 5 === 0) await load(true); if (more) watch(n - 1); }, 5000); }
  async function cut(id) {
    const a = data.accounts.find(x => x.id === id); if (!a) return; if (!await ask(_t`Disconnect ${a.name}?`, _t('Schedule stops reading it at once. The numbers and links that are there stay.'), [{ label: _t('Cancel'), value: null }, { label: _t('Disconnect'), value: 'yes', cls: 'danger' }])) return;
    const r = await asked('disconnect', { id }); if (!r.ok) { toast(_t(r.error), 4500); return; } await load(true); toast(_t('Disconnected.'), 3000);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-in]'); if (!b || b.disabled) return; const k = b.dataset.in, v = b.dataset.v, p = post(v);
    ({ yes: () => link(both(v), guess.get(v)), no: () => link(both(v), '', guess.get(v)), off: () => link(both(v, b).filter(x => post(x).cid), ''), pick: () => pick(b, p), find: () => findPost(b, v), post: () => openPost(v, b), solo: () => openPost(v, b, true), whole: () => openPost(v, b), project: () => projects(b), brand: () => { ui.brand = v; cur = 'all'; more = false; render(true); scrollTo(0, 0); }, order: () => { order = order === v ? '' : v; render(true); }, when: () => when0(b), again: () => { failed = 0; load(true); render(true); }, account: () => { cur = v; more = false; render(true); }, metric: () => { metric = v; render(true); }, part: () => { part = v; render(true); }, rank: () => { rank = v; render(true); }, kind: () => { kind = v; more = false; render(true); }, loose: () => { loose = !loose; more = false; render(true); }, more: () => { more = true; render(true); }, export: exported, window: () => { if ($(OV).classList.contains('show') && !(win && win.post)) { win = { brand: '', list: null }; draw(); } else open(b); }, connect: () => { const l = state.settings.brands; choose(v || (l.length === 1 ? l[0].id : '')); }, other: () => toMeta(win.brand), save, cut: () => cut(v),
      open: () => { const t = p && cardOf(p.cid); if (t) { if (win && win.post && $(OV).classList.contains('show')) closeOv(OV); openTask(t.id, { from: b }); } }, refresh: async () => { const r = await asked('refresh'); toast(r.ok ? _t('Reading the numbers. This takes a minute or two.') : _t(r.error), 4500); if (r.ok) watch(24); } }[k] || (() => {}))();
  });
  document.addEventListener('change', e => { const t = e.target; if (t.id === 'inSort') { sort = t.value; render(true); } if (t.dataset && t.dataset.inA && win && win.on) { if (t.checked) win.on.add(t.dataset.inA); else win.on.delete(t.dataset.inA); draw(); } });
  /* Meta's picture addresses run out after some days: then the mark of the platform stands there. */
  document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('.in-th')) e.target.remove(); }, true);
  return { cloud, use, back, load, view, bar, rows, row, open, has, shown };
})();
