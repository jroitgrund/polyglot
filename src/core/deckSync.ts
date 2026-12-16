import { uniq } from "es-toolkit";
import type { Deck, DeckInfo } from "./deck.ts";
import type { DeckVersionState } from "./deckVersions.ts";

/**
 * The download of a new version, while the older version stays in use:
 * - queued: the next sync starts it again.
 * - paused: it failed, and waits for the network or for the user to come back to the app.
 */
export type DeckUpdate =
  | { readonly kind: "queued" }
  | { readonly kind: "running"; readonly fraction: number }
  | { readonly kind: "paused" };

/** The download of an added deck on this device. */
export type DeckDownload =
  | { readonly kind: "checking" }
  | { readonly kind: "downloading"; readonly fraction: number }
  | { readonly kind: "failed"; readonly message: string }
  | { readonly kind: "updating"; readonly deck: Deck; readonly update: DeckUpdate }
  | { readonly kind: "ready"; readonly deck: Deck };

export interface DeckSyncPlan {
  /** The added decks with no download, or with a queued update. */
  readonly download: readonly DeckInfo[];
  /** The decks that are not added: delete their files and forget their download. */
  readonly remove: readonly string[];
}

/**
 * The steps that bring the deck cache in step with the added decks. A deck whose download runs
 * stays out of `remove`, because the download still writes files: the next plan removes it.
 */
export function planDeckSync(
  added: readonly DeckInfo[],
  downloads: Readonly<Record<string, DeckDownload>>,
  cachedDeckIds: ReadonlySet<string>,
): DeckSyncPlan {
  const addedIds = new Set(added.map((info) => info.id));
  return {
    download: added.filter((info) => isWaiting(downloads[info.id])),
    remove: uniq([...cachedDeckIds, ...Object.keys(downloads)]).filter(
      (deckId) => !addedIds.has(deckId) && !isRunning(downloads[deckId]),
    ),
  };
}

/** The deck that a review can use. Undefined if no version is complete. */
export function usableDeck(download: DeckDownload | undefined): Deck | undefined {
  return download?.kind === "ready" || download?.kind === "updating" ? download.deck : undefined;
}

/** The next step of a download, from the files that the cache holds. */
export type DeckDownloadPlan =
  /** `usable` is the older version that stays in use. Undefined at the first download. */
  | { readonly kind: "download"; readonly usable: Deck | undefined }
  | { readonly kind: "use"; readonly deck: Deck; readonly deleteUnused: boolean };

/**
 * `inUse` is the deck that a review can have open. Such a review can still play a recording of
 * the older version, so the older files then stay until the next start of the app.
 */
export function planDeckDownload(
  state: DeckVersionState,
  inUse: Deck | undefined,
): DeckDownloadPlan {
  return state.kind === "current"
    ? { kind: "use", deck: state.deck, deleteUnused: inUse === undefined }
    : { kind: "download", usable: state.kind === "updating" ? state.deck : undefined };
}

/** The download before the check of the cache. */
export function startedDownload(inUse: Deck | undefined): DeckDownload {
  return inUse === undefined ? { kind: "checking" } : runningDownload(inUse, 0);
}

export function runningDownload(usable: Deck | undefined, fraction: number): DeckDownload {
  return usable === undefined
    ? { kind: "downloading", fraction }
    : { kind: "updating", deck: usable, update: { kind: "running", fraction } };
}

/** A failed update keeps the older version in use. */
export function failedDownload(usable: Deck | undefined, message: string): DeckDownload {
  return usable === undefined
    ? { kind: "failed", message }
    : { kind: "updating", deck: usable, update: { kind: "paused" } };
}

/** The next sync then starts the paused update again. */
export function resumeUpdate(download: DeckDownload): DeckDownload {
  return download.kind === "updating" && download.update.kind === "paused"
    ? { ...download, update: { kind: "queued" } }
    : download;
}

function isWaiting(download: DeckDownload | undefined): boolean {
  return (
    download === undefined || (download.kind === "updating" && download.update.kind === "queued")
  );
}

function isRunning(download: DeckDownload | undefined): boolean {
  return (
    download?.kind === "checking" ||
    download?.kind === "downloading" ||
    (download?.kind === "updating" && download.update.kind === "running")
  );
}
