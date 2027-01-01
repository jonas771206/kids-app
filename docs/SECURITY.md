# Security and privacy

What the app stores and sends, and what must never be added. **Question** marks a guess that a parent has not confirmed.

## What it stores

Only on the iPad, and gone when the app or its website data is deleted:

- Two settings: pictures on or off, and 4-letter words on or off (`src/settings.js`).
- A copy of the app itself, so that it works without internet (`src/sw.js`).

It does not remember the child, the words done, any answers or how long anyone played. There are no cookies.

## What it sends

Nothing about the child or how the app is used. It only asks its own web address for its own files.

- `src/index.html` has a rule (Content-Security-Policy) that stops the page from loading from another address, or sending to one in the background. It does not stop a link or a form that leads away, so never add those.
- A test in `test/browser/offline.spec.mjs` fails if another address is asked for anything while a word, a word to build and each of the six math activities are opened and the app is saved.
- The app contains no code from others. Playwright is used only for testing, and is not published.

GitHub hosts the app and [logs the internet address of every visitor](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) for security. The app cannot turn that off.

## What everyone can see

The code, its history, the pictures, the sounds and the app are public. So never put these in the repository, a pull request or a report attached to one:

- names, ages, photos or voices of children, or where they live or go to school
- keys or passwords, such as those for making pictures
- a teacher's worksheets, or anything else that belongs to someone else

## Never add

- Ads, or anything to buy
- Accounts, sign-in, or asking for a name, age or email
- Tracking, analytics or crash reports sent anywhere
- Scripts, fonts, pictures or sounds loaded from another address
- Links out of the app, chat, sharing, or anything made by strangers
- Camera, location, contacts or notifications
- Tricks that keep a child playing: streaks, countdowns, prizes by chance

A parent asked that ads, accounts, tracking and data collection never come in without their yes. The rest of the list is the builder's proposal; see question 1.

## Microphone

Not used. Speaking practice is an idea for later. A child's voice [counts as personal information](https://www.ftc.gov/news-events/news/press-releases/2017/10/ftc-provides-additional-guidance-coppa-voice-recordings) under the US children's privacy rule, so if it is ever built, the sound must stay on the iPad and must not be kept.

## Before publishing

Merging into `main` publishes the app. The build refuses any sound that a parent has not approved, and GitHub runs the tests first. GitHub refuses anything in `main` that did not come through a pull request with passing tests, also from the owner. It does not ask for a second person's approval, so the rule that a parent decides about merging still counts.

## Questions

1. Should the whole "Never add" list be fixed, so that even asking is not needed?
2. Will the app only ever be for your own family? If others are to use it, or it goes to the App Store, the privacy rules for children need a proper look first.
