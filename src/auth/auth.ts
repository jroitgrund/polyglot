import { ErrorResponse, type User, UserManager, WebStorageStateStore } from "oidc-client-ts";
import {
  GOOGLE_AUTHORITY,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_DRIVE_SCOPE,
  GOOGLE_SCOPES,
} from "./googleClient.ts";

export interface Session {
  readonly userId: string;
  readonly email: string;
}

export type SignInResult =
  | { readonly kind: "signedIn" }
  | { readonly kind: "failed"; readonly message: string };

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

const ERROR_PARAM = "error";

/** The sign-in page, with the reason why the last sign-in failed. */
export function signInErrorPath(message: string): string {
  return `/sign-in?${new URLSearchParams({ [ERROR_PARAM]: message }).toString()}`;
}

export function signInErrorOf(searchParams: Readonly<URLSearchParams>): string | null {
  return searchParams.get(ERROR_PARAM);
}

export async function signIn(): Promise<void> {
  await userManager.signinRedirect();
}

/** Deletes the stored tokens. oidc-client-ts then fires `userUnloaded`, which `onSignOut` hears. */
export async function signOut(): Promise<void> {
  await userManager.removeUser();
}

export async function currentSession(): Promise<Session | undefined> {
  const user = await userManager.getUser();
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
    // Another tab signed out. Only the tab that signed out hears `userUnloaded`, so this tab fires
    // it too, and goes to `/sign-in`.
    await userManager.removeUser();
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

export function grantsDriveAccess(scopes: readonly string[]): boolean {
  return scopes.includes(GOOGLE_DRIVE_SCOPE);
}

export async function completeSignIn(url: string): Promise<SignInResult> {
  const user = await redeemSignInCode(url);
  if (user instanceof Error) {
    return { kind: "failed", message: user.message };
  }
  // Google lets the user refuse one scope on the consent screen. Without Drive the app cannot work.
  if (!grantsDriveAccess(user.scopes)) {
    // storeUser, not removeUser: this is a failed sign-in, not a sign-out.
    await userManager.storeUser(null);
    return {
      kind: "failed",
      message: "Polyglot needs access to its own data in your Google Drive. Sign in, and allow it.",
    };
  }
  return { kind: "signedIn" };
}

async function redeemSignInCode(url: string): Promise<User | Error> {
  try {
    return await userManager.signinRedirectCallback(url);
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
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
