import "./screens.css";
import { Screen } from "./screens.tsx";

export function LoadingScreen() {
  return <main className="scr-screen" aria-busy="true" />;
}

export function ErrorScreen({ message }: Readonly<{ message: string }>) {
  return (
    <Screen>
      <div className="scr-center">
        <h1 className="scr-title">Polyglot</h1>
        <p className="scr-error" role="alert">
          {message}
        </p>
      </div>
    </Screen>
  );
}
