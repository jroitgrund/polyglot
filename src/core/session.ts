import { partition, sortBy, uniqBy } from "es-toolkit";
import type { Card, Deck } from "./deck.ts";
import { type Day, dayOf, endOfDay } from "./day.ts";
import type { Grade, Scheduler } from "./fsrs.ts";
import { type CardProgress, cardSet, type DeckProgress, type Today } from "./progress.ts";

export const NEW_CARDS_PER_DAY = 20;

/** The number of cards that "More new cards" and "Review ahead" each add. */
export const MORE_CARDS = 10;

export interface Session {
  /** The cards left today, in order. The first card is the next one to show. */
  readonly queue: readonly Card[];
  /** The cards answered today that are not due again today. */
  readonly done: number;
  /** The cards that "More new cards" adds. */
  readonly moreNew: number;
  /** The cards that "Review ahead" adds. */
  readonly moreAhead: number;
}

export function session(deck: Deck, progress: DeckProgress, now: Date): Session {
  const plan = planDay(deck, progress, currentDay(progress, now));
  return {
    queue: plan.queue,
    done: plan.done,
    moreNew: Math.min(MORE_CARDS, plan.moreNew.length),
    moreAhead: Math.min(MORE_CARDS, plan.moreAhead.length),
  };
}

export function answer(
  scheduler: Scheduler,
  progress: DeckProgress,
  card: Card,
  grade: Grade,
  now: Date,
): DeckProgress {
  const current = progress.cards[card.id];
  const next: CardProgress = {
    fsrs: scheduler.review(current?.fsrs ?? null, card.id, grade, now),
    introducedAt: current?.introducedAt ?? now,
  };
  const today = todayOf(progress, currentDay(progress, now));
  return {
    cards: { ...progress.cards, [card.id]: next },
    today:
      grade === "forgot" ? { ...today, forgotten: cardSet([...today.forgotten, card.id]) } : today,
  };
}

export function addNewCards(progress: DeckProgress, now: Date): DeckProgress {
  const today = todayOf(progress, currentDay(progress, now));
  return { ...progress, today: { ...today, extraNew: today.extraNew + MORE_CARDS } };
}

export function reviewAhead(deck: Deck, progress: DeckProgress, now: Date): DeckProgress {
  const day = currentDay(progress, now);
  const today = todayOf(progress, day);
  const added = planDay(deck, progress, day)
    .moreAhead.slice(0, MORE_CARDS)
    .map((card) => card.id);
  return { ...progress, today: { ...today, ahead: cardSet([...today.ahead, ...added]) } };
}

interface DayPlan {
  readonly queue: readonly Card[];
  readonly done: number;
  /** The new cards after the daily limit, for "More new cards". */
  readonly moreNew: readonly Card[];
  /** The cards that are not due today, by due date, for "Review ahead". */
  readonly moreAhead: readonly Card[];
}

function planDay(deck: Deck, progress: DeckProgress, day: Day): DayPlan {
  const today = todayOf(progress, day);
  const cards = classify(deck, progress, day);
  const withStatus = (status: Status) => cards.filter((card) => card.status === status);
  const byId = new Map(cards.map((card) => [card.card.id, card]));

  const repeats = byDue(withStatus("repeat"));
  const reviews = onePerRow(byDue(withStatus("due")));
  const ahead = byDue(
    today.ahead.flatMap((id) => {
      const card = byId.get(id);
      return card?.status === "later" ? [card] : [];
    }),
  );

  const rowsInSession = rowsOf([...repeats, ...reviews, ...ahead]);
  const unseen = onePerRow(withStatus("unseen").filter((card) => !rowsInSession.has(card.rowId)));
  // An update can remove cards that the user answered today. They still count here, so the update
  // adds no new cards and does not move the cards left.
  const [answeredNew, answeredReviews] = partition(
    Object.values(progress.cards).filter((card) => answeredOn(card, day)),
    (card) => card.introducedAt >= day.start,
  );
  const newLimit = Math.max(0, NEW_CARDS_PER_DAY + today.extraNew - answeredNew.length);
  const queue = [
    ...mix(
      { cards: reviews, answered: answeredReviews.length },
      { cards: unseen.slice(0, newLimit), answered: answeredNew.length },
    ),
    ...ahead,
    ...repeats,
  ];

  const rowsInQueue = rowsOf(queue);
  const moreAhead = onePerRow(
    byDue(withStatus("later").filter((card) => !rowsInQueue.has(card.rowId))),
  );
  return {
    queue: cardsOf(queue),
    done: withStatus("done").length,
    moreNew: cardsOf(unseen.slice(newLimit)),
    moreAhead: cardsOf(moreAhead),
  };
}

/**
 * - unseen: never answered.
 * - due: due today, not answered today.
 * - later: due after today, not answered today.
 * - repeat: answered today, and due again today.
 * - done: answered today, and due after today.
 * - blocked: a sibling was answered today.
 */
type Status = "unseen" | "due" | "later" | "repeat" | "done" | "blocked";

interface Classified {
  readonly card: Card;
  readonly rowId: string;
  readonly status: Status;
  /** In milliseconds. 0 for an unseen card. */
  readonly dueAt: number;
}

function classify(deck: Deck, progress: DeckProgress, day: Day): readonly Classified[] {
  const answeredToday = (card: Card): boolean => answeredOn(progress.cards[card.id], day);
  // A sibling gives the answer of the other, so a row shows at most one card per day.
  const rowsAnsweredToday = new Set(
    deck.cards.filter((card) => answeredToday(card)).map((card) => card.row.id),
  );
  return deck.cards.map((card) => {
    const state = progress.cards[card.id];
    const dueAt = state?.fsrs.dueAt ?? null;
    const dueToday = dueAt !== null && dueAt < day.end;
    const status: Status = answeredToday(card)
      ? dueToday
        ? "repeat"
        : "done"
      : rowsAnsweredToday.has(card.row.id)
        ? "blocked"
        : state === undefined
          ? "unseen"
          : dueToday
            ? "due"
            : "later";
    return { card, rowId: card.row.id, status, dueAt: dueAt?.getTime() ?? 0 };
  });
}

export function answeredOn(card: CardProgress | undefined, day: Day): boolean {
  const lastReviewAt = card?.fsrs.lastReviewAt ?? null;
  return lastReviewAt !== null && lastReviewAt >= day.start;
}

/**
 * The day of the session at `now`. All the code that needs the day of a deck takes it from here.
 *
 * The day never goes back. After a time zone change to the west, the local day can be the day
 * before the stored one: the stored day then stays, so its answers and its "more" cards stay.
 */
export function currentDay(progress: DeckProgress, now: Date): Day {
  const local = dayOf(now);
  const { today } = progress;
  return today !== null && today.day >= local.key
    ? { key: today.day, start: today.start, end: endOfDay(today.day) }
    : local;
}

/** The fields of `progress.today` for the current day. They reset when a new day starts. */
export function todayOf(progress: DeckProgress, day: Day): Today {
  return progress.today !== null && progress.today.day === day.key
    ? progress.today
    : { day: day.key, start: day.start, extraNew: 0, ahead: [], forgotten: [] };
}

function cardsOf(cards: readonly Classified[]): readonly Card[] {
  return cards.map((card) => card.card);
}

function rowsOf(cards: readonly Classified[]): ReadonlySet<string> {
  return new Set(cards.map((card) => card.rowId));
}

function byDue(cards: readonly Classified[]): readonly Classified[] {
  return sortBy(cards, ["dueAt"]);
}

/** Keeps the first card of each row. */
function onePerRow(cards: readonly Classified[]): readonly Classified[] {
  return uniqBy(cards, (card) => card.rowId);
}

interface MixList {
  readonly cards: readonly Classified[];
  /** The cards of this kind that the user answered today. */
  readonly answered: number;
}

/**
 * Spreads the cards of both lists evenly over the day, and keeps the order inside each list.
 * Each card keeps its place in the day as the user answers, because the place counts the cards
 * that the user answered today.
 */
function mix(reviews: MixList, fresh: MixList): readonly Classified[] {
  const place = (list: MixList, index: number) =>
    (list.answered + index + 0.5) / (list.answered + list.cards.length);
  const pick = (reviewIndex: number, freshIndex: number): readonly Classified[] => {
    const review = reviews.cards[reviewIndex];
    const card = fresh.cards[freshIndex];
    if (review === undefined || card === undefined) {
      return [...reviews.cards.slice(reviewIndex), ...fresh.cards.slice(freshIndex)];
    }
    return place(fresh, freshIndex) < place(reviews, reviewIndex)
      ? [card, ...pick(reviewIndex, freshIndex + 1)]
      : [review, ...pick(reviewIndex + 1, freshIndex)];
  };
  return pick(0, 0);
}
