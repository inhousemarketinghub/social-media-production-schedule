/* node tools/buddies/sculpt.mjs [name...] makes the 3D files in buddies/ from the descriptions in three.mjs and nine.mjs.
   Only needed after changing a figurine. The page loads the results, never these scripts. */
import { make } from './clay.mjs'; import { TOYS as three } from './three.mjs'; import { TOYS as nine } from './nine.mjs';
const TOYS = { ...three, ...nine }, want = process.argv.slice(2).filter(k => TOYS[k]); for (const k of want.length ? want : Object.keys(TOYS)) make(k, TOYS[k]());
