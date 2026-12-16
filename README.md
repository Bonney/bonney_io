This repo contains the source for [bonney.cc](https://bonney.cc).

## Design system

See [design.md](design.md) for colors, type and components. It's also a page on
the site, at `/design.html`. Update it when you change the shared CSS.

## Cross-posting to Mastodon and Bluesky

After each deploy, the `syndicate` job in `.github/workflows/jekyll.yml` posts
new posts to Mastodon and Bluesky, then commits `_data/syndication.yml` with
links to the copies so nothing is posted twice. Remember to pull afterwards.

- Only posts dated on or after `syndication.since` in `_config.yml` are posted.
- `syndicate: false` in a post's front matter skips it.
- `syndicate_text: "…"` replaces the title and description; the link is still added.
- `DRY_RUN=1 bundle exec ruby .github/scripts/syndicate.rb` shows what would be posted.

One-time setup, from this folder:

1. **Mastodon:** on mastodon.social, open Preferences → Development → New
   application, tick only `write:statuses`, save, and copy **Your access token**.

   ```bash
   gh secret set MASTODON_ACCESS_TOKEN
   ```

2. **Bluesky:** in Settings → Privacy and security → App passwords, add one
   and copy it.

   ```bash
   gh secret set BLUESKY_APP_PASSWORD
   ```

A service without its secret is skipped, so either can be set up first.
