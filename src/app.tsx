import type { ReactNode } from "react";
import { createBrowserRouter, matchPath, type RouterState } from "react-router";
import { RouterProvider } from "react-router/dom";
import { activateUpdate, useAppUpdate } from "./appUpdate.ts";
import { onSignOut } from "./auth/auth.ts";
import { REVIEW_PATH, routes } from "./routes.ts";

/** Creates the router. Call it once. */
export function createApp(): ReactNode {
  const router = createBrowserRouter(routes);
  onSignOut(() => {
    void router.navigate("/sign-in");
  });
  const updateWhenIdle = (): void => {
    if (useAppUpdate.getState().update === "ready" && canReload(router.state)) {
      void activateUpdate();
    }
  };
  router.subscribe(updateWhenIdle);
  useAppUpdate.subscribe(updateWhenIdle);
  updateWhenIdle();
  return <RouterProvider router={router} />;
}

/**
 * A reload during a review hides the answer of the current card and stops the audio. A reload
 * during a loader can interrupt the sign-in.
 */
function canReload(state: RouterState): boolean {
  return (
    state.initialized &&
    state.navigation.state === "idle" &&
    matchPath(REVIEW_PATH, state.location.pathname) === null
  );
}
