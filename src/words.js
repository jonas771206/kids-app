// Reads the word list. One row per word: word,set,letters,stops,picture
//   letters  the letters on each dot, with "=sound" where the sound has another name: c=k-a-t
//   stops    the joined parts the slide can say, from the second dot on: ca cat

export function parseWords(csv) {
  const [head, ...rows] = csv.split(/\r?\n/).filter(line => line.trim());
  const names = head.split(',');
  const seen = new Set();
  return rows.map(row => {
    const cell = Object.fromEntries(row.split(',').map((value, i) => [names[i], value.trim()]));
    const { word, set } = cell;
    if (seen.has(word)) throw new Error(`"${word}" is on the list twice`);
    seen.add(word);

    const parts = cell.letters.split('-').map(part => {
      const [text, sound = text] = part.split('=');
      return { text, sound };
    });
    if (parts.map(p => p.text).join('') !== word) throw new Error(`"${word}": the letters do not spell the word`);

    const stops = cell.stops.split(' ').filter(Boolean);
    const expected = parts.slice(1).map((_, i) => parts.slice(0, i + 2).map(p => p.text).join(''));
    if (stops.join(' ') !== expected.join(' ')) throw new Error(`"${word}": the stops should be "${expected.join(' ')}"`);

    return { word, set, parts, stops, picture: cell.picture || null };
  });
}

export const letterSound = part => `letters/${part.sound}.mp3`;

// The sound for the first n dots joined together. One dot is just its own sound.
export const joinedSound = (w, n) =>
  n === 1 ? letterSound(w.parts[0]) : n === w.parts.length ? `words/${w.word}.mp3` : `stops/${w.stops[n - 2]}.mp3`;

export const soundsFor = w => [...w.parts.map(letterSound), ...w.stops.map((_, i) => joinedSound(w, i + 2))];
