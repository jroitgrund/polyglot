# Polyglot: architecture and decisions

This document records every architecture, style and tool decision. It states the current truth.
Update it in the same commit as the change that alters a decision.

## Product

Polyglot (working name) is a spaced-repetition flashcard app, a replacement for Anki, for
languages only. It ships prebuilt decks. Users do not build their own decks.

The app runs entirely in the browser. Later it also installs as a PWA.

## Constraints

- The app is a static SPA. There is no server: no BFF, no server-side rendering, no API layer.
- Cloud sync uses the user's own Google Drive (see [Storage](#storage-and-sync)), so the app needs
  no backend of its own.
- The repo has exactly one secret: the Cloudflare API token for deploys.

## Stack

| Concern             | Choice                                                  |
| ------------------- | ------------------------------------------------------- |
| Runtime for tooling | Node 26 (current LTS), pinned in `.node-version`        |
| Package manager     | pnpm, pinned with `packageManager` in `package.json`    |
| Language            | TypeScript, strict                                      |
| UI                  | React                                                   |
| State               | Zustand                                                 |
| Build               | Vite 8 (Rolldown bundler)                               |
| PWA                 | vite-plugin-pwa (not added yet)                         |
| Lint                | Oxlint, with type-aware rules through `oxlint-tsgolint` |
| Format              | oxfmt                                                   |
| Tests               | Vitest                                                  |
| Auth                | `@azure/msal-browser`, browser-only OIDC, Google only   |
| Storage             | Google Drive `appDataFolder`                            |
| Hosting             | Cloudflare Pages                                        |
| CI/CD               | GitHub Actions                                          |

## Auth

The app signs users in with `@azure/msal-browser`, configured as a generic OIDC client:

- `protocolMode: "OIDC"`
- authority and `knownAuthorities`: `https://accounts.google.com`
- scopes: `openid`, `email`, `profile`, `https://www.googleapis.com/auth/drive.appdata`

Google is the only identity provider.

The flow is authorization code with PKCE, in the browser. Google's token endpoint can require
`client_secret` for a "Web application" OAuth client, even with PKCE. If it does, the app sends the
secret from the browser. That secret is then public by design: it lives in committed config, not
in a GitHub secret.

The Google OAuth client ID and secret are not yet set.

## Storage and sync

All user state lives in the Drive `appDataFolder` of the signed-in user. This is a hidden folder
that only this app can read and write. The scope `drive.appdata` gives access to it and to nothing
else in the user's Drive.

A small storage module reads all state from `appDataFolder` and saves all state to it. This module
is the only code that calls the Drive API. The Zustand store loads from it and saves through it.

Prebuilt decks are static assets of the app. They are not user state.

## Deploy

- Host: Cloudflare Pages, project `polyglot`, account `bddbd2feb723efae858ab1cb76d0251f`.
- On each pull request and each push to `main`, the `ci` workflow runs lint, the format check,
  the type check, the tests and the build.
- On each push to `main`, the `deploy` job uploads `dist/` to Cloudflare Pages with
  `wrangler pages deploy`, then fetches the deployed URL to check that the new build is live.
- The `deploy` job runs in the GitHub environment `production`. Only `main` can deploy to this
  environment.
- The environment holds the only secret of the repo: `CLOUDFLARE_API_TOKEN`, a token scoped to
  "Cloudflare Pages: Edit" on this account. Cloudflare has no OIDC federation for GitHub Actions,
  so a scoped API token is necessary.

## Repo and workflow

- Repo: https://github.com/jroitgrund/polyglot (public).
- Run `gh` commands as `jroitgrund`: `GH_TOKEN=$(gh auth token -u jroitgrund) gh ...`.
- Run git remote commands with the personal key:
  `GIT_SSH_COMMAND="ssh -i ~/.ssh/id_ed25519_github_personal -o IdentitiesOnly=yes" git ...`.
- Make small commits, with conventional commit messages and no scope.
- `TODO.md` lists the work that is planned but not done.
