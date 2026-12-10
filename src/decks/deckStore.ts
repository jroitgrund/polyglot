import { omit } from "es-toolkit";
import { create } from "zustand";
import { catalogDeck } from "../core/catalog.ts";
import type { Deck, DeckInfo } from "../core/deck.ts";
import { addDeck as addToLibrary, removeDeck as removeFromLibrary } from "../core/library.ts";
import { errorMessage } from "../errors.ts";
import { useAppStore } from "../store.ts";
import type { Download } from "../ui/types.ts";
import { deleteDeckFiles, downloadDeck, loadDeck } from "./deckCache.ts";

/** The decks in memory on this device. Drive does not hold this state. */
interface DeckState {
  /** The parsed cards of each deck, by deck UUID. */
  readonly loaded: Readonly<Record<string, Deck>>;
  /** The downloads that run or failed, by deck UUID. */
  readonly downloads: Readonly<Record<string, Download>>;
}

export const useDeckStore = create<DeckState>()(() => ({ loaded: {}, downloads: {} }));

/**
 * Parses the cards of the added decks. A deck that does not load stays out of `loaded`, so the
 * deck list offers it again with "Add".
 */
export async function loadAddedDecks(infos: readonly DeckInfo[]): Promise<void> {
  const { loaded } = useDeckStore.getState();
  const decks = await Promise.all(
    infos.filter((info) => loaded[info.id] === undefined).map((info) => tryLoad(info)),
  );
  const parsed = decks.filter((deck) => deck !== undefined);
  useDeckStore.setState((state) => ({
    loaded: {
      ...state.loaded,
      ...Object.fromEntries(parsed.map((loadedDeck) => [loadedDeck.info.id, loadedDeck.deck])),
    },
  }));
  // Drive syncs the added decks, so on another device the cache can lack some of their files.
  void Promise.allSettled(
    parsed.map((loadedDeck) => downloadDeck(loadedDeck.info, loadedDeck.deck, ignoreProgress)),
  );
}

/** Downloads the deck, then adds it, so an added deck always works offline. */
export async function addDeck(deckId: string): Promise<void> {
  const info = catalogDeck(deckId);
  if (info === undefined) {
    return;
  }
  setDownload(info.id, { kind: "downloading", fraction: 0 });
  try {
    const deck = await parseOrThrow(info);
    await downloadDeck(info, deck, (fraction) => {
      setDownload(info.id, { kind: "downloading", fraction });
    });
    useDeckStore.setState((state) => ({
      loaded: { ...state.loaded, [info.id]: deck },
      downloads: omit(state.downloads, [info.id]),
    }));
    useAppStore.setState((data) => ({ decks: addToLibrary(data.decks, info.id) }));
  } catch (error) {
    setDownload(info.id, { kind: "failed", message: errorMessage(error) });
  }
}

export async function removeDeck(deckId: string): Promise<void> {
  const info = catalogDeck(deckId);
  if (info === undefined) {
    return;
  }
  useAppStore.setState((data) => ({ decks: removeFromLibrary(data.decks, info.id) }));
  useDeckStore.setState((state) => ({ loaded: omit(state.loaded, [info.id]) }));
  await deleteDeckFiles(info);
}

function setDownload(deckId: string, download: Download): void {
  useDeckStore.setState((state) => ({ downloads: { ...state.downloads, [deckId]: download } }));
}

async function parseOrThrow(info: DeckInfo): Promise<Deck> {
  const result = await loadDeck(info);
  if (result.kind === "invalid") {
    throw new Error(`The deck ${info.name} is invalid: ${result.message}`);
  }
  return result.deck;
}

interface LoadedDeck {
  readonly info: DeckInfo;
  readonly deck: Deck;
}

async function tryLoad(info: DeckInfo): Promise<LoadedDeck | undefined> {
  try {
    return { info, deck: await parseOrThrow(info) };
  } catch (error) {
    console.warn(error);
    return undefined;
  }
}

function ignoreProgress(): void {
  // The background download of an added deck shows no progress.
}
