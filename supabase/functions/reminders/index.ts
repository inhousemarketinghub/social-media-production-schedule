// The phone reminders, as Supabase starts them. Everything they do is in door.js, which is tested without a cloud.
import { makeDoor } from './door.js';

Deno.serve(makeDoor({ env: Deno.env.toObject(), fetch }));
