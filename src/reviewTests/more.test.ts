import { addMinutes } from "date-fns";
import { range } from "es-toolkit";
import { describe, expect, test } from "vitest";
import { EMPTY_DECK_PROGRESS } from "../core/progress.ts";
import { addNewCards, session } from "../core/session.ts";
import { at, deckOf, ids, inTimeZone, lastDay, study, studyDays } from "./simulation.ts";

describe("siblings", () => {
  const deck = deckOf(10, () => ["read", "listen", "say"]);
  const history = studyDays(deck, 3);

  test("show one card of a row per day", () => {
    expect(history.map((day) => day.answers.map((given) => given.card.kind))).toEqual([
      range(10).map(() => "read"),
      range(10).map(() => "listen"),
      range(10).map(() => "say"),
    ]);
  });

  test("do not show together through more new cards", () => {
    const more = addNewCards(lastDay(history).progress, at(3, 20));
    expect(session(deck, more, at(3, 20)).queue).toEqual([]);
  });
});

describe("more new cards", () => {
  const deck = deckOf(70, () => ["say"]);
  const firstDay = study(deck, EMPTY_DECK_PROGRESS, at(1)).progress;
  const withTen = study(deck, addNewCards(firstDay, at(1, 20)), at(1, 20));

  test("adds the next 10 new cards", () => {
    expect(ids(withTen.answers.map((given) => given.card))).toEqual(ids(deck.cards.slice(20, 30)));
  });

  test("adds 10 more each time", () => {
    const again = addNewCards(withTen.progress, at(1, 21));
    expect(ids(session(deck, again, at(1, 21)).queue)).toEqual(ids(deck.cards.slice(30, 40)));
  });

  test("counts for today only", () => {
    const nextDay = session(deck, withTen.progress, at(2)).queue;
    expect(nextDay).toEqual(deck.cards.slice(30, 50));
  });

  test("stays after a flight to the west, which moves the local day back", () => {
    const paris = new Date("2026-01-02T04:00:00Z");
    const newYork = new Date("2026-01-02T04:30:00Z");
    const tapped = inTimeZone("Europe/Paris", () =>
      addNewCards(study(deck, EMPTY_DECK_PROGRESS, paris).progress, addMinutes(paris, 10)),
    );
    const queue = inTimeZone("America/New_York", () => session(deck, tapped, newYork).queue);
    expect(ids(queue)).toEqual(ids(deck.cards.slice(20, 30)));
  });

  test("is not available when no new card is left", () => {
    const small = deckOf(25, () => ["say"]);
    const learned = study(small, EMPTY_DECK_PROGRESS, at(1)).progress;
    const all = study(small, addNewCards(learned, at(1, 20)), at(1, 20));
    expect(all.answers).toHaveLength(5);
    expect(session(small, all.progress, at(1, 21)).moreNew).toBe(0);
  });
});
