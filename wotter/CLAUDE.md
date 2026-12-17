# Wotter website

Marketing and support pages for Wotter, a water tracker for iPhone, at
bonney.cc/wotter/. The app's code is not in this repo.

| File | What it is |
| --- | --- |
| `index.html` | App page, including the privacy policy |
| `support.html` | Support page, with the support email link and common questions |
| `wotter.css` | Color theme, plus `.drink-labels`, which only this page uses |
| `images/` | Screenshots, already in a device frame |

Both pages use `layout: base`. Components come from `src/styles/app-page.css`
and are documented in `/design.md`. Read that before adding markup or CSS.

## Common updates

- **Screenshot:** save it as a 750 × 1048 WebP over the old file. If the size
  changes, update `width` and `height` on the `<img>`. Update the `alt` text,
  which describes the numbers shown. `today.webp` is used twice on the page.
  `/design.md` also uses it as an example.
- **Colors:** change `wotter.css`, then set `theme_light` and `theme_dark` in the
  front matter of both `index.html` and `support.html` to the same two
  `--background` values.
- **Release status or required iOS version:** it's in the `#get` line in
  `index.html`, the FAQ (including how to join the beta), and the Wotter card on
  the home page (`/index.html`).
- **New or removed feature:** check the feature sections, "What Wotter doesn't do
  yet" (`#limits`), the FAQ and `support.html`.
- **What the app stores or connects to, including Apple Health:** update the
  privacy section (`#private`) and the privacy policy together, and change the
  policy's effective date.
- **App icon:** it's `/src/images/Wotter-iOS.png`, shared with the home page.

## Don't

- Don't rename `support.html` or the `#privacy-policy` id. Other sites may link
  to them. The other section ids are used by the nav links on both pages.
- Don't describe features the app doesn't have. Ask if you're not sure.
