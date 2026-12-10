import { type LoaderFunctionArgs, redirect } from "react-router";
import { completeSignIn, currentSession, isSignInCallback } from "./auth/auth.ts";
import { catalogDeck, DECKS } from "./core/catalog.ts";
import type { Deck, DeckInfo } from "./core/deck.ts";
import type { Scheduler } from "./core/fsrs.ts";
import { isAdded } from "./core/library.ts";
import { loadAddedDecks, useDeckStore } from "./decks/deckStore.ts";
import { loadScheduler } from "./scheduler.ts";
import { claimLocalCopy } from "./storage/syncStorage.ts";
import { useAppStore } from "./store.ts";

export interface DeckListData {
  readonly email: string;
}

export interface ReviewData {
  readonly info: DeckInfo;
  readonly deck: Deck;
  readonly scheduler: Scheduler;
}

export async function deckListLoader({
  request,
}: LoaderFunctionArgs): Promise<DeckListData | Response> {
  const url = new URL(request.url);
  // Google redirects back to `/` after sign-in.
  if (isSignInCallback(url.search)) {
    const result = await completeSignIn(url.href);
    return result.kind === "signedIn"
      ? redirect("/")
      : redirect(`/sign-in?${new URLSearchParams({ error: result.message }).toString()}`);
  }
  const email = await startApp();
  if (email === undefined) {
    return redirect("/sign-in");
  }
  const { decks } = useAppStore.getState();
  await loadAddedDecks(DECKS.filter((info) => isAdded(decks, info.id)));
  return { email };
}

export async function reviewLoader({ params }: LoaderFunctionArgs): Promise<ReviewData | Response> {
  if ((await startApp()) === undefined) {
    return redirect("/sign-in");
  }
  const info = catalogDeck(params["deckId"] ?? "");
  if (info === undefined || !isAdded(useAppStore.getState().decks, info.id)) {
    return redirect("/");
  }
  await loadAddedDecks([info]);
  const deck = useDeckStore.getState().loaded[info.id];
  if (deck === undefined) {
    return redirect("/");
  }
  return { info, deck, scheduler: await loadScheduler() };
}

export async function signInLoader(): Promise<Response | null> {
  return (await currentSession()) === undefined ? null : redirect("/");
}

/** Returns the email of the signed-in user, after it loads the user's data into the store. */
async function startApp(): Promise<string | undefined> {
  const session = await currentSession();
  if (session === undefined) {
    return undefined;
  }
  claimLocalCopy(session.userId);
  if (!useAppStore.persist.hasHydrated()) {
    await useAppStore.persist.rehydrate();
  }
  return session.email;
}
