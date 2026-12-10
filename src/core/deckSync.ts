import { uniq } from "es-toolkit";
import type { Deck, DeckInfo } from "./deck.ts";

/** The download of an added deck on this device. */
export type DeckDownload =
  | { readonly kind: "checking" }
  | { readonly kind: "downloading"; readonly fraction: number }
  | { readonly kind: "failed"; readonly message: string }
  | { readonly kind: "ready"; readonly deck: Deck };

export interface DeckSyncPlan {
  /** The added decks with no download. */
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
    download: added.filter((info) => downloads[info.id] === undefined),
    remove: uniq([...cachedDeckIds, ...Object.keys(downloads)]).filter(
      (deckId) => !addedIds.has(deckId) && !isRunning(downloads[deckId]),
    ),
  };
}

function isRunning(download: DeckDownload | undefined): boolean {
  return download?.kind === "checking" || download?.kind === "downloading";
}
