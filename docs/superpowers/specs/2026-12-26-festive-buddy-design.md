# Buddies that get angry, and festivals

Asked for on 26 Dec 2026, for this page and for Lead Gen OS at once: poked many times in a row a buddy gets angry; on a festival the buddies and the background dress up by themselves.

- **Angry** (`poked` in `js/buddy-rules.js`): in a row = at most a second apart. 6 = cross (said once), 12 = it blows up, goes red, the others jump, then it turns its back for ten seconds. Poked meanwhile it sulks a little longer, never more than thirty seconds. It makes up by itself, or at once for a snack; anything that happens to the schedule ends it too. On a phone two taps still open the menu, a third within 320 ms means poking.
- **Festivals** (`js/festival.js`): New Year, Chinese New Year, Valentine's Day, Raya (Aidilfitri and Haji), Dragon Boat, Mid-Autumn, Merdeka and Malaysia Day, Halloween, Deepavali, Christmas. Dressed from some days before; the greeting is said once a day on the day itself. Two at once: the one whose day it is, then the shorter one. The birthday hat comes first.
- **The background** keeps the style and the speed the person chose and becomes a mood: the festival's light on the whole page, and its weather (`js/scenery.js`, drawn by `js/sea.js` as one picture the size of the window, of which every panel shows its part). Christmas is snow. Little drawings came first and were rejected as childish: weather and light, never icons. Clean stays clean. Nothing of the person's own choice is changed.
- **Readable by rule**: `ground` and `festWater` in `js/look-rules.js` keep 4.5:1 for the smallest words.
- **They lend a hand** (`js/buddy-chores.js`): a card that is ticked and about to leave the page (done hidden, or in Needs attention) is taken by a free buddy, who leaps up and gets rid of it in its own way: tosses, crumples, kicks, eats, burns, sneaks it off, makes it vanish, surfs away on it, blows it off. The tick is saved as always and Undo works at any moment; the buddy only gets a copy of the card. With everything shown the card stays, so nobody comes. Not with less motion or over a window. One switch: Settings, Buddy, "Interactive responses".
- **Raya**: plain wishes, no jokes, and a pig and a dog wear nothing for it (`BARE` in `js/buddy-wear.js`).
- **To check**: Deepavali from 2028 on is an estimate (`js/festival.js`); the tables end in 2036, Deepavali in 2031.
- **To try one**: on localhost, `?fest=cny`; `?fest=` ends it.
- `js/festival.js`, `js/scenery.js`, `js/buddy-moods.js`, `js/buddy-wear.js` and `js/buddy-chores.js` are the same as in Lead Gen OS: change both.
