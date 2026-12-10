# TODO

Planned work that is not done. Remove an item in the commit that completes it.

## Next

- [ ] Sign-in gate. A signed-out user sees only a sign-in page with a "Sign in with Google" button.
      All other pages render only after sign-in. Use `@azure/msal-browser` as described in
      `docs/architecture.md`.
  - [ ] First check that msal-browser works with Google's OIDC endpoints.
  - [ ] Check whether Google's token endpoint requires `client_secret` with PKCE. Try without it.
        If Google refuses, ask the user for the secret (through `UP-TO-YOU.md`) and hardcode it as
        a constant.
  - [ ] Check which scopes msal-browser adds by default, and that Google accepts them.
- [ ] App data load. After sign-in, read the file `polyglot-data` from the Drive `appDataFolder` and
      parse it with a Zod schema. If the file does not exist or does not parse, write a new file
      with the default data. For now the data is only `{ version: 1 }`.
  - [ ] Storage module: the only code that calls the Drive API.
  - [ ] Zustand store, loaded from and saved through the storage module.

## Later

- [ ] Prebuilt language decks.
- [ ] Spaced-repetition review.
- [ ] PWA support with vite-plugin-pwa.
