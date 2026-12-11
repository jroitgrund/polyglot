import { isEqual } from "es-toolkit";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { type HintedButton, press } from "./core/hints.ts";
import * as library from "./core/library.ts";
import { errorMessage } from "./errors.ts";
import type { DeckProgress } from "./core/progress.ts";
import { type AppData, DEFAULT_APP_DATA, mergeAppData } from "./storage/appData.ts";
import { createSyncStorage, LOCAL_COPY_KEY } from "./storage/syncStorage.ts";

// The persist middleware does not throw the error of a failed hydration. It gives it only to this
// callback.
let hydrationError: unknown;

export const useAppStore = create<AppData>()(
  persist(() => DEFAULT_APP_DATA, {
    name: LOCAL_COPY_KEY,
    storage: createSyncStorage((synced) => {
      mergeIntoStore(synced);
    }),
    skipHydration: true,
    onRehydrateStorage: () => (_state, error) => {
      hydrationError = error;
    },
  }),
);

/**
 * Changes the store only if the synced data holds something new: each `setState` writes the local
 * copy and starts a sync, so a `setState` with no change would sync again forever.
 */
function mergeIntoStore(synced: AppData): void {
  if (!useAppStore.persist.hasHydrated()) {
    return;
  }
  const current = useAppStore.getState();
  const merged = mergeAppData(current, synced);
  if (!isEqual(merged, current)) {
    useAppStore.setState(merged);
  }
}

/**
 * Loads the user's data into the store, from Drive or from the local copy. Throws if neither can
 * be read, so no screen renders, and no change is written, before the store holds true data.
 */
export async function hydrateAppStore(): Promise<void> {
  if (!useAppStore.persist.hasHydrated()) {
    await useAppStore.persist.rehydrate();
  }
  if (!useAppStore.persist.hasHydrated()) {
    throw new Error(errorMessage(hydrationError));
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
  useAppStore.setState((data) => ({ decks: library.addDeck(data.decks, deckId, new Date()) }));
}

/** The deck sync then deletes the files of the deck. */
export function removeDeck(deckId: string): void {
  useAppStore.setState((data) => ({ decks: library.removeDeck(data.decks, deckId, new Date()) }));
}

/** Each change starts a sync, so a button that the user already pressed changes nothing. */
export function pressButton(button: HintedButton): void {
  const { pressedButtons } = useAppStore.getState();
  if (!pressedButtons.includes(button)) {
    useAppStore.setState({ pressedButtons: press(pressedButtons, button) });
  }
}
