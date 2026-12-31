// Picks words by chance, like dealing from a shuffled pack: every word has its turn before any comes back.
export function createDeck(words) {
  let left = [];
  return {
    deal(count) {
      if (left.length < count) left = shuffled(words);
      return left.splice(0, count);
    },
  };
}

// Words of up to three letters come first. An adult adds the longer ones with a switch.
export const isShort = word => word.word.length <= 3;

function shuffled(list) {
  const pack = [...list];
  for (let i = pack.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pack[i], pack[j]] = [pack[j], pack[i]];
  }
  return pack;
}
