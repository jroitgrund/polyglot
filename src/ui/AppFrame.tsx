import type { ReactNode } from "react";
import "./AppFrame.css";
import "./tokens.css";

/** The phone column. On a wide screen it stays phone-sized, and soft color fills the sides. A phone in landscape sees only a request to turn it. */
export function AppFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <div className="frame-backdrop" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="frame">{children}</div>
      <p className="frame-turn">Turn your phone upright to use Polyglot.</p>
    </>
  );
}
