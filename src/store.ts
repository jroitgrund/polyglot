import { create } from "zustand";
import { persist } from "zustand/middleware";
import { updateDeck } from "./core/library.ts";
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

export function updateProgress(
  deckId: string,
  update: (progress: DeckProgress) => DeckProgress,
): void {
  useAppStore.setState((data) => ({ decks: updateDeck(data.decks, deckId, update) }));
}
