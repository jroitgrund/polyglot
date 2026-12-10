import { z } from "zod";
import { cardIdSchema } from "./deck.ts";
import { fsrsCardSchema } from "./fsrs.ts";

const cardProgressSchema = z
  .object({
    fsrs: fsrsCardSchema,
    /** The time of the first answer, to count the new cards of a day. */
    introducedAt: z.iso.datetime().transform((value) => new Date(value)),
  })
  .readonly();

const todaySchema = z
  .object({
    /** The `Day.key` that the other fields belong to. */
    day: z.string(),
    /** The new cards that "More new cards" added to the daily limit. */
    extraNew: z.int().nonnegative(),
    /** The cards that "Review ahead" added, in the order of the session. */
    ahead: z.array(cardIdSchema).readonly(),
    /** The cards that got a "Forgot" today. */
    forgotten: z.array(cardIdSchema).readonly().default([]),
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
