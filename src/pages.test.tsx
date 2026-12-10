import { cleanup, render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { afterEach, expect, test } from "vitest";
import { ErrorPage, HomePage, SignInPage } from "./pages.tsx";

afterEach(cleanup);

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

test("shows the signed-in user", async () => {
  const Stub = createRoutesStub([
    { path: "/", Component: HomePage, loader: () => ({ email: "ada@example.com" }) },
  ]);
  render(<Stub initialEntries={["/"]} />);
  expect(await screen.findByText("Signed in as ada@example.com.")).toBeDefined();
});

test("shows why the app could not start", async () => {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: HomePage,
      ErrorBoundary: ErrorPage,
      loader: () => {
        throw new Error("Drive API returned 403");
      },
    },
  ]);
  render(<Stub initialEntries={["/"]} />);
  expect((await screen.findByRole("alert")).textContent).toBe(
    "The app could not start: Drive API returned 403",
  );
});
