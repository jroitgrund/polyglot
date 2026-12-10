import { isEqual, omit } from "es-toolkit";
import { create } from "zustand";
import type { Deck, DeckInfo } from "../core/deck.ts";
import { type DeckDownload, planDeckSync } from "../core/deckSync.ts";
import { addedDecks, isAdded, type Library } from "../core/library.ts";
import { errorMessage } from "../errors.ts";
import { useAppStore } from "../store.ts";
import { cachedDeckIds, deleteDeckFiles, downloadDeck, loadDeck } from "./deckCache.ts";

/** The downloads of the added decks on this device, by deck UUID. Drive does not hold them. */
export const useDeckStore = create<{ readonly downloads: Readonly<Record<string, DeckDownload>> }>(
  () => ({ downloads: {} }),
);

let started = false;
let syncQueue = Promise.resolve();

/**
 * Keeps the deck cache in step with the added decks: it downloads each added deck, and deletes
 * the files of the other decks. Call it after the store hydrates, because before that the
 * library is empty.
 */
export function startDeckSync(): void {
  if (started) {
    return;
  }
  started = true;
  useAppStore.subscribe((data, previous) => {
    if (!isEqual(addedIds(data.decks), addedIds(previous.decks))) {
      scheduleSync();
    }
  });
  window.addEventListener("online", () => {
    forgetFailed(() => true);
  });
  scheduleSync();
}

export function retryDeck(deckId: string): void {
  forgetFailed((id) => id === deckId);
}

/** Waits until the cache holds all the files of the deck. Returns undefined if it cannot. */
export async function readyDeck(deckId: string): Promise<Deck | undefined> {
  const download = await waitForDownload(
    deckId,
    (current) => current.kind === "ready" || current.kind === "failed",
  );
  return download !== "removed" && download.kind === "ready" ? download.deck : undefined;
}

/** Waits until the download of each deck knows the files that the cache lacks. */
export async function checkedDecks(deckIds: readonly string[]): Promise<void> {
  await Promise.all(
    deckIds.map((deckId) => waitForDownload(deckId, (current) => current.kind !== "checking")),
  );
}

/**
 * Runs one sync at a time, so a deletion never runs with a download of the same deck. If the sync
 * fails, each added deck with no download fails with it, so the loaders that wait for the deck
 * resolve, and the deck shows "Retry".
 */
function scheduleSync(): void {
  syncQueue = syncQueue.then(syncDecks).catch((error: unknown) => {
    failWaitingDecks(errorMessage(error));
  });
}

function failWaitingDecks(message: string): void {
  useDeckStore.setState((state) => ({
    downloads: {
      ...Object.fromEntries(
        addedIds(useAppStore.getState().decks).map((deckId) => [
          deckId,
          { kind: "failed", message } as const,
        ]),
      ),
      ...state.downloads,
    },
  }));
}

async function syncDecks(): Promise<void> {
  const cached = await cachedDeckIds();
  const plan = planDeckSync(
    addedDecks(useAppStore.getState().decks).map((added) => added.info),
    useDeckStore.getState().downloads,
    cached,
  );
  useDeckStore.setState((state) => ({ downloads: omit(state.downloads, plan.remove) }));
  await deleteDeckFiles(new Set(plan.remove));
  void Promise.all(plan.download.map(startDownload));
}

/**
 * Ends with a sync, which deletes the files if the user removed the deck during the download. A
 * download that stopped leaves no entry, so the sync plans the deck from the current state, also
 * if the user added the deck again.
 */
async function startDownload(info: DeckInfo): Promise<void> {
  setDownload(info.id, { kind: "checking" });
  const result = await downloadResult(info);
  if (result === "stopped") {
    useDeckStore.setState((state) => ({ downloads: omit(state.downloads, [info.id]) }));
  } else {
    setDownload(info.id, result);
  }
  scheduleSync();
}

async function downloadResult(info: DeckInfo): Promise<DeckDownload | "stopped"> {
  try {
    const deck = await parseOrThrow(info);
    const result = await downloadDeck(info, deck, {
      onProgress: (fraction) => {
        setDownload(info.id, { kind: "downloading", fraction });
      },
      isWanted: () => isAdded(useAppStore.getState().decks, info.id),
    });
    return result === "stopped" ? result : { kind: "ready", deck };
  } catch (error) {
    return { kind: "failed", message: errorMessage(error) };
  }
}

async function parseOrThrow(info: DeckInfo): Promise<Deck> {
  const result = await loadDeck(info);
  if (result.kind === "invalid") {
    throw new Error(`The deck ${info.name} is invalid: ${result.message}`);
  }
  return result.deck;
}

/** A sync then starts the download again. */
function forgetFailed(matches: (deckId: string) => boolean): void {
  useDeckStore.setState((state) => ({
    downloads: omit(
      state.downloads,
      Object.keys(state.downloads).filter(
        (deckId) => state.downloads[deckId]?.kind === "failed" && matches(deckId),
      ),
    ),
  }));
  scheduleSync();
}

function setDownload(deckId: string, download: DeckDownload): void {
  useDeckStore.setState((state) => ({ downloads: { ...state.downloads, [deckId]: download } }));
}

function addedIds(library: Library): readonly string[] {
  return addedDecks(library).map((added) => added.info.id);
}

function waitForDownload(
  deckId: string,
  isDone: (download: DeckDownload) => boolean,
): Promise<DeckDownload | "removed"> {
  return new Promise((resolve) => {
    const check = (): boolean => {
      if (!isAdded(useAppStore.getState().decks, deckId)) {
        resolve("removed");
        return true;
      }
      const current = useDeckStore.getState().downloads[deckId];
      if (current !== undefined && isDone(current)) {
        resolve(current);
        return true;
      }
      return false;
    };
    if (!check()) {
      const unsubscribe = useDeckStore.subscribe(() => {
        if (check()) {
          unsubscribe();
        }
      });
    }
  });
}
