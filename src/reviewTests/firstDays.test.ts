import { differenceInHours } from "date-fns";
import { describe, expect, test } from "vitest";
import type { Card } from "../core/deck.ts";
import { dayOf } from "../core/day.ts";
import { EMPTY_DECK_PROGRESS } from "../core/progress.ts";
import { session } from "../core/session.ts";
import { type Answer, at, deckOf, defined, dueAt, type Grader, ids, study } from "./simulation.ts";

describe("first day", () => {
  const deck = deckOf(30, () => ["say"]);

  test("shows 20 new cards in the order of the rows", () => {
    expect(ids(session(deck, EMPTY_DECK_PROGRESS, at(1)).queue)).toEqual(
      ids(deck.cards.slice(0, 20)),
    );
  });

  test("ends when the user remembers the 20 cards", () => {
    const { progress, answers } = study(deck, EMPTY_DECK_PROGRESS, at(1));
    expect(answers).toHaveLength(20);
    expect(session(deck, progress, at(1, 22))).toEqual({
      queue: [],
      done: 20,
      moreNew: 10,
      moreAhead: 0,
    });
  });

  test("schedules each remembered card after today", () => {
    const { progress } = study(deck, EMPTY_DECK_PROGRESS, at(1));
    const end = dayOf(at(1)).end;
    expect(deck.cards.slice(0, 20).filter((card) => dueAt(progress, card) < end)).toEqual([]);
  });

  test("gives the same schedule for the same answers", () => {
    const once = study(deck, EMPTY_DECK_PROGRESS, at(1)).progress;
    const twice = study(deck, EMPTY_DECK_PROGRESS, at(1)).progress;
    expect(twice).toEqual(once);
  });
});

function timesShown(card: Card, answers: readonly Answer[]): number {
  return answers.filter((given) => given.card === card).length;
}

describe("a forgotten card", () => {
  const deck = deckOf(30, () => ["say"]);
  const first = defined(deck.cards[0]);
  const forgetFirstTwice: Grader = (card, answers) =>
    [card !== first, timesShown(first, answers) >= 2].includes(true) ? "remembered" : "forgot";
  const { answers, progress } = study(deck, EMPTY_DECK_PROGRESS, at(1), forgetFirstTwice);
  const repeats = answers.slice(20);

  test("shows the other cards first", () => {
    expect(answers[0]?.card).toBe(first);
    expect(answers.slice(1, 20).filter((given) => given.card === first)).toEqual([]);
  });

  test("comes back at the end until the user remembers it", () => {
    expect(repeats.filter((given) => given.card !== first)).toEqual([]);
    expect(repeats.map((given) => given.grade).slice(0, 2)).toEqual(["forgot", "remembered"]);
    expect(repeats.at(-1)?.grade).toBe("remembered");
  });

  test("leaves the session with a due date after today", () => {
    expect(dueAt(progress, first) >= dayOf(at(1)).end).toBe(true);
  });
});

describe("day boundary", () => {
  const deck = deckOf(60, () => ["say"]);
  const { progress } = study(deck, EMPTY_DECK_PROGRESS, at(1));

  test("counts a session before 4 am for the day before", () => {
    expect(session(deck, progress, at(2, 3)).queue).toEqual([]);
  });

  test("starts a new day at 4 am", () => {
    expect(ids(session(deck, progress, at(2, 4)).queue)).toEqual(ids(deck.cards.slice(20, 40)));
  });
});

describe.each([
  { change: "summer time", month: 2, day: 29, hours: 23 },
  { change: "winter time", month: 9, day: 25, hours: 25 },
] as const)("day boundary on the change to $change", ({ month, day, hours }) => {
  const deck = deckOf(60, () => ["say"]);
  const evening = new Date(2026, month, day - 1, 20);
  const { progress } = study(deck, EMPTY_DECK_PROGRESS, evening);

  test(`makes the day before ${String(hours)} hours long`, () => {
    const before = dayOf(evening);
    expect(differenceInHours(before.end, before.start)).toBe(hours);
  });

  test("counts a session before 4 am for the day before", () => {
    expect(session(deck, progress, new Date(2026, month, day, 3)).queue).toEqual([]);
  });

  test("starts a new day at 4 am", () => {
    expect(ids(session(deck, progress, new Date(2026, month, day, 4)).queue)).toEqual(
      ids(deck.cards.slice(20, 40)),
    );
  });
});
