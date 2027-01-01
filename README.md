# Sound It Out

An iPad app that helps young children learn to read. A child taps each letter to hear its sound, then slides along an arrow to build the whole word. The arrow unlocks once every letter has been tapped. Children can also build a word themselves from its loose letters. It also has six math activities: counting to 10, which group has more or less, plus, minus, what comes next in a row, and which bar is longer or shorter. It has no ads, accounts or tracking, and it works without internet.

## Trying it on a computer

You need Node 22 or newer.

```
npm install
npm run build -- --draft
node scripts/serve.mjs
```

`npm test` checks the rules. `npm run test:browser` checks the app in real browsers, after `npx playwright install chromium webkit`.

## Checking a change

`npm run check` runs every check and writes `report/index.html`, with pictures and a recording of the app. If there are new sounds, it also writes `report/listen.html`, for a parent to hear and approve them on a phone or iPad.

`npm run measure` shows how fast the app opens and answers a tap, and how much an iPad downloads, and whether that meets the targets in `docs/PRODUCT.md`.

## Adding a word

1. Make its sounds, or record them. See `tools/sounds/README.md`.
2. Run `npm run check`, listen to them in `report/listen.html`, and pass the answers to `node scripts/approve.mjs --answer`.
3. Add its row to `data/words.csv`, and its picture, if any, to `assets/pictures/`.
4. Run `npm run build`. It lists anything that is missing or not approved.

## Counting

`data/counting.json` lists the number words and the pictures to count. Each number needs an approved sound in `assets/sounds/numbers/`. Each thing needs a scene behind it, from `assets/scenes/`. Keep loose objects such as shells or stones out of these scenes, because a child may count them.

## The other math activities

`src/puzzles.js` makes their puzzles by chance, from the same things and scenes as counting. How hard they are is set at its top. Every thing to count also has to be a word in `data/words.csv`, because "What comes next?" says its name.

## Credits

The letters are set in [Andika](https://software.sil.org/andika/) by SIL International, under the SIL Open Font License. The voice is [Kokoro](https://github.com/thewh1teagle/kokoro-onnx).
