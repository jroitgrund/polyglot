import { range } from "es-toolkit";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import type { PressedButtons } from "../core/hints.ts";
import { EMPTY_DECK_PROGRESS } from "../core/progress.ts";
import {
  type AppData,
  appDataSchema,
  DEFAULT_APP_DATA,
  parseAppData,
  planDriveSync,
  serializeAppData,
} from "./appData.ts";
import { APP_DATA_VERSION, OLDEST_VERSION } from "./migrations/index.ts";

interface Example {
  readonly saved: { readonly version: number };
  /** `saved` in the format of the current version. */
  readonly migrated: unknown;
}

const EXAMPLES = import.meta.glob<Example>("./migrations/examples/*.json", {
  eager: true,
  import: "default",
});

// If this test fails, the saved format changed. Add a migration, so the version changes and the
// new format gets its own snapshot. Do not update the snapshot of a deployed version.
test("keeps the saved format of the current version", async () => {
  const schema = z.toJSONSchema(appDataSchema, { io: "input" });
  await expect(`${JSON.stringify(schema, null, 2)}\n`).toMatchFileSnapshot(
    `migrations/schemas/v${String(APP_DATA_VERSION)}.snap`,
  );
});

test.each(range(OLDEST_VERSION, APP_DATA_VERSION))(
  "migrates the example of version %i",
  (version) => {
    const example = EXAMPLES[`./migrations/examples/v${String(version)}.json`];
    expect(example?.saved.version).toBe(version);
    expect(parseAppData(JSON.stringify(example?.saved))).toEqual({
      kind: "data",
      data: appDataSchema.parse(example?.migrated),
    });
  },
);

test("parses saved app data of a build with no hints", () => {
  expect(parseAppData('{"version":2,"decks":{}}')).toEqual({
    kind: "data",
    data: DEFAULT_APP_DATA,
  });
});

test("rejects text that is not JSON", () => {
  expect(parseAppData("not json")).toEqual({ kind: "invalid" });
});

test("rejects data of a version with no migration", () => {
  expect(parseAppData('{"version":1,"decks":{}}')).toEqual({ kind: "invalid" });
});

test("recognizes data of a newer version", () => {
  expect(parseAppData(JSON.stringify({ version: APP_DATA_VERSION + 1 }))).toEqual({
    kind: "newer",
  });
});

test("parses what it serializes", () => {
  expect(parseAppData(serializeAppData(DEFAULT_APP_DATA))).toEqual({
    kind: "data",
    data: DEFAULT_APP_DATA,
  });
});

const DECK_A = "8b0f6f7e-3c39-4f5e-9a51-0c2b8a1d6e10";
const DECK_B = "5d1c4a9e-2f7b-4c3d-8e6a-1b0f9c2d7e34";

function withDecks(...deckIds: readonly string[]): AppData {
  return withPressed([], ...deckIds);
}

function withPressed(pressedButtons: PressedButtons, ...deckIds: readonly string[]): AppData {
  return {
    version: APP_DATA_VERSION,
    pressedButtons,
    decks: Object.fromEntries(
      deckIds.map((deckId) => [deckId, { generation: 1, progress: EMPTY_DECK_PROGRESS }]),
    ),
  };
}

describe("a sync with Drive", () => {
  test("writes nothing when a newer build wrote the Drive file", () => {
    expect(planDriveSync(withDecks(DECK_A), { kind: "newer" })).toEqual({ kind: "newer" });
  });

  test("writes the local copy when Drive has no file, or a file that does not parse", () => {
    expect(planDriveSync(withDecks(DECK_A), { kind: "invalid" })).toEqual({
      kind: "write",
      data: withDecks(DECK_A),
    });
  });

  test("writes the merged data when Drive lacks part of it", () => {
    expect(planDriveSync(withDecks(DECK_A), { kind: "data", data: withDecks(DECK_B) })).toEqual({
      kind: "write",
      data: withDecks(DECK_A, DECK_B),
    });
  });

  test("keeps a button that either device pressed", () => {
    expect(
      planDriveSync(withPressed(["forgot"], DECK_A), {
        kind: "data",
        data: withPressed(["reveal", "remembered"], DECK_A),
      }),
    ).toEqual({ kind: "write", data: withPressed(["forgot", "remembered", "reveal"], DECK_A) });
  });

  test("writes nothing when Drive holds all of the local copy", () => {
    expect(
      planDriveSync(withDecks(DECK_A), { kind: "data", data: withDecks(DECK_A, DECK_B) }),
    ).toEqual({ kind: "keep", data: withDecks(DECK_A, DECK_B) });
  });
});
