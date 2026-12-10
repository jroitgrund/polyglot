import { omit } from "es-toolkit";
import { type DeckProgress, EMPTY_DECK_PROGRESS } from "./progress.ts";

/**
 * The review state of each deck that the user added, by deck UUID. A deck is added exactly when
 * the library holds its progress.
 */
export type Library = Readonly<Record<string, DeckProgress>>;

export function isAdded(library: Library, deckId: string): boolean {
  return library[deckId] !== undefined;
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
