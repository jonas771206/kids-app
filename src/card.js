// One word: its picture, a button for each letter and dot, and the arrow to slide along.
// The arrow is locked until every letter has been tapped. "tapped" holds the letters tapped so far.
import { el, icon, switchButton } from './dom.js';
import { createSlide } from './slide.js';
import { joinedSound, letterSound } from './words.js';

const REACHED_AT = 0.4; // how far into a letter the arrow counts as having reached it
const LETTER_MS = 700;  // the least time from one letter to the next, so that each can be heard. Higher is slower.
const STILL = 8;        // px. Smaller movements than this are a resting finger.

export function showCard(root, { word, position, total, pictures, alone = false, ground, speaker, tapped = new Set(), onNext, onBack, onHome, onPictures, onSlideComplete = () => {}, onLetter = () => {} }) {
  let finger = null; // the one pointer that drives the slide
  let box = null;    // where the arrow and letters are, measured when a slide starts
  let at = 0;        // where the arrow's circle is
  let target = 0;    // where the finger is; the circle follows it no faster than box.speed
  let frame = 0;
  let lit = 0;

  // Answers as the finger lands. The very first touch has to wait for the click, because iPads only allow sound then.
  function onTap(node, act) {
    let handled = false;
    node.addEventListener('pointerdown', e => {
      if (e.button || node.disabled) return; // some browsers send this to a disabled button too
      handled = finger !== null || speaker.ready();
      if (finger === null && handled) act();
    });
    node.addEventListener('click', e => {
      if (!(handled && e.detail)) act(); // no detail means a keyboard
      handled = false;
    });
    return node;
  }

  const letters = word.parts.map((part, i) =>
    onTap(el('button', { class: 'letter', 'aria-label': `Sound of ${part.text}` }, part.text, el('span', { class: 'dot' })), () => {
      slide.reset();
      place(0);
      light(letters[i]);
      const sound = speaker.play(letterSound(part));
      tapped.add(i);
      showTapped();
      onLetter(i, sound);
    }));

  function light(letter) {
    clearTimeout(lit);
    for (const l of letters) l.classList.toggle('lit', l === letter);
    if (letter) lit = setTimeout(light, 600);
  }

  const knob = el('span', { class: 'knob' });
  const fill = el('i', { class: 'fill' });
  const arrow = el('div', { class: 'arrow', role: 'slider', tabindex: 0, 'aria-label': 'Slide to hear the word', 'aria-valuemin': 0, 'aria-valuemax': word.parts.length },
    el('i'), fill, icon('next'), knob);
  const locked = () => tapped.size < letters.length;
  function showTapped() {
    letters.forEach((l, i) => l.classList.toggle('tapped', tapped.has(i)));
    arrow.setAttribute('aria-disabled', String(locked()));
  }
  showTapped();
  const place = x => { at = x; knob.style.left = fill.style.width = `${x}px`; };

  const slide = createSlide({
    count: word.parts.length,
    playLetter: i => speaker.play(letterSound(word.parts[i])),
    playStop: n => speaker.play(joinedSound(word, n)),
    stop: speaker.stop,
    onChange(reach) {
      letters.forEach((l, i) => l.classList.toggle('reached', i < reach));
      arrow.setAttribute('aria-valuenow', reach);
      arrow.setAttribute('aria-valuetext', word.parts.slice(0, reach).map(p => p.text).join('') || 'start');
    },
    onComplete: onSlideComplete,
  });

  function measure() {
    const { left, width } = arrow.getBoundingClientRect();
    const marks = letters.map(l => { const r = l.getBoundingClientRect(); return r.left + r.width * REACHED_AT - left; });
    const gaps = marks.slice(1).map((mark, i) => mark - marks[i]);
    box = { left, width, marks, speed: Math.min(width, ...gaps) / LETTER_MS };
  }
  const aim = e => { target = Math.max(0, Math.min(box.width, e.clientX - box.left)); };
  const reached = () => box.marks.filter(mark => at >= mark).length;

  // Moves the circle towards the finger, once per screen refresh for as long as the finger is down.
  function glide() {
    let last = performance.now(), rested = at;
    const step = now => {
      const passed = Math.max(0, Math.min(50, now - last)); // a hiccup must not make it jump
      last = now;
      place(Math.min(target, at + box.speed * passed)); // going back is not slowed down
      slide.move(reached());
      if (Math.abs(at - rested) >= STILL) { rested = at; slide.moving(); }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  const letGo = () => { finger = null; cancelAnimationFrame(frame); };

  arrow.addEventListener('pointerdown', e => {
    if (e.button || finger !== null || locked()) return;
    e.preventDefault();
    finger = e.pointerId;
    try { arrow.setPointerCapture(finger); } catch { /* the finger has already gone */ }
    light(null);
    measure();
    aim(e);
    place(Math.min(at, target)); // starting further back is not slowed down
    slide.down(reached());
    glide();
  });
  arrow.addEventListener('pointermove', e => { if (e.pointerId === finger) aim(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    arrow.addEventListener(type, e => {
      if (e.pointerId !== finger) return;
      letGo(); // the circle stays where it has got to
      slide.up();
    });
  }
  arrow.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step || finger !== null || locked()) return;
    e.preventDefault();
    measure();
    const n = Math.max(0, Math.min(word.parts.length, Number(arrow.getAttribute('aria-valuenow')) + step));
    place(n === 0 ? 0 : n === word.parts.length ? box.width : box.marks[n - 1]);
    slide.move(n);
  });

  const reset = () => { letGo(); slide.reset(); place(0); };
  slide.reset();
  addEventListener('resize', reset);

  const showPicture = pictures && word.picture;
  // In practice alone the picture waits, hidden, until the word is built.
  const picture = showPicture && onTap(el('button', { class: 'picture', disabled: alone, 'aria-label': 'Hear the word' }, el('img', { src: `./pictures/${word.picture}`, alt: '', draggable: 'false' })), () => {
    reset();
    speaker.play(joinedSound(word, word.parts.length));
  });

  const next = el('button', { class: 'round', 'aria-label': 'Next word', onclick: onNext }, icon('next'));

  const card = el('section', { class: `card ${showPicture ? '' : 'plain'}`, style: `--ground:${ground}; --letters:${Math.max(3, word.word.length)}` },
    picture || null,
    el('div', { class: 'page' },
      el('div', { class: 'top' },
        el('button', { class: 'round', 'aria-label': 'All words', onclick: onHome }, icon('home')),
        alone ? null : switchButton('Pictures', 'picture', pictures, onPictures)),
      el('div', { class: 'middle' }, el('div', { class: 'word', 'data-word': word.word }, ...letters), arrow),
      el('nav', {},
        el('button', { class: 'round', 'aria-label': 'Word before', disabled: position === 0, onclick: onBack }, icon('back')),
        el('div', { class: 'place', 'aria-hidden': 'true' }, ...Array.from({ length: total }, (_, i) => el('i', { class: i === position ? 'here' : null }))),
        next)));
  root.replaceChildren(card);

  return {
    // What to touch next: 'dot0', 'dot1' …, 'arrow' or 'next'.
    glow(target) {
      for (const node of card.querySelectorAll('.glow')) node.classList.remove('glow');
      const node = { arrow: knob, next }[target] ?? letters[Number(target.slice(3))].querySelector('.dot');
      node.classList.add('glow');
    },
    revealPicture() { if (picture) picture.disabled = false; },
    destroy() {
      removeEventListener('resize', reset);
      clearTimeout(lit);
      reset();
      card.remove();
    },
  };
}
