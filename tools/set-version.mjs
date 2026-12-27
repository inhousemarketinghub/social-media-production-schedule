/* One version for everything the page asks for: `node tools/set-version.mjs 15`. A browser keeps a file as long as its address stays
   the same, so every address of ours carries the version, and a release changes them all at once. tests/page-wiring.test.js checks
   that none is left out. In the code an address takes the version from the script that builds it (`${V}`), so those follow by themselves. */
import fs from 'node:fs';
const v = process.argv[2]; if (!/^\d+$/.test(v || '')) { console.error('Give the new version as a number: node tools/set-version.mjs 15'); process.exit(1); }
const FILES = ['index.html', 'claude.html', 'css/app.css', 'manifest.webmanifest', 'sw.js'];
for (const f of FILES) { const was = fs.readFileSync(f, 'utf8'), now = was.replace(/\?v=\d+/g, '?v=' + v); fs.writeFileSync(f, now); console.log(f, (now.match(/\?v=\d+/g) || []).length, 'addresses'); }
