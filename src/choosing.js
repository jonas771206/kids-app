// The rules for picking one answer. No screen code.
// A wrong pick is never called wrong: the child gets help, and can try again once it has been said to its end, so that guessing fast does not pay.
//
// ask() says the question. help() returns a promise that ends with the help.
import { QUIET } from './counting.js';

export function createChoosing({ right, first, ask, help, onRight }) {
  let timer = 0;
  let reminded = false;
  let helping = false;
  let over = false;

  function wait() {
    clearTimeout(timer);
    if (!over && !reminded && !helping) timer = setTimeout(() => { reminded = true; ask(); }, QUIET);
  }

  return {
    start() {
      if (first) ask();
      wait();
    },
    async touch(i) {
      if (over || helping) return;
      reminded = false;
      clearTimeout(timer);
      if (i === right) { over = true; onRight(); return; }
      helping = true;
      await help();
      helping = false;
      wait();
    },
    touched: wait,
    stop() { over = true; clearTimeout(timer); },
  };
}
