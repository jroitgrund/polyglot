import { mapValues } from "es-toolkit";
import { z } from "zod";
import { DECKS } from "./catalog.ts";
import type { DeckInfo } from "./deck.ts";
import {
  type DeckProgress,
  deckProgressSchema,
  EMPTY_DECK_PROGRESS,
  mergeProgress,
} from "./progress.ts";

/**
 * Grows each time the user adds the deck again after a removal. Two devices that each add the deck
 * with no removal between them are in the same generation.
 */
const generationSchema = z.int();

/**
 * A removed deck keeps its entry. Without it, a merge cannot tell a deck that one device removed
 * from a deck that the other device added.
 */
const deckEntrySchema = z.union([
  z.object({ generation: generationSchema, progress: deckProgressSchema }).readonly(),
  z.object({ generation: generationSchema, removed: z.literal(true) }).readonly(),
]);

type DeckEntry = z.infer<typeof deckEntrySchema>;

/** The entry of each deck that the user added or removed, by deck UUID. */
export const librarySchema = z.record(z.uuid(), deckEntrySchema).readonly();

export type Library = z.infer<typeof librarySchema>;

/** Undefined if the user did not add the deck. */
export function progressOf(library: Library, deckId: string): DeckProgress | undefined {
  const entry = library[deckId];
  return entry === undefined || "removed" in entry ? undefined : entry.progress;
}

export function isAdded(library: Library, deckId: string): boolean {
  return progressOf(library, deckId) !== undefined;
}

export interface AddedDeck {
  readonly info: DeckInfo;
  readonly progress: DeckProgress;
}

/** The added decks of the catalog, in the order of the catalog. */
export function addedDecks(library: Library): readonly AddedDeck[] {
  return DECKS.flatMap((info) => {
    const progress = progressOf(library, info.id);
    return progress === undefined ? [] : [{ info, progress }];
  });
}

/** Keeps the progress of a deck that is already added, so a second add changes nothing. */
export function addDeck(library: Library, deckId: string): Library {
  if (isAdded(library, deckId)) {
    return library;
  }
  const generation = (library[deckId]?.generation ?? 0) + 1;
  return { ...library, [deckId]: { generation, progress: EMPTY_DECK_PROGRESS } };
}

/** Deletes the progress, so a deck that the user adds again starts from zero. */
export function removeDeck(library: Library, deckId: string): Library {
  const entry = library[deckId];
  return entry === undefined || "removed" in entry
    ? library
    : { ...library, [deckId]: { generation: entry.generation, removed: true } };
}

export function updateDeck(
  library: Library,
  deckId: string,
  update: (progress: DeckProgress) => DeckProgress,
): Library {
  const entry = library[deckId];
  return entry === undefined || "removed" in entry
    ? library
    : { ...library, [deckId]: { ...entry, progress: update(entry.progress) } };
}

/**
 * Merges the libraries of two devices. The merge is idempotent, commutative and associative, so
 * all devices converge to the same library, whatever the order of their syncs.
 */
export function mergeLibrary(a: Library, b: Library): Library {
  return mapValues({ ...a, ...b }, (entry, deckId) => mergeEntry(entry, a[deckId] ?? entry));
}

/**
 * The higher generation wins, so a deck that the user removed and added again starts from zero.
 * In the same generation, a removal wins over an addition, because it always comes after it.
 */
function mergeEntry(a: DeckEntry, b: DeckEntry): DeckEntry {
  if (a.generation !== b.generation) {
    return a.generation > b.generation ? a : b;
  }
  if ("removed" in a) {
    return a;
  }
  if ("removed" in b) {
    return b;
  }
  return { generation: a.generation, progress: mergeProgress(a.progress, b.progress) };
}
