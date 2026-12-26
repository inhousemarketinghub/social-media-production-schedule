# Buddies that get angry, and festivals

Asked for on 26 Dec 2026, for this page and for Lead Gen OS at once: poked many times in a row a buddy gets angry; on a festival the buddies and the background dress up by themselves.

- **Angry** (`poked` in `js/buddy-rules.js`): in a row = at most a second apart. 6 = cross (said once), 12 = it blows up, goes red, the others jump, then it turns its back for ten seconds. Poked meanwhile it sulks a little longer, never more than thirty seconds. It makes up by itself, or at once for a snack; anything that happens to the schedule ends it too. On a phone two taps still open the menu, a third within 320 ms means poking.
- **Festivals** (`js/festival.js`): New Year, Chinese New Year, Valentine's Day, Raya (Aidilfitri and Haji), Dragon Boat, Mid-Autumn, Merdeka and Malaysia Day, Halloween, Deepavali, Christmas. Dressed from some days before; the greeting is said once a day on the day itself. Two at once: the one whose day it is, then the shorter one. The birthday hat comes first.
- **The background** keeps the style and the speed the person chose and takes the festival's colours and drawings, under the cards. Clean stays clean. Nothing of the person's own choice is changed. One switch: Settings, Appearance, "Dress up for festivals" (`fest`).
- **Readable by rule**: `festTint` moves every colour of a drawing until the smallest words read on it (4.5:1).
- **Raya**: plain wishes, no jokes, and a pig and a dog wear nothing for it (`BARE` in `js/buddy-wear.js`).
- **To check**: Deepavali from 2028 on is an estimate (`js/festival.js`); the tables end in 2036, Deepavali in 2031.
- **To try one**: on localhost, `?fest=cny`; `?fest=` ends it.
- `js/festival.js`, `js/buddy-moods.js` and `js/buddy-wear.js` are the same as in Lead Gen OS: change both.
