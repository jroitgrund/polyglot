import { omit } from "es-toolkit";
import { z } from "zod";
import { DECKS } from "./catalog.ts";
import type { DeckInfo } from "./deck.ts";
import { type DeckProgress, deckProgressSchema, EMPTY_DECK_PROGRESS } from "./progress.ts";

/**
 * The review state of each deck that the user added, by deck UUID. A deck is added exactly when
 * the library holds its progress.
 */
export const librarySchema = z.record(z.uuid(), deckProgressSchema).readonly();

export type Library = z.infer<typeof librarySchema>;

export function isAdded(library: Library, deckId: string): boolean {
  return library[deckId] !== undefined;
}

export interface AddedDeck {
  readonly info: DeckInfo;
  readonly progress: DeckProgress;
}

/** The added decks of the catalog, in the order of the catalog. */
export function addedDecks(library: Library): readonly AddedDeck[] {
  return DECKS.flatMap((info) => {
    const progress = library[info.id];
    return progress === undefined ? [] : [{ info, progress }];
  });
}

/** Keeps the progress of a deck that is already added, so a second add changes nothing. */
export function addDeck(library: Library, deckId: string): Library {
  return isAdded(library, deckId) ? library : { ...library, [deckId]: EMPTY_DECK_PROGRESS };
}

/** Deletes the progress, so a deck that the user adds again starts from zero. */
export function removeDeck(library: Library, deckId: string): Library {
  return omit(library, [deckId]);
}

export function updateDeck(
  library: Library,
  deckId: string,
  update: (progress: DeckProgress) => DeckProgress,
): Library {
  const progress = library[deckId];
  return progress === undefined ? library : { ...library, [deckId]: update(progress) };
}
