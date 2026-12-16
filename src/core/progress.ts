import { mapValues, uniq } from "es-toolkit";
import { min } from "date-fns";
import { z } from "zod";
import { dateSchema } from "./date.ts";
import { type CardId, cardIdSchema } from "./deck.ts";
import { fsrsCardSchema } from "./fsrs.ts";

const cardProgressSchema = z
  .object({
    fsrs: fsrsCardSchema,
    /** The time of the first answer, to count the new cards of a day. */
    introducedAt: dateSchema,
  })
  .readonly();

const todaySchema = z
  .object({
    /** The `Day.key` that the other fields belong to. */
    day: z.string(),
    /**
     * The `Day.start` of the day. It is saved because a time zone change moves the local start, and
     * the answers given since the saved start must stay in the day.
     */
    start: dateSchema,
    /** The new cards that "More new cards" added to the daily limit. */
    extraNew: z.int().nonnegative(),
    /** The cards that "Review ahead" added, as a card set. */
    ahead: z.array(cardIdSchema).readonly(),
    /** The cards that got a "Forgot" today, as a card set. */
    forgotten: z.array(cardIdSchema).readonly(),
  })
  .readonly();

/** The review state of one deck, saved to Drive. */
export const deckProgressSchema = z
  .object({
    /** Only the cards that the user answered at least once. */
    cards: z.record(cardIdSchema, cardProgressSchema).readonly(),
    /** Null until the first answer or "more" of the deck. */
    today: todaySchema.nullable(),
  })
  .readonly();

export type CardProgress = z.infer<typeof cardProgressSchema>;

export type Today = z.infer<typeof todaySchema>;

export type DeckProgress = z.infer<typeof deckProgressSchema>;

export const EMPTY_DECK_PROGRESS: DeckProgress = { cards: {}, today: null };

/**
 * A set of cards, as a sorted list with no duplicates. Two devices that hold the same set then
 * hold the same list.
 */
export function cardSet(ids: readonly CardId[]): readonly CardId[] {
  return uniq(ids).toSorted();
}

/**
 * Merges the progress of two devices. The merge is idempotent, commutative and associative, so
 * all devices converge to the same progress, whatever the order of their syncs.
 */
export function mergeProgress(a: DeckProgress, b: DeckProgress): DeckProgress {
  return {
    cards: mapValues({ ...a.cards, ...b.cards }, (card, id) =>
      mergeCard(card, a.cards[id] ?? card),
    ),
    today: mergeToday(a.today, b.today),
  };
}

/**
 * The most recent answer wins. If both devices answered the card between two syncs, the older
 * answer is lost, because the newer memory state did not see it.
 */
function mergeCard(a: CardProgress, b: CardProgress): CardProgress {
  return {
    fsrs: (isLaterAnswer(a, b) ? a : b).fsrs,
    introducedAt: min([a.introducedAt, b.introducedAt]),
  };
}

function isLaterAnswer(a: CardProgress, b: CardProgress): boolean {
  const answeredAt = (card: CardProgress): number => card.fsrs.lastReviewAt?.getTime() ?? 0;
  // Two answers at the same time are the same answer. The text only gives both devices the same
  // winner.
  return answeredAt(a) === answeredAt(b)
    ? JSON.stringify(a.fsrs) >= JSON.stringify(b.fsrs)
    : answeredAt(a) > answeredAt(b);
}

/**
 * `extraNew` takes the larger value, not the sum: a sum counts one "More new cards" again at each
 * merge. `start` takes the earlier time, so the day keeps the answers of both devices.
 */
function mergeToday(a: Today | null, b: Today | null): Today | null {
  if (a === null || b === null) {
    return a ?? b;
  }
  if (a.day !== b.day) {
    return a.day > b.day ? a : b;
  }
  return {
    day: a.day,
    start: min([a.start, b.start]),
    extraNew: Math.max(a.extraNew, b.extraNew),
    ahead: cardSet([...a.ahead, ...b.ahead]),
    forgotten: cardSet([...a.forgotten, ...b.forgotten]),
  };
}
