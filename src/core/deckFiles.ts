import { uniq } from "es-toolkit";
import type { Deck } from "./deck.ts";

export const CARDS_FILE = "cards.csv";

/**
 * The cards file changes in place, so it is `mutable`. An audio file never changes, because a new
 * recording gets a new name, so it is `immutable`.
 */
export type Freshness = "mutable" | "immutable";

export interface DeckFile {
  /** `<deck id>/<file name>`, relative to the root of the deck bucket. */
  readonly path: string;
  readonly freshness: Freshness;
}

export type DownloadState =
  | { readonly kind: "downloaded" }
  | {
      readonly kind: "incomplete";
      readonly missing: readonly DeckFile[];
      readonly total: number;
    };

export function deckFile(deckId: string, name: string): DeckFile {
  return { path: `${deckId}/${name}`, freshness: name === CARDS_FILE ? "mutable" : "immutable" };
}

/** All the files that a deck needs offline: its cards file and its audio. */
export function deckFiles(deckId: string, deck: Deck): readonly DeckFile[] {
  const audio = uniq(
    deck.cards.flatMap((card) => (card.row.audio === null ? [] : [card.row.audio])),
  );
  return [CARDS_FILE, ...audio].map((name) => deckFile(deckId, name));
}

export function downloadState(
  files: readonly DeckFile[],
  cachedPaths: ReadonlySet<string>,
): DownloadState {
  const missing = files.filter((file) => !cachedPaths.has(file.path));
  return missing.length === 0
    ? { kind: "downloaded" }
    : { kind: "incomplete", missing, total: files.length };
}

/** The part of the deck in the cache, from 0 to 1, after `fetched` of the missing files. */
export function downloadedFraction(state: DownloadState, fetched: number): number {
  return state.kind === "downloaded"
    ? 1
    : (state.total - state.missing.length + fetched) / state.total;
}
