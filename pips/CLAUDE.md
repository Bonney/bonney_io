# Pips

A mana base calculator for Magic: The Gathering, at bonney.cc/pips/. It runs
entirely in the browser, with no build step or dependencies.

| File | What it is |
| --- | --- |
| `index.html` | The page, on `layout: base` with the site header and footer |
| `pips.css` | Layout, form controls and the color theme |
| `pips.js` | State, saving, share links, rendering and deck list import |
| `mana.js` | The math: cost parsing, probabilities and land suggestions. No DOM code |

## Rules

- `pips.js` has front matter so Jekyll can add the build time to the `mana.js`
  import. Keep it, or browsers can load an old `mana.js` with a new `pips.js`.
  Because of it, Liquid also processes the file: don't write `{{` or `{%` in the
  JavaScript.
- `mana.js` must not have front matter or use the DOM, so it can run in Node.
- Saved decks use the `pips:v1` key in localStorage, and share links hold the
  deck in `#d=`. Old saves and links have to keep working. When you add a field,
  update `clean()`, `encode()`, `decode()` and `blank()`, and have `clean()` fill
  in a default when it's missing.
- Deck list import sends card names to Scryfall's `/cards/collection` API.
  Nothing else leaves the browser.

## Styles

Pips uses the site's color variables and `.card`, but doesn't load
`app-page.css`. It has its own `.pips` and `.pips-head` in place of `.wide` and
`.app-head`, and its theme is set with `#pips` instead of `data-app`. If you
change a background color, update `theme_light` and `theme_dark` in `index.html`.
`/design.md` covers the rest.

## Checking changes

There are no automated tests. After changing the math, run it in Node from the
repo root and compare against a result you've worked out or trust:

```bash
node -e "import('./pips/mana.js').then(m => console.log(m.parseCost('2WU')))"
```

Then run the site and check both modes (Spell list and Pip totals), a share link,
a reload, and deck list import, at phone and desktop widths.
