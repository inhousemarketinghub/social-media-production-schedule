/* Choosing several days in the small month: what a press on a day means. The page around it is a stand-in. */
require('./words.js');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SR = require('../js/schedule-rules.js'), CR = require('../js/calendar-rules.js'), code = fs.readFileSync(path.join(__dirname, '../js/day-pick.js'), 'utf8');
function page() {
  const on = {}, el = { style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, addEventListener: (k, f) => { on[k] = f; }, contains: () => true, offsetWidth: 300, offsetHeight: 400, querySelector: () => null, querySelectorAll: () => [] }, got = []; let html = '';
  const ctx = { SR, CalendarRules: CR, document: { createElement: () => el, body: { append() {} }, addEventListener() {}, activeElement: null }, addEventListener() {}, innerWidth: 1000, innerHeight: 800, today: () => '2026-12-22', monthLabel: String, esc: String, addMonths: (m, n) => SR.addDays(m + (n > 0 ? '-28' : '-01'), n > 0 ? 10 : -1).slice(0, 7), hidePop() {}, Motion: { morph: (_, h) => { html = h; } }, setTimeout() {} };
  ctx.window = ctx; vm.runInNewContext(code, ctx); const btn = d => ({ target: { closest: () => ({ dataset: d }) } });
  return { got, html: () => html, open: o => ctx.DayPick.open({ title: 'Edit Date', pick: (...a) => got.push(a), ...o }, { x: 0, y: 0 }), day: d => on.click(btn({ d })), press: dp => on.click(btn({ dp })), end: v => on.change({ target: { id: 'dpEnd', checked: v } }), is: c => [...html.matchAll(new RegExp(`data-d="([\\d-]+)" class="[^"]*\\b${c}\\b`, 'g'))].map(m => m[1]), DP: ctx.DayPick };
}
test('without an end one press picks the day and closes, as always; what cannot take several days is not told of an end', () => {
  const p = page(); p.open({ range: true, end: '' }); assert.match(p.html(), /id="dpEnd" >/); assert.doesNotMatch(p.html(), /data-dp="done"/); p.day('2026-12-24'); assert.deepEqual(p.got, [['2026-12-24', '', '']]); assert.equal(p.DP.isOpen(), false);
  const q = page(); q.open({}); assert.doesNotMatch(q.html(), /dpEnd/); q.day('2026-12-24'); assert.deepEqual(q.got, [['2026-12-24', '', undefined]]);
});
test('End date on: first the first day, then the last, a band between them, and Done takes both', () => {
  const p = page(); p.open({ range: true }); p.end(true); assert.match(p.html(), /data-dp="done" disabled/); p.day('2026-12-24'); p.day('2026-12-28'); assert.deepEqual(p.is('in'), ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']); assert.deepEqual(p.is('on'), ['2026-12-24', '2026-12-28']); assert.deepEqual(p.got, []); p.press('done'); assert.deepEqual(p.got, [['2026-12-24', '', '2026-12-28']]);
});
test('a day is there already: the next press is the last one; a day before the first is a new first one, so an end never comes before it', () => {
  const p = page(); p.open({ range: true, value: '2026-12-24' }); p.end(true); p.day('2026-12-26'); assert.deepEqual(p.is('on'), ['2026-12-24', '2026-12-26']); p.day('2026-12-22'); assert.deepEqual(p.is('on'), ['2026-12-22']); p.day('2026-12-22'); p.press('done'); assert.deepEqual(p.got, [['2026-12-22', '', '']], 'the same day twice is one day');
});
test('a range that is there: the end can be put elsewhere, the first day too, and switching the end off leaves the first day', () => {
  const o = { range: true, value: '2026-12-24', end: '2026-12-26' }, p = page(); p.open(o); assert.match(p.html(), /id="dpEnd" checked/); p.day('2026-12-29'); assert.deepEqual(p.is('on'), ['2026-12-24', '2026-12-29']); p.press('from'); p.day('2026-12-27'); assert.deepEqual(p.is('on'), ['2026-12-27', '2026-12-29']); p.press('from'); p.day('2026-12-31'); assert.deepEqual(p.is('on'), ['2026-12-31'], 'past the end: a new one is chosen');
  const q = page(); q.open(o); q.end(false); assert.deepEqual([q.is('in'), q.is('on')], [[], ['2026-12-24']]); q.press('done'); assert.deepEqual(q.got, [['2026-12-24', '', '']]); const n = page(); n.open({ ...o, none: 'No date' }); n.press('none'); assert.deepEqual(n.got, [['', '', '']]); const c = page(); c.open(o); c.day('2026-12-30'); c.press('close'); assert.deepEqual(c.got, []);
});
test('a first and a last day are always asked for, with ready-made answers above and nothing after the last day there is', () => {
  const p = page(), quick = []; p.open({ value: '2026-12-01', end: '2026-12-10', range: true, both: true, last: '2026-12-20', quick: [{ v: '7', l: 'Last 7 days', on: true }], fast: v => quick.push(v) }); assert.match(p.html(), /data-dp="quick" data-v="7" aria-pressed="true">Last 7 days/); assert.doesNotMatch(p.html(), /id="dpEnd"/); assert.match(p.html(), /data-d="2026-12-21"[^>]* disabled/);
  p.day('2026-12-05'); p.day('2026-12-08'); assert.deepEqual([p.is('in1'), p.is('in2')], [['2026-12-05'], ['2026-12-08']]); p.day('2026-12-03'); p.day('2026-12-03'); p.press('done'); assert.deepEqual(p.got, [['2026-12-03', '', '2026-12-03']]);
});
