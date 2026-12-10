# TODO

Planned work that is not done. Remove an item in the commit that completes it.

## Setup

- [ ] Create a Cloudflare API token (Workers Scripts: Edit) and store it as
      `CLOUDFLARE_API_TOKEN` in the `production` environment.
- [ ] Check that the first deploy from `main` succeeds.

## Features

- [ ] Get the Google OAuth client ID from the user. Ask for the secret only if Google requires it.
- [ ] Google sign-in with `@azure/msal-browser`. First check that msal-browser works with Google's
      OIDC endpoints, and whether Google requires `client_secret` for the token exchange.
- [ ] Storage module: read and save all state in the Drive `appDataFolder`.
- [ ] Zustand store, loaded from and saved through the storage module.
- [ ] Prebuilt language decks.
- [ ] Spaced-repetition review.
- [ ] PWA support with vite-plugin-pwa.
