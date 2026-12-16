import { compact, uniq } from "es-toolkit";
import { describe, expect, test } from "vitest";
import { DECKS } from "../core/catalog.ts";
import type { DeckInfo } from "../core/deck.ts";
import {
  cardsFile,
  deckFilePath,
  deckFilePathOf,
  deckFileUrl,
  deckFiles,
  downloadState,
  downloadedFraction,
  pathDeckId,
} from "../core/deckFiles.ts";
import { defined, loadDeck } from "./simulation.ts";

async function fetchDeckCsv({ id, version }: DeckInfo): Promise<string> {
  const url = deckFileUrl(deckFilePath(id, cardsFile(version)));
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${String(response.status)}`);
  }
  return response.text();
}

const csvById = new Map(
  await Promise.all(DECKS.map(async (info) => [info.id, await fetchDeckCsv(info)] as const)),
);

describe.each(DECKS)("deck $name", ({ id, version, cardCount }) => {
  const deck = loadDeck(defined(csvById.get(id)));
  const files = deckFiles(id, version, deck);

  test("has the card count of the catalog", () => {
    expect(deck.cards).toHaveLength(cardCount);
  });

  test("owns its files and no file of another deck", () => {
    expect(uniq(files.map((file) => pathDeckId(file)))).toEqual([id]);
  });

  test("needs its cards file and each audio file once", () => {
    const audio = uniq(compact(deck.cards.map((card) => card.row.audio)));
    expect(files).toEqual([`${id}/${cardsFile(version)}`, ...audio.map((name) => `${id}/${name}`)]);
  });

  test("finds the path of each file from its URL", () => {
    expect(files.map((file) => deckFilePathOf(deckFileUrl(file)))).toEqual(files);
  });

  test("downloads only the files that the cache does not have", () => {
    const [cards, ...audio] = files;
    const state = downloadState(files, new Set([defined(cards)]));
    expect(state).toEqual({ kind: "incomplete", missing: audio, total: files.length });
    expect(downloadedFraction(state, 0)).toBe(1 / files.length);
    expect(downloadedFraction(state, audio.length)).toBe(1);
    expect(downloadState(files, new Set(files))).toEqual({
      kind: "downloaded",
    });
  });
});
