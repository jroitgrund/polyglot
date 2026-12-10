import { expect, test } from "vitest";
import { DEFAULT_APP_DATA, parseAppData, serializeAppData } from "./appData.ts";

test("parses saved app data", () => {
  expect(parseAppData('{"version":1}')).toEqual({ version: 1, decks: {} });
});

test("rejects text that is not JSON", () => {
  expect(parseAppData("not json")).toBeUndefined();
});

test("rejects an unknown schema version", () => {
  expect(parseAppData('{"version":2}')).toBeUndefined();
});

test("parses what it serializes", () => {
  expect(parseAppData(serializeAppData(DEFAULT_APP_DATA))).toEqual(DEFAULT_APP_DATA);
});
