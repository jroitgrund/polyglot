import { z } from "zod";
import { librarySchema, mergeLibrary } from "../core/library.ts";

export const APP_DATA_FILE_NAME = "polyglot-data";

const APP_DATA_VERSION = 2;

const appDataSchema = z
  .object({
    version: z.literal(APP_DATA_VERSION),
    decks: librarySchema,
  })
  .readonly();

const versionSchema = z.object({ version: z.int() });

export type AppData = z.infer<typeof appDataSchema>;

export const DEFAULT_APP_DATA: AppData = { version: APP_DATA_VERSION, decks: {} };

/**
 * - data: the text parses.
 * - newer: a newer build wrote the text. This build must not write over it.
 * - invalid: the text does not parse, for example data of an older version.
 */
export type ParsedAppData =
  | { readonly kind: "data"; readonly data: AppData }
  | { readonly kind: "newer" }
  | { readonly kind: "invalid" };

export function parseAppData(text: string): ParsedAppData {
  const json = parseJson(text);
  const result = appDataSchema.safeParse(json);
  if (result.success) {
    return { kind: "data", data: result.data };
  }
  const version = versionSchema.safeParse(json);
  return version.success && version.data.version > APP_DATA_VERSION
    ? { kind: "newer" }
    : { kind: "invalid" };
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data);
}

export function mergeAppData(a: AppData, b: AppData): AppData {
  return { version: APP_DATA_VERSION, decks: mergeLibrary(a.decks, b.decks) };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
