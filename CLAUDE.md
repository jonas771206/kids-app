# Sound It Out

An iPad app that teaches young children to read by sounding out words. `README.md` says how it is built.

## Before saying that something is done

Follow `.claude/skills/verify-kids-app/SKILL.md`: run `npm run check`, fix what it finds, run it again. Show the result, not a promise. Always pass on its "Not checked" list.

## Only a parent decides

- **Whether a sound is right.** Run `scripts/approve.mjs` only with a parent's own answer about those exact recordings. Never edit `data/approved-sounds.json` by hand.
- **Merging into `main`,** because that publishes the app.
- **How the app teaches:** order of steps, timing, voice lines, which words. Propose it, with a picture or recording.

## When a parent corrects something

Do not only fix it. Make the same mistake impossible or noticed, with the first of these that works:

1. Change the code so that it cannot happen.
2. Add a test in `test/`, and see it fail without the fix.
3. Add a line to `tasks/lessons.md`.

Read `tasks/lessons.md` before starting work.
