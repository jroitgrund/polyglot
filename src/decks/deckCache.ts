import { limitAsync } from "es-toolkit";
import type { Deck, DeckInfo, DeckParseResult } from "../core/deck.ts";
import { parseDeck } from "../core/deck.ts";
import {
  cachedVersionNumbers,
  cardsFile,
  type DownloadState,
  deckFilePath,
  deckFilePathOf,
  deckFileUrl,
  deckFiles,
  downloadState,
  downloadedFraction,
  pathDeckId,
} from "../core/deckFiles.ts";
import {
  type CachedVersion,
  type DeckVersionState,
  deckVersionState,
  unusedFiles,
} from "../core/deckVersions.ts";

const CACHE_NAME = "polyglot-decks";
const PARALLEL_DOWNLOADS = 6;

export async function cachedVersionState(info: DeckInfo): Promise<DeckVersionState> {
  const paths = new Set(await cachedPaths());
  const versions = await Promise.all(
    cachedVersionNumbers(info.id, paths).map((version) => cachedVersion(info, version)),
  );
  return deckVersionState(info, versions.flat(), paths);
}

/** Empty if this build cannot parse the version: the device then downloads the target version. */
async function cachedVersion(info: DeckInfo, version: number): Promise<readonly CachedVersion[]> {
  const response = await readFile(deckFilePath(info.id, cardsFile(version)));
  const result = parseDeck(await response.text());
  return result.kind === "parsed" ? [{ version, deck: result.deck }] : [];
}

/** Deletes the files of the deck that the target version, `deck`, does not use. */
export async function deleteUnusedFiles(info: DeckInfo, deck: Deck): Promise<void> {
  await deleteFiles(unusedFiles(info, deck, new Set(await cachedPaths())));
}

/**
 * The target version. The download needs the cards before it knows the audio files, so this
 * downloads them first.
 */
export async function loadDeck(info: DeckInfo): Promise<DeckParseResult> {
  const path = deckFilePath(info.id, cardsFile(info.version));
  const cache = await caches.open(CACHE_NAME);
  if ((await cache.match(deckFileUrl(path))) === undefined) {
    await downloadFile(path);
  }
  const response = await readFile(path);
  return parseDeck(await response.text());
}

/**
 * A review starts only when the cache holds all the files of the deck. Safari asks for audio with
 * Range requests, which a cached response does not answer, so the caller plays the blob.
 */
export async function loadAudio(info: DeckInfo, name: string): Promise<Blob> {
  const response = await readFile(deckFilePath(info.id, name));
  return response.blob();
}

async function deckDownloadState(info: DeckInfo, deck: Deck): Promise<DownloadState> {
  return downloadState(deckFiles(info.id, info.version, deck), new Set(await cachedPaths()));
}

/** The decks that have at least one file in the cache. */
export async function cachedDeckIds(): Promise<ReadonlySet<string>> {
  return new Set((await cachedPaths()).map((path) => pathDeckId(path)));
}

export async function deleteDeckFiles(deckIds: ReadonlySet<string>): Promise<void> {
  await deleteFiles((await cachedPaths()).filter((path) => deckIds.has(pathDeckId(path))));
}

async function deleteFiles(files: readonly string[]): Promise<void> {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(files.map((path) => cache.delete(deckFileUrl(path))));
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
): Promise<"downloaded" | "stopped"> {
  await navigator.storage.persist();
  const state = await deckDownloadState(info, deck);
  if (state.kind === "downloaded") {
    return "downloaded";
  }
  callbacks.onProgress(downloadedFraction(state, 0));
  const failures: Error[] = [];
  let stopped = false;
  let fetched = 0;
  const fetchOne = limitAsync(async (file: string): Promise<void> => {
    if (stopped || failures.length > 0) {
      return;
    }
    if (!callbacks.isWanted()) {
      stopped = true;
      return;
    }
    try {
      await downloadFile(file);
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
  if (stopped) {
    return "stopped";
  }
  if (failure !== undefined) {
    throw failure;
  }
  return "downloaded";
}

/** A deck file never changes at its URL, so the cache keeps it forever. */
async function downloadFile(path: string): Promise<void> {
  const url = deckFileUrl(path);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${String(response.status)}`);
  }
  const cache = await caches.open(CACHE_NAME);
  await cache.put(url, response);
}

async function readFile(path: string): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const url = deckFileUrl(path);
  const response = await cache.match(url);
  if (response === undefined) {
    throw new Error(`${url} is not in the cache.`);
  }
  return response;
}

async function cachedPaths(): Promise<readonly string[]> {
  const cache = await caches.open(CACHE_NAME);
  return (await cache.keys()).flatMap((request) => deckFilePathOf(request.url) ?? []);
}
