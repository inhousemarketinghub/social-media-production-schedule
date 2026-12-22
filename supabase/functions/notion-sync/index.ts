// The Notion sync, as Supabase starts it. Everything it does is in door.js and run.js, which are tested without a cloud.
import { makeDoor } from './door.js';

Deno.serve(makeDoor({ env: Deno.env.toObject(), fetch }));
