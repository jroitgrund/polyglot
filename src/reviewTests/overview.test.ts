import { range, sum } from "es-toolkit";
import { describe, expect, test } from "vitest";
import { type Day, dayOf } from "../core/day.ts";
import type { Deck } from "../core/deck.ts";
import {
  deckCounts,
  forecast,
  sessionResult,
  type TodayCounts,
  todayCounts,
} from "../core/overview.ts";
import { type DeckProgress, EMPTY_DECK_PROGRESS } from "../core/progress.ts";
import { addNewCards, answer, session } from "../core/session.ts";
import {
  at,
  deckOf,
  defined,
  dueAt,
  type Grader,
  inTimeZone,
  lastDay,
  newFlags,
  scheduler,
  study,
  type StudyDay,
  studyDays,
} from "./simulation.ts";

describe("deck counts", () => {
  const deck = deckOf(30, () => ["say"]);

  test("counts every card as new before the first session", () => {
    expect(deckCounts(deck, EMPTY_DECK_PROGRESS)).toEqual({ new: 30, learning: 0, known: 0 });
  });

  test("counts the cards of the first session as learning", () => {
    const { progress } = study(deck, EMPTY_DECK_PROGRESS, at(1));
    expect(deckCounts(deck, progress)).toEqual({ new: 10, learning: 20, known: 0 });
  });

  test("counts the cards scheduled 3 weeks ahead as known", () => {
    const { progress } = lastDay(studyDays(deck, 60));
    const counts = deckCounts(deck, progress);
    expect(counts.known).toBe(
      deck.cards.filter((card) => dueAt(progress, card) >= dayOf(at(60 + 21)).start).length,
    );
    expect(counts.known).toBeGreaterThan(0);
    expect(counts.new + counts.learning + counts.known).toBe(30);
  });

  test("counts a card scheduled 20 days ahead as learning", () => {
    const { progress } = lastDay(studyDays(deck, 4));
    const card = defined(
      deck.cards.find(({ id }) => progress.cards[id]?.fsrs.scheduledDays === 20),
      "card scheduled 20 days ahead",
    );
    expect(deckCounts({ ...deck, cards: [card] }, progress)).toEqual({
      new: 0,
      learning: 1,
      known: 0,
    });
  });
});

/** The cards that the user answered at least once, with their due dates. */
function dueDates(deck: Deck, progress: DeckProgress): readonly Date[] {
  return deck.cards.flatMap((card) => {
    const state = progress.cards[card.id];
    return state === undefined ? [] : [state.fsrs.dueAt];
  });
}

function isOnDay(date: Date, day: Day): boolean {
  return date >= day.start && date < day.end;
}

function todayCountsOfAnswers(day: StudyDay): TodayCounts {
  const fresh = newFlags(day).filter(Boolean).length;
  return { due: day.answers.length - fresh, new: fresh };
}

describe("today counts", () => {
  const deck = deckOf(60, () => ["say"]);
  const history = studyDays(deck, 10);

  test("shows 20 new cards on the first day", () => {
    expect(todayCounts(deck, EMPTY_DECK_PROGRESS, at(1))).toEqual({ due: 0, new: 20 });
  });

  test("splits the session into due and new cards", () => {
    expect(history.map((day) => todayCounts(deck, day.before, at(day.day)))).toEqual(
      history.map((day) => todayCountsOfAnswers(day)),
    );
  });

  test("is zero when the session is done", () => {
    expect(todayCounts(deck, lastDay(history).progress, at(10, 22))).toEqual({ due: 0, new: 0 });
  });
});

describe("forecast", () => {
  const deck = deckOf(30, () => ["say"]);
  const { progress } = study(deck, EMPTY_DECK_PROGRESS, at(1));
  const days = forecast(deck, progress, at(1, 22));
  const dates = dueDates(deck, progress);

  test("covers the 7 days after today", () => {
    expect(days.map(({ day }) => day.key)).toEqual(range(2, 9).map((day) => dayOf(at(day)).key));
  });

  test("counts each card on its due day", () => {
    expect(days.map(({ due }) => due)).toEqual(
      days.map(({ day }) => dates.filter((date) => isOnDay(date, day)).length),
    );
  });

  test("counts the cards of the first session in the first week", () => {
    expect(sum(days.map(({ due }) => due))).toBe(20);
  });
});

function inNewYork<T>(run: () => T): T {
  return inTimeZone("America/New_York", run);
}

describe("a time zone change that moves the local day back", () => {
  const deck = deckOf(60, () => ["say"]);
  const evening = study(deck, EMPTY_DECK_PROGRESS, at(1, 20)).progress;
  const { progress } = study(deck, evening, at(2, 5));
  // 23:30 on January 1 in New York.
  const landed = new Date("2026-01-02T04:30:00Z");

  test("keeps the result of the stored day", () => {
    expect(inNewYork(() => sessionResult(deck, progress, landed))).toEqual({
      reviewed: 20,
      forgotten: 0,
    });
  });

  test("adds 10 new cards at the first tap", () => {
    const counts = inNewYork(() => todayCounts(deck, addNewCards(progress, landed), landed));
    expect(counts.new).toBe(10);
  });

  test("starts the forecast on the day after the stored day", () => {
    const days = inNewYork(() => forecast(deck, progress, landed));
    expect(days.map(({ day }) => day.key)).toEqual(range(3, 10).map((day) => dayOf(at(day)).key));
  });

  test("keeps the result later on the same day, after the local day starts", () => {
    const noon = new Date("2026-01-02T17:00:00Z");
    expect(inNewYork(() => sessionResult(deck, progress, noon)).reviewed).toBe(20);
  });
});

describe("session result and progress", () => {
  const deck = deckOf(30, () => ["say"]);
  const first = defined(deck.cards[0]);
  const forgetFirstOnce: Grader = (card, answers) =>
    card === first && answers.every((given) => given.card !== first) ? "forgot" : "remembered";
  const { progress } = study(deck, EMPTY_DECK_PROGRESS, at(1), forgetFirstOnce);

  test("counts the cards answered today and the cards forgotten today", () => {
    expect(sessionResult(deck, progress, at(1, 22))).toEqual({ reviewed: 20, forgotten: 1 });
  });

  test("counts a card forgotten twice once", () => {
    const twice = answer(scheduler, progress, first, "forgot", at(1, 22));
    expect(sessionResult(deck, twice, at(1, 22))).toEqual({ reviewed: 20, forgotten: 1 });
  });

  test("starts from zero the next day", () => {
    expect(sessionResult(deck, progress, at(2))).toEqual({ reviewed: 0, forgotten: 0 });
  });

  test("counts the done cards as the user answers, and keeps the total", () => {
    const afterForgot = answer(scheduler, EMPTY_DECK_PROGRESS, first, "forgot", at(1));
    const afterOne = answer(scheduler, afterForgot, defined(deck.cards[1]), "remembered", at(1));
    const steps = [EMPTY_DECK_PROGRESS, afterForgot, afterOne].map((step) =>
      session(deck, step, at(1, 10)),
    );
    expect(steps.map((step) => [step.done, step.done + step.queue.length])).toEqual([
      [0, 20],
      [0, 20],
      [1, 20],
    ]);
  });
});
