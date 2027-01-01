# Lessons

Rules that came from a mistake, so that it does not happen again.

- Chrome can forget a service worker switch if the page asks for another file just after it. Let the page finish loading first, and repeat the update tests at least ten times after changing `src/offline.js` or `src/sw.js`.
- When the start of a word has its own `START_FOR` setting in `tools/sounds/make.py`, the whole word usually needs it too. "gru" and "las" had one, but "grub" and "last" did not, and were heard as "a grub" and "alas". `npm run check` now notices this in new words.
- Never let a browser test race a sound. A slow machine can take half a second between two steps, so do both inside the page (see "leaving a word" in `test/browser/card.spec.mjs`). Before a test starts listening, wait until the first instruction has begun: a late one is mistaken for the next.
- "six" was turned down by a parent: the voice hummed before it ("uh-six"). A recognizer still understands such a word, so understanding is not enough. `tools/sounds/check.py` now looks for a hum before a first "s" and after a last one.
- A parent chose the "p" of "top" for every word that ends in "p", and turned down softer and stronger ones. `make.py` puts it in by itself (`BEST_P`). Do not tune the "p" of one word.
- A parent found the first "y" weird. Held still, "y" turns into "ee", so it stays the short glide in `LETTERS`, with a hint of "uh".
- A parent does not want kids to rush past the sounds. The arrow has a top speed, and a number is said to its end before the next tap counts. Give every new activity such a limit, and ask the parent how it should work.
- A parent wants to see the answer at the very tap that finishes it, not after the voice. In counting, the number appears with the last tap.
- When a parent says that a sound is wrong, look at the recording for the cause before saying what it is. "Six" was first blamed on its last "s", but the fault was at the start.
- Children forget what a page is for. A parent wants every math page to say its task, not only the first of a round.
- Adding by tapping every thing was too much work for the children. A sum shows everything at once, is said as "one, plus, two, equals", and gives three answers to pick from.
- The browser tests played the app's sounds through the parent's speakers. Every browser test now starts from `silent` in `test/browser/app.mjs`, and `test/silent.test.mjs` checks that. Never play a sound aloud on the computer without asking.
