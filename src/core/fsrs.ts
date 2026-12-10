import { DefaultScheduler, Rating } from "ts-fsrs";
import { z } from "zod";
import type { CardId } from "./deck.ts";

export interface Scheduler {
  /** Returns the memory state after the answer. `card` is null for a card that the user never saw. */
  readonly review: (card: FsrsCard | null, cardId: CardId, grade: Grade, now: Date) => FsrsCard;
}

export type Grade = "forgot" | "remembered";

const dateSchema = z.iso.datetime().transform((value) => new Date(value));

/** The memory state of one card, as ts-fsrs computes it. */
export const fsrsCardSchema = z
  .object({
    cardId: z.union([z.string(), z.number()]),
    stability: z.number(),
    stabilityFast: z.number(),
    difficulty: z.number(),
    state: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    scheduleStatus: z.enum(["new", "learning", "review"]),
    dueAt: dateSchema,
    lastReviewAt: dateSchema.nullable(),
    reps: z.int(),
    lapses: z.int(),
    scheduledDays: z.number(),
    learningStep: z.int(),
  })
  .readonly();

export type FsrsCard = z.infer<typeof fsrsCardSchema>;

/** Loads the FSRS-7 model, so the shell calls it once, at start. */
export async function createScheduler(): Promise<Scheduler> {
  const fsrs = await DefaultScheduler({ desiredRetention: 0.9, enableFuzz: true });
  return {
    review: (card, cardId, grade, now) =>
      fsrs.review({
        card: card ?? fsrs.newCard({ now, cardId }),
        grade: grade === "forgot" ? Rating.Again : Rating.Good,
        now,
      }).card,
  };
}
