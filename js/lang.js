/* The language of Schedule: English or Chinese, chosen in Settings (settings.js) and kept with My view (look.js). Loaded before everything else.
   Every word of the page goes through _t: _t('Save'), or _t`${n} of ${all} planned` when something is filled in. The English words are the key; the Chinese ones are in
   lang-zh.js, with {0}, {1} for what is filled in. Two meanings of one English word are told apart by what stands behind ¦, which nobody sees: 'Post¦stage'.
   What people wrote themselves (titles, names, notes) never goes through it.
   A page has one language from the moment it is loaded: choosing another one loads it again. So the words can be put into constants anywhere. */
(function (root) {
  const KEEP = 'sm-look', LANGS = ['en', 'zh'];
  /* This device keeps a copy of My view, so the language is known before anybody is signed in. */
  const kept = () => { try { const l = (JSON.parse(root.localStorage.getItem(KEEP) || 'null') || {}).look; return l && LANGS.includes(l.lang) ? l.lang : 'en'; } catch (e) { return 'en'; /* no copy */ } }, now = root.document ? kept() : 'en';
  const words = now === 'zh' ? root.LangZh || {} : {};
  const fill = (s, v) => s.replace(/\{(\d)\}/g, (all, i) => i < v.length ? String(v[i]) : all);
  function _t(s, ...v) {
    const key = typeof s === 'string' ? s : s.reduce((a, q, i) => a + '{' + (i - 1) + '}' + q);
    const say = Object.hasOwn(words, key) ? words[key] : key.split('¦')[0]; return v.length ? fill(say, v) : say;
  }
  /* kept: what is chosen by now, which may be another one than the page was loaded with. rules: see below. */
  root._t = _t; root.Lang = { now, kept, zh: now === 'zh', rules() {} };

  if (now !== 'zh') return;
  /* ---------- Chinese ---------- */
  /* The rules are shared with the programs in the cloud and speak English. Here their few words are said in Chinese. They are loaded after this file, so this runs once they are there. */
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], at = ds => [new Date(ds + 'T00:00:00Z').getUTCDay(), Number(ds.slice(5, 7)), Number(ds.slice(8, 10))];
  root.Lang.rules = () => {
    const SR = root.ScheduleRules, CR = root.CalendarRules, TR = root.TemplateRules;
    if (SR) {
      const name = SR.personName, who = SR.whoLabel; Object.assign(SR.STATUS, { none: '计划中', planned: '已计划', going: '制作中', ready: '制作完成', posted: '已发布' });
      SR.dayShort = ds => { if (!ds) return ''; const [w, , d] = at(ds); return `${WEEK[w]} ${d}日`; }; SR.dayLong = ds => { if (!ds) return ''; const [w, m, d] = at(ds); return `${m}月${d}日 ${WEEK[w]}`; }; SR.personName = (...a) => _t(name(...a)); SR.whoLabel = (...a) => _t(who(...a));
    }
    if (CR) { const due = CR.dueText; CR.dueText = (...a) => { const s = due(...a), m = s.match(/^(\d+) days? late$/); return m ? `延迟 ${m[1]} 天` : _t(s); }; }
    if (TR) { const week = TR.weekText; TR.weekText = c => week(c).replace(/, (\d+) months before/, '，前 $1 个月').replace(/, (\d+) months after/, '，后 $1 个月').replace(', month before', '，前一个月').replace(', month after', '，后一个月'); }
  };
  /* What is written in the page itself (index.html, claude.html). At this moment nothing else is in it. */
  const page = root.LangZhPage || {}, clean = s => s.trim().replace(/\s+/g, ' '), said = s => page[clean(s)] || words[clean(s)] || '';
  function read(top) {
    const w = document.createTreeWalker(top, NodeFilter.SHOW_TEXT, n => /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) || n.parentNode.closest('.wordmark') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT); let n;
    while ((n = w.nextNode())) { const zh = said(n.data); if (zh) n.data = n.data.replace(n.data.trim(), () => zh); }
    top.querySelectorAll('[title],[aria-label],[placeholder],[alt]').forEach(e => ['title', 'aria-label', 'placeholder', 'alt'].forEach(a => { const zh = e.hasAttribute(a) && said(e.getAttribute(a)); if (zh) e.setAttribute(a, zh); }));
  }
  if (root.document && document.body) { document.documentElement.lang = 'zh-CN'; read(document.body); }
})(globalThis);
