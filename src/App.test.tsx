import { act, cleanup, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, expect, test } from "vitest";
import { App } from "./App.tsx";
import type { Startup } from "./startup.ts";

afterEach(cleanup);

async function renderApp(startup: Startup) {
  const startupPromise = Promise.resolve(startup);
  await act(() => {
    render(
      <Suspense>
        <App startup={startupPromise} />
      </Suspense>,
    );
    return startupPromise;
  });
}

test("shows only the sign-in button to a signed-out user", async () => {
  await renderApp({ kind: "signedOut" });
  expect(await screen.findByRole("button", { name: "Sign in with Google" })).toBeDefined();
  expect(screen.queryByText(/Signed in as/u)).toBeNull();
});

test("shows the app to a signed-in user", async () => {
  await renderApp({ kind: "ready", email: "ada@example.com" });
  expect(await screen.findByText("Signed in as ada@example.com.")).toBeDefined();
});

test("shows why the app could not start", async () => {
  await renderApp({ kind: "failed", message: "Drive API returned 403" });
  expect(await screen.findByRole("alert")).toBeDefined();
});

test("shows the sign-in button again after a failed sign-in", async () => {
  await renderApp({ kind: "signInFailed", message: "access_denied" });
  expect(screen.getByRole("alert").textContent).toBe("Sign-in failed: access_denied");
  expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeDefined();
});
