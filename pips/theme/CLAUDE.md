# Pips Theme Editor

A tool for choosing the page tints in Pips, at bonney.cc/pips/theme/. It's for Matt,
so it's `noindex` and nothing links to it.

| File | What it is |
| --- | --- |
| `index.html` | The page. It doesn't use a layout, so there's no site header or footer |
| `editor.css` | Colors, layout, swatches, the hue slider and the Pips mock-ups |
| `editor.js` | Controls and preview |

The starting values and the color math come from `../tint.js`, so **Reset** goes back
to what the site uses now. Changes here are saved only in the browser.

## Using New Settings on the Site

**Copy settings** copies JSON. In `../tint.js`:

- `hue` goes in `HUE` and `str` goes in `STRENGTH`.
- `lightL`, `lightC`, `darkL` and `darkC` are the `--background` lightness and chroma in
  `LIGHT` and `DARK`. `--surface-solid` follows them, using the offsets in `theme()` in
  `editor.js`. Then update the grays listed in `../CLAUDE.md`.
- `accent` is `mix` on the site now. `site` uses the site's blue, which `tint.js` doesn't
  support yet.

## Rules

- `index.html` and `editor.js` have front matter so Jekyll can add the build time to
  their links. Don't write `{{` or `{%` in the JavaScript.
- The page's own colors are pure gray, so they don't affect how the tints look.
- Buttons, steppers, fields and sliders come from `/src/styles/system-ui.css` and
  `/src/web-components/system-ui.js`. `editor.css` sets their colors to gray. Don't use
  the shared class names, such as `.cell`, in the mock-ups.
- The preview is a simple copy of Pips. `FIXED` in `editor.js` repeats the colors in
  `../theme.css` that have no tint. If you change those, change both.

## Checking Changes

At 390px and 1280px wide, in light and dark mode: move a hue and a strength slider,
hold a pip button down, load a pair, undo, reset, and reload the page.
