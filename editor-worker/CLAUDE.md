# Post editor (new.bonney.cc)

A phone-friendly editor that writes a Markdown post, previews it in the real post
layout, and publishes it and its images to GitHub as one commit. It's a Cloudflare
Worker named `bonneycc-editor`, separate from the Jekyll site.

| File | What it is |
| --- | --- |
| `public/index.html`, `editor.css`, `editor.js` | The editor |
| `public/preview.html` | Empty page the preview is drawn into, with scripts off |
| `public/sw.js` | Service worker for offline use |
| `public/_headers` | Security headers, including the Content Security Policy |
| `copy-shared.sh` | Copies the site's colors, controls and icons into `public/src/` |
| `src/worker.js` | Sign in with GitHub. Handles `/auth/*` only |
| `wrangler.jsonc` | Worker settings |
| `AUTH-SETUP.md` | How the GitHub App and its secret are set up |

## Running and deploying

Run these from this folder. Pushing to GitHub does **not** deploy the editor. Ask
before deploying.

```bash
npx wrangler@4 dev
```

```bash
npx wrangler@4 deploy
```

Sign-in doesn't work locally, because the GitHub App only allows new.bonney.cc as
a callback. Everything else does. Never commit `.dev.vars` or a secret.

## Shared controls

Buttons, fields, tabs, the menu and dialogs use the site's `system-ui.css` and
`system-ui.js`. The editor can't load files from bonney.cc, so Wrangler runs
`copy-shared.sh` before each dev run and deploy. It copies the shared files into
`public/src/`, at the same paths they have on bonney.cc. The copies aren't in git. Change
the originals in `/src/`, and deploy the editor to pick up the change.

`editor.css` only has layout, the title field and the text area.

## Security rules

This page holds a token that can write to the site's repository.

- No third-party scripts, inline scripts or inline styles. Libraries go in
  `public/vendor/`.
- Don't loosen `_headers` to get something working. If a new host really is
  needed, add only that host, for only the type of request that needs it.
- Keep the access token in memory. Don't save it in localStorage or IndexedDB, or
  log it. The refresh token and client secret never leave the Worker.
- Build UI with DOM methods, not HTML strings. Trusted Types blocks the rest.
- Keep the same-origin check on `/auth/token` and `/auth/logout`, and the
  `ALLOWED_LOGINS` check at sign-in.

## Keep in step with the site

| If this changes on the site | Update here |
| --- | --- |
| `src/styles/colors.css` | The `theme-color` tags in `index.html`. Then deploy the editor |
| `src/styles/system-ui.css`, `src/web-components/system-ui.js`, `src/images/icons.svg` | Nothing, but deploy the editor |
| `_layouts/post.html` | `renderPreview()` in `editor.js` looks for `.post-header h1`, `.byline time` and `#post-body`, and copies the reading time formula |
| `src/web-components/toc.js` | `updateToc()` and `highlightToc()` in `editor.js` |
| `kramdown` settings in `_config.yml` | The markdown-it setup in `editor.js` |
| The permalink or where post images go | `buildFiles()` in `editor.js` |

The preview layout comes from `/editor/preview.html` on bonney.cc, so layout
changes show up in the preview only after the site deploys. The preview doesn't
run Liquid or the Magic card and mana filters.

## Other notes

- If you add a file the editor needs offline, add it to `SHELL` in `sw.js` and
  change the version in `CACHE`.
- Drafts are in IndexedDB (`bonney-editor`) on the device. Don't change the format
  in a way that loses a saved draft.
- Publishing refuses to overwrite a post with the same file name, or the same slug
  in the same month. Keep that check.
