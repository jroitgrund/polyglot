# Polyglot: architecture and decisions

This document records every architecture, style and tool decision. It states the current truth.
Update it in the same commit as the change that alters a decision.

## Product

Polyglot (working name) is a spaced-repetition flashcard app, a replacement for Anki, for
languages only. It ships prebuilt decks. Users do not build their own decks.

The app runs entirely in the browser, and installs as a PWA.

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
| Routing             | React Router, data mode (loaders)                        |
| State               | Zustand                                                  |
| Validation          | Zod, at each boundary (for example data read from Drive) |
| Scheduler           | `ts-fsrs` (FSRS-7)                                       |
| CSV                 | PapaParse                                                |
| Array and object    | es-toolkit                                               |
| Dates               | date-fns, on the native `Date`                           |
| Build               | Vite 8 (Rolldown bundler)                                |
| PWA                 | vite-plugin-pwa, Workbox `generateSW`                    |
| Lint                | Oxlint, with type-aware rules through `oxlint-tsgolint`  |
| Format              | oxfmt                                                    |
| Tests               | Vitest                                                   |
| Auth                | `oidc-client-ts`, browser-only OIDC, Google only         |
| Storage             | Google Drive `appDataFolder`                             |
| Hosting             | Cloudflare Workers static assets (no Worker code)        |
| CI/CD               | GitHub Actions                                           |

## Auth

The app signs users in with Google OIDC, with the scopes `openid`, `email`, `profile` and
`https://www.googleapis.com/auth/drive.appdata`.

Google is the only identity provider.

The whole app is behind sign-in. A signed-out user sees only a sign-in page with a "Sign in with
Google" button. No other page renders until the user is signed in.

The flow is authorization code with PKCE, in the browser, through `oidc-client-ts`.
`src/auth/auth.ts` is the only code that uses it. `src/auth/googleClient.ts` holds the client
constants.

Google's token endpoint requires `client_secret` for the "Web application" OAuth client, even with
PKCE, so the app sends the secret from the browser. oidc-client-ts sends it only in the token
request, not in the authorize URL. The secret is public by design: it is a constant in the source,
not a GitHub secret.

The app asks for `access_type=offline` and `prompt=consent`, because Google returns a refresh token
only for offline access, and only when the user sees the consent screen. oidc-client-ts keeps the
user and its tokens in `localStorage`, so the session survives a reload.

Google lets the user refuse a scope on the consent screen. If the granted scopes do not include
`drive.appdata`, the sign-in fails: the app deletes the tokens (`storeUser(null)`, which fires no
`userUnloaded` event) and shows `/sign-in` with the error. A failed code exchange, and a sign-in that
cannot reach Google, also show `/sign-in` with the error.

`authorizedFetch` in `src/auth/auth.ts` sends every Drive request:

1. If no tokens are stored, another tab signed out. It calls `removeUser`, which fires
   `userUnloaded` in this tab too, so the app goes to `/sign-in`. A tab finds out about a sign-out
   in another tab only at its next Drive request.
2. It sends the request with the stored access token, and assumes that the token is valid.
3. If Drive answers 401, it renews the access token with the refresh token (`signinSilent` of
   oidc-client-ts), and sends the request again.
4. If Google refuses the refresh token, it deletes the stored tokens (`removeUser`). oidc-client-ts
   then fires its `userUnloaded` event, and the app goes to `/sign-in`.
5. If the network fails, it keeps the tokens, so the app works offline.

The OAuth client accepts the redirect URIs `http://localhost:5173/` and
`https://polyglot.jroitgrund.workers.dev/`. Google matches redirect URIs exactly, so each must end
with `/`.

The OAuth client lives in the Google Cloud project `polyglot-517310`. Its client ID is public and
is hardcoded in the app: `376693674625-7bk9s8b55hk5rl47sku769ecg78vdaja.apps.googleusercontent.com`.

## Tabs

Only one tab runs the app. Two tabs would each keep their own copy of the data in memory, and
each would overwrite the changes of the other.

- `src/main.tsx` takes the Web Lock `polyglot-tab` (`src/tabLock.ts`) before it loads any other
  app module. The tab keeps the lock until it closes. The browser then releases it, also after a
  crash.
- If another tab holds the lock, the tab shows "Polyglot is open in another tab", and waits. When
  the other tab closes, it gets the lock, and the app starts.
- `src/app.tsx` creates the router. `src/main.tsx` imports it only after it gets the lock.

## Routes

`src/routes.ts` lists the routes. Their loaders (`src/loaders.ts`) run before a route renders:

- `/`, the deck list. Google redirects back to `/` after sign-in.
  1. If the URL is the redirect back from Google, the loader redeems the code. On success it
     redirects to `/`. On failure it redirects to `/sign-in?error=<message>`.
  2. It reads the stored user, with no network request. If there is no user, it redirects to
     `/sign-in`.
  3. The first time, it hydrates the Zustand store through the sync storage (see below). Until
     the store hydrates, the loader throws, so no screen renders and no change is written.
  4. It starts the deck sync (see [Added decks](#added-decks)), and waits until the sync knows,
     for each added deck, the files that the cache lacks.
- `/review/:deckId`, the review of one deck, or "Done for today" when no card is left today. Its
  loader does steps 2 and 3, waits until the cache holds all the files of the deck, and loads the
  FSRS model. If the user did not add the deck, or its download fails, it redirects to `/`.
- `/sign-in`, the "Sign in with Google" button, and the error of the last sign-in. If a user is
  signed in, the loader redirects to `/`.

Until the first loader ends, the route shows the mark, the wordmark and "Loading…" with a spinner. The
spinner appears after 400 ms, so a fast start does not show it.

If a loader throws, the route shows "The app could not start" with the error, and "Try again", which
reloads the page.

"Sign out" deletes the stored tokens. oidc-client-ts then fires `userUnloaded`, and the app goes to
`/sign-in`. The local copy of the data stays, so the same account finds it at the next sign-in.

## Storage and sync

All user state lives in the Drive `appDataFolder` of the signed-in user. This is a hidden folder
that only this app can read and write. The scope `drive.appdata` gives access to it and to nothing
else in the user's Drive.

The storage module `src/storage/drive.ts` reads all state from `appDataFolder` and saves all state
to it. It is the only code that calls the Drive API. `src/storage/appData.ts` holds the Zod schema,
the file name, the default data, and `planDriveSync`, the pure plan of a sync: stop, write to
Drive, or write nothing.

All app data is one JSON file in `appDataFolder`. Its name is the constant `polyglot-data`. Drive does not
keep names unique, so two devices at first start can each create a file. Every device reads and
writes the oldest file (`orderBy=createdTime`), so the data never switches between files.

Sync between devices:

- The Zustand store (`src/store.ts`) uses the `persist` middleware with the custom storage
  `src/storage/syncStorage.ts`. The store hydrates only after sign-in.
- `localStorage` holds a copy of the state on the device.
- The local copy belongs to one Google account, which `polyglot-owner` records. If another account
  signs in, the app deletes the local copy, so the data of one account never goes to the Drive of
  another.
- A sync (`syncWithDrive`) reads the Drive file, merges it with the local copy, and writes the
  result to Drive if Drive lacks part of it. The store then gets the result, so it receives the
  changes of the other devices.
- A sync runs at start, 2 seconds after the last change, when the user comes back to the app, and
  when the browser goes back online. Before the start, no sync runs, because the local copy can
  belong to another account.
  On each change, the storage writes the local copy at once.
- The sync changes the store only if the result differs from it. Each change of the store starts
  a sync, so a change with no difference would make the syncs run forever.
- If two devices write Drive at the same time, one write erases the other (Drive v3 has no
  conditional write). The erased device still has its changes in its local copy, and its next
  sync merges them in again.
- If Drive cannot be reached at start, the app starts from the local copy. If the device has no
  local copy, the app does not start: it shows "The app could not start" with the error of the
  sync, and "Try again". A start from the default data would show each card as new. The answer to
  such a card is the latest one, so the merge would replace the progress of the card in Drive.
- A Drive file or local copy of an older version goes through the [migrations](#migrations) when the
  app reads it, so the merge sees only data of the current version.
- A Drive file or local copy that does not parse, or whose version has no migration, counts as no
  data, and the sync writes over it.
- A Drive file of a newer version stops the sync, and the sync writes nothing. The app then works
  from the local copy, with no sync, until a reload gets the newer build.

The data is `{ version: 4, decks, pressedButtons }`. `decks` holds an entry for each deck that the
user added or removed, by deck UUID: `{ generation, progress }` or `{ generation, removed: true }`.
The first "Add" of a deck gives generation 1. "Remove" keeps the generation, and an "Add" after a
removal gives the next one. `pressedButtons` holds the review buttons that the user pressed at least
once (see [Review](#review)). Data with no `pressedButtons` parses as an empty list.

### Migrations

Each change of the saved format makes a new version, with a migration from the version before it. So
a new build keeps the data of an older build.

- `src/storage/migrations/v<n>.ts` turns the JSON of version n into the JSON of version n + 1. Its
  schema describes only the fields that change, and the other fields pass through. It imports
  nothing from `src/core/`, so a later change of the core cannot break it.
- `src/storage/migrations/index.ts` lists the migrations in order, from version 2, the oldest version
  that the app reads. The current version is the last migration + 1, so nobody sets it by hand.
- `parseAppData` in `src/storage/appData.ts` reads the version, runs each migration from that version
  on, then parses the result with the current schema. The Drive file and the local copy both go
  through it.
- A test compares the JSON schema of the app data with the snapshot of the current version,
  `src/storage/migrations/schemas/v<n>.snap`. So a change of the format with no migration fails CI.
- `src/storage/migrations/examples/v<n>.json` holds an example of the data of version n, and the same
  data in the current format. A test migrates the example of each older version.

To change the format: change the schema, add `v<n>.ts` and its example, update the `migrated` part
of the other examples, and run the tests to write the new snapshot.

The migration from version 2 uses the time of each entry (`addedAt` or `removedAt`), in milliseconds,
as its generation. So two devices that migrate their own copies keep the order of their entries.

The migration from version 3 adds the start time of the day to `today`: 4 am of that day, in the time
zone of the device.

### Merge

The merge (`mergeLibrary` in `src/core/library.ts`, `mergeProgress` in `src/core/progress.ts`) is
idempotent, commutative and associative. So any device can merge any two copies, in any order, any
number of times, and all devices converge to the same data. The rules:

- Decks: the entry with the higher generation wins, so a deck that the user removed and added again
  starts from zero. In the same generation, a removal wins, and the progress of two added entries
  merges. So two devices that each add the same deck keep the answers of both. A removed deck keeps
  its entry, so a merge can tell a deck that one device removed from a deck that the other device
  added.
- If another device added and removed a deck, an "Add" on a device that did not sync yet disappears
  at its next sync. The user must tap "Add" again.
- Cards: the card with the later `fsrs.lastReviewAt` wins. `introducedAt` is the earlier of the
  two. If both devices answered the same card between two syncs, the older answer is lost, because
  the newer memory state did not see it.
- `today`: the later day wins. On the same day, `start` is the earlier of the two,
  `ahead` and `forgotten` are the union, and `extraNew` is the larger value. A sum would count one
  "More new cards" again at each merge. So if both devices tapped "More new cards" on the same day,
  the merge keeps one of the two taps.
- `ahead` and `forgotten` are card sets: sorted lists with no duplicates (`cardSet`). Two devices
  that hold the same set then hold the same list.
- `pressedButtons`: the union, sorted. So a hint never shows again after the user pressed its
  button on one device.
- Times come from the device clocks. A device with a wrong clock can win a card that it must lose.

Prebuilt decks are not user state.

## Decks

### Storage

- Every deck and its audio live in the R2 bucket `polyglot-decks`. The app reads them from its
  public `r2.dev` URL, https://pub-8730d4e87a6d4b5cbafad9ecfff80d3c.r2.dev, so the bucket has a
  CORS rule for the app origins. `src/core/deckFiles.ts` holds the URL.
- `src/core/catalog.ts` holds the list of decks: the UUID, the current version and the
  metadata of each deck. Each deck is a folder `<deck UUID>/` in the bucket, with the cards file of
  each [version](#versions) and the audio files.
- Decks are written directly in the [format](#format) below, in `decks/<deck UUID>/` on the
  machine of a person. Git ignores `decks/`: the deck files live only in the bucket.
- `node scripts/uploadDeck.ts <deck UUID>` uploads the folder to the bucket with
  `wrangler r2 object put`. A person runs it on their machine, signed in with `wrangler login`. CI
  does not upload decks.
- A deck file never changes at its URL. The upload gives each file the header
  `Cache-Control: public, max-age=31536000, immutable`.
- The page caches the deck files itself, in the Cache Storage cache `polyglot-decks`, through
  `src/decks/deckCache.ts`. The service worker does not touch them:
  - The download of a deck fetches every file of the deck that the cache does not have, so the
    deck works offline. It fetches the cards file first, because it needs the cards to know
    the audio files. The cache then keeps each file until the deck does not use it.
  - The download is the only code that fetches a deck file from the network. The review reads
    the files from the cache only. If the browser deletes the cache during a review, the audio
    does not play, and the deck sync downloads the deck again at the next start.
- The app calls `navigator.storage.persist()`, so the browser does not delete the cache when disk
  space is low.
- Safari asks for audio with `Range` requests, and a cached full response does not answer them. So
  the app fetches each audio file with `fetch()` and plays it from a blob URL.
- `r2.dev` has a rate limit, and Cloudflare says that it is not for production. A custom domain on
  the bucket removes the limit, and changes only the base URL in the app.

### Versions

- Each version of a deck has its own cards file: `cards.csv` for version 1, then `cards-2.csv`,
  `cards-3.csv`. The versions share the audio files that did not change.
- The row ID says which card of a new version continues an old one. A row that keeps its ID keeps
  its progress, also if its text, note or recording changes. A row with a new ID starts from zero.
  The progress of a removed row stays in the user data, so an update does not write to the user
  data. The app reads it only to count the cards answered today, for the daily limit and for the
  place of each card in the session. So an update adds no new cards and keeps the order of the
  cards left.
- A removed row ID is never used again, because the new row would get the progress of the old one.
- A version is complete when the cache holds its cards file and all its audio. The app uses the
  newest complete version, up to the version of the catalog. `deckVersionState` in
  `src/core/deckVersions.ts` computes this from the files in the cache. The app saves no version,
  so it never disagrees with the cache.
- During the download of a new version, the older one stays in use, and the deck shows "Updating"
  with a meter. The last file of the new version makes the switch.
- A review takes its deck when it opens, and keeps it until it closes. So the switch never changes
  an open review.
- A failed update shows nothing. It starts again when the app starts, when the browser goes back
  online, and when the user comes back to the app. Only the missing files download.
- The deck sync deletes the files that the new version does not use at the next start of the app,
  before a review can open. An open review can still play a recording of the older version.
- The files of the older versions stay in the bucket, because an older build of the app needs them.

To publish a version:

1. Set `VERSION` in the build of the deck, run it, and read the list of the rows that stay, are new
   or are removed.
2. Run the upload. It refuses to replace a cards file that is already in the bucket with another
   content. It uploads the cards file last, so a cards file in the bucket has all its audio.
3. Set `version` and `cardCount` in `src/core/catalog.ts`, and deploy.

### Added decks

- A deck is added exactly when the user data holds its entry with `progress`. The user data is the
  source of truth: "Add" and "Remove" change only the user data.
- The deck sync (`src/decks/deckSync.ts`) makes the cache converge to the added decks. It runs at
  start, at each change of the added decks (on this device or from Drive), at "Retry", and when
  the browser goes back online:
  1. It reads the decks that have files in the cache.
  2. It deletes the files of each deck that is not added, unless the download of the deck runs.
  3. It starts the download of each added deck that has no download, or whose update must start
     again.
- The pure plan of these steps is `planDeckSync` in `src/core/deckSync.ts`. `planDeckDownload` there
  plans the download of one deck: use the deck in the cache, or download the current version.
- One sync runs at a time, and each download ends with a sync. So a deletion never runs at the
  same time as a download of the same deck, and the files of a deck that the user removed during
  its download are deleted when the download ends.
- After the first failed file, a download fetches no other file, and ends as failed with "Retry".
- If the sync fails, for example because Cache Storage refuses it, each added deck with no
  download ends as failed with "Retry".
- A download stops when the user removes the deck. It then ends with no download state, so the
  next sync plans the deck from the user data, also if the user added the deck again.
- An added deck shows in "Your decks" with its download progress, or with "Retry" after a failed
  download. The user can start its review only when a version is complete in the cache.
- `useDeckStore` in `src/decks/deckSync.ts` holds the download of each added deck, and its parsed
  cards when the download is done. It is a Zustand store that is not saved anywhere.

### Format

The cards file has one row for each item to learn, with these columns:

| Column         | Content                                                               |
| -------------- | --------------------------------------------------------------------- |
| `id`           | UUID of the row.                                                      |
| `cards`        | The cards that the row makes: one or more of `read`, `listen`, `say`. |
| `native_text`  | The text to remember or to explain, in the native language.           |
| `native_note`  | Optional. Secondary text, shown with the native side.                 |
| `foreign_text` | The text to remember or to explain, in the foreign language.          |
| `foreign_note` | Optional. Secondary text, shown with the foreign side.                |
| `audio`        | Optional. A short hash of the audio file of `foreign_text`.           |

- Text has two kinds: the text and the note. Neither language ranks above the other. There is no
  inline markup. A note can hold line breaks.
- The audio file is `<id>-<hash>.m4a` (AAC, about 32 kbit/s mono). The hash comes from the
  bytes of the file, so a new recording gets a new URL.
- The audio belongs to the foreign side.

Each value of `cards` is one card:

| Card     | Prompt                       | Answer adds                   |
| -------- | ---------------------------- | ----------------------------- |
| `read`   | foreign text, note and audio | native text and note          |
| `listen` | foreign audio only           | foreign text and note, native |
| `say`    | native text and note         | foreign text, note and audio  |

- A note shows with its side.
- After the reveal, the prompt stays on the screen.
- The app writes the instruction of each card, for example "Say it in Sinhala". The deck does not.
- The card ID is `<row id>/<card>`. The review state in Drive uses it.
- The cards of one row are siblings.

### The Sinhala deck

The Sinhala deck teaches spoken Sinhala to a French speaker, in 36 lessons of 20 to 24 cards. Its
sources and its build live in `decks/sources/sinhala/`, which git ignores with the rest of `decks/`.
`uv run build.py` there writes `decks/<deck UUID>/`. `DESIGN.md` there records its decisions.

| Row      | `cards`    | Native | Foreign                                                         |
| -------- | ---------- | ------ | --------------------------------------------------------------- |
| word     | `read say` | French | ASCII of the Sinhala; note: French respelling, grammar or sound |
| sentence | `read say` | French | ASCII of the Sinhala; note: French respelling, grammar or sound |

- The row UUID is the UUID v5 of the row key in the content, with the deck UUID as the namespace.
  So a new build keeps the review progress of each row.
- The deck has no audio. The first line of the foreign note is a respelling that a French speaker
  reads aloud, for example `[ éé-keu ya-tou-rak ]` for `eeka yathurak`. The build makes it from the
  Sinhala script.
- A grammar note goes on the foreign side, because a `say` prompt shows the native side.

## Review

The app shows one deck at a time. Each deck has its own daily session.

- Scheduler: FSRS-7 with the default parameters, through `DefaultScheduler` of `ts-fsrs`. No
  optimizer. Desired retention 90%, fixed. A "Forgot" puts the card on the default learning steps
  (1 and 10 minutes).
- Two buttons: "Forgot" (FSRS Again) and "Remembered" (FSRS Good). There is no undo.
- 20 new cards per day for each deck, in the order of the rows, and in the order of `cards` inside
  a row. Reviews have no daily limit, because a limit hides the late cards until they become a
  larger pile.
- The session shows, in this order:
  1. The cards due today and the new cards of today, mixed evenly. Each card keeps its place as
     the user answers, because its place counts the cards that the user answered today.
  2. The cards that "Review ahead" added, by due date.
  3. The cards answered today that are due again today, for example a failed card. There are no
     timers: such a card shows at the end of the session, even before its due time.
- Siblings never show on the same day, for new cards and reviews. A sibling gives the answer of
  the other, so the second sibling of a day gets a "Remembered" from short-term memory, and FSRS
  then gives it too long an interval.
- Intervals have fuzz, so the cards learned on the same day spread across several days.
- When the session ends, two buttons give more cards:
  - "More new cards" adds the next 10 new cards to the session.
  - "Review ahead" adds the 10 not-due cards with the earliest due date. The app records each
    answer with FSRS, which gives an early review a smaller stability gain, so the card moves
    later, but less far than after a review on time. The sibling rule applies. Cards that the user
    reviewed today do not show: a second "Remembered" on the same day gives too long an interval,
    as with siblings.
- A day starts at 4 am local time. The day never goes back: after a time zone change to the west,
  the session keeps the stored day until the local day passes it. The progress saves the start time
  of its day, so the answers given before the change still count for that day. `currentDay` in
  `src/core/session.ts` returns the day of a deck, and all the code that needs the day uses it.
- A card that fails often gets no special handling.
- Audio plays when its side shows, with a replay button. A `read` or `listen` card plays it with
  the prompt, a `say` card at the reveal.
- One recording plays at a time. The audio stops when the next card shows or the review closes:
  each card opens its own channel (`openAudioChannel` in `src/decks/audio.ts`), and the cleanup of
  a card stops only the audio of its channel. A recording that loads after a newer play started
  does not play.
- A card is known when FSRS schedules it 21 days or more ahead, as a "mature" card in Anki. A card
  that the user answered and that is not known is learning.
- The forecast counts the cards whose due date falls on each of the next 7 days.
- "Done for today" counts the cards answered today, and the cards that got a "Forgot" today.
- Each of "Show answer", "Forgot" and "Remembered" shows a hint above it, with an arrow, until
  the user presses it for the first time. The review data cannot tell this, because a "Forgot" on
  a new card leaves no trace in its memory state, and `forgotten` resets each day. So the user data
  records the pressed buttons (`pressedButtons`).
- The app has no settings.

## PWA

`vite.config.ts` configures vite-plugin-pwa:

- The manifest: `display: standalone`, `orientation: portrait`, theme and background color
  `--ground` in sRGB.
- The icons: the plugin generates the PNG icons and `favicon.ico` from `public/favicon.svg` at
  build (preset `minimal-2023`), and adds their links to `index.html`. iOS takes only the PNG
  `apple-touch-icon` for the home screen.
- The service worker precaches the whole build, also the lazy FSRS model chunks. Every navigation,
  also the redirect back from Google, gets the precached `index.html`. So the app starts with no
  network: the shell comes from the precache, the data from the local copy, the decks from
  `polyglot-decks`.
- The service worker serves only the app shell. It must not cache the deck bucket, because the
  page already caches the deck files in `polyglot-decks`, and the two caches would get out of
  step. It does not touch Drive or Google sign-in.

Updates:

- `src/appUpdate.ts` registers the service worker. It looks for a new `sw.js` at start, when the
  user comes back to the app, and when the network is back.
- The browser downloads the new build in the background, and the old build keeps working. The
  deck list shows a spinner with "Updating…". If the download fails, the message goes away, and
  the next check tries again.
- A new service worker waits until no page uses the old one, unless it gets the message
  `SKIP_WAITING`. `src/app.tsx` sends this message when the download is complete, no review is
  open and no loader runs. A reload during a review would hide the answer of the card and stop the
  audio. A reload during a loader could interrupt the sign-in.
- When the new service worker activates, each open tab reloads, because the new service worker
  deletes the lazy chunks of the old build. The store writes each change to `localStorage` at once,
  so the reload loses no progress.
- The footer of the deck list shows the short commit hash of the build. `vite.config.ts` reads it
  from git at build time. So each push to `main` makes a new build, also a push that changes only
  the docs.
- A broken service worker can keep users on a broken build. The escape is a deploy with
  `selfDestroying: true`, which removes the service worker and its caches.

The service worker must not interfere with development:

- The dev server registers no service worker (`devOptions.enabled: false`).
- Test the service worker with `pnpm build && pnpm preview`, on http://localhost:4173. It is
  another origin than the dev server, so its service worker never serves the dev server. Google
  sign-in does not accept this origin.

### Offline

`useOnline()` in `src/pages/browserState.ts` reads `navigator.onLine`. A browser can report a
network that does not reach the internet, so the app still handles each failed request.

With no network:

- The deck list and the sign-in page show "You are offline".
- "Add", "Retry" and "Sign in with Google" are disabled, because they need the network. When the
  network is back, the deck sync starts the failed downloads again.
- The review, "Remove" and "Sign out" work. The Drive sync runs when the network is back.

iOS:

- An app on the home screen has its own storage, apart from Safari. So the user signs in again in
  it, and it downloads the decks again.
- Safari deletes the storage of a site after 7 days with no use. An app on the home screen is
  exempt.

## Visual identity

`PRODUCT.md` holds the product facts for design work. The app is phone only, portrait:

- The phone column is at most 600px wide, wider than any phone in portrait, also with a small
  Android display size. So the app needs no width breakpoint: a phone fills the column, and a
  wider screen shows the column in the center, with blurred pastel color on the sides.
- A phone in landscape (coarse pointer, at most 500px high) shows only "Turn your phone upright
  to use Polyglot". The app stays mounted under it, so the review keeps its state.
- The viewport uses `viewport-fit=cover`, so the ground color fills the screen behind the notch and
  the home indicator. The screens pad their edges with the `safe-area-inset` values.

The look is the Rosetta stone: a card is one text in stacked bands (registers) on a lilac slab.
The prompt band is white. The answer bands wipe in below it on reveal.

The palette is mostly neutral, with pastel color only where it carries state. `src/ui/tokens.css`
holds it:

- ground: near-white with a faint lilac tint, ink: near-black violet
- lilac: the slab, the learning cards, the links
- mint: "Remembered" and the known cards
- coral: "Forgot" and errors

Fonts are system font stacks only, with no webfonts: the system sans for the UI, the system serif
(New York on iOS) for the card text.

The favicon (`public/favicon.svg`) is a Rosetta stone slab in lilac, with white glyphs.

The wordmark "Polyglot" is set in the system serif. The deck list starts with the masthead: the
slab mark and the wordmark. The masthead aligns with the edge of the groups. The section labels and
the account footer align with the text inside the rows.

## Screens

There is no page that shows a deck without its review, so the app has no deck page:

1. Sign-in: the "Sign in with Google" button, and the error of the last sign-in.
2. Deck list, after sign-in:
   - "Your decks": each added deck with its known, learning and new cards, and the cards left
     today. A tap on a deck starts its review. While the files of the deck download, the deck
     shows the progress, or "Retry" after a failed download. During an update, the deck shows
     "Updating" with a meter, and the review stays available.
   - "Edit" shows a "Remove" button on each deck. The removal asks for a confirmation in the row.
     It deletes the review progress of the deck, so a deck that the user adds again starts from
     zero. The deck sync then deletes the cards and the audio of the deck from the browser cache.
   - "Add a deck": only the decks that the user did not add, each with "Add".
   - The email of the user, the commit hash of the build, and "Sign out".
3. Review: one card at a time, then "Forgot" or "Remembered". The close button goes back to the
   deck list.
4. Done for today: the cards reviewed today, the due cards of the next 7 days, "More new cards"
   and "Review ahead". A tap on a deck with no cards left today opens this screen.

The screens have no shared menu, tab bar or footer. The review and "Done for today" have a close
button at the top left.

## Code structure

As much logic as possible lives outside React, in the functional core `src/core/`. The core holds
everything that a UI needs, so a UI of another kind (for example a CLI) can use it too:

| Module            | Content                                                                              |
| ----------------- | ------------------------------------------------------------------------------------ |
| `date.ts`         | The format of a time in the saved data.                                              |
| `deck.ts`         | Parses a cards file into rows and cards.                                             |
| `day.ts`          | The day that starts at 4 am.                                                         |
| `fsrs.ts`         | The ts-fsrs configuration, and the memory state of a card.                           |
| `progress.ts`     | The review state of a deck, saved to Drive, with its Zod schema and its merge.       |
| `session.ts`      | The session: which card shows next, what an answer changes, the "more" buttons.      |
| `face.ts`         | The bands and the audio of a card, before and after the reveal.                      |
| `catalog.ts`      | The list of decks, with their metadata and card count.                               |
| `deckFiles.ts`    | The files of a deck, and the files that the cache does not have.                     |
| `deckVersions.ts` | The version of a deck that the device uses, and the files to delete after an update. |
| `library.ts`      | The added decks: add, remove, update the review state of one deck, merge.            |
| `deckSync.ts`     | The download of an added deck, and the steps that bring the cache to the decks.      |
| `overview.ts`     | The card counts of a deck, the cards left today, the forecast, the day result.       |
| `hints.ts`        | The review buttons that show a hint, and the buttons that the user pressed.          |

- Each core function is pure: data in, data out. The core reads no clock, no randomness, no
  storage and no network. The caller passes the time.
- The one exception: `createScheduler()` loads the FSRS model. The shell calls it once, at start,
  and passes the scheduler to the core.
- React components, loaders and the store are the shell. They read input, call the core, save the
  result and render it. A component holds no domain logic.
- `src/pages/` holds the pages, which connect the store, the router and the core to `src/ui/`.
  `src/pages/views.ts` maps the output of the core to the props of the screens.
- A page reads the time through `useNow()` in `src/pages/browserState.ts`, which updates each
  minute. Event handlers read the
  clock themselves, so each answer gets its exact time.
- `src/ui/` holds the presentational components: props in, JSX out, with no store, router, loader
  or core call. Callbacks are props. The screens nest smaller parts (slab, band, rows, action bar),
  so the styles change without the shell. Each component file imports its own plain CSS file, with
  a class prefix per file.
- `src/prototype/` renders every screen of `src/ui/` with dummy data at `/prototype`, as a
  clickable flow. Only the dev server has this route.
- Lint enforces the rule. In `src/core/`, it refuses imports of React, React Router, Zustand,
  `oidc-client-ts` and the shell modules, and the use of `Date.now`, `Math.random`, `fetch`,
  `localStorage`, `window` and the other browser globals. Lint cannot see `new Date()` with no
  argument, so code review must refuse it.

The tests in `src/reviewTests/` test the core as one pipeline, with no mocks: they parse a deck
from CSV text, answer sessions with the real scheduler over simulated days, and save and load the
progress through the Drive format between days, and merge the progress of two devices. They
run in the time zone `Europe/Paris`, which has daylight saving time, so they cover the 4 am day
boundary on the days of the time change.
`decks.test.ts` fetches the current cards file of each
deck of the catalog from the bucket, and parses it. There are no unit tests of smaller parts.

## Strictness and style

- TypeScript: target and lib ES2024, `strict`, plus `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`,
  `noPropertyAccessFromIndexSignature`, `noUncheckedSideEffectImports`. Unreachable code and unused labels are errors.
- Oxlint: the `correctness`, `suspicious`, `pedantic` and `perf` categories are errors. Type-aware
  rules and the type check run in `pnpm lint`. Warnings fail the lint. See `.oxlintrc.json` for
  the extra rules, for example `curly`, `strict-boolean-expressions`, no default exports, no
  import cycles, no `Array#reduce` and no `Array#forEach`.
- Use es-toolkit and date-fns, not hand-written helpers, for each operation that they provide
  (for example `uniqBy`, `sortBy`, `windowed`, `range`, `addDays`, `startOfDay`).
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
- `up-to-you/` (local only, git ignores it) holds what waits for the user, with one file for each
  topic.

## Local development

- Node comes from fnm. In a non-interactive shell `fnm use` fails, so put Node 26 on the path:
  `export PATH="$HOME/.local/share/fnm/node-versions/v26.15.0/installation/bin:$PATH"`.
- Scripts: `pnpm dev`, `pnpm build`, `pnpm lint` (includes the type check), `pnpm fmt`,
  `pnpm fmt:check`, `pnpm test`. CI runs the same scripts.
- Check each visible change in a browser with agent-browser, as the user. Google refuses sign-in in
  a browser that automation controls, so the user signs in in their own browser, and Claude copies
  the session into the persistent agent-browser profile `.agent-browser-profile/`:
  1. The user signs in on http://localhost:5173/ in their own browser.
  2. In its console, the user copies the `localStorage` keys that start with `oidc.`, as JSON, into
     `.agent-browser-session.json`.
  3. Claude writes these keys into the `localStorage` of `localhost:5173` in the profile, then
     deletes the file. Git ignores the file and the profile.
  4. Claude tests in a headless browser:
     `npx agent-browser --profile "$PWD/.agent-browser-profile" --args "--no-sandbox,--disable-gpu,--mute-audio" <cmd>`.
     The review plays audio, so the browser must run muted.
     The session lasts as long as the refresh token (see [Auth](#auth)).
- The dev server runs on `http://localhost:5173`. The Google OAuth client accepts this origin.
