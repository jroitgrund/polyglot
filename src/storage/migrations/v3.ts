import { mapValues } from "es-toolkit";
import { z } from "zod";
import { defineMigration } from "./migration.ts";

const schemaOfV3 = z
  .looseObject({
    decks: z
      .record(
        z.string(),
        z.union([
          z
            .looseObject({
              progress: z
                .looseObject({ today: z.looseObject({ day: z.iso.date() }).readonly().nullable() })
                .readonly(),
            })
            .readonly(),
          z.looseObject({ removed: z.literal(true) }).readonly(),
        ]),
      )
      .readonly(),
  })
  .readonly();

/** Adds the start time of the day to `today`: 4 am of that day, in the time zone of the device. */
export const v3 = defineMigration(schemaOfV3, (data) => ({
  ...data,
  version: 4,
  decks: mapValues(data.decks, (entry) =>
    "removed" in entry || entry.progress.today === null
      ? entry
      : {
          ...entry,
          progress: {
            ...entry.progress,
            today: { ...entry.progress.today, start: startOfDay(entry.progress.today.day) },
          },
        },
  ),
}));

function startOfDay(day: string): string {
  return new Date(`${day}T04:00:00`).toISOString();
}
