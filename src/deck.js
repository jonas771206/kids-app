// Picks words by chance, like dealing from a shuffled pack: every word has its turn before any comes back.
export function createDeck(words) {
  let left = shuffled(words);
  let last = []; // the round before
  return {
    // `allowed` says which words may come now. The others keep their turn for later.
    deal(count, allowed = () => true) {
      const dealt = left.filter(allowed).splice(0, count);
      left = left.filter(word => !dealt.includes(word));
      if (dealt.length < count) { // all have had their turn, so start again
        const late = [...dealt];
        const missing = count - late.length;
        const again = shuffled(words.filter(word => allowed(word) && !late.includes(word)));
        // Those from the round before come last, unless that forces the whole round: then the same ones would meet every time.
        const others = again.filter(word => !last.includes(word));
        const forced = !late.length && others.length === missing;
        dealt.push(...(forced ? again : [...others, ...again.filter(word => last.includes(word))]).slice(0, missing));
        left = [...shuffled([...left, ...again.filter(word => !dealt.includes(word))]), ...shuffled(late)];
      }
      last = [...dealt];
      return dealt;
    },
  };
}

// Words of up to three letters come first. An adult adds the longer ones with a switch.
export const isShort = word => word.word.length <= 3;

export function shuffled(list) {
  const pack = [...list];
  for (let i = pack.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pack[i], pack[j]] = [pack[j], pack[i]];
  }
  return pack;
}
