/* The tutorial, what it teaches: the lessons and their words, who sees which, what counts as seen, and where the words stand beside the
   thing they are about. What it says must not contradict the user manual. The words are English, as everything in Schedule; a name of
   something on the screen is written letter for letter. Pure functions, so Node can test them. In the page this is window.TutorialRules (TR in js/tutorial.js). */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = (require('./lang.js'), make()); else root.TutorialRules = make(); })(globalThis, function () {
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
  const PROGRESS = step('progress', _t('This month'), _t('How many contents go out this month, and how many are in each Status. Needs attention lists what is late or may not be ready in time.'), 'page', { at: '#dash .oc .ot,#dash .oc .ost', needs: '#dash .oc .ot' });
  const VIEWS = step('views', _t('Four ways to look'), _t('To-do lists the work of each week. Board shows weeks and stages, Calendar shows days, and Workload shows how full each week is.'), 'page', { at: '#navExtra .seg' });
  const FIND = _t('Filter shows only the cards you need, such as one project. To find one content, press the magnifying glass and type its title.');
  const LESSONS = [
    { id: 'tour', group: 'start', name: _t('Getting started'), about: _t('Progress, cards, adding and search'), for: ALL, steps: [
      PROGRESS,
      step('read', _t('Reading a card'), _t('A card is one stage of a content, such as Editing. A tick in the circle means that stage is done. 1d is how many work days it takes.'), 'show:card', { for: ['viewer'] }),
      step('card', _t('Reading a card'), _t('A card is one stage of a content, such as Editing. 1d is how many work days it takes. Tick the circle when the work is done.'), 'show:card', { for: WRITE, do: [{ act: 'tick', say: _t('Press the circle on the card'), done: _t('Marked as done. On a real card, Notion is updated too.') }, { act: 'open', say: _t('Now press the card to open it') }] }),
      step('who', _t('Stages and people'), _t('Press a stage at the top to see it. Edit by is who does that stage.'), 'edit', { for: WRITE, at: '#taskSheet [data-key="tabs"]', also: '#taskSheet [data-key="r:who"]' }),
      step('add', _t('Adding a content'), _t('Every new content starts with Add task.'), 'page', { for: MAKE, at: '#addBtn', do: [{ act: 'press', say: _t('Press Add task'), phone: _t('Press the plus button') }] }),
      step('create', _t('All stages at once'), _t('With All stages, everything from shooting to posting is made in one go. PIC is the person in charge, filled in with your name.'), 'new', { for: MAKE, at: '#taskSheet [data-key="i:flow"],#taskSheet [data-key="i:lead"]', also: '#taskSheet [data-e="save"]', do: [{ act: 'press', say: _t('Press Create'), then: 'show:made', done: _t('Three stages, one content. This is a sample and is not saved.') }] }),
      VIEWS,
      step('mine', _t('Finding your own cards'), _t('Press Filter. Under Who, choose Me. If Who is not there, press Link Notion in your Profile first.'), 'page', { for: ['helper'], at: '#filterBtn', also: '#findBtn' }),
      step('find', _t('Filter and search'), FIND, 'page', { for: ['viewer', ...MAKE], at: '#filterBtn', also: '#findBtn' }),
    ] },
    { id: 'signs', group: 'work', name: _t('Cards and Status'), about: _t('What lines and colours mean'), for: ALL, steps: [
      step('line', _t('Solid and dashed lines'), _t('A solid line is work for the Social Media Specialist, and its days count. A dashed line is outsourced, and its days do not count.'), 'show:line'),
      step('late', _t('Due and late'), _t('Due tomorrow means one day is left. Red means late, with the number of days.'), 'show:late'),
      step('dot', _t('Not planned yet'), _t('A yellow dot under the circle: the rest of the Batch is planned, only this content is not. Once it is, open the card, press Plan, then Save.'), 'show:dot'),
      step('status', _t('The five Statuses'), _t('Status says how far a content is. It changes by itself as cards are ticked.'), 'show:status'),
    ] },
    { id: 'week', group: 'work', name: _t('Changing the schedule'), about: _t('Moving cards and workload'), for: WRITE, steps: [
      step('now', _t('Finding this week'), _t('On the Board, each row is a week and each column is a stage. The yellow row is this week.'), 'board', { phone: _t('On a phone, the Board shows one week at a time. Change the week in this row. Swipe it to see more.'), at: '#viewRoot tr.now', or: '#viewRoot .bwk' }),
      step('move', _t('Moving a card'), _t('Drag a card to another week. Or press ••• on the card, then Move to… and pick a week.'), 'show:move', { do: [{ act: 'drag', say: _t('Drag the card to next week'), phone: _t('Drag the card to next week. On a real card, hold it first'), done: _t('Moved to next week. Undo takes it back.') }] }),
      step('load', _t('Checking the workload'), _t('Workload shows how many days are planned in each week. When a week has too many, move some cards to another week.'), 'workload', { at: '#viewRoot .sbars', or: '#viewRoot .empty' }),
    ] },
    { id: 'month', group: 'work', name: _t('Planning a month'), about: _t('Template and the next month'), for: MAKE, steps: [
      step('tab', _t('The monthly template'), _t('Template is the list of what you make every month.'), 'page', { at: '#viewSeg [data-v="template"]', do: [{ act: 'press', say: _t('Press Template') }] }),
      step('lines', _t('How the list works'), _t('Each line is one content, with every stage in its week. Each new month is made from this list.'), 'template', { at: '#viewRoot [data-key="v:tpl"] tbody tr:nth-child(-n+4)', or: '#viewRoot .empty' }),
      step('open', _t('Making the next month'), _t('Start here when it is time to prepare the next month. When Schedule asks you to plan it, you can press Generate there instead.'), 'template', { at: '#applyBtn', do: [{ act: 'press', say: _t('Press Generate a month') }] }),
      step('count', _t('Checking the numbers'), _t('Check how many contents each project gets, so nothing is added twice. Then press Generate, and fill in each Topic and date.'), 'generate', { at: '#applyOv .sheet', or: '#applyBtn', fact: 'template' }),
      step('draft', _t('Marking it as planned'), _t('When a whole Batch is decided, tick Content Drafting. Every content of that project and Batch becomes Done Planning.'), 'show:draft', { do: [{ act: 'tick', say: _t('Press the circle on the card'), done: _t('On a real card, the whole Batch changes together. Press Check to leave some out.') }] }),
    ] },
    { id: 'notion', group: 'link', name: _t('Working with Notion'), about: _t('What goes where'), for: WRITE, steps: [
      step('where', _t('What goes where'), _t('Update progress in Schedule. Write scripts and captions in Notion. What both have is kept the same, usually within seconds.'), 'show:where'),
      step('care', _t('What to be careful with'), _t('Three things to know when you work in Notion.'), 'show:care'),
      step('state', _t('Is it in step?'), _t('Settings, then Notion, shows whether everything is in step. What was deleted by mistake is in Recently deleted for 30 days.'), 'settings:notion', { at: '#setNotion' }),
    ] },
    { id: 'calendar', group: 'link', name: _t('Shoots in your calendar'), about: _t('Shoot days in Google Calendar'), for: WRITE, needs: 'calendar', steps: [
      step('link', _t('Linking your calendar'), _t('Press Link Google Calendar in your Profile. You do this once.'), 'settings:profile', { at: '#proBody [data-p="cal"],#proBody [data-p="uncal"]', or: '#proBody' }),
      step('day', _t('Choosing the day'), _t('Open a Shooting card, choose the Shoot Date, then press Save.'), 'shoot', { at: '#taskSheet [data-key="r:day"]' }),
      step('invite', _t('Adding it'), _t('After you save, Schedule asks whether to add the shoot to your calendar.'), 'show:invite', { do: [{ act: 'press', say: _t('Press Add to Calendar'), then: 'show:invited', done: _t('Next come the time, the place and the guests. If the day changes, change it in Schedule and press Update calendar.') }] }),
    ] },
    { id: 'phone', group: 'link', name: _t('Notifications'), about: _t('What your phone tells you'), for: ALL, steps: [
      step('entry', _t('Where to find them'), _t('Each morning your phone can tell you what is planned for today, what is late and what is at risk. You set this up in Settings.'), 'settings:', { at: '#setHome [data-page="notify"]', or: '#setHome', do: [{ act: 'press', say: _t('Press Notifications') }] }),
      step('steps', _t('Adding your phone'), _t('Press Add phone and follow the steps. An iPhone needs Schedule on its Home Screen first.'), 'settings:notify', { phone: _t('Follow the steps here. An iPhone needs Schedule on its Home Screen first.'), at: '#remBody [data-key="here"]', or: '#remBody' }),
      step('types', _t('Choosing what you hear'), _t('Switch off what you do not need, and choose the time. On a day with nothing to say, your phone stays quiet.'), 'settings:notify', { phone: _t('Once your phone is on, choose here what it tells you, and when. On a day with nothing to say, it stays quiet.'), at: '#remBody [data-key="types"]', or: '#remBody' }),
    ] },
    { id: 'people', group: 'team', name: _t('People and access'), about: _t('People, Projects and Planning'), for: ['admin'], steps: [
      step('roles', _t('Three kinds of access'), _t('Admin manages people and team settings. Can edit changes the schedule. View only can look. What you change works at once.'), 'people', { at: '#pplBody [data-key="me"]', or: '#pplBody' }),
      step('add', _t('Adding somebody'), _t('Type their email, choose their access, then press Add. No message is sent, so tell them yourself.'), 'people', { at: '#ppAdd', or: '#pplBody' }),
      step('must', _t('Who they are in Notion'), _t('With this on, only people Notion knows can use Schedule. The names below it would not get in, so check them first.'), 'people', { at: '#pplBody .pp-m', or: '#pplBody' }),
      step('team', _t('Team settings'), _t('Projects has the names and logos. Planning has the work days of a week. Both change for the whole team, after you press Save.'), 'settings:', { at: '#setHome [data-page="brands"],#setHome [data-page="plan"]', or: '#setHome' }),
    ] },
  ];
  const GROUPS = { start: _t('Start here'), work: _t('Everyday work'), link: _t('Connections'), team: _t('Team') };
  const WORDS = {
    back: _t('Back'), next: _t('Next'), skip: _t('Skip'), end: _t('End¦tour'), done: _t('Done'), list: _t('All lessons'), start: _t('Start¦tour'), later: _t('Not now'),
    hello: _t('Welcome to Schedule'), about: _t('See how to read, update and add to the schedule in about a minute. You practise on samples, so nothing real changes.'), aboutLook: _t('See how to read the schedule in about a minute.'), where: _t('It is always under your picture at the top right, in Tutorial.'),
    over: _t('You know the basics'), overText: _t('There are more lessons under your picture at the top right, in Tutorial.'), left: _t('You can open it again under your picture, in Tutorial.'), saving: _t('Saving your last change. The tutorial starts right after.'), sample: _t('Sample, not saved'), seen: _t('Done'), steps: n => _t`${n} steps`, at: (i, n) => _t`Step ${i} of ${n}`,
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
