// The Notion sync, as Supabase starts it. Everything it does is in door.js and run.js, which are tested without a cloud.
import { makeDoor } from './door.js';

const runtime = (globalThis as any).EdgeRuntime;
Deno.serve(makeDoor({ env: Deno.env.toObject(), fetch, later: (p: Promise<unknown>) => { if (runtime) runtime.waitUntil(p); } }));
