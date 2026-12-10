import "./screens.css";
import { ActionBar, Button } from "./controls.tsx";
import { OfflineNote, Screen } from "./screens.tsx";

export function SignInScreen({
  error,
  online,
  onSignIn,
}: Readonly<{ error: string | null; online: boolean; onSignIn: () => void }>) {
  return (
    <Screen>
      <div className="scr-center">
        <img className="scr-mark" src="/favicon.svg" alt="" />
        <div>
          <h1 className="scr-wordmark">Polyglot</h1>
          <p className="scr-subtitle">Language decks with audio, reviewed a little every day.</p>
        </div>
        {error === null ? undefined : (
          <p className="scr-error" role="alert">
            Sign-in failed: {error}
          </p>
        )}
        {online ? undefined : (
          <OfflineNote>You are offline. Sign-in needs the network.</OfflineNote>
        )}
      </div>
      <ActionBar>
        <Button variant="primary" disabled={!online} onClick={onSignIn}>
          Sign in with Google
        </Button>
      </ActionBar>
    </Screen>
  );
}
