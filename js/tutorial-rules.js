/* The tutorial, what it teaches: the lessons and their words, who sees which, what counts as seen, and where the words stand beside the
   thing they are about. What it says must not contradict the user manual. The words are Chinese; an English word in them is a word on the
   screen, letter for letter. Pure functions, so Node can test them. In the page this is window.TutorialRules (TR in js/tutorial.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.TutorialRules = make(); })(globalThis, function () {
  /* ---------- who ----------
     viewer: may only look. helper: shoots, edits or designs for others, and is the PIC of nothing. maker: makes contents. admin: that, and the team. */
  const like = (a, b) => !!a && String(a).toLowerCase() === String(b || '').toLowerCase();
  function kindOf({ canWrite, isAdmin, me, specialist, tasks }) {
    if (!canWrite) return 'viewer'; if (isAdmin) return 'admin'; if (!me || like(me, specialist) || tasks.some(t => like(me, t.lead))) return 'maker';
    return tasks.some(t => (t.people || []).some(p => like(me, p))) ? 'helper' : 'maker';
  }
  const ALL = ['viewer', 'helper', 'maker', 'admin'], WRITE = ['helper', 'maker', 'admin'], MAKE = ['maker', 'admin'];

  /* ---------- the lessons ----------
     A step: scene, what has to be open for it (SCENES in js/tutorial.js; show:x is a sample in front of the page, never a card of the schedule).
     at: what it is about, also: a second thing, or: when neither is there. needs: without this on the page the step is left out, fact: without this in the schedule. for: who gets it.
     phone: other words on a phone. do: what the person does here, one after the other: { act, say, phone, done,
     then: the sample that shows what came of it }. */
  const step = (id, title, text, scene, o) => ({ id, title, text, scene, ...o });
  const PROGRESS = step('progress', '本月进度', '这里显示本月要发布的内容，以及每个 Status 各有几条。下方的 Needs attention 列出已经延迟或可能赶不上的工作。', 'page', { at: '#dash .oc .ot,#dash .oc .ost', needs: '#dash .oc .ot' });
  const VIEWS = step('views', '四种查看方式', 'To-do 列出每个星期要做的事，Board 按星期和步骤排列，Calendar 按日期排列，Workload 显示每个星期的工作量。', 'page', { at: '#navExtra .seg' });
  const FIND = 'Filter 只显示需要的卡片，例如某个 Project。要找某一条内容，按放大镜输入题目。';
  const LESSONS = [
    { id: 'tour', group: 'start', name: '入门导览', about: '进度、卡片、新建与搜索', for: ALL, steps: [
      PROGRESS,
      step('read', '看懂一张卡片', '一张卡片是一个步骤，例如 Editing。圆圈打了勾，代表这个步骤已经完成。1d 是预计的工作天数。', 'show:card', { for: ['viewer'] }),
      step('card', '看懂一张卡片', '一张卡片是一个步骤，例如 Editing。1d 是预计的工作天数。做完以后，在圆圈打勾。', 'show:card', { for: WRITE, do: [{ act: 'tick', say: '按卡片左边的圆圈', done: '已标记为完成。实际使用时，Notion 会同步更新。' }, { act: 'open', say: '再按这张卡片，打开详细内容' }] }),
      step('who', '步骤与执行人', '上面一排是这条内容的全部步骤，按圆圈切换。Edit by 是这个步骤的执行人，按 + Add 指定。', 'edit', { for: WRITE, at: '#taskSheet [data-key="tabs"]', also: '#taskSheet [data-key="r:who"]' }),
      step('add', '新建内容', '新的内容都从 Add task 开始。', 'page', { for: MAKE, at: '#addBtn', do: [{ act: 'press', say: '按 Add task', phone: '按右下角的加号' }] }),
      step('create', '一次建好全部步骤', 'Make 选 All stages，从拍摄到发布会一次建好。PIC 是这条内容的负责人，会自动填上你。', 'new', { for: MAKE, at: '#taskSheet [data-key="i:flow"],#taskSheet [data-key="i:lead"]', also: '#taskSheet [data-e="save"]', do: [{ act: 'press', say: '按 Create', then: 'show:made', done: '已建立三个步骤。这是示范内容，不会保存。' }] }),
      VIEWS,
      step('mine', '找到自己的卡片', '按 Filter，在 Who 选 Me，只显示你参与的卡片。没有 Who 这一栏，请先到 Profile 按 Link Notion。', 'page', { for: ['helper'], at: '#filterBtn', also: '#findBtn' }),
      step('find', '筛选与搜索', FIND, 'page', { for: ['viewer', ...MAKE], at: '#filterBtn', also: '#findBtn' }),
    ] },
    { id: 'signs', group: 'work', name: '卡片标记与 Status', about: '线条、颜色与五个阶段', for: ALL, steps: [
      step('line', '实线与虚线', '实线代表 Social Media Specialist 参与，计入工作天数。虚线代表外包，不计入。', 'show:line'),
      step('late', '到期与延迟', 'Due tomorrow 代表明天到期。红色代表已经延迟，数字是延迟的天数。', 'show:late'),
      step('dot', '尚未计划的内容', '圆圈下方的黄点，代表同一个 Batch 已经计划完成，只有这一条还没有。计划好以后，打开卡片，按 Plan，再按 Save。', 'show:dot'),
      step('status', '五个 Status', 'Status 说明一条内容进行到哪里。在卡片上打勾，它会自动更新。', 'show:status'),
    ] },
    { id: 'week', group: 'work', name: '排期调整', about: '查看本星期、移动卡片与工作量', for: WRITE, steps: [
      step('now', '找到本星期', 'Board 的每一行是一个星期，每一栏是一个步骤。黄色的一行就是本星期。', 'board', { phone: 'Board 在手机上一次显示一个星期。从这一排切换星期，左右滑动可以看到更多。', at: '#viewRoot tr.now', or: '#viewRoot .bwk' }),
      step('move', '更换星期', '直接拖动卡片，就能换到另一个星期。也可以按卡片上的 •••，选 Move to…。', 'show:move', { do: [{ act: 'drag', say: '把卡片拖到下个星期', phone: '把卡片拖到下个星期。实际使用时，先按住卡片', done: '已移到下个星期。需要退回时，按 Undo。' }] }),
      step('load', '查看工作量', 'Workload 显示每个星期排了几天。超过可用天数时，把部分卡片移到其他星期。', 'workload', { at: '#viewRoot .sbars', or: '#viewRoot .empty' }),
    ] },
    { id: 'month', group: 'work', name: '月度规划', about: '模板、建立月份与确认计划', for: MAKE, steps: [
      step('tab', '月度模板', 'Template 是每个月固定要做的内容清单。', 'page', { at: '#viewSeg [data-v="template"]', do: [{ act: 'press', say: '按 Template' }] }),
      step('lines', '清单的结构', '每一行是一条内容，每个步骤放在所属的星期。之后每个月都按这份清单建立。', 'template', { at: '#viewRoot [data-key="v:tpl"] tbody tr:nth-child(-n+4)', or: '#viewRoot .empty' }),
      step('open', '建立下个月', '准备下个月的内容时，从这里开始。画面上方出现 Plan 的提示时，也可以直接按那里的 Generate。', 'template', { at: '#applyBtn', do: [{ act: 'press', say: '按 Generate a month' }] }),
      step('count', '核对数量', '先核对每个 Project 会增加几条，已经有的内容不要重复加入，再按 Generate。之后逐条填写 Topic 和日期。', 'generate', { at: '#applyOv .sheet', or: '#applyBtn', fact: 'template' }),
      step('draft', '确认计划完成', '整个 Batch 都决定好以后，在 Content Drafting 打勾。同一个 Project、同一个 Batch 的内容会一起变成 Done Planning。', 'show:draft', { do: [{ act: 'tick', say: '按卡片左边的圆圈', done: '实际使用时，整个 Batch 会一起更新。还没计划好的，可以按 Check 取消。' }] }),
    ] },
    { id: 'notion', group: 'link', name: 'Notion 同步', about: '分工、注意事项与同步状态', for: WRITE, steps: [
      step('where', '两边的分工', '进度在 Schedule 更新，脚本与文案写在 Notion。两边都有的栏位会自动同步，通常只需要几秒。', 'show:where'),
      step('care', '需要注意的事', '在 Notion 操作时，请留意以下三点。', 'show:care'),
      step('state', '同步状态', '在 Settings 的 Notion 页面，可以查看同步是否正常。不小心删除的内容会列在 Recently deleted，30 天内可以恢复。', 'settings:notion', { at: '#setNotion' }),
    ] },
    { id: 'calendar', group: 'link', name: '拍摄日历', about: '把拍摄日加入 Google Calendar', for: WRITE, needs: 'calendar', steps: [
      step('link', '连接日历', '在 Profile 按 Link Google Calendar，只需要连接一次。', 'settings:profile', { at: '#proBody [data-p="cal"],#proBody [data-p="uncal"]', or: '#proBody' }),
      step('day', '选择拍摄日', '打开 Shooting 的卡片，在 Shoot Date 选择日期，再按 Save。', 'shoot', { at: '#taskSheet [data-key="r:day"]' }),
      step('invite', '加入日历', '保存以后，Schedule 会询问是否加入日历。', 'show:invite', { do: [{ act: 'press', say: '按 Add to Calendar', then: 'show:invited', done: '接着填写时间、地点与要邀请的人。日后更改拍摄日，请在 Schedule 修改，再按 Update calendar。' }] }),
    ] },
    { id: 'phone', group: 'link', name: '手机提醒', about: '每天早上收到当天的工作', for: ALL, steps: [
      step('entry', '提醒的位置', '手机可以在每天早上提醒当天的工作、已经延迟的工作，以及可能赶不上的内容。设置的位置在 Profile。', 'settings:profile', { at: '#proBody [data-p="phone"]', or: '#proBody', do: [{ act: 'press', say: '按 Phone reminders' }] }),
      step('steps', '开启步骤', '按照画面上的步骤操作。iPhone 需要先把 Schedule 加到主画面，再从主画面打开。', 'phone', { at: '#remBody .rsteps li:nth-child(-n+3)', or: '#remBody' }),
      step('time', '提醒时间', '在 Reminder time 选择时间。当天没有需要处理的工作时，不会发送提醒。', 'phone', { at: '#remBody .rtime', or: '#remBody' }),
    ] },
    { id: 'people', group: 'team', name: '成员与权限', about: 'People、Projects 与 Planning', for: ['admin'], steps: [
      step('roles', '三种权限', 'Admin 管理成员与团队设定，Can edit 可以更新排程，View only 只能查看。更改以后立即生效。', 'people', { at: '#pplBody [data-key="me"]', or: '#pplBody' }),
      step('add', '新增成员', '输入对方的 email，选择权限，再按 Add。系统不会发送通知，请自行告知对方。', 'people', { at: '#ppAdd', or: '#pplBody' }),
      step('must', '确认 Notion 身份', '打开这个选项以后，Notion 认不出的人不能使用 Schedule。打开以前，先核对下方列出的名单。', 'people', { at: '#pplBody .pp-m', or: '#pplBody' }),
      step('team', '团队设定', 'Projects 管理项目名称与标志，Planning 设定每星期的工作天数。更改会影响整个团队，需要按 Save。', 'settings:', { at: '#setHome [data-page="brands"],#setHome [data-page="plan"]', or: '#setHome' }),
    ] },
  ];
  const GROUPS = { start: '入门', work: '日常工作', link: '连接与提醒', team: '管理' };
  const WORDS = {
    back: '上一步', next: '下一步', skip: '跳过', end: '结束', done: '完成', list: '全部教程', start: '开始导览', later: '稍后',
    hello: 'Schedule 入门导览', about: '用大约一分钟，了解如何查看、更新和新建排程。全程使用示范内容，不会更改任何真实资料。', aboutLook: '用大约一分钟，了解如何查看排程。', where: '以后可以在右上角的头像，按 Tutorial 打开。',
    over: '导览完成', overText: '你已经了解 Schedule 的基本操作。其他主题可以在右上角的头像，按 Tutorial 查看。', left: '以后可以在头像的 Tutorial 里重新打开。', saving: '正在保存刚才的改动，保存后自动开始。', sample: '示范内容，不会保存', seen: '已完成', steps: n => `${n} 步`,
  };

  const of = (l, kind) => l.filter(x => !x.for || x.for.includes(kind)), find = id => LESSONS.find(l => l.id === id);
  /* have: { calendar: there is a Google Calendar to link, template: the template has lines }. */
  const lessonsFor = (kind, have = {}) => of(LESSONS, kind).filter(l => !l.needs || have[l.needs]), stepsOf = (id, kind, have) => of((find(id) || { steps: [] }).steps, kind).filter(s => !have || !s.fact || have[s.fact]);
  const groups = (kind, have) => { const l = lessonsFor(kind, have); return Object.entries(GROUPS).map(([k, name]) => ({ name, lessons: l.filter(x => x.group === k) })).filter(g => g.lessons.length); };

  /* ---------- seen or not, kept with the account (look-rules.js) ----------
     seen: the welcome card was answered, whatever the answer. done: the lessons that were gone through to their end; also those of a later version. */
  const DEFAULT = { seen: false, done: {} };
  function clean(raw) {
    const o = raw && typeof raw === 'object' ? raw : {}, d = o.done && typeof o.done === 'object' && !Array.isArray(o.done) ? o.done : {};
    return { seen: o.seen === true, done: Object.fromEntries(Object.keys(d).filter(k => /^[a-z]{2,20}$/.test(k) && d[k] === true).sort().slice(0, 40).map(k => [k, true])) };
  }
  /* Two memories of it put together: what one of them has seen or finished, counts. */
  const join = (a, b) => { const [x, y] = [clean(a), clean(b)]; return clean({ seen: x.seen || y.seen, done: { ...x.done, ...y.done } }); };
  /* The welcome card. there: the account answered. asked: they came to see something else. used: they are at work already. busy: something else is open. */
  const greet = ({ there, seen, asked, used, busy }) => !there || seen || asked || used ? 'no' : busy ? 'wait' : 'show';

  /* ---------- where the words stand ----------
     view: { w, h, phone, top, bottom: what the phone keeps for itself }, box: how large the words are, head: how far the one who leads stands out above them (covering with that counts for less), holes: what they are about, must: this one is to be pressed. Where they cover the smallest share of it, and among those as near as possible. */
  const EDGE = 12, GAP = 14, common = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  function place(view, box, holes) {
    const l = holes.filter(r => r.w > 0 && r.h > 0), head = box.head || 0, lo = EDGE + (view.top || 0) + head, hi = Math.max(lo, view.h - box.h - EDGE - (view.bottom || 0)), X = x => Math.max(EDGE, Math.min(x, view.w - box.w - EDGE)), Y = y => Math.max(lo, Math.min(y, hi)), covers = p => l.reduce((n, r) => n + (common({ ...p, w: box.w, h: box.h }, r) + .3 * common({ x: p.x + EDGE, y: p.y - head, w: 78, h: head }, r)) / (r.w * r.h) * (r.must ? 4 : 1), 0);
    if (view.phone) { const spots = [hi, lo, ...l.flatMap(r => [r.y + r.h + GAP + head, r.y - box.h - GAP])].map(y => ({ x: EDGE, y: Y(y) })); return spots.reduce((m, p) => covers(p) < covers(m) - .01 ? p : m); }
    if (!l.length) return { x: X((view.w - box.w) / 2), y: Y((view.h - box.h) / 2) };
    const mid = (a, n) => a + n / 2, spots = l.flatMap(r => { const x = mid(r.x, r.w) - box.w / 2, y = mid(r.y, r.h) - box.h / 2; return [{ x, y: r.y + r.h + GAP + head }, { x, y: r.y - box.h - GAP }, { x: r.x + r.w + GAP, y }, { x: r.x - box.w - GAP, y }]; }).concat({ x: view.w, y: view.h }, { x: 0, y: view.h }).map(p => ({ x: X(p.x), y: Y(p.y) }));
    return spots.reduce((m, p) => covers(p) < covers(m) - .01 ? p : m);
  }
  /* The shade over the page as a path: all of the window, less one round corner box for each hole. */
  const n = v => Math.round(v * 10) / 10;
  const hole = ({ x, y, w, h, r }) => { const c = Math.max(0, Math.min(r, w / 2, h / 2)); return ` M${n(x + c)} ${n(y)}H${n(x + w - c)}A${n(c)} ${n(c)} 0 0 1 ${n(x + w)} ${n(y + c)}V${n(y + h - c)}A${n(c)} ${n(c)} 0 0 1 ${n(x + w - c)} ${n(y + h)}H${n(x + c)}A${n(c)} ${n(c)} 0 0 1 ${n(x)} ${n(y + h - c)}V${n(y + c)}A${n(c)} ${n(c)} 0 0 1 ${n(x + c)} ${n(y)}Z`; };
  const shade = (w, h, holes) => `M0 0H${n(w)}V${n(h)}H0Z` + holes.filter(o => o.w > .5 && o.h > .5).map(hole).join('');
  return { LESSONS, WORDS, DEFAULT, kindOf, lessonsFor, stepsOf, groups, find, clean, join, greet, place, shade };
});
