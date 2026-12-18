# Shared Styles, Scripts and Images

Everything here is used by more than one page. Read `/design.md` before changing a
style, and update it when you add, change or remove a shared class.

| Path | What it is |
| --- | --- |
| `styles/` | Shared CSS. `/design.md` says what goes in each file |
| `styles/pylon.css`, `styles/pylon-source/` | Layout tags for posts: `<list>`, `<row>`, `<hstack>`, `<vstack>`, `<view>`. `_plugins/pylon.rb` handles the text inside them |
| `web-components/` | `mastodon-post.js`, `bluesky-post.js`, `mtg-tooltip.js` (loaded on every page), `toc.js` (posts with headings) and `system-ui.js` (pages with controls) |
| `fonts/` | Font files, loaded by `styles/fonts.css` |
| `images/` | Avatar, favicon, app icons (`<App>-iOS.png`) and the line icons for controls (`icons.svg`) |
| `images/assets/` | Images in posts. New ones go in `images/assets/YYYY/MM/` |

## Rules

- `base.css` imports `colors.css`, `fonts.css`, `typography.css`, `sections.css`
  and `social-posts.css`. A new shared file has to be imported there. App pages
  link `app-page.css` themselves, and pages with controls link `system-ui.css`.
- Use the color variables, not hex values, and check light and dark mode.
- A style only one page uses goes in that page's own CSS.
- Plain JavaScript and CSS only. There's no bundler, and the `node_modules` folder
  in the repo root is left over from an older setup.
- Don't rename or move images. Published posts link to them.

## Also Update

- `colors.css`: the default browser toolbar colors are in `/_layouts/base.html` and
  `/editor-worker/public/index.html`.
- `system-ui.css`, `system-ui.js` and `icons.svg`: the page at `/system-ui/`. See
  `/system-ui/CLAUDE.md`, which lists the tools that use them.
- The editor gets copies of `colors.css` and the three files above when it's deployed, so
  it needs a deploy to pick up a change.
- `toc.js`: the editor's preview has a copy in `/editor-worker/public/editor.js`.

## Checking Changes

Run the site and check `/`, a post, `/typography.html`, `/design.html`,
`/system-ui/`, `/pips/` and an app page at 375px and 1280px, in light and dark mode.
