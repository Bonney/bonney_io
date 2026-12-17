# Pips for touch

Pips for phones and tablets, at bonney.cc/pips/app/. It's laid out like an iOS app,
works offline and can be added to the Home Screen. It does the same things as
`/pips/` and uses the same math, saved deck, share links and colors.

| File | What it is |
| --- | --- |
| `index.html` | The whole page. It doesn't use a layout, so there's no site header or footer |
| `app.css` | Layout, the bars, and the few controls only this app has, such as the mana keys |
| `app.js` | Rendering, sheets and tabs |
| `sw.js` | Service worker for offline use |
| `manifest.webmanifest` | Home Screen name, icons and display mode |
| `*.png` | Home Screen icons. They're square because iOS rounds the corners |

The rest comes from the folder above: `mana.js`, `deck.js`, `dom.js`, `tint.js` and
`theme.css`. Change those there, following `../CLAUDE.md`, and check both pages.

Buttons, fields, steppers, lists, menus, dialogs, toasts and icons come from
`/src/styles/system-ui.css`, `/src/web-components/system-ui.js` and
`/src/images/icons.svg`. See `/system-ui/CLAUDE.md`.

## Rules

- `index.html`, `app.js` and `sw.js` have front matter so Jekyll can add the build
  time to their links. Don't write `{{` or `{%` in the JavaScript.
- If the app needs a new file, add it to `ASSETS` in `sw.js`. If any file in that list
  is missing, the new service worker won't install. The cache is named after the
  build, so there's no version number to change.
- The page uses `colors.css`, `fonts.css` and `system-ui.css`, but not `base.css`. Use
  the color variables, so dark mode works.
- Controls need to be at least 44px tall, and text fields at least 16px, or iOS zooms
  in on them. `app.css` keeps the shared controls at their touch sizes everywhere.
- The shared script changes a stepper's number and sends `input`. `stepper()` in `app.js`
  listens for that, and `update()` sets the limits and calls `refresh()`.
- Sheets are shared dialogs, but `app.js` slides them in and lets you drag them closed.
  That's why `dialog.sheet` has no CSS transition here.
- Edits apply as you make them. Change `state`, then call `changed()`, which saves the
  deck and draws everything again.
- A first visit opens on pip totals at zero with 17 lands. `/pips/` opens on the example
  deck.
- Spells with no cost and no name are dropped when their sheet closes. `/pips/` keeps
  an empty row instead.
- At 640px wide, the tabs move to the top and the results stay on screen. That includes
  an open iPhone Duo. `wide` in
  `app.js` and the media query in `app.css` have to match.
- On short screens, like a folded iPhone Duo, the bottom bar is one row and the mana
  keys sit beside the fields.

## Checking changes

Check 375px, 768px and 1180px wide, in light and dark mode: add a spell with the mana
keys, swipe a row to delete it and undo, switch to pip totals, import a list, and open a
share link. Use iOS Safari for anything involving swipes, the keyboard, safe areas or
the Home Screen app. The service worker only registers over HTTPS, so localhost always
shows the current files. After a deploy, reload twice to see the new version.
