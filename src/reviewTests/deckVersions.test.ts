import { describe, expect, test } from "vitest";
import type { Card, Deck, DeckInfo } from "../core/deck.ts";
import { cachedVersionNumbers, cardsFile, deckFiles } from "../core/deckFiles.ts";
import {
  type DeckDownload,
  planDeckDownload,
  startedDownload,
  usableDeck,
  failedDownload,
  planDeckSync,
  resumeUpdate,
  runningDownload,
} from "../core/deckSync.ts";
import { type CachedVersion, deckVersionState, unusedFiles } from "../core/deckVersions.ts";
import { deckCounts, sessionResult } from "../core/overview.ts";
import type { Grade } from "../core/fsrs.ts";
import { type DeckProgress, EMPTY_DECK_PROGRESS } from "../core/progress.ts";
import { answer, session } from "../core/session.ts";
import {
  at,
  DECK_ID,
  deckOf,
  HEADER,
  ids,
  loadDeck,
  rowId,
  scheduler,
  study,
} from "./simulation.ts";

const info: DeckInfo = {
  id: DECK_ID,
  name: "Darija travel",
  description: "Travel phrases.",
  languages: { native: "English", foreign: "Darija" },
  version: 2,
  cardCount: 3,
};

// Version 2 corrects the note of row 0, records row 1 again, removes row 2 and adds row 3.
const v1: CachedVersion = {
  version: 1,
  deck: loadDeck(
    [
      HEADER,
      `${rowId(0)},say,hello,,salam,,a0`,
      `${rowId(1)},say,water,,lma,,a1`,
      `${rowId(2)},say,bread,,lkhobz,,a2`,
    ].join("\n"),
  ),
};
const v2: CachedVersion = {
  version: 2,
  deck: loadDeck(
    [
      HEADER,
      `${rowId(0)},say,hello,,salam,also: peace,a0`,
      `${rowId(3)},say,tea,,atay,,a3`,
      `${rowId(1)},say,water,,lma,,b1`,
    ].join("\n"),
  ),
};
const filesOf = ({ version, deck }: CachedVersion) => deckFiles(DECK_ID, version, deck);
const v1Files = filesOf(v1);
const v2Files = filesOf(v2);
const otherDeckFile = "3f1c2a4e-9d7b-4c6a-8e5f-1a2b3c4d5e6f/cards.csv";

describe("the version in use", () => {
  test("is none before the first download ends", () => {
    expect(deckVersionState(info, [], new Set())).toEqual({ kind: "absent" });
    expect(deckVersionState(info, [v2], new Set(v2Files.slice(0, -1)))).toEqual({ kind: "absent" });
  });

  test("is the older version until the last file of the target arrives", () => {
    const missing = v2Files.filter((file) => !v1Files.includes(file));
    const states = missing.map(
      (_, index) =>
        deckVersionState(info, [v1, v2], new Set([...v1Files, ...missing.slice(0, index)])).kind,
    );
    expect(states).toEqual(missing.map(() => "updating"));
    expect(deckVersionState(info, [v1, v2], new Set([...v1Files, ...missing]))).toEqual({
      kind: "current",
      deck: v2.deck,
    });
  });

  test("is the newest complete older version", () => {
    const cached = new Set([...v1Files, ...v2Files]);
    expect(deckVersionState({ ...info, version: 3 }, [v2, v1], cached)).toEqual({
      kind: "updating",
      deck: v2.deck,
    });
  });

  test("is never newer than the target", () => {
    const cached = new Set([...v1Files, ...v2Files]);
    expect(deckVersionState({ ...info, version: 1 }, [v1, v2], cached)).toEqual({
      kind: "current",
      deck: v1.deck,
    });
  });
});

describe("the files of a version", () => {
  test("have the cards file of the version", () => {
    expect([1, 2, 12].map((version) => cardsFile(version))).toEqual([
      "cards.csv",
      "cards-2.csv",
      "cards-12.csv",
    ]);
    expect(
      cachedVersionNumbers(
        DECK_ID,
        new Set([...v1Files, ...v2Files, `${DECK_ID}/cards-12.csv`, otherDeckFile]),
      ).toSorted((a, b) => a - b),
    ).toEqual([1, 2, 12]);
  });

  test("leave only the files of the older version and of no other deck to delete", () => {
    expect(unusedFiles(info, v2.deck, new Set([...v1Files, ...v2Files, otherDeckFile]))).toEqual([
      `${DECK_ID}/cards.csv`,
      `${DECK_ID}/${rowId(1)}-a1.m4a`,
      `${DECK_ID}/${rowId(2)}-a2.m4a`,
    ]);
    expect(unusedFiles(info, v2.deck, new Set(v2Files))).toEqual([]);
  });
});

/** The decks that the next sync downloads, when the user keeps the deck. */
function toDownload(download: DeckDownload): readonly DeckInfo[] {
  return planDeckSync([info], { [DECK_ID]: download }, new Set([DECK_ID])).download;
}

/** The decks whose files the next sync deletes, when the user removed the deck. */
function toRemove(download: DeckDownload): readonly string[] {
  return planDeckSync([], { [DECK_ID]: download }, new Set([DECK_ID])).remove;
}

describe("the update", () => {
  const notInUse = usableDeck({ kind: "checking" });

  test("starts again after a pause, and runs once", () => {
    const paused = failedDownload(v1.deck, "offline");
    expect(paused).toMatchObject({ kind: "updating", deck: v1.deck });
    expect(toDownload(paused)).toEqual([]);
    expect(toDownload(resumeUpdate(paused))).toEqual([info]);
    const running = runningDownload(v1.deck, 0.5);
    expect(toDownload(resumeUpdate(running))).toEqual([]);
  });

  test("keeps the older version in use while it runs", () => {
    expect(startedDownload(notInUse)).toEqual({ kind: "checking" });
    expect(startedDownload(v1.deck)).toEqual(runningDownload(v1.deck, 0));
    expect(planDeckDownload({ kind: "absent" }, notInUse)).toEqual({
      kind: "download",
      usable: undefined,
    });
    expect(planDeckDownload({ kind: "updating", deck: v1.deck }, notInUse)).toEqual({
      kind: "download",
      usable: v1.deck,
    });
  });

  test("deletes the older files only when no review can have the deck open", () => {
    const current = { kind: "current", deck: v2.deck } as const;
    expect(planDeckDownload(current, notInUse)).toEqual({
      kind: "use",
      deck: v2.deck,
      deleteUnused: true,
    });
    expect(planDeckDownload(current, v1.deck)).toMatchObject({ kind: "use", deleteUnused: false });
  });

  test("keeps the files of a removed deck until the download ends", () => {
    expect(toRemove(runningDownload(v1.deck, 0.5))).toEqual([]);
    expect(toRemove(failedDownload(v1.deck, "offline"))).toEqual([DECK_ID]);
  });

  test("keeps the progress of each row that stays", () => {
    const { progress } = study(v1.deck, EMPTY_DECK_PROGRESS, at(1));
    expect(deckCounts(v2.deck, progress)).toEqual({ new: 1, learning: 2, known: 0 });
    expect(ids(session(v2.deck, progress, at(1, 12)).queue)).toEqual([`${rowId(3)}/say`]);
  });
});

describe("an update that removes cards answered today", () => {
  const deck = deckOf(60, () => ["say"]);
  // On day 20, the 20 cards of day 1 are due, so the session has 20 reviews and 20 new cards.
  const learned = study(deck, EMPTY_DECK_PROGRESS, at(1)).progress;
  const now = at(20);
  const firstHalf = session(deck, learned, now).queue.slice(0, 20);
  const isNew = (card: Card) => learned.cards[card.id] === undefined;
  const without = (removed: readonly Card[]): Deck => {
    const removedIds = new Set(ids(removed));
    return { ...deck, cards: deck.cards.filter((card) => !removedIds.has(card.id)) };
  };
  const answerAll = (
    cards: readonly Card[],
    grade: Grade,
    progress: DeckProgress = learned,
  ): DeckProgress => {
    const [card, ...rest] = cards;
    return card === undefined
      ? progress
      : answerAll(rest, grade, answer(scheduler, progress, card, grade, now));
  };

  test.each([
    { name: "new cards", removed: firstHalf.filter((card) => isNew(card)) },
    { name: "reviews", removed: firstHalf.filter((card) => !isNew(card)) },
  ])(
    "keeps the order of the cards left, for $name",
    ({ removed }: { readonly removed: readonly Card[] }) => {
      const progress = answerAll(firstHalf, "remembered");
      const before = session(deck, progress, now).queue;
      expect(removed).toHaveLength(10);
      expect(before.filter((card) => isNew(card))).toHaveLength(10);
      expect(ids(session(without(removed), progress, now).queue)).toEqual(ids(before));
    },
  );

  test("does not count their Forgot", () => {
    const removed = firstHalf.slice(0, 5);
    const progress = answerAll(removed, "forgot");
    expect(sessionResult(deck, progress, now)).toEqual({ reviewed: 5, forgotten: 5 });
    expect(sessionResult(without(removed), progress, now)).toEqual({ reviewed: 0, forgotten: 0 });
  });
});
