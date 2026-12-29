# Screens

What a child or parent can do on each screen, which test covers it, and what usually breaks. Browser tests are in `test/browser/`.

## Start page (`src/home.js`)

- Two large buttons: "abc" starts six words, "123" opens the math page. Words and puzzles are picked by chance. No word comes back before every other word has had its turn (`src/deck.js`).
- A friend stands on each button, and two clouds drift. They are only decoration: touching them does nothing.
- A switch hides or shows pictures, and is remembered.
- A line for the adult says whether the app is saved for use without internet.
- Tests: `home.spec.mjs`, `test/deck.test.mjs`
- Breaks: saved settings that are damaged or blocked; anything that needs scrolling; decoration that covers a button.

## Word card (`src/card.js`, `src/practice.js`, `src/slide.js`)

- Each letter says its sound when tapped. The arrow stays locked until all have been tapped, in any order.
- Sliding says each letter, then the joined part where the finger rests, then the whole word at the end.
- A glow and a voice show the next step. The spoken instructions are for the first word only. After 8 quiet seconds the step is repeated once.
- The picture shows from the start, and says the word only once it is built.
- Tests: `card.spec.mjs`, `practice.spec.mjs`, `test/slide.test.mjs`, `test/practice.test.mjs`
- Breaks: very fast slides, a second finger or a palm, turning the iPad halfway, a double tap just after the page opens, a part still said after leaving the word.

## Math page (`src/math.js`)

- Six large buttons: counting, and the five activities below. Each shows a small piece of its activity.
- Tests: `math.spec.mjs`

## Counting (`src/group.js`, `src/counting.js`)

- A group of one thing, from 1 to 10, in front of a scene that fits it (`scenes` in `data/counting.json`). Tapping a thing says the next number, in any order. A tap does nothing while a number is still being said, so kids cannot rush. It gets a white circle and never counts twice.
- As the last one is tapped, the number appears large on a yellow block: on the right, or below the things when the iPad is upright. Then it is said again, and "next" glows.
- Six different groups in a round, from small to large, each with another thing. "Tap and count" is said on the first group only, and once more after 8 quiet seconds.
- Tests: `counting.spec.mjs`, `test/counting.test.mjs`, and one in `offline.spec.mjs`
- Breaks: a finger that moves or lifts just after the last number; a double tap on "Count" that counts something; "10", the widest number, beside the things; leaving before the number is said again.

## The five math activities (`src/activities.js`, puzzles in `src/puzzles.js`)

- Six puzzles in a round, from easy to hard. The question is said on the first puzzle, and once more after 8 quiet seconds.
- Pick one answer (`src/choosing.js`, `src/choices.js`): "Which has more?", "What comes next?", "Which is longer?". A wrong pick is never called wrong. For "more" the voice counts both groups, for the others it asks again. No pick counts until that is over.
- Tap and count (`src/steps.js`, `src/sums.js`): "Put together" and "Take away". The answer appears with the last tap, not after the voice. "Take two away" is said on every puzzle, because the number changes.
- Tests: `math.spec.mjs`, `test/puzzles.test.mjs`, `test/choosing.test.mjs`, `test/steps.test.mjs`
- Breaks: a pattern with two possible answers; 5 + 5 when the iPad is upright; leaving, or locking the iPad, while the voice counts; a double tap that picks an answer.

## Ending (`src/ending.js`)

- Shows all the words of the round, all the numbers, or the answers of the puzzles. Tapping one says it. Then six more, or the start page.
- Tests: `practice.spec.mjs`, `counting.spec.mjs`
- Breaks: a double tap on "next" that skips it; words without a picture.

## Sound (`src/speaker.js`)

- Only one sound at a time. iPads pause audio when locked, and every touch wakes it again.
- Tests: `test/speaker.test.mjs`, `card.spec.mjs`
- Breaks: the first touch after a lock. Only a real iPad shows this for certain.

## Without internet, and updates (`src/offline.js`, `src/sw.js`)

- Everything is saved after the first opening. An update waits until the app is opened again, and never interrupts a word.
- Tests: `offline.spec.mjs`. Repeat the update tests at least ten times after a change here.
- Breaks: files from two versions mixed after an update, mostly in Safari.

## Words, numbers, sounds and pictures (`data/words.csv`, `data/counting.json`, `assets/`)

- The build refuses anything missing, and any sound that changed since a parent approved it.
- Tests: `test/words.test.mjs`, `test/build.test.mjs`
- Breaks: words that sound alike in this voice (short "i" and "e", short "o" and "u"); an extra puff at the end ("tub it"); a hum at the start ("uh-lap", "uh-six").
