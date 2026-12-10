import { compact, uniq } from "es-toolkit";
import { describe, expect, test } from "vitest";
import { DECKS } from "../core/catalog.ts";
import { deckFiles, downloadState, downloadedFraction, isDeckFile } from "../core/deckFiles.ts";
import { defined, loadDeck } from "./simulation.ts";

const csvByPath = import.meta.glob<string>("../../decks/*/cards.csv", {
  query: "?raw",
  import: "default",
  eager: true,
});

function deckCsv(id: string): string {
  const csv = csvByPath[`../../decks/${id}/cards.csv`];
  if (csv === undefined) {
    throw new Error(`Deck ${id} has no cards.csv in the repo.`);
  }
  return csv;
}

describe.each(DECKS)("deck $name", ({ id, cardCount }) => {
  const deck = loadDeck(deckCsv(id));
  const files = deckFiles(id, deck);

  test("has the card count of the catalog", () => {
    expect(deck.cards).toHaveLength(cardCount);
  });

  test("owns its files and no file of another deck", () => {
    expect(files.filter((file) => !isDeckFile(id, file))).toEqual([]);
    expect(isDeckFile(id, `${id}-other/cards.csv`)).toBe(false);
  });

  test("needs its cards file and each audio file once", () => {
    const audio = uniq(compact(deck.cards.map((card) => card.row.audio)));
    expect(files).toEqual([`${id}/cards.csv`, ...audio.map((name) => `${id}/${name}`)]);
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
