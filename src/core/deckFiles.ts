import { uniq } from "es-toolkit";
import type { Deck } from "./deck.ts";

const DECKS_URL = "https://pub-8730d4e87a6d4b5cbafad9ecfff80d3c.r2.dev/";

export type DownloadState =
  | { readonly kind: "downloaded" }
  | {
      readonly kind: "incomplete";
      readonly missing: readonly string[];
      readonly total: number;
    };

/** Each version has its own name, because a file never changes at its URL. */
export function cardsFile(version: number): string {
  return version === 1 ? "cards.csv" : `cards-${String(version)}.csv`;
}

/** The inverse of `cardsFile`. Undefined for another file of the deck. */
function cardsFileVersion(name: string): number | undefined {
  const version = name === cardsFile(1) ? 1 : Number(/^cards-(\d+)\.csv$/u.exec(name)?.[1]);
  return Number.isNaN(version) ? undefined : version;
}

/** The versions of the deck whose cards file is in the cache. */
export function cachedVersionNumbers(
  deckId: string,
  cachedPaths: ReadonlySet<string>,
): readonly number[] {
  return [...cachedPaths]
    .filter((path) => pathDeckId(path) === deckId)
    .flatMap((path) => cardsFileVersion(path.slice(deckFilePath(deckId, "").length)) ?? []);
}

/** The path of a deck file, relative to the root of the deck bucket. */
export function deckFilePath(deckId: string, name: string): string {
  return `${deckId}/${name}`;
}

/** The URL of a deck file in the deck bucket. */
export function deckFileUrl(path: string): string {
  return new URL(path, DECKS_URL).href;
}

/** The inverse of `deckFileUrl`. Undefined for a URL outside the deck bucket. */
export function deckFilePathOf(url: string): string | undefined {
  return url.startsWith(DECKS_URL) ? url.slice(DECKS_URL.length) : undefined;
}

/** The deck of a path relative to the root of the deck bucket: its first folder. */
export function pathDeckId(path: string): string {
  const [deckId = ""] = path.split("/", 1);
  return deckId;
}

/** The paths of all the files that a version needs offline: its cards file and its audio. */
export function deckFiles(deckId: string, version: number, deck: Deck): readonly string[] {
  const audio = uniq(
    deck.cards.flatMap((card) => (card.row.audio === null ? [] : [card.row.audio])),
  );
  return [cardsFile(version), ...audio].map((name) => deckFilePath(deckId, name));
}

export function downloadState(
  files: readonly string[],
  cachedPaths: ReadonlySet<string>,
): DownloadState {
  const missing = files.filter((file) => !cachedPaths.has(file));
  return missing.length === 0
    ? { kind: "downloaded" }
    : { kind: "incomplete", missing, total: files.length };
}

/** The part of the deck in the cache, from 0 to 1, after `fetched` of the missing files. */
export function downloadedFraction(state: DownloadState, fetched: number): number {
  return state.kind === "downloaded"
    ? 1
    : (state.total - state.missing.length + fetched) / state.total;
}
