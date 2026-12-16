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
import { DECK_ID, defined, HEADER, loadDeck, rowId } from "./simulation.ts";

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

  test("is downloaded when the cache has all its files", () => {
    expect(downloadState(files, new Set())).toEqual({
      kind: "incomplete",
      missing: files,
      total: files.length,
    });
    expect(downloadState(files, new Set(files))).toEqual({ kind: "downloaded" });
  });
});

test("a download fetches only the files that the cache does not have", () => {
  const deck = loadDeck(
    [HEADER, `${rowId(0)},say,hello,,salam,,a0`, `${rowId(1)},say,water,,lma,,a1`].join("\n"),
  );
  const files = deckFiles(DECK_ID, 1, deck);
  const [cards, ...audio] = files;
  const state = downloadState(files, new Set([defined(cards)]));
  expect(audio).toHaveLength(2);
  expect(state).toEqual({ kind: "incomplete", missing: audio, total: 3 });
  expect(downloadedFraction(state, 0)).toBe(1 / 3);
  expect(downloadedFraction(state, 2)).toBe(1);
});
