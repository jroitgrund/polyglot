import { limitAsync } from "es-toolkit";
import type { Deck, DeckInfo, DeckParseResult } from "../core/deck.ts";
import { parseDeck } from "../core/deck.ts";
import {
  CARDS_FILE,
  type DownloadState,
  deckFilePath,
  deckFiles,
  downloadState,
  isDeckFile,
  downloadedFraction,
} from "../core/deckFiles.ts";

const DECKS_URL = "https://pub-8730d4e87a6d4b5cbafad9ecfff80d3c.r2.dev/";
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

export async function deleteDeckFiles(info: DeckInfo): Promise<void> {
  const cache = await caches.open(CACHE_NAME);
  const files = (await cache.keys()).filter((request) => isDeckFile(info.id, pathOf(request.url)));
  await Promise.all(files.map((request) => cache.delete(request)));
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

/** A deck file never changes at its URL, so the cache serves it forever once it has it. */
async function fetchDeckFile(path: string): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const url = new URL(path, DECKS_URL).href;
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
