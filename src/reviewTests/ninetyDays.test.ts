import { subDays } from "date-fns";
import { uniq, uniqBy, windowed } from "es-toolkit";
import { describe, expect, test } from "vitest";
import type { CardKind } from "../core/deck.ts";
import { dayOf } from "../core/day.ts";
import type { CardProgress } from "../core/progress.ts";
import { session } from "../core/session.ts";
import { at, deckOf, defined, dueAt, ids, lastDay, newFlags, studyDays } from "./simulation.ts";

const ROW_KINDS: readonly (readonly CardKind[])[] = [["read", "say"], ["listen", "say"], ["say"]];

const deck = deckOf(120, (index) => defined(ROW_KINDS[index % ROW_KINDS.length]));
const history = studyDays(deck, 90);

describe("90 days of daily sessions: new cards and siblings", () => {
  test("introduces at most 20 new cards per day", () => {
    const counts = history.map((day) => newFlags(day).filter(Boolean).length);
    expect(counts.filter((count) => count > 20)).toEqual([]);
  });

  test("introduces every card", () => {
    expect(Object.keys(lastDay(history).progress.cards)).toHaveLength(deck.cards.length);
  });

  test("never shows two siblings on the same day", () => {
    const repeatedRows = history.filter(
      (day) => uniqBy(day.answers, (given) => given.card.row.id).length < day.answers.length,
    );
    expect(repeatedRows).toEqual([]);
  });

  test("shows each due card on its due day, or one day later for a sibling", () => {
    const late = history.flatMap((day) =>
      Object.entries(day.before.cards).filter(
        ([, state]: readonly [string, CardProgress]) =>
          state.fsrs.dueAt < subDays(dayOf(at(day.day)).start, 1),
      ),
    );
    expect(late).toEqual([]);
  });
});

describe("90 days of daily sessions: order and spacing", () => {
  test("keeps the order of the session as the user answers", () => {
    const changed = history.filter(
      (day) =>
        ids(session(deck, day.before, at(day.day)).queue).join() !==
        ids(day.answers.map((given) => given.card)).join(),
    );
    expect(changed).toEqual([]);
  });

  test("mixes new cards with reviews in each half of the session", () => {
    const mixedDays = history
      .map((day) => newFlags(day))
      .filter((flags: readonly boolean[]) => flags.filter(Boolean).length >= 2)
      .filter((flags: readonly boolean[]) => flags.filter((flag) => !flag).length >= 2);
    const halves = mixedDays.flatMap((flags) => [
      flags.slice(0, Math.ceil(flags.length / 2)),
      flags.slice(Math.ceil(flags.length / 2)),
    ]);
    expect(mixedDays.length).toBeGreaterThan(5);
    expect(halves.filter((half: readonly boolean[]) => !half.includes(true))).toEqual([]);
    expect(halves.filter((half: readonly boolean[]) => !half.includes(false))).toEqual([]);
  });

  test("spreads the cards learned on the same day across several days", () => {
    const firstDay = defined(history[0]).answers.map((given) => given.card);
    const progress = defined(history[29]).progress;
    const dueDays = uniq(firstDay.map((card) => dayOf(dueAt(progress, card)).key));
    expect(dueDays.length).toBeGreaterThan(1);
  });

  test("spaces the reviews of a remembered card further each time", () => {
    const card = defined(deck.cards[0]);
    const times = history.flatMap((day) =>
      day.answers.filter((given) => given.card === card).map((given) => given.at.getTime()),
    );
    const gaps = windowed(times, 2).map(
      ([before = 0, after = 0]: readonly number[]) => after - before,
    );
    expect(gaps.length).toBeGreaterThanOrEqual(2);
    expect(
      windowed(gaps, 2).filter(([before = 0, after = 0]: readonly number[]) => after <= before),
    ).toEqual([]);
  });
});
