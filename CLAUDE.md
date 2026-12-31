# Sound It Out

An iPad app that teaches young children to read by sounding out words. `README.md` says how it is built. Read the page that fits your change before you start, and correct it in the same pull request when it is no longer true:

- `docs/PRODUCT.md`: who it is for, how it teaches, and the speed targets
- `docs/DESIGN.md`: how it looks and answers a touch
- `docs/SECURITY.md`: what it stores and sends, and what must never be added

## Before saying that something is done

Follow `.claude/skills/verify-kids-app/SKILL.md`: run `npm run check`, fix what it finds, run it again. Show the result, not a promise. Always pass on its "Not checked" list.

## Before every pull request

Run `/code-review medium` on the change, and fix what is real. Check each finding against the code first; say which ones you left and why.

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
