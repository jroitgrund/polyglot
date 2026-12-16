import type { RouteObject } from "react-router";
import { deckListLoader, reviewLoader, signInLoader } from "./loaders.ts";
import { DeckListPage } from "./pages/DeckListPage.tsx";
import { AppLayout, ErrorPage, SignInPage } from "./pages/pages.tsx";
import { ReviewPage } from "./pages/ReviewPage.tsx";
import { LoadingScreen } from "./ui/StatusScreens.tsx";

export const REVIEW_PATH = "/review/:deckId";

export const routes: RouteObject[] = [
  {
    Component: AppLayout,
    ErrorBoundary: ErrorPage,
    children: [
      {
        path: "/",
        loader: deckListLoader,
        Component: DeckListPage,
        HydrateFallback: LoadingScreen,
      },
      {
        path: REVIEW_PATH,
        loader: reviewLoader,
        Component: ReviewPage,
        HydrateFallback: LoadingScreen,
      },
      {
        path: "/sign-in",
        loader: signInLoader,
        Component: SignInPage,
        HydrateFallback: LoadingScreen,
      },
    ],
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
