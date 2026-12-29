// The rules for counting a group of things. No screen code.
// Each thing counts once, in any order, but not while a number is still being said, so that every number is heard. The number after the last one is the total, so it is said again on its own.
//
// sayNumber(n) returns a promise of 'ended', 'stopped' or 'failed'. sayHint() says what to do.

export const QUIET = 8000; // ms without a touch before the voice repeats what to do, once
const PAUSE = 350;  // ms between the last number and the total

export const numberSound = word => `numbers/${word}.mp3`;
export const thingPicture = thing => `${thing}.webp`;

export function createCounting({ total, firstGroup, sayNumber, sayHint, onCount, onTotal }) {
  const counted = new Set();
  let timer = 0;
  let reminded = false;
  let speaking = false;
  let over = false;

  function wait() {
    if (counted.size === total) return; // the timer now belongs to the total
    clearTimeout(timer);
    if (!over && !reminded) timer = setTimeout(() => { reminded = true; sayHint(); }, QUIET);
  }

  return {
    start() {
      if (firstGroup) sayHint();
      wait();
    },
    async touch(i) {
      if (over || speaking || counted.has(i)) return;
      counted.add(i);
      const n = counted.size;
      clearTimeout(timer);
      reminded = false;
      wait();
      onCount(i, n);
      speaking = true;
      await sayNumber(n);
      speaking = false;
      if (over || n < total) return;
      timer = setTimeout(() => { onTotal(); sayNumber(total); }, PAUSE);
    },
    touched: wait,
    stop() { over = true; clearTimeout(timer); },
  };
}

// How many things go in each row, so that a group is easy to take in.
export const ROWS = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [3, 3, 3], 10: [5, 5] };
