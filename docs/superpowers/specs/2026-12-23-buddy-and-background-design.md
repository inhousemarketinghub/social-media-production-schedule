# Working Buddy and the background everyone picks

Approved by the user on 2026-12-23 from a clickable mockup. Everything is part of "My view": it belongs to one person and goes with the account.

## Why
The social media specialist works alone with the schedule all day. The buddies keep company, react to what was done, make jokes and look after the person. The moving gradient is liked, but its colours and movement are a matter of taste.

## Background
- `bg: { mode: 'waves' | 'still' | 'clean', c1, c2, c3 }` in My view. Default: waves, `#86D4E0`, `#F6AACC`, no third colour: exactly what was there before.
- waves moves, still shows the same colours at rest, clean shows none, also not the glow behind the title. This week stays yellow.
- Eight ready-made sets, or up to three colours of one's own. Every colour is softened until the small words on it have a contrast of 4.5 : 1, light and dark.
- Behind the Board, Calendar, To-do and Workload.

## Buddies
- Twelve zodiac animals of our own design, Chinese and English name, five tempers. Up to three at a time, on a phone the first one. Each can get a name of its own (12 characters, empty: back to the given one). A new account starts with the tiger.
- They react to adding, finishing (one, a late one, everything of today), deleting, undoing, moving, editing, and to a week that gets too full. Everyone moves, one speaks. Never angry at the person.
- Talks: after everything, or only at big moments. Adding always counts as big. No line comes twice before all the others of its kind.
- Jokes: after five minutes without a touch one of them wakes the person, once. Every 10 to 20 minutes one says something out of nowhere, only with Talks = after everything.
- Care: water, a walk, looking far away, closed eyes for five minutes, stretching, wrists; about every hour or half hour, the one that waited longest. Lunch at 1:00 pm, going home at 6:00 pm, once a day. Breathing only in a week that is too full. "Later" brings it back after ten minutes. One at a time, never while a window or menu is open, while typing or dragging, or on a page nobody looks at. Ten minutes without a touch while the page is in front is a break and starts the count again; time in other programs is work and counts, up to three hours.
- Send home is for a while: B, the small paw at the edge, or the menu call them back. Off in Settings means no paw either, and B does nothing.
- They never stand in the way of the schedule: if the 3D files or the library do not load, the page works as before.

## Decisions left to the builder
- Choices are stored in the row of My view, no new table. "Sent home" and what was reminded today stay on the device.
- Hints (2026-12-25): when the mouse rests for about half a second on something that wants attention, one of them says what is wrong. The page marks these places with `data-say`: not planned, late, due soon, no days given, assets missing, posting before the work is done, another day in Google Calendar, a week too full, posting soon and not ready, a month to plan, and nothing wrong. Not when "Only at big moments" is chosen, not from one that naps, not over something else that is said. Only with a mouse: a finger has nothing to rest.
- The figurines are sculpted by `tools/buddies` and stored packed in `buddies/`. Only the chosen ones are loaded, and three.js only when somebody has a buddy.

## Added the same evening

- **Waves have a speed.** A slider from Slow to Fast in My view, only shown while the waves move. The middle is the speed they always had, the ends are 3.5 times slower and faster. A ready-made set of colours leaves it alone.
- **Nobody stays out of the corner.** A stroll is at most 90 px and they turn back at once. From anywhere else (carried away, a dash across, a countdown that began on the way) they run home: any distance in under three seconds.
- **Held down and let go, a buddy takes off.** Held for longer than a click (0.38 s) it squats and shakes; the longer, the higher, up to the top of the window. A parachute in its own colour brings it back to its corner, about five seconds in all. It can be caught in the air. Not for people who asked for less motion, and not during a countdown.
- **On a phone the menu moved** from a long press to a double tap, because the long press is the take-off now.
