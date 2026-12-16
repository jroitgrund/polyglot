import type { Migration } from "./migration.ts";
import { v2 } from "./v2.ts";
import { v3 } from "./v3.ts";

export const OLDEST_VERSION = 2;

/** One migration for each version from `OLDEST_VERSION`, in order. */
const MIGRATIONS: readonly Migration[] = [v2, v3];

export const APP_DATA_VERSION = OLDEST_VERSION + MIGRATIONS.length;

/** Returns JSON of a version with no migration unchanged. */
export function migrate(json: unknown, version: number): unknown {
  const migration = MIGRATIONS[version - OLDEST_VERSION];
  return migration === undefined ? json : migrate(migration(json), version + 1);
}
