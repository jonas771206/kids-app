// The rules for picking one answer. No screen code.
// Nothing can be picked before the question has been said to its end. A wrong pick is never called wrong: the child gets help, and can try again once that has been said too. So guessing fast does not pay.
//
// ask() says the question and help() gives the help. Both return a promise that ends when it has been said.
import { QUIET } from './counting.js';

export function createChoosing({ right, ask, help, onRight }) {
  let timer = 0;
  let reminded = false;
  let speaking = false;
  let over = false;

  function wait() {
    clearTimeout(timer);
    if (!over && !reminded && !speaking) timer = setTimeout(() => { reminded = true; listen(ask); }, QUIET);
  }

  async function listen(say) {
    clearTimeout(timer);
    speaking = true;
    await say();
    speaking = false;
    wait();
  }

  return {
    start: () => listen(ask),
    async touch(i) {
      if (over || speaking) return;
      reminded = false;
      if (i !== right) return listen(help);
      over = true;
      clearTimeout(timer);
      onRight();
    },
    // For anything else that can be tapped to hear it.
    hear(act) { if (!speaking) act(); },
    touched: wait,
    stop() { over = true; clearTimeout(timer); },
  };
}
