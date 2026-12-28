# Lessons

Rules that came from a mistake, so that it does not happen again.

- Chrome can forget a service worker switch if the page asks for another file just after it. Let the page finish loading first, and repeat the update tests at least ten times after changing `src/offline.js` or `src/sw.js`.
- When the start of a word has its own `START_FOR` setting in `tools/sounds/make.py`, the whole word usually needs it too. "gru" and "las" had one, but "grub" and "last" did not, and were heard as "a grub" and "alas". `npm run check` now notices this in new words.
- Never let a browser test race a sound. A slow machine can take half a second between two steps, so do both inside the page (see "leaving a word" in `test/browser/card.spec.mjs`).
