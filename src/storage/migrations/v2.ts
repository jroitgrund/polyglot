import { mapValues } from "es-toolkit";
import { z } from "zod";
import { defineMigration } from "./migration.ts";

const milliseconds = z.iso.datetime().transform((value) => Date.parse(value));

const schemaOfV2 = z
  .looseObject({
    decks: z
      .record(
        z.string(),
        z.union([
          z.object({ addedAt: milliseconds, progress: z.unknown() }).readonly(),
          z.object({ removedAt: milliseconds }).readonly(),
        ]),
      )
      .readonly(),
  })
  .readonly();

/**
 * Replaces the time of each deck entry with a generation. The generation is the time in
 * milliseconds, so two devices that migrate their own copies keep the order of their entries.
 */
export const v2 = defineMigration(schemaOfV2, (data) => ({
  ...data,
  version: 3,
  decks: mapValues(data.decks, (entry) =>
    "removedAt" in entry
      ? { generation: entry.removedAt, removed: true }
      : { generation: entry.addedAt, progress: entry.progress },
  ),
}));
