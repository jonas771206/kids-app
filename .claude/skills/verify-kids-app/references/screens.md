# Screens

What a child or parent can do on each screen, which test covers it, and what usually breaks. Browser tests are in `test/browser/`.

## Start page (`src/home.js`)

- Three large buttons: "abc" starts six words to read, the letter tiles start six words to build, and "123" opens the math page. Words and puzzles are picked by chance. No word comes back before every other word has had its turn (`src/deck.js`). The things, totals and sums in math follow the same rule, but their lists are so short that a few return in the next round.
- A friend stands on each button, and touching it does the same as the button. Two clouds drift; they are only decoration.
- Words have three letters. A switch, off at first, adds the 4-letter ones, and is remembered.
- A switch hides or shows pictures, and is remembered.
- A line for the adult says whether the app is saved for use without internet.
- Tests: `home.spec.mjs`, `test/deck.test.mjs`
- Breaks: saved settings that are damaged or blocked; anything that needs scrolling; decoration that covers a button.

## Word card (`src/card.js`, `src/practice.js`, `src/slide.js`)

- Each letter says its sound when tapped. The arrow stays locked until all have been tapped, in any order.
- The path of the arrow is pale while locked, and dark once it can be used (`see.spec.mjs`).
- Sliding says each letter, then the joined part where the finger rests, then the whole word at the end.
- A glow and a voice show the next step. The spoken instructions are for the first word only. After 8 quiet seconds the step is repeated once.
- The picture shows from the start, and says the word only once it is built.
- Tests: `card.spec.mjs`, `practice.spec.mjs`, `test/slide.test.mjs`, `test/practice.test.mjs`
- Breaks: very fast slides, a second finger or a palm, turning the iPad halfway, a double tap just after the page opens, a part still said after leaving the word.

## Building a word (`src/builder.js`, rules in `src/building.js`)

- "Build the word" and then the word is said on every page, and once more after 8 quiet seconds. The loose letters glow together, and the place to fill has a red rim.
- The loose letters are those of the word, never in the right order. A tap says the letter. The next letter moves into its place at the tap; any other stays, and the word is said again.
- A tap does nothing while something is being said. After the last letter, every sound and then the word is said, and "next" glows.
- The picture says the word again, whenever nothing else is being said. Without a picture, a round button does.
- Tests: `build.spec.mjs`, `test/building.test.mjs`
- Breaks: two equal letters ("mom"); a double tap on the start button that puts a letter in; leaving, or locking the iPad, while the word is said; four letters on a narrow iPad.

## Math page (`src/math.js`)

- Six large buttons: counting, and the five activities below. Each shows a small piece of its activity.
- Tests: `math.spec.mjs`

## Counting (`src/group.js`, `src/counting.js`)

- A group of one thing, from 1 to 10, in front of a scene that fits it (`scenes` in `data/counting.json`). Tapping a thing says the next number, in any order. A tap does nothing while a number is still being said, so kids cannot rush. It gets a white circle and never counts twice.
- As the last one is tapped, the number appears large on a yellow block: on the right, or below the things when the iPad is upright. Then it is said again, and "next" glows.
- Six different groups in a round, from small to large, each with another thing. "Tap and count" is said on every group, and once more after 8 quiet seconds.
- Tests: `counting.spec.mjs`, `test/counting.test.mjs`, and one in `offline.spec.mjs`
- Breaks: a finger that moves or lifts just after the last number; a double tap on "Count" that counts something; "10", the widest number, beside the things; leaving before the number is said again.

## The five math activities (`src/activities.js`, puzzles in `src/puzzles.js`)

- Six puzzles in a round, from easy to hard. Every puzzle says its question, and says it once more after 8 quiet seconds.
- The child picks one answer (`src/choosing.js`). Nothing can be picked before the question has been said. A wrong pick is never called wrong: the voice helps, and then the child tries again.
- "More or less?" and "Longer or shorter?" ask one of their two questions by chance, each three times in a round (`src/choices.js`). After a wrong pick, "more or less" counts both groups and asks again.
- "Put together" and "Take away" show the things, the numbers below them and signs as large as the things. The voice says "one, plus, two, equals", and the child picks from three numbers (`src/sums.js`). A number below the things can be tapped to hear it. A wrong pick counts the things that make the answer. The answer appears at the tap, and then the whole sum is said.
- Tests: `math.spec.mjs`, `test/puzzles.test.mjs`, `test/choosing.test.mjs`
- Breaks: a pattern with two possible answers; 10 - 5 when the iPad is upright; a question that does not fit the right answer; leaving, or locking the iPad, while the voice counts; a double tap that picks an answer.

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
