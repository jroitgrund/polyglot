import type { z } from "zod";

/**
 * Turns the JSON of one version of the app data into the JSON of the next version. Returns
 * undefined if the JSON does not parse.
 */
export type Migration = (json: unknown) => unknown;

/**
 * `schema` describes only the fields that the migration changes, as a loose object, so the other
 * fields pass through. It must not use a schema of `src/core/`, because the core follows the
 * current version.
 */
export function defineMigration<Saved>(
  schema: z.ZodType<Saved>,
  toNextVersion: (saved: Saved) => unknown,
): Migration {
  return (json) => {
    const saved = schema.safeParse(json);
    return saved.success ? toNextVersion(saved.data) : undefined;
  };
}
