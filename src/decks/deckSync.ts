import { isEqual, mapValues, omit } from "es-toolkit";
import { create } from "zustand";
import type { Deck, DeckInfo } from "../core/deck.ts";
import {
  type DeckDownload,
  failedDownload,
  planDeckDownload,
  planDeckSync,
  resumeUpdate,
  runningDownload,
  startedDownload,
  usableDeck,
} from "../core/deckSync.ts";
import { addedDecks, isAdded, type Library } from "../core/library.ts";
import { errorMessage } from "../errors.ts";
import { useAppStore } from "../store.ts";
import {
  cachedDeckIds,
  cachedVersionState,
  deleteDeckFiles,
  deleteUnusedFiles,
  downloadDeck,
  loadDeck,
} from "./deckCache.ts";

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
    resumeUpdates();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      resumeUpdates();
    }
  });
  scheduleSync();
}

export function retryDeck(deckId: string): void {
  forgetFailed((id) => id === deckId);
}

/**
 * Waits until the cache holds all the files of a version of the deck. Returns undefined if it
 * cannot. During an update, it returns the older version.
 */
export async function readyDeck(deckId: string): Promise<Deck | undefined> {
  const download = await waitForDownload(
    deckId,
    (current) => usableDeck(current) !== undefined || current.kind === "failed",
  );
  return download === "removed" ? undefined : usableDeck(download);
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
  const inUse = usableDeck(useDeckStore.getState().downloads[info.id]);
  setDownload(info.id, startedDownload(inUse));
  const result = await downloadResult(info, inUse);
  if (result === "stopped") {
    useDeckStore.setState((state) => ({ downloads: omit(state.downloads, [info.id]) }));
  } else {
    setDownload(info.id, result);
  }
  scheduleSync();
}

async function downloadResult(
  info: DeckInfo,
  inUse: Deck | undefined,
): Promise<DeckDownload | "stopped"> {
  try {
    const plan = planDeckDownload(await cachedVersionState(info), inUse);
    if (plan.kind === "download") {
      return await downloadTarget(info, plan.usable);
    }
    if (plan.deleteUnused) {
      await deleteUnusedFiles(info, plan.deck);
    }
    return { kind: "ready", deck: plan.deck };
  } catch (error) {
    return failed(inUse, error);
  }
}

/** `usable` is the complete older version, which stays in use until the target is complete. */
async function downloadTarget(
  info: DeckInfo,
  usable: Deck | undefined,
): Promise<DeckDownload | "stopped"> {
  if (usable !== undefined) {
    setDownload(info.id, runningDownload(usable, 0));
  }
  try {
    const result = await downloadDeck(info, await parseOrThrow(info), {
      onProgress: (fraction) => {
        setDownload(info.id, runningDownload(usable, fraction));
      },
      isWanted: () => isAdded(useAppStore.getState().decks, info.id),
    });
    if (result === "stopped") {
      return result;
    }
    const state = await cachedVersionState(info);
    if (state.kind !== "current") {
      throw new Error(`The browser deleted files of the deck ${info.name} during its download.`);
    }
    return { kind: "ready", deck: state.deck };
  } catch (error) {
    return failed(usable, error);
  }
}

function failed(usable: Deck | undefined, error: unknown): DeckDownload {
  console.warn(error);
  return failedDownload(usable, errorMessage(error));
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

function resumeUpdates(): void {
  useDeckStore.setState((state) => ({ downloads: mapValues(state.downloads, resumeUpdate) }));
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
