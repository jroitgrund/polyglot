import { maxBy } from "es-toolkit";
import type { Deck, DeckInfo } from "./deck.ts";
import { deckFiles, downloadState, pathDeckId } from "./deckFiles.ts";

/** A version of a deck whose cards file is in the cache. Its audio can be missing. */
export interface CachedVersion {
  readonly version: number;
  readonly deck: Deck;
}

/**
 * - absent: the cache holds no complete version.
 * - updating: the target version is not complete. `deck` is the newest complete older version.
 * - current: the target version is complete.
 */
export type DeckVersionState =
  | { readonly kind: "absent" }
  | { readonly kind: "updating"; readonly deck: Deck }
  | { readonly kind: "current"; readonly deck: Deck };

/**
 * The version of the deck that the device uses. It comes only from the files in the cache, so it
 * never disagrees with them: the last file of the target version makes the switch.
 */
export function deckVersionState(
  info: DeckInfo,
  cachedVersions: readonly CachedVersion[],
  cachedPaths: ReadonlySet<string>,
): DeckVersionState {
  const newest = maxBy(
    cachedVersions.filter(
      ({ version, deck }) =>
        version <= info.version &&
        downloadState(deckFiles(info.id, version, deck), cachedPaths).kind === "downloaded",
    ),
    ({ version }) => version,
  );
  if (newest === undefined) {
    return { kind: "absent" };
  }
  return { kind: newest.version === info.version ? "current" : "updating", deck: newest.deck };
}

/** The cached files of the deck that the target version does not use. */
export function unusedFiles(
  info: DeckInfo,
  deck: Deck,
  cachedPaths: ReadonlySet<string>,
): readonly string[] {
  const used = new Set(deckFiles(info.id, info.version, deck));
  return [...cachedPaths].filter((path) => pathDeckId(path) === info.id && !used.has(path));
}
