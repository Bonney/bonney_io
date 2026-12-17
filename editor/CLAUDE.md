# Old editor address

The post editor moved to new.bonney.cc. Its code is in `/editor-worker/`, so make
editor changes there. This folder holds what still has to be on bonney.cc:

| File | What it is |
| --- | --- |
| `preview.html` | An empty post. **The new editor needs this file** |
| `index.html`, `migrate.js`, `migrate.css` | Lets a device copy its old draft to the new editor |
| `sw.js` | Replaces the old editor's service worker, clears its caches and unregisters |

## Rules

- `preview.html` is built with the real post layout. The editor downloads it from
  bonney.cc to show previews. Don't move, rename or delete it, and keep the
  `<h2>`, which makes the layout include the table of contents.
- Never put sign-in, tokens or GitHub requests here. The editor has its own
  address so nothing on bonney.cc can reach the GitHub token.
- `migrate.js` writes a JSON format that `parseImportedDraft()` in
  `/editor-worker/public/editor.js` reads. Change both or neither.
- `index.html` has a strict Content Security Policy: no inline scripts or styles,
  and nothing from other sites.
- `sw.js` has to stay at this path to reach devices that still have the old one.
