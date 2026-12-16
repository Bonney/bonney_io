# Sign in with GitHub: one-time setup

The editor signs in through a GitHub App. Its tokens can only reach the
repositories the app is installed on and expire after eight hours. The Worker
(`src/worker.js`) refreshes them from an encrypted, HttpOnly cookie.

## 1. Create the GitHub App

Go to <https://github.com/settings/apps/new> and fill in:

| Field | Value |
| --- | --- |
| GitHub App name | anything unique, e.g. `bonney.cc editor` |
| Homepage URL | `https://new.bonney.cc` |
| Callback URL | `https://new.bonney.cc/auth/callback` |
| Expire user authorization tokens | **on** (the default) |
| Request user authorization (OAuth) during installation | off |
| Enable Device Flow | off |
| Webhook → Active | **off** |
| Repository permissions → Contents | **Read and write** (Metadata: read-only is added automatically) |
| Everything else | No access |
| Where can this GitHub App be installed? | **Only on this account** |

Click **Create GitHub App**. On the app's page:

- Copy the **Client ID** into `GITHUB_CLIENT_ID` in `wrangler.jsonc`.
- Click **Generate a new client secret** and copy it. GitHub shows it only once.

## 2. Install it on the repository

In the app's settings, open **Install App** → your account → **Only select
repositories** → `Bonney/bonneycc` → **Install**.

## 3. Give the Worker the app's credentials

The client ID is public and lives in `wrangler.jsonc` as `GITHUB_CLIENT_ID`,
next to `ALLOWED_LOGINS` (who may sign in). The client secret is a wrangler
secret. From `editor-worker/`, run this and paste it when asked:

```bash
npx wrangler@4 secret put GITHUB_CLIENT_SECRET
```

## 4. Deploy

```bash
npx wrangler@4 deploy
```

Then open new.bonney.cc, go to **⋯ → Sign in with GitHub**, and approve the
app the first time you sign in.

## Afterwards

- Delete the old fine-grained token at <https://github.com/settings/personal-access-tokens>.
- Delete the **bonney.cc editor** passkey from the Passwords app. The editor
  no longer uses it.
- To cut off every session at once, revoke the app's access at
  <https://github.com/settings/apps/authorizations> or generate a new client
  secret. Rotating the secret also invalidates every session cookie.

## Local testing

`npx wrangler@4 dev` reads secrets from `.dev.vars` (git-ignored, placeholder
values). That's enough to test the editor and the signed-out paths. Real
sign-in only works on new.bonney.cc, the one callback URL on the app.
