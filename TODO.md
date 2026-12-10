# TODO

Planned work that is not done. Remove an item in the commit that completes it.

## Setup

- [ ] Create the public GitHub repo `jroitgrund/polyglot`.
- [ ] Scaffold the blank page: Vite 8, React, TypeScript, pnpm.
- [ ] Add Oxlint (type-aware), oxfmt and Vitest.
- [ ] Add the `ci` workflow: lint, format check, type check, tests, build.
- [ ] Create the Cloudflare Pages project `polyglot`.
- [ ] Create the `production` environment, limited to `main`, with `CLOUDFLARE_API_TOKEN`.
- [ ] Add the `deploy` job: deploy to Cloudflare Pages, then check the deployed URL.

## Features

- [ ] Get the Google OAuth client ID and secret from the user.
- [ ] Google sign-in with `@azure/msal-browser`. First check that msal-browser works with Google's
      OIDC endpoints, and whether Google requires `client_secret` for the token exchange.
- [ ] Storage module: read and save all state in the Drive `appDataFolder`.
- [ ] Zustand store, loaded from and saved through the storage module.
- [ ] Prebuilt language decks.
- [ ] Spaced-repetition review.
- [ ] PWA support with vite-plugin-pwa.
