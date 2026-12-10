import type { RouteObject } from "react-router";
import { homeLoader, signInLoader } from "./loaders.ts";
import { ErrorPage, HomePage, LoadingPage, SignInPage } from "./pages.tsx";

export const routes: RouteObject[] = [
  {
    path: "/",
    loader: homeLoader,
    Component: HomePage,
    ErrorBoundary: ErrorPage,
    HydrateFallback: LoadingPage,
  },
  {
    path: "/sign-in",
    loader: signInLoader,
    Component: SignInPage,
    ErrorBoundary: ErrorPage,
    HydrateFallback: LoadingPage,
  },
  ...(import.meta.env.DEV
    ? [
        {
          path: "/prototype",
          lazy: async () => ({
            Component: (await import("./prototype/PrototypePage.tsx")).PrototypePage,
          }),
        },
      ]
    : []),
];
