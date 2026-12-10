import { describe, expect, test } from "vitest";
import {
  addDeck,
  isAdded,
  type Library,
  mergeLibrary,
  progressOf,
  removeDeck,
  updateDeck,
} from "../core/library.ts";
import {
  cardSet,
  type DeckProgress,
  EMPTY_DECK_PROGRESS,
  mergeProgress,
} from "../core/progress.ts";
import { addNewCards, answer } from "../core/session.ts";
import {
  at,
  DECK_ID,
  deckOf,
  defined,
  type Grader,
  lastDay,
  scheduler,
  study,
  studyDays,
} from "./simulation.ts";

const OTHER_DECK_ID = "3f1c2a4e-9d7b-4c6a-8e5f-1a2b3c4d5e6f";

describe("library", () => {
  const deck = deckOf(30, () => ["say"]);
  const added = addDeck({}, DECK_ID, at(1));
  const studied = updateDeck(added, DECK_ID, (progress) => study(deck, progress, at(1)).progress);

  test("adds a deck with no progress", () => {
    expect(isAdded({}, DECK_ID)).toBe(false);
    expect(progressOf(added, DECK_ID)).toEqual(EMPTY_DECK_PROGRESS);
  });

  test("keeps the progress when the user adds the deck again", () => {
    expect(addDeck(studied, DECK_ID, at(2))).toBe(studied);
  });

  test("starts from zero after a removal", () => {
    const removed = removeDeck(studied, DECK_ID, at(2));
    expect(isAdded(removed, DECK_ID)).toBe(false);
    expect(progressOf(addDeck(removed, DECK_ID, at(3)), DECK_ID)).toEqual(EMPTY_DECK_PROGRESS);
  });

  test("does not update a deck that is not added", () => {
    expect(updateDeck({}, DECK_ID, () => EMPTY_DECK_PROGRESS)).toEqual({});
  });
});

/** Forgets the card at this position of the session, once. */
function forgetAt(position: number): Grader {
  return (_card, answers) => (answers.length === position ? "forgot" : "remembered");
}

function entry(progress: DeckProgress, addedAt = at(1)) {
  return { addedAt, progress };
}

// Both devices start from the same synced progress, then study offline on day 3.
const deck = deckOf(80, () => ["say"]);
const synced = lastDay(studyDays(deck, 2)).progress;
const morning = study(deck, synced, at(3, 9), forgetAt(0));
const evening = study(deck, addNewCards(synced, at(3, 20)), at(3, 20), forgetAt(1));
const nextDay = study(deck, synced, at(4)).progress;

describe("merge of the progress of two devices", () => {
  const merged = mergeProgress(morning.progress, evening.progress);
  const answeredByBoth = defined(evening.answers[0]).card;

  test("keeps the most recent answer of each card, and the first introduction", () => {
    expect(merged.cards[answeredByBoth.id]).toEqual({
      fsrs: evening.progress.cards[answeredByBoth.id]?.fsrs,
      introducedAt: morning.progress.cards[answeredByBoth.id]?.introducedAt,
    });
  });

  test("combines the day of both devices", () => {
    expect(merged.today).toEqual({
      day: evening.progress.today?.day,
      extraNew: 10,
      ahead: [],
      forgotten: cardSet([
        defined(morning.answers[0]).card.id,
        defined(evening.answers[1]).card.id,
      ]),
    });
  });

  test("keeps the later day", () => {
    expect(mergeProgress(evening.progress, nextDay).today).toEqual(nextDay.today);
  });

  test("answers after a merge as on one device", () => {
    const next = answer(scheduler, merged, answeredByBoth, "remembered", at(4));
    expect(next.cards[answeredByBoth.id]?.fsrs.lastReviewAt).toEqual(at(4));
  });
});

describe("merge of the libraries of two devices", () => {
  const libraries: readonly Library[] = [
    {},
    { [DECK_ID]: entry(morning.progress) },
    { [DECK_ID]: entry(evening.progress), [OTHER_DECK_ID]: entry(synced) },
    { [DECK_ID]: entry(nextDay) },
    { [DECK_ID]: { removedAt: at(3, 12) } },
    { [DECK_ID]: entry(EMPTY_DECK_PROGRESS, at(3, 13)) },
  ];
  const pairs = libraries.flatMap((a) => libraries.map((b) => [a, b] as const));
  const triples = pairs.flatMap(([a, b]) => libraries.map((c) => [a, b, c] as const));

  test("is idempotent", () => {
    expect(libraries.map((a) => mergeLibrary(a, a))).toEqual(libraries);
    expect(pairs.map(([a, b]) => mergeLibrary(mergeLibrary(a, b), b))).toEqual(
      pairs.map(([a, b]) => mergeLibrary(a, b)),
    );
  });

  test("is commutative", () => {
    expect(pairs.map(([a, b]) => mergeLibrary(a, b))).toEqual(
      pairs.map(([a, b]) => mergeLibrary(b, a)),
    );
  });

  test("is associative", () => {
    expect(triples.map(([a, b, c]) => mergeLibrary(mergeLibrary(a, b), c))).toEqual(
      triples.map(([a, b, c]) => mergeLibrary(a, mergeLibrary(b, c))),
    );
  });

  test("keeps a removal that is later than the addition", () => {
    const removed = removeDeck({ [DECK_ID]: entry(morning.progress) }, DECK_ID, at(3, 12));
    const merged = mergeLibrary(removed, { [DECK_ID]: entry(evening.progress) });
    expect(isAdded(merged, DECK_ID)).toBe(false);
  });

  test("starts from zero when the user added the deck again after a removal", () => {
    const again = { [DECK_ID]: entry(EMPTY_DECK_PROGRESS, at(3, 13)) };
    const merged = mergeLibrary(again, { [DECK_ID]: entry(evening.progress) });
    expect(progressOf(merged, DECK_ID)).toEqual(EMPTY_DECK_PROGRESS);
  });
});
