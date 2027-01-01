# Product

What the app is for and how it teaches. **Question** marks a guess that a parent has not confirmed.

## Who it is for

Children in preschool and kindergarten, usually with an adult beside them, sometimes alone. It works if a child gets from separate sounds to the whole word without being told the answer. It fails if it teaches a wrong sound, lets a child guess from the picture, or feels like a noisy game.

## Rules a parent has set

Changing any of these needs a parent's yes first.

**Reading**
- Letters say their sound, never their name. Only words where every letter makes its one usual sound are in the list.
- Every letter is tapped before the arrow unlocks. The arrow then says only the part the finger has reached: "b", "bu", "bug".
- The arrow has a top speed, 0.3 seconds a letter, chosen by trying several.
- One button starts six words picked by chance from the whole list. A glow and a voice guide every word; there is no separate mode for practicing alone.
- Words have three letters at first. A "4-letter words" switch mixes in the longer ones. An adult decides when, and the iPad remembers it.
- Pictures are on at first. When on, they show the whole time. A switch hides them.
- Words that end in "p" all end like "top".

**Building words**
- The voice says "Build the word" and then the word, on every page. The child puts its loose letters in order.
- Only the letters of the word are there, mixed, and none extra at first.
- A tap says the letter's sound. A letter that does not come next stays where it is, and the word is said again.
- At the end every sound is said once more, then the word. The 4-letter and picture switches count here too.

**Math**
- Each number is said to its end before the next tap counts.
- The answer appears at the tap that finishes it, not after the voice.
- Every page says its task, not only the first of a round.
- The comparing pages ask for more or less, longer or shorter, by chance.
- Plus and minus show everything at once, with the numbers below and signs as large as the things. The voice says "one, plus, two, equals", and the child picks from three answers.

**Sounds:** none goes into the app before a parent has heard and approved it.

**Later, only when a parent brings it up:** saying words into a microphone, letter pairs such as "oy", higher grades, a real App Store app.

## Speed

Measured on 2026-12-30 with `npm run measure`, in Chromium on a cloud computer. A parent agreed to the targets on 2026-12-31. `npm run check` fails when one is missed.

| | Now | Target |
| --- | --- | --- |
| First load: the start button can be pressed, nothing saved yet, 10 Mbit/s | 0.5 s | at most 1 s |
| Download: everything saved on the iPad | 14.2 MB | at most 20 MB |
| Tap to sound: finger lands until the letter is heard | about 0.05 s | at most 0.1 s |

"Tap to sound" is the middle of about 20 taps, and includes the quiet start of each recording. It leaves out what the iPad's own sound system adds. An update downloads everything again, not only what changed.

## Questions

1. Is a wrong pick in math handled well? The voice helps, and never says "wrong".
2. Are groups up to 6 to compare, and sums up to 10, the right difficulty?
3. Do scores, stars and timers stay out for good? They are out now, as a choice of the builder.
