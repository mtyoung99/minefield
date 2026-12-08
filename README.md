# Minefield

A mine-clearing logic game for my phone. Four varieties plus a daily field:

- **Classic**: square plots; numbers count the 8 plots around.
- **Honeycomb**: six-sided cells; numbers count the 6 around.
- **Wraparound**: no edges. The left side joins the right and the top joins the bottom, and the field scrolls forever.
- **Knight's Field**: numbers count the mines a chess knight's jump away.
- **Daily field**: one field a day (a different variety each day), the same for everyone, with a day streak.

Easy, Medium, Hard or custom sizes. "No guessing" fields can always be cleared by logic alone (checked by a solver as the field is made). A coach explains the next sure move, practice fields teach each variety, and results track win rate, streaks and best times. Sound, field styles, works offline.

Play: https://mtyoung99.github.io/minefield/

Android app: https://github.com/mtyoung99/minefield/releases/latest (download Minefield.apk on the phone and open it).

## How it's organised
```
index.html          page and styles
js/board.js         field shapes, the fair-field generator and the logic solver
js/coach.js         hints in plain words, practice fields, rules text
js/draw.js          draws the field on a canvas (styles, animation, drag and zoom)
js/app.js           screens: home, setup, field, menu, rules, style, results
js/settings.js      saved settings and small helpers
js/sound.js         sound effects and music (generated, no audio files)
sw.js               offline support (bump CACHE with every update)
android/            the Android app: shows the web app from inside the APK
test/               node test/board.test.js, coach.test.js (rules); ui.js (plays in a headless phone browser, needs Playwright)
tools/icons.js      draws the icons with the game's own renderer
```
