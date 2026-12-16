import type { ReactNode } from "react";
import "./screens.css";
import { ActionBar, Button } from "./controls.tsx";
import { Screen } from "./screens.tsx";

export function LoadingScreen() {
  return (
    <Screen>
      <StatusBody>
        <output className="scr-loading">
          <span className="scr-spinner" aria-hidden="true" />
          Loading…
        </output>
      </StatusBody>
    </Screen>
  );
}

export function ErrorScreen({
  title,
  detail,
  onRetry,
}: Readonly<{ title: string; detail: string; onRetry: () => void }>) {
  return (
    <Screen>
      <StatusBody>
        <div className="scr-failure" role="alert">
          <h2 className="scr-failure-title">{title}</h2>
          <p className="scr-error">{detail}</p>
        </div>
      </StatusBody>
      <ActionBar>
        <Button variant="primary" onClick={onRetry}>
          Try again
        </Button>
      </ActionBar>
    </Screen>
  );
}

export function OtherTabScreen() {
  return (
    <Screen>
      <StatusBody>
        <p className="scr-empty">
          Polyglot is open in another tab. Close that tab to use Polyglot here.
        </p>
      </StatusBody>
    </Screen>
  );
}

function StatusBody({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="scr-center">
      <img className="scr-mark" src="/favicon.svg" alt="" />
      <h1 className="scr-wordmark">Polyglot</h1>
      {children}
    </div>
  );
}
