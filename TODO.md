# TODO

Planned work that is not done. Remove an item in the commit that completes it.

## Next

- [ ] Sign-in gate. A signed-out user sees only a sign-in page with a "Sign in with Google" button.
      All other pages render only after sign-in. Blocked: the user must choose the auth library
      (see `UP-TO-YOU.md`), because msal-browser cannot send the `client_secret` that Google
      requires.
- [ ] App data load. After sign-in, call `loadAppData` from `src/storage/drive.ts` with the access
      token. Blocked by the sign-in gate.
  - [ ] Zustand store, loaded from and saved through the storage module. Blocked: the user must
        choose the sync model (see `UP-TO-YOU.md`).

## Later

- [ ] Prebuilt language decks.
- [ ] Spaced-repetition review.
- [ ] PWA support with vite-plugin-pwa.
