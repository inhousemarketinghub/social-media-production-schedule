/* What the phone says in the morning. Pure functions, no network and no database, so Node can test them.
   Every thing is said once, under the first of these that fits: risk (about to go wrong), today, late, week (has no day yet). */
import * as sr from './schedule-rules.js';
import * as cr from './calendar-rules.js';
const SR = globalThis.ScheduleRules || sr.default, CR = globalThis.CalendarRules || cr.default;

const STAGE = { pre: 'Pre-prod', shoot: 'Shoot', edit: 'Edit', design: 'Design', post: 'Post' };
const LINES = 4, MAX_NAME = 60, PLANNING = 'Planning';
/* The day in Kuala Lumpur, which is always eight hours ahead. */
export const todayIn = ms => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);
const weekday = ds => new Date(ds + 'T00:00:00Z').getUTCDay(), cut = (s, n) => { const l = [...s]; return l.length > n ? l.slice(0, n - 1).join('') + '…' : s; };
const month = ym => new Date(ym + '-01T00:00:00Z').toLocaleString('en', { month: 'short', timeZone: 'UTC' });

const WORDS = {
  en: {
    title: { today: n => `${n} today`, risk: n => `${n} at risk`, late: n => `${n} late`, week: (n, first) => first ? `${n} this week` : `${n} still open this week` },
    when: (d, today) => d === today ? 'today' : d === SR.addDays(today, 1) ? 'tomorrow' : 'on ' + SR.dayShort(d),
    early: (name, when, open) => `Post ${when}: ${name}. ${open} is not done yet`, brief: (name, when) => `Shoot ${when}: ${name}. Still in Planning in Notion`,
    chase: (name, who, stage) => `Check with ${who || 'the outsourced team'}: ${stage} of ${name} is for tomorrow`,
    today: (stage, name, who) => `${stage}: ${name}${who ? ` (${who})` : ''}`, late: (stage, name, since) => `Late: ${stage}, ${name} (${since})`, week: (stage, name) => `This week: ${stage}, ${name}`,
    due: name => `Assets due today: ${name}`, dueLate: (name, since) => `Assets late: ${name} (${since})`, and: ', ', feedback: kind => `New feedback: ${kind}`, works: 'Reminders work', nothing: 'There is nothing to remind you of today.',
  },
  zh: {
    title: { today: n => `今天 ${n} 件事`, risk: n => `${n} 件快来不及`, late: n => `${n} 件过期`, week: (n, first) => first ? `这周 ${n} 件` : `这周还有 ${n} 件没做` },
    when: (d, today) => d === today ? '今天' : d === SR.addDays(today, 1) ? '明天' : '后天',
    early: (name, when, open) => `${when}发 ${name}，${open} 还没做完`, brief: (name, when) => `${when}拍 ${name}，Notion 还是 Planning`,
    chase: (name, who, stage) => `记得催 ${who || '外包'}：${name} 的 ${stage} 明天要交`,
    today: (stage, name, who) => `${stage}：${name}${who ? `（${who}）` : ''}`, late: (stage, name, since) => `过期：${stage}，${name}（${since}）`, week: (stage, name) => `这周：${stage}，${name}`,
    due: name => `素材今天要交：${name}`, dueLate: (name, since) => `素材过期没交：${name}（${since}）`, and: '、', feedback: kind => `新反馈：${kind}`, works: '提醒开好了', nothing: '今天没有要提醒的事。',
  },
};

/* status: the Notion Status of each content, by content id. Returns { title, body } or null when there is nothing to say. */
export function morning({ tasks, today, people, settings, status, lang = 'en' }) {
  const w = WORDS[lang], me = settings.specialistId || SR.DEFAULT_SPECIALIST, soon = SR.addDays(today, 2), tomorrow = SR.addDays(today, 1), day = weekday(today), off = day === 0 || day === 6;
  const name = t => cut(SR.shortTitle(t.title) || t.item, MAX_NAME), names = l => cut([...new Set(l.map(name))].join(w.and), 2 * MAX_NAME), who = t => t.owner === 'outsource' ? t.people.filter(k => k !== me).map(k => SR.personName(people, k)).filter(Boolean).join(w.and) : '';
  const open = tasks.filter(t => !SR.stageDone(t)), left = new Set(open), by = (a, b) => SR.STAGE_ORDER.indexOf(a.stage) - SR.STAGE_ORDER.indexOf(b.stage) || CR.until(a).localeCompare(CR.until(b)) || name(a).localeCompare(name(b));
  const out = { risk: [], today: [], late: [], week: [] };
  /* Takes what fits out of the list, so nothing is said twice. Shoots of one day are one thing. */
  const take = (kind, fits, text, order = by) => {
    const l = open.filter(t => left.has(t) && fits(t)).sort(order), boxes = new Map();
    l.forEach(t => { left.delete(t); const k = (t.stage === 'shoot' && SR.dayKey(t)) || t.id; boxes.set(k, [...(boxes.get(k) || []), t]); }); boxes.forEach(b => out[kind].push(text(b[0], b)));
  };
  const before = t => t.stage === 'post' ? open.filter(x => x.cid === t.cid && x.stage !== 'post').sort(by) : [];
  take('risk', t => t.stage === 'post' && t.date >= today && t.date <= soon && before(t).length > 0, t => w.early(name(t), w.when(t.date, today), [...new Set(before(t).map(x => STAGE[x.stage]))].join(w.and)), (a, b) => a.date.localeCompare(b.date) || by(a, b));
  take('risk', t => t.stage === 'shoot' && t.workDate >= today && t.workDate <= soon && status[t.cid] === PLANNING, (t, b) => w.brief(names(b), w.when(t.workDate, today)));
  take('risk', t => t.owner === 'outsource' && t.stage !== 'post' && t.workDate === tomorrow, (t, b) => w.chase(names(b), who(t), STAGE[t.stage]));
  take('today', t => CR.dayOf(t) === today, (t, b) => w.today(STAGE[t.stage], names(b), who(t)));
  const boxes = SR.assetBoxes(tasks, { lead: settings.assetLead, workDays: settings.workDays, today }), shot = b => names(b.items.map(i => i.shoot));
  boxes.filter(b => b.due === today).forEach(b => out.today.push(w.due(shot(b))));
  /* Late is news the morning after. Repeated every day nobody would read it, so older things come back on Monday and Thursday only. */
  if (!off) {
    const again = day === 1 || day === 4, since = SR.addDays(today, day === 1 ? -3 : -1), late = d => d < today && (again || d >= since);
    take('late', t => CR.isLate(t, today) && late(CR.until(t)), t => w.late(STAGE[t.stage], name(t), CR.dayOf(t) ? SR.dayShort(CR.dayOf(t)) : `${month(t.month)} W${t.week}`), (a, b) => CR.until(a).localeCompare(CR.until(b)) || by(a, b));
    boxes.filter(b => late(b.due)).forEach(b => out.late.push(w.dueLate(shot(b), SR.dayShort(b.due))));
    const k = SR.weekOf(today); if (again) take('week', t => !CR.dayOf(t) && t.month === k.ym && t.week === k.w, t => w.week(STAGE[t.stage], name(t)));
  }
  /* Every kind gets a line before one kind takes them all. */
  const all = [out.risk, out.today, out.late, out.week].map(l => l.map(text => ({ text }))), show = new Set(all.flatMap(l => l.slice(0, 1))); all.flat().forEach(x => { if (show.size < LINES) show.add(x); });
  const title = ['today', 'risk', 'late', 'week'].filter(x => out[x].length).map(x => w.title[x](out[x].length, day === 1)).join(' · ');
  return title ? { title, body: all.flat().filter(x => show.has(x)).map(x => x.text).join('\n') } : null;
}

export const feedbackNote = (f, lang = 'en') => ({ title: WORDS[lang].feedback(f.kind === 'bug' ? 'Bug' : 'Idea'), body: cut(String(f.message).replace(/\s+/g, ' ').trim(), 160) });
/* What "Send one now" says on a day with nothing to say. */
export const quietNote = (lang = 'en') => ({ title: WORDS[lang].works, body: WORDS[lang].nothing });
