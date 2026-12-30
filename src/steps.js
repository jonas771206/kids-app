// The rules for tapping and counting in steps, as in adding and taking away. No screen code.
// Each step counts from one, and only things it may use that no step has used yet. A tap does nothing while a number is being said.
//
// A step: { may(i), need, line, always }. The line says what to do: on the first puzzle, or always, and once more after a quiet time.
// sayNumber(n) and sayLine(line) return promises.
import { QUIET } from './counting.js';

export function createSteps({ steps, first, sayNumber, sayLine, onCount, onStep, onDone }) {
  const used = new Set();
  let at = 0;
  let count = 0;
  let timer = 0;
  let reminded = false;
  let speaking = false;
  let over = false;

  function wait() {
    clearTimeout(timer);
    if (!over && !reminded) timer = setTimeout(() => { reminded = true; sayLine(steps[at].line); }, QUIET);
  }

  function open(step) {
    at = step;
    count = 0;
    onStep(at);
    if (steps[at].always || (first && at === 0)) sayLine(steps[at].line);
    wait();
  }

  return {
    start() { open(0); },
    async touch(i) {
      if (over || speaking || used.has(i) || !steps[at].may(i)) return;
      used.add(i);
      count += 1;
      reminded = false;
      wait();
      onCount(i, count, at);
      speaking = true;
      await sayNumber(count);
      speaking = false;
      if (over || count < steps[at].need) return;
      if (at + 1 < steps.length) return open(at + 1);
      over = true;
      clearTimeout(timer);
      onDone();
    },
    touched: wait,
    stop() { over = true; clearTimeout(timer); },
  };
}
