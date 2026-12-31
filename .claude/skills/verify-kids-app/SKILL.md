---
name: verify-kids-app
description: Check a change to the Sound It Out kids app and prove that it works. Use before saying that any change to the app, its words, sounds or pictures is done, before opening a pull request, and when a parent pastes answers from the listening page.
---

# Verify the kids app

## The loop

1. Find the screens your change touches in `references/screens.md`, and read what usually breaks there.
2. While working: `npm run check -- --quick`.
3. When you think it is done: `npm run check`. It takes three to four minutes.
4. If it ends with 1, find the cause, fix it, and go back to step 3.
5. **Stop after three tries at the same problem.** Say what you tried, what you saw and what you think the cause is. Never weaken a test or a limit to get past it.
6. Look at the pictures in `report/screens/` yourself. The tests cannot see that something is ugly or confusing.
7. Send the parent `report/index.html`, with one sentence on what changed and the "Not checked" list.

How it ends: 0 is fine, 1 needs work, 2 means only a parent's ear is missing.

## New or changed sounds

Once per machine: `tools/sounds/setup.sh` (about 1 GB). `tools/sounds/README.md` says how to make a sound.

1. Make them, then run `npm run check -- --quick`.
2. For each doubt, change that sound's settings in `tools/sounds/make.py` and make it again. At most three tries each, then leave the best one for the parent and say so.
3. Send `report/listen.html`. It opens on a phone or iPad. The parent plays each sound, chooses, and pastes the answers into the chat.
4. Save the pasted text to a file and run `node scripts/approve.mjs --answer FILE`. It refuses a sound that changed since it was heard.
5. Make the ones marked "redo" again, using the parent's note, and start over at step 1 for those.

What the computer's ear is worth: on 30 words, it noticed 14 made without this app's hand-tuned settings, and it doubts about 1 in 20 words that a parent approved. It cannot judge letters or starts of words at all. So no doubt does not mean right, and a doubt does not mean wrong.

To list doubts about sounds that are already approved: `tools/sounds/work/venv/bin/python tools/sounds/check.py --all`.

## Keep it true

When a screen changes, change `references/screens.md` in the same pull request.
