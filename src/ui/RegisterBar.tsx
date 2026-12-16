import { type CSSProperties, useMemo } from "react";
import "./RegisterBar.css";
import type { DeckCounts } from "../core/overview.ts";

/** The cards of a deck as three registers: known, learning, new. */
export function RegisterBar({ counts }: Readonly<{ counts: DeckCounts }>) {
  const shares = useMemo(
    () => ({
      known: { flexGrow: counts.known } satisfies CSSProperties,
      learning: { flexGrow: counts.learning } satisfies CSSProperties,
      new: { flexGrow: counts.new } satisfies CSSProperties,
    }),
    [counts],
  );
  return (
    <div className="reg-bar" aria-hidden="true">
      <span className="reg-known" style={shares.known} />
      <span className="reg-learning" style={shares.learning} />
      <span className="reg-new" style={shares.new} />
    </div>
  );
}
