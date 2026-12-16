import { addDays } from "date-fns";
import { range } from "es-toolkit";
import type { Deck } from "./deck.ts";
import { type Day, dayOf } from "./day.ts";
import type { DeckProgress } from "./progress.ts";
import { answeredOn, currentDay, session, todayOf } from "./session.ts";

// A card is known once FSRS schedules it 3 weeks or more ahead, as a "mature" card in Anki.
const KNOWN_DAYS = 21;

const FORECAST_DAYS = 7;

/** Card counts of one deck, by memory state. They add up to the cards of the deck. */
export interface DeckCounts {
  readonly new: number;
  readonly learning: number;
  readonly known: number;
}

/** The cards left in today's session of a deck. */
export interface TodayCounts {
  readonly due: number;
  readonly new: number;
}

export interface DueDay {
  readonly day: Day;
  readonly due: number;
}

export interface SessionResult {
  /** The cards with a review today. */
  readonly reviewed: number;
  /** The cards that got a "Forgot" today. */
  readonly forgotten: number;
}

export function deckCounts(deck: Deck, progress: DeckProgress): DeckCounts {
  const states = deck.cards.map((card) => progress.cards[card.id]?.fsrs);
  const answered = states.filter((state) => state !== undefined);
  const known = answered.filter((state) => state.scheduledDays >= KNOWN_DAYS).length;
  return {
    new: states.length - answered.length,
    learning: answered.length - known,
    known,
  };
}

export function todayCounts(deck: Deck, progress: DeckProgress, now: Date): TodayCounts {
  const { queue } = session(deck, progress, now);
  const fresh = queue.filter((card) => progress.cards[card.id] === undefined).length;
  return { due: queue.length - fresh, new: fresh };
}

/** The due cards of each of the next 7 days, starting tomorrow. */
export function forecast(deck: Deck, progress: DeckProgress, now: Date): readonly DueDay[] {
  const dueDates = deck.cards.flatMap((card) => {
    const state = progress.cards[card.id];
    return state === undefined ? [] : [state.fsrs.dueAt];
  });
  const tomorrow = currentDay(progress, now).end;
  return range(FORECAST_DAYS).map((offset) => {
    const day = dayOf(addDays(tomorrow, offset));
    return {
      day,
      due: dueDates.filter((dueAt) => dueAt >= day.start && dueAt < day.end).length,
    };
  });
}

export function sessionResult(deck: Deck, progress: DeckProgress, now: Date): SessionResult {
  const day = currentDay(progress, now);
  const forgotten = new Set(todayOf(progress, day).forgotten);
  return {
    reviewed: deck.cards.filter((card) => answeredOn(progress.cards[card.id], day)).length,
    forgotten: deck.cards.filter((card) => forgotten.has(card.id)).length,
  };
}
