import { limitAsync } from "es-toolkit";
import type { Deck, DeckInfo, DeckParseResult } from "../core/deck.ts";
import { parseDeck } from "../core/deck.ts";
import {
  CARDS_FILE,
  type DownloadState,
  deckFilePath,
  deckFileUrl,
  deckFiles,
  downloadState,
  downloadedFraction,
  pathDeckId,
} from "../core/deckFiles.ts";

const CACHE_NAME = "polyglot-decks";
const PARALLEL_DOWNLOADS = 6;

export async function loadDeck(info: DeckInfo): Promise<DeckParseResult> {
  const response = await fetchDeckFile(deckFilePath(info.id, CARDS_FILE));
  return parseDeck(await response.text());
}

/** Safari asks for audio with Range requests, which a cached response does not answer. */
export async function loadAudio(info: DeckInfo, name: string): Promise<Blob> {
  const response = await fetchDeckFile(deckFilePath(info.id, name));
  return response.blob();
}

export async function deckDownloadState(info: DeckInfo, deck: Deck): Promise<DownloadState> {
  const cache = await caches.open(CACHE_NAME);
  const cachedPaths = (await cache.keys()).map((request) => pathOf(request.url));
  return downloadState(deckFiles(info.id, deck), new Set(cachedPaths));
}

/** The decks that have at least one file in the cache. */
export async function cachedDeckIds(): Promise<ReadonlySet<string>> {
  const cache = await caches.open(CACHE_NAME);
  return new Set((await cache.keys()).map((request) => pathDeckId(pathOf(request.url))));
}

export async function deleteDeckFiles(deckIds: ReadonlySet<string>): Promise<void> {
  const cache = await caches.open(CACHE_NAME);
  const files = (await cache.keys()).filter((request) =>
    deckIds.has(pathDeckId(pathOf(request.url))),
  );
  await Promise.all(files.map((request) => cache.delete(request)));
}

export interface DownloadCallbacks {
  readonly onProgress: (fraction: number) => void;
  /** The download stops when this returns false, for example after the user removed the deck. */
  readonly isWanted: () => boolean;
}

/**
 * Fetches the files of the deck that the cache does not have, so the deck works offline. After
 * the first failure, it fetches no other file and reports no progress. It returns only when no
 * fetch runs, so no file reaches the cache after it returns.
 */
export async function downloadDeck(
  info: DeckInfo,
  deck: Deck,
  callbacks: DownloadCallbacks,
): Promise<void> {
  await navigator.storage.persist();
  const state = await deckDownloadState(info, deck);
  if (state.kind === "downloaded") {
    return;
  }
  callbacks.onProgress(downloadedFraction(state, 0));
  const failures: Error[] = [];
  let fetched = 0;
  const fetchOne = limitAsync(async (file: string): Promise<void> => {
    if (failures.length > 0) {
      return;
    }
    try {
      if (!callbacks.isWanted()) {
        throw new Error(`The download of ${info.name} stopped.`);
      }
      await fetchDeckFile(file);
    } catch (error) {
      failures.push(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    fetched += 1;
    if (failures.length === 0) {
      callbacks.onProgress(downloadedFraction(state, fetched));
    }
  }, PARALLEL_DOWNLOADS);
  await Promise.all(state.missing.map(fetchOne));
  const [failure] = failures;
  if (failure !== undefined) {
    throw failure;
  }
}

/** A deck file never changes at its URL, so the cache serves it forever once it has it. */
async function fetchDeckFile(path: string): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const url = deckFileUrl(path);
  const cached = await cache.match(url);
  if (cached !== undefined) {
    return cached;
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${String(response.status)}`);
  }
  await cache.put(url, response.clone());
  return response;
}

/** The path of a cached deck file, relative to the root of the deck bucket. */
function pathOf(url: string): string {
  return new URL(url).pathname.slice(1);
}
