import { type ReactNode, useId } from "react";
import "./Hint.css";
import { Button, type ButtonVariant } from "./controls.tsx";

/** A button of the action bar, with a hint and an arrow above it until `hint` is undefined. */
export function HintedButton({
  variant,
  hint,
  onClick,
  children,
}: Readonly<{
  variant: ButtonVariant;
  hint: string | undefined;
  onClick: () => void;
  children: ReactNode;
}>) {
  const hintId = useId();
  return (
    <div className="hint-cell">
      {hint === undefined ? undefined : (
        <div className={`hint hint-${variant}`}>
          <p id={hintId} className="hint-text">
            {hint}
          </p>
          <HintArrow />
        </div>
      )}
      <Button
        variant={variant}
        onClick={onClick}
        describedBy={hint === undefined ? undefined : hintId}
      >
        {children}
      </Button>
    </div>
  );
}

/** Drawn by hand: a curl that ends in a head pointing down at the button. */
function HintArrow() {
  return (
    <svg
      className="hint-arrow"
      width="28"
      height="34"
      viewBox="0 0 28 34"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 3c9 0 15 6 11 14-2 4-5 7-4 13" />
      <path d="M9.5 25.5 14 30.5l4.5-4.5" />
    </svg>
  );
}
