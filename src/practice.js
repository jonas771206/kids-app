// The rules that guide a child through a word: what to glow, say and show next. No screen code.
// The glow marks the first letter not tapped yet, then the arrow, then the next button.
//
// say('tap' | 'slide'), glow('dot0' | 'dot1' … | 'arrow' | 'next'), reveal() lets the picture say the word.

const QUIET = 8000; // ms without a touch before the voice repeats the step, once

export function createPractice({ count, firstWord, say, glow, reveal }) {
  const tapped = new Set();
  let step = null; // 'tap', 'slide' or, when there is nothing left to do, null
  let dot = 0;
  let reminded = false;
  let timer = 0;

  function wait() {
    clearTimeout(timer);
    if (step && !reminded) timer = setTimeout(() => { reminded = true; say(step); }, QUIET);
  }
  function show(target, line) {
    const announce = firstWord && line !== step;
    step = line;
    reminded = false;
    glow(target);
    if (announce) say(line);
    wait();
  }

  return {
    start() { show('dot0', 'tap'); },
    letter(i) {
      if (step !== 'tap') return;
      tapped.add(i);
      const before = dot;
      while (tapped.has(dot)) dot++;
      if (dot === count) show('arrow', 'slide');
      else if (dot !== before) show(`dot${dot}`, 'tap');
    },
    slideComplete() {
      if (step !== 'slide') return;
      step = null;
      clearTimeout(timer);
      reveal();
      glow('next');
    },
    touched: wait,
    stop() { step = null; clearTimeout(timer); },
  };
}
