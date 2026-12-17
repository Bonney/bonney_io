# Acadia website

Marketing and support pages for Acadia, a podcast player for iPhone, at
bonney.cc/acadia/. The app's code is not in this repo.

| File | What it is |
| --- | --- |
| `index.html` | App page, including the privacy policy |
| `support.html` | Support page, with the support email link and common questions |
| `acadia.css` | Color theme, plus styles only these pages use (`.duo`, `.report`, `.notes`) |
| `images/` | Screenshots, already in a device frame |

Both pages use `layout: base`. Components come from `src/styles/app-page.css`
and are documented in `/design.md`. Read that before adding markup or CSS.

## Common updates

- **Screenshot:** save it as WebP over the old file. Phone screenshots are
  750 × 1512; `duo.webp` is 2000 × 1433. If the size changes, update `width` and
  `height` on the `<img>`. Update the `alt` text to match the new picture. Some
  images are used twice on the page (the top row and a feature section).
- **Colors:** change `acadia.css`, then set `theme_light` and `theme_dark` in the
  front matter of both `index.html` and `support.html` to the same two
  `--background` values.
- **Release status or required iOS version:** it's in the `#get` line in
  `index.html`, the FAQ, and the Acadia card on the home page (`/index.html`).
- **New or removed feature:** check the feature sections, "What Acadia doesn't do
  yet" (`#limits`), the comparisons (`#compare`), the FAQ and `support.html`.
- **What the app stores or connects to:** update the Privacy section
  (`#private`) and the privacy policy together, and change the policy's
  effective date.
- **App icon:** it's `/src/images/Acadia-iOS.png`, shared with the home page.

## Don't

- Don't rename `support.html` or the `#privacy-policy` id. Other sites may link
  to them. The other section ids are used by the nav links on both pages.
- Don't describe features the app doesn't have. Ask if you're not sure.
- Don't remove `/queue/`. It redirects the app's old address here.
