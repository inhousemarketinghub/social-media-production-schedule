/* For every test that runs a script of the page: its words (js/lang.js) in English, as the page has them when nothing else is chosen. A context made with vm gets them too.
   bare: the source without the marks around its words, for tests that read it: ${_t('Save')} is Save, _t('Save') is 'Save'. */
const vm = require('node:vm'); require('../js/lang.js');
for (const f of ['runInNewContext', 'createContext']) { const own = vm[f]; if (own.words) continue; vm[f] = function (...a) { const c = a[f === 'createContext' ? 0 : 1]; if (c && typeof c === 'object') { if (!('_t' in c)) c._t = globalThis._t; if (!('Lang' in c)) c.Lang = globalThis.Lang; } return own.apply(vm, a); }; vm[f].words = true; }
/* The end of the template that starts at i, holes and what is in them passed over. */
function shut(s, i) { for (let j = i + 1; j < s.length; j++) { if (s[j] === '\\') j++; else if (s[j] === '`') return j; else if (s[j] === '$' && s[j + 1] === '{') { let d = 1; for (j += 2; d; j++) { if (s[j] === '`') j = shut(s, j); else if (s[j] === "'") { for (j++; s[j] !== "'"; j++) if (s[j] === '\\') j++; } else if (s[j] === '{') d++; else if (s[j] === '}') d--; } j--; } } return s.length; }
function bare(src) {
  let s = src.replace(/`([^`$']*)\$\{_t\(('(?:[^'\\]|\\.)*')\)\}([^`$']*)`/g, (_, a, w, z) => `'${a}${w.slice(1, -1).split('¦')[0]}${z}'`).replace(/\$\{_t\('((?:[^'\\]|\\.)*)'\)\}/g, (_, w) => w.replace(/\\'/g, "'").split('¦')[0]).replace(/_t\(('(?:[^'\\]|\\.)*')\)/g, (_, w) => w.replace(/¦\w+/, ''));
  for (let i; (i = s.indexOf('_t`')) >= 0;) { const end = shut(s, i + 2), hole = s.slice(i - 2, i) === '${' && s[end + 1] === '}'; s = hole ? s.slice(0, i - 2) + s.slice(i + 3, end) + s.slice(end + 2) : s.slice(0, i) + s.slice(i + 2); } return s;
}
/* Every word a source marks, as its key: 'Save', '{0} of {1} planned'. */
function keys(src) {
  const out = [...src.matchAll(/_t\('((?:[^'\\]|\\.)*)'\)/g), ...src.matchAll(/_t\("((?:[^"\\]|\\.)*)"\)/g)].map(m => m[1].replace(/\\(['"])/g, '$1'));
  for (let i = -1; (i = src.indexOf('_t`', i + 1)) >= 0;) { const end = shut(src, i + 2); let k = '', n = 0; for (let j = i + 3; j < end; j++) { if (src[j] === '$' && src[j + 1] === '{') { let d = 1; for (j += 2; d; j++) { if (src[j] === '`') j = shut(src, j); else if (src[j] === "'") { for (j++; src[j] !== "'"; j++) if (src[j] === '\\') j++; } else if (src[j] === '{') d++; else if (src[j] === '}') d--; } j--; k += `{${n++}}`; } else k += src[j]; } out.push(k); } return out;
}
module.exports = { bare, keys };
