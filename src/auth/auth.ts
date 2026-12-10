import { ErrorResponse, type User, UserManager, WebStorageStateStore } from "oidc-client-ts";
import {
  GOOGLE_AUTHORITY,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_SCOPES,
} from "./googleClient.ts";

export interface Session {
  readonly userId: string;
  readonly email: string;
}

export interface AuthorizedRequest {
  readonly method?: "PATCH" | "POST";
  readonly contentType?: string;
  readonly body?: string;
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
  // The app renews the access token only when Google refuses it, in authorizedFetch.
  automaticSilentRenew: false,
});

export async function signIn(): Promise<void> {
  await userManager.signinRedirect();
}

export async function restoreSession(): Promise<Session | undefined> {
  const user = isSignInCallback(window.location.search)
    ? await completeSignIn()
    : await userManager.getUser();
  return user === null
    ? undefined
    : { userId: user.profile.sub, email: user.profile.email ?? user.profile.sub };
}

export function onSignOut(listener: () => void): void {
  userManager.events.addUserUnloaded(listener);
}

export async function authorizedFetch(url: string, request: AuthorizedRequest): Promise<Response> {
  const user = await userManager.getUser();
  if (user === null) {
    throw new Error("No signed-in user");
  }
  const response = await fetchWithToken(url, request, user.access_token);
  if (response.status !== 401) {
    return response;
  }
  return fetchWithToken(url, request, await renewAccessToken());
}

export function isSignInCallback(search: string): boolean {
  const searchParams = new URLSearchParams(search);
  return searchParams.has("state") && (searchParams.has("code") || searchParams.has("error"));
}

async function completeSignIn(): Promise<User> {
  try {
    return await userManager.signinRedirectCallback();
  } finally {
    window.history.replaceState(null, "", "/");
  }
}

async function renewAccessToken(): Promise<string> {
  try {
    const user = await userManager.signinSilent();
    if (user === null) {
      throw new Error("Google returned no user");
    }
    return user.access_token;
  } catch (error) {
    // Google refused the refresh token. A network failure keeps the session, so the app can work
    // offline.
    if (error instanceof ErrorResponse) {
      await userManager.removeUser();
    }
    throw error;
  }
}

function fetchWithToken(
  url: string,
  request: AuthorizedRequest,
  accessToken: string,
): Promise<Response> {
  const headers = new Headers({ Authorization: `Bearer ${accessToken}` });
  if (request.contentType !== undefined) {
    headers.set("Content-Type", request.contentType);
  }
  return fetch(url, { method: request.method ?? "GET", headers, body: request.body ?? null });
}
