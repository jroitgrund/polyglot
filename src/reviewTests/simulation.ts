import { addSeconds } from "date-fns";
import { range } from "es-toolkit";
import type { Card, CardKind, Deck } from "../core/deck.ts";
import { parseDeck } from "../core/deck.ts";
import { createScheduler, type Grade } from "../core/fsrs.ts";
import { progressOf } from "../core/library.ts";
import { type DeckProgress, EMPTY_DECK_PROGRESS } from "../core/progress.ts";
import { answer, session } from "../core/session.ts";
import { DEFAULT_APP_DATA, parseAppData, serializeAppData } from "../storage/appData.ts";

export const scheduler = await createScheduler();

export const DECK_ID = "8b0f6f7e-3c39-4f5e-9a51-0c2b8a1d6e10";
export const HEADER = "id,cards,native_text,native_note,foreign_text,foreign_note,audio";
const SECONDS_PER_ANSWER = 20;

export interface Answer {
  readonly card: Card;
  readonly grade: Grade;
  readonly at: Date;
}

export interface Studied {
  readonly progress: DeckProgress;
  readonly answers: readonly Answer[];
}

export type Grader = (card: Card, answers: readonly Answer[]) => Grade;

export const alwaysRemembered: Grader = () => "remembered";

export function rowId(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function deckCsv(kinds: readonly (readonly CardKind[])[]): string {
  const rows = kinds.map(
    (cards, index) =>
      `${rowId(index)},${cards.join(" ")},native ${String(index)},,foreign ${String(index)},,h${String(index)}`,
  );
  return [HEADER, ...rows].join("\n");
}

export function loadDeck(csv: string): Deck {
  const result = parseDeck(csv);
  if (result.kind === "invalid") {
    throw new Error(result.message);
  }
  return result.deck;
}

export function deckOf(count: number, cards: (index: number) => readonly CardKind[]): Deck {
  return loadDeck(deckCsv(range(count).map((index) => cards(index))));
}

/** The local time `hour` on day `day` of January 2026. */
export function at(day: number, hour = 9): Date {
  return new Date(2026, 0, day, hour);
}

/** Runs `run` with the device in another time zone, as after a flight. */
export function inTimeZone<T>(timeZone: string, run: () => T): T {
  const previous = process.env["TZ"];
  process.env["TZ"] = timeZone;
  try {
    return run();
  } finally {
    process.env["TZ"] = previous;
  }
}

/** Saves the progress to the Drive format and reads it back, as the app does between days. */
function saveAndLoad(progress: DeckProgress): DeckProgress {
  const decks = { [DECK_ID]: { addedAt: at(1), progress } };
  const loaded = parseAppData(serializeAppData({ ...DEFAULT_APP_DATA, decks }));
  const deck = loaded.kind === "data" ? progressOf(loaded.data.decks, DECK_ID) : undefined;
  if (deck === undefined) {
    throw new Error("The progress does not parse.");
  }
  return deck;
}

/** Answers the session until its queue is empty, one card every 20 seconds. */
export function study(
  deck: Deck,
  progress: DeckProgress,
  now: Date,
  grade: Grader = alwaysRemembered,
  answers: readonly Answer[] = [],
): Studied {
  const card = session(deck, progress, now).queue[0];
  if (card === undefined) {
    return { progress, answers };
  }
  const given = grade(card, answers);
  return study(
    deck,
    answer(scheduler, progress, card, given, now),
    addSeconds(now, SECONDS_PER_ANSWER),
    grade,
    [...answers, { card, grade: given, at: now }],
  );
}

export interface StudyDay extends Studied {
  readonly day: number;
  /** The progress at the start of the day. */
  readonly before: DeckProgress;
}

/** Studies one session on each day, from day 1, and saves the progress between days. */
export function studyDays(
  deck: Deck,
  days: number,
  grade: Grader = alwaysRemembered,
  history: readonly StudyDay[] = [],
): readonly StudyDay[] {
  if (history.length === days) {
    return history;
  }
  const day = history.length + 1;
  const before = saveAndLoad(history.at(-1)?.progress ?? EMPTY_DECK_PROGRESS);
  return studyDays(deck, days, grade, [
    ...history,
    { day, before, ...study(deck, before, at(day), grade) },
  ]);
}

export function ids(cards: readonly Card[]): readonly string[] {
  return cards.map((card) => card.id);
}

export function dueAt(progress: DeckProgress, card: Card): Date {
  const state = progress.cards[card.id];
  if (state === undefined) {
    throw new Error(`${card.id} has no review state.`);
  }
  return state.fsrs.dueAt;
}

/** Returns the value, and fails the test when there is none. */
export function defined<T>(value: T | undefined, what = "value"): T {
  if (value === undefined) {
    throw new Error(`The ${what} does not exist.`);
  }
  return value;
}

export function lastDay(history: readonly StudyDay[]): StudyDay {
  return defined(history.at(-1), "last day");
}

/** For each answer of the day, whether its card was new at the start of the day. */
export function newFlags(day: StudyDay): readonly boolean[] {
  return day.answers.map((given) => day.before.cards[given.card.id] === undefined);
}
