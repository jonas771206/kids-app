# Screens

What a child or parent can do on each screen, which test covers it, and what usually breaks. Browser tests are in `test/browser/`.

## Start page (`src/home.js`)

- One large button starts six words, picked by chance. No word comes back before every other word has had its turn (`src/deck.js`).
- A switch hides or shows pictures, and is remembered.
- A line for the adult says whether the app is saved for use without internet.
- Tests: `home.spec.mjs`, `test/deck.test.mjs`
- Breaks: saved settings that are damaged or blocked; anything that needs scrolling.

## Word card (`src/card.js`, `src/practice.js`, `src/slide.js`)

- Each letter says its sound when tapped. The arrow stays locked until all have been tapped, in any order.
- Sliding says each letter, then the joined part where the finger rests, then the whole word at the end.
- A glow and a voice show the next step. The spoken instructions are for the first word only. After 8 quiet seconds the step is repeated once.
- The picture shows from the start, and says the word only once it is built.
- Tests: `card.spec.mjs`, `practice.spec.mjs`, `test/slide.test.mjs`, `test/practice.test.mjs`
- Breaks: very fast slides, a second finger or a palm, turning the iPad halfway, a double tap just after the page opens, a part still said after leaving the word.

## Ending (`src/ending.js`)

- Shows all the words of the round. Tapping one says it. Then six more words, or the start page.
- Tests: `practice.spec.mjs`
- Breaks: a double tap on "next" that skips it; words without a picture.

## Sound (`src/speaker.js`)

- Only one sound at a time. iPads pause audio when locked, and every touch wakes it again.
- Tests: `test/speaker.test.mjs`, `card.spec.mjs`
- Breaks: the first touch after a lock. Only a real iPad shows this for certain.

## Without internet, and updates (`src/offline.js`, `src/sw.js`)

- Everything is saved after the first opening. An update waits until the app is opened again, and never interrupts a word.
- Tests: `offline.spec.mjs`. Repeat the update tests at least ten times after a change here.
- Breaks: files from two versions mixed after an update, mostly in Safari.

## Words, sounds and pictures (`data/words.csv`, `assets/`)

- The build refuses anything missing, and any sound that changed since a parent approved it.
- Tests: `test/words.test.mjs`, `test/build.test.mjs`
- Breaks: words that sound alike in this voice (short "i" and "e", short "o" and "u"); an extra puff at the end ("tub it"); a hum at the start ("uh-lap").
