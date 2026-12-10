import { expect, test } from "vitest";
import { isSignInCallback } from "./auth.ts";

test("detects the redirect back from Google with a code", () => {
  expect(isSignInCallback("?state=s&code=c")).toBe(true);
});

test("detects the redirect back from Google with an error", () => {
  expect(isSignInCallback("?state=s&error=access_denied")).toBe(true);
});

test("ignores a normal page load", () => {
  expect(isSignInCallback("")).toBe(false);
});
