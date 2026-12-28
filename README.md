# Sound It Out

An iPad app that helps young children learn to read. A child taps each letter to hear its sound, then slides along an arrow to build the whole word. The arrow unlocks once every letter has been tapped. It also has a counting activity, where a child taps each thing in a group and hears the numbers up to 10. It has no ads, accounts or tracking, and it works without internet.

## Trying it on a computer

You need Node 22 or newer.

```
npm install
npm run build -- --draft
node scripts/serve.mjs
```

`npm test` checks the rules. `npm run test:browser` checks the app in real browsers, after `npx playwright install chromium webkit`.

## Adding a word

1. Make its sounds, or record them. See `tools/sounds/README.md`.
2. Listen to them, then approve them with `node scripts/approve.mjs`.
3. Add its row to `data/words.csv`, and its picture, if any, to `assets/pictures/`.
4. Run `npm run build`. It lists anything that is missing or not approved.

## Counting

`data/counting.json` lists the number words and the pictures to count. Each number needs an approved sound in `assets/sounds/numbers/`.

## Credits

The letters are set in [Andika](https://software.sil.org/andika/) by SIL International, under the SIL Open Font License. The voice is [Kokoro](https://github.com/thewh1teagle/kokoro-onnx).
