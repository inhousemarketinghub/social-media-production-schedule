/* The figurines on their way to the page: packed small, and complete when unpacked. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), BB = require('../js/buddy-bodies.js'), BR = require('../js/buddy-rules.js');
const at = f => path.join(__dirname, '../buddies', f), open = k => { const b = fs.readFileSync(at(k + '.bin')); return BB.unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

test('all twelve are there with a picture for Settings, and light enough for a phone', () => {
  assert.deepEqual(BB.KINDS, BR.KINDS); assert.deepEqual(fs.readdirSync(at('.')).filter(f => !f.startsWith('.')).sort(), BR.KINDS.flatMap(k => [k + '.bin', k + '.webp']).sort());
  BR.KINDS.forEach(k => { assert.ok(fs.statSync(at(k + '.bin')).size < 720000, k + ' ' + fs.statSync(at(k + '.bin')).size); assert.ok(fs.statSync(at(k + '.webp')).size < 20000, k); });
});
test('unpacked, every piece is whole: the parts a body needs, points where they belong, no hole in the net', async () => {
  for (const k of BR.KINDS) {
    const l = await open(k), names = l.map(q => q.name); ['head', 'body', 'armL', 'armR', 'browL', 'browR', 'eyeL', 'eyeR', 'teeth'].forEach(n => assert.ok(names.includes(n), k + ' ' + n)); assert.equal(l.find(q => q.name === 'head').info.eyes.length, 2);
    for (const q of l) {
      assert.deepEqual([q.position.length, q.normal.length, q.color.length, q.aux.length, q.index.length % 3], [q.n * 3, q.n * 3, q.n * 3, q.n * 2, 0], `${k} ${q.name}`); let far = 0, top = 0, short = 999;
      for (const v of q.position) far = Math.max(far, Math.abs(v)); for (const v of q.index) top = Math.max(top, v); for (let i = 0; i < q.normal.length; i += 3) short = Math.min(short, Math.hypot(q.normal[i], q.normal[i + 1], q.normal[i + 2]));
      assert.ok(far > .01 && far < 3.3, `${k} ${q.name} ${far}`); assert.equal(top, q.n - 1, `${k} ${q.name}`); assert.ok(short > 110, `${k} ${q.name} ${short}`);
    }
  }
});
test('a file that is cut off or something else is refused, not drawn', async () => { const b = fs.readFileSync(at('tiger.bin')); await assert.rejects(BB.unpack(new Uint8Array(b.subarray(0, 9000)).buffer)); await assert.rejects(BB.unpack(new TextEncoder().encode('<!DOCTYPE html>').buffer)); });
