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

const dateSchema = z.iso.datetime().transform((value) => new Date(value));

/**
 * A removed deck keeps its entry, with the time of the removal. Without it, a merge cannot tell
 * a deck that one device removed from a deck that the other device added.
 */
const deckEntrySchema = z.union([
  z.object({ addedAt: dateSchema, progress: deckProgressSchema }).readonly(),
  z.object({ removedAt: dateSchema }).readonly(),
]);

type DeckEntry = z.infer<typeof deckEntrySchema>;

/** The entry of each deck that the user added or removed, by deck UUID. */
export const librarySchema = z.record(z.uuid(), deckEntrySchema).readonly();

export type Library = z.infer<typeof librarySchema>;

/** Undefined if the user did not add the deck. */
export function progressOf(library: Library, deckId: string): DeckProgress | undefined {
  const entry = library[deckId];
  return entry === undefined || "removedAt" in entry ? undefined : entry.progress;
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
export function addDeck(library: Library, deckId: string, now: Date): Library {
  return isAdded(library, deckId)
    ? library
    : { ...library, [deckId]: { addedAt: now, progress: EMPTY_DECK_PROGRESS } };
}

/** Deletes the progress, so a deck that the user adds again starts from zero. */
export function removeDeck(library: Library, deckId: string, now: Date): Library {
  return isAdded(library, deckId) ? { ...library, [deckId]: { removedAt: now } } : library;
}

export function updateDeck(
  library: Library,
  deckId: string,
  update: (progress: DeckProgress) => DeckProgress,
): Library {
  const entry = library[deckId];
  return entry === undefined || "removedAt" in entry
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
 * The later entry wins. Two additions at the same time are the same addition, so their progress
 * merges. Two additions at different times do not merge, so a deck that the user removed and
 * added again starts from zero.
 */
function mergeEntry(a: DeckEntry, b: DeckEntry): DeckEntry {
  const timeOf = (entry: DeckEntry): number =>
    ("removedAt" in entry ? entry.removedAt : entry.addedAt).getTime();
  if (timeOf(a) !== timeOf(b)) {
    return timeOf(a) > timeOf(b) ? a : b;
  }
  // A removal and an addition at the same time: the removal wins on both devices.
  if ("removedAt" in a) {
    return a;
  }
  if ("removedAt" in b) {
    return b;
  }
  return { addedAt: a.addedAt, progress: mergeProgress(a.progress, b.progress) };
}
