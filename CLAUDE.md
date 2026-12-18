# bonney.cc

Matt Bonney's personal site: posts, pages for his apps, and a few small web tools.
It's built with Jekyll and hosted on GitHub Pages. The repo is `Bonney/bonneycc`.

This file covers the whole site. Most folders have their own `CLAUDE.md` with the
details. **Read a folder's file before changing anything in it.**

## Folders With Their Own CLAUDE.md

| Folder | What it is | Address | Built by |
| --- | --- | --- | --- |
| [acadia/](acadia/CLAUDE.md) | Website for Acadia, a podcast player | /acadia/ | Jekyll |
| [wotter/](wotter/CLAUDE.md) | Website for Wotter, a water tracker | /wotter/ | Jekyll |
| [pips/](pips/CLAUDE.md) | Mana base calculator | /pips/ | Jekyll |
| [pips/app/](pips/app/CLAUDE.md) | Pips for phones and tablets, works offline | /pips/app/ | Jekyll |
| [pips/theme/](pips/theme/CLAUDE.md) | Editor for the Pips tints, not linked from the site | /pips/theme/ | Jekyll |
| [spindown/](spindown/CLAUDE.md) | Life counter, works offline | /spindown/ | Copied as is |
| [commander/](commander/CLAUDE.md) | QR code framer, not linked from the site | /commander/ | Copied as is |
| [mockups/](mockups/CLAUDE.md) | iPhone Duo mockup maker | /mockups/ | Copied as is |
| [draft-assistant/](draft-assistant/CLAUDE.md) | Powered Cube tier list and draft assistant | /draft-assistant/ | Jekyll |
| [queue/](queue/CLAUDE.md) | Redirect to /acadia/ | /queue/ | Copied as is |
| [editor/](editor/CLAUDE.md) | Old editor address, and the new editor's preview layout | /editor/ | Jekyll |
| [editor-worker/](editor-worker/CLAUDE.md) | Post editor | new.bonney.cc | Cloudflare, deployed by hand |
| [system-ui/](system-ui/CLAUDE.md) | Design system page for controls, linked only from /design.html | /system-ui/ | Jekyll |
| [src/](src/CLAUDE.md) | Shared CSS, scripts, fonts and images | /src/ | Copied as is |

## Which File to Change

| To change | Edit | Read first |
| --- | --- | --- |
| A post | `_posts/` | "Posts" below |
| The home page | `index.html` | `design.md` |
| The list of posts | `posts.html` | `design.md` |
| The resume | `resume.html` | |
| A simple text page | A root `.md` file with `layout: page` and a `permalink` | `typography.md` for an example |
| An app's website | `acadia/` or `wotter/` | That folder's `CLAUDE.md` and `design.md` |
| A web tool | `pips/`, `spindown/`, `commander/`, `mockups/` or `draft-assistant/` | That folder's `CLAUDE.md` |
| The editor | `editor-worker/`, not `editor/` | `editor-worker/CLAUDE.md` |
| Shared colors, type or components | `src/styles/` | `src/CLAUDE.md` and `design.md` |
| Buttons, fields, lists and other controls | `src/styles/system-ui.css` | `system-ui/CLAUDE.md` |
| The header, footer or page `<head>` | `_includes/`, `_layouts/base.html` | "Changes That Affect Other Folders" below |
| Card and mana symbols, or layout tags in posts | `_plugins/` | |
| Deploys and cross-posting | `.github/` | `README.md` |

`mail.html` redirects to the webmail site. `docs/` is the build output. It's
git-ignored, so never edit it.

## Run and Build

```bash
bundle exec jekyll serve --livereload
```

```bash
bundle exec jekyll build
```

The site runs at http://localhost:4000. The `jekyll` entry in
`.claude/launch.json` starts it in the browser pane. Add `--drafts` to include
`_drafts/`. Restart after changing `_config.yml` or `_plugins/`.

Pushing to `main` deploys the site and can also post to Mastodon and Bluesky, so
treat a push as publishing. The editor isn't part of that deploy.

## Posts

- Name files `_posts/YYYY-MM-DD-slug.md`. The address is
  `/posts/YYYY/MM/slug.html`. Don't change either once a post is published.
- Front matter needs `title` and `date`. `description` is optional. It's shown
  under the title, in post lists and in link previews.
- Posts with a future date aren't built. Times are in America/New_York.
- A new post is cross-posted once, after the deploy. `syndicate: false` skips it and
  `syndicate_text` changes the wording. See `README.md`.
- Images go in `src/images/assets/YYYY/MM/` and are linked from the root:
  `/src/images/assets/…`.
- `{W}` shows a mana symbol. `[[Card Name]]` links to Scryfall, `[[Card Name|SET 123]]`
  picks a printing, and `![[Card Name]]` shows the card image.
- Posts and drafts are Matt's own writing. Don't edit, reword or publish them
  unless asked.
- Some older posts are listed in `.gitignore` on purpose.

## Changes That Affect Other Folders

| If you change | Also check |
| --- | --- |
| `_layouts/post.html` | `editor-worker/public/editor.js` |
| `_layouts/base.html`, `_includes/` | Every page that uses the layout, including Acadia, Wotter and Pips |
| `src/styles/colors.css` | The `theme-color` tags in `_layouts/base.html` and `editor-worker/public/index.html` |
| `src/styles/system-ui.css`, `src/web-components/system-ui.js`, `src/images/icons.svg` | `/system-ui/`, `/design.html` and every web tool. The editor needs a deploy to get the change |
| `src/web-components/toc.js` | `editor-worker/public/editor.js` |
| `permalink` or `kramdown` in `_config.yml` | `editor-worker/public/editor.js` |
| An app's name, status or icon | Its card in `index.html` |

## Writing and Style

- Use plain, literal words in pages, docs and comments. No metaphors, slogans or
  marketing filler.
- Use Title Case for headings, as in "Using a Title Case Like This". `design.md`
  lists which small words stay lowercase.
- `design.md` is the design system and a page on the site. Update it when shared CSS
  changes.
- Link to your own CSS and JavaScript from Jekyll pages with
  `?v={{ site.time | date: '%s' }}`, so browsers load the new version.
- Check visible changes at 375px and 1280px, in light and dark mode.
- Matt uses Safari. Use the built-in browser pane for testing, not Chrome.

## Adding a Page or a Tool

- **App website:** follow "Adding an App Page" in `design.md`. Use `wotter/` as the
  example.
- **Web tool with the site's header and footer:** copy how `pips/` is set up.
- **Full-screen or standalone tool:** a folder with its own `index.html` and no
  front matter, like `spindown/`.
- **Controls in either kind of tool:** use `system-ui.css`. See `/system-ui/`.

Then add a `CLAUDE.md` to the folder and a row to the first table here. Add a card to
the home page if people should find it.

## Keeping These Files Current

- Update a folder's `CLAUDE.md` in the same commit as a change that makes it wrong,
  such as a renamed file, a new rule or a new step.
- A folder's file should cover what its files are for, rules that aren't obvious from
  the code, and how to check a change. Leave out values that change often, such as
  colors and version numbers, and point to the file that has them.
- Put anything that applies to the whole site here, and link to it instead of
  repeating it.
- `_config.yml` keeps every `CLAUDE.md` off the public site. The editor only
  publishes `public/`, so keep its `CLAUDE.md` outside that folder.
