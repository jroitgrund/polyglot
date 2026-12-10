import { expect, test } from "vitest";
import { DEFAULT_APP_DATA, parseAppData, serializeAppData } from "./appData.ts";

test("parses saved app data", () => {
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
