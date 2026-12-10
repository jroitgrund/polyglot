import type { ReactNode } from "react";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { onSignOut } from "./auth/auth.ts";
import { routes } from "./routes.ts";

/** Creates the router. Call it once. */
export function createApp(): ReactNode {
  const router = createBrowserRouter(routes);
  onSignOut(() => {
    void router.navigate("/sign-in");
  });
  return <RouterProvider router={router} />;
}
