// Google Calendar for the shoot days, as Supabase starts it. Everything it does is in door.js, which is tested without a cloud.
import { makeDoor } from './door.js';

Deno.serve(makeDoor({ env: Deno.env.toObject(), fetch }));
