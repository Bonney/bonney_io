# Draft assistant

A guide to MTG Arena's Powered Cube (December 2026), built on 17Lands data, at
bonney.cc/draft-assistant/. It grades all 540 cards and has a draft assistant that reads
a screenshot, photo or live video of a pack, draws each card's grade over it and ranks
the pack for the colors you've picked. Everything runs in the browser.

| File | What it is |
| --- | --- |
| `index.html` | The page, on `layout: base` with the site header and footer. The written sections, and the card lists for archetypes and combos in `data-cards` |
| `draft-assistant.css` | Layout, grades, chips and charts. Grade and mana colors are at the top |
| `draft-assistant.js` | Rendering, the ranking, matching card names, text recognition and live video |
| `data.js` | The 17Lands numbers: every card, the new cards and deck results by color. No DOM code |
| `vendor/tesseract/` | Tesseract.js 5.1.1, its two cores and the English data, with its license |

## Rules

- `draft-assistant.js` has front matter so Jekyll can add the build time to its imports.
  Don't write `{{` or `{%` anywhere else in it.
- Card names in `data-cards` are separated by `|` and must match `data.js` exactly. A
  name that doesn't match is left out without an error.
- Grades come from `MEAN` and `SD` in `data.js`: C is the average and each step is a
  third of a standard deviation. If you replace the card data, work both out again from
  the graded cards and update the numbers quoted in `index.html`.
- Don't edit the files in `vendor/`. Replace them with another release, keeping the file
  names. `eng.traineddata.gz` is from `@tesseract.js-data/eng` (`4.0.0_best_int`).
  Tesseract keeps the language data in IndexedDB after the first visit.
- Screenshots and photos never leave the browser. Card names in links go to Scryfall,
  and `mtg-tooltip.js` loads a card's image from Scryfall when the pointer is over it.
- State is saved in localStorage under `draft-assistant:v1`. Old saves have to keep
  loading, so `load()` only takes fields with the right type and fills in the rest.
- The page loads `app-page.css` for `.wide`, `.app-head` and `.spec`. Check a new class
  name against `app-page.css` and `sections.css` first: `.stage` and `.about` are taken.

## Checking changes

There are no automated tests. To check the data, run this from the repo root:

```bash
node -e "import('./draft-assistant/data.js').then(d => console.log(d.CARDS.length))"
```

Then run the site and paste or drop a screenshot of a pack. Reading one takes up to a
minute, in up to five passes. Check that the grades are drawn over the right cards, then
Take a card, Undo, New draft and its Undo, add a card by name, and the pack and pick
steppers. In the tier list, try each sort, the color buttons and the type picker. Live
camera and Watch my screen only show on https or localhost. Check at 375px and 1280px, in
light and dark mode, and in Safari.
