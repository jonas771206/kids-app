// Answers as the finger lands. The very first touch has to wait for the click, because iPads only allow sound then.
// While busy() is true, touches are ignored.
export function answerTouch(node, act, { ready, busy }) {
  let handled = false;
  node.addEventListener('pointerdown', e => {
    if (e.button || node.disabled) return; // some browsers send this to a disabled button too
    const ignore = busy();
    handled = ignore || ready();
    if (!ignore && handled) act();
  });
  node.addEventListener('click', e => {
    if (!(handled && e.detail)) act(); // no detail means a keyboard
    handled = false;
  });
  return node;
}
