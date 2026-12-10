import { type User, UserManager, WebStorageStateStore } from "oidc-client-ts";
import {
  GOOGLE_AUTHORITY,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_SCOPES,
} from "./googleClient.ts";

export interface Session {
  readonly email: string;
}

const userManager = new UserManager({
  authority: GOOGLE_AUTHORITY,
  client_id: GOOGLE_CLIENT_ID,
  client_secret: GOOGLE_CLIENT_SECRET,
  redirect_uri: `${window.location.origin}/`,
  scope: GOOGLE_SCOPES.join(" "),
  // Google returns a refresh token only for offline access, and only when the user sees the
  // consent screen.
  extraQueryParams: { access_type: "offline", prompt: "consent" },
  userStore: new WebStorageStateStore({ store: window.localStorage }),
  automaticSilentRenew: true,
});

export async function signIn(): Promise<void> {
  await userManager.signinRedirect();
}

export async function restoreSession(): Promise<Session | undefined> {
  const user = isSignInCallback(window.location.search)
    ? await completeSignIn()
    : await validUser();
  return user === undefined ? undefined : { email: user.profile.email ?? user.profile.sub };
}

export async function getAccessToken(): Promise<string> {
  const user = await validUser();
  if (user === undefined) {
    throw new Error("No signed-in user");
  }
  return user.access_token;
}

export function isSignInCallback(search: string): boolean {
  const searchParams = new URLSearchParams(search);
  return searchParams.has("state") && (searchParams.has("code") || searchParams.has("error"));
}

async function completeSignIn(): Promise<User | undefined> {
  try {
    return await userManager.signinRedirectCallback();
  } catch {
    return undefined;
  } finally {
    window.history.replaceState(null, "", "/");
  }
}

async function validUser(): Promise<User | undefined> {
  const user = await userManager.getUser();
  if (user === null) {
    return undefined;
  }
  if (user.expired !== true) {
    return user;
  }
  return renew();
}

async function renew(): Promise<User | undefined> {
  try {
    return (await userManager.signinSilent()) ?? undefined;
  } catch {
    await userManager.removeUser();
    return undefined;
  }
}
