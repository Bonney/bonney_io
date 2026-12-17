# Pips

A mana base calculator for Magic: The Gathering, at bonney.cc/pips/. It runs
entirely in the browser, with no build step or dependencies. `app/` is the version
for phones and tablets, with its own [CLAUDE.md](app/CLAUDE.md). `theme/` is an editor
for the page tints, also with its own [CLAUDE.md](theme/CLAUDE.md).

| File | What it is |
| --- | --- |
| `index.html` | The page, on `layout: base` with the site header and footer |
| `pips.css` | Layout, results, and the few controls only Pips has |
| `pips.js` | Rendering and controls |
| `theme.css` | The colors with no tint. Shared with `app/` |
| `tint.js` | The page tint, from the deck's mix of pips. Shared with `app/` and `theme/` |
| `deck.js` | The deck: cleaning, saving, share links and deck list import. Shared with `app/` |
| `dom.js` | Helpers for building elements. Shared with `app/` |
| `mana.js` | The math: cost parsing, probabilities and land suggestions. No DOM code. Shared with `app/` |

## Rules

- `pips.js` and `deck.js` have front matter so Jekyll can add the build time to
  their imports. Keep it, or browsers can load an old `mana.js` with a new
  `pips.js`. Because of it, Liquid also processes the files: don't write `{{` or
  `{%` in the JavaScript.
- After changing a shared file, check `/pips/app/` too.
- `mana.js` must not have front matter or use the DOM, so it can run in Node. `tint.js`
  only uses the DOM in `applyTint()`, for the same reason.
- Saved decks use the `pips:v1` key in localStorage, and share links hold the
  deck in `#d=`. Old saves and links have to keep working. When you add a field,
  update `clean()`, `encode()`, `decode()` and `blank()` in `deck.js`, and have `clean()` fill
  in a default when it's missing.
- Deck list import sends card names to Scryfall's `/cards/collection` API.
  Nothing else leaves the browser.

## Styles

Buttons, fields, steppers and pickers come from `/src/styles/system-ui.css` and
`/src/web-components/system-ui.js`. `pips.css` only adds the mana cost field, the color
toggles and layout. The shared script changes a stepper's number, keeps it in range and
sends an `input` event, so `pips.js` only listens for that. `compute()` calls `refresh()`,
because the most lands you can have depends on the deck. Don't use `data-tip` for
anything but a tooltip: the shared CSS shows its text.

Pips uses the site's color variables and `.card`, but doesn't load
`app-page.css`. It has its own `.pips` and `.pips-head` in place of `.wide` and
`.app-head`, and its theme is in `theme.css` instead of using `data-app`.

The page is gray until the deck has colored pips. Then `tint.js` sets the color
variables from a hue and strength for each color, each pair, and three or more
colors. To change a tint, pick new values in
`/pips/theme/` and put them in `HUE` and `STRENGTH` there. Lightness is in both
files, so change `LIGHT` or `DARK` in `tint.js` and the matching gray in `theme.css`
together. If you change the gray background, also update `theme_light` and
`theme_dark` in `index.html`, and the colors in `app/index.html` and
`app/manifest.webmanifest`.

The last tint is saved under `pips:tint` in localStorage. A short script in both
pages applies it before the page draws, so it doesn't flash gray.

`/design.md` covers the rest.

## Checking changes

There are no automated tests. After changing the math, run it in Node from the
repo root and compare against a result you've worked out or trust:

```bash
node -e "import('./pips/mana.js').then(m => console.log(m.parseCost('2WU')))"
```

Then run the site and check the tint with no pips and with one, two and three colors,
both modes (Spell list and Pip totals), a share link,
a reload, and deck list import, at phone and desktop widths. For the steppers, go past
a limit, and clear one and leave it.
