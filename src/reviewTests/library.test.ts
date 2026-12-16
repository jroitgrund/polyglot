import { describe, expect, test } from "vitest";
import { dayOf } from "../core/day.ts";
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
import { addNewCards, answer, reviewAhead } from "../core/session.ts";
import {
  at,
  DECK_ID,
  deckOf,
  defined,
  type Grader,
  inTimeZone,
  lastDay,
  scheduler,
  study,
  studyDays,
} from "./simulation.ts";

const OTHER_DECK_ID = "3f1c2a4e-9d7b-4c6a-8e5f-1a2b3c4d5e6f";

describe("library", () => {
  const deck = deckOf(30, () => ["say"]);
  const added = addDeck({}, DECK_ID);
  const studied = updateDeck(added, DECK_ID, (progress) => study(deck, progress, at(1)).progress);

  test("adds a deck with no progress", () => {
    expect(isAdded({}, DECK_ID)).toBe(false);
    expect(progressOf(added, DECK_ID)).toEqual(EMPTY_DECK_PROGRESS);
  });

  test("keeps the progress when the user adds the deck again", () => {
    expect(addDeck(studied, DECK_ID)).toBe(studied);
  });

  test("starts from zero after a removal", () => {
    const removed = removeDeck(studied, DECK_ID);
    expect(isAdded(removed, DECK_ID)).toBe(false);
    expect(progressOf(addDeck(removed, DECK_ID), DECK_ID)).toEqual(EMPTY_DECK_PROGRESS);
  });

  test("does not update a deck that is not added", () => {
    expect(updateDeck({}, DECK_ID, () => EMPTY_DECK_PROGRESS)).toEqual({});
  });
});

/** Forgets the card at this position of the session, once. */
function forgetAt(position: number): Grader {
  return (_card, answers) => (answers.length === position ? "forgot" : "remembered");
}

function entry(progress: DeckProgress, generation = 1) {
  return { generation, progress };
}

// Both devices start from the same synced progress, then study offline on day 3.
const deck = deckOf(80, () => ["say"]);
const firstDays = studyDays(deck, 2);
const synced = lastDay(firstDays).progress;
const morning = study(deck, synced, at(3, 9), forgetAt(0));
const evening = study(deck, addNewCards(synced, at(3, 20)), at(3, 20), forgetAt(1));
// The same day, on a device in another time zone.
const abroad = inTimeZone("America/New_York", () => study(deck, synced, at(3, 9))).progress;
const nextDay = study(deck, synced, at(4)).progress;

// The second device did not sync on day 2, so "Review ahead" adds other cards on it.
const aheadOnFirst = reviewAhead(deck, morning.progress, at(3, 21));
const aheadOnSecond = reviewAhead(
  deck,
  study(deck, defined(firstDays[0]).progress, at(3, 20)).progress,
  at(3, 21),
);

const sameCard = defined(deck.cards[0]);
const forgotAtNine = answer(scheduler, synced, sameCard, "forgot", at(3, 9));
const rememberedAtNine = answer(scheduler, synced, sameCard, "remembered", at(3, 9));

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
      start: evening.progress.today?.start,
      extraNew: 10,
      ahead: [],
      forgotten: cardSet([
        defined(morning.answers[0]).card.id,
        defined(evening.answers[1]).card.id,
      ]),
    });
  });

  test("combines the review-ahead cards of both devices", () => {
    const first = defined(aheadOnFirst.today?.ahead);
    const second = defined(aheadOnSecond.today?.ahead);
    expect(mergeProgress(aheadOnFirst, aheadOnSecond).today?.ahead).toEqual(
      cardSet([...first, ...second]),
    );
  });

  test("starts the day at the earlier start of the two time zones", () => {
    expect(mergeProgress(abroad, evening.progress).today?.start).toEqual(dayOf(at(3)).start);
  });

  test("keeps the later day", () => {
    expect(mergeProgress(evening.progress, nextDay).today).toEqual(nextDay.today);
  });

  test("answers after a merge as on one device", () => {
    const next = answer(scheduler, merged, answeredByBoth, "remembered", at(4));
    expect(next.cards[answeredByBoth.id]?.fsrs.lastReviewAt).toEqual(at(4));
  });
});

/** The library of a device that adds the deck, then studies it. */
function addAndStudy(now: Date): Library {
  return updateDeck(
    addDeck({}, DECK_ID),
    DECK_ID,
    (progress) => study(deck, progress, now, forgetAt(0)).progress,
  );
}

test("keeps the answers of two devices that each added the deck at a different time", () => {
  const phone = addAndStudy(at(1));
  const laptop = addAndStudy(at(2));
  const merged = defined(progressOf(mergeLibrary(phone, laptop), DECK_ID));
  expect(merged).toEqual(
    mergeProgress(defined(progressOf(phone, DECK_ID)), defined(progressOf(laptop, DECK_ID))),
  );
  expect(Object.keys(merged.cards)).toHaveLength(20);
});

describe("merge of the libraries of two devices", () => {
  const libraries: readonly Library[] = [
    {},
    { [DECK_ID]: entry(morning.progress) },
    { [DECK_ID]: entry(evening.progress), [OTHER_DECK_ID]: entry(synced) },
    { [DECK_ID]: entry(abroad) },
    { [DECK_ID]: entry(nextDay) },
    { [DECK_ID]: entry(aheadOnFirst) },
    { [DECK_ID]: entry(aheadOnSecond) },
    { [DECK_ID]: entry(forgotAtNine) },
    { [DECK_ID]: entry(rememberedAtNine) },
    { [DECK_ID]: { generation: 1, removed: true } },
    { [DECK_ID]: entry(EMPTY_DECK_PROGRESS, 2) },
    { [DECK_ID]: { generation: 2, removed: true } },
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

  test("keeps a removal over the answers of the other device", () => {
    const removed = removeDeck({ [DECK_ID]: entry(morning.progress) }, DECK_ID);
    const merged = mergeLibrary(removed, { [DECK_ID]: entry(evening.progress) });
    expect(isAdded(merged, DECK_ID)).toBe(false);
  });

  test("starts from zero when the user added the deck again after a removal", () => {
    const again = addDeck(removeDeck({ [DECK_ID]: entry(morning.progress) }, DECK_ID), DECK_ID);
    const merged = mergeLibrary(again, { [DECK_ID]: entry(evening.progress) });
    expect(progressOf(merged, DECK_ID)).toEqual(EMPTY_DECK_PROGRESS);
  });
});
