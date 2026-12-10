import { limitAsync } from "es-toolkit";
import type { Deck, DeckInfo, DeckParseResult } from "../core/deck.ts";
import { parseDeck } from "../core/deck.ts";
import {
  CARDS_FILE,
  type DeckFile,
  type DownloadState,
  type Freshness,
  deckFile,
  deckFiles,
  downloadState,
  downloadedFraction,
} from "../core/deckFiles.ts";

const DECKS_URL = "https://pub-8730d4e87a6d4b5cbafad9ecfff80d3c.r2.dev/";
const CACHE_NAME = "polyglot-decks";
const PARALLEL_DOWNLOADS = 6;

export async function loadDeck(info: DeckInfo): Promise<DeckParseResult> {
  const response = await fetchDeckFile(deckFile(info.id, CARDS_FILE));
  return parseDeck(await response.text());
}

/** Safari asks for audio with Range requests, which a cached response does not answer. */
export async function loadAudio(info: DeckInfo, name: string): Promise<Blob> {
  const response = await fetchDeckFile(deckFile(info.id, name));
  return response.blob();
}

export async function deckDownloadState(info: DeckInfo, deck: Deck): Promise<DownloadState> {
  const cache = await caches.open(CACHE_NAME);
  const cachedPaths = (await cache.keys()).map((request) => new URL(request.url).pathname.slice(1));
  return downloadState(deckFiles(info.id, deck), new Set(cachedPaths));
}

/** Fetches the files of the deck that the cache does not have, so the deck works offline. */
export async function downloadDeck(
  info: DeckInfo,
  deck: Deck,
  onProgress: (fraction: number) => void,
): Promise<void> {
  await navigator.storage.persist();
  const state = await deckDownloadState(info, deck);
  if (state.kind === "downloaded") {
    return;
  }
  const fetchLimited = limitAsync(fetchDeckFile, PARALLEL_DOWNLOADS);
  let fetched = 0;
  await Promise.all(
    state.missing.map(async (file) => {
      await fetchLimited(file);
      fetched += 1;
      onProgress(downloadedFraction(state, fetched));
    }),
  );
}

const STRATEGIES: Readonly<Record<Freshness, (cache: Cache, url: string) => Promise<Response>>> = {
  mutable: networkFirst,
  immutable: cacheFirst,
};

async function fetchDeckFile(file: DeckFile): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  return STRATEGIES[file.freshness](cache, new URL(file.path, DECKS_URL).href);
}

async function networkFirst(cache: Cache, url: string): Promise<Response> {
  try {
    return await fetchAndCache(cache, url);
  } catch (error) {
    const cached = await cache.match(url);
    if (cached === undefined) {
      throw error;
    }
    return cached;
  }
}

async function cacheFirst(cache: Cache, url: string): Promise<Response> {
  return (await cache.match(url)) ?? fetchAndCache(cache, url);
}

async function fetchAndCache(cache: Cache, url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${String(response.status)}`);
  }
  await cache.put(url, response.clone());
  return response;
}
