import { isRouteErrorResponse, useLoaderData, useRouteError, useSearchParams } from "react-router";
import { signIn } from "./auth/auth.ts";
import type { HomeData } from "./loaders.ts";

export function HomePage() {
  const { email } = useLoaderData<HomeData>();
  return (
    <main className="page">
      <h1>Polyglot</h1>
      <p>Signed in as {email}.</p>
    </main>
  );
}

export function SignInPage() {
  const [searchParams] = useSearchParams();
  const error = searchParams.get("error");
  return (
    <main className="page">
      <h1>Polyglot</h1>
      {error === null ? undefined : <p role="alert">Sign-in failed: {error}</p>}
      <button type="button" className="sign-in" onClick={handleSignIn}>
        Sign in with Google
      </button>
    </main>
  );
}

export function ErrorPage() {
  const error = useRouteError();
  return (
    <main className="page">
      <h1>Polyglot</h1>
      <p role="alert">The app could not start: {errorMessage(error)}</p>
    </main>
  );
}

export function LoadingPage() {
  return <main className="page" aria-busy="true" />;
}

function handleSignIn() {
  void signIn();
}

function errorMessage(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    return `${String(error.status)} ${error.statusText}`;
  }
  return error instanceof Error ? error.message : String(error);
}
