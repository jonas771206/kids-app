// The rules for sliding along the arrow. No screen code.
// "reach" is how many dots the arrow has got to. Dots it has not reached are never heard.
//
// Passing a dot plays its letter. When the arrow stops, the joined part plays: "bu", then "bug".
// playLetter(i) and playStop(n) return a promise of 'ended', 'stopped' or 'failed'.

const REST = 550; // ms without moving before the arrow counts as stopped

export function createSlide({ count, playLetter, playStop, stop, onChange, onComplete }) {
  let reach = 0;
  let said = 0;      // the joined part already heard in this pull
  let letter = null; // the letter sound still playing, if any
  let timer = 0;
  let turn = 0;      // goes up whenever a part that is waiting should be forgotten

  const cancel = () => { turn++; clearTimeout(timer); };

  async function speak() {
    cancel();
    if (!reach || said === reach) return;
    const mine = turn, n = reach;
    if (letter && (await letter) === 'stopped') return;
    if (mine !== turn) return;
    said = n;
    letter = null;
    if (n === 1) { playLetter(0); return; } // one dot joined is just its own sound
    playStop(n);
    if (n === count) onComplete();
  }

  function go(next) {
    const forward = next > reach;
    reach = next;
    said = 0;
    cancel();
    if (forward) {
      letter = playLetter(next - 1);
      if (next === 1) said = 1;
    }
    onChange(reach);
    if (reach) timer = setTimeout(speak, REST);
  }

  return {
    down(next) {
      cancel();
      if (next !== reach) return go(next);
      said = 0;
      if (reach) timer = setTimeout(speak, REST);
    },
    move(next) { if (next !== reach) go(next); },
    // The arrow is still on its way, so it is too early to say the joined part.
    moving() {
      if (!reach || said === reach) return;
      cancel();
      timer = setTimeout(speak, REST);
    },
    up: speak,
    reset() {
      cancel();
      stop();
      reach = said = 0;
      letter = null;
      onChange(0);
    },
  };
}
