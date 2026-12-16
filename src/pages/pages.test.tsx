import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { DeckListPage } from "./DeckListPage.tsx";
import { ErrorPage, SignInPage } from "./pages.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("shows the sign-in button", async () => {
  const Stub = createRoutesStub([{ path: "/sign-in", Component: SignInPage }]);
  render(<Stub initialEntries={["/sign-in"]} />);
  expect(await screen.findByRole("button", { name: "Sign in with Google" })).toBeDefined();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("shows why the last sign-in failed", async () => {
  const Stub = createRoutesStub([{ path: "/sign-in", Component: SignInPage }]);
  render(<Stub initialEntries={["/sign-in?error=access_denied"]} />);
  expect((await screen.findByRole("alert")).textContent).toBe("Sign-in failed: access_denied");
});

test("shows an error when the sign-in cannot reach Google", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  const Stub = createRoutesStub([{ path: "/sign-in", Component: SignInPage }]);
  render(<Stub initialEntries={["/sign-in"]} />);
  fireEvent.click(await screen.findByRole("button", { name: "Sign in with Google" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Sign-in failed: Failed to fetch");
});

test("shows the signed-in user, and the decks to add before the first deck", async () => {
  const Stub = createRoutesStub([
    { path: "/", Component: DeckListPage, loader: () => ({ email: "ada@example.com" }) },
  ]);
  render(<Stub initialEntries={["/"]} />);
  expect(await screen.findByText("ada@example.com")).toBeDefined();
  expect(screen.getByText("No decks yet. Add a deck below to start learning.")).toBeDefined();
  expect(screen.getByRole("button", { name: "Add Sinhala for travel" })).toBeDefined();
});

test("shows why the app could not start", async () => {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: DeckListPage,
      ErrorBoundary: ErrorPage,
      loader: () => {
        throw new Error("Drive API returned 403");
      },
    },
  ]);
  render(<Stub initialEntries={["/"]} />);
  expect((await screen.findByRole("alert")).textContent).toBe(
    "The app could not startDrive API returned 403",
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
});
