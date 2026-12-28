/* What the phone says in the morning. Pure functions, no network and no database, so Node can test them.
   Every thing is said once, under the first of these that fits: risk (about to go wrong), today, late, week (has no day yet). */
import * as sr from './schedule-rules.js';
import * as cr from './calendar-rules.js';
import * as dr from './dash-rules.js';
const SR = globalThis.ScheduleRules || sr.default, CR = globalThis.CalendarRules || cr.default, DR = globalThis.DashRules || dr.default;

const LINES = 4, NAMES = 3, GAP = '\u2002';
/* The day in Kuala Lumpur, which is always eight hours ahead. */
export const todayIn = ms => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10), timeIn = ms => new Date(ms + 8 * 3600e3).toISOString().slice(11, 16);
const weekday = ds => new Date(ds + 'T00:00:00Z').getUTCDay(), cut = (s, n) => { const l = [...s]; return l.length > n ? l.slice(0, n - 1).join('') + '…' : s; };

/* ---------- one line, one kind of thing ----------
   A lock screen is read in a second: a sign, a short word, the names. A line never wraps, so the words stand below each other.
   ROOM: how much an iPhone shows in one line, in px of its 15 px type. */
const ROOM = 290, SIGN = { risk: '⚠️', chase: '📞', post: '📤', shoot: '🎬', edit: '✂️', design: '🎨', pre: '📝', assets: '📦', late: '🔴', plan: '💡', week: '🗓️', open: '📝', count: '📊' };
const wide = s => [...String(s)].reduce((n, c) => n + (/[\u2E80-\u9FFF\u3000-\u303F\uFF00-\uFFEF]/.test(c) ? 15 : /\p{Extended_Pictographic}/u.test(c) ? 20 : c === '\uFE0F' ? 0 : /[A-Z0-9%&@—…]/.test(c) ? 9.8 : /[ilj.,:;'’|!() ]/.test(c) ? 4.4 : 8.2), 0);
/* Too long: what stands in brackets at the end goes first. */
function fit(s, room) { if (wide(s) <= room) return s; const short = s.replace(/\s*\([^)]*\)$/, ''); if (short && short !== s) return fit(short, room); const l = [...s]; while (l.length > 1 && wide(l.join('')) > room - 10) l.pop(); return l.join('').trimEnd() + '…'; }
/* "Ep 2: Sofa Process" -> "Ep 2", "2990's mattress (storytelling)" -> "2990's mattress" */
const tiny = s => { const m = s.match(/^(ep\.?\s*\d+)\s*[:：]/i); return m ? m[1] : s.replace(/\s*\([^)]*\)$/, '') || s; };
/* As many names as fit, then "and more"; the title has the number. One alone keeps its whole name. */
function list(names, room, and, more) {
  const all = [...new Set(names)]; if (all.length === 1) return fit(all[0], room);
  const l = [...new Set(all.map(tiny))], text = k => l.slice(0, k).join(and) + (k < l.length ? more : ''); let n = l.length;
  while (n > 1 && wide(text(n)) > room) n--; return n > 1 || l.length === 1 ? text(n) : fit(l[0], room - wide(more)) + more;
}

/* All names, one after the other, over NAMES lines at most. head: what the first line starts with. */
function names3(head, names, and, more) {
  const out = [head], end = and.trimEnd(); names.map(n => fit(n, ROOM - wide(head) - wide(and))).some((n, i) => {
    const last = i === names.length - 1, room = ROOM - (last ? 0 : wide(end)), at = out.length - 1, line = out[at] + (i && out[at] ? and : '') + n, full = out.length === NAMES;
    if (wide(line) <= room - (full && !last ? wide(more) - wide(end) : 0)) { out[at] = line; return false; }
    if (full) { out[at] += more; return true; } out[at] += end; out.push(n); return false;
  }); return out;
}

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WORDS = {
  en: {
    stage: { pre: 'Plan', shoot: 'Shoot', edit: 'Edit', design: 'Design', post: 'Post' }, assets: 'Assets', risk: 'Risk', chase: 'Chase', late: 'Late', plan: 'Plan', week: 'Week', and: ', ', more: ' and more',
    title: { today: n => `${n} today`, risk: n => `${n} at risk`, late: n => `${n} late`, week: n => `${n} this week` }, when: (d, today) => d === today ? 'today' : WEEK[weekday(d)],
    early: (when, open) => ` · no ${open}, posts ${when}`, brief: when => ` · Planning, shoots ${when}`, till: (d, near) => `until ${near ? WEEK[weekday(d)] : `${Number(d.slice(8))} ${new Date(d + 'T00:00:00Z').toLocaleString('en', { month: 'short', timeZone: 'UTC' })}`}`, nth: (n, of) => `day ${n} of ${of}`, last: ' · last day', due: (stage, when) => ` · ${stage} due ${when}`, feedback: bug => `New feedback: ${bug ? 'Bug' : 'Idea'}`, 
    month: ym => new Date(ym + '-15T00:00:00Z').toLocaleString('en', { month: 'long', timeZone: 'UTC' }), unplanned: 'Not planned', open: n => `${n} not planned yet`, going: n => `${n} in the works`, far: { planned: 'planned', going: 'producing', ready: 'ready to post' }, tally: (n, s) => `${n} ${s}`, content: m => `${m} content`, only: (m, l) => `${m}, ${l}`, time: m => `Time to plan ${m}`, works: 'Reminders work', nothing: 'There is nothing to remind you of today.',
  },
  zh: {
    stage: { pre: '前期', shoot: '拍摄', edit: '剪辑', design: '设计', post: '发布' }, assets: '素材', risk: '注意', chase: '催交', late: '延迟', plan: '计划', week: '本周', and: '、', more: ' 等',
    title: { today: n => `今天 ${n} 件`, risk: n => `注意 ${n} 件`, late: n => `延迟 ${n} 件`, week: n => `本周 ${n} 件` }, when: (d, today) => d === today ? '今天' : d === SR.addDays(today, 1) ? '明天' : '后天',
    early: (when, open) => ` ${when}发，${open}没好`, brief: when => ` ${when}拍，还在计划`, till: (d, near) => near ? `到周${'日一二三四五六'[weekday(d)]}` : `到${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`, nth: (n, of) => `第 ${n} 天，共 ${of} 天`, last: ' · 最后一天', due: (stage, when) => ` · ${stage}${when}交`, feedback: bug => `新反馈：${bug ? '问题' : '建议'}`, 
    month: ym => `${Number(ym.slice(5))} 月`, unplanned: '没计划', open: n => `还有 ${n} 条没计划`, going: n => `${n} 条在做`, far: { planned: '已计划', going: '制作中', ready: '制作完成' }, tally: (n, s) => `${s} ${n}`, content: m => `${m}的内容`, only: (m, l) => `${m}，${l}`, time: m => `该计划 ${m}了`, works: '提醒开好了', nothing: '今天没有要提醒的事。',
  },
};

/* Returns { title, body } or null when there is nothing to say. */
/* kinds: what this person wants to hear about, { today, risk, late, week, plan }. Only a plain no leaves something out. What is left out under one kind may still be said
   under the next that fits: with "risk" off, what is due today is simply today's work. */
export function morning({ tasks, today, people, settings, lang = 'en', kinds }) {
  const wants = k => !kinds || kinds[k] !== false, w = WORDS[lang], me = settings.specialistId || SR.DEFAULT_SPECIALIST, soon = SR.addDays(today, 2), tomorrow = SR.addDays(today, 1), day = weekday(today), off = day === 0 || day === 6;
  const name = t => SR.shortTitle(t.title) || t.item, names = l => l.map(name), who = l => [...new Set(l.filter(t => t.owner === 'outsource').flatMap(t => t.people).filter(k => k !== me).map(k => SR.personName(people, k)).filter(Boolean))].join(w.and);
  const posted = SR.outOf(tasks), open = tasks.filter(t => !SR.stageDone(t) && !posted.has(t.cid)), left = new Set(open), by = (a, b) => SR.STAGE_ORDER.indexOf(a.stage) - SR.STAGE_ORDER.indexOf(b.stage) || CR.until(a).localeCompare(CR.until(b)) || name(a).localeCompare(name(b));
  /* A content has a posting. How far each one that is not out yet is, the next to go out first: the same Status as on the dashboard and in Notion. */
  const whole = new Map(); tasks.forEach(t => whole.set(t.cid, [...(whole.get(t.cid) || []), t]));
  const far = [...whole.values()].filter(l => l.some(t => t.stage === 'post')).map(l => ({ cid: l[0].cid, name: name(l.find(t => t.title) || l[0]), state: SR.stateOf(l), until: CR.until(l.find(t => t.stage === 'post')) })).filter(c => c.state !== 'posted').sort((a, b) => a.until.localeCompare(b.until) || a.name.localeCompare(b.name));
  const none = far.filter(c => c.state === 'none'), undecided = new Set(none.map(c => c.cid));
  /* rows: what one kind says, count: how many things that are. */
  const out = { risk: [], today: [], late: [], plan: [], week: [] }, count = { risk: 0, today: 0, late: 0, week: 0 };
  /* person: who does it, said only when that costs no letter of what it is about. */
  const say = (kind, sign, word, l, tail = '', person = '') => {
    const head = `${SIGN[sign]} ${word}${GAP}`, short = tail && l.length === 1 ? l.map(tiny) : l, room = ROOM - wide(head) - wide(tail), who = person && ` (${person})`;
    out[kind].push(head + (who && wide(short.join(w.and)) + wide(who) <= room ? short.join(w.and) + tail + who : list(short, room, w.and, w.more) + tail));
  };
  /* Takes what fits out of the list, so nothing is said twice. Shoots of one day are one thing. */
  const take = (kind, fits, order = by) => { if (!wants(kind)) return []; const l = open.filter(t => left.has(t) && fits(t)).sort(order), boxes = new Map(); l.forEach(t => { left.delete(t); const k = (t.stage === 'shoot' && SR.dayKey(t)) || t.id; boxes.set(k, [...(boxes.get(k) || []), t]); }); count[kind] += boxes.size; return [...boxes.values()]; };
  /* The next month wants to be planned: said on a Monday, so twice at most, until every project is ticked. Its cards say the same, so they are not said again. */
  const next = day === 1 && wants('plan') && DR.planning(today), todo = next ? DR.toPlan({ tasks, settings, today }) || [] : [], month = next ? w.month(next.month) : ''; if (todo.length) DR.planCards(tasks, today, todo).forEach(t => left.delete(t));
  const before = t => t.stage === 'post' ? open.filter(x => x.cid === t.cid && x.stage !== 'post').sort(by) : [];
  /* When something of somebody else's has to be there: a shoot begins, everything else is handed over on its last day. */
  const wanted = t => t.stage === 'shoot' ? CR.dayOf(t) : CR.lastOf(t);
  take('risk', t => t.stage === 'post' && t.date >= today && t.date <= soon && before(t).length > 0, (a, b) => a.date.localeCompare(b.date) || by(a, b)).forEach(([t]) => say('risk', 'risk', w.risk, [name(t)], w.early(w.when(t.date, today), w.stage[before(t)[0].stage])));
  take('risk', t => t.stage === 'shoot' && t.workDate >= today && t.workDate <= soon && undecided.has(t.cid)).forEach(b => say('risk', 'risk', w.risk, names(b), w.brief(w.when(b[0].workDate, today))));
  take('risk', t => t.owner === 'outsource' && t.stage !== 'post' && wanted(t) === tomorrow).forEach(b => say('risk', 'chase', w.chase, names(b), w.due(w.stage[b[0].stage], w.when(tomorrow, today)), who(b)));
  /* What takes several days: a shoot is said every day, the rest when it begins, with until when, and when it ends, on a line of its own. */
  const several = t => CR.lastOf(t) !== CR.dayOf(t), ends = b => b[0].stage !== 'shoot' && several(b[0]) && CR.lastOf(b[0]) === today, far1 = t => SR.nights(CR.dayOf(t), today) + 1;
  const long = t => name(t) + (!several(t) ? '' : ` (${t.stage === 'shoot' ? w.nth(far1(t), SR.spanOf(t) + 1) : w.till(CR.lastOf(t), SR.spanOf(t) < 7)})`);
  const now = take('today', t => t.stage === 'shoot' ? CR.covers(t, today) : [CR.dayOf(t), CR.lastOf(t)].includes(today));
  ['post', ...SR.STAGE_ORDER.filter(s => s !== 'post')].forEach(s => { for (const end of [false, true]) { const l = now.filter(b => b[0].stage === s && ends(b) === end); if (l.length) say('today', s, w.stage[s], l.flatMap(b => end ? names(b) : b.map(long)), end ? w.last : '', l.length === 1 ? who(l[0]) : ''); } });
  const boxes = SR.assetBoxes(tasks, { lead: settings.assetLead, workDays: settings.workDays, today }), shot = b => names(b.items.map(i => i.shoot));
  const due = wants('today') ? boxes.filter(b => b.due === today) : []; if (due.length) { count.today += due.length; say('today', 'assets', w.assets, due.flatMap(shot)); }
  /* Late is news the morning after. Repeated every day nobody would read it, so older things come back on Monday and Thursday only. */
  if (!off) {
    const again = day === 1 || day === 4, since = SR.addDays(today, day === 1 ? -3 : -1), late = d => d < today && (again || d >= since);
    const l = take('late', t => CR.isLate(t, today) && late(CR.until(t)), (a, b) => CR.until(b).localeCompare(CR.until(a)) || by(a, b)), old = wants('late') ? boxes.filter(b => late(b.due)) : []; count.late += old.length;
    if (l.length + old.length) say('late', 'late', w.late, [...l.flatMap(names), ...old.flatMap(shot)], l.length + old.length > 1 ? '' : ` · ${l.length ? w.stage[l[0][0].stage] : w.assets}`);
    const k = SR.weekOf(today), rest = again ? take('week', t => !CR.dayOf(t) && t.month === k.ym && t.week === k.w) : []; if (rest.length) say('week', 'week', w.week, rest.flatMap(names));
  }
  if (todo.length) { const head = `${SIGN.plan} ${w.plan}${GAP}`; out.plan.push(head + fit(todo.length === SR.activeBrands(settings).length ? w.content(month) : w.only(month, settings.brands.filter(b => todo.includes(b.id)).map(b => b.name).join(w.and)), ROOM - wide(head))); }
  /* Every kind gets a line before one kind takes them all. With all five there, what only has a week can wait. */
  const all = [out.risk, out.today, out.late, out.plan, out.week].map(l => l.map(text => ({ text }))), show = new Set(all.flatMap(l => l.slice(0, 1)).slice(0, LINES)); all.flat().forEach(x => { if (show.size < LINES) show.add(x); });
  /* A Monday starts with where the contents are: which ones are not planned, and how many there are of the others. */
  const monday = day === 1 && wants('plan'), tally = Object.keys(w.far).map(s => [far.filter(c => c.state === s).length, w.far[s]]).filter(([n]) => n).map(([n, s]) => w.tally(n, s)).join(' · ');
  const start = monday ? [...(none.length ? names3(`${SIGN.open} ${w.unplanned}${GAP}`, none.map(c => c.name), w.and, w.more) : []), ...(tally ? [`${SIGN.count} ${tally}`] : [])] : [], state = !start.length ? '' : none.length ? w.open(none.length) : w.going(far.length);
  /* open: where a tap leads when it is not the list of today. */
  const work = ['today', 'risk', 'late', 'week'].filter(x => count[x]).map(x => w.title[x](count[x])).join(' · '), title = work || (todo.length ? w.time(month) : state), to = work ? '' : todo.length ? 'plan' : none.length && monday ? 'status' : '';
  return title ? { title, body: [...start, ...all.flat().filter(x => show.has(x)).map(x => x.text)].join('\n'), ...(to ? { open: '?open=' + to } : {}) } : null;
}

export const feedbackNote = (f, lang = 'en') => ({ title: WORDS[lang].feedback(f.kind === 'bug'), body: cut(String(f.message).replace(/\s+/g, ' ').trim(), 160) });
/* What "Send one now" says on a day with nothing to say. */
export const quietNote = (lang = 'en') => ({ title: WORDS[lang].works, body: WORDS[lang].nothing });
