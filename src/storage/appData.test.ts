import { describe, expect, test } from "vitest";
import type { PressedButtons } from "../core/hints.ts";
import { EMPTY_DECK_PROGRESS } from "../core/progress.ts";
import {
  type AppData,
  DEFAULT_APP_DATA,
  parseAppData,
  planDriveSync,
  serializeAppData,
} from "./appData.ts";

test("parses saved app data of a build with no hints", () => {
  expect(parseAppData('{"version":2,"decks":{}}')).toEqual({
    kind: "data",
    data: DEFAULT_APP_DATA,
  });
});

test("rejects text that is not JSON", () => {
  expect(parseAppData("not json")).toEqual({ kind: "invalid" });
});

test("rejects data of an older version", () => {
  expect(parseAppData('{"version":1,"decks":{}}')).toEqual({ kind: "invalid" });
});

test("recognizes data of a newer version", () => {
  expect(parseAppData('{"version":3}')).toEqual({ kind: "newer" });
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
    version: 2,
    pressedButtons,
    decks: Object.fromEntries(
      deckIds.map((deckId) => [
        deckId,
        { addedAt: new Date("2026-01-01T09:00:00Z"), progress: EMPTY_DECK_PROGRESS },
      ]),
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
