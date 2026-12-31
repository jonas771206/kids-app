// The speed targets a parent agreed to on 2026-12-31. docs/PRODUCT.md explains them. Do not raise one without asking.
const TARGETS = [
  { name: 'First load', key: 'load', most: 1000, show: v => `${Math.round(v)} ms` },
  { name: 'Download', key: 'download', most: 20e6, show: v => `${(v / 1e6).toFixed(1)} MB` },
  { name: 'Tap to sound', key: 'tap', most: 100, show: v => `${Math.round(v)} ms` },
];

// Says which targets are missed. A number that could not be measured counts as missed.
export const missed = measured => TARGETS.filter(t => !(measured[t.key] <= t.most))
  .map(t => `${t.name}: ${measured[t.key] === undefined ? 'could not be measured' : t.show(measured[t.key])}, and the target is at most ${t.show(t.most)}`);
