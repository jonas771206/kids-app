# Design

How the app looks and answers a touch. `src/app.css` has the exact values. **Question** marks a guess that a parent has not confirmed.

## The look

A parent chose the glossy cartoon look over pencil sketches, and cartoon word pictures over clay and storybook ones.

- **Letters:** Andika, bold, made for new readers. No second font.
- **Colors:** plum `--ink` for text and outlines, cream `--page`, red `--hot` for what is active (the darker `--deep` on a colored page or on yellow, where `--hot` is hard to see), `--yellow` for answers and the first page, `--blue` for "next". Each word gets one of six flat ground colors.
- **Buttons:** thick plum outline, darker lower edge, light bar near the top (`.glossy`). Round ones are for moving about.
- **Word pictures:** bold sticker with an even plum outline, flat bright colors, few details, no words or numbers in it, clear at 3 cm, see-through background.
- **Building a word:** loose letters are yellow tiles, always on cream; empty places are light blue, and the one to fill has a steady red rim. The glow is around all the loose letters together: they are what to touch, and it does not give the answer away. The finished letters join into one word, and the tiles are gone.
- **Scenes:** soft, calm and without outlines: faint rays, smooth hills, a plain middle. A parent chose these over pencil, crayon and cut paper (2027-01-01). Never loose objects such as shells, flowers or small clouds, because a child may count them. The side with the letters stays plain, so that the child looks at the letters.

## For small hands

- Everything to press is at least 60 px wide and high, on screen, and clear of its neighbors. Tests check this.
- Few words on screen. The voice says what to do, and says it again once after 8 quiet seconds.
- A touch answers as the finger lands. The very first one waits until the finger lifts, because iPads allow sound only then.
- A second tap within half a second of a new page does nothing, except on a letter or picture.
- One sound at a time. In reading, a new one stops the last. In math, a number is said to its end first.
- Everything fits without scrolling, with the iPad held either way. Turning it keeps what the child has done.

## Movement

- One thing glows at a time: what to touch next. On the first page only the clouds drift.
- Small changes take 0.15 seconds. When the iPad is set to reduce motion, nothing moves and the glow is a steady ring.

## Kept calm on purpose

- No "wrong" sound, red cross or lost points. After a wrong pick the voice helps, and the child tries again.
- No coins, shops, pop-ups or surprise effects.
- The six words, numbers or answers at the end are the only reward.

## Before changing the look

Show a parent a picture or recording first. `npm run check` puts every screen in `report/`; look at them yourself too, because tests cannot see that something is ugly or confusing.

## Questions

1. The first page has "abc", letter tiles and "123", with a ladybug, a bear and a pig on top. The builder chose that. Does it stay?
2. The six groups in counting go from small to large. Is that right, or by chance?
