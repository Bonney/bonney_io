# Spindown for the web

A life counter for Magic: The Gathering, for one to six players, at
bonney.cc/spindown/. It's a full-screen web app that works offline and can be
added to the Home Screen.

| File | What it is |
| --- | --- |
| `index.html` | The whole app: CSS, markup and JavaScript in one file |
| `sw.js` | Service worker for offline use |
| `manifest.webmanifest` | Home Screen name, icons and display mode |
| `fonts/` | Barlow Condensed, with its license |

Jekyll copies this folder as is. There's no front matter, so Liquid doesn't work
here. The app has its own dark design and doesn't use the site's layout, styles or
`/design.md`.

## Rules

- **Increase the version number in `CACHE` in `sw.js` with every change you
  ship.** The service worker serves the saved copy first, then updates it in the
  background.
- If you add a file the app needs, add it to `ASSETS` in `sw.js` too. If any file
  in that list is missing, the new service worker won't install.
- Keep it self-contained: no CDN files or requests to other sites.
- Games are saved in localStorage under `spindown:v1`. Old saves have to keep
  loading, so give new fields a default. `LEGACY` and `normColor()` already
  convert colors from older versions.
- Mats are rotated to face each player. Convert pointer movement with `toLocal()`
  before using it, and size things inside a mat with `cqw` and `cqh`, not `vw`
  and `vh`.
- Player colors share one OKLCH lightness (`HUE_L`). Only the hue changes.
- Change game state through the functions in the "Game actions" section, so undo
  and history stay correct.

The script is split by `/* ---------- Section ---------- */` comments. Search for
those to find your way around.

## Checking changes

The service worker only registers over HTTPS, so localhost always shows the
current files. Check with 1, 2, 4 and 6 players, in portrait and landscape: tap
and hold to change life, slide sideways for commander damage, slide up or down for
the player menu, then undo. Test on a real iPhone for anything involving long
presses, safe areas or the Home Screen app. After a deploy, reload twice to see
the new version.
