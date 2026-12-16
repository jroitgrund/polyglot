import { isEqual } from "es-toolkit";
import { z } from "zod";
import { mergePressedButtons, pressedButtonsSchema } from "../core/hints.ts";
import { librarySchema, mergeLibrary } from "../core/library.ts";
import { APP_DATA_VERSION, migrate } from "./migrations/index.ts";

export const APP_DATA_FILE_NAME = "polyglot-data";

export const appDataSchema = z
  .object({
    version: z.literal(APP_DATA_VERSION),
    decks: librarySchema,
    // Data that a build with no hints wrote has no list.
    pressedButtons: pressedButtonsSchema.default([]),
  })
  .readonly();

const versionSchema = z.object({ version: z.int() });

export type AppData = z.infer<typeof appDataSchema>;

export const DEFAULT_APP_DATA: AppData = {
  version: APP_DATA_VERSION,
  decks: {},
  pressedButtons: [],
};

/**
 * - data: the text parses, after the migrations from its version to the current one.
 * - newer: a newer build wrote the text. This build must not write over it.
 * - invalid: the text does not parse, or its version is too old for the migrations.
 */
export type ParsedAppData =
  | { readonly kind: "data"; readonly data: AppData }
  | { readonly kind: "newer" }
  | { readonly kind: "invalid" };

export function parseAppData(text: string): ParsedAppData {
  const json = parseJson(text);
  const saved = versionSchema.safeParse(json);
  if (!saved.success) {
    return { kind: "invalid" };
  }
  if (saved.data.version > APP_DATA_VERSION) {
    return { kind: "newer" };
  }
  const result = appDataSchema.safeParse(migrate(json, saved.data.version));
  return result.success ? { kind: "data", data: result.data } : { kind: "invalid" };
}

/**
 * - newer: a newer build wrote the Drive file. This build must not write over it.
 * - keep: the Drive file holds all the merged data, so the sync writes nothing.
 * - write: the sync writes the merged data to Drive.
 */
export type DriveSyncPlan =
  | { readonly kind: "newer" }
  | { readonly kind: "keep"; readonly data: AppData }
  | { readonly kind: "write"; readonly data: AppData };

/** `remote` is `invalid` when Drive has no file. */
export function planDriveSync(local: AppData, remote: ParsedAppData): DriveSyncPlan {
  if (remote.kind === "newer") {
    return { kind: "newer" };
  }
  if (remote.kind === "invalid") {
    return { kind: "write", data: local };
  }
  const merged = mergeAppData(local, remote.data);
  return isEqual(merged, remote.data)
    ? { kind: "keep", data: merged }
    : { kind: "write", data: merged };
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data);
}

export function mergeAppData(a: AppData, b: AppData): AppData {
  return {
    version: APP_DATA_VERSION,
    decks: mergeLibrary(a.decks, b.decks),
    pressedButtons: mergePressedButtons(a.pressedButtons, b.pressedButtons),
  };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
