import { z } from "zod";
import { deckProgressSchema } from "../core/progress.ts";

export const APP_DATA_FILE_NAME = "polyglot-data";

const appDataSchema = z
  .object({
    version: z.literal(1),
    /** The review state of each deck, by deck UUID. */
    decks: z.record(z.uuid(), deckProgressSchema).readonly().default({}),
  })
  .readonly();

export type AppData = z.infer<typeof appDataSchema>;

export const DEFAULT_APP_DATA: AppData = { version: 1, decks: {} };

export function parseAppData(text: string): AppData | undefined {
  const json = parseJson(text);
  const result = appDataSchema.safeParse(json);
  return result.success ? result.data : undefined;
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
