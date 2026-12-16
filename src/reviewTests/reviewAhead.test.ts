import { sortBy } from "es-toolkit";
import { describe, expect, test } from "vitest";
import type { Card } from "../core/deck.ts";
import { dayOf } from "../core/day.ts";
import type { DeckProgress } from "../core/progress.ts";
import { answer, reviewAhead, session } from "../core/session.ts";
import { at, deckOf, defined, dueAt, ids, scheduler, study, studyDays } from "./simulation.ts";

/** The due date after a "Remembered" at the due date. */
function dueAfterReviewOnTime(progress: DeckProgress, card: Card): Date {
  return dueAt(answer(scheduler, progress, card, "remembered", dueAt(progress, card)), card);
}

describe("review ahead", () => {
  const deck = deckOf(30, () => ["say"]);
  const [day1, day2] = studyDays(deck, 2);
  const afterDay1 = defined(day1).progress;
  const afterDay2 = defined(day2).progress;
  const learnedDay1 = deck.cards.slice(0, 20);
  const first = study(deck, reviewAhead(deck, afterDay2, at(2, 20)), at(2, 20));

  test("is not available for cards that the user answered today", () => {
    expect(session(deck, afterDay1, at(1, 20)).moreAhead).toBe(0);
  });

  test("adds the 10 cards with the earliest due date", () => {
    const earliest = sortBy(learnedDay1, [(card) => dueAt(afterDay2, card)]).slice(0, 10);
    expect(ids(first.answers.map((given) => given.card))).toEqual(ids(earliest));
  });

  test("moves each card later, but less far than a review on time", () => {
    const cards = first.answers.map((given) => given.card);
    expect(cards.filter((card) => dueAt(first.progress, card) <= dueAt(afterDay2, card))).toEqual(
      [],
    );
    expect(
      cards.filter((card) => dueAt(first.progress, card) >= dueAfterReviewOnTime(afterDay2, card)),
    ).toEqual([]);
  });

  test("adds the next 10 cards the second time, and none the third time", () => {
    const second = study(deck, reviewAhead(deck, first.progress, at(2, 21)), at(2, 21));
    const answered = [...first.answers, ...second.answers].map((given) => given.card);
    expect(ids(sortBy(answered, ["id"]))).toEqual(ids(sortBy(learnedDay1, ["id"])));
    expect(session(deck, second.progress, at(2, 22)).moreAhead).toBe(0);
  });

  test("shows its cards before the cards that are due again today", () => {
    const added = reviewAhead(deck, afterDay2, at(2, 20));
    const [forgotten, ...others] = session(deck, added, at(2, 20)).queue;
    const afterForgot = answer(scheduler, added, defined(forgotten), "forgot", at(2, 20));
    expect(session(deck, afterForgot, at(2, 20)).queue).toEqual([...others, forgotten]);
  });

  test("keeps the cards that the user did not answer for today only", () => {
    const added = reviewAhead(deck, afterDay2, at(2, 20));
    const end = dayOf(at(3)).end;
    expect(session(deck, added, at(3)).queue.filter((card) => dueAt(added, card) >= end)).toEqual(
      [],
    );
  });
});
