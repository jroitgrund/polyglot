import { use } from "react";
import { signIn } from "./auth/auth.ts";
import type { Startup } from "./startup.ts";

export function App({ startup }: { readonly startup: Promise<Startup> }) {
  const state = use(startup);
  if (state.kind === "signedOut") {
    return <SignInPage />;
  }
  if (state.kind === "signInFailed") {
    return <SignInPage error={state.message} />;
  }
  if (state.kind === "failed") {
    return (
      <main className="page">
        <h1>Polyglot</h1>
        <p role="alert">The app could not start: {state.message}</p>
      </main>
    );
  }
  return (
    <main className="page">
      <h1>Polyglot</h1>
      <p>Signed in as {state.email}.</p>
    </main>
  );
}

function SignInPage({ error }: { readonly error?: string }) {
  return (
    <main className="page">
      <h1>Polyglot</h1>
      {error === undefined ? undefined : <p role="alert">Sign-in failed: {error}</p>}
      <button type="button" className="sign-in" onClick={handleSignIn}>
        Sign in with Google
      </button>
    </main>
  );
}

function handleSignIn() {
  void signIn();
}
