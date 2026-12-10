import { expect, test } from "vitest";
import { grantsDriveAccess, isSignInCallback } from "./auth.ts";

test("detects the redirect back from Google with a code", () => {
  expect(isSignInCallback("?state=s&code=c")).toBe(true);
});

test("detects the redirect back from Google with an error", () => {
  expect(isSignInCallback("?state=s&error=access_denied")).toBe(true);
});

test("ignores a normal page load", () => {
  expect(isSignInCallback("")).toBe(false);
});

test("accepts the scopes that Google grants with Drive access", () => {
  expect(
    grantsDriveAccess(
      "https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile openid".split(
        " ",
      ),
    ),
  ).toBe(true);
});

test("refuses the scopes that Google grants when the user refuses Drive access", () => {
  expect(
    grantsDriveAccess(
      "https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile openid".split(
        " ",
      ),
    ),
  ).toBe(false);
});
