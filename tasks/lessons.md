# Lessons

Rules that came from a mistake, so that it does not happen again.

- Chrome can forget a service worker switch if the page asks for another file just after it. Let the page finish loading first, and repeat the update tests at least ten times after changing `src/offline.js` or `src/sw.js`.
