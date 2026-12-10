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
- App config, such as the OAuth client ID, is TypeScript constants in the source. The app has no
  env var or secret system.

## Stack

| Concern             | Choice                                                   |
| ------------------- | -------------------------------------------------------- |
| Runtime for tooling | Node 26 (current LTS), pinned in `.node-version` (fnm)   |
| Package manager     | pnpm, pinned with `packageManager` in `package.json`     |
| Language            | TypeScript, strict                                       |
| UI                  | React                                                    |
| State               | Zustand                                                  |
| Validation          | Zod, at each boundary (for example data read from Drive) |
| Build               | Vite 8 (Rolldown bundler)                                |
| PWA                 | vite-plugin-pwa (not added yet, see [PWA](#pwa))         |
| Lint                | Oxlint, with type-aware rules through `oxlint-tsgolint`  |
| Format              | oxfmt                                                    |
| Tests               | Vitest                                                   |
| Auth                | Browser-only OIDC, Google only (library not decided)     |
| Storage             | Google Drive `appDataFolder`                             |
| Hosting             | Cloudflare Workers static assets (no Worker code)        |
| CI/CD               | GitHub Actions                                           |

## Auth

The app signs users in with Google OIDC, with the scopes `openid`, `email`, `profile` and
`https://www.googleapis.com/auth/drive.appdata`.

Google is the only identity provider.

The whole app is behind sign-in. A signed-out user sees only a sign-in page with a "Sign in with
Google" button. No other page renders until the user is signed in.

The flow is authorization code with PKCE, in the browser. Google's token endpoint requires
`client_secret` for the "Web application" OAuth client, even with PKCE, so the app must send the
secret from the browser. That secret is then public by design: it lives in committed config, not
in a GitHub secret.

msal-browser has no option to send `client_secret`. Its `extraParameters` adds the secret to the
token request, but also to the authorize URL, and Google refuses `client_secret` there. So
msal-browser cannot complete sign-in with this client, and the auth library is not decided.

The OAuth client accepts the redirect URIs `http://localhost:5173/` and
`https://polyglot.jroitgrund.workers.dev/`. Google matches redirect URIs exactly, so each must end
with `/`.

The OAuth client lives in the Google Cloud project `polyglot-517310`. Its client ID is public and
is hardcoded in the app: `376693674625-7bk9s8b55hk5rl47sku769ecg78vdaja.apps.googleusercontent.com`.

## Storage and sync

All user state lives in the Drive `appDataFolder` of the signed-in user. This is a hidden folder
that only this app can read and write. The scope `drive.appdata` gives access to it and to nothing
else in the user's Drive.

The storage module `src/storage/drive.ts` reads all state from `appDataFolder` and saves all state
to it. It is the only code that calls the Drive API. `src/storage/appData.ts` holds the Zod schema,
the file name and the default data. The Zustand store loads from the storage module and saves
through it.

All app data is one JSON file in `appDataFolder`. Its name is the constant `polyglot-data`.

When the app loads, after sign-in:

1. The app reads `polyglot-data` and parses it with a Zod schema.
2. If the file does not exist, or does not parse, the app writes a new file with the default data.
3. The app puts the data into the Zustand store.

For now the data holds only a schema version: `{ version: 1 }`.

Prebuilt decks are static assets of the app. They are not user state.

## PWA

The service worker must not interfere with development:

- The dev server registers no service worker (`devOptions.enabled: false`).
- In production, a new build activates at once (`registerType: "autoUpdate"`), so a reload always
  serves the latest deploy.

## Visual identity

The favicon (`public/favicon.svg`) is a Rosetta stone slab with three rows of glyphs. Its colors
are the start of the palette:

- slab: dusty blue `oklch(0.55 0.06 250)`, rim `oklch(0.66 0.06 250)`
- glyphs: butter `oklch(0.93 0.06 90)`

The palette is muted and pastel. There is no PRODUCT.md or DESIGN.md yet.

## Strictness and style

- TypeScript: `strict`, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `noImplicitOverride`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`,
  `noUncheckedSideEffectImports`. Unreachable code and unused labels are errors.
- Oxlint: the `correctness`, `suspicious`, `pedantic` and `perf` categories are errors. Type-aware
  rules and the type check run in `pnpm lint`. Warnings fail the lint. See `.oxlintrc.json` for
  the extra rules, for example `curly`, `strict-boolean-expressions`, no default exports, no
  import cycles, no `Array#reduce` and no `Array#forEach`.
- oxfmt formats all files with its defaults. CI fails if a file is not formatted.

## Deploy

- Host: Cloudflare Workers with static assets, Worker `polyglot`, account
  `bddbd2feb723efae858ab1cb76d0251f`, URL https://polyglot.jroitgrund.workers.dev.
- The Worker has no code. `wrangler.jsonc` points it at `dist/` and sets
  `not_found_handling: "single-page-application"`: a path that matches no file returns
  `index.html`, so the client router handles it.
- Vite does not know the host. It builds `dist/`, and `wrangler deploy` uploads it.
- On each pull request and each push to `main`, the `check` job of `.github/workflows/ci.yml` runs
  the format check, lint (with type check), tests and build.
- On each push to `main`, the `deploy` job runs `wrangler deploy` with the `dist/` of the `check`
  job. Then it fetches the site and compares it with `dist/index.html`, to check that the new
  build is live.
- The `deploy` job runs in the GitHub environment `production`. Only `main` can deploy to this
  environment.
- The environment holds the only secret of the repo: `CLOUDFLARE_API_TOKEN`, the custom token
  `polyglot-deploy`, limited to this account. Its permissions:
  - Account → Workers Scripts → Edit
  - Account → Account Settings → Read
  - User → User Details → Read
  - User → Memberships → Read
- Cloudflare has no OIDC federation for GitHub Actions, so a scoped API token is necessary. The
  account ID is not a secret, so it is in the workflow.

## Repo and workflow

- Repo: https://github.com/jroitgrund/polyglot (public).
- Run `gh` commands as `jroitgrund`: `GH_TOKEN=$(gh auth token -u jroitgrund) gh ...`.
- Run git remote commands with the personal key:
  `GIT_SSH_COMMAND="ssh -i ~/.ssh/id_ed25519_github_personal -o IdentitiesOnly=yes" git ...`.
- Make small commits, with conventional commit messages and no scope.
- `TODO.md` lists the work that is planned but not done.
- `UP-TO-YOU.md` (local only, git ignores it) lists the actions that only the user can do.

## Local development

- Node comes from fnm. In a non-interactive shell `fnm use` fails, so put Node 26 on the path:
  `export PATH="$HOME/.local/share/fnm/node-versions/v26.15.0/installation/bin:$PATH"`.
- Scripts: `pnpm dev`, `pnpm build`, `pnpm lint` (includes the type check), `pnpm fmt`,
  `pnpm fmt:check`, `pnpm test`. CI runs the same scripts.
- Check each visible change in a browser with
  `npx agent-browser --args "--no-sandbox,--disable-gpu" <cmd>`.
- The dev server runs on `http://localhost:5173`. The Google OAuth client accepts this origin.
