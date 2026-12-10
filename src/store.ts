import { create } from "zustand";
import { persist } from "zustand/middleware";
import * as library from "./core/library.ts";
import type { DeckProgress } from "./core/progress.ts";
import { APP_DATA_FILE_NAME, type AppData, DEFAULT_APP_DATA } from "./storage/appData.ts";
import { syncStorage } from "./storage/syncStorage.ts";

export const useAppStore = create<AppData>()(
  persist(() => DEFAULT_APP_DATA, {
    name: APP_DATA_FILE_NAME,
    storage: syncStorage,
    skipHydration: true,
  }),
);

/**
 * Loads the user's data into the store, from Drive or from the local copy. Throws if neither can
 * be read, so no screen renders, and no change is written, before the store holds true data.
 */
export async function hydrateAppStore(): Promise<void> {
  if (!useAppStore.persist.hasHydrated()) {
    await useAppStore.persist.rehydrate();
  }
  if (!useAppStore.persist.hasHydrated()) {
    throw new Error("Google Drive cannot be reached, and this device has no copy of your data.");
  }
}

export function updateProgress(
  deckId: string,
  update: (progress: DeckProgress) => DeckProgress,
): void {
  useAppStore.setState((data) => ({ decks: library.updateDeck(data.decks, deckId, update) }));
}

/** The deck sync then downloads the deck. */
export function addDeck(deckId: string): void {
  useAppStore.setState((data) => ({ decks: library.addDeck(data.decks, deckId) }));
}

/** The deck sync then deletes the files of the deck. */
export function removeDeck(deckId: string): void {
  useAppStore.setState((data) => ({ decks: library.removeDeck(data.decks, deckId) }));
}
