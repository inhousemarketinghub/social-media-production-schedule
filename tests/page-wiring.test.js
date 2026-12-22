const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('feedback scripts load before the main script, so the button can always start', () => {
  const rules = html.indexOf('<script src="js/feedback-rules.js"></script>');
  const wiring = html.indexOf('<script src="js/feedback.js"></script>');
  const main = html.indexOf('<script>\n/* ================= constants');
  assert.ok(rules > 0 && wiring > rules && main > wiring, `rules ${rules}, wiring ${wiring}, main ${main}`);
});

test('a Feedback error cannot stop the schedule from loading', () => {
  assert.match(html, /try\{Feedback\.start\(/);
});

test('schedule rules load before the main script', () => {
  const rules = html.indexOf('<script src="js/schedule-rules.js"></script>');
  const main = html.indexOf('<script>\n/* ================= constants');
  assert.ok(rules > 0 && main > rules, `rules ${rules}, main ${main}`);
});

test('settings always get their defaults, at start, on load and on live updates', () => {
  assert.equal((html.match(/SR\.withDefaults\(/g) || []).length, 3);
});
