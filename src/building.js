// The rules for building a word from loose letters. No screen code.
// A tap does nothing while something is being said, so that every sound is heard. A wrong letter is never called wrong: it says its sound and stays, and then the word is said again.
//
// letters are those of the word, in order. tiles are the same letters, mixed.
// ask(), sayLetter(tile), sayWord() and sayWhole() return a promise that ends when it has been said: false if it was cut off.
// place(tile, at) puts a letter into the word. glow(at) marks the place to fill and lights up the loose letters, or lights up 'next', or nothing (null).
import { QUIET } from './counting.js';
import { shuffled } from './deck.js';

// Mixes the letters of a word, each { text, sound }. Never in the right order, because then no thinking would be needed.
export function mixed(letters) {
  const tiles = shuffled(letters);
  return tiles.every((tile, i) => tile.text === letters[i].text) ? [...tiles.slice(1), tiles[0]] : tiles;
}

export function createBuilding({ letters, tiles, ask, sayLetter, sayWord, sayWhole, place, glow }) {
  const used = new Set();
  let timer = 0;
  let reminded = false;
  let speaking = false;
  let over = false;
  const built = () => used.size === letters.length;

  function wait() {
    clearTimeout(timer);
    if (!over && !built() && !reminded && !speaking) timer = setTimeout(() => { reminded = true; listen(ask); }, QUIET);
  }

  async function listen(say) {
    clearTimeout(timer);
    speaking = true;
    await say();
    speaking = false;
    wait();
  }

  return {
    start() {
      glow(0);
      return listen(ask);
    },
    async touch(tile) {
      if (over || speaking || used.has(tile)) return;
      reminded = false;
      const at = used.size;
      if (tiles[tile] !== letters[at]) return listen(async () => await sayLetter(tile) && sayWord());
      used.add(tile);
      place(tile, at);
      if (!built()) {
        glow(at + 1);
        return listen(() => sayLetter(tile));
      }
      glow(null);
      await listen(async () => await sayLetter(tile) && sayWhole());
      if (!over) glow('next');
    },
    hear() { if (!over && !speaking) return listen(sayWord); },
    touched: wait,
    stop() { over = true; clearTimeout(timer); },
  };
}
