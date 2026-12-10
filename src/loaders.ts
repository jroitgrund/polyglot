import { type LoaderFunctionArgs, redirect } from "react-router";
import { completeSignIn, currentSession, isSignInCallback } from "./auth/auth.ts";
import { claimLocalCopy } from "./storage/syncStorage.ts";
import { useAppStore } from "./store.ts";

export interface HomeData {
  readonly email: string;
}

export async function homeLoader({ request }: LoaderFunctionArgs): Promise<HomeData | Response> {
  const url = new URL(request.url);
  // Google redirects back to `/` after sign-in.
  if (isSignInCallback(url.search)) {
    const result = await completeSignIn(url.href);
    return result.kind === "signedIn"
      ? redirect("/")
      : redirect(`/sign-in?${new URLSearchParams({ error: result.message }).toString()}`);
  }
  const session = await currentSession();
  if (session === undefined) {
    return redirect("/sign-in");
  }
  claimLocalCopy(session.userId);
  if (!useAppStore.persist.hasHydrated()) {
    await useAppStore.persist.rehydrate();
  }
  return { email: session.email };
}

export async function signInLoader(): Promise<Response | null> {
  return (await currentSession()) === undefined ? null : redirect("/");
}
