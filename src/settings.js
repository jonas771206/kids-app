// The only thing the app remembers, kept on this iPad.
const DEFAULTS = { pictures: true, fourLetters: false };

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('settings')) ?? {};
    return Object.fromEntries(Object.entries(DEFAULTS).map(([name, value]) => [name, typeof saved[name] === typeof value ? saved[name] : value]));
  } catch { return { ...DEFAULTS }; }
}

export function saveSettings(settings) {
  try { localStorage.setItem('settings', JSON.stringify(settings)); } catch { /* works without remembering */ }
}
